/** German stat names and number formatting for tooltips, comparison lines and crafting screens. */
import type { DamageType } from '../shared/ids';
import type { StatId, StatMod, StatOp } from '../data/types';

const ELEMENT_DAMAGE: Record<DamageType, string> = {
  physical: 'physischer Schaden',
  fire: 'Feuerschaden',
  frost: 'Frostschaden',
  lightning: 'Blitzschaden',
  poison: 'Giftschaden',
  shadow: 'Schattenschaden',
  holy: 'Lichtschaden',
  soul: 'Seelenschaden',
  arcane: 'Arkanschaden',
  nature: 'Naturschaden',
};
const ELEMENT_RES: Record<DamageType, string> = {
  physical: 'physische Resistenz',
  fire: 'Feuerresistenz',
  frost: 'Frostresistenz',
  lightning: 'Blitzresistenz',
  poison: 'Giftresistenz',
  shadow: 'Schattenresistenz',
  holy: 'Lichtresistenz',
  soul: 'Seelenresistenz',
  arcane: 'Arkanresistenz',
  nature: 'Naturresistenz',
};

const NAMES: Partial<Record<StatId, string>> = {
  maxHp: 'Leben',
  hpRegen: 'Lebensregeneration pro Sekunde',
  armor: 'Rüstung',
  resAll: 'alle Resistenzen',
  power: 'Schaden',
  dmgMelee: 'Nahkampfschaden',
  dmgRanged: 'Fernkampfschaden',
  dmgSpell: 'Zauberschaden',
  dmgAoe: 'Flächenschaden',
  dmgDot: 'Schaden über Zeit',
  dmgBasic: 'Grundangriffsschaden',
  dmgSkill: 'Fähigkeitsschaden',
  dmgUltimate: 'Ultimate-Schaden',
  dmgVsElite: 'Schaden gegen Elitegegner',
  dmgVsBoss: 'Schaden gegen Bosse',
  dmgVsStatus: 'Schaden gegen Ziele mit Statuseffekten',
  weaponDamage: 'Waffenschaden',
  attackSpeed: 'Angriffstempo',
  castSpeed: 'Zaubertempo',
  critChance: 'kritische Trefferchance',
  critDamage: 'kritischer Schaden',
  moveSpeed: 'Lauftempo',
  cdr: 'Abklingzeitreduktion',
  resourceMax: 'maximale Ressource',
  resourceRegen: 'Ressourcenregeneration pro Sekunde',
  resourceOnHit: 'Ressource pro Treffer',
  dashCharges: 'Ausweichladung',
  dashCdr: 'Ausweich-Abklingzeitreduktion',
  lifesteal: 'Lebensraub',
  healPower: 'Heilkraft',
  healTaken: 'erhaltene Heilung',
  shieldPower: 'Schildstärke',
  statusChance: 'Statuschance',
  statusDuration: 'Statusdauer',
  areaSize: 'Wirkungsbereich',
  projSpeed: 'Projektiltempo',
  projCount: 'zusätzliches Projektil',
  range: 'Reichweite',
  duration: 'Wirkungsdauer',
  minionDamage: 'Dienerschaden',
  minionHp: 'Dienerleben',
  minionCount: 'maximaler Diener',
  thorns: 'Dornenschaden',
  dodge: 'Ausweichchance',
  damageTaken: 'erlittener Schaden',
  ccResist: 'Kontrollresistenz',
  xpGain: 'Erfahrung',
  goldFind: 'Goldfund',
  magicFind: 'Magiefund',
  soulGain: 'Seelenenergie-Gewinn',
  ultCharge: 'Ultimate-Aufladung',
  potionCharges: 'Trankladung',
  potionPower: 'Trankstärke',
  reviveSpeed: 'Wiederbelebungstempo',
  pickupRadius: 'Aufheberadius',
};

/** Stats whose `add` values are absolute numbers (everything else is a fraction shown as percent). */
const FLAT_STATS = new Set<StatId>([
  'maxHp',
  'hpRegen',
  'armor',
  'weaponDamage',
  'resourceMax',
  'resourceRegen',
  'resourceOnHit',
  'dashCharges',
  'projCount',
  'minionCount',
  'thorns',
  'potionCharges',
]);
/** Stats that are whole numbers when rolled. */
export const INTEGER_STATS = new Set<StatId>(['maxHp', 'armor', 'weaponDamage', 'resourceMax', 'dashCharges', 'projCount', 'minionCount', 'thorns', 'potionCharges']);
/** Stats where a lower value is better for the player. */
const LOWER_IS_BETTER = new Set<StatId>(['damageTaken']);

export function statName(stat: StatId): string {
  const direct = NAMES[stat];
  if (direct) return direct;
  if (stat.startsWith('dmg_')) return ELEMENT_DAMAGE[stat.slice(4) as DamageType] ?? stat;
  if (stat.startsWith('res_')) return ELEMENT_RES[stat.slice(4) as DamageType] ?? stat;
  return stat;
}

export function isFlatStat(stat: StatId, op: StatOp): boolean {
  return op === 'add' && FLAT_STATS.has(stat);
}

/** Is a positive change of this stat good for the player? */
export function higherIsBetter(stat: StatId): boolean {
  return !LOWER_IS_BETTER.has(stat);
}

/** German number: decimal comma, at most `digits` decimals, no trailing zeros. */
export function formatNumber(value: number, digits = 1): string {
  const p = Math.pow(10, digits);
  const rounded = Math.round(Math.abs(value) * p) / p;
  return String(rounded).replace('.', ',');
}

/** "+12", "−3,5 %", … (U+2212 minus, no-break space before the percent sign). */
export function formatStatValue(stat: StatId, op: StatOp, value: number): string {
  const sign = value < 0 ? '−' : '+';
  if (isFlatStat(stat, op)) return sign + formatNumber(value, 1);
  return `${sign}${formatNumber(value * 100, 1)} %`;
}

/** One tooltip line, e.g. "+12 Waffenschaden", "+5 % kritische Trefferchance", "−4 % erlittener Schaden". */
export function formatStatMod(mod: Pick<StatMod, 'stat' | 'op' | 'value'>): string {
  return `${formatStatValue(mod.stat, mod.op, mod.value)} ${statName(mod.stat)}`;
}

/** Round a rolled value to the precision the stat is displayed with. */
export function roundStatValue(stat: StatId, op: StatOp, value: number): number {
  if (op === 'add' && INTEGER_STATS.has(stat)) {
    const r = Math.round(value);
    return r === 0 ? (value < 0 ? -1 : 1) : r;
  }
  if (isFlatStat(stat, op)) return Math.round(value * 10) / 10;
  return Math.round(value * 1000) / 1000;
}
