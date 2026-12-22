/**
 * Buffs: named, timed stat modifiers created by `{ op: 'buff' }` effects (talent procs, synergies, soul acts).
 * Unlike statuses they are free-form (any id / stats) and are not part of the snapshot status mask.
 */
import type { StatMod } from '../../data/types';
import { BuffInst, type Actor } from '../core/entities';

/**
 * Apply or refresh a buff. Re-applying refreshes the duration and adds a stack up to `maxStacks`.
 * `duration` <= 0 = permanent (until removed / scene reset).
 */
export function addBuff(a: Actor, id: string, name: string, icon: string, stats: readonly StatMod[], duration: number, maxStacks: number, scale = 1, debuff = false): BuffInst {
  for (let i = 0; i < a.buffCount; i++) {
    const b = a.buffs[i];
    if (b.id !== id) continue;
    if (b.spent) {
      // used up by an attack of this tick (consume_buff_on_attack) but not removed yet: this is a new charge
      b.spent = false;
      b.stacks = 1;
      a.statsDirty = true;
    } else if (b.stacks < maxStacks) {
      b.stacks++;
      a.statsDirty = true;
    }
    if (scale !== b.scale || stats !== b.stats) {
      b.scale = scale;
      b.stats = stats;
      a.statsDirty = true;
    }
    b.t = duration > 0 ? duration : -1;
    b.dur = b.t;
    return b;
  }
  let b = a.buffs[a.buffCount];
  if (!b) {
    b = new BuffInst();
    a.buffs.push(b);
  }
  a.buffCount++;
  b.id = id;
  b.name = name;
  b.icon = icon;
  b.stats = stats;
  b.scale = scale;
  b.stacks = 1;
  b.maxStacks = Math.max(1, maxStacks);
  b.t = duration > 0 ? duration : -1;
  b.dur = b.t;
  b.debuff = debuff;
  b.spent = false;
  a.statsDirty = true;
  return b;
}

export function findBuff(a: Actor, id: string): BuffInst | null {
  for (let i = 0; i < a.buffCount; i++) if (a.buffs[i].id === id) return a.buffs[i];
  return null;
}

export function buffStacks(a: Actor, id: string): number {
  const b = findBuff(a, id);
  return b ? b.stacks : 0;
}

export function removeBuff(a: Actor, id: string): boolean {
  for (let i = 0; i < a.buffCount; i++) {
    if (a.buffs[i].id !== id) continue;
    const last = a.buffCount - 1;
    const tmp = a.buffs[i];
    a.buffs[i] = a.buffs[last];
    a.buffs[last] = tmp;
    a.buffCount--;
    a.statsDirty = true;
    return true;
  }
  return false;
}

/** Remove every buff flagged `spent` (see `consume_buff_on_attack:<id>`). */
export function removeSpentBuffs(a: Actor): void {
  for (let i = a.buffCount - 1; i >= 0; i--) {
    const b = a.buffs[i];
    if (!b.spent) continue;
    b.spent = false;
    const last = a.buffCount - 1;
    a.buffs[i] = a.buffs[last];
    a.buffs[last] = b;
    a.buffCount--;
    a.statsDirty = true;
  }
}

export function tickBuffs(a: Actor, dt: number): void {
  for (let i = a.buffCount - 1; i >= 0; i--) {
    const b = a.buffs[i];
    if (b.t < 0) continue;
    b.t -= dt;
    if (b.t > 0) continue;
    const last = a.buffCount - 1;
    a.buffs[i] = a.buffs[last];
    a.buffs[last] = b;
    a.buffCount--;
    a.statsDirty = true;
  }
}
