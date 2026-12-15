/**
 * Central content registry. Content modules call `DB.<category>.add(def)` (or addAll) at import time;
 * `src/data/index.ts` imports every content module exactly once and then calls `finalizeRegistry()`.
 *
 * Numeric indices: after finalize, each category assigns indices by ascending id (stable for a given build).
 * Host and client run the same build (checked in the lobby handshake), so indices are safe on the wire.
 */
import type {
  AbilityDef,
  AchievementDef,
  AffixDef,
  ArtifactDef,
  AudioEventDef,
  BoonDef,
  BossDef,
  ClassDef,
  ConsumableDef,
  CosmeticDef,
  CutsceneDef,
  DialogDef,
  DifficultyDef,
  EliteAffixDef,
  EnchantDef,
  EnemyDef,
  EventRoomDef,
  ExpeditionModifierDef,
  HazardDef,
  HubBuildingDef,
  InteractableDef,
  ItemBaseDef,
  LegendaryPowerDef,
  LootTableDef,
  LoreDef,
  MaterialDef,
  NpcDef,
  ProjectileDef,
  PropDef,
  QuestDef,
  RecipeDef,
  RegionDef,
  SetDef,
  SoulActDef,
  StatusDef,
  StatusInteractionDef,
  StoryBeatDef,
  SummonDef,
  SynergyDef,
  TalentTreeDef,
  UniqueItemDef,
  WeaponModDef,
  ZoneDef,
} from './types';

export class Registry<T extends { id: string }> {
  private map = new Map<string, T>();
  private list: T[] = [];
  private indexOfId = new Map<string, number>();
  private finalized = false;

  constructor(readonly category: string) {}

  add(def: T): T {
    if (this.map.has(def.id)) throw new Error(`[registry:${this.category}] duplicate id "${def.id}"`);
    this.map.set(def.id, def);
    this.finalized = false;
    return def;
  }
  addAll(defs: readonly T[]): void {
    for (const d of defs) this.add(d);
  }
  has(id: string): boolean {
    return this.map.has(id);
  }
  /** Throws on unknown ids — content references must be valid. */
  get(id: string): T {
    const d = this.map.get(id);
    if (!d) throw new Error(`[registry:${this.category}] unknown id "${id}"`);
    return d;
  }
  find(id: string | undefined | null): T | undefined {
    return id ? this.map.get(id) : undefined;
  }
  /** All definitions sorted by id (index order). */
  all(): readonly T[] {
    this.ensureFinal();
    return this.list;
  }
  get size(): number {
    return this.map.size;
  }
  /** Numeric wire index of an id. */
  index(id: string): number {
    this.ensureFinal();
    const i = this.indexOfId.get(id);
    if (i === undefined) throw new Error(`[registry:${this.category}] unknown id "${id}"`);
    return i;
  }
  /** Definition for a numeric wire index (undefined if out of range). */
  byIndex(index: number): T | undefined {
    this.ensureFinal();
    return this.list[index];
  }
  finalize(): void {
    this.list = Array.from(this.map.values()).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    this.indexOfId.clear();
    for (let i = 0; i < this.list.length; i++) this.indexOfId.set((this.list[i] as T).id, i);
    this.finalized = true;
  }
  private ensureFinal(): void {
    if (!this.finalized) this.finalize();
  }
}

export const DB = {
  classes: new Registry<ClassDef>('classes'),
  abilities: new Registry<AbilityDef>('abilities'),
  projectiles: new Registry<ProjectileDef>('projectiles'),
  zones: new Registry<ZoneDef>('zones'),
  summons: new Registry<SummonDef>('summons'),
  statuses: new Registry<StatusDef>('statuses'),
  statusInteractions: new Registry<StatusInteractionDef>('statusInteractions'),
  talentTrees: new Registry<TalentTreeDef>('talentTrees'),
  enemies: new Registry<EnemyDef | BossDef>('enemies'),
  eliteAffixes: new Registry<EliteAffixDef>('eliteAffixes'),
  itemBases: new Registry<ItemBaseDef>('itemBases'),
  affixes: new Registry<AffixDef>('affixes'),
  legendaryPowers: new Registry<LegendaryPowerDef>('legendaryPowers'),
  uniques: new Registry<UniqueItemDef>('uniques'),
  sets: new Registry<SetDef>('sets'),
  artifacts: new Registry<ArtifactDef>('artifacts'),
  enchants: new Registry<EnchantDef>('enchants'),
  weaponMods: new Registry<WeaponModDef>('weaponMods'),
  consumables: new Registry<ConsumableDef>('consumables'),
  materials: new Registry<MaterialDef>('materials'),
  recipes: new Registry<RecipeDef>('recipes'),
  lootTables: new Registry<LootTableDef>('lootTables'),
  hazards: new Registry<HazardDef>('hazards'),
  props: new Registry<PropDef>('props'),
  interactables: new Registry<InteractableDef>('interactables'),
  regions: new Registry<RegionDef>('regions'),
  difficulties: new Registry<DifficultyDef>('difficulties'),
  modifiers: new Registry<ExpeditionModifierDef>('modifiers'),
  boons: new Registry<BoonDef>('boons'),
  synergies: new Registry<SynergyDef>('synergies'),
  soulActs: new Registry<SoulActDef>('soulActs'),
  dialogs: new Registry<DialogDef>('dialogs'),
  cutscenes: new Registry<CutsceneDef>('cutscenes'),
  npcs: new Registry<NpcDef>('npcs'),
  lore: new Registry<LoreDef>('lore'),
  storyBeats: new Registry<StoryBeatDef>('storyBeats'),
  quests: new Registry<QuestDef>('quests'),
  events: new Registry<EventRoomDef>('events'),
  hubBuildings: new Registry<HubBuildingDef>('hubBuildings'),
  achievements: new Registry<AchievementDef>('achievements'),
  cosmetics: new Registry<CosmeticDef>('cosmetics'),
  audio: new Registry<AudioEventDef>('audio'),
} as const;

export type DbCategory = keyof typeof DB;

export function finalizeRegistry(): void {
  for (const key of Object.keys(DB) as DbCategory[]) DB[key].finalize();
}

/** Is this enemy definition a boss definition (has phases)? */
export function isBossDef(def: EnemyDef | BossDef): def is BossDef {
  return (def as BossDef).phases !== undefined;
}

/**
 * Deterministic fingerprint of the loaded content (ids per category). Used in the lobby handshake so that two
 * devices with different cached builds do not start a session with mismatching indices.
 */
export function contentFingerprint(): string {
  let h = 0x811c9dc5;
  for (const key of Object.keys(DB) as DbCategory[]) {
    for (const def of DB[key].all()) {
      const s = key + ':' + def.id;
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
      }
    }
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
