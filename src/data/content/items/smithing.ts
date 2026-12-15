/** Enchantments and weapon mods (Schmied). Costs reference generic materials from materials.ts. */
import type { ItemKind, WeaponFamilyId } from '../../../shared/ids';
import { DB } from '../../registry';
import type { EnchantDef, ModBundle, WeaponModDef } from '../../types';
import { add, inc, trig, WEAPON, ARMOR_KINDS, JEWELRY } from './helpers';

type Cost = { gold: number; materials: Record<string, number> };
const cost = (gold: number, materials: Record<string, number>): Cost => ({ gold, materials });

const enchants: EnchantDef[] = [];
function ench(id: string, name: string, kinds: ItemKind[], desc: string, bundle: ModBundle, c: Cost, smith = 2): void {
  enchants.push({ id: `ench_${id}`, name, desc, kinds, bundle, cost: c, requiresSmithLevel: smith });
}

// Weapon enchantments
ench('flammenzunge', 'Flammenzunge', WEAPON, '+8 % Feuerschaden. Treffer setzen Gegner mit 10 % Chance in Brand.',
  { stats: [add('dmg_fire', 0.08)], triggers: [trig('ench_flammenzunge', 'onHit', [{ op: 'status', status: 'burn', stacks: 1, target: 'target' }], { chance: 0.1 })] },
  cost(300, { mat_runenstaub: 6, mat_seelenessenz: 2 }));
ench('frostbiss', 'Frostbiss', WEAPON, '+8 % Frostschaden. Treffer unterkühlen Gegner mit 12 % Chance.',
  { stats: [add('dmg_frost', 0.08)], triggers: [trig('ench_frostbiss', 'onHit', [{ op: 'status', status: 'chill', stacks: 1, target: 'target' }], { chance: 0.12 })] },
  cost(300, { mat_runenstaub: 6, mat_seelenessenz: 2 }));
ench('sturmsiegel', 'Sturmsiegel', WEAPON, '+8 % Blitzschaden. Treffer schocken Gegner mit 10 % Chance.',
  { stats: [add('dmg_lightning', 0.08)], triggers: [trig('ench_sturmsiegel', 'onHit', [{ op: 'status', status: 'shock', target: 'target' }], { chance: 0.1 })] },
  cost(300, { mat_runenstaub: 6, mat_seelenessenz: 2 }));
ench('giftader', 'Giftader', WEAPON, '+8 % Giftschaden. Grundangriffe vergiften mit 15 % Chance.',
  { stats: [add('dmg_poison', 0.08)], triggers: [trig('ench_giftader', 'onBasicHit', [{ op: 'status', status: 'poison', stacks: 1, target: 'target' }], { chance: 0.15 })] },
  cost(300, { mat_runenstaub: 6, mat_nachtpilz: 4 }));
ench('seelenzehrer', 'Seelenzehrer', WEAPON, '+8 % Seelenschaden. Kills erzeugen 1 Seelenenergie (1 s Abklingzeit).',
  { stats: [add('dmg_soul', 0.08)], triggers: [trig('ench_seelenzehrer', 'onKill', [{ op: 'soulEnergy', amount: 1 }], { icd: 1 })] },
  cost(450, { mat_seelenessenz: 5 }), 3);
ench('lichtweihe', 'Lichtweihe', WEAPON, '+8 % Lichtschaden. Kritische Treffer heilen dich um 1 % (1 s Abklingzeit).',
  { stats: [add('dmg_holy', 0.08)], triggers: [trig('ench_lichtweihe', 'onCrit', [{ op: 'heal', pctMaxHp: 0.01, target: 'self' }], { icd: 1 })] },
  cost(450, { mat_seelenessenz: 4, mat_geisterwasser: 2 }), 3);
ench('blutdurst', 'Blutdurst', WEAPON, '+2 % Lebensraub.', { stats: [add('lifesteal', 0.02)] }, cost(600, { mat_seelenessenz: 4, mat_schattenkristall: 1 }), 4);
ench('schattenkuss', 'Schattenkuss', WEAPON, '+8 % Schattenschaden. Treffer gegen Ziele unter 30 % Leben verursachen 15 % mehr Schaden.',
  { stats: [add('dmg_shadow', 0.08)], triggers: [trig('ench_schattenkuss', 'onHit', [{ op: 'buff', id: 'ench_schattenkuss', name: 'Schattenkuss', stats: [add('power', 0.15)], duration: 1.5, target: 'self' }], { cond: { targetHpBelow: 0.3 }, icd: 0.5 })] },
  cost(450, { mat_seelenessenz: 5 }), 3);
// Armour enchantments
ench('bollwerk', 'Bollwerk', ['armor', 'helm'], '+10 % Rüstung.', { stats: [inc('armor', 0.1)] }, cost(250, { mat_eisenschrott: 12, mat_runenstaub: 4 }));
ench('lebensrune', 'Lebensrune', ARMOR_KINDS, '+5 % maximales Leben.', { stats: [inc('maxHp', 0.05)] }, cost(250, { mat_runenstaub: 6, mat_heilkraut: 6 }));
ench('spiegelhaut', 'Spiegelhaut', ['armor', 'gloves'], 'Reflektiert Dornenschaden und unterkühlt Angreifer mit 20 % Chance.',
  { stats: [add('thorns', 10)], triggers: [trig('ench_spiegelhaut', 'onDamaged', [{ op: 'status', status: 'chill', stacks: 1, target: 'aoeSelf', radius: 2.5 }], { chance: 0.2, icd: 1 })] },
  cost(400, { mat_runenstaub: 8, mat_seelenessenz: 2 }), 3);
ench('federleicht', 'Federleicht', ['boots'], '+4 % Lauftempo und +10 % Ausweich-Abklingzeitreduktion.', { stats: [add('moveSpeed', 0.04), add('dashCdr', 0.1)] }, cost(350, { mat_runenstaub: 8 }));
ench('wachsamkeit', 'Wachsamkeit', ['helm'], '+15 % Kontrollresistenz und +3 % Erfahrung.', { stats: [add('ccResist', 0.15), add('xpGain', 0.03)] }, cost(350, { mat_runenstaub: 8 }));
ench('griffigkeit', 'Griffigkeit', ['gloves'], '+5 % Angriffs- und Zaubertempo.', { stats: [add('attackSpeed', 0.05), add('castSpeed', 0.05)] }, cost(350, { mat_runenstaub: 8 }));
// Jewellery enchantments
ench('paktsiegel', 'Paktsiegel', JEWELRY, '+8 % Seelenenergie-Gewinn und +15 % Wiederbelebungstempo.', { stats: [add('soulGain', 0.08), add('reviveSpeed', 0.15)] }, cost(500, { mat_seelenessenz: 4 }), 3);
ench('gluecksrune', 'Glücksrune', JEWELRY, '+8 % Magiefund und +8 % Goldfund.', { stats: [add('magicFind', 0.08), add('goldFind', 0.08)] }, cost(500, { mat_runenstaub: 10, mat_seelenessenz: 2 }), 3);
ench('fokusrune', 'Fokusrune', JEWELRY, '+4 % Abklingzeitreduktion.', { stats: [add('cdr', 0.04)] }, cost(650, { mat_seelenessenz: 5, mat_schattenkristall: 1 }), 4);

// ── Weapon mods ──────────────────────────────────────────────────────────────

const BLADES: WeaponFamilyId[] = ['grossschwert', 'doppelaxt', 'dolche', 'katanas', 'schwert_schild', 'sichel', 'knochensense'];
const BLUNT: WeaponFamilyId[] = ['kriegshammer', 'hammer', 'morgenstern'];
const STAVES: WeaponFamilyId[] = ['zauberstab', 'magierstab', 'naturstab', 'seelenstab', 'dornenzepter'];
const BOOKS: WeaponFamilyId[] = ['runenbuch', 'ritualbuch'];

const mods: WeaponModDef[] = [];
function wm(id: string, name: string, families: WeaponFamilyId[] | undefined, desc: string, bundle: ModBundle, c: Cost, smith = 3): void {
  const def: WeaponModDef = { id: `wm_${id}`, name, desc, bundle, cost: c, requiresSmithLevel: smith };
  if (families) def.families = families;
  mods.push(def);
}

wm('wetzstein', 'Wetzstein', BLADES, '+4 % kritische Trefferchance.', { stats: [add('critChance', 0.04)] }, cost(400, { mat_eisenschrott: 15, mat_runenstaub: 5 }));
wm('blutrinne', 'Blutrinne', BLADES, 'Kritische Treffer lassen Gegner bluten.', { triggers: [trig('wm_blutrinne', 'onCrit', [{ op: 'status', status: 'bleed', stacks: 1, target: 'target' }], { icd: 0.5 })] }, cost(500, { mat_eisenschrott: 15, mat_seelenessenz: 2 }));
wm('gewichtskern', 'Gewichtskern', BLUNT, '+10 % Statuschance. Jeder fünfte Treffer betäubt 0,6 s lang.',
  { stats: [add('statusChance', 0.1)], triggers: [trig('wm_gewichtskern', 'onHit', [{ op: 'status', status: 'stun', duration: 0.6, target: 'target' }], { cond: { everyNth: 5 } })] },
  cost(500, { mat_eisenschrott: 20, mat_seelenessenz: 2 }));
wm('leichtbaugriff', 'Leichtbaugriff', [...BLADES, ...BLUNT], '+6 % Angriffstempo.', { stats: [add('attackSpeed', 0.06)] }, cost(400, { mat_eisenschrott: 12, mat_runenstaub: 6 }));
wm('fokuslinse', 'Fokuslinse', STAVES, '+6 % Zaubertempo und +5 % Wirkungsbereich.', { stats: [add('castSpeed', 0.06), add('areaSize', 0.05)] }, cost(400, { mat_runenstaub: 10 }));
wm('runengravur', 'Runengravur', BOOKS, '+5 % Abklingzeitreduktion.', { stats: [add('cdr', 0.05)] }, cost(450, { mat_runenstaub: 12 }));
wm('aetherspule', 'Ätherspule', [...STAVES, ...BOOKS], '+0,8 Ressourcenregeneration. Gewirkte Fähigkeiten geben mit 10 % Chance 8 Ressource zurück.',
  { stats: [add('resourceRegen', 0.8)], triggers: [trig('wm_aetherspule', 'onCast', [{ op: 'resource', amount: 8, target: 'self' }], { chance: 0.1 })] },
  cost(500, { mat_runenstaub: 10, mat_seelenessenz: 2 }));
wm('seelenkristall', 'Seelenkristall', ['seelenstab', 'ritualbuch', 'knochensense', 'naturstab'], '+12 % Dienerschaden und +10 % Dienerleben.', { stats: [add('minionDamage', 0.12), add('minionHp', 0.1)] }, cost(500, { mat_seelenessenz: 4 }));
wm('zielfernrohr', 'Zielfernrohr', ['armbrust'], '+10 % Reichweite und +12 % kritischer Schaden.', { stats: [add('range', 0.1), add('critDamage', 0.12)] }, cost(450, { mat_eisenschrott: 10, mat_runenstaub: 8 }));
wm('widerhaken', 'Widerhaken', ['armbrust', 'dolche', 'sichel'], 'Grundangriffe lassen Gegner mit 20 % Chance bluten und verlangsamen sie.',
  { triggers: [trig('wm_widerhaken', 'onBasicHit', [{ op: 'status', status: 'bleed', stacks: 1, target: 'target' }, { op: 'status', status: 'slow', duration: 2, target: 'target' }], { chance: 0.2 })] },
  cost(450, { mat_eisenschrott: 15, mat_runenstaub: 5 }));
wm('giftkanal', 'Giftkanal', ['dolche', 'sichel', 'dornenzepter', 'armbrust'], 'Grundangriffe vergiften mit 25 % Chance. +8 % Schaden über Zeit.',
  { stats: [add('dmgDot', 0.08)], triggers: [trig('wm_giftkanal', 'onBasicHit', [{ op: 'status', status: 'poison', stacks: 1, target: 'target' }], { chance: 0.25 })] },
  cost(450, { mat_nachtpilz: 6, mat_runenstaub: 5 }));
wm('schildbuckel', 'Schildbuckel', ['schwert_schild'], '+12 % Schildstärke. Blockt dein Schild einen Treffer, wird der nächste Gegner 1 s lang betäubt (3 s Abklingzeit).',
  { stats: [add('shieldPower', 0.12)], triggers: [trig('wm_schildbuckel', 'onBlock', [{ op: 'status', status: 'stun', duration: 1, target: 'nearest' }], { icd: 3 })] },
  cost(500, { mat_eisenschrott: 25, mat_seelenessenz: 2 }));
wm('dornenwuchs', 'Dornenwuchs', ['naturstab', 'dornenzepter', 'sichel'], 'Treffer verschießen mit 15 % Chance einen giftigen Dorn (40 % Waffenschaden).',
  { triggers: [trig('wm_dornenwuchs', 'onHit', [{ op: 'projectile', proj: 'item_thorn', count: 1, coeff: 0.4, dtype: 'nature', aim: 'nearest', tags: ['projectile'] }], { chance: 0.15, icd: 0.4 })] },
  cost(450, { mat_heilkraut: 8, mat_runenstaub: 6 }));
wm('weihrauchkammer', 'Weihrauchkammer', ['hammer', 'schwert_schild', 'morgenstern', 'naturstab'], '+10 % Heilkraft. Deine Heilungen gewähren dem Ziel 3 s lang Regeneration (4 s Abklingzeit).',
  { stats: [add('healPower', 0.1)], triggers: [trig('wm_weihrauch', 'onHeal', [{ op: 'status', status: 'regen', duration: 3, target: 'target' }], { icd: 4 })] },
  cost(500, { mat_geisterwasser: 3, mat_runenstaub: 6 }));
wm('knochensplitter', 'Knochensplitter', ['knochensense', 'seelenstab', 'ritualbuch'], 'Kills verschießen 3 Knochensplitter (je 40 % Waffenschaden) auf Gegner in der Nähe.',
  { triggers: [trig('wm_knochensplitter', 'onKill', [{ op: 'projectile', proj: 'item_bone_shard', count: 3, spreadDeg: 60, coeff: 0.4, dtype: 'physical', aim: 'nearest', tags: ['projectile'] }], { icd: 0.8 })] },
  cost(500, { mat_eisenschrott: 10, mat_seelenessenz: 3 }));
wm('resonanzkern', 'Resonanzkern', undefined, '+6 % Seelenenergie-Gewinn. Koop-Synergien laden deine Ultimate um 3 auf.',
  { stats: [add('soulGain', 0.06)], triggers: [trig('wm_resonanzkern', 'onSynergy', [{ op: 'ultCharge', amount: 3, target: 'self' }], { icd: 1 })] },
  cost(650, { mat_seelenessenz: 5, mat_schattenkristall: 1 }), 4);
wm('sturmfeder', 'Sturmfeder', undefined, '+10 % Ausweich-Abklingzeitreduktion. Nach dem Ausweichen 3 s lang +10 % Angriffs- und Zaubertempo.',
  { stats: [add('dashCdr', 0.1)], triggers: [trig('wm_sturmfeder', 'onDash', [{ op: 'buff', id: 'wm_sturmfeder', name: 'Rückenwind', stats: [add('attackSpeed', 0.1), add('castSpeed', 0.1)], duration: 3, target: 'self', icon: 'feather' }])] },
  cost(550, { mat_runenstaub: 12, mat_seelenessenz: 2 }), 4);
wm('glutkern', 'Glutkern', undefined, 'Jeder zehnte Treffer löst eine Flammenexplosion aus (70 % Waffenschaden als Feuer, 2,5 m).',
  { triggers: [trig('wm_glutkern', 'onHit', [{ op: 'damage', coeff: 0.7, dtype: 'fire', target: 'aoeTarget', radius: 2.5, tags: ['aoe', 'explosive'], vfx: 'fx_fire_burst' }], { cond: { everyNth: 10 } })] },
  cost(650, { mat_seelenessenz: 4, mat_schattenkristall: 1 }), 4);

DB.enchants.addAll(enchants);
DB.weaponMods.addAll(mods);
