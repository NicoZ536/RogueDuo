/**
 * Affixes. Prefix names are uninflected adjective stems ("Lodernd"); the item name helper declines them with the
 * base's gender ("Loderndes Großschwert"). Suffix names are complete ("des Bären").
 * Ranges: `lo` at item level 1, `hi` at item level 60, each [min, max].
 */
import type { ClassId, ItemKind, Rarity } from '../../../shared/ids';
import { DB } from '../../registry';
import type { AffixDef, StatId, StatOp } from '../../types';
import { ARMOR_KINDS, JEWELRY, WEAPON } from './helpers';

type R2 = [number, number];
interface Extra {
  classes?: ClassId[];
  minRarity?: Rarity;
  tags?: string[];
  op?: StatOp;
}

const list: AffixDef[] = [];
function afx(
  type: 'prefix' | 'suffix',
  id: string,
  name: string,
  kinds: ItemKind[],
  stat: StatId,
  lo: R2,
  hi: R2,
  weight: number,
  extra: Extra = {},
): void {
  const def: AffixDef = { id: `afx_${id}`, name, type, kinds, stat, op: extra.op ?? 'add', lo, hi, weight };
  if (extra.classes) def.classes = extra.classes;
  if (extra.minRarity) def.minRarity = extra.minRarity;
  if (extra.tags) def.tags = extra.tags;
  list.push(def);
}

// Standard roll bands
const SMALL: [R2, R2] = [[0.01, 0.02], [0.03, 0.05]]; // crit chance, dodge, lifesteal-like
const MED: [R2, R2] = [[0.03, 0.05], [0.09, 0.14]]; // most damage / utility fractions
const BIG: [R2, R2] = [[0.05, 0.08], [0.15, 0.24]]; // crit damage, conditional damage
const RES: [R2, R2] = [[0.04, 0.07], [0.12, 0.2]]; // single resistance

const W_GLOVES: ItemKind[] = ['weapon', 'gloves'];
const W_AMULET: ItemKind[] = ['weapon', 'amulet'];
const W_RING: ItemKind[] = ['weapon', 'ring'];
const W_JEWELRY: ItemKind[] = ['weapon', 'amulet', 'ring'];

// ── Prefixes: offense ────────────────────────────────────────────────────────
afx('prefix', 'scharf', 'Scharf', WEAPON, 'weaponDamage', [1, 2], [10, 16], 100, { tags: ['offense'] });
afx('prefix', 'wuchtig', 'Wuchtig', WEAPON, 'weaponDamage', [0.04, 0.06], [0.1, 0.16], 60, { op: 'inc', minRarity: 'rare', tags: ['offense'] });
afx('prefix', 'maechtig', 'Mächtig', W_AMULET, 'power', MED[0], MED[1], 70, { tags: ['offense'] });
afx('prefix', 'brutal', 'Brutal', W_RING, 'dmg_physical', MED[0], MED[1], 55, { tags: ['offense', 'physical'] });
afx('prefix', 'lodernd', 'Lodernd', W_JEWELRY, 'dmg_fire', MED[0], MED[1], 55, { tags: ['offense', 'fire'] });
afx('prefix', 'frostig', 'Frostig', W_JEWELRY, 'dmg_frost', MED[0], MED[1], 55, { tags: ['offense', 'frost'] });
afx('prefix', 'knisternd', 'Knisternd', W_JEWELRY, 'dmg_lightning', MED[0], MED[1], 55, { tags: ['offense', 'lightning'] });
afx('prefix', 'giftig', 'Giftig', W_JEWELRY, 'dmg_poison', MED[0], MED[1], 50, { tags: ['offense', 'poison'] });
afx('prefix', 'schattenhaft', 'Schattenhaft', W_JEWELRY, 'dmg_shadow', MED[0], MED[1], 50, { tags: ['offense', 'shadow'] });
afx('prefix', 'geweiht', 'Geweiht', W_JEWELRY, 'dmg_holy', MED[0], MED[1], 50, { tags: ['offense', 'holy'] });
afx('prefix', 'seelengebunden', 'Seelengebunden', W_JEWELRY, 'dmg_soul', MED[0], MED[1], 50, { tags: ['offense', 'soul'] });
afx('prefix', 'arkan', 'Arkan', W_JEWELRY, 'dmg_arcane', MED[0], MED[1], 50, { tags: ['offense', 'arcane'] });
afx('prefix', 'wuchernd', 'Wuchernd', W_JEWELRY, 'dmg_nature', MED[0], MED[1], 50, { tags: ['offense', 'nature'] });
afx('prefix', 'grausam', 'Grausam', ['weapon', 'gloves', 'ring'], 'critDamage', BIG[0], BIG[1], 60, { tags: ['offense', 'crit'] });
afx('prefix', 'praezis', 'Präzis', ['weapon', 'gloves', 'helm'], 'critChance', SMALL[0], SMALL[1], 60, { tags: ['offense', 'crit'] });
afx('prefix', 'flink', 'Flink', W_GLOVES, 'attackSpeed', [0.03, 0.05], [0.08, 0.12], 65, { tags: ['offense', 'speed'] });
afx('prefix', 'gelehrt', 'Gelehrt', ['weapon', 'helm'], 'castSpeed', [0.03, 0.05], [0.08, 0.12], 55, { tags: ['offense', 'speed'] });
afx('prefix', 'brachial', 'Brachial', W_GLOVES, 'dmgMelee', MED[0], MED[1], 45, { classes: ['vernichter', 'paladin', 'schatten'], tags: ['offense'] });
afx('prefix', 'zielsicher', 'Zielsicher', W_GLOVES, 'dmgRanged', MED[0], MED[1], 45, { classes: ['schatten', 'arkanistin', 'nekromant', 'druidin'], tags: ['offense'] });
afx('prefix', 'verhext', 'Verhext', ['weapon', 'helm'], 'dmgSpell', MED[0], MED[1], 45, { classes: ['arkanistin', 'nekromant', 'druidin', 'paladin'], tags: ['offense'] });
afx('prefix', 'verheerend', 'Verheerend', W_AMULET, 'dmgAoe', MED[0], MED[1], 45, { tags: ['offense'] });
afx('prefix', 'zersetzend', 'Zersetzend', W_RING, 'dmgDot', MED[0], MED[1], 45, { tags: ['offense'] });
afx('prefix', 'rasend', 'Rasend', W_GLOVES, 'dmgBasic', MED[0], MED[1], 50, { tags: ['offense'] });
afx('prefix', 'meisterlich', 'Meisterlich', ['weapon', 'helm', 'amulet'], 'dmgSkill', MED[0], MED[1], 50, { tags: ['offense'] });
afx('prefix', 'jagend', 'Jagend', W_RING, 'dmgVsElite', BIG[0], BIG[1], 40, { tags: ['offense'] });
afx('prefix', 'toedlich', 'Tödlich', W_AMULET, 'dmgVsBoss', BIG[0], BIG[1], 30, { minRarity: 'rare', tags: ['offense'] });
afx('prefix', 'tueckisch', 'Tückisch', W_GLOVES, 'dmgVsStatus', BIG[0], BIG[1], 40, { tags: ['offense'] });
afx('prefix', 'vampirisch', 'Vampirisch', W_RING, 'lifesteal', [0.008, 0.012], [0.02, 0.035], 30, { minRarity: 'rare', tags: ['offense', 'sustain'] });
afx('prefix', 'weitreichend', 'Weitreichend', WEAPON, 'range', [0.04, 0.06], [0.1, 0.16], 35, { tags: ['utility'] });

// ── Prefixes: defense ────────────────────────────────────────────────────────
afx('prefix', 'robust', 'Robust', ARMOR_KINDS, 'maxHp', [8, 14], [90, 140], 100, { tags: ['defense'] });
afx('prefix', 'vital', 'Vital', ['armor', 'helm', 'amulet'], 'maxHp', [0.03, 0.05], [0.08, 0.12], 45, { op: 'inc', minRarity: 'rare', tags: ['defense'] });
afx('prefix', 'gepanzert', 'Gepanzert', ARMOR_KINDS, 'armor', [4, 8], [45, 75], 90, { tags: ['defense'] });
afx('prefix', 'gehaertet', 'Gehärtet', ARMOR_KINDS, 'armor', [0.04, 0.06], [0.1, 0.16], 40, { op: 'inc', minRarity: 'rare', tags: ['defense'] });
afx('prefix', 'standhaft', 'Standhaft', ['helm', 'boots', 'armor'], 'ccResist', [0.05, 0.08], [0.15, 0.22], 45, { tags: ['defense'] });
afx('prefix', 'ausweichend', 'Ausweichend', ['boots', 'gloves', 'ring'], 'dodge', SMALL[0], SMALL[1], 45, { tags: ['defense'] });
afx('prefix', 'dornig', 'Dornig', ['armor', 'gloves', 'helm'], 'thorns', [2, 4], [20, 34], 40, { tags: ['defense'] });
afx('prefix', 'eisern', 'Eisern', ['armor', 'helm'], 'damageTaken', [-0.015, -0.025], [-0.03, -0.05], 20, { op: 'more', minRarity: 'epic', tags: ['defense'] });
afx('prefix', 'schuetzend', 'Schützend', ['armor', 'gloves', 'amulet'], 'shieldPower', MED[0], MED[1], 40, { tags: ['defense'] });
afx('prefix', 'schnell', 'Schnell', ['boots'], 'moveSpeed', [0.02, 0.035], [0.05, 0.08], 80, { tags: ['utility', 'speed'] });
afx('prefix', 'heilsam', 'Heilsam', ['weapon', 'gloves', 'amulet'], 'healPower', MED[0], MED[1], 45, { classes: ['druidin', 'paladin'], tags: ['support'] });
afx('prefix', 'gebieterisch', 'Gebieterisch', ['weapon', 'amulet', 'helm'], 'minionDamage', BIG[0], BIG[1], 45, { classes: ['nekromant', 'druidin'], tags: ['minion'] });
afx('prefix', 'wuetend', 'Wütend', ['weapon', 'gloves'], 'resourceOnHit', [0.5, 1], [2, 3], 40, { classes: ['vernichter', 'schatten'], tags: ['resource'] });
afx('prefix', 'gluecklich', 'Glücklich', JEWELRY, 'magicFind', [0.03, 0.05], [0.08, 0.14], 35, { tags: ['utility'] });
afx('prefix', 'verbunden', 'Verbunden', ['amulet', 'ring', 'armor'], 'soulGain', [0.03, 0.05], [0.08, 0.14], 35, { tags: ['coop'] });

// ── Suffixes: defense & sustain ──────────────────────────────────────────────
afx('suffix', 'baeren', 'des Bären', [...ARMOR_KINDS, ...JEWELRY], 'maxHp', [6, 10], [70, 110], 90, { tags: ['defense'] });
afx('suffix', 'schildkroete', 'der Schildkröte', JEWELRY, 'armor', [3, 6], [35, 55], 60, { tags: ['defense'] });
afx('suffix', 'fuchses', 'des Fuchses', ['boots', 'gloves', 'amulet'], 'dodge', SMALL[0], SMALL[1], 45, { tags: ['defense'] });
afx('suffix', 'genesung', 'der Genesung', [...ARMOR_KINDS, ...JEWELRY], 'hpRegen', [0.3, 0.6], [2.5, 4], 60, { tags: ['defense', 'sustain'] });
afx('suffix', 'egels', 'des Egels', JEWELRY, 'lifesteal', [0.006, 0.01], [0.018, 0.03], 25, { minRarity: 'rare', tags: ['sustain'] });
afx('suffix', 'bollwerks', 'des Bollwerks', [...ARMOR_KINDS, ...JEWELRY], 'resAll', [0.015, 0.025], [0.04, 0.07], 50, { tags: ['defense'] });
afx('suffix', 'glutschutzes', 'des Glutschutzes', [...ARMOR_KINDS, 'ring'], 'res_fire', RES[0], RES[1], 30, { tags: ['defense', 'fire'] });
afx('suffix', 'winterschutzes', 'des Winterschutzes', [...ARMOR_KINDS, 'ring'], 'res_frost', RES[0], RES[1], 30, { tags: ['defense', 'frost'] });
afx('suffix', 'erdung', 'der Erdung', [...ARMOR_KINDS, 'ring'], 'res_lightning', RES[0], RES[1], 30, { tags: ['defense', 'lightning'] });
afx('suffix', 'gegengifts', 'des Gegengifts', [...ARMOR_KINDS, 'ring'], 'res_poison', RES[0], RES[1], 30, { tags: ['defense', 'poison'] });
afx('suffix', 'zwielichts', 'des Zwielichts', [...ARMOR_KINDS, 'ring'], 'res_shadow', RES[0], RES[1], 30, { tags: ['defense', 'shadow'] });
afx('suffix', 'seelenruhe', 'der Seelenruhe', [...ARMOR_KINDS, 'ring'], 'res_soul', RES[0], RES[1], 25, { tags: ['defense', 'soul'] });
afx('suffix', 'bannung', 'der Bannung', [...ARMOR_KINDS, 'ring'], 'res_arcane', RES[0], RES[1], 25, { tags: ['defense', 'arcane'] });
afx('suffix', 'fuersorge', 'der Fürsorge', ['armor', 'helm', 'amulet'], 'healTaken', MED[0], MED[1], 35, { tags: ['sustain'] });
afx('suffix', 'rache', 'der Rache', ['armor', 'helm', 'ring'], 'thorns', [2, 3], [16, 28], 30, { tags: ['defense'] });
afx('suffix', 'unbeugsamkeit', 'der Unbeugsamkeit', ['helm', 'boots', 'amulet'], 'ccResist', [0.04, 0.07], [0.12, 0.2], 35, { tags: ['defense'] });

// ── Suffixes: offense ────────────────────────────────────────────────────────
afx('suffix', 'falken', 'des Falken', ['helm', 'gloves', 'amulet', 'ring', 'weapon'], 'critChance', SMALL[0], SMALL[1], 60, { tags: ['offense', 'crit'] });
afx('suffix', 'henkers', 'des Henkers', ['weapon', 'amulet', 'ring'], 'critDamage', BIG[0], BIG[1], 55, { tags: ['offense', 'crit'] });
afx('suffix', 'sturms', 'des Sturms', ['weapon', 'gloves', 'ring'], 'attackSpeed', [0.025, 0.04], [0.06, 0.1], 55, { tags: ['offense', 'speed'] });
afx('suffix', 'eile', 'der Eile', ['weapon', 'helm', 'amulet', 'ring'], 'cdr', [0.02, 0.03], [0.05, 0.08], 55, { tags: ['utility'] });
afx('suffix', 'seuche', 'der Seuche', ['weapon', 'gloves', 'ring'], 'statusChance', MED[0], MED[1], 45, { tags: ['offense', 'status'] });
afx('suffix', 'qual', 'der Qual', ['weapon', 'amulet', 'helm'], 'statusDuration', BIG[0], BIG[1], 40, { tags: ['offense', 'status'] });
afx('suffix', 'weite', 'der Weite', ['weapon', 'amulet', 'ring'], 'areaSize', MED[0], MED[1], 40, { tags: ['utility'] });
afx('suffix', 'bestaendigkeit', 'der Beständigkeit', ['weapon', 'amulet', 'armor'], 'duration', BIG[0], BIG[1], 35, { tags: ['utility'] });
afx('suffix', 'salve', 'der Salve', ['weapon', 'gloves'], 'projSpeed', BIG[0], BIG[1], 30, { tags: ['utility'] });
afx('suffix', 'vielzahl', 'der Vielzahl', WEAPON, 'projCount', [1, 1], [1, 1], 12, { minRarity: 'epic', classes: ['arkanistin', 'schatten', 'nekromant'], tags: ['offense'] });
afx('suffix', 'riesentoeters', 'des Riesentöters', ['weapon', 'ring', 'gloves'], 'dmgVsBoss', BIG[0], BIG[1], 30, { tags: ['offense'] });
afx('suffix', 'apotheose', 'der Apotheose', ['weapon', 'amulet', 'helm'], 'dmgUltimate', BIG[0], BIG[1], 35, { tags: ['offense'] });
afx('suffix', 'entfesselung', 'der Entfesselung', ['weapon', 'amulet', 'ring'], 'ultCharge', MED[0], MED[1], 35, { tags: ['utility'] });
afx('suffix', 'vollstreckers', 'des Vollstreckers', ['weapon', 'gloves', 'ring'], 'dmgVsElite', BIG[0], BIG[1], 35, { tags: ['offense'] });

// ── Suffixes: utility ────────────────────────────────────────────────────────
afx('suffix', 'windes', 'des Windes', ['boots', 'armor', 'amulet'], 'moveSpeed', [0.015, 0.025], [0.04, 0.06], 55, { tags: ['utility', 'speed'] });
afx('suffix', 'gewandtheit', 'der Gewandtheit', ['boots', 'gloves'], 'dashCdr', BIG[0], BIG[1], 45, { tags: ['utility'] });
afx('suffix', 'quelle', 'der Quelle', ['helm', 'armor', 'amulet', 'ring'], 'resourceMax', [4, 7], [12, 20], 50, { tags: ['resource'] });
afx('suffix', 'stroms', 'des Stroms', ['helm', 'gloves', 'amulet', 'ring', 'weapon'], 'resourceRegen', [0.3, 0.5], [1.2, 2], 45, { tags: ['resource'] });
afx('suffix', 'gier', 'der Gier', ['gloves', 'boots', 'amulet', 'ring'], 'goldFind', BIG[0], BIG[1], 40, { tags: ['utility'] });
afx('suffix', 'gluecks', 'des Glücks', ['helm', 'boots', 'amulet', 'ring'], 'magicFind', [0.03, 0.05], [0.08, 0.14], 35, { tags: ['utility'] });
afx('suffix', 'weisheit', 'der Weisheit', ['helm', 'amulet', 'ring'], 'xpGain', [0.03, 0.05], [0.08, 0.12], 35, { tags: ['utility'] });
afx('suffix', 'alchemisten', 'des Alchemisten', ['gloves', 'armor', 'amulet'], 'potionPower', BIG[0], BIG[1], 35, { tags: ['utility'] });
afx('suffix', 'vorrats', 'des Vorrats', ['armor', 'amulet'], 'potionCharges', [1, 1], [1, 1], 12, { minRarity: 'epic', tags: ['utility'] });
afx('suffix', 'sammlers', 'des Sammlers', ['boots', 'gloves', 'ring'], 'pickupRadius', [0.1, 0.15], [0.3, 0.5], 30, { tags: ['utility'] });

// ── Suffixes: co-op ──────────────────────────────────────────────────────────
afx('suffix', 'seelenbands', 'des Seelenbands', [...ARMOR_KINDS, ...JEWELRY], 'soulGain', [0.03, 0.05], [0.08, 0.14], 35, { tags: ['coop'] });
afx('suffix', 'retters', 'des Retters', ['gloves', 'helm', 'amulet', 'ring'], 'reviveSpeed', [0.08, 0.12], [0.2, 0.35], 35, { tags: ['coop'] });
afx('suffix', 'gefaehrten', 'des Gefährten', ['armor', 'amulet', 'weapon'], 'healPower', MED[0], MED[1], 25, { tags: ['coop', 'support'] });

// ── Suffixes: class-flavoured ────────────────────────────────────────────────
afx('suffix', 'zorns', 'des Zorns', ['weapon', 'helm', 'amulet'], 'resourceOnHit', [0.5, 1], [2, 3.5], 45, { classes: ['vernichter'], tags: ['class', 'resource'] });
afx('suffix', 'schlaechters', 'des Schlächters', ['weapon', 'gloves'], 'dmgMelee', BIG[0], BIG[1], 40, { classes: ['vernichter', 'paladin'], tags: ['class'] });
afx('suffix', 'erzmagiers', 'des Erzmagiers', ['weapon', 'helm', 'amulet'], 'dmgSpell', BIG[0], BIG[1], 45, { classes: ['arkanistin'], tags: ['class'] });
afx('suffix', 'manaflusses', 'des Manaflusses', ['weapon', 'armor', 'ring'], 'resourceRegen', [0.5, 0.8], [2, 3], 40, { classes: ['arkanistin'], tags: ['class', 'resource'] });
afx('suffix', 'meuchlers', 'des Meuchlers', ['weapon', 'gloves', 'ring'], 'critDamage', [0.08, 0.12], [0.22, 0.34], 45, { classes: ['schatten'], tags: ['class', 'crit'] });
afx('suffix', 'schattentanzes', 'des Schattentanzes', ['boots', 'armor', 'weapon'], 'dashCdr', [0.08, 0.12], [0.22, 0.34], 35, { classes: ['schatten'], tags: ['class'] });
afx('suffix', 'hains', 'des Hains', ['weapon', 'armor', 'amulet'], 'healPower', BIG[0], BIG[1], 45, { classes: ['druidin'], tags: ['class', 'support'] });
afx('suffix', 'rudels', 'des Rudels', ['weapon', 'helm', 'ring'], 'minionHp', [0.08, 0.12], [0.25, 0.4], 40, { classes: ['druidin', 'nekromant'], tags: ['class', 'minion'] });
afx('suffix', 'kreuzfahrers', 'des Kreuzfahrers', ['weapon', 'armor', 'gloves'], 'shieldPower', BIG[0], BIG[1], 45, { classes: ['paladin'], tags: ['class', 'defense'] });
afx('suffix', 'schutzpatrons', 'des Schutzpatrons', ['helm', 'amulet', 'weapon'], 'reviveSpeed', [0.1, 0.15], [0.3, 0.45], 30, { classes: ['paladin'], tags: ['class', 'coop'] });
afx('suffix', 'beschwoerers', 'des Beschwörers', ['weapon', 'amulet', 'helm'], 'minionDamage', [0.08, 0.12], [0.22, 0.34], 45, { classes: ['nekromant'], tags: ['class', 'minion'] });
afx('suffix', 'horde', 'der Horde', ['weapon', 'amulet'], 'minionCount', [1, 1], [1, 1], 12, { minRarity: 'epic', classes: ['nekromant', 'druidin'], tags: ['class', 'minion'] });

DB.affixes.addAll(list);
