/**
 * Recovery tests: situations in which a session used to get stuck or tore down a connection that was about to
 * work — WebRTC promises that never settle, slow ICE, a partner that is only in the background, a partner whose
 * page was killed. Scaffolding: helpers/sessionWorld.ts.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LobbyPlayer } from '../../src/net/api';
import type { LinkFactory, LinkLike } from '../../src/net/peerLink';
import { baseCfg, chat, internals, sessionWorlds, sleep, texts, waitFor } from './helpers/sessionWorld';

const never = <T>(): Promise<T> => new Promise<T>(() => undefined);

/** Apply `change` to the n-th link (1-based) a factory creates. */
function onLink(n: number, change: (link: LinkLike) => void): (make: LinkFactory) => LinkFactory {
  let created = 0;
  return (make) => (ice, h) => {
    const link = make(ice, h);
    if (++created === n) change(link);
    return link;
  };
}

describe('NetSession recovery', () => {
  const { world, connected, cleanup, skewClocks } = sessionWorlds();
  afterEach(cleanup);

  // ───────────────────────────── promises that never settle (specified for closed connections) ─────────────────

  it('host: an offer that never gets created (connection closed half-way) does not block later joins', async () => {
    const w = world({ wrapHostLink: onLink(1, (l) => (l.createOffer = () => never())) });
    const first = w.join('Erste');
    await waitFor(() => w.host.links.length === 1, 1000, 'offer started');
    first.session.close(); // 'bye' → the host drops the link while createOffer is still pending
    await waitFor(() => w.host.session.state.link === 'signaling', 1000, 'lobby open again');
    const second = w.join('Zweite');
    await waitFor(() => second.session.state.link === 'connected' && w.host.session.state.link === 'connected', 2000, 'second join works');
    expect(w.host.session.state.players[1]?.name).toBe('Zweite');
  });

  it('host: an offer that hangs on a live connection still runs into the timeout and reopens the lobby', async () => {
    // the guest is more patient than the host, so it is the host's own timeout that ends the attempt
    const w = world({ wrapHostLink: onLink(1, (l) => (l.createOffer = () => never())), tuning: { offerTimeoutMs: 8000 } });
    const c = w.join();
    await waitFor(() => w.host.session.state.link === 'connecting', 1000);
    await waitFor(() => w.host.session.state.link === 'signaling' && w.host.session.state.error === 'timeout', 4000, 'host gives up');
    await waitFor(() => c.session.state.link === 'failed', 1500, 'client is told');
    const again = w.join('Mira');
    await waitFor(() => again.session.state.link === 'connected', 2000, 'next join works');
  });

  it('client: a reconnect offer whose answer never gets created does not block the next offer', async () => {
    const { host, client } = await connected({
      wrapClientLink: onLink(2, (l) => (l.acceptOffer = () => never())), // the first reconnect attempt hangs
      cfg: { reconnectWindowMs: 5000 },
      tuning: { freshLinkMs: 200, offerSpacingMs: 100, resumeRepeatMs: 100 },
    });
    client.session.send(chat('vorher'));
    client.session.debugAbortLink();
    client.session.send(chat('währenddessen'));
    await waitFor(() => client.connected.includes(true) && host.session.state.link === 'connected', 4000, 'resumed by a later offer');
    expect(internals(client.session).linkGen).toBeGreaterThanOrEqual(3);
    await waitFor(() => texts(host).length === 2, 1500);
    expect(texts(host)).toEqual(['vorher', 'währenddessen']);
  });

  // ───────────────────────────── slow ICE ─────────────────────────────

  it('a new connection whose ICE needs longer than the resume interval is left alone until it stands', async () => {
    const { host, client, net, wire } = await connected({
      cfg: { reconnectWindowMs: 6000 },
      tuning: { freshLinkMs: 4000, offerSpacingMs: 60, resumeRepeatMs: 40, iceTimeoutMs: 4000 },
    });
    net.blocked = true; // connectivity checks do not get through yet
    client.session.debugAbortLink();
    await waitFor(() => host.links.length === 2, 1500, 'fresh connection started');
    const requests = wire.sent('client', 'join').length;
    await sleep(700); // many resume requests later …
    expect(wire.sent('client', 'join').length).toBeGreaterThan(requests + 5);
    expect(host.links.length).toBe(2); // … it is still the same connection
    net.blocked = false;
    await waitFor(() => host.session.state.link === 'connected' && client.session.state.link === 'connected', 1000, 'ICE finished');
    expect(internals(host.session).linkGen).toBe(2);
  });

  // ───────────────────────────── partner in the background / killed ─────────────────────────────

  it('a partner in the background keeps its connection: nothing is torn down, its first packet resumes the session', async () => {
    const { host, client, net, wire } = await connected({
      cfg: { reconnectWindowMs: 6000 },
      tuning: { iceRestartGraceMs: 80, freshLinkMs: 80, offerSpacingMs: 80 },
    });
    const c = client.session as unknown as { sendControl(m: unknown): boolean };
    c.sendControl({ m: 'pause', on: true, reason: 'background' });
    await waitFor(() => host.messages.some((m) => m.m === 'pause' && m.on), 1000);
    // the page is frozen: nothing from it arrives any more, neither packets nor signaling
    net.blocked = true;
    wire.rule = (from) => (from === 'client' ? 'drop' : 'pass');
    await waitFor(() => host.session.state.link === 'reconnecting', 1500, 'host notices the silence');
    host.session.send(chat('für später'));
    await sleep(700);
    expect(host.links).toHaveLength(1);
    expect(net.iceRestarts).toBe(0);
    expect(host.links[0]!.alive).toBe(true);
    net.blocked = false;
    await waitFor(() => host.session.state.link === 'connected' && client.session.state.link === 'connected', 1000, 'healed in place');
    expect(internals(host.session).linkGen).toBe(1);
    await waitFor(() => texts(client).includes('für später'), 1000);
    expect(texts(client)).toEqual(['für später']);
  });

  it('a partner in the background whose connection died meanwhile gets a new one as soon as it asks', async () => {
    const { host, client, net, wire } = await connected({
      cfg: { reconnectWindowMs: 6000 },
      tuning: { iceRestartGraceMs: 200, freshLinkMs: 600, offerSpacingMs: 80, resumeRepeatMs: 80 },
    });
    const c = client.session as unknown as { sendControl(m: unknown): boolean };
    c.sendControl({ m: 'pause', on: true, reason: 'background' });
    await waitFor(() => host.messages.some((m) => m.m === 'pause' && m.on), 1000);
    net.blocked = true;
    wire.rule = (from) => (from === 'client' ? 'drop' : 'pass');
    await waitFor(() => host.session.state.link === 'reconnecting' && client.session.state.link === 'reconnecting', 1500);
    await sleep(200);
    expect(host.links).toHaveLength(1);
    // back in the foreground, but the old connection object is gone
    wire.rule = () => 'pass';
    client.session.debugAbortLink();
    net.blocked = false;
    await waitFor(() => host.session.state.link === 'connected' && client.session.state.link === 'connected', 2500, 'resumed on a new connection');
    expect(host.connected).toEqual([false, true]);
    expect(host.session.state.players[1]).toMatchObject({ name: 'Mira', connected: true });
  });

  it('a page that was killed without goodbye can rejoin at once: no "lobby full" before the heartbeat timeout', async () => {
    let mute = false;
    const w = await connected({
      cfg: { timeoutMs: 1500, reconnectWindowMs: 6000 },
      tuning: { offerTimeoutMs: 4000 },
      wrapClientLink: onLink(1, (l) => {
        const text = l.sendReliable.bind(l);
        const bin = l.sendBinary.bind(l);
        l.sendReliable = (t) => mute || text(t);
        l.sendBinary = (d) => mute || bin(d);
      }),
    });
    const dead = internals(w.client.session).peerId;
    mute = true; // the old page is gone: no packet, no signaling message, no goodbye
    w.wire.rule = (from, msg) => (from === 'client' && msg.peer.startsWith(dead) ? 'drop' : 'pass');
    await sleep(3 * baseCfg.heartbeatMs);
    expect(w.host.session.state.link).toBe('connected'); // the host has not noticed anything yet
    const back = w.join('Mira');
    await waitFor(() => back.session.state.link === 'connected' || back.session.state.link === 'failed', 4000, 'rejoin concluded');
    expect(back.session.state.error).toBeNull();
    expect(back.session.state.link).toBe('connected');
    expect(w.host.disconnected.at(-1)).toEqual({ final: true, reason: 'replaced' });
    expect(w.host.session.state.players[1]).toMatchObject({ name: 'Mira', connected: true });
  });

  // ───────────────────────────── state after the recovery ─────────────────────────────

  it('the outage does not depress the quality display after the session is back', async () => {
    const { host, client, net } = await connected();
    await sleep(6 * baseCfg.heartbeatMs);
    net.blocked = true;
    await waitFor(() => host.session.state.link === 'reconnecting' && client.session.state.link === 'reconnecting', 2000);
    await sleep(6 * baseCfg.heartbeatMs); // heartbeats sent into the void
    net.blocked = false;
    await waitFor(() => host.session.state.link === 'connected' && client.session.state.link === 'connected', 3000);
    await sleep(4 * baseCfg.heartbeatMs);
    expect((await host.session.testConnection()).loss).toBe(0);
    expect((await client.session.testConnection()).loss).toBe(0);
  });

  it('serverless mode: a running code exchange keeps the reconnect window open', async () => {
    const w = await connected({ cfg: { reconnectWindowMs: 400 }, tuning: { manualAnswerWaitMs: 1500 } });
    // same sessions, but without any signaling service (as in NetFactory.manual)
    for (const s of [w.host.session, w.client.session]) (s as unknown as { signaling: unknown }).signaling = null;
    const driver = w.host.session.manualDriver();
    w.client.session.debugAbortLink();
    await waitFor(() => w.host.session.state.link === 'reconnecting', 1500);
    await driver.createOffer().catch(() => undefined); // the fake SDP cannot be packed; the exchange has begun
    await sleep(700); // longer than the window: people are still scanning
    expect(w.host.session.state.link).toBe('reconnecting');
    expect(w.host.disconnected.some((d) => d.final)).toBe(false);
    await waitFor(() => w.host.disconnected.some((d) => d.final), 2500, 'but not forever');
  });

  it('client: a malformed player list from the wire never reaches the UI state', async () => {
    const { host, client } = await connected();
    const evil = [{ name: { a: 1 }, classId: 7, level: 'x', ready: 'yes', connected: 1, isHost: false }, 'nobody', 3] as unknown as [LobbyPlayer, LobbyPlayer];
    host.session.send({ m: 'lobby', players: evil });
    await waitFor(() => client.messages.some((m) => m.m === 'lobby' && (m.players as unknown[]).length === 3), 1000);
    expect(client.session.state.players).toEqual([{ name: 'Spieler 1', classId: null, level: 1, ready: false, connected: false, isHost: true }, null]);
  });

  it('a freeze of the own page neither falsifies the round trip time nor tells the partner anything about the background', async () => {
    const jump = skewClocks();
    let frozen = false;
    const held: ArrayBuffer[] = [];
    const { host, client } = await connected();
    // pongs that are already on their way while the page is frozen are processed right after it
    client.session.debugImpairInbound((data, deliver) => {
      if (frozen) held.push(data);
      else deliver(data);
    });
    await sleep(3 * baseCfg.heartbeatMs);
    frozen = true;
    await sleep(2 * baseCfg.heartbeatMs);
    jump(19000); // level loading, 19 s of blocked main thread
    client.session.debugImpairInbound((data, deliver) => {
      for (const h of held.splice(0)) deliver(h);
      deliver(data);
    });
    await waitFor(() => client.session.state.log.join().includes('angehalten'), 1000, 'freeze noticed');
    await sleep(4 * baseCfg.heartbeatMs);
    const stats = await client.session.testConnection();
    expect(stats.rtt).toBeLessThan(200);
    expect(stats.quality).toBeGreaterThanOrEqual(2);
    expect(host.messages.filter((m) => m.m === 'pause')).toEqual([]);
    expect(client.messages.filter((m) => m.m === 'pause')).toEqual([]);
    expect(client.session.state.link).toBe('connected');
  });

  it('coming back while the connection is down: the partner gets the all-clear once it is up again', async () => {
    const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
    const w = world({ cfg: { reconnectWindowMs: 6000 } });
    vi.stubGlobal('document', doc); // only the client "has a page": the global exists just while it is constructed
    const client = w.join();
    vi.unstubAllGlobals();
    await waitFor(() => w.host.session.state.link === 'connected' && client.session.state.link === 'connected', 3000);
    const pauses = (): boolean[] => w.host.messages.filter((m) => m.m === 'pause').map((m) => (m as { on: boolean }).on);
    const show = (state: string): void => {
      vi.stubGlobal('document', doc);
      doc.visibilityState = state;
      doc.dispatchEvent(new Event('visibilitychange'));
      vi.unstubAllGlobals();
    };
    show('hidden');
    await waitFor(() => pauses().length === 1, 1000);
    w.net.blocked = true;
    w.wire.rule = () => 'drop';
    await waitFor(() => client.session.state.link === 'reconnecting', 2000);
    show('visible');
    await sleep(50);
    expect(pauses()).toEqual([true]);
    w.wire.rule = () => 'pass';
    w.net.blocked = false;
    await waitFor(() => w.host.session.state.link === 'connected' && client.session.state.link === 'connected', 3000);
    await waitFor(() => pauses().length === 2, 1000, 'all-clear');
    expect(pauses()).toEqual([true, false]);
  });
});
