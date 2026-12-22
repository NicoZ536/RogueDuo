/**
 * Druidin — brains of her companions: Geisterwolf, Höhlenbär, Sturmrabe and Naturgeist (docs/classes/druidin.md § 5.4),
 * including the leap, the focus target of Jagdbefehl, the pack talents (dr_alpha) and the summon pools.
 *
 * Companions keep their scratch state in Actor.ai (AiState.n, see the N_* slots; unused by summons otherwise).
 * Items may raise a Naturgeist for any class: everything here only relies on the owner actor.
 */
import { DB } from '../../../data/registry';
import { ANIM_IDS, type StatMod, type SummonDef } from '../../../data/types';
import { STATUS_IDS } from '../../../shared/ids';
import { angleDiff } from '../../../shared/math';
import { EntFlag, EntKind } from '../../api';
import { spawnProjectile } from '../../abilities/projectiles';
import { expireSummon, registerSummonBrain, spawnSummon } from '../../abilities/summons';
import { addBuff } from '../../combat/buffs';
import { dealDamage, healActor } from '../../combat/damage';
import { HF, hitFlagsOf, registerKnownFlags } from '../../combat/flags';
import { applyStatus, statusInfo } from '../../combat/status';
import { hasLos, moveActor, separate, teleportActor } from '../../core/collision';
import { AiState, CC, CC_NO_MOVE, type Actor } from '../../core/entities';
import { walkable } from '../../core/nav';
import { DTYPE_INDEX, S } from '../../core/stats';
import { World } from '../../core/world';
import { BLEED, DEG, MARK, MIGHT, abilityOf, statusList } from './common';

// AiState.n slots
const N_LEAP_T = 0;
const N_LEAP_DUR = 1;
/** Base damage of the running leap; for ravens: of the next feather (0 = normal). */
const N_LEAP_AMOUNT = 2;
const N_FOCUS = 3;
const N_POOL = 4;
const N_HEAL_T = 5;
/** Player index + 1 a spirit follows (0 = its owner). */
const N_FOLLOW = 6;

/** Summon pools: counted against the caps · hunt units (Wilde Jagd) · ghosts (Geisterbund). */
export const POOL_ABILITY = 0;
export const POOL_HUNT = 1;
export const POOL_GHOST = 2;

const ANIM_ATTACK = ANIM_IDS.indexOf('attack1');
const ANIM_SHOOT = ANIM_IDS.indexOf('shoot');
const ANIM_CAST = ANIM_IDS.indexOf('cast1');
const ANIM_LEAP = ANIM_IDS.indexOf('leap');
/** Beyond this distance a companion is brought back to the player it follows (the druid, or the partner of a twin spirit). */
const LEASH = 14;
/** Enemies are searched this far around the druid. */
const HUNT_RADIUS = 12;
const ALPHA_SPLASH = 1.5;
const LEAP_HEIGHT = 1.3;
export const LEAP_TIME = 0.32;

const candidates: Actor[] = [];
const struck: Actor[] = [];
const navDir = { x: 0, y: 0 };

function mind(a: Actor): AiState {
  return a.ai ?? (a.ai = new AiState());
}
const hasTag = (a: Actor, tag: string): boolean => !!a.summonDef && a.summonDef.tags.includes(tag);
/** A beast of this owner that fights (ghosts included). */
export function isBeastOf(a: Actor, ownerId: number): boolean {
  return a.alive && a.kind === EntKind.Summon && a.ownerId === ownerId && hasTag(a, 'beast');
}
export function isGhost(a: Actor): boolean {
  return a.ai !== null && a.ai.n[N_POOL] === POOL_GHOST;
}

// ── pools and spawning ─────────────────────────────────────────────────────────

/** Make room for `incoming` units: the oldest ones of the ability pool leave silently (no onMinionDeath). */
export function capSummons(w: World, owner: Actor, def: SummonDef, cap: number, incoming: number): void {
  for (;;) {
    let n = 0;
    let oldest: Actor | null = null;
    for (let i = 0; i < w.actors.length; i++) {
      const a = w.actors[i];
      if (!a.alive || a.kind !== EntKind.Summon || a.ownerId !== owner.id || a.summonDef !== def || a.extraSummon) continue;
      if (a.ai !== null && a.ai.n[N_POOL] !== POOL_ABILITY) continue;
      n++;
      if (!oldest || a.life < oldest.life) oldest = a;
    }
    if (!oldest || n + incoming <= cap) return;
    expireSummon(w, oldest);
  }
}

/** Beasts one druid may lead of this kind: max(1, cap + capBonus + minionCount). */
export function beastCap(owner: Actor, def: SummonDef, capBonus: number): number {
  return Math.max(1, def.cap + Math.round(capBonus) + Math.round(owner.stats[S.minionCount]));
}

/** Raise one companion at a point. `power` multiplies hp and damage. The caller has enforced the cap. */
export function raise(w: World, def: SummonDef, owner: Actor, x: number, y: number, duration: number, power: number, pool: number): Actor {
  const a = spawnSummon(w, def, owner, x, y, duration, false, def.hpPct * power, def.damageCoeff * power, 999);
  mind(a).n[N_POOL] = pool;
  if (owner.player && owner.player.build.hasFlag('dr_alpha') && hasTag(a, 'beast')) a.scale *= 1.2;
  return a;
}

/** Ghost of a slain beast (talent Geisterbund): untouchable, no cap, leaves no ghost itself. */
export function raiseGhost(w: World, dead: Actor, owner: Actor, seconds: number, damageMul: number): void {
  const def = dead.summonDef;
  if (!def || isGhost(dead)) return;
  const a = raise(w, def, owner, dead.x, dead.y, seconds / (1 + owner.stats[S.duration]), 1, POOL_GHOST);
  a.dmgCoeffMul = dead.dmgCoeffMul * damageMul;
  a.scale = dead.scale;
  a.godmode = true;
  a.targetable = false;
  a.flags |= EntFlag.Stealthed; // rendered translucent
  w.vfx('burst_soul', a.x, a.y, 0, 1, a.id);
}

export function setFollow(a: Actor, player: number): void {
  mind(a).n[N_FOLLOW] = player + 1;
}

/** Attack damage of a companion for one hit with `coeff` (its own power multiplier included). */
export function beastDamage(a: Actor, coeff: number): number {
  return a.stats[S.weaponDamage] * coeff * a.dmgCoeffMul;
}

/** Order: concentrate on this enemy as long as it lives and is marked. */
export function setFocus(a: Actor, tgt: Actor): void {
  mind(a).n[N_FOCUS] = tgt.id;
  a.atkTargetId = tgt.id;
}

/** Jump at an enemy (`amount` base damage on landing). Shooters answer with an empowered, immediate shot instead. */
export function startLeap(w: World, a: Actor, tgt: Actor, amount: number, time = LEAP_TIME): void {
  const s = mind(a);
  a.atkTargetId = tgt.id;
  s.n[N_LEAP_AMOUNT] = amount;
  if (a.summonDef && a.summonDef.attack.proj) {
    a.atkT = 0;
    a.atkCd = 0;
    return;
  }
  s.n[N_LEAP_T] = time;
  s.n[N_LEAP_DUR] = time;
  s.aimX = a.x;
  s.aimY = a.y;
  a.atkT = 0;
  play(a, ANIM_LEAP, time + 0.15);
  w.vfx('burst_nature_leap', a.x, a.y, a.facing, 1, a.id);
}

// ── building blocks ────────────────────────────────────────────────────────────

function play(a: Actor, anim: number, dur: number): void {
  a.anim = anim;
  a.animSeq = (a.animSeq + 1) & 0xffff;
  a.animDur = dur;
  a.animT = dur;
}

/**
 * Companions feel the druid's running buffs (Schwarmjagd, Meutenrausch, Dornensaft), not only those at the call.
 * Might is left out: it is given to the beasts themselves and would count twice.
 */
function syncPower(a: Actor, owner: Actor): void {
  const wd = owner.stats[S.weaponDamage] * (1 + owner.stats[S.minionDamage]);
  const might = (owner.statusMask & (1 << MIGHT)) !== 0 ? owner.st[MIGHT].stacks * (statusInfo(MIGHT)?.stats?.[0]?.value ?? 0) : 0;
  const power = owner.statAdd[S.power] - might;
  if (a.base.add[S.weaponDamage] === wd && a.base.add[S.power] === power) return;
  a.base.add[S.weaponDamage] = wd;
  a.base.add[S.power] = power;
  a.statsDirty = true;
}

function speedOf(a: Actor): number {
  return a.baseSpeed * Math.max(0.1, 1 + a.stats[S.moveSpeed]);
}

/** Walk to a point; blocked lines are resolved with the flow field that leads back to the player it follows. */
function walk(w: World, a: Actor, leader: Actor, x: number, y: number, dt: number, stop: number, mul = 1): void {
  let dx = x - a.x;
  let dy = y - a.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d <= stop || d < 1e-4) return;
  let step = Math.min(speedOf(a) * mul * dt, d - stop);
  dx /= d;
  dy /= d;
  if (!a.flying && leader.ownerPlayer >= 0 && !walkable(w.layout, a.x, a.y, x, y, false, a.radius * 0.8)) {
    if (w.nav.toPlayer[leader.ownerPlayer].direction(a.x, a.y, navDir)) {
      dx = navDir.x;
      dy = navDir.y;
      step = speedOf(a) * mul * dt;
    }
  }
  moveActor(w, a, dx * step, dy * step);
  a.facing = Math.atan2(dy, dx);
}

/** Best enemy for a companion: near to it and to the player it follows, marked ones first, reachable ones preferred. */
function choose(w: World, a: Actor, leader: Actor, radius: number): Actor | null {
  const n = w.queryTargets(leader.x, leader.y, radius, World.enemyTeam(a.team), candidates);
  let best: Actor | null = null;
  let bs = Infinity;
  for (let i = 0; i < n; i++) {
    const e = candidates[i];
    let score = Math.hypot(e.x - a.x, e.y - a.y) * 0.65 + Math.hypot(e.x - leader.x, e.y - leader.y) * 0.35;
    if ((e.statusMask & (1 << MARK)) !== 0) score -= 6;
    if (e.id === a.atkTargetId) score -= 1.5; // no dithering between two equal targets
    if (!hasLos(w, a.x, a.y, e.x, e.y)) score += 8;
    if (score < bs || (score === bs && best !== null && e.id < best.id)) {
      bs = score;
      best = e;
    }
  }
  return best;
}

function currentTarget(w: World, a: Actor, leader: Actor, s: AiState, radius: number): Actor | null {
  if ((a.cc & CC.Confuse) !== 0) return null;
  if (s.n[N_FOCUS] !== 0) {
    const f = w.getAlive(s.n[N_FOCUS]);
    if (f && f.targetable && f.team !== a.team && (f.statusMask & (1 << MARK)) !== 0) {
      a.atkTargetId = f.id;
      return f;
    }
    s.n[N_FOCUS] = 0;
  }
  let t = a.atkTargetId ? w.getAlive(a.atkTargetId) : null;
  if (t && (!t.targetable || t.team === a.team)) t = null;
  if (!t || (w.tick + a.id) % 15 === 0) t = choose(w, a, leader, radius);
  a.atkTargetId = t ? t.id : 0;
  return t;
}

/** One melee hit with everything that belongs to it: the bear's sweep, the splash of dr_alpha, the attack status. */
function strike(w: World, a: Actor, def: SummonDef, owner: Actor, tgt: Actor, amount: number, bleed: number): void {
  const atk = def.attack;
  const dt = DTYPE_INDEX[atk.dtype];
  const sweep = atk.radius ?? 0;
  const splash = owner.player !== null && owner.player.build.hasFlag('dr_alpha') ? ALPHA_SPLASH : 0;
  const hf = hitFlagsOf(def.tags) | HF.Proc | HF.Melee | (sweep > 0 || splash > 0 ? HF.Aoe : 0);
  const status = atk.status ? STATUS_IDS.indexOf(atk.status) : -1;
  // the sweep covers the half circle in front of the bear, the splash everything around the victim
  const reach = Math.max(sweep, splash);
  const n = reach > 0 ? w.queryTargets(sweep > 0 ? a.x : tgt.x, sweep > 0 ? a.y : tgt.y, sweep > 0 ? sweep + a.radius : splash, tgt.team, struck) : 0;
  if (n === 0) {
    struck.length = 0;
    struck.push(tgt);
  } else if (!struck.includes(tgt)) struck.push(tgt);
  for (let i = 0; i < struck.length; i++) {
    const t = struck[i];
    if (sweep > 0 && t !== tgt && splash === 0 && Math.abs(angleDiff(a.facing, Math.atan2(t.y - a.y, t.x - a.x))) > 100 * DEG) continue;
    dealDamage(w, a, t, amount, dt, hf, def.id, def.tags);
    if (!t.alive) continue;
    if (status >= 0) applyStatus(w, t, status, 1, 0, a);
    if (bleed > 0) applyStatus(w, t, BLEED, bleed, 0, a);
  }
  w.vfx(sweep > 0 ? 'slash_physical_claw' : 'slash_physical_fang', tgt.x, tgt.y, a.facing, sweep > 0 ? sweep : 1);
}

function shootAt(w: World, a: Actor, def: SummonDef, tgt: Actor, amount: number): void {
  const pd = def.attack.proj ? DB.projectiles.find(def.attack.proj) : undefined;
  if (!pd) return;
  const p = spawnProjectile(w, pd, a, a.x, a.y, Math.atan2(tgt.y - a.y, tgt.x - a.x), amount, def.attack.dtype);
  p.hf = hitFlagsOf(def.tags) | HF.Proc | HF.Ranged;
  p.tags = def.tags;
  p.abilityId = def.id;
  p.life = p.maxLife = (def.attack.range + 2) / Math.max(1, p.speed);
  if (p.homing > 0) p.homeId = tgt.id;
  if (def.attack.status) p.statuses = statusList(def.attack.status, 1);
}

/** Runs a leap; true while airborne. */
function stepLeap(w: World, a: Actor, def: SummonDef, owner: Actor, s: AiState, dt: number): boolean {
  if (s.n[N_LEAP_T] <= 0) return false;
  s.n[N_LEAP_T] -= dt;
  const t = Math.min(1, 1 - Math.max(0, s.n[N_LEAP_T]) / s.n[N_LEAP_DUR]);
  const tgt = w.getAlive(a.atkTargetId);
  if (tgt) {
    // lands right in front of the (moving) victim
    const dx = tgt.x - s.aimX;
    const dy = tgt.y - s.aimY;
    const d = Math.hypot(dx, dy);
    const travel = d > 1e-3 ? Math.max(0, d - tgt.radius - a.radius - 0.1) / d : 0;
    a.x = s.aimX + dx * travel * t;
    a.y = s.aimY + dy * travel * t;
    if (d > 1e-3) a.facing = Math.atan2(dy, dx);
  }
  a.z = Math.sin(Math.PI * t) * LEAP_HEIGHT;
  if (s.n[N_LEAP_T] > 0) return true;
  a.z = 0;
  teleportActor(w, a, a.x, a.y);
  const amount = s.n[N_LEAP_AMOUNT];
  s.n[N_LEAP_AMOUNT] = 0;
  a.atkCd = 0.35;
  if (tgt && tgt.targetable && amount > 0) strike(w, a, def, owner, tgt, amount, hasTag(a, 'wolf') ? 1 : 0);
  return true;
}

/** Common part of every tick; `leader` = the player it stays with. Returns false when the brain has nothing left to decide. */
function basics(w: World, a: Actor, def: SummonDef, owner: Actor, leader: Actor, s: AiState, dt: number): boolean {
  syncPower(a, owner);
  if (stepLeap(w, a, def, owner, s, dt)) return false;
  if (a.atkCd > 0) a.atkCd -= dt * Math.max(0.2, 1 + a.stats[S.attackSpeed]);
  if (Math.hypot(leader.x - a.x, leader.y - a.y) > LEASH) {
    teleportActor(w, a, leader.x - Math.cos(leader.facing) * 1.2, leader.y - Math.sin(leader.facing) * 1.2);
    a.atkTargetId = 0;
    a.atkT = 0;
    w.vfx('spawn_nature', a.x, a.y, 0, 1, a.id);
    return false;
  }
  return true;
}

/** Loose formation behind the leader, every companion on its own spot. */
function idle(w: World, a: Actor, leader: Actor, dt: number): void {
  const ang = leader.facing + Math.PI + ((a.id % 5) - 2) * 0.65;
  const x = leader.x + Math.cos(ang) * 2.1;
  const y = leader.y + Math.sin(ang) * 2.1;
  if (Math.hypot(x - a.x, y - a.y) > 0.9) walk(w, a, leader, x, y, dt, 0.4);
  separate(w, a, dt);
}

// ── brains ─────────────────────────────────────────────────────────────────────

/** Wolf and bear: run at the target and bite / sweep. */
function meleeBrain(w: World, a: Actor, def: SummonDef, owner: Actor, dt: number): void {
  const s = mind(a);
  if (!basics(w, a, def, owner, owner, s, dt)) return;
  const atk = def.attack;
  if (a.atkT > 0) {
    a.atkT -= dt;
    if (a.atkT > 0) return;
    a.atkCd = Math.max(0.1, atk.cooldown - atk.windup);
    const t = w.getAlive(a.atkTargetId);
    if (t && t.targetable && Math.hypot(t.x - a.x, t.y - a.y) <= atk.range + a.radius + t.radius + 0.8) strike(w, a, def, owner, t, beastDamage(a, def.damageCoeff), 0);
    return;
  }
  const canMove = (a.cc & CC_NO_MOVE) === 0;
  const t = currentTarget(w, a, owner, s, HUNT_RADIUS);
  if (!t) {
    if (canMove) idle(w, a, owner, dt);
    return;
  }
  const d = Math.hypot(t.x - a.x, t.y - a.y);
  const reach = atk.range + a.radius + t.radius;
  if (d > reach) {
    if (canMove) walk(w, a, owner, t.x, t.y, dt, reach * 0.85);
  } else {
    a.facing = Math.atan2(t.y - a.y, t.x - a.x);
    if (a.atkCd <= 0) {
      a.atkT = atk.windup / Math.max(0.5, 1 + a.stats[S.attackSpeed]);
      play(a, ANIM_ATTACK, atk.windup + 0.25);
    }
  }
  if (canMove) separate(w, a, dt);
}

/** Preferred distance of the ravens to their prey. */
const RAVEN_MIN = 5;
/** Raven: circles its prey at a distance and shoots feathers; hard to catch for ground enemies. */
function ravenBrain(w: World, a: Actor, def: SummonDef, owner: Actor, dt: number): void {
  const s = mind(a);
  a.flying = true;
  a.taunt = -0.5; // attackers prefer everybody else
  if (!basics(w, a, def, owner, owner, s, dt)) return;
  a.z = 1.1;
  const atk = def.attack;
  const canMove = (a.cc & CC_NO_MOVE) === 0;
  const t = currentTarget(w, a, owner, s, HUNT_RADIUS);
  if (a.atkT > 0) {
    a.atkT -= dt;
    if (a.atkT <= 0) {
      a.atkCd = Math.max(0.1, atk.cooldown - atk.windup);
      if (t) {
        shootAt(w, a, def, t, s.n[N_LEAP_AMOUNT] > 0 ? s.n[N_LEAP_AMOUNT] : beastDamage(a, def.damageCoeff));
        s.n[N_LEAP_AMOUNT] = 0;
      }
    }
  } else if (t && a.atkCd <= 0 && Math.hypot(t.x - a.x, t.y - a.y) <= atk.range + 1) {
    a.atkT = atk.windup;
    play(a, ANIM_SHOOT, atk.windup + 0.25);
  }
  if (!canMove) return;
  if (!t) {
    idle(w, a, owner, dt);
    return;
  }
  const dx = t.x - a.x;
  const dy = t.y - a.y;
  const d = Math.hypot(dx, dy) || 1;
  if (d > atk.range - 0.5) walk(w, a, owner, t.x, t.y, dt, atk.range - 1);
  else {
    const step = speedOf(a) * dt * 0.45;
    const side = (a.id & 1) === 0 ? 1 : -1;
    const away = d < RAVEN_MIN ? -1.4 : 0;
    moveActor(w, a, ((-dy / d) * side + (dx / d) * away) * step, ((dx / d) * side + (dy / d) * away) * step);
  }
  a.facing = Math.atan2(dy, dx);
  separate(w, a, dt);
}

/** The more wounded of the two players near the spirit (null: nobody needs help). */
function patient(w: World, a: Actor, range: number): Actor | null {
  let best: Actor | null = null;
  let bf = 0.995;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p || !p.up || p.actor.team !== a.team) continue;
    const o = p.actor;
    const f = o.hp / o.maxHp;
    if (f < bf && Math.hypot(o.x - a.x, o.y - a.y) <= range) {
      bf = f;
      best = o;
    }
  }
  return best;
}

/** Naturgeist: floats beside its player, shoots homing sparks and mends the more wounded player. */
function spiritBrain(w: World, a: Actor, def: SummonDef, owner: Actor, dt: number): void {
  const s = mind(a);
  // a twin spirit belongs to the partner; while he is down or gone it returns to the druid
  const partner = s.n[N_FOLLOW] > 0 ? w.players[s.n[N_FOLLOW] - 1] : null;
  const leader = partner && partner.up ? partner.actor : owner;
  if (!basics(w, a, def, owner, leader, s, dt)) return;
  // healing: numbers come from the (talent-modified) ability, also for spirits raised by items
  const ab = abilityOf(owner, 'dr_naturgeist');
  s.n[N_HEAL_T] += dt;
  if (ab && s.n[N_HEAL_T] >= (ab.params.healInterval ?? 4)) {
    const t = patient(w, a, ab.params.healRange ?? 10);
    if (t) {
      s.n[N_HEAL_T] = 0;
      // a companion's heal: scales with the druid's healPower, does not fire her onHeal (binding rule T7)
      healActor(w, a, t, ab.params.healCoeff * owner.stats[S.weaponDamage] * (1 + owner.stats[S.healPower]));
      w.vfx('heal_nature', t.x, t.y, undefined, undefined, t.id);
      if (!w.eventsSaturated) w.emit({ t: 'vfx', fx: 'beam_nature', x: a.x, y: a.y, x2: t.x, y2: t.y, ent: a.id, dur: 0.25 });
      play(a, ANIM_CAST, 0.4);
    }
  }
  const atk = def.attack;
  const t = currentTarget(w, a, leader, s, atk.range + 2);
  if (a.atkT > 0) {
    a.atkT -= dt;
    if (a.atkT <= 0) {
      a.atkCd = Math.max(0.1, atk.cooldown - atk.windup);
      if (t) shootAt(w, a, def, t, beastDamage(a, def.damageCoeff));
    }
  } else if (t && a.atkCd <= 0 && Math.hypot(t.x - a.x, t.y - a.y) <= atk.range) {
    a.facing = Math.atan2(t.y - a.y, t.x - a.x);
    a.atkT = atk.windup;
    play(a, ANIM_SHOOT, atk.windup + 0.25);
  }
  if ((a.cc & CC_NO_MOVE) === 0) idle(w, a, leader, dt);
}

registerSummonBrain('summon_wolf', meleeBrain);
registerSummonBrain('summon_baer', meleeBrain);
registerSummonBrain('summon_rabe', ravenBrain);
registerSummonBrain('summon_naturgeist', spiritBrain);

// ── pack buffs ─────────────────────────────────────────────────────────────────
const FRENZY_STATS: StatMod[] = [{ stat: 'attackSpeed', op: 'add', value: 1 }];
/** Raserei of Jagdbefehl: `amount` more attack speed. */
export function frenzy(a: Actor, amount: number, duration: number): void {
  addBuff(a, 'dr_raserei', 'Raserei', 'rage:nature', FRENZY_STATS, duration, 1, amount);
}

registerKnownFlags({
  dr_alpha: '[sim] melee hits of the druid\'s beasts also strike every enemy within 1.5 m of the target; beasts are 20 % larger (scripts/druidin/beasts)',
});
