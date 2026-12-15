/** Small builders shared by the item content modules (keeps the data tables compact and readable). */
import type { ItemKind } from '../../../shared/ids';
import type { EffectOp, StatId, StatMod, StatRange, TriggerCond, TriggerDef, TriggerEvent } from '../../types';

/**
 * Operator conventions used by all item content:
 *  - flat base stats (maxHp, armor, weaponDamage, hpRegen, resourceMax, thorns …): `add` (flat) or `inc` (percent)
 *  - fraction stats whose base is 0 (critChance, attackSpeed, moveSpeed, dmg_*, power, cdr …): always `add`
 *  - damageTaken: `more` (negative = damage reduction)
 */
export const add = (stat: StatId, value: number): StatMod => ({ stat, op: 'add', value });
export const inc = (stat: StatId, value: number): StatMod => ({ stat, op: 'inc', value });
export const more = (stat: StatId, value: number): StatMod => ({ stat, op: 'more', value });

/** Stat range: `lo` at item level 1, `hi` at item level 60. */
export function range(stat: StatId, lo: [number, number], hi: [number, number], op: StatMod['op'] = 'add'): StatRange {
  return { stat, op, lo, hi };
}

export const WEAPON: ItemKind[] = ['weapon'];
export const ARMOR_KINDS: ItemKind[] = ['helm', 'armor', 'gloves', 'boots'];
export const JEWELRY: ItemKind[] = ['amulet', 'ring'];
export const ALL_GEAR: ItemKind[] = ['weapon', 'helm', 'armor', 'gloves', 'boots', 'amulet', 'ring'];

// ── Trigger builders ─────────────────────────────────────────────────────────

interface TrigOpts {
  cond?: TriggerCond;
  chance?: number;
  icd?: number;
  interval?: number;
}
/** Trigger with a stable id (needed for internal cooldowns and everyNth counters). */
export function trig(id: string, on: TriggerEvent, effects: EffectOp[], opts: TrigOpts = {}): TriggerDef {
  const t: TriggerDef = { id, on, effects };
  if (opts.cond) t.cond = opts.cond;
  if (opts.chance !== undefined) t.chance = opts.chance;
  if (opts.icd !== undefined) t.icd = opts.icd;
  if (opts.interval !== undefined) t.interval = opts.interval;
  return t;
}
