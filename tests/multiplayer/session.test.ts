/**
 * Session state machine tests: real NetFactory, real local (BroadcastChannel) signaling, real reliable layer and
 * heartbeats — only the WebRTC transport is replaced by the in-memory FakeLink (see helpers/fakeLink.ts).
 * Real RTCPeerConnection behaviour is verified by tests/e2e/net/*.mjs in Chromium.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { BinTag, type LobbyState, type NetConfig, type NetMessage, type NetSession } from '../../src/net/api';
import { DEFAULT_NET_CONFIG, mergeNetConfig, type NetTuning } from '../../src/net/config';
import { LobbyFailure } from '../../src/net/errors';
import { createNetFactory, type NetFactoryEx } from '../../src/net/factory';
import type { ExpeditionSetup } from '../../src/sim/api';
import { FakeNet } from './helpers/fakeLink';

const cfg: NetConfig = { ...mergeNetConfig(DEFAULT_NET_CONFIG, null), heartbeatMs: 40, timeoutMs: 300, reconnectWindowMs: 1500, lobbyTtl: 60 };
const tuning: Partial<NetTuning> = { joinRetryMs: 200, offerTimeoutMs: 1500, confirmTimeoutMs: 3000, iceTimeoutMs: 1500, helloTimeoutMs: 800, statsMs: 100, clockSkewMs: 0 };

function waitFor(cond: () => boolean, timeoutMs = 4000, what = 'condition'): Promise<void> {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tick = (): void => {
      if (cond()) resolve();
      else if (Date.now() - start > timeoutMs) reject(new Error(`timeout waiting for ${what}`));
      else setTimeout(tick, 5);
    };
    tick();
  });
}
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

interface Probe {
  session: NetSession;
  messages: NetMessage[];
  binary: number[][];
  connected: boolean[];
  disconnected: { final: boolean; reason: string }[];
  states: string[];
}

function probe(session: NetSession): Probe {
  const p: Probe = { session, messages: [], binary: [], connected: [], disconnected: [], states: [] };
  session.on('message', (m) => p.messages.push(m));
  session.on('binary', (b) => p.binary.push(Array.from(new Uint8Array(b))));
  session.on('connected', (c) => p.connected.push(c.resumed));
  session.on('disconnected', (d) => p.disconnected.push(d));
  session.on('state', (s: LobbyState) => {
    if (p.states[p.states.length - 1] !== s.link) p.states.push(s.link);
  });
  return p;
}

const chat = (text: string): NetMessage => ({ m: 'chat', text });
const texts = (p: Probe): string[] => p.messages.filter((m) => m.m === 'chat').map((m) => (m as { text: string }).text);

describe('NetSession (fake transport, local signaling)', () => {
  const sessions: NetSession[] = [];
  const nets: FakeNet[] = [];

  function world(over: { hostBuild?: string; clientBuild?: string; clientContent?: string; cfg?: Partial<NetConfig> } = {}) {
    const net = new FakeNet();
    nets.push(net);
    const c = { ...cfg, ...over.cfg };
    const hostFactory = createNetFactory(c, { build: over.hostBuild ?? 'b1', content: 'c1', baseUrl: 'https://game.test/app/', tuning, createLink: net.createLink });
    const clientFactory = createNetFactory(c, { build: over.clientBuild ?? 'b1', content: over.clientContent ?? 'c1', tuning, createLink: net.createLink });
    return { net, hostFactory, clientFactory };
  }

  async function connect(w: { hostFactory: NetFactoryEx; clientFactory: NetFactoryEx }, clientName = 'Mira') {
    const host = probe(await w.hostFactory.host({ name: 'Brannok', signaling: 'local' }));
    sessions.push(host.session);
    const ticket = w.clientFactory.parseTicket(host.session.state.joinUrl!)!;
    const client = probe(await w.clientFactory.join({ name: clientName, ticket, signaling: 'local' }));
    sessions.push(client.session);
    await waitFor(() => host.session.state.link === 'connected' && client.session.state.link === 'connected', 3000, 'both connected');
    return { host, client, ticket };
  }

  afterEach(async () => {
    for (const s of sessions.splice(0)) s.close();
    nets.splice(0);
    await sleep(20);
  });

  it('host creates a lobby with ticket and join URL; client joins via the URL', async () => {
    const w = world();
    const { host, client, ticket } = await connect(w);
    const hs = host.session.state;
    expect(hs.role).toBe('host');
    expect(hs.signaling).toBe('local');
    expect(hs.ticket!.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(hs.ticket!.expires).toBeGreaterThan(Date.now());
    expect(hs.joinUrl).toBe(`https://game.test/app/?j=${hs.ticket!.code}.${hs.ticket!.secret}`);
    expect(ticket.secret).toBe(hs.ticket!.secret);
    expect(host.connected).toEqual([false]);
    expect(client.connected).toEqual([false]);
    expect(host.states).toContain('connecting');
    expect(client.states.slice(-2)).toEqual(['connecting', 'connected']);
    expect(hs.pendingJoin).toBeNull();
    expect(hs.error).toBeNull();
    // lobby players are known on both sides
    await waitFor(() => client.session.state.players[0] !== null);
    expect(hs.players[0]).toMatchObject({ name: 'Brannok', isHost: true, connected: true });
    expect(hs.players[1]).toMatchObject({ name: 'Mira', isHost: false, connected: true, ready: false });
    expect(client.session.state.players[0]).toMatchObject({ name: 'Brannok', isHost: true });
    expect(client.session.state.players[1]).toMatchObject({ name: 'Mira', isHost: false });
    // German diagnostics log
    expect(hs.log.join('\n')).toMatch(/Lobby erstellt – Code [A-Z0-9]{3}-[A-Z0-9]{3}/);
    expect(hs.log.join('\n')).toContain('„Mira“ ist beigetreten.');
    expect(client.session.state.log.join('\n')).toContain('Verbindung steht.');
  });

  it('syncs class / level / ready through lobbySet and lobby', async () => {
    const w = world();
    const { host, client } = await connect(w);
    client.session.send({ m: 'lobbySet', classId: 'arkanistin', level: 12, ready: true, name: 'Mira' });
    host.session.send({ m: 'lobbySet', classId: 'paladin', level: 30, ready: false, name: 'Brannok' });
    await waitFor(() => host.session.state.players[1]?.classId === 'arkanistin' && client.session.state.players[0]?.classId === 'paladin');
    for (const s of [host.session.state, client.session.state]) {
      expect(s.players[0]).toMatchObject({ classId: 'paladin', level: 30, ready: false, isHost: true });
      expect(s.players[1]).toMatchObject({ classId: 'arkanistin', level: 12, ready: true, isHost: false });
    }
    // class chosen before the connection exists is transmitted once the link is up
    const w2 = world();
    const host2 = probe(await w2.hostFactory.host({ name: 'H', signaling: 'local' }));
    sessions.push(host2.session);
    host2.session.send({ m: 'lobbySet', classId: 'schatten', level: 5, ready: true, name: 'H' });
    const client2 = probe(await w2.clientFactory.join({ name: 'C', ticket: w2.clientFactory.parseTicket(host2.session.state.joinUrl!)!, signaling: 'local' }));
    sessions.push(client2.session);
    client2.session.send({ m: 'lobbySet', classId: 'druidin', level: 7, ready: true, name: 'C' });
    await waitFor(() => host2.session.state.players[1]?.classId === 'druidin' && client2.session.state.players[0]?.classId === 'schatten', 3000, 'pre-connection lobby state');
  });

  it('exchanges reliable messages in order and binary datagrams; heartbeats stay internal', async () => {
    const w = world();
    const { host, client } = await connect(w);
    for (let i = 0; i < 50; i++) host.session.send(chat(`h${i}`));
    for (let i = 0; i < 50; i++) client.session.send(chat(`c${i}`));
    const setup: ExpeditionSetup = { regionId: 'fluesterwald', expeditionId: 'fw_exp1', difficulty: 'wanderer', modifiers: [], seed: 7, ngPlus: false };
    client.session.send({ m: 'startExpedition', setup });
    expect(host.session.canSendBinary()).toBe(true);
    host.session.sendBinary(new Uint8Array([BinTag.Snapshot, 1, 2, 3]));
    client.session.sendBinary(new Uint8Array([BinTag.Input, 9]).buffer);
    await waitFor(() => texts(client).length === 50 && texts(host).length === 50 && host.binary.length === 1 && client.binary.length === 1);
    expect(texts(client)).toEqual(Array.from({ length: 50 }, (_, i) => `h${i}`));
    expect(texts(host)).toEqual(Array.from({ length: 50 }, (_, i) => `c${i}`));
    expect(host.messages.find((m) => m.m === 'startExpedition')).toEqual({ m: 'startExpedition', setup });
    expect(client.binary[0]).toEqual([BinTag.Snapshot, 1, 2, 3]);
    expect(host.binary[0]).toEqual([BinTag.Input, 9]);
    await sleep(200); // several heartbeats
    for (const p of [host, client]) {
      expect(p.messages.some((m) => m.m === 'ping' || m.m === 'pong' || m.m === 'hello' || m.m === 'welcome')).toBe(false);
      expect(p.binary.every((b) => b[0] !== BinTag.Ping && b[0] !== BinTag.Pong)).toBe(true);
      expect(p.session.state.stats).not.toBeNull();
      expect(p.session.state.stats!.quality).toBeGreaterThanOrEqual(3);
      expect(p.session.state.stats!.route).toBe('host');
      expect(p.session.state.stats!.loss).toBe(0);
    }
  });

  it('transfers large reliable messages (fragmentation)', async () => {
    const w = world();
    const { host, client } = await connect(w);
    const big = 'Größe äöü 😀 '.repeat(6000);
    host.session.send(chat(big));
    host.session.send(chat('after'));
    await waitFor(() => texts(client).length === 2);
    expect(texts(client)[0]).toBe(big);
    expect(texts(client)[1]).toBe('after');
  });

  it('measures the connection on request (testConnection)', async () => {
    const w = world();
    const { host, client } = await connect(w);
    const stats = await client.session.testConnection();
    expect(stats.quality).toBeGreaterThanOrEqual(3);
    expect(stats.rtt).toBeGreaterThanOrEqual(0);
    expect(stats.rtt).toBeLessThan(100);
    expect(stats.route).toBe('host');
    expect(client.session.state.log.some((l) => /Verbindungstest: zuverlässiger Kanal 5\/5, Echtzeitkanal 5\/5/.test(l))).toBe(true);
    host.session.close();
    await waitFor(() => client.session.state.link === 'closed');
    const dead = await client.session.testConnection();
    expect(dead.quality).toBe(0);
  });

  it('typed code needs the host to confirm; accept connects', async () => {
    const w = world();
    const host = probe(await w.hostFactory.host({ name: 'H', signaling: 'local' }));
    sessions.push(host.session);
    const typed = w.clientFactory.parseTicket(host.session.state.ticket!.code.toLowerCase())!;
    expect(typed.secret).toBeUndefined();
    const client = probe(await w.clientFactory.join({ name: 'Tippse', ticket: typed, signaling: 'local' }));
    sessions.push(client.session);
    await waitFor(() => host.session.state.pendingJoin !== null);
    expect(host.session.state.pendingJoin).toEqual({ name: 'Tippse' });
    expect(host.session.state.link).toBe('signaling');
    await sleep(450); // repeated join requests must not disturb the pending state
    expect(client.session.state.link).toBe('signaling');
    host.session.confirmJoin(true);
    expect(host.session.state.pendingJoin).toBeNull();
    await waitFor(() => host.session.state.link === 'connected' && client.session.state.link === 'connected');
  });

  it('typed code: declined by the host → rejected', async () => {
    const w = world();
    const host = probe(await w.hostFactory.host({ name: 'H', signaling: 'local' }));
    sessions.push(host.session);
    const client = probe(await w.clientFactory.join({ name: 'X', ticket: { code: host.session.state.ticket!.code }, signaling: 'local' }));
    sessions.push(client.session);
    await waitFor(() => host.session.state.pendingJoin !== null);
    host.session.confirmJoin(false);
    await waitFor(() => client.session.state.link === 'failed');
    expect(client.session.state.error).toBe('rejected');
    expect(host.session.state.link).toBe('signaling');
    expect(host.session.state.players[1]).toBeNull();
  });

  it('rejects a different build (version_mismatch) and a different content version', async () => {
    const w = world({ clientBuild: 'b2' });
    const host = probe(await w.hostFactory.host({ name: 'H', signaling: 'local' }));
    sessions.push(host.session);
    const ticket = w.clientFactory.parseTicket(host.session.state.joinUrl!)!;
    const client = probe(await w.clientFactory.join({ name: 'Alt', ticket, signaling: 'local' }));
    sessions.push(client.session);
    await waitFor(() => client.session.state.link === 'failed');
    expect(client.session.state.error).toBe('version_mismatch');
    expect(host.session.state.link).toBe('signaling');
    expect(host.connected).toEqual([]);

    // same build, different content hash → rejected in the hello handshake over the data channel
    const w2 = world({ clientContent: 'c2' });
    const host2 = probe(await w2.hostFactory.host({ name: 'H', signaling: 'local' }));
    sessions.push(host2.session);
    const client2 = probe(await w2.clientFactory.join({ name: 'Mod', ticket: w2.clientFactory.parseTicket(host2.session.state.joinUrl!)!, signaling: 'local' }));
    sessions.push(client2.session);
    await waitFor(() => client2.session.state.link === 'failed');
    expect(client2.session.state.error).toBe('version_mismatch');
    await waitFor(() => host2.session.state.link === 'signaling');
    expect(host2.session.state.error).toBe('version_mismatch');
    expect(host2.connected).toEqual([]);
    expect(host2.session.state.players[1]).toBeNull();
  });

  it('a third player gets lobby_full', async () => {
    const w = world();
    const { host, ticket } = await connect(w);
    const third = probe(await w.clientFactory.join({ name: 'Dritter', ticket, signaling: 'local' }));
    sessions.push(third.session);
    await waitFor(() => third.session.state.link === 'failed');
    expect(third.session.state.error).toBe('lobby_full');
    expect(host.session.state.link).toBe('connected');
    expect(host.session.state.players[1]!.name).toBe('Mira');
  });

  it('wrong code → invalid_code, expired lobby → expired, bad ticket → invalid_code', async () => {
    const w = world({ cfg: { lobbyTtl: 0.05 } });
    const host = probe(await w.hostFactory.host({ name: 'H', signaling: 'local' }));
    sessions.push(host.session);
    const wrong = await w.clientFactory.join({ name: 'X', ticket: { code: 'ZZZZZZ' === host.session.state.ticket!.code ? 'YYYYYY' : 'ZZZZZZ' }, signaling: 'local' }).catch((e: unknown) => e);
    expect(wrong).toBeInstanceOf(LobbyFailure);
    expect((wrong as LobbyFailure).code).toBe('invalid_code');
    const bad = await w.clientFactory.join({ name: 'X', ticket: { code: 'not a code' }, signaling: 'local' }).catch((e: unknown) => e);
    expect((bad as LobbyFailure).code).toBe('invalid_code');
    await sleep(120); // ttl of 50 ms elapsed
    const expired = await w.clientFactory.join({ name: 'X', ticket: w.clientFactory.parseTicket(host.session.state.joinUrl!)!, signaling: 'local' }).catch((e: unknown) => e);
    expect((expired as LobbyFailure).code).toBe('expired');
    expect((expired as LobbyFailure).text).toContain('abgelaufen');
  });

  it('the host itself rejects late joins with expired (client clock cannot be trusted)', async () => {
    const net = new FakeNet();
    nets.push(net);
    const c = { ...cfg, lobbyTtl: 0.05 };
    const hostFactory = createNetFactory(c, { build: 'b1', content: 'c1', tuning, createLink: net.createLink });
    // this client tolerates a large clock difference, so it only learns about the expiry from the host
    const clientFactory = createNetFactory(c, { build: 'b1', content: 'c1', tuning: { ...tuning, clockSkewMs: 60000 }, createLink: net.createLink });
    const host = probe(await hostFactory.host({ name: 'H', signaling: 'local' }));
    sessions.push(host.session);
    await sleep(120);
    const client = probe(await clientFactory.join({ name: 'Spät', ticket: clientFactory.parseTicket(host.session.state.joinUrl!)!, signaling: 'local' }));
    sessions.push(client.session);
    await waitFor(() => client.session.state.link === 'failed');
    expect(client.session.state.error).toBe('expired');
  });

  it('survives a network drop: reconnecting → ICE restart → connected {resumed}, queued messages arrive once', async () => {
    const w = world();
    const { host, client } = await connect(w);
    host.session.send(chat('before'));
    await waitFor(() => texts(client).length === 1);
    w.net.blocked = true;
    await waitFor(() => host.session.state.link === 'reconnecting' && client.session.state.link === 'reconnecting', 2000, 'both reconnecting');
    expect(host.disconnected).toEqual([{ final: false, reason: expect.any(String) }]);
    expect(client.disconnected).toHaveLength(1);
    expect(host.session.state.players[1]!.connected).toBe(false);
    expect(host.session.state.stats!.quality).toBe(0);
    expect(host.session.canSendBinary()).toBe(false);
    // messages sent while down are queued on both sides
    for (let i = 0; i < 5; i++) host.session.send(chat(`h-down-${i}`));
    for (let i = 0; i < 5; i++) client.session.send(chat(`c-down-${i}`));
    host.session.sendBinary(new Uint8Array([BinTag.Snapshot, 7])); // silently dropped
    await sleep(150);
    expect(texts(client)).toEqual(['before']);
    w.net.blocked = false;
    await waitFor(() => host.session.state.link === 'connected' && client.session.state.link === 'connected', 3000, 'both back');
    await waitFor(() => texts(client).length === 6 && texts(host).length === 5);
    await sleep(200);
    expect(texts(client)).toEqual(['before', 'h-down-0', 'h-down-1', 'h-down-2', 'h-down-3', 'h-down-4']);
    expect(texts(host)).toEqual(['c-down-0', 'c-down-1', 'c-down-2', 'c-down-3', 'c-down-4']);
    expect(host.connected).toEqual([false, true]);
    expect(client.connected).toEqual([false, true]);
    expect(client.binary).toEqual([]);
    expect(host.session.state.players[1]!.connected).toBe(true);
    expect(w.net.iceRestarts).toBeGreaterThanOrEqual(1);
    expect(host.session.state.log.join('\n')).toContain('ICE-Neustart');
    expect(host.session.state.log.join('\n')).toContain('Verbindung wiederhergestellt');
    // and the link keeps working
    client.session.send(chat('after'));
    await waitFor(() => texts(host).includes('after'));
  });

  it('re-signals with the resume token when the connection object is gone (new link, same session)', async () => {
    const w = world();
    const { host, client } = await connect(w);
    const linksBefore = w.net.created;
    client.session.send(chat('c1'));
    await waitFor(() => texts(host).length === 1);
    // the path is down AND the client's connection object dies → an ICE restart cannot help
    w.net.blocked = true;
    (client.session as unknown as { debugAbortLink(): void }).debugAbortLink();
    await waitFor(() => host.session.state.link === 'reconnecting' && client.session.state.link === 'reconnecting', 2000, 'both notice');
    host.session.send(chat('queued-h'));
    client.session.send(chat('queued-c'));
    await sleep(100);
    w.net.blocked = false;
    await waitFor(() => host.session.state.link === 'connected' && client.session.state.link === 'connected', 4000, 'resumed');
    await waitFor(() => texts(client).includes('queued-h') && texts(host).includes('queued-c'));
    await sleep(150);
    expect(texts(host)).toEqual(['c1', 'queued-c']);
    expect(texts(client)).toEqual(['queued-h']);
    expect(w.net.created).toBeGreaterThan(linksBefore);
    expect(host.connected).toEqual([false, true]);
    expect(client.connected).toEqual([false, true]);
    expect(host.disconnected.every((d) => !d.final)).toBe(true);
    // same partner, no new lobby entry
    expect(host.session.state.players[1]).toMatchObject({ name: 'Mira', connected: true });
  });

  it('same for a killed connection on the host side', async () => {
    const w = world();
    const { host, client } = await connect(w);
    (host.session as unknown as { debugAbortLink(): void }).debugAbortLink();
    await waitFor(() => client.session.state.link === 'reconnecting', 2000, 'client notices');
    client.session.send(chat('while-down'));
    await waitFor(() => host.session.state.link === 'connected' && client.session.state.link === 'connected' && host.connected.length === 2, 5000, 'resumed');
    await waitFor(() => texts(host).includes('while-down'));
    expect(client.connected).toEqual([false, true]);
  });

  it('gives up after the reconnect window: final disconnect, host lobby opens again, client closes', async () => {
    const w = world();
    const { host, client, ticket } = await connect(w);
    w.net.blocked = true;
    await waitFor(() => host.disconnected.some((d) => d.final) && client.disconnected.some((d) => d.final), 5000, 'final disconnect');
    expect(host.disconnected).toEqual([
      { final: false, reason: expect.any(String) },
      { final: true, reason: 'timeout' },
    ]);
    expect(client.session.state.link).toBe('closed');
    expect(client.session.state.error).toBe('timeout');
    expect(host.session.state.link).toBe('signaling');
    expect(host.session.state.players[1]).toBeNull();
    // messages are no longer queued for the lost partner
    host.session.send(chat('nobody'));
    w.net.blocked = false;
    // the lobby accepts a new partner with the same ticket; nothing of the old session leaks into the new one
    const again = probe(await w.clientFactory.join({ name: 'Neu', ticket, signaling: 'local' }));
    sessions.push(again.session);
    await waitFor(() => host.session.state.link === 'connected' && again.session.state.link === 'connected', 3000, 'new partner');
    host.session.send(chat('hello new'));
    await waitFor(() => texts(again).length === 1);
    expect(texts(again)).toEqual(['hello new']);
    expect(host.connected).toEqual([false, false]);
  });

  it('leaving on purpose: client bye reopens the lobby, host bye closes the client', async () => {
    const w = world();
    const { host, client } = await connect(w);
    client.session.close('leave');
    expect(client.session.state.link).toBe('closed');
    await waitFor(() => host.disconnected.length === 1);
    expect(host.disconnected[0]).toEqual({ final: true, reason: 'bye' });
    expect(host.session.state.link).toBe('signaling');
    expect(host.session.state.players[1]).toBeNull();

    const w2 = world();
    const second = await connect(w2);
    second.host.session.close();
    await waitFor(() => second.client.session.state.link === 'closed');
    expect(second.client.session.state.error).toBe('closed_by_host');
    expect(second.client.disconnected).toEqual([{ final: true, reason: 'bye' }]);
    // closed sessions ignore further calls
    second.client.session.send(chat('x'));
    second.client.session.sendBinary(new Uint8Array(1));
    second.client.session.close();
    expect(second.client.session.canSendBinary()).toBe(false);
  });

  it('host closing the lobby before anyone connected: later joins get invalid_code, waiting client gets closed_by_host', async () => {
    const w = world();
    const host = probe(await w.hostFactory.host({ name: 'H', signaling: 'local' }));
    sessions.push(host.session);
    const code = host.session.state.ticket!.code;
    const waiting = probe(await w.clientFactory.join({ name: 'Wartet', ticket: { code }, signaling: 'local' }));
    sessions.push(waiting.session);
    await waitFor(() => host.session.state.pendingJoin !== null);
    host.session.close();
    await waitFor(() => waiting.session.state.link === 'failed');
    expect(waiting.session.state.error).toBe('closed_by_host');
    const late = await w.clientFactory.join({ name: 'Zu spät', ticket: { code }, signaling: 'local' }).catch((e: unknown) => e);
    expect((late as LobbyFailure).code).toBe('invalid_code');
  });

  it('a reloaded client (new session object) replaces the partner the host is waiting for', async () => {
    const w = world();
    const { host, client, ticket } = await connect(w);
    host.session.send(chat('old-session'));
    await waitFor(() => texts(client).length === 1);
    // the client page "reloads": everything of the old session stops at once, no bye is sent
    (client.session as unknown as { shutdown(s: string): void }).shutdown('closed');
    await waitFor(() => host.session.state.link === 'reconnecting', 2000, 'host notices');
    host.session.send(chat('queued-for-old'));
    const reloaded = probe(await w.clientFactory.join({ name: 'Mira', ticket, signaling: 'local' }));
    sessions.push(reloaded.session);
    await waitFor(() => reloaded.session.state.link === 'connected', 4000, 'reloaded client connected');
    await waitFor(() => host.connected.length === 2);
    expect(host.disconnected.some((d) => d.final && d.reason === 'replaced')).toBe(true);
    expect(host.connected).toEqual([false, false]); // a NEW session, not a resume
    host.session.send(chat('new-session'));
    await waitFor(() => texts(reloaded).length === 1);
    expect(texts(reloaded)).toEqual(['new-session']); // nothing from the old queue
  });

  it('factory.manual / host with signaling "manual" are guarded', async () => {
    const w = world();
    await expect(w.hostFactory.host({ name: 'H', signaling: 'manual' })).rejects.toBeInstanceOf(LobbyFailure);
    const m = w.hostFactory.manual({ name: 'H', role: 'host' });
    sessions.push(m.session);
    expect(m.session.state).toMatchObject({ role: 'host', signaling: 'manual', link: 'idle', ticket: null, joinUrl: null });
    await expect(m.handshake.acceptOffer('RDO1.xxxx')).rejects.toBeInstanceOf(LobbyFailure); // wrong role
    const c = w.clientFactory.manual({ name: 'C', role: 'client' });
    sessions.push(c.session);
    const err = await c.handshake.acceptOffer('kein code').catch((e: unknown) => e);
    expect((err as LobbyFailure).code).toBe('invalid_code');
    expect(w.hostFactory.parseTicket('abc-def')).toEqual({ code: 'ABCDEF' });
  });
});
