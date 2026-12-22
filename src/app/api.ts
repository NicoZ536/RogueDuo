/**
 * APP CONTRACT — what UI screens and input see of a running game and of the persistent profile.
 *
 * `GameClient` hides whether this device is solo, host or client: the UI and input code are identical in all
 * three cases. `ProfileStore` is the single owner of the persistent Profile; UI never touches IndexedDB directly.
 */
import type { Unsubscribe } from '../shared/emitter';
import type { ClassId, HubBuildingId } from '../shared/ids';
import type {
  ExpeditionSetup,
  PlayerCommand,
  PlayerHud,
  PlayerInput,
  PlayerLoadout,
  ProgressEvent,
  RoomLayout,
  RunState,
  SimEvent,
} from '../sim/api';
import type { LinkStats, LobbyState, NetFactory, NetSession } from '../net/api';
import type { Profile, Settings } from '../save/schema';
import type { AudioBus } from '../audio/api';
import type { FrameView, GameRenderer } from '../render/api';

export type GameRole = 'solo' | 'host' | 'client';

export interface GameClientEvents {
  /** Every simulation event, in order (host: straight from the sim; client: from the network). */
  event: SimEvent;
  /** RunState changed (rev differs). */
  run: RunState;
  /** A new room layout is active. */
  layout: RoomLayout;
  /** Partner link state changed. */
  link: { connected: boolean; reconnecting: boolean; stats: LinkStats | null };
  /** The session ended (left, host gone, fatal error). */
  closed: { reason: string };
  /** An expedition was proposed at the portal / the proposal was withdrawn (null). */
  proposal: ExpeditionProposal | null;
  /** Quest / achievement / level-up notices produced while applying progress to the local profile. */
  notice: { kind: 'quest' | 'achievement' | 'levelup' | 'info'; text: string; id?: string };
}

/** Expedition proposed at the hub portal, waiting for every connected player to ready up ({ c: 'ready' }). */
export interface ExpeditionProposal {
  setup: ExpeditionSetup;
  /** Player index who proposed it. */
  by: number;
  /** Ready state per player index (the expedition starts when every connected player is ready). */
  ready: [boolean, boolean];
}

export interface GameClient {
  readonly role: GameRole;
  /** 0 for solo/host, 1 for the client. */
  readonly localPlayer: number;
  readonly run: RunState;
  readonly hud: PlayerHud;
  /** HUD of the partner as far as known (hp, downed state …) or null. */
  readonly partnerHud: Pick<PlayerHud, 'hp' | 'maxHp' | 'shield' | 'downedT' | 'reviveProgress' | 'ultCharge'> | null;
  readonly layout: RoomLayout | null;
  readonly session: NetSession | null;

  on<K extends keyof GameClientEvents>(event: K, fn: (payload: GameClientEvents[K]) => void): Unsubscribe;

  /** Called once per rendered frame by the game loop; advances sim / net and returns the frame to draw. */
  update(dtSeconds: number): FrameView;
  /** Latest input from the input system (the client applies prediction internally). */
  setInput(input: PlayerInput): void;
  command(cmd: PlayerCommand): void;

  /** Hub actions that need the host. Proposes the expedition; it starts once all connected players are ready. */
  requestExpedition(setup: ExpeditionSetup): void;
  /** The pending proposal (null = none). Solo: starts immediately, so this stays null. */
  readonly proposal: ExpeditionProposal | null;
  /** Withdraw / decline the pending proposal. */
  cancelProposal(): void;
  /** Enter the training hall / return to the hub (host decides; a client request is forwarded). */
  requestScene(scene: 'hub' | 'training'): void;
  /** Tell the session about a changed local loadout (talents, gear, skills). */
  updateLoadout(loadout: PlayerLoadout): void;
  /** Report hub-side progress (crafting, talking, hub upgrades) so both campaigns stay in sync. */
  reportProgress(ev: ProgressEvent): void;
  reportHubUpgrade(building: HubBuildingId, level: number): void;
  /** Pause menu of this device. Every device has its own flag: the game runs when neither has the menu open. */
  setPaused(on: boolean): void;
  /**
   * Host: stop waiting for a partner who lost the link or left the app and play on alone. The partner is taken out of
   * the game and joins again when they come back in time.
   */
  continueSolo?(): void;
  /** The renderer finished the current layout; the simulation waits for this when the game was created with `roomGate`. */
  roomShown?(): void;
  leave(reason?: string): void;
}

export interface ProfileStoreEvents {
  /** Any change to the profile (coarse; UI screens re-read what they show). */
  change: { profile: Profile; what: 'inventory' | 'character' | 'resources' | 'campaign' | 'settings' | 'all' };
  /** Save failed / storage problems — shown as a toast with guidance. */
  error: { message: string; fatal: boolean };
  saved: { at: number };
}

export interface ProfileStore {
  readonly profile: Profile;
  on<K extends keyof ProfileStoreEvents>(event: K, fn: (payload: ProfileStoreEvents[K]) => void): Unsubscribe;
  /** Mutate the profile through a function; schedules a debounced save and emits 'change'. */
  update(what: ProfileStoreEvents['change']['what'], fn: (p: Profile) => void): void;
  /** Force an immediate save (before backgrounding, after important rewards). */
  flush(): Promise<void>;
  updateSettings(fn: (s: Settings) => void): void;
  /** Backup: serialise to a JSON string / restore from one (validates checksum + version, migrates). */
  exportBackup(): string;
  importBackup(json: string): Promise<{ ok: boolean; error?: string }>;
  /** Delete everything and start fresh. */
  reset(): Promise<void>;
  /** Build the loadout the sim needs for a class from the current profile. */
  buildLoadout(classId: ClassId): PlayerLoadout;
}

/** Service locator handed to every UI screen. */
export interface AppContext {
  readonly profile: ProfileStore;
  readonly audio: AudioBus;
  readonly net: NetFactory;
  readonly renderer: GameRenderer;
  /** The running session, if any. */
  game: GameClient | null;
  /** Navigate between top-level screens. */
  navigate(screen: ScreenId, params?: Record<string, unknown>): void;
  /** Start a session. */
  startSolo(classId: ClassId): Promise<void>;
  startHost(session: NetSession, classId: ClassId): Promise<void>;
  startClient(session: NetSession, classId: ClassId): Promise<void>;
  /** Toast / modal helpers. */
  toast(text: string, style?: 'info' | 'good' | 'bad' | 'loot'): void;
  confirm(opts: { title: string; text: string; ok?: string; cancel?: string; danger?: boolean }): Promise<boolean>;
  /** Run the device benchmark and store the result in settings. */
  runBenchmark(): Promise<{ score: number; preset: string }>;
  readonly lobby: LobbyState | null;
  readonly version: string;
}

export type ScreenId =
  | 'boot'
  | 'title'
  | 'main'
  | 'lobby_host'
  | 'lobby_join'
  | 'lobby_room'
  | 'class_select'
  | 'game' // HUD + world (hub, expedition, training)
  | 'settings'
  | 'credits'
  | 'benchmark';

/** Overlay panels opened on top of the game screen. */
export type PanelId =
  | 'pause'
  | 'inventory'
  | 'skilltree'
  | 'character'
  | 'map'
  | 'quests'
  | 'coop'
  | 'smith'
  | 'alchemist'
  | 'artifact'
  | 'library'
  | 'training'
  | 'portal'
  | 'trophy'
  | 'results'
  | 'settings'
  | 'shop'
  | 'class_overview';
