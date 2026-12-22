/**
 * Generic EffectOp executor. Used by triggers, status interactions, synergies, zones, projectiles (onHit),
 * consumables, enemy onDeath effects and scripts. Implements every op of the EffectOp union.
 *
 * Conventions
 *  - `scale` multiplies all magnitudes (damage, heal, shield, resource, soul energy, ult charge, buff stats).
 *  - Damage dealt by effects is always flagged HF.Proc (never fires onHit-like triggers → no proc loops).
 *  - "Enemies" are actors of the team opposing the source. Without a source (props, hazards) effects are
 *    neutral and hit actors of every team.
 *  - Nested effects are limited to a depth of 6.
 *  - `allies` = both standing players; `heal` and `status` ops additionally reach the source player's own summons
 *    within ALLY_SUMMON_RANGE. `soulEnergy` gains go through World.gainSoulEnergy (soulGain applies).
 *  - Heals fire the source player's onHeal — except in lists flagged HF.Quiet (trigger effects, potions); zone
 *    ticks (HF.Zone) are rate limited (see healActor).
 *  - `summon` ops create extra units in their own pool (size SummonDef.cap per owner and def) that never displace
 *    ability summons; onSummon fires once per op.
 */
import { DB } from '../../data/registry';
import type { EffectOp, EffectTarget } from '../../data/types';
import { STATUS_IDS } from '../../shared/ids';
import { knockback } from '../core/collision';
import { EntKind } from '../api';
import { TEAM_ENEMY, type Actor } from '../core/entities';
import { DTYPE_INDEX, S } from '../core/stats';
import { World } from '../core/world';
import { addBuff } from './buffs';
import { dealDamage, healActor, addShield } from './damage';
import { HF, hitFlagsOf } from './flags';
import { applyStatus, cleanse, refreshStats } from './status';
import { spawnProjectile } from '../abilities/projectiles';
import { spawnZone } from '../abilities/zones';
import { notifySummoned, spawnSummon } from '../abilities/summons';
import { synergyOnAbilityAt } from '../coop/synergy';

export class EffectCtx {
  w!: World;
  src: Actor | null = null;
  tgt: Actor | null = null;
  x = 0;
  y = 0;
  scale = 1;
  hf = 0;
  abilityId: string | null = null;
  /** Team of the source (-1 = neutral). */
  team = -1;
  /** Attack damage used for `coeff` (source weaponDamage or a snapshot). */
  wd = 0;
  /**
   * Per-hit base damage set by whoever spawned the zone / trap (attack damage × coeff). When >= 0 it replaces
   * the `coeff` of damage ops (ops with `flat` / `pctTargetMaxHp` keep their own magnitude); -1 = none.
   */
  baseAmount = -1;
  /** Position used by 'aoeSelf' / 'nearest' / 'random' instead of the source's position (see effectOrigin). */
  hasOrigin = false;
  ox = 0;
  oy = 0;
  /** Overrides for `pctMaxHp` / `coeff` of heal ops (zones spawned by abilities with healPct / healCoeff params); -1 = none. */
  healPct = -1;
  healCoeff = -1;
}

/** Summons of the source player within this range count as 'allies' for heal / status ops. */
export const ALLY_SUMMON_RANGE = 12;

/**
 * Optional origin for the next runEffects call (consumed at entry): self-centred area ops are evaluated at
 * this point while magnitudes still use the source's stats (summon death effects, echoes).
 */
export const effectOrigin = { set: false, x: 0, y: 0 };
/**
 * Optional heal overrides for the next runEffects call (consumed at entry): replace `pctMaxHp` / `coeff` of the
 * heal ops that define them (-1 = keep the op's own number). Used by zone ticks.
 */
export const effectHeal = { pct: -1, coeff: -1 };

export type EffectScript = (c: EffectCtx, args: Record<string, number | string | boolean>) => void;
const scripts = new Map<string, EffectScript>();
/** Register a script for `{ op: 'script', id }` effects. */
export function registerEffectScript(id: string, fn: EffectScript): void {
  scripts.set(id, fn);
}
export function getEffectScript(id: string): EffectScript | undefined {
  return scripts.get(id);
}

const MAX_DEPTH = 6;
const ctxPool: EffectCtx[] = [];
const targetPool: Actor[][] = [];
for (let i = 0; i < MAX_DEPTH; i++) {
  ctxPool.push(new EffectCtx());
  targetPool.push([]);
}
let depth = 0;
const hfCache = new WeakMap<object, number>();
const visited: number[] = [];
const scratch: Actor[] = [];

function opFlags(op: { tags?: string[] }): number {
  if (!op.tags) return 0;
  let f = hfCache.get(op);
  if (f === undefined) {
    f = hitFlagsOf(op.tags);
    hfCache.set(op, f);
  }
  return f;
}

function partnerOf(w: World, a: Actor | null): Actor | null {
  if (!a || a.ownerPlayer < 0) return null;
  const p = w.partnerOf(a.ownerPlayer);
  return p && p.actor.alive && !p.actor.downed ? p.actor : null;
}

/** Resolve an EffectTarget into `out`. */
function collect(c: EffectCtx, target: EffectTarget, radius: number | undefined, out: Actor[]): void {
  const w = c.w;
  out.length = 0;
  const src = c.src;
  const enemyTeam = c.team < 0 ? -1 : World.enemyTeam(c.team);
  switch (target) {
    case 'target':
      if (c.tgt && c.tgt.alive) out.push(c.tgt);
      break;
    case 'self':
      if (src && src.alive) out.push(src);
      break;
    case 'partner': {
      const p = partnerOf(w, src);
      if (p) out.push(p);
      break;
    }
    case 'allies':
      if (c.team === TEAM_ENEMY) {
        if (src) w.queryTargets(src.x, src.y, radius ?? 8, TEAM_ENEMY, out);
      } else {
        for (let i = 0; i < 2; i++) {
          const p = w.players[i];
          if (p && p.actor.alive && !p.actor.downed) out.push(p.actor);
        }
      }
      break;
    case 'lowestAlly': {
      let best: Actor | null = null;
      if (c.team === TEAM_ENEMY) {
        if (src) {
          const n = w.queryTargets(src.x, src.y, radius ?? 10, TEAM_ENEMY, scratch);
          for (let i = 0; i < n; i++) if (!best || scratch[i].hp / scratch[i].maxHp < best.hp / best.maxHp) best = scratch[i];
        }
      } else {
        for (let i = 0; i < 2; i++) {
          const p = w.players[i];
          if (p && p.actor.alive && !p.actor.downed && (!best || p.actor.hp / p.actor.maxHp < best.hp / best.maxHp)) best = p.actor;
        }
      }
      if (best) out.push(best);
      break;
    }
    case 'aoeTarget':
      w.queryTargets(c.tgt ? c.tgt.x : c.x, c.tgt ? c.tgt.y : c.y, radius ?? 3, enemyTeam, out);
      break;
    case 'aoeSelf':
      w.queryTargets(c.hasOrigin ? c.ox : src ? src.x : c.x, c.hasOrigin ? c.oy : src ? src.y : c.y, radius ?? 3, enemyTeam, out);
      break;
    case 'nearest': {
      const a = w.nearestTarget(c.hasOrigin ? c.ox : src ? src.x : c.x, c.hasOrigin ? c.oy : src ? src.y : c.y, radius ?? 12, enemyTeam, src ? src.id : 0);
      if (a) out.push(a);
      break;
    }
    case 'random': {
      const n = w.queryTargets(c.hasOrigin ? c.ox : src ? src.x : c.x, c.hasOrigin ? c.oy : src ? src.y : c.y, radius ?? 12, enemyTeam, scratch);
      if (n > 0) {
        // sort-free deterministic pick: choose by index in query order (stable for a given world state)
        let a = scratch[w.rng.combat.int(0, n - 1)];
        if (a === src && n > 1) a = scratch[(scratch.indexOf(a) + 1) % n];
        if (a !== src) out.push(a);
      }
      break;
    }
    case 'allEnemies':
      for (let i = 0; i < w.actors.length; i++) {
        const a = w.actors[i];
        if (a.targetable && a !== src && (enemyTeam < 0 || a.team === enemyTeam)) out.push(a);
      }
      break;
  }
}

/** Append the alive summons of the source's player within ALLY_SUMMON_RANGE (heal / status ops on 'allies'). */
function addOwnSummons(c: EffectCtx, out: Actor[]): void {
  const src = c.src;
  if (!src || src.ownerPlayer < 0) return;
  const actors = c.w.actors;
  for (let i = 0; i < actors.length; i++) {
    const a = actors[i];
    if (!a.alive || a.kind !== EntKind.Summon || a.ownerPlayer !== src.ownerPlayer) continue;
    const dx = a.x - src.x;
    const dy = a.y - src.y;
    if (dx * dx + dy * dy <= ALLY_SUMMON_RANGE * ALLY_SUMMON_RANGE) out.push(a);
  }
}

function magnitude(c: EffectCtx, tgt: Actor | null, coeff: number | undefined, flat: number | undefined, pct: number | undefined, bossTenth: boolean): number {
  let v = 0;
  if (coeff) v += coeff * c.wd;
  if (flat) v += flat;
  if (pct && tgt) v += pct * tgt.maxHp * (bossTenth && tgt.boss ? 0.1 : 1);
  return v * c.scale;
}

function execOp(c: EffectCtx, op: EffectOp, targets: Actor[]): void {
  const w = c.w;
  const src = c.src;
  switch (op.op) {
    case 'damage': {
      collect(c, op.target, op.radius, targets);
      const dt = DTYPE_INDEX[op.dtype];
      const aoe = op.target === 'aoeTarget' || op.target === 'aoeSelf' || op.target === 'allEnemies';
      const hf = c.hf | ((c.hf & HF.TickHit) !== 0 ? 0 : HF.Proc) | opFlags(op) | (op.canCrit === false ? HF.NoCrit : 0) | (aoe ? HF.Aoe : 0);
      const override = c.baseAmount >= 0 && op.flat === undefined && op.pctTargetMaxHp === undefined;
      let last: Actor | null = null;
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        const amount = override ? c.baseAmount * c.scale : magnitude(c, t, op.coeff, op.flat, op.pctTargetMaxHp, true);
        dealDamage(w, src, t, amount, dt, hf, c.abilityId, op.tags ?? null);
        if (op.vfx) w.vfx(op.vfx, t.x, t.y);
        last = t;
      }
      // tagged effect damage counts as an "ability half" for zone synergies (e.g. explosive detonations)
      if (op.tags && src && src.ownerPlayer >= 0 && w.zones.length > 0 && (c.hf & (HF.NoReact | HF.Zone)) === 0) {
        const cx = aoe && op.target !== 'aoeSelf' ? (c.tgt ? c.tgt.x : c.x) : last ? last.x : c.x;
        const cy = aoe && op.target !== 'aoeSelf' ? (c.tgt ? c.tgt.y : c.y) : last ? last.y : c.y;
        synergyOnAbilityAt(w, src.ownerPlayer, src, op.tags, cx, cy, op.radius ?? 1, null, c.abilityId);
      }
      if (op.vfx && targets.length === 0 && aoe) w.vfx(op.vfx, c.tgt ? c.tgt.x : c.x, c.tgt ? c.tgt.y : c.y);
      // a victim of the triggering hit takes nothing any more, but the chain still starts from it
      if (!last && (op.target === 'target' || op.target === 'aoeTarget') && c.tgt && !c.tgt.alive) last = c.tgt;
      if (op.chains && last) {
        visited.length = 0;
        for (let i = 0; i < targets.length; i++) visited.push(targets[i].id);
        let from = last;
        const team = c.team < 0 ? -1 : World.enemyTeam(c.team);
        for (let k = 0; k < op.chains; k++) {
          const n = w.queryTargets(from.x, from.y, 7, team, scratch);
          let next: Actor | null = null;
          let bd = Infinity;
          for (let i = 0; i < n; i++) {
            const a = scratch[i];
            if (a === src || visited.includes(a.id)) continue;
            const dx = a.x - from.x;
            const dy = a.y - from.y;
            const d = dx * dx + dy * dy;
            if (d < bd || (d === bd && next !== null && a.id < next.id)) {
              bd = d;
              next = a;
            }
          }
          if (!next) break;
          visited.push(next.id);
          if (!w.eventsSaturated) w.emit({ t: 'vfx', fx: op.vfx ?? `chain_${op.dtype}`, x: from.x, y: from.y, x2: next.x, y2: next.y });
          dealDamage(w, src, next, magnitude(c, next, op.coeff, op.flat, op.pctTargetMaxHp, true), dt, hf, c.abilityId, op.tags ?? null);
          from = next;
        }
      }
      break;
    }
    case 'status': {
      collect(c, op.target, op.radius, targets);
      if (op.target === 'allies' && c.team !== TEAM_ENEMY) addOwnSummons(c, targets);
      const idx = STATUS_IDS.indexOf(op.status);
      let chance = op.chance ?? 1;
      if (chance < 1 && src) chance *= 1 + src.stats[S.statusChance];
      for (let i = 0; i < targets.length; i++) {
        if (chance < 1 && w.rng.combat.next() >= chance) continue;
        applyStatus(w, targets[i], idx, op.stacks ?? 1, op.duration ?? 0, src, (c.hf & HF.NoReact) !== 0);
      }
      break;
    }
    case 'cleanse':
      collect(c, op.target, undefined, targets);
      for (let i = 0; i < targets.length; i++) cleanse(w, targets[i], op.count ?? 0);
      break;
    case 'heal': {
      collect(c, op.target, op.radius, targets);
      if (op.target === 'allies' && c.team !== TEAM_ENEMY) addOwnSummons(c, targets);
      const coeff = op.coeff !== undefined && c.healCoeff >= 0 ? c.healCoeff : op.coeff;
      const pct = op.pctMaxHp !== undefined && c.healPct >= 0 ? c.healPct : op.pctMaxHp;
      const quiet = (c.hf & HF.Quiet) !== 0;
      const zoneTick = (c.hf & HF.Zone) !== 0;
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        healActor(w, src, t, magnitude(c, t, coeff, op.flat, pct, false), quiet, zoneTick);
        if (op.vfx) w.vfx(op.vfx, t.x, t.y, undefined, undefined, t.id);
      }
      break;
    }
    case 'shield':
      collect(c, op.target, undefined, targets);
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        addShield(w, src, t, magnitude(c, t, op.coeff, op.flat, op.pctMaxHp, false), op.duration);
      }
      break;
    case 'buff':
      collect(c, op.target, undefined, targets);
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        const dur = op.duration > 0 && src ? op.duration * (1 + src.stats[S.duration]) : op.duration;
        addBuff(t, op.id, op.name ?? '', op.icon ?? 'aura', op.stats, dur, op.maxStacks ?? 1, c.scale, !!src && src.team !== t.team);
      }
      break;
    case 'resource':
      collect(c, op.target ?? 'self', undefined, targets);
      for (let i = 0; i < targets.length; i++) {
        const p = targets[i].player;
        if (!p) continue;
        const max = targets[i].stats[S.resourceMax];
        let v = p.resource + ((op.amount ?? 0) + (op.pct ?? 0) * max) * c.scale;
        if (v > max) v = max;
        if (v < 0) v = 0;
        p.resource = v;
      }
      break;
    case 'soulEnergy':
      // gains are scaled by the team's soulGain; negative amounts are plain costs
      w.gainSoulEnergy(op.amount * c.scale);
      break;
    case 'ultCharge':
      collect(c, op.target ?? 'self', undefined, targets);
      for (let i = 0; i < targets.length; i++) {
        const p = targets[i].player;
        if (!p) continue;
        p.ultCharge = Math.max(0, Math.min(100, p.ultCharge + op.amount * c.scale));
      }
      break;
    case 'cooldown': {
      const p = src && src.ownerPlayer >= 0 ? w.players[src.ownerPlayer] : null;
      if (!p) break;
      const sel = op.ability;
      for (let i = 0; i < p.slots.length; i++) {
        const s = p.slots[i];
        if (!s.ab || s.cd <= 0) continue;
        let match: boolean;
        if (sel === undefined) match = s.ab.def.slot === 'skill';
        else if (sel.startsWith('slot:')) match = s.ab.def.slot === sel.slice(5);
        else if (sel.startsWith('tag:')) match = s.ab.tags.includes(sel.slice(4));
        else match = s.ab.id === sel;
        if (!match) continue;
        if (op.seconds) s.cd -= op.seconds * c.scale;
        if (op.pct) s.cd *= 1 - Math.min(1, op.pct * c.scale);
        if (s.cd < 0.001) s.cd = 0.001; // the slot timer grants the charge on its next tick
      }
      break;
    }
    case 'projectile': {
      if (!src) break;
      const def = DB.projectiles.find(op.proj);
      if (!def) break;
      const count = Math.max(1, op.count ?? 1);
      let dir = src.facing;
      if (op.aim === 'target') {
        const tx = c.tgt ? c.tgt.x : c.x;
        const ty = c.tgt ? c.tgt.y : c.y;
        if (tx !== src.x || ty !== src.y) dir = Math.atan2(ty - src.y, tx - src.x);
      } else if (op.aim === 'nearest') {
        const a = w.nearestTarget(src.x, src.y, 14, World.enemyTeam(src.team), src.id);
        if (a) dir = Math.atan2(a.y - src.y, a.x - src.x);
      } else if (op.aim === 'random') dir = w.rng.combat.range(-Math.PI, Math.PI);
      const ring = op.aim === 'ring';
      const spread = ((op.spreadDeg ?? (count > 1 ? 12 * (count - 1) : 0)) * Math.PI) / 180;
      for (let i = 0; i < count; i++) {
        let d: number;
        if (ring) d = dir + (i / count) * Math.PI * 2;
        else if (count === 1) d = dir;
        else d = dir - spread / 2 + (spread * i) / (count - 1);
        const p = spawnProjectile(w, def, src, src.x, src.y, d, op.coeff * c.wd * c.scale, op.dtype);
        p.hf = c.hf | HF.Proc | opFlags(op) | HF.Ranged;
        p.abilityId = c.abilityId;
        p.tags = op.tags ?? def.tags ?? null;
      }
      break;
    }
    case 'zone': {
      const def = DB.zones.find(op.zone);
      if (!def) break;
      let x = c.x;
      let y = c.y;
      if (op.at === 'self' && src) {
        x = src.x;
        y = src.y;
      } else if (op.at === 'partner') {
        // position only: a downed partner still marks the spot (onAllyDowned)
        const pp = src && src.ownerPlayer >= 0 ? w.partnerOf(src.ownerPlayer) : null;
        if (!pp || pp.dead) break;
        x = pp.actor.x;
        y = pp.actor.y;
      } else if (c.tgt) {
        x = c.tgt.x;
        y = c.tgt.y;
      }
      const z = spawnZone(w, def, src, x, y, op.radius ?? 0, op.duration ?? 0);
      if (!src) z.team = c.team < 0 ? TEAM_ENEMY : c.team;
      z.scale = c.scale;
      z.snap = c.wd;
      if (op.coeff !== undefined) z.amount = op.coeff * c.wd;
      if (op.dtype) z.dtype = op.dtype;
      z.hf = c.hf | HF.Proc | HF.Aoe;
      z.abilityId = c.abilityId;
      break;
    }
    case 'summon': {
      if (!src) break;
      const def = DB.summons.find(op.summon);
      if (!def) break;
      // the owner of effect summons is always the player actor (a minion's death may raise another minion)
      const owner = src.kind === EntKind.Summon ? (w.getAlive(src.ownerId) ?? src) : src;
      const n = Math.max(1, op.count ?? 1);
      const atTarget = op.at === 'target';
      let first: Actor | null = null;
      for (let i = 0; i < n; i++) {
        const ang = owner.facing + (i / n) * Math.PI * 2 + 0.6;
        const bx = atTarget ? (c.tgt ? c.tgt.x : c.x) : owner.x;
        const by = atTarget ? (c.tgt ? c.tgt.y : c.y) : owner.y;
        const m = spawnSummon(w, def, owner, bx + Math.cos(ang) * 1.2, by + Math.sin(ang) * 1.2, op.duration ?? 0, true);
        if (!first) first = m;
      }
      if (first) notifySummoned(w, owner, first);
      break;
    }
    case 'knockback': {
      collect(c, op.target, op.radius, targets);
      const fx = op.target === 'aoeTarget' ? (c.tgt ? c.tgt.x : c.x) : src ? src.x : c.x;
      const fy = op.target === 'aoeTarget' ? (c.tgt ? c.tgt.y : c.y) : src ? src.y : c.y;
      for (let i = 0; i < targets.length; i++) knockback(targets[i], fx, fy, op.force);
      break;
    }
    case 'vfx': {
      const self = op.at === 'self' && src && !c.hasOrigin;
      w.vfx(op.fx, self ? src.x : c.tgt ? c.tgt.x : c.x, self ? src.y : c.tgt ? c.tgt.y : c.y, undefined, op.scale);
      break;
    }
    case 'script': {
      const fn = scripts.get(op.id);
      if (fn) fn(c, op.args ?? EMPTY_ARGS);
      break;
    }
  }
}
const EMPTY_ARGS: Record<string, number | string | boolean> = Object.freeze({});

/**
 * Execute a list of effects.
 * @param src   acting actor (may be null: neutral effects)
 * @param tgt   the event's target (hit enemy, healed ally …), may be null
 * @param x,y   event position (used when there is no target)
 * @param scale magnitude multiplier
 * @param hf    extra hit flags for damage ops (HF.NoReact also suppresses status interactions of status ops)
 * @param baseAmount  per-hit base damage replacing the coeff of damage ops (zone ticks / traps); -1 = none
 * @param wd    attack damage override for `coeff` when the source is gone (-1 = use the source's weaponDamage)
 * @param team  team override (-2 = the source's team, -1 = neutral)
 */
export function runEffects(
  w: World,
  ops: readonly EffectOp[],
  src: Actor | null,
  tgt: Actor | null,
  x: number,
  y: number,
  scale = 1,
  hf = 0,
  abilityId: string | null = null,
  baseAmount = -1,
  wd = -1,
  team = -2,
): void {
  const hasOrigin = effectOrigin.set;
  effectOrigin.set = false;
  const healPct = effectHeal.pct;
  const healCoeff = effectHeal.coeff;
  effectHeal.pct = -1;
  effectHeal.coeff = -1;
  if (depth >= MAX_DEPTH || ops.length === 0) return;
  const c = ctxPool[depth];
  const targets = targetPool[depth];
  depth++;
  c.w = w;
  c.src = src;
  c.tgt = tgt;
  c.x = x;
  c.y = y;
  c.scale = scale;
  c.hf = hf;
  c.abilityId = abilityId;
  c.team = team !== -2 ? team : src ? src.team : -1;
  if (src && src.statsDirty) refreshStats(src);
  c.wd = wd >= 0 ? wd : src ? src.stats[S.weaponDamage] : 0;
  c.baseAmount = baseAmount;
  c.hasOrigin = hasOrigin;
  c.ox = effectOrigin.x;
  c.oy = effectOrigin.y;
  c.healPct = healPct;
  c.healCoeff = healCoeff;
  try {
    for (let i = 0; i < ops.length; i++) execOp(c, ops[i], targets);
  } finally {
    // a throwing script must not leave the nesting counter stuck
    depth--;
    c.src = null;
    c.tgt = null;
  }
}
