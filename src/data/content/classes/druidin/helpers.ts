/** Small builders for the Druidin content tables (keeps the data compact and consistent). */
import type { AbilityMod, StatId, StatMod, StatOp } from '../../../types';

/**
 * Operator conventions (same as the item content):
 *  - fraction stats whose base is 0 (power, dmg_*, healPower, critChance, moveSpeed, cdr, minionDamage …): `add`
 *    (negative values = penalty; `more` would multiply a zero base and do nothing)
 *  - flat base stats in percent (maxHp, armor): `inc`
 *  - damageTaken: `more` (negative = damage reduction)
 */
export const add = (stat: StatId, value: number): StatMod => ({ stat, op: 'add', value });
export const inc = (stat: StatId, value: number): StatMod => ({ stat, op: 'inc', value });
export const more = (stat: StatId, value: number): StatMod => ({ stat, op: 'more', value });

/** Numeric ability parameter modification. */
export const param = (ability: string, name: string, op: StatOp, value: number): AbilityMod => ({
  ability,
  param: name,
  op,
  value,
});
/** Behaviour flag on an ability (see docs/classes/druidin.md, "Engine-Anforderungen"). */
export const flag = (ability: string, name: string): AbilityMod => ({ ability, flag: name });

const round = (n: number): number => Math.round(n * 1000) / 1000;
/** descValues for a value that grows linearly with the rank: [v, 2v, 3v …]. */
export const ranks = (maxRank: number, perRank: number): number[] =>
  Array.from({ length: maxRank }, (_, i) => round(perRank * (i + 1)));
/** descValues for a value that is the same on every rank (atRank1 / atMax effects). */
export const fixed = (maxRank: number, value: number): number[] => Array.from({ length: maxRank }, () => value);
