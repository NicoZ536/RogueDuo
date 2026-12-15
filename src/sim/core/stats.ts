/**
 * Stat indexing and aggregation.
 *
 * Every actor (player, enemy, summon) owns a final stat vector (Float64Array indexed by `S.<stat>`), computed from
 * one or two StatBlocks (static build/base block + dynamic block from statuses and buffs).
 *
 * Two stat kinds exist:
 *  - standard stats:    final = (base + Σadd) × (1 + Σinc) × Π(1 + more)
 *  - multiplier stats:  fractions that are always used as `1 + x` (power, dmg_*, moveSpeed, damageTaken …).
 *                       Here `add` and `inc` are synonyms (both add to the fraction) and `more` multiplies the
 *                       whole factor: final = (1 + Σadd + Σinc) × Π(1 + more) − 1.
 *                       This makes `{ stat: 'moveSpeed', op: 'more', value: -0.3 }` a real 30 % slow and
 *                       `{ stat: 'power', op: 'more', value: 0.2 }` a real 20 % damage multiplier.
 * The damage pipeline reads the additive part (`addv`) and the more-product (`mul`) of the damage stats
 * separately to implement `(1 + power + Σ matching dmg_*) × Π more` (GAME_DESIGN §1).
 */
import type { StatId, StatMod, StatOp } from '../../data/types';
import { DAMAGE_TYPES, type DamageType } from '../../shared/ids';

const RES_IDS = DAMAGE_TYPES.map((t) => `res_${t}` as StatId);
const DMG_IDS = DAMAGE_TYPES.map((t) => `dmg_${t}` as StatId);

export const STAT_IDS: readonly StatId[] = [
  'maxHp',
  'hpRegen',
  'armor',
  'resAll',
  ...RES_IDS,
  'power',
  ...DMG_IDS,
  'dmgMelee',
  'dmgRanged',
  'dmgSpell',
  'dmgAoe',
  'dmgDot',
  'dmgBasic',
  'dmgSkill',
  'dmgUltimate',
  'dmgVsElite',
  'dmgVsBoss',
  'dmgVsStatus',
  'weaponDamage',
  'attackSpeed',
  'castSpeed',
  'critChance',
  'critDamage',
  'moveSpeed',
  'cdr',
  'resourceMax',
  'resourceRegen',
  'resourceOnHit',
  'dashCharges',
  'dashCdr',
  'lifesteal',
  'healPower',
  'healTaken',
  'shieldPower',
  'statusChance',
  'statusDuration',
  'areaSize',
  'projSpeed',
  'projCount',
  'range',
  'duration',
  'minionDamage',
  'minionHp',
  'minionCount',
  'thorns',
  'dodge',
  'damageTaken',
  'ccResist',
  'xpGain',
  'goldFind',
  'magicFind',
  'soulGain',
  'ultCharge',
  'potionCharges',
  'potionPower',
  'reviveSpeed',
  'pickupRadius',
];
export const STAT_COUNT = STAT_IDS.length;

/** Stat id -> index into stat vectors. */
export const S = Object.freeze(
  STAT_IDS.reduce(
    (acc, id, i) => {
      acc[id] = i;
      return acc;
    },
    {} as Record<StatId, number>,
  ),
);

export const DTYPE_INDEX = Object.freeze(
  DAMAGE_TYPES.reduce(
    (acc, t, i) => {
      acc[t] = i;
      return acc;
    },
    {} as Record<DamageType, number>,
  ),
);
/** Index of res_<first damage type>; res of damage type i = S_RES0 + i. */
export const S_RES0 = S.res_physical;
/** Index of dmg_<first damage type>; dmg of damage type i = S_DMG0 + i. */
export const S_DMG0 = S.dmg_physical;

const MULT_IDS: StatId[] = [
  'power',
  ...DMG_IDS,
  'dmgMelee',
  'dmgRanged',
  'dmgSpell',
  'dmgAoe',
  'dmgDot',
  'dmgBasic',
  'dmgSkill',
  'dmgUltimate',
  'dmgVsElite',
  'dmgVsBoss',
  'dmgVsStatus',
  'attackSpeed',
  'castSpeed',
  'moveSpeed',
  'healPower',
  'healTaken',
  'shieldPower',
  'statusChance',
  'statusDuration',
  'areaSize',
  'projSpeed',
  'range',
  'duration',
  'minionDamage',
  'minionHp',
  'damageTaken',
  'xpGain',
  'goldFind',
  'magicFind',
  'soulGain',
  'ultCharge',
  'potionPower',
  'reviveSpeed',
  'pickupRadius',
];
/** 1 = multiplier stat (see file header). */
export const STAT_IS_MULT = new Uint8Array(STAT_COUNT);
for (const id of MULT_IDS) STAT_IS_MULT[S[id]] = 1;

export const CAP_CDR = 0.6;
export const CAP_DODGE = 0.5;
export const CAP_RES = 0.75;

export function statIndex(id: string): number {
  const i = (S as Record<string, number>)[id];
  return i === undefined ? -1 : i;
}

/** Accumulator for stat modifiers of one layer. */
export class StatBlock {
  readonly add = new Float64Array(STAT_COUNT);
  readonly inc = new Float64Array(STAT_COUNT);
  readonly more = new Float64Array(STAT_COUNT).fill(1);

  clear(): void {
    this.add.fill(0);
    this.inc.fill(0);
    this.more.fill(1);
  }
  copyFrom(o: StatBlock): void {
    this.add.set(o.add);
    this.inc.set(o.inc);
    this.more.set(o.more);
  }
  /** Apply one modifier `mult` times (rank / stacks). 'more' becomes (1 + value × mult), floored at 0.05. */
  apply(stat: number, op: StatOp, value: number, mult = 1): void {
    if (stat < 0) return;
    if (op === 'add') this.add[stat] += value * mult;
    else if (op === 'inc') this.inc[stat] += value * mult;
    else {
      const f = 1 + value * mult;
      this.more[stat] *= f < 0.05 ? 0.05 : f;
    }
  }
  applyMods(mods: readonly StatMod[] | undefined, mult = 1): void {
    if (!mods) return;
    for (let i = 0; i < mods.length; i++) {
      const m = mods[i];
      this.apply(statIndex(m.stat), m.op, m.value, mult);
    }
  }
  /** Add a base value (class base stats, enemy definitions). */
  base(stat: number, value: number): void {
    this.add[stat] += value;
  }
}

/**
 * Compute final stats from a static block and an optional dynamic block.
 * `outAdd` / `outMul` receive the additive fraction and more-product per stat (used by the damage pipeline).
 */
export function finalizeStats(a: StatBlock, b: StatBlock | null, out: Float64Array, outAdd: Float64Array, outMul: Float64Array): void {
  for (let i = 0; i < STAT_COUNT; i++) {
    let add = a.add[i];
    let inc = a.inc[i];
    let more = a.more[i];
    if (b) {
      add += b.add[i];
      inc += b.inc[i];
      more *= b.more[i];
    }
    if (STAT_IS_MULT[i]) {
      const addv = add + inc;
      outAdd[i] = addv;
      outMul[i] = more;
      out[i] = (1 + addv) * more - 1;
    } else {
      outAdd[i] = add;
      outMul[i] = more;
      out[i] = add * (1 + inc) * more;
    }
  }
  // caps
  if (out[S.cdr] > CAP_CDR) out[S.cdr] = CAP_CDR;
  if (out[S.dashCdr] > CAP_CDR) out[S.dashCdr] = CAP_CDR;
  if (out[S.dodge] > CAP_DODGE) out[S.dodge] = CAP_DODGE;
  if (out[S.critChance] > 1) out[S.critChance] = 1;
  if (out[S.critChance] < 0) out[S.critChance] = 0;
  if (out[S.ccResist] > 0.9) out[S.ccResist] = 0.9;
  if (out[S.moveSpeed] < -0.9) out[S.moveSpeed] = -0.9;
  if (out[S.attackSpeed] < -0.75) out[S.attackSpeed] = -0.75;
  if (out[S.castSpeed] < -0.75) out[S.castSpeed] = -0.75;
  if (out[S.maxHp] < 1) out[S.maxHp] = 1;
  const resAll = out[S.resAll];
  for (let t = 0; t < DAMAGE_TYPES.length; t++) {
    const r = out[S_RES0 + t] + resAll;
    out[S_RES0 + t] = r > CAP_RES ? CAP_RES : r;
  }
}
