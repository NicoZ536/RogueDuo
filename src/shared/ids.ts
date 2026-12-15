/**
 * Core identifier types shared by every module.
 * Ids are ASCII (stable, used in saves and network messages); display names are German and live in data.
 */

export type ClassId = 'vernichter' | 'arkanistin' | 'schatten' | 'druidin' | 'paladin' | 'nekromant';
export const CLASS_IDS: readonly ClassId[] = ['vernichter', 'arkanistin', 'schatten', 'druidin', 'paladin', 'nekromant'];

export type RegionId =
  | 'fluesterwald'
  | 'aschelande'
  | 'versunkenes_reich'
  | 'frostkrone'
  | 'vergessene_wueste'
  | 'abgrund'
  | 'finsternis';
export const REGION_IDS: readonly RegionId[] = [
  'fluesterwald',
  'aschelande',
  'versunkenes_reich',
  'frostkrone',
  'vergessene_wueste',
  'abgrund',
  'finsternis',
];

/** Scene the simulation can be in besides the seven regions. */
export type SceneId = RegionId | 'hub' | 'training' | 'benchmark';

export type DamageType =
  | 'physical'
  | 'fire'
  | 'frost'
  | 'lightning'
  | 'poison'
  | 'shadow'
  | 'holy'
  | 'soul'
  | 'arcane'
  | 'nature';
export const DAMAGE_TYPES: readonly DamageType[] = [
  'physical',
  'fire',
  'frost',
  'lightning',
  'poison',
  'shadow',
  'holy',
  'soul',
  'arcane',
  'nature',
];

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';
export const RARITIES: readonly Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
export const RARITY_NAMES: Record<Rarity, string> = {
  common: 'Gewöhnlich',
  uncommon: 'Ungewöhnlich',
  rare: 'Selten',
  epic: 'Episch',
  legendary: 'Legendär',
  mythic: 'Mythisch',
};
/** Canonical rarity colours (UI, loot beams, item frames). */
export const RARITY_COLORS: Record<Rarity, string> = {
  common: '#b8b4a8',
  uncommon: '#5fbf6a',
  rare: '#4f8fe8',
  epic: '#a45ee6',
  legendary: '#f0a030',
  mythic: '#ff4d6d',
};

/**
 * Status effects (debuffs, crowd control and buffs). Rules live in data (StatusDef).
 * Order matters: the index in STATUS_IDS is the bit position in snapshot status masks (max 32).
 */
export type StatusId =
  | 'burn'
  | 'poison'
  | 'bleed'
  | 'chill'
  | 'freeze'
  | 'shock'
  | 'stun'
  | 'root'
  | 'slow'
  | 'curse'
  | 'weaken'
  | 'soulrot'
  | 'confuse'
  | 'mark'
  | 'vulnerable'
  | 'silence'
  | 'blind'
  | 'fear'
  | 'haste'
  | 'fortify'
  | 'regen'
  | 'might'
  | 'stealth'
  | 'invulnerable'
  | 'unstoppable'
  | 'enrage'
  | 'thorns'
  | 'barrier'
  | 'wet'
  | 'sanded'
  | 'voidtouched'
  | 'blessed';
export const STATUS_IDS: readonly StatusId[] = [
  'burn',
  'poison',
  'bleed',
  'chill',
  'freeze',
  'shock',
  'stun',
  'root',
  'slow',
  'curse',
  'weaken',
  'soulrot',
  'confuse',
  'mark',
  'vulnerable',
  'silence',
  'blind',
  'fear',
  'haste',
  'fortify',
  'regen',
  'might',
  'stealth',
  'invulnerable',
  'unstoppable',
  'enrage',
  'thorns',
  'barrier',
  'wet',
  'sanded',
  'voidtouched',
  'blessed',
];
export function statusBit(id: StatusId): number {
  return 1 << STATUS_IDS.indexOf(id);
}

/** Weapon families, three per class. */
export type WeaponFamilyId =
  | 'grossschwert'
  | 'kriegshammer'
  | 'doppelaxt'
  | 'zauberstab'
  | 'runenbuch'
  | 'magierstab'
  | 'dolche'
  | 'katanas'
  | 'armbrust'
  | 'naturstab'
  | 'sichel'
  | 'dornenzepter'
  | 'hammer'
  | 'schwert_schild'
  | 'morgenstern'
  | 'knochensense'
  | 'seelenstab'
  | 'ritualbuch';

export const CLASS_WEAPONS: Record<ClassId, readonly WeaponFamilyId[]> = {
  vernichter: ['grossschwert', 'kriegshammer', 'doppelaxt'],
  arkanistin: ['zauberstab', 'runenbuch', 'magierstab'],
  schatten: ['dolche', 'katanas', 'armbrust'],
  druidin: ['naturstab', 'sichel', 'dornenzepter'],
  paladin: ['hammer', 'schwert_schild', 'morgenstern'],
  nekromant: ['knochensense', 'seelenstab', 'ritualbuch'],
};

/** Equipment slots on a character. */
export type EquipSlot =
  | 'weapon'
  | 'helm'
  | 'armor'
  | 'gloves'
  | 'boots'
  | 'amulet'
  | 'ring1'
  | 'ring2'
  | 'artifact1'
  | 'artifact2';
export const EQUIP_SLOTS: readonly EquipSlot[] = [
  'weapon',
  'helm',
  'armor',
  'gloves',
  'boots',
  'amulet',
  'ring1',
  'ring2',
  'artifact1',
  'artifact2',
];
/** Item category an item base belongs to (ring fits ring1/ring2, artifact fits artifact1/artifact2). */
export type ItemKind = 'weapon' | 'helm' | 'armor' | 'gloves' | 'boots' | 'amulet' | 'ring' | 'artifact';

export type RoomType =
  | 'combat'
  | 'elite'
  | 'treasure'
  | 'merchant'
  | 'event'
  | 'shrine'
  | 'secret'
  | 'challenge'
  | 'boss'
  | 'miniboss'
  | 'story'
  | 'rest'
  | 'puzzle'
  | 'start';
export const ROOM_TYPE_NAMES: Record<RoomType, string> = {
  combat: 'Kampf',
  elite: 'Elitekampf',
  treasure: 'Schatzkammer',
  merchant: 'Händler',
  event: 'Ereignis',
  shrine: 'Schrein',
  secret: 'Geheimraum',
  challenge: 'Herausforderung',
  boss: 'Boss',
  miniboss: 'Siegelwächter',
  story: 'Storyraum',
  rest: 'Heilungsraum',
  puzzle: 'Seelenrätsel',
  start: 'Aufbruch',
};

export type HubBuildingId = 'smith' | 'alchemist' | 'artifact' | 'library' | 'training' | 'portal' | 'trophy';
export const HUB_BUILDING_IDS: readonly HubBuildingId[] = [
  'smith',
  'alchemist',
  'artifact',
  'library',
  'training',
  'portal',
  'trophy',
];

/** Protocol / save compatibility. Bump PROTOCOL_VERSION on any wire-format change. */
export const PROTOCOL_VERSION = 1;
export const SAVE_VERSION = 1;
export const SIM_HZ = 60;
export const SIM_DT = 1 / SIM_HZ;
export const SNAPSHOT_HZ = 20;
export const MAX_PLAYERS = 2;
