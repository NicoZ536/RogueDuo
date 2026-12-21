/**
 * Adversarial session tests. Host and client sessions are built directly and wired through
 *   • Wire      — programmable in-memory signaling (drop / hold / reorder / inject), and
 *   • FakeLink  — the in-memory stand-in for RTCPeerConnection (see helpers/fakeLink.ts),
 * so every ordering and failure can be forced deterministically. What real WebRTC does is covered by
 * tests/e2e/net (Chromium).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LobbyState, NetConfig, NetMessage, SignalMsg } from '../../src/net/api';
import { DEFAULT_NET_CONFIG, DEFAULT_TUNING, mergeNetConfig, type NetTuning } from '../../src/net/config';
import type { LinkFactory, LinkLike } from '../../src/net/peerLink';
import type { SessionDeps } from '../../src/net/session';
import { ClientSession } from '../../src/net/sessionClient';
import { HostSession } from '../../src/net/sessionHost';
import { makeResume, peerBase } from '../../src/net/signaling/types';
import { generateTicket } from '../../src/net/ticket';
import { FakeNet } from './helpers/fakeLink';
import { Wire } from './helpers/wireSignaling';

const baseCfg: NetConfig = { ...mergeNetConfig(DEFAULT_NET_CONFIG, null), heartbeatMs: 40, timeoutMs: 300, reconnectWindowMs: 1500, lobbyTtl: 60 };
const baseTuning: NetTuning = {
  ...DEFAULT_TUNING,
  joinRetryMs: 150,
  offerTimeoutMs: 600,
  confirmTimeoutMs: 600,
  iceTimeoutMs: 500,
  helloTimeoutMs: 300,
  statsMs: 100,
  clockSkewMs: 0,
  probeMs: 150,
  manualAnswerWaitMs: 2000,
};

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
// real clock: tests below skew Date.now / performance.now
const realNow = Date.now.bind(Date);
function waitFor(cond: () => boolean, timeoutMs = 3000, what = 'condition'): Promise<void> {
  const start = realNow();
  return new Promise((resolve, reject) => {
    const tick = (): void => {
      if (cond()) resolve();
      else if (realNow() - start > timeoutMs) reject(new Error(`timeout waiting for ${what}`));
      else setTimeout(tick, 5);
    };
    tick();
  });
}

interface Probe<S> {
  session: S;
  messages: NetMessage[];
  connected: boolean[];
  disconnected: { final: boolean; reason: string }[];
  links: LinkLike[];
  ice: (RTCIceCandidateInit | null)[];
  /** Raw reliable frames this side sent (all links). */
  frames: string[];
}

const chat = (text: string): NetMessage => ({ m: 'chat', text });
const texts = (p: Probe<unknown>): string[] => p.messages.filter((m) => m.m === 'chat').map((m) => (m as { text: string }).text);
const internals = (s: unknown): { resumeToken: string; linkGen: number; peerId: string; phase: string } => s as never;

describe('NetSession under adversarial conditions', () => {
  const open: { close(): void }[] = [];

  function world(over: { cfg?: Partial<NetConfig>; tuning?: Partial<NetTuning>; hostBuild?: string; wrapClientLink?: (make: LinkFactory) => LinkFactory } = {}) {
    const net = new FakeNet();
    const wire = new Wire();
    const cfg = { ...baseCfg, ...over.cfg };
    const tuning = { ...baseTuning, ...over.tuning };
    const recorder = (p: { links: LinkLike[]; ice: (RTCIceCandidateInit | null)[]; frames: string[] }, make: LinkFactory): LinkFactory => (ice, h) => {
      const link = make(ice, h);
      p.links.push(link);
      const addIce = link.addIce.bind(link);
      link.addIce = (c) => {
        p.ice.push(c);
        addIce(c);
      };
      const sendReliable = link.sendReliable.bind(link);
      link.sendReliable = (text) => {
        p.frames.push(text);
        return sendReliable(text);
      };
      return link;
    };
    const mk = <S extends HostSession | ClientSession>(session: (deps: SessionDeps) => S, build: string, wrap?: (make: LinkFactory) => LinkFactory): Probe<S> => {
      const p = { messages: [], connected: [], disconnected: [], links: [], ice: [], frames: [] } as unknown as Probe<S>;
      const base = wrap ? wrap(net.createLink) : net.createLink;
      p.session = session({ build, content: 'c1', tuning, createLink: recorder(p, base) });
      p.session.on('message', (m) => p.messages.push(m));
      p.session.on('connected', (c) => p.connected.push(c.resumed));
      p.session.on('disconnected', (d) => p.disconnected.push(d));
      open.push(p.session);
      return p;
    };
    const ticket = generateTicket(cfg.lobbyTtl);
    const host = mk((deps) => new HostSession(cfg, deps, 'local', 'Brannok'), over.hostBuild ?? 'b1');
    host.session.openLobby(wire.host, ticket, 'https://game.test/');
    const join = (name = 'Mira', withSecret = true): Probe<ClientSession> => {
      wire.verified = withSecret;
      const client = mk((deps) => new ClientSession(cfg, deps, 'local', name), 'b1', over.wrapClientLink);
      client.session.beginJoin(wire.client, withSecret ? ticket : { code: ticket.code });
      return client;
    };
    return { net, wire, cfg, tuning, host, join, ticket };
  }

  async function connected(over: Parameters<typeof world>[0] = {}) {
    const w = world(over);
    const client = w.join();
    await waitFor(() => w.host.session.state.link === 'connected' && client.session.state.link === 'connected', 3000, 'both connected');
    return { ...w, client };
  }

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    for (const s of open.splice(0)) s.close();
    await sleep(15);
  });

  // ───────────────────────────── signaling order ─────────────────────────────

  it('ICE candidates that overtake their offer are kept and applied to the new link', async () => {
    const w = world();
    w.wire.rule = (from, msg) => (from === 'host' && msg.s === 'offer' ? 'hold' : 'pass');
    const client = w.join();
    await waitFor(() => w.wire.held.length === 1, 2000, 'offer held back');
    const offer = w.wire.held[0]!.msg;
    const cand = { candidate: 'candidate:1 1 udp 2113937151 192.0.2.7 50000 typ host', sdpMid: '0', sdpMLineIndex: 0 };
    w.wire.deliver('client', { s: 'ice', peer: offer.peer, cand });
    w.wire.deliver('client', { s: 'ice', peer: offer.peer, cand: null });
    await sleep(30);
    expect(client.links).toHaveLength(0); // no link yet: nothing could take the candidates
    w.wire.release();
    await waitFor(() => client.session.state.link === 'connected', 2000, 'client connected');
    expect(client.ice).toEqual([cand, null]);
  });

  it('a repeated first join of the partner (stale copy) never replaces the running session', async () => {
    const { host, client, wire, net } = await connected();
    const firstJoin = wire.sent('client', 'join')[0]!;
    // while up
    wire.deliver('host', firstJoin);
    await sleep(40);
    expect(host.session.state.link).toBe('connected');
    expect(wire.sent('host', 'reject')).toHaveLength(0);
    // while the host waits for the partner to come back
    net.blocked = true;
    await waitFor(() => host.session.state.link === 'reconnecting' && client.session.state.link === 'reconnecting', 2000, 'both reconnecting');
    wire.deliver('host', firstJoin);
    await sleep(60);
    expect(host.disconnected.some((d) => d.final)).toBe(false);
    expect(host.session.state.players[1]?.name).toBe('Mira');
    net.blocked = false;
    await waitFor(() => host.session.state.link === 'connected' && client.session.state.link === 'connected', 2500, 'resumed');
    expect(host.connected).toEqual([false, true]);
    expect(client.connected).toEqual([false, true]);
  });

  it('a straggling resume request does not tear down a link that is up', async () => {
    const { host, client, wire, net } = await connected();
    const base = peerBase(wire.sent('client', 'join')[0]!.peer);
    const token = internals(client.session).resumeToken;
    // real reconnect first: the client loses its connection object → link generation 2
    client.session.debugAbortLink();
    await waitFor(() => host.connected.length === 2 && client.connected.length === 2, 3000, 'resumed on a new link');
    expect(internals(host.session).linkGen).toBe(2);
    const created = net.created;
    const before = host.disconnected.length;
    // (a) a resume request from before the new link existed (generation 1, connection gone) arrives late
    wire.deliver('host', { s: 'join', peer: `${base}.0`, name: 'Mira', build: 'b1', resume: makeResume(token, 1) });
    // (b) a request for the current generation that claims "my link is still there, but I lost you"
    wire.deliver('host', { s: 'join', peer: `${base}.2`, name: 'Mira', build: 'b1', resume: makeResume(token, 2) });
    await sleep(baseTuning.probeMs + 200);
    expect(host.session.state.link).toBe('connected');
    expect(client.session.state.link).toBe('connected');
    expect(host.disconnected.length).toBe(before);
    expect(net.created).toBe(created); // no new RTCPeerConnection was built
    expect(net.iceRestarts).toBe(0);
  });

  it('a resume request for a link that really is dead on the client is acted on immediately', async () => {
    const { host, client, wire } = await connected();
    const base = peerBase(wire.sent('client', 'join')[0]!.peer);
    const token = internals(client.session).resumeToken;
    // forged "my connection object is gone" for the CURRENT generation while the host still thinks all is well
    const t0 = realNow();
    wire.deliver('host', { s: 'join', peer: `${base}.0`, name: 'Mira', build: 'b1', resume: makeResume(token, 1) });
    await waitFor(() => host.disconnected.length === 1, 1000, 'host reacts');
    expect(realNow() - t0).toBeLessThan(baseTuning.probeMs); // no probe delay
    await waitFor(() => host.session.state.link === 'connected' && client.session.state.link === 'connected', 2500, 'back');
    expect(internals(host.session).linkGen).toBe(2);
  });

  it('a resume request with a wrong token is answered with a rejection and changes nothing', async () => {
    const { host, wire } = await connected();
    wire.deliver('host', { s: 'join', peer: 'intruder.0', name: 'Eve', build: 'b1', resume: makeResume('not-the-token', 1) });
    await sleep(40);
    expect(host.session.state.link).toBe('connected');
    expect(wire.sent('host', 'reject').map((m) => (m as { reason: string }).reason)).toEqual(['timeout']);
  });

  it('unknown error codes from the wire become "unknown" (the UI can always look the text up)', async () => {
    const w = world();
    w.wire.rule = (from) => (from === 'host' ? 'drop' : 'pass');
    const client = w.join();
    await sleep(20);
    const peer = w.wire.sent('client', 'join')[0]!.peer;
    w.wire.deliver('client', { s: 'reject', peer, reason: '<img src=x onerror=alert(1)>' } as unknown as SignalMsg);
    await waitFor(() => client.session.state.link === 'failed');
    expect(client.session.state.error).toBe('unknown');
  });

  // ───────────────────────────── timeouts: nothing waits forever ─────────────────────────────

  it('client: host never answers → timeout; host never confirms a typed code → timeout', async () => {
    const a = world();
    a.wire.rule = (from) => (from === 'host' ? 'drop' : 'pass');
    const c1 = a.join();
    await waitFor(() => c1.session.state.link === 'failed', 2000);
    expect(c1.session.state.error).toBe('timeout');
    expect(a.wire.sent('client', 'join').length).toBeGreaterThan(1); // it kept asking
    expect(a.wire.sent('client', 'bye')).toHaveLength(1);

    const b = world();
    const c2 = b.join('Tipper', false);
    await waitFor(() => b.host.session.state.pendingJoin?.name === 'Tipper', 1000, 'host sees the pending join');
    await waitFor(() => c2.session.state.link === 'failed', 2000);
    expect(c2.session.state.error).toBe('timeout');
    await waitFor(() => b.host.session.state.pendingJoin === null, 1000, 'pending join cleared by the bye');
  });

  it('host: no answer to the offer → timeout; answer but no route → ice_failed (both sides)', async () => {
    const a = world();
    a.wire.rule = (from, msg) => (from === 'client' && msg.s === 'answer' ? 'drop' : 'pass');
    a.join();
    await waitFor(() => a.host.session.state.error !== null, 2000, 'host gives up');
    expect(a.host.session.state.error).toBe('timeout');
    expect(a.host.session.state.link).toBe('signaling'); // lobby open again

    const b = world();
    b.net.blocked = true; // descriptions are exchanged, but no packet ever gets through
    const c = b.join();
    await waitFor(() => b.host.session.state.error !== null && c.session.state.link === 'failed', 2500, 'both give up');
    expect(b.host.session.state.error).toBe('ice_failed');
    expect(c.session.state.error).toBe('ice_failed');
    expect(b.host.session.state.link).toBe('signaling');
    expect(b.host.session.state.players[1]).toBeNull();
  });

  it('channels open but the hello never arrives → both sides end with timeout', async () => {
    const w = world({
      wrapClientLink: (make) => (ice, h) => {
        const link = make(ice, h);
        const send = link.sendReliable.bind(link);
        link.sendReliable = (text) => (text.includes('"m":"hello"') ? true : send(text)); // swallowed on the way
        return link;
      },
    });
    const c = w.join();
    await waitFor(() => w.host.session.state.error !== null && c.session.state.link === 'failed', 2500);
    expect(w.host.session.state.error).toBe('timeout');
    expect(c.session.state.error).toBe('timeout');
  });

  it('an unused lobby expires: the host is told, late joiners get "expired", nothing lingers forever', async () => {
    const w = world({ cfg: { lobbyTtl: 0.12 } });
    const states: string[] = [];
    w.host.session.on('state', (s: LobbyState) => states.push(`${s.link}/${s.error ?? ''}`));
    await waitFor(() => w.host.session.state.link === 'failed', 1500, 'host lobby expired');
    expect(w.host.session.state.error).toBe('expired');
    expect(states).toContain('failed/expired');
    expect(w.host.session.state.log.join('\n')).toContain('abgelaufen');
    const late = w.join('Spät');
    await waitFor(() => late.session.state.link === 'failed', 1500);
    expect(late.session.state.error).toBe('expired');
  });

  // ───────────────────────────── reliable channel: hostile / duplicated frames ─────────────────────────────

  it('a sequenced frame that arrives before the handshake finished is not consumed (no message lost later)', async () => {
    const w = world({
      wrapClientLink: (make) => (ice, h) => {
        let link: LinkLike | null = null;
        link = make(ice, {
          ...h,
          onOpen: () => {
            link!.sendReliable('M1,0|{"m":"chat","text":"zu früh"}');
            h.onOpen();
          },
        });
        return link;
      },
    });
    const client = w.join();
    client.session.send({ m: 'lobbySet', classId: 'arkanistin' as never, level: 7, ready: true, name: 'Mira' });
    await waitFor(() => w.host.session.state.link === 'connected', 2000);
    // the client's real first message (its lobby state, sequence 1) must still be delivered
    await waitFor(() => w.host.session.state.players[1]?.level === 7, 1500, 'lobbySet delivered');
    expect(w.host.session.state.players[1]).toMatchObject({ classId: 'arkanistin', ready: true, level: 7 });
    expect(texts(w.host)).toEqual([]);
  });

  it('garbage, forged and oversized frames never throw, never disturb the session and never reach the app', async () => {
    const { host, client } = await connected();
    const errors: unknown[] = [];
    const onError = (e: unknown): void => void errors.push(e);
    process.on('uncaughtException', onError);
    process.on('unhandledRejection', onError);
    try {
      const toHost = client.links[0]!;
      const toClient = host.links[0]!;
      const junk = [
        '',
        '|',
        'M',
        'X1|{}',
        'M0,0|{}',
        'M-1,0|{}',
        'M1.5,0|{}',
        'M99,0|{"m":"chat","text":"Lücke"}',
        'F1,0,5,3|x',
        'F1,0,0,100001|x',
        'F1,0,-1,2|x',
        'Cx|{"m":"ping","t":"NaN"}',
        'C0|kein json',
        'C0|null',
        'C0|[]',
        'C0|{"m":5}',
        'C0|{"m":"pong","t":{}}',
        'C0|{"m":"pause","on":"ja","reason":"background"}',
        'C0|{"m":"welcome"}',
        'C0|{"m":"hello","proto":1}',
        'C0|{"m":"reject","reason":"lobby_full"}',
        'C' + '9'.repeat(400) + '|{"m":"ping","t":1}',
        'M1,0|' + '{'.repeat(5000),
      ];
      for (const f of junk) {
        toHost.sendReliable(f);
        toClient.sendReliable(f);
      }
      const bin = [new Uint8Array(0), new Uint8Array([3]), new Uint8Array([4, 1]), new Uint8Array([3, 0, 0, 1, 2, 3]), new Uint8Array(70000).fill(4), new Uint8Array([250, 1, 2])];
      for (const b of bin) {
        toHost.sendBinary(b);
        toClient.sendBinary(b);
      }
      await sleep(60);
      expect(errors).toEqual([]);
      expect(host.session.state.link).toBe('connected');
      expect(client.session.state.link).toBe('connected');
      // the forged 'M1,0|{{{…' consumed sequence 1 at most on a side that had not received one yet; real traffic
      // from here on is still delivered exactly once and in order
      for (let i = 0; i < 5; i++) host.session.send(chat(`h${i}`));
      for (let i = 0; i < 5; i++) client.session.send(chat(`c${i}`));
      await waitFor(() => texts(client).length >= 5 && texts(host).length >= 5, 1500, 'real traffic');
      expect(texts(client)).toEqual(['h0', 'h1', 'h2', 'h3', 'h4']);
      expect(texts(host)).toEqual(['c0', 'c1', 'c2', 'c3', 'c4']);
      expect(errors).toEqual([]);
    } finally {
      process.off('uncaughtException', onError);
      process.off('unhandledRejection', onError);
    }
  });

  it('frames replayed verbatim after a reconnect are not delivered twice', async () => {
    const { host, client } = await connected();
    for (let i = 0; i < 6; i++) host.session.send(chat(`a${i}`));
    await waitFor(() => texts(client).length === 6);
    const old = host.frames.filter((f) => f.startsWith('M') || f.startsWith('F'));
    expect(old.length).toBeGreaterThanOrEqual(6);
    client.session.debugAbortLink();
    await waitFor(() => host.connected.length === 2 && client.connected.length === 2, 3000, 'resumed');
    // a faulty network stack / attacker repeats everything the host ever sent on the new link
    const link = host.links[host.links.length - 1]!;
    for (const f of old) link.sendReliable(f);
    for (const f of old) link.sendReliable(f);
    host.session.send(chat('nach dem Reconnect'));
    await waitFor(() => texts(client).includes('nach dem Reconnect'), 1500);
    expect(texts(client)).toEqual(['a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'nach dem Reconnect']);
  });

  it('messages sent in both directions across three consecutive drops arrive exactly once and in order', async () => {
    const { host, client, net } = await connected();
    let n = 0;
    const burst = (): void => {
      for (let i = 0; i < 4; i++) {
        host.session.send(chat(`h${n}`));
        client.session.send(chat(`c${n}`));
        n++;
      }
    };
    burst();
    // 1: connection object dies on the client   2: black hole (ICE restart path)   3: dies on the host
    client.session.debugAbortLink();
    burst();
    await waitFor(() => host.connected.length === 2 && client.connected.length === 2, 3000, 'first resume');
    burst();
    net.blocked = true;
    await waitFor(() => host.session.state.link === 'reconnecting' && client.session.state.link === 'reconnecting', 2000);
    burst();
    net.blocked = false;
    await waitFor(() => host.connected.length === 3 && client.connected.length === 3, 3000, 'second resume');
    burst();
    host.session.debugAbortLink();
    burst();
    await waitFor(() => host.connected.length === 4 && client.connected.length === 4, 3000, 'third resume');
    burst();
    const want = (p: string): string[] => Array.from({ length: n }, (_, i) => `${p}${i}`);
    await waitFor(() => texts(client).length >= n && texts(host).length >= n, 2000, 'everything delivered');
    expect(texts(client)).toEqual(want('h'));
    expect(texts(host)).toEqual(want('c'));
    expect(host.disconnected.every((d) => !d.final)).toBe(true);
  });

  it('a resumed client keeps its seat and its lobby data', async () => {
    const { host, client } = await connected();
    client.session.send({ m: 'lobbySet', classId: 'schatten' as never, level: 12, ready: true, name: 'Mira' });
    host.session.send({ m: 'lobbySet', classId: 'paladin' as never, level: 30, ready: true, name: 'Brannok' });
    await waitFor(() => host.session.state.players[1]?.level === 12 && client.session.state.players[0]?.level === 30);
    let sawAway = false;
    host.session.on('state', (s: LobbyState) => {
      if (s.link === 'reconnecting' && s.players[1]?.connected === false) sawAway = true;
    });
    client.session.debugAbortLink();
    await waitFor(() => host.connected.length === 2 && client.connected.length === 2, 3000, 'resumed');
    expect(sawAway).toBe(true); // while away the seat stays taken, only flagged as not connected
    expect(host.connected).toEqual([false, true]);
    expect(host.session.state.players[0]).toMatchObject({ isHost: true, classId: 'paladin', level: 30 });
    expect(host.session.state.players[1]).toMatchObject({ isHost: false, name: 'Mira', classId: 'schatten', level: 12, ready: true, connected: true });
    expect(client.session.state.players[1]).toMatchObject({ isHost: false, name: 'Mira', classId: 'schatten' });
    expect(client.session.state.players[0]).toMatchObject({ isHost: true, connected: true });
    // the welcome of the resume carried the same player index and session
    const welcomes = host.frames.filter((f) => f.includes('"m":"welcome"')).map((f) => JSON.parse(f.slice(f.indexOf('|') + 1)) as { player: number; session: string });
    expect(welcomes).toHaveLength(2);
    expect(welcomes[1]).toEqual(welcomes[0]);
    expect(welcomes[0]!.player).toBe(1);
  });

  // ───────────────────────────── frozen page (iOS background) ─────────────────────────────

  function skewClocks(): (ms: number) => void {
    let skew = 0;
    const perf = performance.now.bind(performance);
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + skew);
    vi.spyOn(performance, 'now').mockImplementation(() => perf() + skew);
    return (ms) => {
      skew += ms;
    };
  }

  it('a frozen page (timers stopped for 30 s) does not kill a healthy session on resume', async () => {
    const jump = skewClocks();
    const { host, client, wire } = await connected();
    jump(30000); // nothing ran for 30 s: far beyond timeoutMs AND the reconnect window
    await sleep(baseTuning.probeMs + 250);
    expect(host.disconnected).toEqual([]);
    expect(client.disconnected).toEqual([]);
    expect(host.session.state.link).toBe('connected');
    expect(client.session.state.link).toBe('connected');
    expect(host.session.state.log.join('\n')).toMatch(/App war \d+ s angehalten/);
    expect(wire.host.nudges).toBeGreaterThan(0); // signaling was told to check its sockets
    host.session.send(chat('noch da'));
    await waitFor(() => texts(client).includes('noch da'));
  });

  it('after a freeze a dead link is noticed within the probe time, not after a full heartbeat timeout', async () => {
    const jump = skewClocks();
    const { host, client, net } = await connected({ cfg: { timeoutMs: 5000 } });
    net.blocked = true;
    jump(30000);
    const t0 = realNow();
    await waitFor(() => host.session.state.link === 'reconnecting' && client.session.state.link === 'reconnecting', 1500, 'loss noticed');
    expect(realNow() - t0).toBeLessThan(1000); // probeMs (150) + two heartbeats, far below timeoutMs (5000)
    expect(host.disconnected).toEqual([{ final: false, reason: expect.stringContaining('Rückkehr') }]);
    net.blocked = false;
    await waitFor(() => host.session.state.link === 'connected' && client.session.state.link === 'connected', 3000, 'resumed');
    expect(host.connected).toEqual([false, true]);
  });

  it('being frozen while reconnecting does not use up the reconnect window', async () => {
    const jump = skewClocks();
    const { host, client, net } = await connected();
    net.blocked = true;
    await waitFor(() => host.session.state.link === 'reconnecting' && client.session.state.link === 'reconnecting', 2000);
    jump(60000); // 40× the reconnect window passes while nothing could run
    await sleep(120);
    expect(host.disconnected.some((d) => d.final)).toBe(false);
    expect(client.disconnected.some((d) => d.final)).toBe(false);
    net.blocked = false;
    await waitFor(() => host.session.state.link === 'connected' && client.session.state.link === 'connected', 3000, 'resumed');
    expect(client.connected).toEqual([false, true]);
  });

  it('a code-only join request whose sender vanished does not stay on the host screen forever; a frozen host does not drop it early', async () => {
    const jump = skewClocks();
    const w = world({ tuning: { confirmTimeoutMs: 60000 } });
    const c = w.join('Tipper', false);
    await waitFor(() => w.host.session.state.pendingJoin?.name === 'Tipper', 1000, 'host is asked');
    // while the device keeps asking, the question stays (longer than the expiry time)
    await sleep(1300);
    expect(w.host.session.state.pendingJoin).toEqual({ name: 'Tipper' });
    // the asking device disappears without a goodbye (app killed, signaling gone)
    w.wire.rule = (from) => (from === 'client' ? 'drop' : 'pass');
    // … and the host page is frozen for a while: the deadline must not have "elapsed" during the freeze
    jump(30000);
    await sleep(3 * baseCfg.heartbeatMs);
    expect(w.host.session.state.pendingJoin).toEqual({ name: 'Tipper' });
    await waitFor(() => w.host.session.state.pendingJoin === null, 2500, 'pending join expired');
    expect(w.host.session.state.log.join('\n')).toContain('verfallen');
    expect(w.host.session.state.link).toBe('signaling');
    // a late tap on "confirm" is harmless
    w.host.session.confirmJoin(true);
    await sleep(30);
    expect(w.host.session.state.link).toBe('signaling');
    expect(w.wire.sent('host', 'offer')).toHaveLength(0);
    c.session.close();
  });

  // ───────────────────────────── reliable channel refuses frames (send buffer full) ─────────────────────────────

  /** Client links whose reliable channel can be made to refuse sequenced frames (like a full send buffer). */
  function refusing(): { wrap: (make: LinkFactory) => LinkFactory; refuse: (link: number, on: boolean) => void; refused: number[] } {
    const on = new Set<number>();
    const refused: number[] = [];
    let created = 0;
    return {
      refused,
      refuse: (link, v) => void (v ? on.add(link) : on.delete(link)),
      wrap: (make) => (ice, h) => {
        const link = make(ice, h);
        const index = ++created;
        const send = link.sendReliable.bind(link);
        link.sendReliable = (text) => {
          if (on.has(index) && text.charCodeAt(0) !== 67 /* C: heartbeats still pass */) {
            refused.push(index);
            return false;
          }
          return send(text);
        };
        return link;
      },
    };
  }

  it('frames the channel refused for a moment are sent again in order: nothing lost, nothing twice, no reconnect', async () => {
    const r = refusing();
    const { host, client } = await connected({ wrapClientLink: r.wrap });
    client.session.send(chat('vorher'));
    await waitFor(() => texts(host).includes('vorher'));
    r.refuse(1, true);
    for (let i = 0; i < 4; i++) client.session.send(chat('stau-' + i));
    await sleep(3 * baseCfg.heartbeatMs);
    expect(r.refused.length).toBeGreaterThan(0);
    expect(texts(host)).toEqual(['vorher']); // the gap holds everything back
    r.refuse(1, false);
    client.session.send(chat('danach'));
    await waitFor(() => texts(host).length === 6, 1500, 'retransmitted');
    expect(texts(host)).toEqual(['vorher', 'stau-0', 'stau-1', 'stau-2', 'stau-3', 'danach']);
    await sleep(150);
    expect(texts(host)).toHaveLength(6); // retransmissions were not delivered twice
    expect(client.disconnected).toEqual([]);
    expect(host.disconnected).toEqual([]);
    expect(internals(client.session).linkGen).toBe(1);
    // the other direction was never affected
    host.session.send(chat('vom-host'));
    await waitFor(() => texts(client).includes('vom-host'));
  });

  it('a reliable channel that keeps refusing is given up: fresh connection, same session, every message exactly once', async () => {
    const r = refusing();
    const { host, client } = await connected({ wrapClientLink: r.wrap });
    r.refuse(1, true); // the first connection object never accepts a sequenced frame again
    for (let i = 0; i < 5; i++) client.session.send(chat('c-' + i));
    await waitFor(() => client.disconnected.length === 1, 2500, 'client gives the link up');
    expect(client.disconnected[0]).toEqual({ final: false, reason: 'zuverlässiger Kanal blockiert' });
    host.session.send(chat('h-während'));
    await waitFor(() => host.session.state.link === 'connected' && client.session.state.link === 'connected' && client.connected.includes(true), 4000, 'resumed on a new link');
    await waitFor(() => texts(host).length === 5 && texts(client).includes('h-während'), 1500, 'queues flushed');
    expect(texts(host)).toEqual(['c-0', 'c-1', 'c-2', 'c-3', 'c-4']);
    expect(texts(client)).toEqual(['h-während']);
    expect(internals(client.session).linkGen).toBeGreaterThan(1);
    expect(host.session.state.players[1]).toMatchObject({ name: 'Mira', connected: true });
    expect(host.disconnected.every((d) => !d.final)).toBe(true);
  });

  it('a listener that throws (UI bug) cannot stall the state machine: loss, reconnect and delivery still work', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { host, client, net } = await connected();
    for (const p of [host, client]) {
      p.session.on('state', () => {
        throw new Error('kaputter Zustands-Listener');
      });
      p.session.on('disconnected', () => {
        throw new Error('kaputter Listener');
      });
      p.session.on('message', () => {
        throw new Error('kaputter Nachrichten-Listener');
      });
    }
    net.blocked = true;
    await waitFor(() => host.session.state.link === 'reconnecting' && client.session.state.link === 'reconnecting', 2000, 'loss handled despite throwing listeners');
    client.session.send(chat('trotzdem'));
    net.blocked = false;
    await waitFor(() => host.session.state.link === 'connected' && client.session.state.link === 'connected', 3000, 'reconnected');
    await waitFor(() => texts(host).includes('trotzdem'), 1500);
    host.session.send(chat('und zurück'));
    await waitFor(() => texts(client).includes('und zurück'), 1500);
    expect(errors).toHaveBeenCalled();
  });

  // ───────────────────────────── page lifecycle ─────────────────────────────

  it('visibilitychange tells the partner (pause on/off) and pagehide says goodbye', async () => {
    const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
    const win = new EventTarget();
    const w = world();
    // only the client "has a page": the globals exist just while its session is constructed
    vi.stubGlobal('document', doc);
    vi.stubGlobal('window', win);
    const client = w.join();
    vi.unstubAllGlobals();
    await waitFor(() => w.host.session.state.link === 'connected' && client.session.state.link === 'connected', 3000);

    vi.stubGlobal('document', doc);
    doc.visibilityState = 'hidden';
    doc.dispatchEvent(new Event('visibilitychange'));
    await waitFor(() => w.host.messages.some((m) => m.m === 'pause' && m.on === true && m.reason === 'background'), 1000, 'pause on');
    doc.visibilityState = 'visible';
    doc.dispatchEvent(new Event('visibilitychange'));
    await waitFor(() => w.host.messages.some((m) => m.m === 'pause' && m.on === false), 1000, 'pause off');
    await sleep(baseTuning.probeMs + 100);
    expect(client.session.state.link).toBe('connected'); // the probe after becoming visible found the link alive
    vi.unstubAllGlobals();

    // back/forward cache: the page may come back → no goodbye
    win.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: true }));
    await sleep(30);
    expect(client.session.state.link).toBe('connected');
    // real unload
    win.dispatchEvent(new Event('pagehide'));
    await waitFor(() => w.host.disconnected.some((d) => d.final && d.reason === 'bye'), 1000, 'host learns immediately');
    expect(client.session.state.link).toBe('closed');
    expect(w.host.session.state.link).toBe('signaling');
  });
});
