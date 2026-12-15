/** German display names and icons for enum-like ids that have no definition object in the registry. */
import { DB } from '@/data/registry';
import type { CosmeticDef, EnemyCategory, LoreDef } from '@/data/types';
import type { DamageType, RegionId } from '@/shared/ids';
import { REGION_IDS } from '@/shared/ids';

/** Used only while a region's content package is not registered (the RegionDef name wins). */
const REGION_FALLBACK: Record<RegionId, { name: string; icon: string }> = {
  fluesterwald: { name: 'Flüsterwald', icon: 'tree:nature' },
  aschelande: { name: 'Aschelande', icon: 'flame:fire' },
  versunkenes_reich: { name: 'Versunkenes Reich', icon: 'wave:frost' },
  frostkrone: { name: 'Frostkrone', icon: 'snowflake:frost' },
  vergessene_wueste: { name: 'Vergessene Wüste', icon: 'hourglass:gold' },
  abgrund: { name: 'Abgrund', icon: 'rift:void' },
  finsternis: { name: 'Finsternis', icon: 'eclipse:blood' },
};

/** Group key for things that belong to no region. */
export const WORLD_KEY = 'welt';
export type GroupKey = RegionId | typeof WORLD_KEY;

export function isRegionId(id: string | undefined | null): id is RegionId {
  return !!id && (REGION_IDS as readonly string[]).includes(id);
}

export function regionName(id: string | undefined | null): string {
  if (!isRegionId(id)) return 'Die Welt';
  return DB.regions.find(id)?.name ?? REGION_FALLBACK[id].name;
}

export function regionIcon(id: string | undefined | null): string {
  if (!isRegionId(id)) return 'compass:gold';
  return DB.regions.find(id)?.icon ?? REGION_FALLBACK[id].icon;
}

/** Sort position of a group: regions by RegionDef.order (fallback: REGION_IDS order), the world last. */
export function regionOrder(id: string | undefined | null): number {
  if (!isRegionId(id)) return 99;
  return DB.regions.find(id)?.order ?? REGION_IDS.indexOf(id) + 1;
}

export const ENEMY_CATEGORY_NAMES: Record<EnemyCategory, string> = {
  swarmer: 'Schwärmer',
  melee: 'Nahkämpfer',
  armored: 'Gepanzerter',
  ranged: 'Fernkämpfer',
  caster: 'Zauberwirker',
  summoner: 'Beschwörer',
  assassin: 'Meuchler',
  brute: 'Koloss',
  support: 'Unterstützer',
  bomber: 'Sprengläufer',
  turret: 'Stellung',
  miniboss: 'Siegelwächter',
  boss: 'Boss',
};

export const ENEMY_CATEGORY_ICONS: Record<EnemyCategory, string> = {
  swarmer: 'bat',
  melee: 'sword',
  armored: 'shield',
  ranged: 'bow',
  caster: 'wand',
  summoner: 'summon',
  assassin: 'daggers',
  brute: 'fist',
  support: 'heal',
  bomber: 'bomb',
  turret: 'tower',
  miniboss: 'seal',
  boss: 'crown',
};

export const DAMAGE_TYPE_NAMES: Record<DamageType, string> = {
  physical: 'Physisch',
  fire: 'Feuer',
  frost: 'Frost',
  lightning: 'Blitz',
  poison: 'Gift',
  shadow: 'Schatten',
  holy: 'Heilig',
  soul: 'Seele',
  arcane: 'Arkan',
  nature: 'Natur',
};

export const DAMAGE_TYPE_ICONS: Record<DamageType, string> = {
  physical: 'slash:physical',
  fire: 'flame:fire',
  frost: 'snowflake:frost',
  lightning: 'bolt:lightning',
  poison: 'poison:poison',
  shadow: 'moon:shadow',
  holy: 'sun:holy',
  soul: 'soul:soul',
  arcane: 'star:arcane',
  nature: 'leaf:nature',
};

const ATTACK_PATTERN_NAMES: Record<string, string> = {
  melee_arc: 'Nahkampfhieb',
  slam: 'Bodenschlag',
  charge: 'Sturmangriff',
  shot: 'Schuss',
  spread: 'Fächerschuss',
  ring: 'Ringwelle',
  ground_aoe: 'Flächenangriff',
  beam: 'Strahl',
  summon: 'Beschwörung',
  teleport_strike: 'Teleportschlag',
  leap: 'Sprungangriff',
  breath: 'Atemangriff',
  mortar: 'Mörserwurf',
  trail: 'Spur',
  pull: 'Sog',
  wave: 'Welle',
};

/** Generic German label of an attack pattern script (boss-specific scripts read as "Spezialangriff"). */
export function attackPatternName(pattern: string): string {
  return ATTACK_PATTERN_NAMES[pattern] ?? 'Spezialangriff';
}

export const LORE_CATEGORY_ORDER: readonly LoreDef['category'][] = ['chronik', 'legende', 'dokument', 'tagebuch', 'erinnerung', 'bossakte'];

export const LORE_CATEGORY_NAMES: Record<LoreDef['category'], { one: string; many: string; icon: string }> = {
  chronik: { one: 'Chronik', many: 'Chronik', icon: 'book:gold' },
  legende: { one: 'Legende', many: 'Legenden', icon: 'star:gold' },
  dokument: { one: 'Dokument', many: 'Dokumente', icon: 'scroll:bone' },
  tagebuch: { one: 'Tagebuch', many: 'Tagebücher', icon: 'journal:bone' },
  erinnerung: { one: 'Erinnerung', many: 'Erinnerungen', icon: 'soul:soul' },
  bossakte: { one: 'Bossakte', many: 'Bossakten', icon: 'skull:blood' },
};

export const COSMETIC_KIND_ORDER: readonly CosmeticDef['kind'][] = ['title', 'aura', 'trail', 'weapon_glow', 'tint', 'banner'];

export const COSMETIC_KIND_NAMES: Record<CosmeticDef['kind'], { one: string; many: string; icon: string }> = {
  title: { one: 'Titel', many: 'Titel', icon: 'crown' },
  aura: { one: 'Aura', many: 'Auren', icon: 'aura' },
  trail: { one: 'Spur', many: 'Spuren', icon: 'footsteps' },
  weapon_glow: { one: 'Waffenglanz', many: 'Waffenglanz', icon: 'sword' },
  tint: { one: 'Färbung', many: 'Färbungen', icon: 'drop' },
  banner: { one: 'Banner', many: 'Banner', icon: 'banner' },
};

/** Names from GAME_DESIGN §5, used while the difficulty definitions are not registered. */
const DIFFICULTY_FALLBACK = ['Wanderer', 'Veteran', 'Albtraum', 'Verdammnis', 'Ewige Finsternis'];

export interface DifficultyInfo {
  order: number;
  name: string;
  color: string | null;
  ngPlus: boolean;
}

/** Display info for a difficulty order (CampaignState.bossKills stores orders). */
export function difficultyInfo(order: number): DifficultyInfo {
  const def = DB.difficulties.all().find((d) => d.order === order);
  if (def) return { order, name: def.name, color: def.color, ngPlus: !!def.ngPlus };
  const name = DIFFICULTY_FALLBACK[order] ?? `Schwierigkeitsgrad ${order + 1}`;
  return { order, name, color: null, ngPlus: order >= DIFFICULTY_FALLBACK.length - 1 };
}

/** Display name of a dialog / cutscene speaker id. */
export function speakerName(speaker: string, playerName: string): string {
  if (speaker === 'p1') return playerName || 'Ihr';
  if (speaker === 'p2') return 'Gefährte';
  if (speaker === 'narrator') return 'Erzähler';
  const npc = DB.npcs.find(speaker);
  if (npc) return npc.name;
  const enemy = DB.enemies.find(speaker);
  if (enemy) return enemy.name;
  return 'Unbekannte Stimme';
}
