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

/**
 * `join.resume` on the signaling channel is `<resumeToken>.<generation of the client's newest link>`. The
 * generation lets the host recognise a straggling resume request that was sent before the current link existed
 * (signaling is slow and unordered compared to the data channel) instead of tearing down a working connection.
 */
export function makeResume(token: string, linkGen: number): string {
  return `${token}.${linkGen}`;
}

export function resumeToken(resume: string): string {
  const i = resume.lastIndexOf('.');
  return i < 0 ? resume : resume.slice(0, i);
}

/** -1 when the request carries no generation. */
export function resumeGen(resume: string): number {
  const i = resume.lastIndexOf('.');
  if (i < 0) return -1;
  const n = Number(resume.slice(i + 1));
  return Number.isInteger(n) && n >= 0 ? n : -1;
}

const SIGNAL_KINDS = new Set(['join', 'offer', 'answer', 'ice', 'reject', 'bye']);

function isCandidateInit(c: Record<string, unknown>): boolean {
  const optStr = (v: unknown, max: number): boolean => v === undefined || v === null || (typeof v === 'string' && v.length <= max);
  return (
    optStr(c.candidate, 1024) &&
    optStr(c.sdpMid, 32) &&
    optStr(c.usernameFragment, 256) &&
    (c.sdpMLineIndex === undefined || c.sdpMLineIndex === null || (typeof c.sdpMLineIndex === 'number' && Number.isInteger(c.sdpMLineIndex) && c.sdpMLineIndex >= 0 && c.sdpMLineIndex < 64))
  );
}

/** Structural validation of an untrusted, decoded signaling payload. */
export function isSignalMsg(v: unknown): v is SignalMsg {
  if (!v || typeof v !== 'object') return false;
  const m = v as Record<string, unknown>;
  if (typeof m.s !== 'string' || !SIGNAL_KINDS.has(m.s)) return false;
  if (typeof m.peer !== 'string' || m.peer.length === 0 || m.peer.length > 64) return false;
  switch (m.s) {
    case 'join':
      return (
        typeof m.name === 'string' &&
        m.name.length <= 64 &&
        typeof m.build === 'string' &&
        m.build.length <= 64 &&
        (m.resume === undefined || (typeof m.resume === 'string' && m.resume.length <= 96))
      );
    case 'offer':
    case 'answer':
      return typeof m.sdp === 'string' && m.sdp.length < 20000;
    case 'ice':
      return m.cand === null || (typeof m.cand === 'object' && !Array.isArray(m.cand) && isCandidateInit(m.cand as Record<string, unknown>));
    case 'reject':
      return typeof m.reason === 'string';
    default:
      return true;
  }
}
