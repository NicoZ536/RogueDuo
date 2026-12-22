/**
 * SAVE CONTRACT — persistent data model (IndexedDB, versioned, migratable).
 *
 * One device = one Profile. A profile owns its characters (one per class), a shared stash and resources,
 * a copy of the campaign (shared story/hub/co-op progress) and settings.
 *
 * Co-op rule: at session start both campaigns are merged (union of flags/lore, max of levels — see
 * src/meta/campaign.ts) so both devices carry the same shared progress; during a session the host's sim drives
 * progress events and both devices apply them to their own profile.
 */
import type { ClassId, EquipSlot, HubBuildingId } from '../shared/ids';
import type { ItemInstance } from '../data/types';

export interface CharacterSave {
  classId: ClassId;
  level: number;
  xp: number;
  /** nodeId -> rank for the class tree, spec trees, mods and passives trees of this class. */
  talents: Record<string, number>;
  /** Extra class talent points from quests / bosses. */
  bonusTalentPoints: number;
  /** Equipped items by slot. */
  equipment: Partial<Record<EquipSlot, ItemInstance>>;
  skills: [string, string, string];
  ultimate: string | null;
  soulAct: string;
  potion: string;
  /** Lifetime statistics for the character sheet. */
  stats: { kills: number; bossKills: number; expeditions: number; deaths: number; damage: number; playSeconds: number };
  /** Saved builds (talents + loadout) for quick switching in the hub. */
  builds: { name: string; talents: Record<string, number>; skills: [string, string, string]; ultimate: string | null }[];
}

export interface QuestState {
  /** Progress per objective index. */
  progress: number[];
  state: 'active' | 'ready' | 'done';
  /** Completion count for repeatables. */
  times?: number;
}

/** Shared, mergeable campaign progress. */
export interface CampaignState {
  /** Random id created with the profile; identifies whose campaign was merged with whose. */
  id: string;
  flags: string[];
  hubLevels: Record<HubBuildingId, number>;
  quests: Record<string, QuestState>;
  lore: string[];
  /** Bestiary: enemy id -> kills. */
  bestiary: Record<string, number>;
  seenEvents: string[];
  seenCutscenes: string[];
  /** Completed story expedition ids. */
  expeditions: string[];
  /** Boss id -> highest difficulty order defeated. */
  bossKills: Record<string, number>;
  /** Unlocked difficulty ids. */
  difficulties: string[];
  /** 0 = first playthrough, 1+ = Ewige Finsternis cycles. */
  ngPlusLevel: number;
  /** Co-op pact: level, xp and talent ranks of the shared co-op tree. */
  pact: {
    level: number;
    xp: number;
    talents: Record<string, number>;
    bonusPoints: number;
    /** Revision of `talents`, bumped on every allocate / refund / respec; the campaign merge keeps the newest allocation. */
    rev?: number;
  };
  /** Story decisions: decision id -> chosen option id. */
  decisions: Record<string, string>;
  /** Decision id -> how often its answer changed; the campaign merge keeps the answer given last. */
  decisionRevs?: Record<string, number>;
  trophies: string[];
  /** Statistics shown in the trophy hall. */
  stats: { expeditions: number; successes: number; synergies: number; revives: number; fastestBoss: Record<string, number> };
}

export interface ControlSettings {
  /** Normalised positions (0..1 of the safe area) and scale per control id; missing = default layout. */
  layout: Record<string, { x: number; y: number; scale: number }>;
  joystickMode: 'floating' | 'fixed';
  joystickSize: number;
  joystickDeadzone: number;
  /** 0.5..1.5 */
  sensitivity: number;
  buttonScale: number;
  buttonOpacity: number;
  haptics: boolean;
  /** Dragging a skill button aims manually. */
  manualAim: boolean;
  autoAttack: boolean;
  leftHanded: boolean;
  showPotionButton: boolean;
  /** Size of the whole in-game HUD incl. touch controls, 0.8..1.25 (missing = 1). Multiplies the viewport scale. */
  hudScale?: number;
}

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra' | 'auto';

export interface GraphicsSettings {
  preset: GraphicsPreset;
  /** Result of the last benchmark (used by 'auto'). */
  autoPreset: Exclude<GraphicsPreset, 'auto'> | null;
  benchmarkScore: number | null;
  /** Target frame rate: 0 = uncapped (display rate), else 30 / 60 / 120. */
  fpsCap: number;
  dynamicResolution: boolean;
  showFps: boolean;
  showPerfOverlay: boolean;
  screenShake: number; // 0..1
  damageNumbers: boolean;
  /** Reduce flashes / strong effects. */
  reducedEffects: boolean;
  cameraZoom: number; // 0.8..1.3
}

export interface AudioSettings {
  master: number;
  music: number;
  sfx: number;
  voice: number;
  ambient: number;
  muteInBackground: boolean;
  /** Development aid: play synthesised placeholder blips for events without files. */
  placeholderTones: boolean;
}

export interface GameplaySettings {
  language: 'de';
  playerName: string;
  /** Show the tutorial hints. */
  tutorialDone: boolean;
  textSpeed: number;
  autoAdvanceDialog: boolean;
  /** Seen hint ids. */
  hints: string[];
  /** Coach marks and ability names are switched off (missing = on). */
  hintsOff?: boolean;
  lastClass: ClassId | null;
  /** STUN/TURN overrides entered by the user (see docs/NETWORKING.md). */
  network: { turnUrl: string; turnUser: string; turnCredential: string; signaling: 'auto' | 'mqtt' | 'manual' };
}

export interface Settings {
  controls: ControlSettings;
  graphics: GraphicsSettings;
  audio: AudioSettings;
  gameplay: GameplaySettings;
}

export interface Profile {
  /** Save format version (SAVE_VERSION); migrations upgrade older saves. */
  version: number;
  id: string;
  createdAt: number;
  updatedAt: number;
  name: string;
  /** Account-wide soul rank and xp (general character tree). */
  soulRank: number;
  soulXp: number;
  /** nodeId -> rank in the general character tree and the permanent unlock tree. */
  characterTalents: Record<string, number>;
  bonusCharacterPoints: number;
  characters: Partial<Record<ClassId, CharacterSave>>;
  activeClass: ClassId | null;
  /** Shared stash for all characters. */
  inventory: ItemInstance[];
  inventoryCapacity: number;
  gold: number;
  soulShards: number;
  materials: Record<string, number>;
  consumables: Record<string, number>;
  /** Elixirs queued for the next expedition. */
  activeElixirs: string[];
  campaign: CampaignState;
  cosmetics: { owned: string[]; equipped: { aura?: string; trail?: string; tint?: string; title?: string; weaponGlow?: string; banner?: string } };
  achievements: Record<string, { progress: number; done: boolean; claimed: boolean }>;
  settings: Settings;
  /** Last grant id applied per session id (de-duplication of loot grants after reconnects). */
  appliedGrants: Record<string, number>;
  /** Total play time in seconds. */
  playSeconds: number;
  /** Items that did not fit into the inventory (never dropped silently); claimed from the inventory screen. */
  mailbox?: ItemInstance[];
  /** Talent tree id -> number of respecs done so far (the first reset per tree is free). */
  respecs?: Record<string, number>;
  /** Quest id -> how often this profile claimed the quest's reward (a merged campaign may be 'done' without a local claim). */
  questClaims?: Record<string, number>;
  /** Ids of unique items and artifacts this player has ever owned (collection in the trophy hall; survives salvaging). */
  collection?: string[];
  /**
   * Story decisions (dialog ids) whose reward this profile has received. Like quests, decisions pay once per profile:
   * who missed the vote gets the reward of the answer that counts on the next arrival in the refuge.
   */
  decisionClaims?: string[];
  /** Class talent points granted account-wide by rewards so far (characters created later start with them). */
  classPointsGranted?: number;
}

/** Envelope stored in IndexedDB and used for export / import backups. */
export interface SaveEnvelope {
  format: 'rogue-duo-eclipse-save';
  version: number;
  savedAt: number;
  /** FNV-1a checksum of JSON.stringify(profile) to detect corrupted backups. */
  checksum: string;
  profile: Profile;
}
