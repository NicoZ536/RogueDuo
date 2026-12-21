/**
 * Impact layer: what a direct hit does besides damage. Called by dealDamage for every direct hit, before triggers run.
 *
 *  - knockback by weight class (light 0.3 m, medium 0.6 m, heavy 1 m; short eased motion, stops at walls).
 *    AbilityDef.params.knockback raises it (never lowers it), `knockback: 0`, channels and pulls switch it off.
 *  - flinch: normal enemies stop for a moment and lose light windups. Both have a recovery time per enemy, so a fast
 *    weapon never stun-locks. Elites, wardens and bosses never flinch.
 *  - stagger bar ("Taumel-Leiste"): elites, wardens, bosses and enemies behind a raised guard collect stagger damage
 *    (attack coefficient × weight factor — independent of level and gear). A full bar opens them for 1.5 s: the
 *    running attack breaks, the guard drops (for good on ordinary enemies), direct hits deal 20 % more.
 *  - presentation: per-hit direction / weight on `damage`, one `impact` / `hitstop` / `shake` per player and tick,
 *    `slowmo` for the last enemy of a wave and elite / boss kills, throw direction on `death`.
 *
 * The simulation itself never pauses or slows down: hitstop and slow motion are instructions for the renderers
 * (docs/GAME_FEEL.md "Umsetzung").
 */
import { ANIM_IDS } from '../../data/types';
import { DAMAGE_TYPES } from '../../shared/ids';
import { EntKind } from '../api';
import type { ResolvedAbility } from '../build/ability';
import { CC, TEAM_ENEMY, TEAM_PLAYER, type Actor } from '../core/entities';
import { S } from '../core/stats';
import type { World } from '../core/world';
import { KB_DECAY, KB_FORCE_PER_METRE, pushDir } from '../core/collision';
import { AI_ACTIVE, AI_IDLE, AI_WINDUP, aiCancelAttack } from '../enemies/ai';
import { HF } from './flags';
import { WEIGHT_HEAVY, WEIGHT_LIGHT, abilityWeight, isChannelled } from './weight';

/** Knockback distance in metres per weight class. */
export const KNOCKBACK_M = [0.3, 0.6, 1] as const;
/** Throw distance of a killed enemy in metres per weight class (sim side slide of the corpse). */
export const DEATH_THROW_M = [0.9, 1.5, 2.3] as const;
export const FLINCH_TIME = [0.16, 0.22, 0.3] as const;
/** Seconds after a flinch during which the same enemy does not flinch again. */
export const FLINCH_RECOVERY = 0.75;
/** Longest windup (seconds) a hit of the weight class interrupts on a normal enemy. */
export const INTERRUPT_WINDUP = [0.5, 0.65, 0.95] as const;
/** Seconds until the same enemy can be interrupted by a flinch again. */
export const INTERRUPT_RECOVERY = 2.2;

export const STAGGER_TIME = 1.5;
export const STAGGER_DAMAGE_MUL = 1.2;
/** Stagger damage = attack coefficient of the hit × this factor. */
export const STAGGER_WEIGHT = [0.8, 1, 1.3] as const;
/** Size of the stagger bar in attack coefficients (a basic attack chain deals about 2.3–3 per second). */
export const STAGGER_ELITE = 18;
export const STAGGER_WARDEN = 42;
export const STAGGER_BOSS = 66;
export const STAGGER_GUARD = 3.4;
/** Two players fill the bar together. */
export const STAGGER_TWO_PLAYERS = 1.6;
/** Every break makes the next one this much harder. */
export const STAGGER_GROWTH = 0.25;
/** The bar drains after this many seconds without a hit, by this share per second. */
export const STAGGER_HOLD = 4;
export const STAGGER_DRAIN = 0.15;

export const HITSTOP_MS = [30, 42, 70] as const;
export const HITSTOP_CRIT_MIN = 60;
export const HITSTOP_MAX = 90;
export const SLOWMO_DUR = 0.15;
export const SLOWMO_SCALE = 0.25;

const ANIM_HIT = ANIM_IDS.indexOf('hit');
const ANIM_IDLE = ANIM_IDS.indexOf('idle');
const ANIM_STUNNED = ANIM_IDS.indexOf('stunned');
const HIT_FX = DAMAGE_TYPES.map((t) => `hit_${t}`);
const HIT_FX_SCALE = [0.8, 1, 1.5] as const;
/** Per-target spark events of one swing are capped (a nova through 20 enemies does not need 20 of them). */
const MAX_SPARKS = 5;

/** Presentation data of the hit that is being processed (read by dealDamage for the `damage` event). */
export const hitInfo = { dir: 0, weight: -1 };

/** Enemies that show a stagger bar instead of flinching. */
export function isHeavyweight(e: Actor): boolean {
  return e.elite || e.boss || e.miniboss;
}

/** Raised frontal guard? Down while broken open; ordinary enemies never raise it again once it was broken. */
export function guardUp(e: Actor): boolean {
  return e.ai !== null && e.ai.guardHalf > 0 && e.staggerT <= 0 && (e.staggerCount === 0 || isHeavyweight(e));
}

/** Is a hit from `src` caught by the raised frontal guard of `e`? */
export function guardFaces(e: Actor, src: Actor): boolean {
  const ai = e.ai;
  if (!ai || !guardUp(e)) return false;
  let a = Math.atan2(src.y - e.y, src.x - e.x) - e.facing;
  a = Math.abs(a) % (Math.PI * 2);
  if (a > Math.PI) a = Math.PI * 2 - a;
  return a <= ai.guardHalf;
}

/** Capacity of the enemy's stagger bar (0 = has none). EnemyDef.ai.params.staggerMax overrides the default. */
export function staggerMax(w: World, e: Actor): number {
  const def = e.enemyDef;
  if (!def || e.passive) return 0;
  const own = def.ai.params?.staggerMax;
  const base = own !== undefined ? own * (e.elite ? STAGGER_ELITE / STAGGER_GUARD : 1) : e.boss ? STAGGER_BOSS : e.miniboss ? STAGGER_WARDEN : e.elite ? STAGGER_ELITE : guardUp(e) ? STAGGER_GUARD : 0;
  return base * (w.playerCount() > 1 && isHeavyweight(e) ? STAGGER_TWO_PLAYERS : 1) * (1 + STAGGER_GROWTH * e.staggerCount);
}

/** Mirror the bar into RunState.boss (additive field; `special` stays with the mechanics of the fight). */
function bossBar(w: World, e: Actor, value: number, open: boolean): void {
  const bar = w.run.boss;
  if (!bar || bar.ent !== e.id || (bar.stagger === value && bar.open === open)) return;
  bar.stagger = value;
  bar.open = open;
  w.run.rev++;
}

function showStagger(w: World, e: Actor, max: number): void {
  const q = max > 0 ? Math.min(20, Math.floor((e.stagger / max) * 20)) : 0;
  if (q === e.staggerShown) return;
  e.staggerShown = q;
  w.emit({ t: 'stagger', ent: e.id, state: 'fill', value: q / 20 });
  bossBar(w, e, q / 20, false);
}

function canBreak(w: World, e: Actor): boolean {
  const ai = e.ai;
  if (!ai || ai.spawnT > 0 || e.invulnT > 0 || (e.cc & (CC.Invulnerable | CC.Unstoppable)) !== 0 || !e.targetable) return false;
  if (ai.state !== AI_IDLE && ai.atkIdx >= 0 && e.enemyDef) {
    const atk = e.enemyDef.attacks[ai.atkIdx];
    if (atk && atk.params.unstoppable && (ai.state === AI_WINDUP || ai.state === AI_ACTIVE)) return false;
  }
  void w;
  return true;
}

function breakOpen(w: World, e: Actor): void {
  e.stagger = 0;
  e.staggerShown = 0;
  e.staggerCount++;
  e.staggerT = STAGGER_TIME;
  e.flinchT = 0;
  aiCancelAttack(w, e);
  if (e.ai) {
    e.ai.moveX = e.ai.moveY = 0;
    e.ai.gcd = Math.max(e.ai.gcd, 0.35);
  }
  e.anim = ANIM_STUNNED;
  e.animSeq = (e.animSeq + 1) & 0xffff;
  e.animDur = STAGGER_TIME;
  e.animT = STAGGER_TIME;
  w.emit({ t: 'stagger', ent: e.id, state: 'break', value: 1, dur: STAGGER_TIME });
  if (!w.eventsSaturated) w.emit({ t: 'float', text: 'Taumelt!', x: e.x, y: e.y, style: 'good' });
  bossBar(w, e, 1, true);
}

/**
 * Per-tick reaction state of an enemy (called by stepEnemy before the brain). Returns true while it cannot act.
 */
export function stepReaction(w: World, e: Actor, dt: number): boolean {
  if (e.staggerT > 0) {
    e.staggerT -= dt;
    if (e.staggerT > 0) return true;
    e.staggerT = 0;
    if (e.anim === ANIM_STUNNED) {
      e.anim = ANIM_IDLE;
      e.animDur = 0;
      e.animT = 0;
    }
    if (e.ai && e.ai.gcd < 0.35) e.ai.gcd = 0.35; // gets its bearings first
    w.emit({ t: 'stagger', ent: e.id, state: 'end', value: 0 });
    bossBar(w, e, 0, false);
    return false;
  }
  if (e.stagger > 0) {
    const max = staggerMax(w, e);
    if (e.stagger >= max && max > 0) {
      if (canBreak(w, e)) {
        breakOpen(w, e);
        return true;
      }
    } else if (w.time - e.staggerHitT > STAGGER_HOLD) {
      e.stagger = Math.max(0, e.stagger - max * STAGGER_DRAIN * dt);
      showStagger(w, e, max);
    }
  }
  if (e.flinchT > 0) {
    e.flinchT -= dt;
    return true;
  }
  return false;
}

function flinch(w: World, e: Actor, weight: number): void {
  const ai = e.ai;
  if (!ai || (e.cc & CC.Unstoppable) !== 0 || e.kbFactor <= 0) return;
  // brutes only react to heavy blows
  if (e.kbFactor <= 0.3 && weight < WEIGHT_HEAVY) return;
  const time = w.time;
  if (ai.state === AI_ACTIVE) return; // committed (charge, leap, volley)
  if (ai.state === AI_WINDUP) {
    const atk = e.enemyDef ? e.enemyDef.attacks[ai.atkIdx] : undefined;
    if (!atk || atk.params.unstoppable || atk.windup > INTERRUPT_WINDUP[weight] || time < e.interruptReadyAt || ai.atkT <= 0.05) return;
    aiCancelAttack(w, e);
    ai.gcd = Math.max(ai.gcd, 0.3);
    e.interruptReadyAt = time + INTERRUPT_RECOVERY;
  } else if (time < e.flinchReadyAt) return;
  e.flinchT = FLINCH_TIME[weight];
  e.flinchReadyAt = time + e.flinchT + FLINCH_RECOVERY;
  e.anim = ANIM_HIT;
  e.animSeq = (e.animSeq + 1) & 0xffff;
  e.animDur = 0.25;
  e.animT = 0.25;
}

function hurtPlayer(w: World, src: Actor, tgt: Actor, amount: number, dx: number, dy: number): void {
  const h = w.feel.hurt[tgt.ownerPlayer === 1 ? 1 : 0];
  h.active = true;
  h.frac += amount / tgt.maxHp;
  h.dirX += dx;
  h.dirY += dy;
  void src;
}

/**
 * A direct hit landed (hp already reduced, `kill` known; triggers and death handling still to come).
 * `weight` < 0 and a zero direction mean "derive it": weight from the ability, direction from source to target.
 */
export function onDirectHit(
  w: World,
  src: Actor,
  tgt: Actor,
  base: number,
  amount: number,
  hf: number,
  dt: number,
  abilityId: string | null,
  weight: number,
  dirX: number,
  dirY: number,
  crit: boolean,
  kill: boolean,
): void {
  let dx = dirX;
  let dy = dirY;
  let len = Math.sqrt(dx * dx + dy * dy);
  if (len < 1e-4) {
    dx = tgt.x - src.x;
    dy = tgt.y - src.y;
    len = Math.sqrt(dx * dx + dy * dy);
    if (len < 1e-4) {
      dx = Math.cos(src.facing);
      dy = Math.sin(src.facing);
      len = 1;
    }
  }
  dx /= len;
  dy /= len;
  hitInfo.dir = Math.atan2(dy, dx);
  hitInfo.weight = -1;
  tgt.hitTick = w.tick;
  tgt.hitDirX = dx;
  tgt.hitDirY = dy;
  tgt.hitWeight = WEIGHT_LIGHT;
  if (tgt.kind === EntKind.Player) {
    if (src.team === TEAM_ENEMY && (hf & (HF.Thorns | HF.Zone)) === 0) hurtPlayer(w, src, tgt, amount, dx, dy);
    return;
  }
  if (tgt.team !== TEAM_ENEMY || src.team !== TEAM_PLAYER || src.kind !== EntKind.Player) return;
  if ((hf & (HF.Proc | HF.Zone | HF.Thorns)) !== 0) return;

  const pl = src.player;
  const ab: ResolvedAbility | null = pl && abilityId ? pl.build.ability(abilityId) : null;
  const wt = weight >= 0 ? weight : ab ? abilityWeight(ab, 0) : WEIGHT_LIGHT;
  const channel = ab !== null && isChannelled(ab);
  hitInfo.weight = wt;
  tgt.hitWeight = wt;

  const guarded = guardFaces(tgt, src);
  if (!kill && tgt.kind === EntKind.Enemy) {
    const pushes = ab !== null && !channel && ab.params.knockback !== 0 && !((ab.params.pull ?? 0) > 0) && !((ab.params.knockback ?? 0) < 0);
    if (pushes) pushDir(tgt, dx, dy, KNOCKBACK_M[wt] * KB_FORCE_PER_METRE * (crit ? 1.15 : 1) * (guarded ? 0.3 : 1));
    if (tgt.staggerT <= 0) {
      if (guarded || isHeavyweight(tgt)) {
        const wd = src.stats[S.weaponDamage];
        let add = (base / (wd > 1 ? wd : 1)) * STAGGER_WEIGHT[wt];
        if (add > 6) add = 6;
        const max = staggerMax(w, tgt);
        if (max > 0) {
          tgt.stagger = Math.min(max, tgt.stagger + add);
          tgt.staggerHitT = w.time;
          showStagger(w, tgt, max);
        }
      } else flinch(w, tgt, wt);
    }
  }

  // ── one swing per player and tick ──────────────────────────────────────────
  const s = w.feel.swings[src.ownerPlayer === 1 ? 1 : 0];
  const melee = (hf & HF.Melee) !== 0;
  if (!s.active) {
    s.clear();
    s.active = true;
    s.channel = true;
  }
  let ms = channel ? 0 : HITSTOP_MS[wt];
  if (crit && !channel) ms = Math.max(HITSTOP_CRIT_MIN, ms + 18);
  if (kill) ms += 12;
  if (ms > HITSTOP_MAX) ms = HITSTOP_MAX;
  if (s.hits === 0 || wt > s.weight || (kill && s.kills === 0)) {
    s.x = tgt.x - dx * tgt.radius * 0.7;
    s.y = tgt.y - dy * tgt.radius * 0.7;
    s.dt = dt;
    s.ability = abilityId ?? '';
  }
  if (wt > s.weight) s.weight = wt;
  if (ms > s.ms) s.ms = ms;
  s.dirX += dx;
  s.dirY += dy;
  if (crit) s.crit = true;
  if (melee) s.melee = true;
  if (!channel) s.channel = false;
  s.hits++;
  if (kill) s.kills++;
  if (s.idCount < s.ids.length) s.ids[s.idCount++] = tgt.id;
  // melee swings have no projectile impact: directed sparks at the contact point
  if (melee && s.hits <= MAX_SPARKS && !w.eventsSaturated) {
    w.vfx(HIT_FX[dt], tgt.x - dx * tgt.radius * 0.7, tgt.y - dy * tgt.radius * 0.7, hitInfo.dir, HIT_FX_SCALE[wt] * (crit ? 1.3 : 1));
  }
}

/**
 * Throw a dying enemy in the direction of the hit that killed it (this tick). Returns the throw distance in metres
 * (0 = none: DoT kill, boss). The corpse slides in the simulation, so both devices show the same path.
 */
export function deathThrow(w: World, a: Actor): number {
  a.kx = a.ky = 0;
  if (a.hitTick !== w.tick || a.boss || a.kbFactor <= 0) return 0;
  const m = DEATH_THROW_M[a.hitWeight] * (a.miniboss || a.kbFactor <= 0.3 ? 0.4 : a.elite ? 0.6 : 1);
  a.kx = a.hitDirX * m * KB_DECAY;
  a.ky = a.hitDirY * m * KB_DECAY;
  return m;
}

/** Remember the most important kill of this tick (slow motion is decided in flushFeel). */
export function noteKill(w: World, a: Actor): void {
  if (a.passive || a.kind !== EntKind.Enemy) return;
  const rank = a.boss || a.miniboss ? 3 : a.elite ? 2 : 1;
  const f = w.feel;
  if (rank < f.killRank) return;
  f.killRank = rank;
  f.killEnt = a.id;
  f.killX = a.x;
  f.killY = a.y;
}

/** Are enemies of the running wave still waiting for their telegraphed entrance (expedition/encounter spawn jobs)? */
function spawnsPending(w: World): boolean {
  for (let i = 0; i < w.delayed.length; i++) {
    const d = w.delayed[i];
    if (d.fn !== null && typeof d.ref === 'object' && d.ref !== null && 'enc' in d.ref) return true;
  }
  return false;
}

/** End of the sim step: turn the collected hits into presentation events. */
export function flushFeel(w: World): void {
  const f = w.feel;
  for (let i = 0; i < 2; i++) {
    const s = f.swings[i];
    if (s.active) {
      s.active = false;
      const p = w.players[i];
      if (p && !w.eventsSaturated) {
        const dir = Math.atan2(s.dirY, s.dirX);
        const ent = p.actor.id;
        const weight = s.weight as 0 | 1 | 2;
        w.emit({ t: 'impact', ent, player: i, ability: s.ability, weight, dir, x: s.x, y: s.y, dtype: DAMAGE_TYPES[s.dt], crit: s.crit, hits: s.hits, kills: s.kills, melee: s.melee });
        if (s.ms > 0) {
          const targets: number[] = [];
          for (let k = 0; k < s.idCount; k++) targets.push(s.ids[k]);
          w.emit({ t: 'hitstop', ms: s.ms, ent: s.melee ? ent : 0, targets, player: i });
        }
        if (!s.channel && f.shakeTick !== w.tick && (weight === WEIGHT_HEAVY || s.kills >= 3)) {
          w.emit({ t: 'shake', amount: s.crit || s.kills >= 3 ? 0.34 : 0.26, dur: 0.16, player: i, dir, x: s.x, y: s.y });
        }
      }
    }
    const h = f.hurt[i];
    if (h.active) {
      h.active = false;
      if (!w.eventsSaturated) w.emit({ t: 'shake', amount: Math.min(0.6, 0.2 + h.frac * 1.6), dur: 0.18, player: i, dir: Math.atan2(h.dirY, h.dirX), hurt: true });
      h.frac = h.dirX = h.dirY = 0;
    }
  }
  if (f.killRank > 0) {
    const rank = f.killRank;
    f.killRank = 0;
    const last = rank === 1 && w.run.phase === 'combat' && w.enemiesAlive === 0 && !spawnsPending(w);
    if (rank > 1 || last) {
      w.emit({
        t: 'slowmo',
        dur: rank === 3 ? SLOWMO_DUR * 2 : SLOWMO_DUR,
        scale: SLOWMO_SCALE,
        reason: rank === 3 ? 'boss' : rank === 2 ? 'elite' : 'lastEnemy',
        ent: f.killEnt,
        x: f.killX,
        y: f.killY,
      });
    }
  }
}
