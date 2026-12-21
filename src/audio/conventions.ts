/**
 * Audio event id conventions — the single place where ids are derived from game data.
 *
 * Both the AudioDirector (what to request at runtime) and the catalogue (what assets have to be produced) use
 * these helpers, so the asset plan can never drift away from what the game actually asks for.
 *
 * A "chain" is a list of candidate ids, most specific first. The director plays the first id that has a file;
 * if none has one it requests chain[0], which is therefore the canonical id that ends up in missingEvents().
 */
import { DAMAGE_TYPES, type DamageType } from '../shared/ids';
import type { AbilityDef, AudioEventDef, BossDef, EnemyDef, RegionDef, SoulActDef, StatusDef, SynergyDef } from '../data/types';

export type AudioCategory = AudioEventDef['category'];
export const AUDIO_CATEGORIES: readonly AudioCategory[] = ['music', 'ambient', 'sfx', 'ui', 'voice'];

/** Category of an event id by its prefix (used for ids without a manifest entry). */
export function categoryOf(id: string): AudioCategory {
  if (id.startsWith('music_')) return 'music';
  if (id.startsWith('ambient_')) return 'ambient';
  if (id.startsWith('ui_')) return 'ui';
  if (id.startsWith('voice_')) return 'voice';
  return 'sfx';
}

/** FNV-1a hash of an id (placeholder timbre, stable pseudo-random choices). */
export function hashId(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Append `id` to a chain unless it is empty or already contained. */
export function pushUnique(chain: string[], id: string | undefined | null): string[] {
  if (id && chain.indexOf(id) < 0) chain.push(id);
  return chain;
}

// ─────────────────────────────────────────────────────────────────────────────
// Music / ambience
// ─────────────────────────────────────────────────────────────────────────────

export const MUSIC = {
  mainMenu: 'music_main_menu',
  hub: 'music_hub',
  training: 'music_training',
  story: 'music_story',
  victory: 'music_victory',
  defeat: 'music_defeat',
  combat: 'music_combat',
  elite: 'music_elite',
  boss: 'music_boss',
} as const;

export const AMBIENT = {
  hub: 'ambient_hub',
  training: 'ambient_training',
} as const;

/** Scenes that are not regions and not part of a run (menus). `music_<scene>`. */
export function sceneMusicId(scene: string): string {
  return `music_${scene}`;
}

export interface RegionAudioIds {
  explore: string[];
  combat: string[];
  elite: string[];
  ambient: string[];
}

/**
 * Region chains. Data wins (RegionDef.music / RegionDef.ambience); the conventions `music_<regionId>`,
 * `music_combat_<regionId>` and `ambient_<regionId>` cover regions without a definition and act as fallbacks.
 * The elite chain ends with the combat chain (an elite room without elite music still gets combat intensity).
 */
export function regionAudioIds(regionId: string, def?: RegionDef): RegionAudioIds {
  const explore: string[] = [];
  const combat: string[] = [];
  const elite: string[] = [];
  const ambient: string[] = [];
  pushUnique(explore, def?.music?.explore);
  pushUnique(explore, `music_${regionId}`);
  pushUnique(combat, def?.music?.combat);
  pushUnique(combat, `music_combat_${regionId}`);
  pushUnique(combat, MUSIC.combat);
  pushUnique(elite, def?.music?.elite);
  pushUnique(elite, MUSIC.elite);
  for (const id of combat) pushUnique(elite, id);
  pushUnique(ambient, def?.ambience);
  pushUnique(ambient, `ambient_${regionId}`);
  return { explore, combat, elite, ambient };
}

/** 'boss_malgrath' -> 'malgrath', 'ab_mb_risswandler' -> 'risswandler'. */
export function bossSlug(bossId: string): string {
  if (bossId.startsWith('boss_')) return bossId.slice(5);
  const mb = bossId.indexOf('_mb_');
  return mb >= 0 ? bossId.slice(mb + 4) : bossId;
}

/** Canonical music id of a boss phase (0-based index): BossPhaseDef.music, else `music_boss_<slug>_p<n>`. */
export function bossPhaseMusicId(bossId: string, phaseIndex: number, def?: BossDef): string {
  return def?.phases[phaseIndex]?.music ?? `music_boss_${bossSlug(bossId)}_p${phaseIndex + 1}`;
}

/** Generic per-phase fallback: `music_boss_phase_<n>` (1-based). */
export function bossPhaseFallbackId(phaseIndex: number): string {
  return `music_boss_phase_${phaseIndex + 1}`;
}

export function bossMusicChain(bossId: string, phaseIndex: number, def?: BossDef): string[] {
  const chain: string[] = [];
  pushUnique(chain, bossPhaseMusicId(bossId, phaseIndex, def));
  pushUnique(chain, `music_boss_${bossSlug(bossId)}_p${phaseIndex + 1}`);
  pushUnique(chain, bossPhaseFallbackId(phaseIndex));
  pushUnique(chain, MUSIC.boss);
  return chain;
}

// ─────────────────────────────────────────────────────────────────────────────
// Combat SFX
// ─────────────────────────────────────────────────────────────────────────────

export const SFX = {
  hit: 'sfx_hit',
  hitCrit: 'sfx_hit_crit',
  hitShield: 'sfx_hit_shield',
  playerHurt: 'sfx_player_hurt',
  partnerHurt: 'sfx_partner_hurt',
  cast: 'sfx_cast',
  dash: 'sfx_dash',
  heal: 'sfx_heal',
  enemyDeath: 'sfx_enemy_death',
  enemyDeathElite: 'sfx_enemy_death_elite',
  enemyDeathBoss: 'sfx_enemy_death_boss',
  enemyAggro: 'sfx_enemy_aggro',
  enemyAttack: 'sfx_enemy_attack',
  summonDeath: 'sfx_summon_death',
  propBreak: 'sfx_prop_break',
  playerDeath: 'sfx_player_death',
  playerDowned: 'sfx_player_downed',
  partnerDowned: 'sfx_partner_downed',
  revive: 'sfx_revive',
  ping: 'sfx_ping',
  emote: 'sfx_emote',
  synergy: 'sfx_synergy',
  soulAct: 'sfx_soul_act',
  soulResonance: 'sfx_soul_resonance',
  pickupItem: 'sfx_pickup_item',
  roomEnter: 'sfx_room_enter',
  roomClear: 'sfx_room_clear',
  waveStart: 'sfx_wave_start',
  bossAppear: 'sfx_boss_appear',
  bossPhase: 'sfx_boss_phase',
  telegraphDanger: 'sfx_telegraph_danger',
  telegraphBoss: 'sfx_telegraph_boss',
  hazardWarn: 'sfx_hazard_warn',
  hazardOn: 'sfx_hazard_on',
  tileChange: 'sfx_tile_change',
  envChange: 'sfx_env_change',
  interact: 'sfx_interact',
} as const;

/** `sfx_hit_<dtype>` / `sfx_hit_<dtype>_crit`. */
export function hitSfxId(dtype: DamageType, crit: boolean): string {
  return crit ? `sfx_hit_${dtype}_crit` : `sfx_hit_${dtype}`;
}

/** Pre-built hit chains per damage type (no allocation in the hot path). */
export const HIT_CHAINS: Record<string, readonly string[]> = {};
export const HIT_CRIT_CHAINS: Record<string, readonly string[]> = {};
for (const dtype of DAMAGE_TYPES) {
  HIT_CHAINS[dtype] = [hitSfxId(dtype, false), SFX.hit];
  HIT_CRIT_CHAINS[dtype] = [hitSfxId(dtype, true), SFX.hitCrit, hitSfxId(dtype, false), SFX.hit];
}
const HIT_DEFAULT: readonly string[] = [SFX.hit];
export function hitChain(dtype: string, crit: boolean): readonly string[] {
  return (crit ? HIT_CRIT_CHAINS[dtype] : HIT_CHAINS[dtype]) ?? HIT_DEFAULT;
}

/** Canonical cast id of an ability: AbilityDef.audio.cast, else `sfx_cast_<abilityId>`. */
export function abilityCastId(def: Pick<AbilityDef, 'id' | 'audio'>): string {
  return def.audio?.cast ?? `sfx_cast_${def.id}`;
}

/** Generic fallback for a cast: `sfx_dash` for dashes, `sfx_cast_<dtype>` for typed abilities, else `sfx_cast`. */
export function castFallbackId(def: Pick<AbilityDef, 'slot' | 'dtype'>): string {
  if (def.slot === 'dash') return SFX.dash;
  return def.dtype ? `sfx_cast_${def.dtype}` : SFX.cast;
}

export function abilityCastChain(def: Pick<AbilityDef, 'id' | 'audio' | 'slot' | 'dtype'>): string[] {
  const chain: string[] = [];
  pushUnique(chain, abilityCastId(def));
  pushUnique(chain, `sfx_cast_${def.id}`);
  pushUnique(chain, castFallbackId(def));
  pushUnique(chain, SFX.cast);
  return chain;
}

/** Impact chain of an ability hit: AbilityDef.audio.impact, then the generic hit chain of the damage type. */
export function abilityImpactChain(def: Pick<AbilityDef, 'audio'>, dtype: DamageType, crit: boolean): string[] {
  const chain: string[] = [];
  pushUnique(chain, def.audio?.impact);
  for (const id of hitChain(dtype, crit)) pushUnique(chain, id);
  return chain;
}

/** `sfx_<enemyId>_<aggro|death>` unless the definition names its own ids. */
export function enemyAggroId(def: Pick<EnemyDef, 'id' | 'audio'>): string {
  return def.audio?.aggro ?? `sfx_${def.id}_aggro`;
}
export function enemyDeathId(def: Pick<EnemyDef, 'id' | 'audio'>): string {
  return def.audio?.death ?? `sfx_${def.id}_death`;
}
/** Tier layer / fallback of an enemy death. */
export function deathTierId(elite: boolean, boss: boolean): string {
  return boss ? SFX.enemyDeathBoss : elite ? SFX.enemyDeathElite : SFX.enemyDeath;
}

export function statusSfxId(def: Pick<StatusDef, 'id' | 'audio'>): string {
  return def.audio ?? `sfx_status_${def.id}`;
}
/** `sfx_status_dot|debuff|cc|buff`. */
export function statusKindSfxId(kind: StatusDef['kind']): string {
  return `sfx_status_${kind}`;
}
export const STATUS_KINDS: readonly StatusDef['kind'][] = ['dot', 'debuff', 'cc', 'buff'];

export function synergySfxId(def: Pick<SynergyDef, 'id' | 'audio'>): string {
  return def.audio ?? `sfx_synergy_${def.id}`;
}
export function soulActSfxId(def: Pick<SoulActDef, 'id' | 'audio'>): string {
  return def.audio ?? `sfx_soul_${def.id}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// World SFX
// ─────────────────────────────────────────────────────────────────────────────

/** Index = PickupKind (src/sim/api.ts). */
export const PICKUP_SFX: readonly string[] = [
  'sfx_pickup_gold',
  'sfx_pickup_shards',
  'sfx_pickup_health',
  'sfx_pickup_soul',
  SFX.pickupItem,
  'sfx_pickup_material',
  'sfx_pickup_consumable',
  'sfx_pickup_key',
];

/** `sfx_loot_<rarity>` — played when an item of that rarity is granted to the local player. */
export function lootSfxId(rarity: string): string {
  return `sfx_loot_${rarity}`;
}

/** InteractableKind -> event id. Kinds not listed use `sfx_interact_<kind>`; everything falls back to `sfx_interact`. */
export const INTERACT_SFX: Readonly<Record<string, string>> = {
  exit: 'sfx_door_open',
  gate: 'sfx_gate_open',
  chest: 'sfx_chest_open',
  shrine: 'sfx_shrine_activate',
  portal: 'sfx_portal_enter',
  secret_wall: 'sfx_secret_found',
};
/** All InteractableKind values (kept in sync with src/data/types.ts; unknown kinds still work by convention). */
export const INTERACT_KINDS: readonly string[] = [
  'exit',
  'chest',
  'shrine',
  'merchant',
  'npc',
  'lore',
  'memory',
  'fountain',
  'plate',
  'lever',
  'rune',
  'crystal',
  'gate',
  'secret_wall',
  'building',
  'portal',
  'altar',
  'cage',
  'dummy_console',
];
export function interactSfxId(kind: string): string {
  return INTERACT_SFX[kind] ?? `sfx_interact_${kind}`;
}

export const SPAWN_HOWS: readonly string[] = ['fade', 'burrow', 'portal', 'drop', 'summon'];
export function spawnSfxId(how: string): string {
  return `sfx_spawn_${how}`;
}
export const MISS_REASONS: readonly string[] = ['dodge', 'immune', 'block'];
export function missSfxId(reason: string): string {
  return `sfx_miss_${reason}`;
}
export const ANNOUNCE_STYLES: readonly string[] = ['boss', 'phase', 'region', 'objective', 'warning', 'success'];
export function announceSfxId(style: string): string {
  return `sfx_announce_${style}`;
}
export function envSfxId(change: string): string {
  return `sfx_env_${change}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// UI sounds and director cues
// ─────────────────────────────────────────────────────────────────────────────

export const UI_SOUND_IDS = [
  'ui_select',
  'ui_confirm',
  'ui_back',
  'ui_error',
  'ui_open',
  'ui_close',
  'ui_tab',
  'ui_equip',
  'ui_craft',
  'ui_talent',
  'ui_toggle',
  'ui_slider',
  'ui_purchase',
  'ui_notify',
  'ui_ready',
  'ui_unready',
  'ui_vote',
  'ui_countdown',
  'ui_dialog_open',
  'ui_dialog_next',
  'ui_quest_complete',
  'ui_achievement',
  'ui_levelup',
  'ui_ult_ready',
  'ui_partner_joined',
  'ui_partner_left',
] as const;
export type UiSoundId = (typeof UI_SOUND_IDS)[number];

/**
 * Things that happen outside the SimEvent stream (meta layer, HUD) but belong to the game soundscape.
 * `AudioDirector.cue(name)` plays the mapped event with rate limiting.
 */
export const DIRECTOR_CUES = {
  level_up: 'sfx_level_up',
  soul_rank_up: 'sfx_soul_rank_up',
  potion: 'sfx_potion_drink',
  potion_empty: 'ui_error',
  low_health: 'sfx_low_health',
  ult_ready: 'ui_ult_ready',
  quest_complete: 'ui_quest_complete',
  achievement: 'ui_achievement',
  partner_joined: 'ui_partner_joined',
  partner_left: 'ui_partner_left',
  boon_pick: 'sfx_boon_pick',
  shop_buy: 'ui_purchase',
  hub_upgrade: 'sfx_hub_upgrade',
  seal_restored: 'sfx_seal_restore',
} as const;
export type DirectorCue = keyof typeof DIRECTOR_CUES;
