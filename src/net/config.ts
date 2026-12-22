/**
 * Network configuration: built-in defaults, optional deployment overrides from ./config/network.json and the
 * user's own TURN server from Einstellungen → Netzwerk. See docs/NETWORKING.md.
 */
import type { NetConfig } from './api';
import type { GameplaySettings } from '../save/schema';

export const DEFAULT_NET_CONFIG: Readonly<NetConfig> = Object.freeze({
  mqttBrokers: ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'],
  topicPrefix: 'rde1',
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }],
  lobbyTtl: 900,
  heartbeatMs: 1000,
  timeoutMs: 6000,
  reconnectWindowMs: 60000,
});

/** Internal timing knobs that are not part of the public NetConfig (tests shorten them). */
export interface NetTuning {
  /** Max time to reach at least one signaling broker. */
  signalOpenMs: number;
  /** Client: how long to wait for the retained lobby presence after subscribing. */
  presenceWaitMs: number;
  /** Client: resend 'join' until an offer arrives. */
  joinRetryMs: number;
  /** Client: give up waiting for an offer (ticket with secret). */
  offerTimeoutMs: number;
  /** Client: give up waiting for the host's confirmation (code-only join). */
  confirmTimeoutMs: number;
  /** Both: offer/answer exchanged but channels did not open. */
  iceTimeoutMs: number;
  /** Both: channels open but no hello/welcome. */
  helloTimeoutMs: number;
  /** Manual handshake: maximum wait for ICE gathering before the blob is produced. */
  manualGatherMs: number;
  /**
   * Manual handshake, joining side: how long the answer code may stay un-scanned before the attempt is given up.
   * This is a human-paced step (the host has to scan a QR code), so it is far longer than `iceTimeoutMs`.
   */
  manualAnswerWaitMs: number;
  /**
   * After the page was frozen (background / locked phone) or when the partner reports a loss: time the link gets
   * to prove it is still alive (any inbound packet) before it is declared lost.
   */
  probeMs: number;
  /** Tolerated wall clock difference when the client judges the lobby expiry itself. */
  clockSkewMs: number;
  /** Interval between getStats() polls. */
  statsMs: number;
  /** Reconnect, host: how long an ICE restart may take before a brand-new connection is built. */
  iceRestartGraceMs: number;
  /** Reconnect, host: time a brand-new connection gets before the next one replaces it. */
  freshLinkMs: number;
  /** Reconnect, host: minimum distance between two offers triggered from outside (client requests, page events). */
  offerSpacingMs: number;
  /** Reconnect, client: interval of the resume requests. */
  resumeRepeatMs: number;
  /** PBKDF2 iterations for the code-only key. */
  pbkdf2Iterations: number;
}

export const DEFAULT_TUNING: Readonly<NetTuning> = Object.freeze({
  signalOpenMs: 9000,
  presenceWaitMs: 1500,
  joinRetryMs: 3000,
  offerTimeoutMs: 20000,
  confirmTimeoutMs: 90000,
  iceTimeoutMs: 20000,
  helloTimeoutMs: 8000,
  manualGatherMs: 2500,
  manualAnswerWaitMs: 180000,
  probeMs: 2000,
  clockSkewMs: 120000,
  statsMs: 2000,
  iceRestartGraceMs: 5000,
  freshLinkMs: 12000,
  offerSpacingMs: 4000,
  resumeRepeatMs: 4000,
  pbkdf2Iterations: 100000,
});

/** Serverless mode: how long a guest that lost the host may begin a new code exchange (it then gets the time to finish it). */
export function offlineGuestWindowMs(cfg: Pick<NetConfig, 'reconnectWindowMs'>): number {
  return cfg.reconnectWindowMs + DEFAULT_TUNING.manualAnswerWaitMs;
}

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string');
}

function validIceServer(v: unknown): v is RTCIceServer {
  if (!v || typeof v !== 'object') return false;
  const urls = (v as { urls?: unknown }).urls;
  return typeof urls === 'string' || isStringArray(urls);
}

function posNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0;
}

/** Merge a partial (untrusted, e.g. parsed JSON) override into a config. Invalid fields are ignored. */
export function mergeNetConfig(base: NetConfig, override: unknown): NetConfig {
  const out: NetConfig = {
    ...base,
    mqttBrokers: base.mqttBrokers.slice(),
    iceServers: base.iceServers.map((s) => ({ ...s })),
  };
  if (!override || typeof override !== 'object') return out;
  const o = override as Record<string, unknown>;
  if (isStringArray(o.mqttBrokers)) {
    const list = o.mqttBrokers.filter((u) => /^wss?:\/\//i.test(u));
    if (list.length > 0) out.mqttBrokers = list;
  }
  if (typeof o.topicPrefix === 'string' && /^[A-Za-z0-9_-]{1,32}$/.test(o.topicPrefix)) out.topicPrefix = o.topicPrefix;
  if (Array.isArray(o.iceServers)) out.iceServers = o.iceServers.filter(validIceServer).map((s) => ({ ...s }));
  if (posNumber(o.lobbyTtl)) out.lobbyTtl = o.lobbyTtl;
  if (posNumber(o.heartbeatMs)) out.heartbeatMs = Math.max(100, o.heartbeatMs);
  if (posNumber(o.timeoutMs)) out.timeoutMs = Math.max(500, o.timeoutMs);
  if (posNumber(o.reconnectWindowMs)) out.reconnectWindowMs = o.reconnectWindowMs;
  return out;
}

/** Normalise a user-entered TURN url: "host:3478" → "turn:host:3478"; keeps turn:/turns: urls untouched. */
export function normalizeTurnUrl(url: string): string {
  const t = url.trim();
  if (!t) return '';
  if (/^(turns?|stuns?):/i.test(t)) return t;
  return 'turn:' + t.replace(/^[a-z]+:\/\//i, '');
}

/** Append the user's TURN server (Einstellungen → Netzwerk) to the ICE server list. */
export function applyUserNetwork(config: NetConfig, user: Partial<GameplaySettings['network']> | null | undefined): NetConfig {
  const out = mergeNetConfig(config, null);
  if (!user) return out;
  const url = normalizeTurnUrl(user.turnUrl ?? '');
  if (url) {
    const server: RTCIceServer = { urls: url };
    if (user.turnUser) server.username = user.turnUser;
    if (user.turnCredential) server.credential = user.turnCredential;
    out.iceServers.push(server);
  }
  return out;
}

export interface LoadNetConfigOptions {
  /** Defaults to './config/network.json' (relative to the page, so it works under any GitHub Pages sub-path). */
  url?: string;
  /** User overrides from the profile settings. */
  user?: Partial<GameplaySettings['network']> | null;
  fetchFn?: typeof fetch;
  /** Abort the fetch after this many ms (default 4000). */
  timeoutMs?: number;
}

/**
 * Load the effective configuration. Never throws: a missing / malformed file or an offline device simply yields
 * the built-in defaults.
 */
export async function loadNetConfig(opts: LoadNetConfigOptions = {}): Promise<NetConfig> {
  let cfg = mergeNetConfig(DEFAULT_NET_CONFIG, null);
  const fetchFn = opts.fetchFn ?? (typeof fetch === 'function' ? fetch : null);
  if (fetchFn) {
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      if (ctrl) timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 4000);
      const res = await fetchFn(opts.url ?? './config/network.json', { cache: 'no-cache', signal: ctrl?.signal });
      if (res.ok) {
        const text = await res.text();
        // A static host may answer a missing file with index.html (SPA fallback): only accept JSON objects.
        const parsed: unknown = JSON.parse(text);
        cfg = mergeNetConfig(cfg, parsed);
      }
    } catch {
      // missing file, offline, invalid JSON → defaults
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  return applyUserNetwork(cfg, opts.user);
}
