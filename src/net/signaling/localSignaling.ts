/**
 * Signaling over BroadcastChannel: only reaches tabs / pages of the same origin in the same browser profile.
 * Used for development and automated tests — never offered to players as a way to connect two devices.
 * Messages are not encrypted (they never leave the browser); the "secret" is compared in clear text.
 */
import type { Unsubscribe } from '../../shared/emitter';
import type { SignalMsg } from '../api';
import { LobbyFailure } from '../errors';
import { isSignalMsg, type SignalMeta, type SignalStatus, type SignalingEx } from './types';

type Wire =
  | { k: 'probe' }
  | { k: 'here'; exp: number }
  | { k: 'gone' }
  | { k: 'm'; from: 'host' | 'client'; sec: string; msg: SignalMsg };

export interface LocalSignalingOptions {
  secret?: string;
  expires?: number;
  /** How long the client waits for the host's answer to its probe (default 900 ms, three probes). */
  probeMs?: number;
  clockSkewMs?: number;
}

export class LocalSignaling implements SignalingEx {
  readonly kind = 'local' as const;
  remoteExpiry = 0;

  private channel: BroadcastChannel | null = null;
  private role: 'host' | 'client' = 'host';
  private expires: number;
  private closed = false;
  private readonly msgListeners = new Set<(msg: SignalMsg, meta: SignalMeta) => void>();
  private readonly statusListeners = new Set<(status: SignalStatus, detail?: string) => void>();

  constructor(private readonly opts: LocalSignalingOptions = {}) {
    this.expires = opts.expires ?? 0;
  }

  static isSupported(): boolean {
    return typeof BroadcastChannel === 'function';
  }

  async open(room: string, role: 'host' | 'client'): Promise<void> {
    if (!LocalSignaling.isSupported()) throw new LobbyFailure('signaling_unreachable', 'BroadcastChannel wird nicht unterstützt.');
    this.role = role;
    const channel = new BroadcastChannel(`rde1-local-${room}`);
    this.channel = channel;
    channel.onmessage = (ev: MessageEvent) => this.handle(ev.data as Wire);
    this.emitStatus('connecting');
    if (role === 'host') {
      this.post({ k: 'here', exp: this.expires });
      this.emitStatus('open', this.describe());
      return;
    }
    // client: probe for a host
    const total = this.opts.probeMs ?? 900;
    const step = total / 3;
    for (let i = 0; i < 3 && this.remoteExpiry === 0 && !this.closed; i++) {
      this.post({ k: 'probe' });
      await new Promise((r) => setTimeout(r, step));
    }
    if (this.closed) throw new LobbyFailure('unknown', 'closed');
    if (this.remoteExpiry === 0) {
      this.close();
      throw new LobbyFailure('invalid_code', 'Keine Lobby mit diesem Code in diesem Browser gefunden.');
    }
    if (this.remoteExpiry + (this.opts.clockSkewMs ?? 0) < Date.now()) {
      this.close();
      throw new LobbyFailure('expired');
    }
    this.emitStatus('open', this.describe());
  }

  private post(w: Wire): void {
    try {
      this.channel?.postMessage(w);
    } catch {
      // channel closed
    }
  }

  private handle(w: Wire): void {
    if (this.closed || !w || typeof w !== 'object') return;
    switch (w.k) {
      case 'probe':
        if (this.role === 'host') this.post({ k: 'here', exp: this.expires });
        break;
      case 'here':
        if (this.role === 'client' && typeof w.exp === 'number') this.remoteExpiry = w.exp;
        break;
      case 'm': {
        if (w.from === this.role || !isSignalMsg(w.msg)) return;
        const mine = this.opts.secret ?? '';
        const meta: SignalMeta = { verified: mine !== '' && w.sec === mine };
        for (const fn of Array.from(this.msgListeners)) fn(w.msg, meta);
        break;
      }
      default:
        break;
    }
  }

  send(msg: SignalMsg): void {
    if (this.closed) return;
    this.post({ k: 'm', from: this.role, sec: this.opts.secret ?? '', msg });
  }

  setExpiry(expires: number): void {
    this.expires = expires;
    if (this.role === 'host' && !this.closed) this.post({ k: 'here', exp: expires });
  }

  onMessage(fn: (msg: SignalMsg, meta: SignalMeta) => void): Unsubscribe {
    this.msgListeners.add(fn);
    return () => this.msgListeners.delete(fn);
  }

  onStatus(fn: (status: SignalStatus, detail?: string) => void): Unsubscribe {
    this.statusListeners.add(fn);
    return () => this.statusListeners.delete(fn);
  }

  private emitStatus(status: SignalStatus, detail?: string): void {
    for (const fn of Array.from(this.statusListeners)) fn(status, detail);
  }

  describe(): string {
    return 'Lokal (BroadcastChannel, nur dieser Browser)';
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.role === 'host') this.post({ k: 'gone' });
    const ch = this.channel;
    this.channel = null;
    if (ch) {
      ch.onmessage = null;
      ch.close();
    }
    this.emitStatus('closed');
    this.msgListeners.clear();
    this.statusListeners.clear();
  }
}
