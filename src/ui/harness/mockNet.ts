/**
 * HARNESS ONLY — scripted NetFactory. It walks through realistic LobbyState sequences (including errors) so
 * every lobby screen state can be developed and screenshotted without a second device. Nothing here is used by
 * the product; the real implementation lives in src/net.
 *
 * Scenario (query parameter `net`):
 *   ok            lobby opens, nobody joins (waiting state)                         [default]
 *   partner       a partner joins by QR after ~2 s and connects
 *   pending       a partner asks to join by manual code → host confirmation card
 *   unreachable   host()/join() reject with signaling_unreachable
 *   ice_failed    connecting, then the link fails with ice_failed
 *   expired       the ticket expires after 4 s
 *   invalid       join() rejects with invalid_code
 *   rejected      join(): the host declines
 *   slow          join(): stays in "connecting" (progress screenshot)
 * Room behaviour (`room`): ready (partner readies up) · reconnecting · left
 */
import { LOBBY_ERROR_TEXT, type LinkStats, type LobbyError, type LobbyPlayer, type LobbyState, type LobbyTicket, type ManualHandshake, type NetFactory, type NetMessage, type NetSession, type NetSessionEvents } from '@/net/api';
import { Emitter } from '@/shared/emitter';

export interface MockNetOptions {
  scenario: string;
  room: string;
  /** Speed multiplier for scripted delays (tests use 0). */
  speed: number;
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

class MockFailure extends Error {
  constructor(
    readonly code: LobbyError,
    readonly detail?: string,
  ) {
    super(detail ? `${code}: ${detail}` : code);
  }
}

function stats(route: LinkStats['route'] = 'host', rtt = 14): LinkStats {
  return { rtt, jitter: 3, loss: 0, route, bytesIn: 18400, bytesOut: 9200, quality: rtt < 40 ? 4 : rtt < 90 ? 3 : 2 };
}

export class MockSession implements NetSession {
  readonly events = new Emitter<NetSessionEvents>();
  state: LobbyState;
  closed = false;
  sent: NetMessage[] = [];
  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor(
    readonly role: 'host' | 'client',
    private readonly opts: MockNetOptions,
    name: string,
    signaling: LobbyState['signaling'],
  ) {
    const me: LobbyPlayer = { name, classId: null, level: 1, ready: false, connected: true, isHost: role === 'host' };
    this.state = { role, link: 'signaling', signaling, ticket: null, joinUrl: null, players: role === 'host' ? [me, null] : [null, me], pendingJoin: null, error: null, stats: null, log: [] };
  }

  on<K extends keyof NetSessionEvents>(event: K, fn: (payload: NetSessionEvents[K]) => void): () => void {
    return this.events.on(event, fn);
  }

  /** Scripted step after `ms` (scaled); cancelled when the session closes. */
  later(ms: number, fn: () => void): void {
    const run = (): void => {
      if (!this.closed) fn();
    };
    if (this.opts.speed === 0) {
      queueMicrotask(run);
      return;
    }
    this.timers.push(setTimeout(run, ms * this.opts.speed));
  }

  patch(p: Partial<LobbyState>, log?: string): void {
    this.state = { ...this.state, ...p, log: log ? [...this.state.log, log] : this.state.log };
    this.events.emit('state', this.state);
  }

  fail(error: LobbyError, detail?: string): void {
    this.patch({ link: 'failed', error, errorDetail: detail }, `Fehler: ${LOBBY_ERROR_TEXT[error]}`);
  }

  /** The scripted partner appears and the link comes up. */
  connect(partnerName: string, route: LinkStats['route'] = 'host'): void {
    this.patch({ link: 'connecting', pendingJoin: null }, 'ICE: host-Kandidaten gefunden');
    this.later(700, () => {
      if (this.opts.scenario === 'ice_failed') {
        this.fail('ice_failed', 'ICE-Status „failed" nach 12 s');
        return;
      }
      const partner: LobbyPlayer = { name: partnerName, classId: null, level: 1, ready: false, connected: true, isHost: this.role === 'client' };
      const players = this.state.players.slice() as LobbyState['players'];
      players[this.role === 'host' ? 1 : 0] = partner;
      this.patch({ link: 'connected', players, stats: stats(route) }, 'DataChannels offen (r + u)');
      this.events.emit('connected', { resumed: false });
      this.roomScript();
    });
  }

  private partnerIndex(): number {
    return this.role === 'host' ? 1 : 0;
  }

  private setPartner(p: Partial<LobbyPlayer>): void {
    const i = this.partnerIndex();
    const cur = this.state.players[i];
    if (!cur) return;
    const players = this.state.players.slice() as LobbyState['players'];
    players[i] = { ...cur, ...p };
    this.patch({ players });
  }

  private roomScript(): void {
    const room = this.opts.room;
    this.later(900, () => this.setPartner({ classId: this.role === 'host' ? 'druidin' : 'vernichter', level: 9 }));
    if (room === 'ready' || room === 'start') this.later(1600, () => this.setPartner({ ready: true }));
    if (room === 'reconnecting') {
      this.later(1500, () => {
        this.setPartner({ connected: false });
        this.patch({ link: 'reconnecting', stats: null }, 'Heartbeat ausgeblieben – Wiederverbindung läuft');
        this.events.emit('disconnected', { final: false, reason: 'timeout' });
      });
    }
    if (room === 'left') {
      this.later(1500, () => {
        const players = this.state.players.slice() as LobbyState['players'];
        players[this.partnerIndex()] = null;
        this.patch({ link: this.role === 'host' ? 'signaling' : 'closed', players, stats: null, error: this.role === 'client' ? 'closed_by_host' : null }, 'Partner hat „bye" gesendet');
        this.events.emit('disconnected', { final: true, reason: 'bye' });
      });
    }
    // client side: the scripted host starts once both are ready
    if (this.role === 'client' && room === 'start') {
      this.later(4000, () => this.events.emit('message', { m: 'scene', scene: 'hub' }));
    }
  }

  send(msg: NetMessage): void {
    this.sent.push(msg);
    if (msg.m === 'lobbySet') {
      const i = this.role === 'host' ? 0 : 1;
      const cur = this.state.players[i];
      if (!cur) return;
      const next: LobbyPlayer = { ...cur, classId: msg.classId, level: msg.level, ready: msg.ready, name: msg.name };
      if (next.classId === cur.classId && next.level === cur.level && next.ready === cur.ready && next.name === cur.name) return;
      const players = this.state.players.slice() as LobbyState['players'];
      players[i] = next;
      this.patch({ players });
    }
  }
  sendBinary(): void {}
  canSendBinary(): boolean {
    return true;
  }

  confirmJoin(accept: boolean): void {
    const pending = this.state.pendingJoin;
    if (!pending) return;
    if (accept) this.connect(pending.name, 'srflx');
    else this.patch({ pendingJoin: null }, `Beitritt von ${pending.name} abgelehnt`);
  }

  testConnection(): Promise<LinkStats> {
    return new Promise((resolve, reject) => {
      if (this.state.link !== 'connected') {
        reject(new MockFailure('timeout'));
        return;
      }
      this.later(900, () => {
        const s = stats(this.state.stats?.route ?? 'host', 11 + Math.round(Math.random() * 8));
        this.patch({ stats: s }, `Verbindungstest: ${s.rtt} ms`);
        resolve(s);
      });
    });
  }

  close(reason?: string): void {
    if (this.closed) return;
    this.closed = true;
    for (const t of this.timers) clearTimeout(t);
    this.state = { ...this.state, link: 'closed', log: [...this.state.log, `Geschlossen (${reason ?? 'ohne Grund'})`] };
  }
}

function randomCode(): string {
  let c = '';
  for (let i = 0; i < 6; i++) c += ALPHABET[Math.floor(Math.random() * 32)];
  return c;
}

export function parseTicketMock(text: string): LobbyTicket | null {
  const t = text.trim();
  const m = /(?:^|[?&#])j=([^&#\s]+)/.exec(t);
  const token = m ? m[1]! : /:\/\//.test(t) ? '' : t;
  const [rawCode, secret] = token.split('.');
  const code = (rawCode ?? '').toUpperCase().replace(/[\s\-_]/g, '');
  if (!new RegExp(`^[${ALPHABET}]{6}$`).test(code)) return null;
  return secret && /^[A-Za-z0-9_-]{16,64}$/.test(secret) ? { code, secret } : { code };
}

export interface MockNet extends NetFactory {
  /** Sessions created so far (tests / harness inspection). */
  sessions: MockSession[];
}

export function createMockNet(opts: Partial<MockNetOptions> = {}): MockNet {
  const o: MockNetOptions = { scenario: opts.scenario ?? 'ok', room: opts.room ?? '', speed: opts.speed ?? 1 };
  const sessions: MockSession[] = [];
  const wait = (ms: number): Promise<void> => (o.speed === 0 ? Promise.resolve() : new Promise((r) => setTimeout(r, ms * o.speed)));

  const offerBlob = (kind: string): string => {
    // realistic size of a compacted SDP blob (~450 characters) so the QR density matches the real flow
    let s = `RDE1.${kind}.`;
    let x = 7;
    while (s.length < 460) {
      x = (x * 1103515245 + 12345) & 0x7fffffff;
      s += 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[x % 64];
    }
    return s;
  };

  return {
    sessions,
    async host({ name, signaling }) {
      await wait(700);
      if (o.scenario === 'unreachable') throw new MockFailure('signaling_unreachable', 'wss://broker.example:8884 – Zeitüberschreitung nach 8 s');
      const s = new MockSession('host', o, name, signaling === 'manual' ? 'manual' : 'mqtt');
      sessions.push(s);
      const code = o.scenario === 'ok' || o.scenario === 'pending' || o.scenario === 'partner' ? 'K7M2QX' : randomCode();
      const ticket: LobbyTicket = { code, secret: 'h4Jq0ZxW2mB7c9LkT1vN8A', expires: Date.now() + (o.scenario === 'expired' ? 4000 : 5 * 60000) };
      s.state = { ...s.state, ticket, joinUrl: `${location.origin}${location.pathname.replace(/[^/]*$/, '')}?j=${code}.${ticket.secret}`, log: ['Vermittlung verbunden (mqtt)', 'Lobby geöffnet – warte auf Beitritt'] };
      if (o.scenario === 'pending') s.later(1200, () => s.patch({ pendingJoin: { name: 'Mira' } }, 'Beitrittsanfrage per Code von „Mira"'));
      if (o.scenario === 'partner' || o.scenario === 'ice_failed') {
        s.later(1800, () => {
          s.patch({}, 'Beitritt von „Mira" (QR)');
          s.connect('Mira');
        });
      }
      return s;
    },
    async join({ name, ticket, signaling }) {
      await wait(600);
      if (o.scenario === 'unreachable') throw new MockFailure('signaling_unreachable', 'wss://broker.example:8884 – Zeitüberschreitung nach 8 s');
      if (o.scenario === 'invalid') throw new MockFailure('invalid_code');
      const s = new MockSession('client', o, name, signaling === 'manual' ? 'manual' : 'mqtt');
      sessions.push(s);
      s.state = { ...s.state, ticket, log: ['Vermittlung verbunden (mqtt)', `Lobby ${ticket.code} gefunden`] };
      if (o.scenario === 'slow') return s;
      s.later(ticket.secret ? 900 : 2200, () => {
        if (o.scenario === 'rejected') s.fail('rejected');
        else if (o.scenario === 'expired') s.fail('expired');
        else s.connect('Mira', ticket.secret ? 'host' : 'srflx');
      });
      return s;
    },
    manual({ name, role }): { session: NetSession; handshake: ManualHandshake } {
      const s = new MockSession(role, o, name, 'manual');
      sessions.push(s);
      s.state = { ...s.state, link: 'idle', log: ['Offline-Handshake gestartet'] };
      const handshake: ManualHandshake = {
        async createOffer() {
          await wait(600);
          s.patch({ link: 'signaling' }, 'Angebot erzeugt (ICE gesammelt)');
          return offerBlob('O');
        },
        async acceptOffer(blob) {
          await wait(500);
          if (!blob.startsWith('RDE1.O.')) throw new MockFailure('invalid_code', 'kein Angebots-Blob');
          s.patch({ link: 'signaling' }, 'Angebot angenommen – Antwort erzeugt');
          if (o.scenario === 'partner') s.later(2500, () => s.connect('Mira'));
          return offerBlob('A');
        },
        async acceptAnswer(blob) {
          await wait(400);
          if (!blob.startsWith('RDE1.A.')) throw new MockFailure('invalid_code', 'kein Antwort-Blob');
          s.connect('Mira');
        },
      };
      return { session: s, handshake };
    },
    parseTicket: parseTicketMock,
  };
}
