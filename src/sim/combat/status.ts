/**
 * Status system: implements StatusDef rules (stacking modes, ticks, stat mods, flags, hard CC vs unstoppable /
 * ccResist, immunity windows) and status↔status interactions (StatusInteractionDef with `incomingStatus`).
 * Hit interactions (`incomingDtype` / any hit) are evaluated by the damage pipeline via `hitInteractions`.
 *
 * Engine rules beyond the data:
 *  - kind 'buff' + tickInterval + (tickPctMaxHp | tickCoeff)  → heals instead of dealing damage (regen).
 *  - gaining a status with flag 'unstoppable' removes all hard-CC statuses.
 *  - 'barrier' stacks each negate one direct hit (see combat/damage).
 *  - 'stealth' ends when the actor deals direct damage; that hit is a guaranteed crit (see combat/damage).
 */
import { DB } from '../../data/registry';
import type { StatMod, StatusDef, StatusFlag, StatusInteractionDef } from '../../data/types';
import { DAMAGE_TYPES, STATUS_IDS, type StatusId } from '../../shared/ids';
import { EntKind } from '../api';
import { CC, type Actor, TEAM_ENEMY } from '../core/entities';
import { S, StatBlock, finalizeStats } from '../core/stats';
import type { World } from '../core/world';
import { HF } from './flags';
import { dealDamage, healActor, hitOpt } from './damage';
import { runEffects } from './effects';
import { TE, fireTriggers } from './triggers';
import { synergyOnStatus } from '../coop/synergy';

export interface StatusInfo {
  def: StatusDef;
  idx: number;
  bit: number;
  cc: number;
  debuff: boolean;
  stats: readonly StatMod[] | null;
  ticks: boolean;
  heals: boolean;
  dtypeIdx: number;
}

export interface InteractionInfo {
  def: StatusInteractionDef;
  /** Index for per-actor icd storage. */
  index: number;
  hasIdx: number;
  incomingStatus: number;
  /** -1 = any damage type. */
  incomingDtype: number;
  /** Consuming interaction that only turns `has` into one other status on the target (chill → freeze): its index, else -1. */
  turnsInto: number;
}

const FLAG_CC: Record<StatusFlag, number> = {
  stun: CC.Stun,
  root: CC.Root,
  freeze: CC.Freeze,
  silence: CC.Silence,
  confuse: CC.Confuse,
  fear: CC.Fear,
  blind: CC.Blind,
  stealth: CC.Stealth,
  invulnerable: CC.Invulnerable,
  unstoppable: CC.Unstoppable,
};

let table: (StatusInfo | null)[] = [];
/** Interactions triggered by an incoming status, bucketed by that status index. */
let ixByIncoming: InteractionInfo[][] = [];
/** Interactions triggered by hits, bucketed by the status the target must have. */
let ixHitByHas: InteractionInfo[][] = [];
let ixCount = 0;
let hardCcMask = 0;
let tableKey = -1;

function ensureTables(): void {
  const key = DB.statuses.size * 1000 + DB.statusInteractions.size;
  if (key === tableKey) return;
  tableKey = key;
  table = [];
  hardCcMask = 0;
  for (let i = 0; i < STATUS_IDS.length; i++) {
    const def = DB.statuses.find(STATUS_IDS[i]);
    if (!def) {
      table.push(null);
      continue;
    }
    let cc = 0;
    if (def.flags) for (const f of def.flags) cc |= FLAG_CC[f] ?? 0;
    const ticks = !!def.tickInterval && def.tickInterval > 0 && ((def.tickCoeff ?? 0) > 0 || (def.tickPctMaxHp ?? 0) > 0);
    table.push({
      def,
      idx: i,
      bit: 1 << i,
      cc,
      debuff: def.kind !== 'buff',
      stats: def.stats && def.stats.length > 0 ? def.stats : null,
      ticks,
      heals: ticks && def.kind === 'buff',
      dtypeIdx: def.dtype ? DAMAGE_TYPES.indexOf(def.dtype) : 0,
    });
    if (def.hardCc) hardCcMask |= 1 << i;
  }
  ixByIncoming = STATUS_IDS.map(() => []);
  ixHitByHas = STATUS_IDS.map(() => []);
  const all = DB.statusInteractions.all();
  ixCount = all.length;
  for (let i = 0; i < all.length; i++) {
    const def = all[i];
    const info: InteractionInfo = {
      def,
      index: i,
      hasIdx: STATUS_IDS.indexOf(def.has),
      incomingStatus: def.incomingStatus ? STATUS_IDS.indexOf(def.incomingStatus) : -1,
      incomingDtype: def.incomingDtype ? DAMAGE_TYPES.indexOf(def.incomingDtype) : -1,
      turnsInto: turnsInto(def),
    };
    if (info.hasIdx < 0) continue;
    if (info.incomingStatus >= 0) ixByIncoming[info.incomingStatus].push(info);
    else ixHitByHas[info.hasIdx].push(info);
  }
}

function turnsInto(def: StatusInteractionDef): number {
  if (!def.consume || !def.blockIncoming || !def.effects || def.effects.length !== 1) return -1;
  const op = def.effects[0];
  return op.op === 'status' && op.target === 'target' ? STATUS_IDS.indexOf(op.status) : -1;
}

/** Would status `idx` be rejected by the target right now (immunity, immunity window, unstoppable, full CC resistance)? */
function rejects(w: World, tgt: Actor, idx: number): boolean {
  const info = table[idx];
  if (!info) return true;
  if (info.debuff && (tgt.statusImmuneMask & info.bit) !== 0) return true;
  if (info.def.hardCc && (tgt.cc & CC.Unstoppable) !== 0) return true;
  if (w.time < tgt.immuneUntil[idx]) return true;
  if (info.def.kind !== 'cc') return false;
  if (tgt.statsDirty) refreshStats(tgt);
  return tgt.stats[S.ccResist] >= 1;
}

export function statusInfo(idx: number): StatusInfo | null {
  ensureTables();
  return table[idx] ?? null;
}
export function statusIndex(id: StatusId): number {
  return STATUS_IDS.indexOf(id);
}
/** Hit interactions for targets having status `hasIdx` (damage pipeline). */
export function hitInteractions(hasIdx: number): readonly InteractionInfo[] {
  ensureTables();
  return ixHitByHas[hasIdx];
}
/** Check and arm the per-target internal cooldown of an interaction. */
export function interactionReady(w: World, a: Actor, ix: InteractionInfo): boolean {
  const icd = ix.def.icd ?? 0;
  if (icd <= 0) return true;
  if (!a.ixReady || a.ixReady.length < ixCount) a.ixReady = new Float32Array(Math.max(ixCount, 16));
  if (w.time < a.ixReady[ix.index]) return false;
  a.ixReady[ix.index] = w.time + icd;
  return true;
}

export function hasStatus(a: Actor, id: StatusId): boolean {
  return (a.statusMask & (1 << STATUS_IDS.indexOf(id))) !== 0;
}
export function statusStacks(a: Actor, id: StatusId): number {
  const i = STATUS_IDS.indexOf(id);
  return (a.statusMask & (1 << i)) !== 0 ? a.st[i].stacks : 0;
}

const dyn = new StatBlock();
/** Recompute the final stats of an actor from its base block, statuses and buffs. */
export function refreshStats(a: Actor): void {
  a.statsDirty = false;
  a.statsRev++;
  let any = false;
  if (a.statusMask !== 0 || a.buffCount > 0) {
    dyn.clear();
    let m = a.statusMask;
    while (m !== 0) {
      const low = m & -m;
      const i = 31 - Math.clz32(low);
      m ^= low;
      const info = table[i];
      if (info && info.stats) {
        dyn.applyMods(info.stats, a.st[i].stacks);
        any = true;
      }
    }
    for (let i = 0; i < a.buffCount; i++) {
      const b = a.buffs[i];
      dyn.applyMods(b.stats, b.stacks * b.scale);
      any = true;
    }
  }
  finalizeStats(a.base, any ? dyn : null, a.stats, a.statAdd, a.statMul);
  const maxHp = a.stats[S.maxHp];
  if (maxHp !== a.maxHp) {
    a.maxHp = maxHp;
    if (a.hp > maxHp) a.hp = maxHp;
  }
}
export function ensureStats(a: Actor): void {
  if (a.statsDirty) refreshStats(a);
}

function recomputeMasks(a: Actor): void {
  let cc = 0;
  let debuff = 0;
  let m = a.statusMask;
  while (m !== 0) {
    const low = m & -m;
    const i = 31 - Math.clz32(low);
    m ^= low;
    const info = table[i];
    if (!info) continue;
    cc |= info.cc;
    if (info.debuff) debuff |= low;
  }
  a.cc = cc;
  a.debuffMask = debuff;
}

function miss(w: World, a: Actor, reason: 'dodge' | 'immune' | 'block'): void {
  if (!w.eventsSaturated) w.emit({ t: 'miss', target: a.id, x: a.x, y: a.y, reason });
}

/**
 * Apply a status. Returns true if the status was applied (or stacked / refreshed).
 * @param duration 0 = StatusDef default
 * @param noReact  skip status interactions and synergies (used for effects spawned by interactions)
 */
export function applyStatus(w: World, tgt: Actor, idx: number, stacks: number, duration: number, src: Actor | null, noReact = false): boolean {
  ensureTables();
  const info = table[idx];
  if (!info || !tgt.alive) return false;
  const def = info.def;
  const bit = info.bit;
  if (info.debuff) {
    if (tgt.downed) return false;
    if ((tgt.statusImmuneMask & bit) !== 0) {
      miss(w, tgt, 'immune');
      return false;
    }
    if (tgt.invulnT > 0 || tgt.godmode || (tgt.cc & CC.Invulnerable) !== 0) return false;
  }
  if (def.hardCc && (tgt.cc & CC.Unstoppable) !== 0) {
    miss(w, tgt, 'immune');
    return false;
  }
  if (w.time < tgt.immuneUntil[idx]) {
    if (def.kind === 'cc') miss(w, tgt, 'immune');
    return false;
  }
  let d = duration > 0 ? duration : def.duration;
  if (src) {
    if (src.statsDirty) refreshStats(src);
    d *= 1 + (info.debuff ? src.stats[S.statusDuration] : src.stats[S.duration]);
  }
  if (def.kind === 'cc') {
    if (tgt.statsDirty) refreshStats(tgt);
    d *= 1 - tgt.stats[S.ccResist];
    if (d < 0.1) {
      miss(w, tgt, 'immune');
      return false;
    }
  }
  if (stacks < 1) stacks = 1;
  const srcPlayer = src ? src.ownerPlayer : -1;

  // status ↔ status interactions
  if (!noReact) {
    const list = ixByIncoming[idx];
    let blocked = false;
    for (let i = 0; i < list.length; i++) {
      const ix = list[i];
      const hasBit = 1 << ix.hasIdx;
      // enough stacks at once trigger a status' own threshold even on a fresh target (five chill stacks freeze)
      if ((tgt.statusMask & hasBit) === 0 && !(ix.hasIdx === idx && ix.def.minStacks && stacks >= ix.def.minStacks)) continue;
      const have = tgt.st[ix.hasIdx];
      // when a status interacts with itself the incoming stacks count towards the threshold
      const total = ix.hasIdx === idx ? ((tgt.statusMask & hasBit) !== 0 ? have.stacks : 0) + stacks : have.stacks;
      if (ix.def.minStacks && total < ix.def.minStacks) continue;
      // nothing to turn into (freeze immunity): the stacks stay instead of being eaten for nothing
      if (ix.turnsInto >= 0 && rejects(w, tgt, ix.turnsInto)) continue;
      if (!interactionReady(w, tgt, ix)) continue;
      if (ix.def.consume) removeStatus(w, tgt, ix.hasIdx, false);
      if (ix.def.vfx) w.vfx(ix.def.vfx, tgt.x, tgt.y);
      if (ix.def.effects) runEffects(w, ix.def.effects, src, tgt, tgt.x, tgt.y, 1, HF.NoReact, null);
      if (ix.def.blockIncoming) blocked = true;
    }
    if (blocked || !tgt.alive) return false;
  }

  const inst = tgt.st[idx];
  const max = Math.max(1, def.maxStacks);
  const wasActive = (tgt.statusMask & bit) !== 0;
  const prevStacks = wasActive ? inst.stacks : 0;
  if (!wasActive) {
    inst.active = true;
    inst.stacks = Math.min(max, stacks);
    inst.t = d;
    inst.dur = d;
    inst.tickT = def.tickInterval ?? 0;
    inst.srcMask = 0;
    if (def.stacking === 'independent') {
      inst.stackT.length = 0;
      for (let i = 0; i < inst.stacks; i++) inst.stackT.push(d);
    }
    tgt.statusMask |= bit;
  } else if (def.stacking === 'stack') {
    inst.stacks = Math.min(max, inst.stacks + stacks);
    inst.t = d;
    inst.dur = d;
  } else if (def.stacking === 'independent') {
    for (let i = 0; i < stacks; i++) {
      if (inst.stackT.length < max) inst.stackT.push(d);
      else {
        // replace the stack that expires first
        let lo = 0;
        for (let k = 1; k < inst.stackT.length; k++) if (inst.stackT[k] < inst.stackT[lo]) lo = k;
        inst.stackT[lo] = d;
      }
    }
    inst.stacks = inst.stackT.length;
    if (d > inst.t) inst.t = d;
    inst.dur = Math.max(inst.dur, d);
  } else {
    if (stacks > inst.stacks) inst.stacks = Math.min(max, stacks);
    if (d > inst.t) inst.t = d;
    inst.dur = Math.max(inst.dur, d);
  }
  if (src) {
    inst.srcId = src.id;
    inst.srcPlayer = srcPlayer;
    inst.snap = src.stats[S.weaponDamage];
    if (srcPlayer >= 0) inst.srcMask |= 1 << srcPlayer;
    if (info.cc & CC.Fear) {
      tgt.fearX = src.x;
      tgt.fearY = src.y;
    }
  } else if (!wasActive) {
    inst.srcId = 0;
    inst.srcPlayer = -1;
    inst.snap = 0;
    tgt.fearX = tgt.x - Math.cos(tgt.facing);
    tgt.fearY = tgt.y - Math.sin(tgt.facing);
  }
  if (!wasActive) recomputeMasks(tgt);
  if (info.stats && inst.stacks !== prevStacks) tgt.statsDirty = true;
  if ((info.cc & CC.Unstoppable) !== 0 && (tgt.statusMask & hardCcMask) !== 0) {
    let m = tgt.statusMask & hardCcMask;
    while (m !== 0) {
      const low = m & -m;
      m ^= low;
      removeStatus(w, tgt, 31 - Math.clz32(low), false);
    }
  }
  if (inst.stacks !== prevStacks) w.emit({ t: 'status', target: tgt.id, status: def.id, stacks: inst.stacks, on: true });

  if (srcPlayer >= 0 && info.debuff && tgt.team === TEAM_ENEMY) {
    const p = w.players[srcPlayer];
    // debuffs applied by the player or by the player's summons count (zone ticks / trigger effects included)
    if (p && src && (src.kind === EntKind.Player || src.kind === EntKind.Summon)) fireTriggers(w, p, TE.onStatusApplied, tgt, null, null, -1, idx, null, 1);
    if (!noReact) synergyOnStatus(w, tgt, idx, srcPlayer, src);
  }
  return true;
}

export function applyStatusId(w: World, tgt: Actor, id: StatusId, stacks = 1, duration = 0, src: Actor | null = null): boolean {
  return applyStatus(w, tgt, STATUS_IDS.indexOf(id), stacks, duration, src);
}

/** Remove a status. `expired` = ran out naturally or was cleansed (starts the immunity window). */
export function removeStatus(w: World, a: Actor, idx: number, expired: boolean): void {
  const bit = 1 << idx;
  if ((a.statusMask & bit) === 0) return;
  const info = table[idx];
  const inst = a.st[idx];
  inst.active = false;
  inst.stacks = 0;
  inst.t = 0;
  inst.stackT.length = 0;
  a.statusMask &= ~bit;
  recomputeMasks(a);
  if (info) {
    if (info.stats) a.statsDirty = true;
    if (info.def.immunityAfter && expired) a.immuneUntil[idx] = w.time + info.def.immunityAfter;
    if (a.active) w.emit({ t: 'status', target: a.id, status: info.def.id, stacks: 0, on: false });
  }
}
export function removeStatusId(w: World, a: Actor, id: StatusId): void {
  ensureTables();
  removeStatus(w, a, STATUS_IDS.indexOf(id), false);
}

/** Remove one stack (barrier charges …); removes the status when no stack is left. */
export function consumeStack(w: World, a: Actor, idx: number): void {
  const inst = a.st[idx];
  if ((a.statusMask & (1 << idx)) === 0) return;
  if (inst.stacks <= 1) {
    removeStatus(w, a, idx, false);
    return;
  }
  inst.stacks--;
  if (inst.stackT.length > inst.stacks) inst.stackT.length = inst.stacks;
  const info = table[idx];
  if (info) {
    if (info.stats) a.statsDirty = true;
    w.emit({ t: 'status', target: a.id, status: info.def.id, stacks: inst.stacks, on: true });
  }
}

/** Remove up to `count` debuffs (all when count <= 0). Returns the number removed. */
export function cleanse(w: World, a: Actor, count = 0): number {
  let removed = 0;
  let m = a.debuffMask;
  while (m !== 0 && (count <= 0 || removed < count)) {
    const low = m & -m;
    m ^= low;
    removeStatus(w, a, 31 - Math.clz32(low), true);
    removed++;
  }
  return removed;
}

/** Remove all statuses and buffs (room change, revive). */
export function clearStatuses(w: World, a: Actor): void {
  let m = a.statusMask;
  while (m !== 0) {
    const low = m & -m;
    m ^= low;
    removeStatus(w, a, 31 - Math.clz32(low), false);
  }
  a.immuneUntil.fill(0);
}

/** Max-hp based damage is reduced on wardens and bosses, otherwise it would decide those fights alone. */
export function pctHpMul(a: Actor): number {
  return a.boss ? 0.1 : a.miniboss ? 0.25 : 1;
}

/** Slack for tick timers: a tick due in the very step the status ends must not get lost to rounding. */
const TICK_EPS = 1e-6;

/** Advance timers and DoT / HoT ticks of all statuses on an actor. A tick due when the status ends still happens. */
export function tickStatuses(w: World, a: Actor, dt: number): void {
  let m = a.statusMask;
  while (m !== 0) {
    const low = m & -m;
    const i = 31 - Math.clz32(low);
    m ^= low;
    const inst = a.st[i];
    const info = table[i];
    if (!info) {
      removeStatus(w, a, i, true);
      continue;
    }
    if (info.ticks) {
      inst.tickT -= dt;
      if (inst.tickT <= TICK_EPS) {
        inst.tickT += info.def.tickInterval as number;
        const def = info.def;
        const src = inst.srcId ? w.getAlive(inst.srcId) : null;
        const pct = (def.tickPctMaxHp ?? 0) * a.maxHp * (info.heals ? 1 : pctHpMul(a)) * inst.stacks;
        const amount = (def.tickCoeff ?? 0) * inst.snap * inst.stacks;
        if (info.heals) healActor(w, src ?? a, a, amount + pct, true);
        else {
          if (a.lastHitBy < 0 && inst.srcPlayer >= 0) a.lastHitBy = inst.srcPlayer;
          // the share of max hp never scales with the attacker's bonuses (it would grow with both sides' level)
          if (src && amount > 0) hitOpt.flat = pct;
          dealDamage(w, src, a, src && amount > 0 ? amount : amount + pct, info.dtypeIdx, HF.Dot | HF.NoCrit | HF.Proc | HF.NoReact | HF.NoLifesteal | (amount > 0 ? 0 : HF.NoScale), null, null);
          if (!a.alive) return;
        }
        if ((a.statusMask & low) === 0) continue; // the tick itself ended it
      }
    }
    if (info.def.stacking === 'independent' && inst.stackT.length > 0) {
      let longest = 0;
      for (let k = inst.stackT.length - 1; k >= 0; k--) {
        const t = inst.stackT[k] - dt;
        if (t <= 0) {
          inst.stackT[k] = inst.stackT[inst.stackT.length - 1];
          inst.stackT.pop();
        } else {
          inst.stackT[k] = t;
          if (t > longest) longest = t;
        }
      }
      if (inst.stackT.length !== inst.stacks) {
        inst.stacks = inst.stackT.length;
        if (info.stats) a.statsDirty = true;
        if (inst.stacks > 0) w.emit({ t: 'status', target: a.id, status: info.def.id, stacks: inst.stacks, on: true });
      }
      inst.t = longest;
    } else {
      inst.t -= dt;
    }
    if (inst.t <= 0 || inst.stacks <= 0) {
      removeStatus(w, a, i, true);
    }
  }
}
