/**
 * Summons: allied minions driven by the small AI set of SummonDef.ai
 * (melee, ranged, tank, healer, turret, kamikaze, decoy). They inherit their owner's stats:
 *   maxHp        = owner.maxHp × hpPct × (1 + minionHp)
 *   weaponDamage = owner.weaponDamage × (1 + minionDamage); every attack deals weaponDamage × damageCoeff
 *   power, dmg_<type>, critChance and critDamage are copied from the owner at spawn time.
 * Cap per owner and def: SummonDef.cap + owner minionCount (the unit with the least lifetime left is replaced
 * silently: no onDeath effects, no onMinionDeath).
 *
 * Binding rules (docs/SIM_GUIDE.md "Verbindliche Semantik"):
 *  - Ability scripts may override the def numbers per unit: `hpPct`, `damageCoeff`, `duration`, and the cap of the
 *    ability pool (`cap` param, see spawnSummon). Units raised by a `summon` EffectOp ("extra" units) use the def
 *    numbers, live in their own pool of size SummonDef.cap and never displace ability summons.
 *  - onSummon fires once per summoning ability / effect op (notifySummoned), not per unit.
 *  - onMinionDeath fires when a minion is killed or sacrificed (killActor) — not when it expires or is replaced.
 *    SummonDef.onDeath effects run on death AND on expiry, centred on the minion, with the owner's stats.
 *  - Minion hits never fire the owner's onHit-like triggers (flag `minions_inherit_onhit` → onHit / onCrit);
 *    kills by minions count for the owner's onKill; statuses applied by minions fire the owner's onStatusApplied.
 */
import { DB } from '../../data/registry';
import { ANIM_IDS, type SummonDef } from '../../data/types';
import { DAMAGE_TYPES, STATUS_IDS } from '../../shared/ids';
import { EntKind } from '../api';
import { dealDamage, healActor, killActor } from '../combat/damage';
import { effectOrigin, runEffects } from '../combat/effects';
import { HF, hitFlagsOf } from '../combat/flags';
import { applyStatus, refreshStats } from '../combat/status';
import { TE, fireTriggers } from '../combat/triggers';
import { moveActor, separate, teleportActor } from '../core/collision';
import { CC, CC_NO_ACT, CC_NO_MOVE, type Actor, type StatusOnHit } from '../core/entities';
import { DTYPE_INDEX, S, S_DMG0 } from '../core/stats';
import { World } from '../core/world';
import { spawnProjectile } from './projectiles';

const ANIM_ATTACK = ANIM_IDS.indexOf('attack1');
const ANIM_SHOOT = ANIM_IDS.indexOf('shoot');
const ANIM_CAST = ANIM_IDS.indexOf('cast1');
const ANIM_SPAWN = ANIM_IDS.indexOf('spawn');
const scratch: Actor[] = [];
const LEASH = 16;
const statusCache = new Map<SummonDef, StatusOnHit[]>();
function attackStatuses(def: SummonDef): StatusOnHit[] {
  let s = statusCache.get(def);
  if (!s) {
    const id = def.attack.status;
    s = id ? [{ status: id, idx: STATUS_IDS.indexOf(id), chance: 1, duration: 0, stacks: 1 }] : [];
    statusCache.set(def, s);
  }
  return s;
}

export function countSummons(w: World, ownerId: number, def: SummonDef | null): number {
  let n = 0;
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (a.alive && a.kind === EntKind.Summon && a.ownerId === ownerId && (!def || a.summonDef === def)) n++;
  }
  return n;
}

/** Fire the owner's onSummon triggers once for a summoning ability / effect (`unit` = one of the new minions). */
export function notifySummoned(w: World, owner: Actor, unit: Actor): void {
  if (owner.ownerPlayer < 0 || owner.kind !== EntKind.Player) return;
  const p = w.players[owner.ownerPlayer];
  const def = unit.summonDef;
  if (p) fireTriggers(w, p, TE.onSummon, unit, def ? def.id : null, def ? def.tags : null);
}

/**
 * Spawn a summon for `owner`. `duration` 0 = SummonDef default.
 * `extra` = raised by a `summon` EffectOp: own pool (cap = SummonDef.cap), def numbers.
 * `hpPct` / `damageCoeff` > 0 override the def numbers (ability params), `cap` > 0 overrides the base cap of the
 * ability pool (the owner's minionCount is added in both cases).
 * Does NOT fire onSummon — the caller reports the whole group once with `notifySummoned`.
 */
export function spawnSummon(w: World, def: SummonDef, owner: Actor, x: number, y: number, duration = 0, extra = false, hpPct = 0, damageCoeff = 0, capOverride = 0): Actor {
  if (owner.statsDirty) refreshStats(owner);
  const cap = extra ? Math.max(1, def.cap) : Math.max(1, Math.round(capOverride > 0 ? capOverride : def.cap) + Math.round(owner.stats[S.minionCount]));
  // enforce the cap: replace the summon with the least remaining lifetime
  for (;;) {
    let n = 0;
    let oldest: Actor | null = null;
    for (let i = 0; i < w.actors.length; i++) {
      const a = w.actors[i];
      if (!a.alive || a.kind !== EntKind.Summon || a.ownerId !== owner.id || a.summonDef !== def || a.extraSummon !== extra) continue;
      n++;
      if (!oldest || a.life < oldest.life) oldest = a;
    }
    if (n < cap || !oldest) break;
    expireSummon(w, oldest);
  }
  const a = w.spawnActor(EntKind.Summon, owner.team);
  a.summonDef = def;
  a.defIndex = DB.summons.index(def.id);
  a.ownerId = owner.id;
  a.ownerPlayer = owner.ownerPlayer;
  a.radius = def.radius;
  a.scale = def.scale ?? 1;
  a.baseSpeed = def.ai === 'turret' || def.ai === 'decoy' ? 0 : def.speed;
  a.kbFactor = def.ai === 'turret' || def.ai === 'decoy' ? 0 : 1;
  a.level = owner.level;
  a.life = (duration > 0 ? duration : def.duration) * (1 + owner.stats[S.duration]);
  a.taunt = def.ai === 'decoy' ? 6 : def.taunt ? 4 : 0;
  a.extraSummon = extra;
  a.dmgCoeffMul = damageCoeff > 0 && def.damageCoeff > 0 ? damageCoeff / def.damageCoeff : 1;
  a.base.base(S.maxHp, Math.max(1, owner.maxHp * (hpPct > 0 ? hpPct : def.hpPct) * (1 + owner.stats[S.minionHp])));
  a.base.base(S.weaponDamage, owner.stats[S.weaponDamage] * (1 + owner.stats[S.minionDamage]));
  a.base.base(S.critChance, owner.stats[S.critChance]);
  a.base.base(S.critDamage, owner.stats[S.critDamage]);
  a.base.add[S.power] = owner.statAdd[S.power];
  a.base.more[S.power] = owner.statMul[S.power];
  for (let t = 0; t < DAMAGE_TYPES.length; t++) {
    a.base.add[S_DMG0 + t] = owner.statAdd[S_DMG0 + t];
    a.base.more[S_DMG0 + t] = owner.statMul[S_DMG0 + t];
  }
  refreshStats(a);
  a.hp = a.maxHp;
  teleportActor(w, a, x, y);
  a.facing = owner.facing;
  a.atkCd = 0.4;
  a.anim = ANIM_SPAWN;
  a.animSeq = 1;
  a.animDur = 0.4;
  a.animT = 0.4;
  w.emit({ t: 'spawn', ent: a.id, how: 'summon' });
  return a;
}

/** Remove a summon quietly (lifetime over, owner gone): death event, but no onDeath effects / triggers. */
export function expireSummon(w: World, a: Actor): void {
  if (!a.alive) return;
  a.alive = false;
  a.targetable = false;
  a.removeT = 0.3;
  w.emit({ t: 'death', ent: a.id, kind: a.kind, def: a.defIndex, x: a.x, y: a.y, elite: false, boss: false });
}

function startAnim(a: Actor, anim: number, dur: number): void {
  a.anim = anim;
  a.animSeq = (a.animSeq + 1) & 0xffff;
  a.animDur = dur;
  a.animT = dur;
}

function moveTowards(w: World, a: Actor, x: number, y: number, dt: number, stopDist: number): void {
  const dx = x - a.x;
  const dy = y - a.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d <= stopDist || d < 1e-4) return;
  const sp = a.baseSpeed * (1 + a.stats[S.moveSpeed]);
  const step = Math.min(sp * dt, d - stopDist);
  moveActor(w, a, (dx / d) * step, (dy / d) * step);
  a.facing = Math.atan2(dy, dx);
}

function lowestAlly(w: World, a: Actor, r: number): Actor | null {
  const n = w.queryTargets(a.x, a.y, r, a.team, scratch);
  let best: Actor | null = null;
  let bf = 0.95;
  for (let i = 0; i < n; i++) {
    const o = scratch[i];
    if (o === a) continue;
    const f = o.hp / o.maxHp;
    if (f < bf || (f === bf && best !== null && o.id < best.id)) {
      bf = f;
      best = o;
    }
  }
  return best;
}

function performAttack(w: World, a: Actor, def: SummonDef, tgt: Actor): void {
  const atk = def.attack;
  const amount = a.stats[S.weaponDamage] * def.damageCoeff * a.dmgCoeffMul;
  const dt = DTYPE_INDEX[atk.dtype];
  const statusIdx = atk.status ? STATUS_IDS.indexOf(atk.status) : -1;
  if (def.ai === 'healer') {
    healActor(w, a, tgt, amount);
    w.vfx('heal_nature', tgt.x, tgt.y, undefined, undefined, tgt.id);
    return;
  }
  const hfBase = hitFlagsOf(def.tags) | HF.Proc;
  if (atk.proj) {
    const pd = DB.projectiles.find(atk.proj);
    if (pd) {
      const p = spawnProjectile(w, pd, a, a.x, a.y, Math.atan2(tgt.y - a.y, tgt.x - a.x), amount, atk.dtype);
      p.hf = hfBase | HF.Ranged;
      p.tags = def.tags;
      p.abilityId = def.id;
      if (statusIdx >= 0) p.statuses = attackStatuses(def);
      return;
    }
  }
  if (atk.radius && atk.radius > 0) {
    const n = w.queryTargets(tgt.x, tgt.y, atk.radius, World.enemyTeam(a.team), scratch);
    for (let i = 0; i < n; i++) {
      const o = scratch[i];
      dealDamage(w, a, o, amount, dt, hfBase | HF.Aoe, def.id, def.tags);
      if (statusIdx >= 0 && o.alive) applyStatus(w, o, statusIdx, 1, 0, a);
    }
    w.vfx(`explosion_${atk.dtype}`, tgt.x, tgt.y, 0, atk.radius);
    return;
  }
  const dx = tgt.x - a.x;
  const dy = tgt.y - a.y;
  const reach = atk.range + a.radius + tgt.radius + 0.8;
  if (dx * dx + dy * dy > reach * reach) return; // target escaped during the windup
  dealDamage(w, a, tgt, amount, dt, hfBase | HF.Melee, def.id, def.tags);
  if (statusIdx >= 0 && tgt.alive) applyStatus(w, tgt, statusIdx, 1, 0, a);
  w.vfx(`hit_${atk.dtype}`, tgt.x, tgt.y);
}

/** Per-tick update of one summon. */
export function stepSummon(w: World, a: Actor, dt: number): void {
  const def = a.summonDef;
  if (!def) return;
  a.life -= dt;
  const owner = w.getActor(a.ownerId);
  if (!owner || !owner.active || (owner.kind !== EntKind.Player && !owner.alive)) {
    expireSummon(w, a);
    return;
  }
  if (a.life <= 0) {
    // the lifetime ran out: SummonDef.onDeath also fires on expiry (centred on the summon, owner's stats)
    expireSummon(w, a);
    if (def.onDeath) {
      effectOrigin.set = true;
      effectOrigin.x = a.x;
      effectOrigin.y = a.y;
      runEffects(w, def.onDeath, owner.alive ? owner : a, null, a.x, a.y, 1, HF.Proc, def.id);
    }
    return;
  }
  if ((a.cc & CC_NO_ACT) !== 0) {
    a.atkT = 0;
    return;
  }
  if (a.atkCd > 0) a.atkCd -= dt;
  const atk = def.attack;
  const enemyTeam = World.enemyTeam(a.team);

  // finish a windup
  if (a.atkT > 0) {
    a.atkT -= dt;
    if (a.atkT <= 0) {
      const tgt = w.getAlive(a.atkTargetId);
      if (tgt && (tgt.targetable || tgt.team === a.team)) {
        if (def.ai === 'kamikaze') {
          const n = w.queryTargets(a.x, a.y, atk.radius ?? 2.5, enemyTeam, scratch);
          const amount = a.stats[S.weaponDamage] * def.damageCoeff * a.dmgCoeffMul;
          for (let i = 0; i < n; i++) dealDamage(w, a, scratch[i], amount, DTYPE_INDEX[atk.dtype], hitFlagsOf(def.tags) | HF.Aoe | HF.Proc, def.id, def.tags);
          w.vfx(`explosion_${atk.dtype}`, a.x, a.y, 0, atk.radius ?? 2.5);
          killActor(w, a, null);
          return;
        }
        performAttack(w, a, def, tgt);
      }
      a.atkCd = atk.cooldown;
    }
    return;
  }

  // leash to the owner
  const odx = owner.x - a.x;
  const ody = owner.y - a.y;
  const od = Math.sqrt(odx * odx + ody * ody);
  if (od > LEASH && a.baseSpeed > 0) {
    teleportActor(w, a, owner.x - Math.cos(owner.facing) * 1.2, owner.y - Math.sin(owner.facing) * 1.2);
    return;
  }
  if (def.ai === 'decoy') return;
  const canMove = a.baseSpeed > 0 && (a.cc & CC_NO_MOVE) === 0;

  let tgt: Actor | null;
  if (def.ai === 'healer') tgt = lowestAlly(w, a, 12);
  else {
    tgt = a.atkTargetId ? w.getAlive(a.atkTargetId) : null;
    if (tgt && (!tgt.targetable || tgt.team === a.team)) tgt = null;
    if (!tgt || (w.tick + a.id) % 15 === 0) {
      const near = w.nearestTarget(a.x, a.y, def.ai === 'turret' ? atk.range + 1 : 12, enemyTeam);
      if (near) tgt = near;
    }
    if ((a.cc & CC.Confuse) !== 0) tgt = null;
  }
  a.atkTargetId = tgt ? tgt.id : 0;

  if (!tgt) {
    // idle: stay close to the owner
    if (canMove && od > 3) moveTowards(w, a, owner.x, owner.y, dt, 2.2);
    if (canMove) separate(w, a, dt);
    return;
  }
  const dx = tgt.x - a.x;
  const dy = tgt.y - a.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  const reach = atk.range + (atk.proj || def.ai === 'healer' ? 0 : a.radius + tgt.radius);
  if (d > reach) {
    if (canMove) moveTowards(w, a, tgt.x, tgt.y, dt, reach * 0.9);
  } else {
    a.facing = Math.atan2(dy, dx);
    if (def.ai === 'ranged' && canMove && d < atk.range * 0.4) {
      // back off a little to keep distance
      const sp = a.baseSpeed * (1 + a.stats[S.moveSpeed]) * 0.7 * dt;
      moveActor(w, a, (-dx / (d || 1)) * sp, (-dy / (d || 1)) * sp);
    }
    if (a.atkCd <= 0) {
      a.atkT = Math.max(0.01, atk.windup);
      startAnim(a, def.ai === 'healer' ? ANIM_CAST : atk.proj ? ANIM_SHOOT : ANIM_ATTACK, atk.windup + 0.25);
    }
  }
  if (canMove) separate(w, a, dt);
}
