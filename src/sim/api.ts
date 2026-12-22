/**
 * SIMULATION CONTRACT — the public surface of the authoritative game simulation (src/sim).
 *
 * The simulation is pure TypeScript: no DOM, no Three.js, no timers, no Math.random(). It runs on the host
 * device at a fixed 60 Hz step. Everything other modules know about the running game goes through these types:
 *
 *   inputs/commands ──► GameSim.step() ──► Snapshot (entities)  ──► interpolation ──► renderer
 *                                      ├─► SimEvent[] (things that happened) ──► VFX, audio, HUD, meta-progression
 *                                      ├─► RunState (slow changing shared state) ──► HUD / menus
 *                                      └─► PlayerHud (per player) ──► HUD
 *
 * Host and client use the *same* presentation path: the host feeds its own snapshots into the same
 * interpolator the client feeds with decoded network snapshots.
 */
import type { ClassId, DamageType, ItemKind, Rarity, RegionId, RoomType, SceneId, StatusId, WeaponFamilyId } from '../shared/ids';
import type { AnimId, ItemInstance, RewardDef } from '../data/types';
import type { Rng } from '../shared/rng';

// ─────────────────────────────────────────────────────────────────────────────
// Player → simulation
// ─────────────────────────────────────────────────────────────────────────────

/** Bit flags for PlayerInput.buttons (held state). */
export const Btn = {
  Attack: 1, // basic attack (hold to keep attacking)
  Skill1: 2,
  Skill2: 4,
  Skill3: 8,
  Dash: 16,
  Ultimate: 32,
  Interact: 64, // hold: revive partner / hold-interactables
  Potion: 128,
  Soul: 256,
} as const;

/** Ability slot indices used by commands and PlayerHud.slots. */
export const Slot = { Basic: 0, Skill1: 1, Skill2: 2, Skill3: 3, Dash: 4, Ultimate: 5 } as const;
export const SLOT_COUNT = 6;

/** Continuous input, sampled every sim tick (host) / sent ~30 Hz (client). */
export interface PlayerInput {
  /** Monotonic sequence number (for prediction reconciliation). */
  seq: number;
  /** Movement stick, each -1..1, length <= 1 (analog: length scales speed). World axes (x right, y down-screen). */
  mx: number;
  my: number;
  /** Held buttons (Btn flags). */
  buttons: number;
  /** Optional manual aim direction (unit vector) while a skill button is dragged; 0,0 = auto aim. */
  ax: number;
  ay: number;
}

/** Discrete actions. Sent reliably. */
export type PlayerCommand =
  | { c: 'cast'; slot: number; /** manual aim: direction (unit) or ground offset from the player in metres */ ax?: number; ay?: number; ground?: boolean }
  | { c: 'potion' }
  | { c: 'soulAct' }
  | { c: 'interact' }
  | { c: 'vote'; choice: number } // door / path / dialog choice voting
  | { c: 'dialogNext' }
  | { c: 'skipCutscene' }
  | { c: 'cutsceneDone'; id: string }
  | { c: 'shopBuy'; offer: number }
  | { c: 'boonPick'; option: number }
  | { c: 'boonReroll' } // replace the options of the own pending boon choice (needs RunState.boonChoice[i].rerolls > 0)
  | { c: 'eventPick'; option: number }
  | { c: 'ready'; ready: boolean } // ready-up at the portal / before the boss door
  | { c: 'pause'; on: boolean }
  | { c: 'emote'; id: number }
  | { c: 'ping'; x: number; y: number } // map ping for the partner
  | { c: 'training'; action: 'spawn' | 'clear' | 'reset' | 'toggleAi' | 'godmode'; arg?: string; affixes?: string[] } // affixes: elite affix ids for 'spawn' (hall level 4)
  | { c: 'questReport'; quest: string } // refuge only: the giver answers a quest that was just handed in (QuestDef.completeDialog)
  | { c: 'abandon' }; // give up the expedition (both must send it)

/** Which abilities sit in the slots, plus everything the sim needs to compile a player's build. */
export interface PlayerLoadout {
  name: string;
  classId: ClassId;
  level: number;
  /** Account-wide soul rank (drives the general character tree). */
  soulRank: number;
  /** Talent ranks over all trees of this class + character tree: nodeId -> rank. */
  talents: Record<string, number>;
  /** Ability ids: three skills and the ultimate (null until unlocked). Basic attack and dash derive from weapon / class. */
  skills: [string, string, string];
  ultimate: string | null;
  /** Equipped items (weapon, armour, jewellery, artifacts). */
  items: ItemInstance[];
  soulAct: string;
  /** Equipped potion (ConsumableDef id) and elixirs active for the next expedition. */
  potion: string;
  elixirs: string[];
  cosmetics: { aura?: string; trail?: string; tint?: string; title?: string; weaponGlow?: string };
  /**
   * Gold of the profile (optional, additive). The simulation keeps the count up to date during a run and refuses
   * event options a player cannot pay in full; without it nothing is refused.
   */
  gold?: number;
}

export interface ExpeditionSetup {
  regionId: RegionId;
  /** StoryExpeditionDef id, or 'free' for a free expedition (endgame / farming) in that region. */
  expeditionId: string;
  difficulty: string;
  modifiers: string[];
  seed: number;
  ngPlus: boolean;
}

/** Read-only view of the shared campaign the sim needs (flags for story logic, hub bonuses, co-op talents). */
export interface CampaignView {
  flags: string[];
  hubLevels: Record<string, number>;
  coopTalents: Record<string, number>;
  /** Lore ids already found (so the sim can prefer undiscovered lore). */
  lore: string[];
  /** One-time events already seen. */
  seenEvents: string[];
  ngPlusLevel: number;
  /** Cutscenes already seen (missing = unknown): endings are told once each. */
  seenCutscenes?: string[];
  /** Option flag that counts per decision dialog, see src/data/decisions.ts (missing = none recorded). */
  decisions?: Record<string, string>;
}

// ─────────────────────────────────────────────────────────────────────────────
// Room geometry
// ─────────────────────────────────────────────────────────────────────────────

export const Tile = {
  Floor: 0,
  Wall: 1, // blocks movement and projectiles
  Pit: 2, // blocks movement, projectiles pass (chasm, deep water, void)
  Water: 3, // shallow water: walkable, applies 'wet'
  Ice: 4, // walkable, slippery
  Sand: 5, // quicksand: slows, pulls to centre
  Lava: 6, // walkable but burning
  Bridge: 7, // walkable (may collapse -> Pit)
  FloorAlt: 8, // decorative floor variant (paths, tiles, moss …)
  Cracked: 9, // walkable, collapses shortly after being stepped on
  Void: 10, // outside the room (never visible / walkable)
} as const;
export type TileId = (typeof Tile)[keyof typeof Tile];

export interface PropInst {
  /** PropDef id. */
  def: string;
  x: number;
  y: number;
  rot: number;
  scale: number;
  /** Visual variant seed 0..255. */
  variant: number;
  /** Entity id when the prop is destructible (it then also appears in snapshots), else 0. */
  ent: number;
}

export interface HazardInst {
  /** Stable id within the room (events reference it). */
  id: number;
  /** HazardDef id. */
  def: string;
  shape: 'circle' | 'rect';
  x: number;
  y: number;
  /** circle radius, or rect half width. */
  r: number;
  /** rect half height. */
  h?: number;
  rot?: number;
  /** Direction for currents / moving hazards. */
  dir?: number;
  /** Phase offset for periodic hazards (seconds). */
  phase?: number;
  /**
   * Optional, additive: what its last 'hazard' event said, for whoever builds the room later (late join, restored
   * renderer). Missing = as at the start; 'off' = gone out although it is one that always burns (a dead rift).
   */
  state?: 'warn' | 'on' | 'off';
  /** Direction that came with that event (storm, moving raft). */
  stateDir?: number;
}

export interface LightInst {
  x: number;
  y: number;
  /** Height above ground in metres. */
  z: number;
  color: number; // 0xRRGGBB
  intensity: number;
  radius: number;
  flicker?: number;
}

/** Static description of one room. Sent to the client once per room. */
export interface RoomLayout {
  /** Index of the room within the run (0-based); hub/training use 0. */
  roomId: number;
  scene: SceneId;
  roomType: RoomType;
  /** Sub-biome / staging (RegionDef.themes entry, arena id, story staging). */
  theme: string;
  seed: number;
  /** Grid size in cells; cell size is always 1 m. World x in [0, w], y in [0, h]. */
  w: number;
  h: number;
  /** Row-major Tile ids, length w*h. */
  tiles: Uint8Array;
  props: PropInst[];
  hazards: HazardInst[];
  lights: LightInst[];
  /** Player spawn points (index = player index). */
  spawns: { x: number; y: number }[];
  weather: string;
  /** Mood of the room: 0 = normal, 1 = deep darkness. A region's art may draw it in its own colours. */
  darkness: number;
  /**
   * Optional, additive: sight limited as a rule of the game (modifier, phase of a fight), 0..1. Never softened by the
   * art of a region: every player gets the same radius, whenever he comes in.
   */
  limitedSight?: number;
  /**
   * Optional, additive: lasting changes since the room began, one per thing that changed (SimEvent 'env' with `hold`), in
   * the order in which they happened. Whoever builds the room later replays them.
   */
  holds?: { key: string; change: string; dir?: number }[];
  /** Hub only: building levels for the visual growth of the hub. */
  hubLevels?: Record<string, number>;
  /** Named points for cutscene camera targets, e.g. 'boss', 'seal', 'center'. */
  tags: Record<string, { x: number; y: number }>;
}

// ─────────────────────────────────────────────────────────────────────────────
// Snapshots (fast changing entity state)
// ─────────────────────────────────────────────────────────────────────────────

export const EntKind = {
  Player: 0,
  Enemy: 1,
  Summon: 2,
  Projectile: 3,
  Zone: 4,
  Pickup: 5,
  Interactable: 6,
  Prop: 7, // destructible props only
  Npc: 8,
} as const;
export type EntKindId = (typeof EntKind)[keyof typeof EntKind];

/** Bit flags for SnapEntity.flags. */
export const EntFlag = {
  Dead: 1,
  Downed: 2, // players: waiting for revive
  Elite: 4,
  Boss: 8,
  Invulnerable: 16,
  Stealthed: 32,
  Channeling: 64,
  Hostile: 128, // projectile / zone owned by the enemy team
  Burrowed: 256,
  Active: 512, // interactables: usable right now / plate pressed / lever pulled
  Highlight: 1024, // interactables: objective highlight
  Shielded: 2048, // has an absorb shield
  Enraged: 4096,
  Spawning: 8192,
  Miniboss: 16384,
  Hidden: 32768, // not rendered (secret walls before discovery …)
  Illusion: 65536, // enemies: mirage without substance (same model as the real one; casts no shadow in a sandstorm)
  // additive, presentation only:
  Exposed: 131072, // enemies: takes more damage right now (broken stagger bar, named weakness windows)
  Locked: 262144, // interactables: neither active nor usable at the moment (a lantern nobody may relight yet)
  Reflecting: 524288, // enemies: direct hits are thrown back (mirror shield)
  WeakBack: 1048576, // enemies: hits from behind count more
  WeakFront: 2097152, // enemies: hits from the front count more (open maw)
  AltForm: 4194304, // enemies: the second of two faces is turned to the front
  Ghost: 8388608, // enemies: an image nobody can touch (repeated attack, faded phase), set together with Illusion
} as const;

/**
 * One entity in a snapshot.
 * `def` is the numeric registry index for the entity kind:
 *   Player -> DB.classes, Enemy -> DB.enemies, Summon -> DB.summons, Projectile -> DB.projectiles,
 *   Zone -> DB.zones, Pickup -> PickupKind, Interactable/Npc -> DB.interactables / DB.npcs, Prop -> DB.props.
 */
export interface SnapEntity {
  /** 1..65535, unique within a room. */
  id: number;
  kind: EntKindId;
  def: number;
  x: number;
  y: number;
  /** Height above ground (leaps, lobbed projectiles, knock-ups). */
  z: number;
  /** Radians, 0 = +x. */
  facing: number;
  hp: number;
  maxHp: number;
  shield: number;
  /** Index into ANIM_IDS. For locomotion the sim only reports idle; the renderer derives walk/run from motion. */
  anim: number;
  /** Incremented whenever an action animation (re)starts — the renderer restarts the clip on change. */
  animSeq: number;
  /** Planned duration of the current action animation in seconds (0 = natural clip length). */
  animDur: number;
  /** EntFlag bits. */
  flags: number;
  /** Status bit mask (see statusBit()). */
  status: number;
  /** Owning entity id (projectiles, zones, summons, pickups bound to a player) or 0. */
  owner: number;
  /** Visual scale multiplier (1 = def scale). For zones: current radius in metres. */
  scale: number;
  /**
   * Kind specific:
   *  Enemy: elite affix bit mask (bit i = DB.eliteAffixes index i)
   *  Player: player index (0/1)
   *  Pickup: rarity index or amount
   *  Interactable: state / progress 0..255
   *  Zone: remaining lifetime fraction 0..255
   *  Prop: variant seed of the placed prop (PropInst.variant)
   *  Projectile: 0
   */
  extra: number;
}

export const PickupKind = { Gold: 0, Shards: 1, HealthOrb: 2, SoulOrb: 3, Item: 4, Material: 5, Consumable: 6, Key: 7 } as const;

export interface Snapshot {
  tick: number;
  /** Simulation time in seconds. */
  time: number;
  roomId: number;
  /** Number of valid entries in `ents`. */
  count: number;
  /** Pooled array; only indices [0, count) are valid. */
  ents: SnapEntity[];
  /** Entity ids of the players (0 if absent). */
  playerEnt: [number, number];
  /** Last processed PlayerInput.seq per player (for client reconciliation). */
  ackSeq: [number, number];
  soulEnergy: number;
  /** Boss hp fraction 0..1 (or -1 when no boss is active) — smoother than waiting for RunState updates. */
  bossHp: number;
}

export function createSnapEntity(): SnapEntity {
  return {
    id: 0,
    kind: 0,
    def: 0,
    x: 0,
    y: 0,
    z: 0,
    facing: 0,
    hp: 0,
    maxHp: 0,
    shield: 0,
    anim: 0,
    animSeq: 0,
    animDur: 0,
    flags: 0,
    status: 0,
    owner: 0,
    scale: 1,
    extra: 0,
  };
}
export function createSnapshot(): Snapshot {
  return { tick: 0, time: 0, roomId: 0, count: 0, ents: [], playerEnt: [0, 0], ackSeq: [0, 0], soulEnergy: 0, bossHp: -1 };
}
export function copySnapEntity(dst: SnapEntity, src: SnapEntity): void {
  dst.id = src.id;
  dst.kind = src.kind;
  dst.def = src.def;
  dst.x = src.x;
  dst.y = src.y;
  dst.z = src.z;
  dst.facing = src.facing;
  dst.hp = src.hp;
  dst.maxHp = src.maxHp;
  dst.shield = src.shield;
  dst.anim = src.anim;
  dst.animSeq = src.animSeq;
  dst.animDur = src.animDur;
  dst.flags = src.flags;
  dst.status = src.status;
  dst.owner = src.owner;
  dst.scale = src.scale;
  dst.extra = src.extra;
}

// ─────────────────────────────────────────────────────────────────────────────
// Per-player HUD state
// ─────────────────────────────────────────────────────────────────────────────

export interface SlotHud {
  /** AbilityDef id ('' = empty slot). */
  ability: string;
  /** Remaining cooldown / total cooldown in seconds. */
  cd: number;
  cdMax: number;
  charges: number;
  maxCharges: number;
  /** False when not usable right now (no resource, silenced, locked …). */
  usable: boolean;
  /** True while the ability is being cast / channeled. */
  active: boolean;
  /** Optional, additive: seconds an enemy still keeps this ability from the player ("vergessen"); undefined = free. */
  locked?: number;
}

/** Visible equipment of a player: weapon family of the equipped weapon and the worn CosmeticDef ids. */
export interface PlayerLook {
  weapon?: WeaponFamilyId;
  tint?: string;
  aura?: string;
  trail?: string;
  glow?: string;
}

export interface BuffHud {
  /** StatusId or buff id. */
  id: string;
  name: string;
  icon: string;
  /** Remaining seconds (-1 = permanent). */
  t: number;
  stacks: number;
  debuff: boolean;
  /** Optional, additive: a helpful stacking effect has reached its last stack. */
  full?: boolean;
}

export interface PlayerHud {
  player: number;
  ent: number;
  hp: number;
  maxHp: number;
  shield: number;
  resource: number;
  resourceMax: number;
  /** Current effective movement speed in m/s (0 while stunned / rooted) and collision radius — used for client prediction. */
  moveSpeed: number;
  radius: number;
  /** Movement modifiers the predictor must mirror. */
  moveFlags: { inverted: boolean; flying: boolean; /** Optional, additive: grip override, see MoveParams.slip. */ slip?: number };
  slots: SlotHud[]; // length SLOT_COUNT
  /** Optional, additive: what the dash slot does right now, so the joining device can predict it. `dur` 0 = teleport. */
  dash?: { dist: number; dur: number };
  /** 0..1 */
  ultCharge: number;
  potions: number;
  potionsMax: number;
  potionCd: number;
  soulActCd: number;
  soulActUsable: boolean;
  /** Optional, additive: seconds the soul act is still taken away; BoonDef id of a boon struck out of the build. */
  soulActLock?: number;
  boonStruck?: string;
  /** Optional, additive: seconds until the struck boon is given back (a guest who reconnects never saw the event). */
  boonStruckT?: number;
  /** Remaining revive tokens (Seelenfunken); for a player alone the Letzte Funken left. */
  reviveTokens: number;
  /** >= 0 while downed: seconds until death. */
  downedT: number;
  /** 0..1 progress of an ongoing revive (as reviver or as the one being revived). */
  reviveProgress: number;
  /**
   * Optional, additive: true while the player is downed but may still use the basic attack and can stand up by
   * killing an enemy (co-op talent "Letzter Atemzug"). The downed overlay shows a hint.
   */
  lastStand?: boolean;
  /** Optional, additive: heals cannot lift the hp above this fraction of max hp (keystone "Am Abgrund": 0.6); undefined = no cap. */
  healCap?: number;
  buffs: BuffHud[];
  /** Context action for the interact button (null = none in range). */
  interact: { ent: number; prompt: string; hold: number; progress: number; blocked?: string } | null;
  /** Active run boons (BoonDef id -> stacks). */
  boons: Record<string, number>;
  /** Live combat stats for the character sheet / training hall. */
  stats: { dps: number; damageDone: number; damageTaken: number; healingDone: number; kills: number; downs: number; revives: number };
  /** HUD rev counter: increments on structural changes (slots/boons changed), so UI can skip rebuilds. */
  rev: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared slow-changing state
// ─────────────────────────────────────────────────────────────────────────────

export interface MapNode {
  id: number;
  layer: number;
  lane: number;
  type: RoomType;
  /** Node ids reachable from here. */
  next: number[];
  /** Risk/reward hint shown on the door, e.g. 'elite','rich','safe','unknown'. */
  hint?: string;
  /** Hidden until discovered (secret rooms). */
  hidden?: boolean;
}

export interface ExpeditionMap {
  nodes: MapNode[];
  /** Current node id. */
  current: number;
  visited: number[];
  /** Node ids selectable right now (after the room is cleared). */
  choices: number[];
}

export interface ShopOffer {
  kind: 'item' | 'consumable' | 'boon' | 'heal' | 'reroll' | 'key';
  name: string;
  desc: string;
  icon: string;
  price: number;
  /** For item offers: one item per player (rolled for their class). */
  items?: (ItemInstance | null)[];
  ref?: string;
  /** Bit mask of players who already bought it. */
  sold: number;
}

export type RunPhase =
  | 'idle' // hub / training: free roaming
  | 'intro' // entering a room
  | 'combat'
  | 'cleared' // room done, rewards out, doors closed until looted / ready
  | 'choice' // doors open: players vote by walking into a door
  | 'event' // event room text choice
  | 'dialog'
  | 'cutscene'
  | 'boss_intro'
  | 'results' // expedition finished successfully
  | 'failed'; // both players dead

export interface BossBar {
  ent: number;
  /** EnemyDef id. */
  def: string;
  name: string;
  title: string;
  phase: number;
  phaseCount: number;
  phaseName: string;
  /** 0..1 fill of the boss's shield / stagger mechanic, -1 if none. */
  special: number;
  specialLabel?: string;
  /**
   * Optional, additive: stagger bar ("Taumel") 0..1 in steps of 0.05, separate from `special`. Undefined until the boss
   * was hit once. `open` = the bar is broken and the boss is defenceless right now (1.5 s).
   */
  stagger?: number;
  open?: boolean;
}

export interface RunSummary {
  success: boolean;
  regionId: RegionId;
  expeditionId: string;
  difficulty: string;
  modifiers: string[];
  /** Seconds. */
  duration: number;
  rooms: number;
  kills: number;
  elites: number;
  bossKilled: string | null;
  synergies: number;
  /** Per player. */
  players: { name: string; classId: ClassId; damage: number; healing: number; downs: number; revives: number; topAbility: string }[];
  /** Everything granted during the run (already delivered through grant events) for the results screen. */
  loot: { player: number; item: ItemInstance }[];
  gold: number;
  xp: number;
  soulShards: number;
  materials: Record<string, number>;
  rewardMul: number;
  /** Quests completed / flags set during the run. */
  quests: string[];
  newLore: string[];
}

export interface RunState {
  /** Increments on every change; consumers compare it to skip work. */
  rev: number;
  scene: SceneId;
  phase: RunPhase;
  paused: boolean;
  pauseReason: '' | 'menu' | 'partner_disconnected' | 'cutscene' | 'background';
  /** Present during expeditions. */
  expedition: {
    setup: ExpeditionSetup;
    name: string;
    map: ExpeditionMap;
    roomIndex: number;
    roomType: RoomType;
    /** Elapsed seconds. */
    time: number;
    /** Run currency (Seelenscherben) shared by both players; spent at merchants. */
    shards: number;
    keys: number;
    /** Reward multiplier from difficulty + modifiers. */
    rewardMul: number;
    /** Active modifier ids including curses picked up during the run. */
    modifiers: string[];
    /**
     * Optional, additive: room types on the expedition map are visible up to `map layer of the current node +
     * revealLayers`; nodes beyond are shown as unknown ("?"). Absent = everything visible. Hidden nodes stay hidden.
     */
    revealLayers?: number;
    /** Optional, additive: run shards granted at the start (not converted into permanent shards at the end). */
    startShards?: number;
    /** Optional, additive: ambience event of the region while a story flag has changed it (RegionDef.ambienceAfter). */
    ambience?: string;
  } | null;
  objective: string;
  wave: number;
  waves: number;
  enemiesLeft: number;
  soulEnergy: number;
  soulEnergyMax: number;
  /**
   * Optional, additive: a present player has "Beutegespür" — the minimap marks chests, secret walls (interactables
   * flagged Hidden stay closed, only their position is shown) and health / soul orbs of the current room.
   */
  revealSecrets?: boolean;
  /**
   * Optional, additive: Seelenfunken the next expedition starts with (portal levels and talents of both players,
   * before modifiers) — for two, and for a player alone, whose Letzte Funken work by themselves.
   */
  startSparks?: { coop: number; solo: number };
  boss: BossBar | null;
  /** Votes of both players for the current choice (-1 = none yet). Used for doors, dialog choices, events. */
  votes: [number, number];
  /** Ready flags (portal, boss door, results). */
  ready: [boolean, boolean];
  /**
   * Outcome of the most recently resolved vote (optional, additive; read by the HUD): the winning choice index and
   * whether the votes differed, i.e. the host's soul die decided. Stays set until the next vote starts (votes are
   * reset to -1), then null. Absent = the HUD only shows the two votes.
   */
  voteResult?: { choice: number; tie: boolean } | null;
  /**
   * Which players have sent `{ c: 'abandon' }` for the running expedition (optional, additive; the pause panel shows
   * "Partner möchte aufgeben" / "Warte auf Partner"). Absent = unknown.
   */
  abandon?: [boolean, boolean];
  /**
   * Co-op, hub only: the expedition proposed at the portal and waiting for both players (optional, additive).
   * Set by the host when a player requests an expedition while a partner is connected; `ready[by]` is true from
   * the start, the partner confirms with `{ c: 'ready', ready: true }`. Any `{ c: 'ready', ready: false }` while a
   * proposal is pending withdraws / declines it (host clears `proposal` and both ready flags). The host starts the
   * expedition once every connected player is ready. Absent / null = no proposal.
   */
  proposal?: { setup: ExpeditionSetup; /** Player index of the proposer. */ by: number } | null;
  dialog: { id: string; line: number; choosing: boolean } | null;
  cutscene: string | null;
  /**
   * Running event room. `locked` (optional, additive): per option the German reason why the group cannot choose it
   * right now (e.g. the partner lacks the gold), null = open. Absent = every option is open.
   */
  event: { id: string; resultText: string | null; locked?: (string | null)[] } | null;
  shop: { offers: ShopOffer[] } | null;
  /**
   * Pending boon choice per player (null = none). `rerolls` (optional, additive) = rerolls this player may still
   * use on THIS choice via `{ c: 'boonReroll' }` (0 / absent = no reroll button).
   */
  boonChoice: ({ options: string[]; picked: number; rerolls?: number } | null)[];
  /** Challenge room / puzzle timer and text. */
  challenge: { text: string; timeLeft: number; progress: number; goal: number } | null;
  summary: RunSummary | null;
  /** Connected players' display info (index = player index). */
  players: ({ name: string; classId: ClassId; level: number; connected: boolean; title?: string; /** Equipped SoulActDef id (optional, additive; shown in the co-op overview). */ soulAct?: string; /** What the renderer shows on the figure (optional, additive). */ look?: PlayerLook } | null)[];
  /** Training hall: live DPS dummy stats etc. */
  training: { dps: number; total: number; time: number; ai: boolean; god: boolean } | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Events (things that happened this tick)
// ─────────────────────────────────────────────────────────────────────────────

export type TelegraphShape =
  | { k: 'circle'; r: number }
  | { k: 'ring'; r: number; inner: number }
  | { k: 'cone'; r: number; half: number }
  | { k: 'rect'; len: number; width: number }; // starts at (x,y), extends `len` along dir

/** Normalised progress events consumed by quests, achievements and statistics (meta layer). */
export type ProgressEvent =
  | { p: 'kill'; enemy: string; category: string; region: string; elite: boolean; boss: boolean }
  | { p: 'boss'; boss: string; difficulty: number; ngPlus: boolean; /** Length of the fight. */ seconds?: number }
  | { p: 'cutscene'; id: string }
  | {
      p: 'expedition';
      region: string;
      expedition: string;
      difficulty: number;
      modifiers: number;
      downs: number;
      minutes: number;
      success: boolean;
      ngPlus: boolean;
    }
  | { p: 'room'; roomType: RoomType; region: string }
  | { p: 'lore'; id: string }
  | { p: 'talk'; npc: string }
  | { p: 'synergy'; id: string }
  | { p: 'revive' }
  | { p: 'craft'; recipe: string }
  | { p: 'hub'; building: string; level: number }
  | { p: 'flag'; flag: string }
  | { p: 'loot'; rarity: string }
  | { p: 'event'; id: string }
  | { p: 'soulAct'; id: string; resonance: boolean }
  | { p: 'codex'; enemy: string }; // enemy seen for the bestiary

export type SimEvent =
  // combat feedback (cosmetic, high volume)
  | { t: 'damage'; target: number; source: number; amount: number; dtype: DamageType; crit: boolean; kill: boolean; x: number; y: number; dot?: boolean; shielded?: boolean; /** Direct hits: direction of the blow (radians). */ dir?: number; /** Direct player hits: 0 light, 1 medium, 2 heavy. */ weight?: 0 | 1 | 2 }
  | { t: 'heal'; target: number; amount: number; x: number; y: number }
  | { t: 'miss'; target: number; x: number; y: number; reason: 'dodge' | 'immune' | 'block' }
  | { t: 'status'; target: number; status: StatusId; stacks: number; on: boolean }
  | { t: 'cast'; ent: number; ability: string; x: number; y: number; dir: number; windup: number; tx?: number; ty?: number }
  | { t: 'telegraph'; id: number; shape: TelegraphShape; x: number; y: number; dir: number; dur: number; hostile: boolean; follow?: number; style?: 'danger' | 'boss' | 'heal' | 'soul' | 'hazard' }
  | { t: 'telegraphEnd'; id: number }
  | { t: 'vfx'; fx: string; x: number; y: number; dir?: number; scale?: number; ent?: number; dur?: number; x2?: number; y2?: number; color?: number }
  | { t: 'sfx'; id: string; x?: number; y?: number; vol?: number }
  /**
   * Camera shake. Optional, additive: `player` = only that player's device plays it in full (the partner's ignores it),
   * `dir` = kick along this direction first (radians), `x`/`y` = origin for distance falloff, `hurt` = the player was hit.
   */
  | { t: 'shake'; amount: number; dur: number; player?: number; dir?: number; x?: number; y?: number; hurt?: boolean }
  /**
   * Freeze the animation of the attacker `ent` (0 = nobody, ranged hit) and the `targets` for `ms`. Presentation only:
   * entity positions keep following the snapshots. `player` = whose hit it was; the partner's device ignores it.
   * Without `ent` / `targets` (older emitters) the whole scene's animations pause.
   */
  | { t: 'hitstop'; ms: number; ent?: number; targets?: number[]; player?: number }
  /** One per player and tick: the swing / shot / blast connected. Contact point and direction of the heaviest hit. */
  | {
      t: 'impact';
      ent: number;
      player: number;
      ability: string;
      weight: 0 | 1 | 2;
      dir: number;
      x: number;
      y: number;
      dtype: DamageType;
      crit: boolean;
      hits: number;
      kills: number;
      melee: boolean;
    }
  /** Stagger bar of elites, wardens, bosses and guarding enemies: filling (0..1), broken open for `dur` seconds, over. */
  | { t: 'stagger'; ent: number; state: 'fill' | 'break' | 'end'; value: number; dur?: number }
  /** Presentation-only slow motion on both devices: play effects and animations at `scale` for `dur` real seconds. */
  | { t: 'slowmo'; dur: number; scale: number; reason: 'lastEnemy' | 'elite' | 'boss'; ent: number; x: number; y: number }
  | { t: 'float'; text: string; x: number; y: number; style: 'info' | 'good' | 'bad' | 'synergy' | 'gold' | 'xp' }
  | { t: 'spawn'; ent: number; how: 'fade' | 'burrow' | 'portal' | 'drop' | 'summon' | 'instant' }
  | { t: 'death'; ent: number; kind: number; def: number; x: number; y: number; elite: boolean; boss: boolean; /** Throw direction (radians) and distance in metres; absent = collapse on the spot. */ dir?: number; force?: number }
  // co-op
  | { t: 'synergy'; id: string; x: number; y: number; players: number }
  | { t: 'soulAct'; id: string; player: number; resonance: boolean; x: number; y: number }
  | { t: 'downed'; player: number }
  | { t: 'revived'; player: number; by: number }
  | { t: 'ping'; player: number; x: number; y: number }
  | { t: 'emote'; player: number; id: number }
  // world
  | { t: 'tile'; index: number; tile: number } // dynamic tile change (collapsing floor, shifting walls)
  /** A blocking prop moved (shelves on rails, turning floors): RoomLayout.props[index] is now at (x, y). */
  | { t: 'propMove'; index: number; x: number; y: number; rot: number }
  /** An enemy takes something from a player for `dur` seconds: an ability (`slot`), a run boon or the soul act. */
  | { t: 'denied'; player: number; kind: 'skill' | 'boon' | 'soulAct'; id: string; slot?: number; dur: number }
  /** `dir`: new direction of a hazard that turned (currents); overrides HazardInst.dir from now on. */
  | { t: 'hazard'; id: number; state: 'warn' | 'on' | 'off'; dur?: number; dir?: number }
  | { t: 'room'; roomId: number; roomType: RoomType } // new layout is available via GameSim.layout
  | { t: 'roomClear'; roomId: number }
  | { t: 'wave'; wave: number; waves: number }
  | { t: 'announce'; text: string; sub?: string; style: 'boss' | 'phase' | 'region' | 'objective' | 'warning' | 'success' }
  | { t: 'bossPhase'; boss: number; phase: number; name: string; music?: string }
  | { t: 'music'; id: string } // request a music state change (audio event id)
  | { t: 'dialog'; id: string } // RunState.dialog carries the progress
  | { t: 'cutscene'; id: string }
  /**
   * Environment change (eclipse, flooding, arena state) for the renderer. `cut`: set by a running cutscene, its light
   * ends with 'cutscene_end'. `hold` (optional, additive): the change stays, and it replaces the last one with the same
   * key (the thing it is about: 'arena', 'slab_2' …); it is kept in RoomLayout.holds for players who join later.
   * `dur` (optional, additive): seconds it lasts, where the simulation knows. `dir` (optional, additive): direction of
   * a force that grips the whole room.
   */
  | { t: 'env'; change: string; cut?: boolean; hold?: string; dur?: number; dir?: number }
  | { t: 'interact'; ent: number; player: number; kind: string }
  | { t: 'pickup'; player: number; kind: number; amount: number; x: number; y: number }
  // meta progression (reliable; applied to save profiles)
  | {
      t: 'grant';
      /** Monotonic grant id per session for de-duplication. */
      gid: number;
      /** Player index, or -1 for both. */
      player: number;
      items?: ItemInstance[];
      gold?: number;
      xp?: number;
      soulShards?: number;
      materials?: Record<string, number>;
      consumables?: Record<string, number>;
      reward?: RewardDef;
      source: 'drop' | 'chest' | 'boss' | 'quest' | 'event' | 'shop' | 'run_end' | 'pickup';
      /** Decision (dialog id) this pays for: noted in Profile.decisionClaims, so nobody is paid for it a second time. */
      decision?: string;
    }
  | { t: 'progress'; ev: ProgressEvent }
  | { t: 'runEnd'; summary: RunSummary }
  | { t: 'toHub' }; // the session returns to the hub (after results / failure)

// ─────────────────────────────────────────────────────────────────────────────
// Facade
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Item generation is implemented in the meta layer (src/meta/loot.ts) and injected, so the simulation does not
 * depend on it. All randomness must come from the passed Rng.
 */
export interface LootRollOptions {
  classId: ClassId;
  /** Item level (≈ enemy level). */
  ilvl: number;
  /** Relative rarity weights; magicFind and lootQuality shift them towards higher rarities. */
  rarityWeights: Partial<Record<Rarity, number>>;
  magicFind: number;
  lootQuality: number;
  /** Restrict the item category. */
  kind?: ItemKind;
  /** Lowest rarity allowed (boss / chest guarantees). */
  minRarity?: Rarity;
  /** Force a specific unique item. */
  unique?: string;
  region?: RegionId;
  boss?: string;
  difficulty: number;
  ngPlus: boolean;
}

export interface LootService {
  /** Roll one piece of equipment usable by `classId`. */
  rollItem(rng: Rng, opts: LootRollOptions): ItemInstance;
  /** Roll an artifact item (kind 'artifact'). */
  rollArtifact(rng: Rng, opts: { rarityWeights: Partial<Record<Rarity, number>>; magicFind: number; region?: RegionId; ilvl: number; id?: string }): ItemInstance;
  /** Shop price in run shards for an item. */
  price(item: ItemInstance): number;
}

export interface GameSimOptions {
  seed: number;
  /** One or two loadouts; index = player index. Player 0 is always the host. */
  players: PlayerLoadout[];
  campaign: CampaignView;
  loot: LootService;
  /** Play the campaign's one-time hub scenes (prologue, start of Ewige Finsternis). Off in tests and tools. */
  hubStory?: boolean;
}

export interface GameSim {
  readonly tick: number;
  /** Seconds since the current scene started. */
  readonly time: number;
  /** Shared state; mutated in place, `run.rev` increments on change. */
  readonly run: RunState;
  /** Current room (replaced on every room change; a 'room' event announces it). */
  readonly layout: RoomLayout;

  /** Advance by exactly SIM_DT. No-op for world state while paused (commands are still processed). */
  step(): void;
  setInput(player: number, input: PlayerInput): void;
  command(player: number, cmd: PlayerCommand): void;

  /** Fill `out` (reusing its pooled entity objects). */
  writeSnapshot(out: Snapshot): void;
  /** Append all events since the last call to `out` and clear the internal queue. */
  drainEvents(out: SimEvent[]): void;
  /** Per-player HUD state (object reused between calls). */
  hud(player: number): PlayerHud;

  /** Scene control (host only). */
  enterHub(): void;
  startExpedition(setup: ExpeditionSetup): void;
  enterTraining(): void;
  enterBenchmark(load: number): void;

  /** Player management. A second player may join / leave while in the hub or mid-run (reconnect). */
  setPlayer(player: number, loadout: PlayerLoadout | null): void;
  setConnected(player: number, connected: boolean): void;
  /** Update a loadout outside of combat (hub, training, cleared rooms). Returns false if refused. */
  setLoadout(player: number, loadout: PlayerLoadout): boolean;
  /** Push changed campaign data (new hub levels, flags, co-op talents) into the running sim. */
  setCampaign(campaign: CampaignView): void;
  setPaused(paused: boolean, reason: RunState['pauseReason']): void;
}

/** Player-facing ability numbers for tooltips, derived from a compiled build (implemented in src/sim/build). */
export interface AbilityTooltip {
  id: string;
  name: string;
  desc: string;
  cooldown: number;
  cost: number;
  /** Resolved params after talents / items. */
  params: Record<string, number>;
  flags: string[];
  /** Expected damage of one use against a level-appropriate dummy (0 for utility). */
  damage: number;
}

/** Aggregated character sheet numbers (implemented in src/sim/build). */
export interface StatSheet {
  stats: Record<string, number>;
  /** Attack damage after power, shown as "Angriffskraft". */
  attack: number;
  /** Effective hp vs physical / elemental. */
  ehp: number;
  flags: string[];
  triggers: number;
}

/** Re-exported for convenience. */
export type { AnimId };
