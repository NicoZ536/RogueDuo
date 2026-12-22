/**
 * NETWORK CONTRACT — lobby, signaling, WebRTC link and the game protocol.
 *
 * Topology: exactly two peers, host-authoritative. The host runs the simulation; the client sends inputs and
 * commands and renders interpolated snapshots.
 *
 *   signaling (rendezvous by short lobby code)        WebRTC (after signaling)
 *   ───────────────────────────────────────────       ─────────────────────────────────────────────
 *   SignalingTransport  ── offer/answer/ICE ──►       PeerLink: channel "r" reliable+ordered (JSON NetMessage)
 *     • mqtt   (public brokers over WSS)                        channel "u" unreliable+unordered (binary snapshots, inputs)
 *     • manual (two-way QR / copy-paste, no service)
 *     • local  (BroadcastChannel; dev + automated tests)
 *
 * Nothing here may pretend to be connected: every state shown in the UI comes from real transport callbacks.
 */
import type { ClassId } from '../shared/ids';
import type { Unsubscribe } from '../shared/emitter';
import type {
  CampaignView,
  ExpeditionSetup,
  PlayerCommand,
  PlayerHud,
  PlayerInput,
  PlayerLoadout,
  RoomLayout,
  RunState,
  SimEvent,
} from '../sim/api';
import type { CampaignState } from '../save/schema';

// ─────────────────────────────────────────────────────────────────────────────
// Configuration
// ─────────────────────────────────────────────────────────────────────────────

export interface NetConfig {
  /** WSS endpoints of MQTT brokers used for signaling, tried in order / in parallel. */
  mqttBrokers: string[];
  /** Topic prefix (namespacing on public brokers). */
  topicPrefix: string;
  iceServers: RTCIceServer[];
  /** Lobby lifetime in seconds; expired codes are rejected. */
  lobbyTtl: number;
  /** Heartbeat interval / timeout in ms. */
  heartbeatMs: number;
  timeoutMs: number;
  /** How long a dropped partner may reconnect before the session is closed (ms). */
  reconnectWindowMs: number;
}

export type SignalingKind = 'mqtt' | 'manual' | 'local';

/** Payload exchanged through signaling (always encrypted with a key derived from the lobby secret, except 'local'). */
export type SignalMsg =
  | { s: 'join'; peer: string; name: string; build: string; resume?: string }
  | { s: 'offer'; peer: string; sdp: string }
  | { s: 'answer'; peer: string; sdp: string }
  | { s: 'ice'; peer: string; cand: RTCIceCandidateInit | null }
  | { s: 'reject'; peer: string; reason: LobbyError }
  | { s: 'bye'; peer: string };

export interface SignalingTransport {
  readonly kind: SignalingKind;
  /** Connect and join the rendezvous room. Rejects with a LobbyFailure on failure. */
  open(room: string, role: 'host' | 'client'): Promise<void>;
  send(msg: SignalMsg): void;
  onMessage(fn: (msg: SignalMsg) => void): Unsubscribe;
  onStatus(fn: (status: 'connecting' | 'open' | 'closed' | 'error', detail?: string) => void): Unsubscribe;
  close(): void;
}

// ─────────────────────────────────────────────────────────────────────────────
// Lobby
// ─────────────────────────────────────────────────────────────────────────────

export type LobbyError =
  | 'invalid_code'
  | 'expired'
  | 'lobby_full'
  | 'version_mismatch'
  | 'signaling_unreachable'
  | 'ice_failed'
  | 'timeout'
  | 'rejected'
  | 'camera_denied'
  | 'camera_unavailable'
  | 'closed_by_host'
  | 'unknown';

export const LOBBY_ERROR_TEXT: Record<LobbyError, string> = {
  invalid_code: 'Der Code ist ungültig. Bitte prüfe die Eingabe.',
  expired: 'Diese Lobby ist abgelaufen. Bitte lasst eine neue erstellen.',
  lobby_full: 'Die Lobby ist bereits voll.',
  version_mismatch: 'Die Spielversionen passen nicht zusammen. Bitte ladet beide die App neu.',
  signaling_unreachable: 'Der Verbindungsdienst ist nicht erreichbar. Prüft die Internetverbindung oder nutzt den Offline-QR-Modus.',
  ice_failed: 'Die direkte Verbindung konnte nicht aufgebaut werden. Befindet ihr euch im selben WLAN? Manche Router blockieren Geräte untereinander (Client-Isolation).',
  timeout: 'Zeitüberschreitung beim Verbindungsaufbau.',
  rejected: 'Der Host hat den Beitritt abgelehnt.',
  camera_denied: 'Kein Kamerazugriff. Du kannst den Code auch manuell eingeben.',
  camera_unavailable: 'Keine Kamera verfügbar. Du kannst den Code auch manuell eingeben.',
  closed_by_host: 'Der Host hat die Lobby geschlossen.',
  unknown: 'Unbekannter Verbindungsfehler.',
};

/** Contents of the join QR code / link: https://…/?j=<code>.<secret> — both short-lived. */
export interface LobbyTicket {
  /** 6 characters from the unambiguous alphabet (no 0/O/1/I), shown as ABC-DEF. */
  code: string;
  /** Random secret (only in the QR / link); manual code entry derives the key from the code alone and needs host confirmation. */
  secret?: string;
  /** Unix ms. */
  expires?: number;
}

export type LinkState = 'idle' | 'signaling' | 'connecting' | 'connected' | 'reconnecting' | 'closed' | 'failed';

export interface LinkStats {
  /** Round trip time in ms (smoothed). */
  rtt: number;
  /** Jitter of snapshot arrival in ms. */
  jitter: number;
  /** Estimated loss on the unreliable channel 0..1. */
  loss: number;
  /** 'host' = same LAN direct, 'srflx' = via NAT (STUN), 'relay' = TURN. */
  route: 'host' | 'srflx' | 'prflx' | 'relay' | 'unknown';
  bytesIn: number;
  bytesOut: number;
  /** 0..4 bars for the UI. */
  quality: number;
}

export interface LobbyPlayer {
  name: string;
  classId: ClassId | null;
  level: number;
  ready: boolean;
  connected: boolean;
  isHost: boolean;
}

export interface LobbyState {
  role: 'host' | 'client';
  link: LinkState;
  signaling: SignalingKind;
  ticket: LobbyTicket | null;
  /** Full join URL encoded in the QR code. */
  joinUrl: string | null;
  players: [LobbyPlayer | null, LobbyPlayer | null];
  /** Join request waiting for host confirmation (manual code entry). */
  pendingJoin: { name: string } | null;
  error: LobbyError | null;
  errorDetail?: string;
  stats: LinkStats | null;
  /** Human readable progress line for the connection test, e.g. "ICE: host-Kandidaten gefunden". */
  log: string[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Game protocol (reliable channel, JSON)
// ─────────────────────────────────────────────────────────────────────────────

/** Reliable, ordered messages. `n` is a per-sender sequence for de-duplication across reconnects. */
export type NetMessage =
  // handshake / lobby
  | { m: 'hello'; proto: number; build: string; content: string; name: string; resume?: string }
  | { m: 'welcome'; player: number; session: string; resumeToken: string }
  | { m: 'reject'; reason: LobbyError }
  | { m: 'lobby'; players: [LobbyPlayer | null, LobbyPlayer | null] }
  | { m: 'lobbySet'; classId: ClassId | null; level: number; ready: boolean; name: string }
  | { m: 'chat'; text: string }
  // campaign sync at session start + shared progress
  | { m: 'campaign'; campaign: CampaignState }
  | { m: 'campaignMerged'; campaign: CampaignState }
  // game flow (host -> client)
  | {
      m: 'scene';
      scene: string;
      setup?: ExpeditionSetup;
      /** Number of the expedition that `setup` belongs to: the guest pays its supplies once per run, also when it joins or comes back later. */
      run?: number;
      /** The host does not have this partner in the game (any more): introduce yourself again (campaign, loadout). */
      needHello?: boolean;
    }
  | {
      m: 'layout';
      layout: WireRoomLayout;
      /** Room number while the host waits for both screens (answer: 'roomShown'). */
      room?: number;
      /** Entity ids of props that are already destroyed (partner joins or comes back in the middle of a room). */
      dead?: number[];
    }
  | { m: 'roomGo'; room: number } // both screens show the room: the simulation runs
  | { m: 'run'; run: RunState }
  | { m: 'hud'; hud: PlayerHud; partner?: PartnerHud | null }
  | { m: 'events'; tick: number; events: SimEvent[] }
  | { m: 'grantAck'; gid: number } // client -> host
  // client -> host
  | { m: 'loadout'; loadout: PlayerLoadout }
  | { m: 'cmd'; cmd: PlayerCommand }
  | { m: 'metaEvent'; ev: import('../sim/api').ProgressEvent } // hub-side progress (craft, talk) mirrored to the partner
  | { m: 'hubUpgrade'; building: string; level: number }
  | { m: 'startExpedition'; setup: ExpeditionSetup } // request from either side while in the hub
  | { m: 'proposal'; setup: ExpeditionSetup | null; by: number; ready?: [boolean, boolean] } // host -> client: pending expedition proposal (null = withdrawn)
  | { m: 'proposalCancel' } // client -> host
  | { m: 'roomShown'; room: number } // client -> host: the renderer finished the room
  | { m: 'sceneRequest'; scene: 'hub' | 'training' } // client -> host
  // both
  | { m: 'pause'; on: boolean; reason: string }
  | { m: 'bye'; reason: string }
  | { m: 'ping'; t: number }
  | { m: 'pong'; t: number };

/** The slice of the partner's HUD that each device shows in its partner frame. */
export type PartnerHud = Pick<PlayerHud, 'hp' | 'maxHp' | 'shield' | 'downedT' | 'reviveProgress' | 'ultCharge' | 'soulActLock' | 'boonStruck' | 'boonStruckT'> & {
  /** Optional, additive: the partner's most important debuffs, worst first (at most four). */
  debuffs?: PlayerHud['buffs'];
  /** Optional, additive: seconds until the partner has every ability back; undefined = none is taken away. */
  locked?: number;
};

/** RoomLayout with the tile array run-length encoded as base64 for JSON transport. */
export type WireRoomLayout = Omit<RoomLayout, 'tiles'> & { tilesRle: string };

/** Channel tags for binary messages on the unreliable channel (first byte). */
export const BinTag = { Snapshot: 1, Input: 2, Ping: 3, Pong: 4 } as const;

// ─────────────────────────────────────────────────────────────────────────────
// Session facade used by the app layer
// ─────────────────────────────────────────────────────────────────────────────

export interface NetSessionEvents {
  /** Lobby / link state changed (UI re-renders from `state`). */
  state: LobbyState;
  /** Reliable message from the partner. */
  message: NetMessage;
  /** Binary message from the unreliable channel (snapshot on the client, input on the host). */
  binary: ArrayBuffer;
  /** Partner link established (initial or after reconnect). */
  connected: { resumed: boolean };
  /** Partner link lost; `final` = reconnect window elapsed or partner left on purpose. */
  disconnected: { final: boolean; reason: string };
}

export interface NetSession {
  readonly role: 'host' | 'client';
  readonly state: LobbyState;
  on<K extends keyof NetSessionEvents>(event: K, fn: (payload: NetSessionEvents[K]) => void): Unsubscribe;
  /** Send a reliable message (queued while reconnecting, flushed afterwards). */
  send(msg: NetMessage): void;
  /** Send on the unreliable channel; silently dropped when not connected. */
  sendBinary(data: ArrayBuffer | ArrayBufferView): void;
  /** True when the unreliable channel's buffered amount is low enough to send another snapshot. */
  canSendBinary(): boolean;
  /** Host: accept / decline a pending manual-code join. */
  confirmJoin(accept: boolean): void;
  /** Run an active connection test (round trips on both channels); resolves with fresh stats. */
  testConnection(): Promise<LinkStats>;
  /** Leave on purpose (sends 'bye'). */
  close(reason?: string): void;
}

/** Offline handshake without any signaling service: SDP blobs are exchanged via QR codes shown on both phones. */
export interface ManualHandshake {
  /** Host step 1: create the offer blob (compact, QR-sized). */
  createOffer(): Promise<string>;
  /** Client step 2: consume the offer blob, produce the answer blob. */
  acceptOffer(blob: string): Promise<string>;
  /** Host step 3: consume the answer blob; the link then connects. */
  acceptAnswer(blob: string): Promise<void>;
}

export interface NetFactory {
  /** Create a lobby as host. `signaling` 'auto' prefers mqtt and reports failures instead of faking success. */
  host(opts: { name: string; signaling: SignalingKind | 'auto' }): Promise<NetSession>;
  /** Join with a ticket (from QR / link / manual code). */
  join(opts: { name: string; ticket: LobbyTicket; signaling: SignalingKind | 'auto' }): Promise<NetSession>;
  /** Offline QR handshake (returns the session plus the handshake driver). */
  manual(opts: { name: string; role: 'host' | 'client' }): { session: NetSession; handshake: ManualHandshake };
  /** Parse a scanned QR text / pasted link / typed code into a ticket (null = not a valid lobby code). */
  parseTicket(text: string): LobbyTicket | null;
}

export type { CampaignView };
