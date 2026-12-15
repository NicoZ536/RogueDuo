import type { Unsubscribe } from '../../shared/emitter';
import type { SignalMsg, SignalingTransport } from '../api';

/** Extra information the built-in transports attach to every incoming message. */
export interface SignalMeta {
  /**
   * True when the sender proved knowledge of the lobby secret (QR / link). False for code-only joins — the host
   * must then confirm the join explicitly.
   */
  verified: boolean;
}

export type SignalStatus = 'connecting' | 'open' | 'closed' | 'error';

/** Internal superset of SignalingTransport used by the session. */
export interface SignalingEx extends SignalingTransport {
  onMessage(fn: (msg: SignalMsg, meta: SignalMeta) => void): Unsubscribe;
  /** Host: change the advertised lobby expiry (unix ms). */
  setExpiry(expires: number): void;
  /** Client: expiry advertised by the host (unix ms), 0 when unknown. */
  readonly remoteExpiry: number;
  /** Short German description for the diagnostics log, e.g. "MQTT – 2 von 3 Brokern verbunden". */
  describe(): string;
  /**
   * Signaling is needed right now (reconnect) or the page just came back from being frozen: verify the
   * connections to the rendezvous service immediately instead of waiting for keep-alive timeouts / back-off.
   */
  nudge?(): void;
}

/** Peer field helpers: `<clientId>.<generation>` — the generation distinguishes renegotiation from a fresh link. */
export function peerBase(peer: string): string {
  const i = peer.lastIndexOf('.');
  return i < 0 ? peer : peer.slice(0, i);
}

export function peerGen(peer: string): number {
  const i = peer.lastIndexOf('.');
  if (i < 0) return 0;
  const n = Number(peer.slice(i + 1));
  return Number.isInteger(n) && n >= 0 ? n : 0;
}

export function makePeer(base: string, gen: number): string {
  return `${base}.${gen}`;
}

const SIGNAL_KINDS = new Set(['join', 'offer', 'answer', 'ice', 'reject', 'bye']);

/** Structural validation of an untrusted, decoded signaling payload. */
export function isSignalMsg(v: unknown): v is SignalMsg {
  if (!v || typeof v !== 'object') return false;
  const m = v as Record<string, unknown>;
  if (typeof m.s !== 'string' || !SIGNAL_KINDS.has(m.s)) return false;
  if (typeof m.peer !== 'string' || m.peer.length === 0 || m.peer.length > 64) return false;
  switch (m.s) {
    case 'join':
      return typeof m.name === 'string' && typeof m.build === 'string' && (m.resume === undefined || typeof m.resume === 'string');
    case 'offer':
    case 'answer':
      return typeof m.sdp === 'string' && m.sdp.length < 20000;
    case 'ice':
      return m.cand === null || typeof m.cand === 'object';
    case 'reject':
      return typeof m.reason === 'string';
    default:
      return true;
  }
}
