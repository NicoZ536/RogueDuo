/** Character sheet numbers and ability tooltips for the UI, derived from a compiled build. */
import { DAMAGE_TYPES } from '../../shared/ids';
import type { AbilityTooltip, CampaignView, PlayerLoadout, StatSheet } from '../api';
import { HF } from '../combat/flags';
import { DTYPE_INDEX, S, STAT_COUNT, STAT_IDS, S_DMG0, S_RES0, finalizeStats } from '../core/stats';
import type { ResolvedAbility } from './ability';
import { compileBuild, type BuildExtras, type CompiledBuild } from './compile';

const tmpFinal = new Float64Array(STAT_COUNT);
const tmpAdd = new Float64Array(STAT_COUNT);
const tmpMul = new Float64Array(STAT_COUNT);

export function sheetFromBuild(build: CompiledBuild): StatSheet {
  finalizeStats(build.stats, null, tmpFinal, tmpAdd, tmpMul);
  const stats: Record<string, number> = {};
  for (let i = 0; i < STAT_COUNT; i++) stats[STAT_IDS[i]] = tmpFinal[i];
  const hp = tmpFinal[S.maxHp];
  const taken = Math.max(0.05, 1 + tmpFinal[S.damageTaken]);
  const armor = Math.max(-50, tmpFinal[S.armor]);
  const physEhp = (hp * (100 + armor)) / 100 / taken / Math.max(0.25, 1 - tmpFinal[S_RES0]);
  let res = 0;
  for (let t = 1; t < DAMAGE_TYPES.length; t++) res += tmpFinal[S_RES0 + t];
  res /= DAMAGE_TYPES.length - 1;
  const elemEhp = hp / Math.max(0.25, 1 - res) / taken;
  return {
    stats,
    attack: tmpFinal[S.weaponDamage] * (1 + tmpAdd[S.power]) * tmpMul[S.power],
    ehp: Math.round((physEhp + elemEhp) / 2),
    flags: Array.from(build.flags.keys()).sort(),
    triggers: build.triggers.length,
  };
}

/** Aggregated character sheet for a loadout (hub UI). */
export function computeStatSheet(loadout: PlayerLoadout, campaign: CampaignView, extras?: BuildExtras): StatSheet {
  return sheetFromBuild(compileBuild(loadout, campaign, extras));
}

const fmtNum = (v: number): string => (Number.isInteger(v) ? String(v) : (Math.round(v * 100) / 100).toString().replace('.', ','));

/**
 * Resolve the placeholders of an ability description (binding format rules):
 *  - `{param%}`  fraction shown as a percentage including the sign: 0.25 → "25 %".
 *  - `{param}`   raw number with a decimal comma — except params whose name ends in `Pct` or `Chance`: those are
 *                fractions by convention and are shown × 100; the " %" sign is appended unless the text itself
 *                continues with one ("{healPct} % deiner LP" and "{storePct} deines Schadens" both read correctly).
 *  - Built-ins: `cooldown`, `cost` (absolute value), `range`, `charges`. Unknown names stay untouched.
 */
export function formatAbilityDesc(desc: string, ab: ResolvedAbility): string {
  return desc.replace(/\{(\w+)(%?)\}(\s*%)?/g, (m: string, name: string, pct: string, sign: string | undefined) => {
    let v: number | undefined;
    if (name === 'cooldown') v = ab.cooldown;
    else if (name === 'cost') v = Math.abs(ab.cost);
    else if (name === 'range') v = ab.range;
    else if (name === 'charges') v = ab.charges;
    else v = ab.params[name];
    if (v === undefined) return m;
    // a "%" following the placeholder in the text is swallowed for percentage placeholders (never doubled)
    if (pct || /(Pct|Chance)$/.test(name)) return `${fmtNum(Math.round(v * 1000) / 10)} %`;
    return fmtNum(v) + (sign ?? '');
  });
}

/**
 * Rough expected damage of one use against an unarmoured dummy: weapon damage × coefficient budget × the
 * build's matching damage bonuses × average crit. The coefficient budget follows the param conventions of
 * the script primitives (coeff × count; channels: coeff × ticks; zones: tickCoeff × ticks; + explodeCoeff …).
 */
export function expectedDamage(build: CompiledBuild, ab: ResolvedAbility): number {
  const p = ab.params;
  let coeff = 0;
  const base = p.coeff ?? 0;
  if (p.channel && p.tick) coeff += base * Math.max(1, Math.round(p.channel / p.tick));
  else coeff += base * Math.max(1, p.count ?? 1);
  if (p.coeff2 && p.coeff3) coeff = (base + p.coeff2 + p.coeff3) / 3; // basic chains: average step
  if (p.tickCoeff && p.duration) coeff += p.tickCoeff * Math.max(1, Math.round(p.duration / (p.tick || 0.5)));
  if (p.explodeCoeff) coeff += p.explodeCoeff;
  if (p.slamCoeff) coeff += p.slamCoeff;
  if (coeff <= 0) return 0;
  finalizeStats(build.stats, null, tmpFinal, tmpAdd, tmpMul);
  let add = 1 + tmpAdd[S.power] + tmpAdd[S_DMG0 + DTYPE_INDEX[ab.dtype]];
  let mul = tmpMul[S.power] * tmpMul[S_DMG0 + DTYPE_INDEX[ab.dtype]];
  const acc = (stat: number): void => {
    add += tmpAdd[stat];
    mul *= tmpMul[stat];
  };
  if (ab.hf & HF.Melee) acc(S.dmgMelee);
  if (ab.hf & HF.Ranged) acc(S.dmgRanged);
  if (ab.hf & HF.Spell) acc(S.dmgSpell);
  if (ab.hf & HF.Aoe) acc(S.dmgAoe);
  if (ab.hf & HF.Basic) acc(S.dmgBasic);
  if (ab.hf & HF.Skill) acc(S.dmgSkill);
  if (ab.hf & HF.Ultimate) acc(S.dmgUltimate);
  const crit = Math.min(1, tmpFinal[S.critChance] + (p.critBonus ?? 0));
  const critMul = 1 + crit * (0.5 + tmpFinal[S.critDamage] + (p.critDmgBonus ?? 0));
  return Math.round(tmpFinal[S.weaponDamage] * coeff * Math.max(0, add) * mul * critMul);
}

export function tooltipFromBuild(build: CompiledBuild, abilityId: string): AbilityTooltip | null {
  const ab = build.ability(abilityId);
  if (!ab) return null;
  finalizeStats(build.stats, null, tmpFinal, tmpAdd, tmpMul);
  const cdr = ab.def.slot === 'dash' ? tmpFinal[S.dashCdr] : ab.def.slot === 'basic' ? 0 : tmpFinal[S.cdr];
  return {
    id: ab.id,
    name: ab.def.name,
    desc: formatAbilityDesc(ab.def.desc, ab),
    cooldown: Math.round(ab.cooldown * (1 - cdr) * 100) / 100,
    cost: ab.cost,
    params: { ...ab.params, range: ab.range, charges: ab.charges, windup: ab.windup, recover: ab.recover },
    flags: Array.from(ab.flags).sort(),
    damage: expectedDamage(build, ab),
  };
}

/**
 * Tooltip numbers for one ability of a loadout. Unknown ability ids yield an empty placeholder tooltip
 * (the UI must not crash on stale saves).
 */
export function abilityTooltip(abilityId: string, loadout: PlayerLoadout, campaign: CampaignView, extras?: BuildExtras): AbilityTooltip {
  const build = compileBuild(loadout, campaign, extras);
  return (
    tooltipFromBuild(build, abilityId) ?? { id: abilityId, name: abilityId, desc: '', cooldown: 0, cost: 0, params: {}, flags: [], damage: 0 }
  );
}
