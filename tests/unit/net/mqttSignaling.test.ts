import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SignalMsg } from '../../../src/net/api';
import { DEFAULT_TUNING, type NetTuning } from '../../../src/net/config';
import { LobbyFailure } from '../../../src/net/errors';
import { MqttClient } from '../../../src/net/signaling/mqttClient';
import { MqttSignaling } from '../../../src/net/signaling/mqttSignaling';
import type { SignalMeta } from '../../../src/net/signaling/types';
import { startBroker, waitFor, type TestBroker } from './helpers/broker';

const tuning: NetTuning = { ...DEFAULT_TUNING, pbkdf2Iterations: 1000, signalOpenMs: 3000, presenceWaitMs: 300 };
const SECRET = 'c2VjcmV0c2VjcmV0c2VjcmV0';

describe('MQTT signaling (local aedes brokers)', () => {
  let a: TestBroker;
  let b: TestBroker;
  const open: MqttSignaling[] = [];
  const make = (brokers: string[], secret: string | undefined, expires?: number, t: NetTuning = tuning): MqttSignaling => {
    const s = new MqttSignaling({ brokers, topicPrefix: 'rdetest', secret, expires, tuning: t });
    open.push(s);
    return s;
  };

  beforeEach(async () => {
    [a, b] = await Promise.all([startBroker(), startBroker()]);
  });
  afterEach(async () => {
    for (const s of open.splice(0)) s.close();
    await new Promise((r) => setTimeout(r, 30));
    await Promise.all([a.close(), b.close()]);
  });

  it('host and client exchange encrypted messages; topics hide the code; payloads are not readable', async () => {
    const host = make([a.url], SECRET, Date.now() + 60000);
    const client = make([a.url], SECRET);
    const hostGot: { msg: SignalMsg; meta: SignalMeta }[] = [];
    const clientGot: SignalMsg[] = [];
    host.onMessage((msg, meta) => hostGot.push({ msg, meta }));
    client.onMessage((msg) => clientGot.push(msg));
    await host.open('ABCDEF', 'host');
    await client.open('ABCDEF', 'client');
    expect(client.remoteExpiry).toBeGreaterThan(Date.now());

    client.send({ s: 'join', peer: 'peer1.0', name: 'Björn', build: 'b1' });
    await waitFor(() => hostGot.length === 1);
    expect(hostGot[0]!.msg).toEqual({ s: 'join', peer: 'peer1.0', name: 'Björn', build: 'b1' });
    expect(hostGot[0]!.meta.verified).toBe(true);
    host.send({ s: 'offer', peer: 'peer1.1', sdp: 'v=0 fake sdp' });
    host.send({ s: 'ice', peer: 'peer1.1', cand: null });
    await waitFor(() => clientGot.length === 2);
    expect(clientGot).toEqual([
      { s: 'offer', peer: 'peer1.1', sdp: 'v=0 fake sdp' },
      { s: 'ice', peer: 'peer1.1', cand: null },
    ]);

    // what the broker saw
    const topics = new Set(a.published.map((p) => p.topic));
    for (const t of topics) {
      expect(t).toMatch(/^rdetest\/[0-9a-f]{24}\/[pch]$/);
      expect(t.toUpperCase()).not.toContain('ABCDEF');
    }
    const signal = a.published.filter((p) => !p.topic.endsWith('/p'));
    expect(signal.length).toBe(3);
    for (const p of signal) {
      expect(p.text).not.toContain('join');
      expect(p.text).not.toContain('Björn');
      expect(p.text).not.toContain('sdp');
    }
  });

  it('typed-code joins use the code key and are flagged as unverified; replies use the same key', async () => {
    const host = make([a.url], SECRET, Date.now() + 60000);
    const client = make([a.url], undefined);
    const metas: boolean[] = [];
    const got: SignalMsg[] = [];
    host.onMessage((_m, meta) => metas.push(meta.verified));
    client.onMessage((m) => got.push(m));
    await host.open('ABCDEF', 'host');
    await client.open('ABCDEF', 'client');
    client.send({ s: 'join', peer: 'typed.0', name: 'x', build: 'b' });
    await waitFor(() => metas.length === 1);
    expect(metas[0]).toBe(false);
    host.send({ s: 'reject', peer: 'typed.0', reason: 'rejected' });
    await waitFor(() => got.length === 1);
    expect(got[0]).toEqual({ s: 'reject', peer: 'typed.0', reason: 'rejected' });
  });

  it('a client with the wrong secret cannot talk to the host', async () => {
    const host = make([a.url], SECRET, Date.now() + 60000);
    const client = make([a.url], 'b3RoZXJvdGhlcm90aGVyb3Ro');
    const got: SignalMsg[] = [];
    host.onMessage((m) => got.push(m));
    await host.open('ABCDEF', 'host');
    await client.open('ABCDEF', 'client'); // presence is found (same code) …
    client.send({ s: 'join', peer: 'evil.0', name: 'x', build: 'b' });
    await waitFor(() => a.published.some((p) => p.topic.endsWith('/c')));
    await new Promise((r) => setTimeout(r, 150));
    expect(got).toEqual([]); // … but nothing decrypts
  });

  it('rejects an unknown code with invalid_code', async () => {
    const host = make([a.url], SECRET, Date.now() + 60000);
    await host.open('ABCDEF', 'host');
    const client = make([a.url], SECRET);
    const err = await client.open('ZZZZZZ', 'client').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(LobbyFailure);
    expect((err as LobbyFailure).code).toBe('invalid_code');
  });

  it('rejects an expired lobby with expired', async () => {
    const host = make([a.url], SECRET, Date.now() - 10 * 60000);
    await host.open('ABCDEF', 'host');
    const client = make([a.url], SECRET);
    const err = await client.open('ABCDEF', 'client').catch((e: unknown) => e);
    expect((err as LobbyFailure).code).toBe('expired');
  });

  it('reports signaling_unreachable when no broker answers (host and client)', async () => {
    const dead = ['ws://127.0.0.1:9/mqtt', 'ws://127.0.0.1:10/mqtt'];
    const host = make(dead, SECRET, Date.now() + 60000);
    const e1 = await host.open('ABCDEF', 'host').catch((e: unknown) => e);
    expect((e1 as LobbyFailure).code).toBe('signaling_unreachable');
    expect((e1 as LobbyFailure).detail).toContain('127.0.0.1');
    const client = make(dead, SECRET);
    const e2 = await client.open('ABCDEF', 'client').catch((e: unknown) => e);
    expect((e2 as LobbyFailure).code).toBe('signaling_unreachable');
  });

  it('uses every broker that answers, publishes on all and de-duplicates', async () => {
    const urls = [a.url, 'ws://127.0.0.1:9/mqtt', b.url];
    const host = make(urls, SECRET, Date.now() + 60000);
    const client = make(urls, SECRET);
    const got: SignalMsg[] = [];
    host.onMessage((m) => got.push(m));
    await host.open('ABCDEF', 'host');
    await waitFor(() => host.readyCount === 2, 3000, 'host on both brokers');
    await client.open('ABCDEF', 'client');
    await waitFor(() => client.readyCount === 2, 3000, 'client on both brokers');
    expect(host.describe()).toContain('2 von 3');
    for (let i = 0; i < 5; i++) client.send({ s: 'join', peer: `p${i}.0`, name: 'n', build: 'b' });
    await waitFor(() => got.length >= 5);
    await new Promise((r) => setTimeout(r, 150));
    expect(got.map((m) => m.peer)).toEqual(['p0.0', 'p1.0', 'p2.0', 'p3.0', 'p4.0']); // once each, in order
    // both brokers carried every message
    expect(a.published.filter((p) => p.topic.endsWith('/c')).length).toBe(5);
    expect(b.published.filter((p) => p.topic.endsWith('/c')).length).toBe(5);
  });

  it('keeps working through the remaining broker when one dies', async () => {
    const host = make([a.url, b.url], SECRET, Date.now() + 60000);
    const client = make([a.url, b.url], SECRET);
    const got: SignalMsg[] = [];
    host.onMessage((m) => got.push(m));
    await host.open('ABCDEF', 'host');
    await client.open('ABCDEF', 'client');
    await waitFor(() => host.readyCount === 2 && client.readyCount === 2, 3000);
    await a.close();
    await waitFor(() => host.readyCount === 1 && client.readyCount === 1, 3000, 'broker loss noticed');
    client.send({ s: 'bye', peer: 'x.0' });
    await waitFor(() => got.length === 1);
    a = await startBroker(); // so afterEach can close it
  });

  it('clears the presence on close: later joins get invalid_code', async () => {
    const host = make([a.url], SECRET, Date.now() + 60000);
    await host.open('ABCDEF', 'host');
    host.close();
    await waitFor(() => a.published.filter((p) => p.topic.endsWith('/p')).length === 2, 2000, 'presence cleared');
    const client = make([a.url], SECRET);
    const err = await client.open('ABCDEF', 'client').catch((e: unknown) => e);
    expect((err as LobbyFailure).code).toBe('invalid_code');
  });

  it('clears the presence through the MQTT will when the host vanishes', async () => {
    const host = make([a.url], SECRET, Date.now() + 60000);
    await host.open('ABCDEF', 'host');
    a.kick();
    // the host reconnects by itself and republishes — close it first so only the will remains
    host.close();
    await new Promise((r) => setTimeout(r, 200));
    const client = make([a.url], SECRET);
    const err = await client.open('ABCDEF', 'client').catch((e: unknown) => e);
    expect((err as LobbyFailure).code).toBe('invalid_code');
  });

  it('flushes a final message sent right before close()', async () => {
    const host = make([a.url], SECRET, Date.now() + 60000);
    const client = make([a.url], SECRET);
    const got: SignalMsg[] = [];
    host.onMessage((m) => got.push(m));
    await host.open('ABCDEF', 'host');
    await client.open('ABCDEF', 'client');
    client.send({ s: 'bye', peer: 'x.3' });
    client.close();
    await waitFor(() => got.length === 1, 2000, 'bye delivered');
    expect(got[0]).toEqual({ s: 'bye', peer: 'x.3' });
  });

  it('updates the advertised expiry', async () => {
    const host = make([a.url], SECRET, Date.now() - 10 * 60000);
    await host.open('ABCDEF', 'host');
    host.setExpiry(Date.now() + 60000);
    await waitFor(() => a.published.filter((p) => p.topic.endsWith('/p')).length === 2);
    const client = make([a.url], SECRET);
    await client.open('ABCDEF', 'client');
    expect(client.remoteExpiry).toBeGreaterThan(Date.now());
  });
  // ───────────── presence must survive what real brokers and frozen phones do to it ─────────────

  it('host: a presence wiped behind its back (late will of an earlier connection, broker lost its retained messages) is published again', async () => {
    const host = make([a.url], SECRET, Date.now() + 60000);
    await host.open('ABCDEF', 'host');
    const presenceTopic = a.published.find((p) => p.topic.endsWith('/p'))!.topic;
    // somebody else's packet clears the retained presence — exactly what the broker does when it publishes the
    // will of a connection of ours that it only now found dead
    const other = new MqttClient({ url: a.url, reconnect: false });
    other.start();
    await waitFor(() => other.state === 'up', 2000, 'second connection');
    expect(other.publish(presenceTopic, new Uint8Array(0), true)).toBe(true);
    await waitFor(() => a.published.filter((p) => p.topic.endsWith('/p') && p.bytes > 0).length >= 2, 2000, 'presence published again');
    other.close();
    const client = make([a.url], SECRET);
    await client.open('ABCDEF', 'client'); // would be invalid_code without the repair
    expect(client.remoteExpiry).toBeGreaterThan(Date.now());
    // closing still clears it for good (no repair loop against our own farewell)
    host.close();
    await new Promise((r) => setTimeout(r, 500));
    const late = make([a.url], SECRET);
    const err = await late.open('ABCDEF', 'client').catch((e: unknown) => e);
    expect((err as LobbyFailure).code).toBe('invalid_code');
  });

  it('host: after its socket died silently the lobby stays joinable — also when the broker notices the dead connection only later', async () => {
    // A socket as iOS leaves it behind after freezing the page: nothing goes out, nothing is reported, and the
    // broker still believes the connection is alive (no close reaches it).
    const zombies: ZombieSocket[] = [];
    class ZombieSocket extends WebSocket {
      dead = false;
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        zombies.push(this);
      }
      override send(data: Parameters<WebSocket['send']>[0]): void {
        if (!this.dead) super.send(data);
      }
      override close(code?: number, reason?: string): void {
        if (!this.dead) super.close(code, reason);
      }
      reallyClose(): void {
        super.close();
      }
    }
    const ids: string[] = [];
    a.aedes.on('client', (c) => ids.push(c.id));
    const host = new MqttSignaling({ brokers: [a.url], topicPrefix: 'rdetest', secret: SECRET, expires: Date.now() + 60000, tuning, WebSocketCtor: ZombieSocket as unknown as typeof WebSocket });
    open.push(host);
    await host.open('ABCDEF', 'host');
    expect(zombies.length).toBe(1);
    zombies[0]!.dead = true;
    // page is back: the session nudges signaling; the dead socket is found by the unanswered ping
    const inner = (host as unknown as { brokers: { client: MqttClient }[] }).brokers[0]!.client;
    inner.kick(200);
    // (more than one new socket only if a connection attempt timed out on a busy machine)
    await waitFor(() => zombies.length >= 2 && zombies.at(-1)!.readyState === 1 && host.readyCount === 1, 10000, 'fresh socket ready');
    // same client id → the broker settles the old connection (and its will) when the new one connects
    expect(ids.length).toBeGreaterThanOrEqual(2);
    expect(new Set(ids).size).toBe(1);
    // whatever the broker does with the old connection later must not leave the lobby without presence
    zombies[0]!.reallyClose();
    await new Promise((r) => setTimeout(r, 600));
    const client = make([a.url], SECRET);
    await client.open('ABCDEF', 'client');
    expect(client.remoteExpiry).toBeGreaterThan(Date.now());
  }, 20000);

  it('a message handler that throws does not silence signaling for the rest of the session', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const host = make([a.url], SECRET, Date.now() + 60000);
    const client = make([a.url], SECRET);
    const got: string[] = [];
    host.onMessage((m) => {
      got.push(m.peer);
      if (got.length === 1) throw new Error('Fehler im Empfänger');
    });
    await host.open('ABCDEF', 'host');
    await client.open('ABCDEF', 'client');
    client.send({ s: 'bye', peer: 'a.1' });
    client.send({ s: 'bye', peer: 'a.2' });
    await waitFor(() => got.length === 2, 2000, 'second message still arrives');
    expect(got).toEqual(['a.1', 'a.2']);
    expect(errors).toHaveBeenCalledTimes(1);
    errors.mockRestore();
  });

  it('a peer that proved the secret cannot be impersonated with the guessable code-only key', async () => {
    const host = make([a.url], SECRET, Date.now() + 60000);
    const partner = make([a.url], SECRET);
    const intruder = make([a.url], undefined); // knows the 6 character code only
    const got: { peer: string; kind: string; verified: boolean }[] = [];
    host.onMessage((m, meta) => got.push({ peer: m.peer, kind: m.s, verified: meta.verified }));
    await host.open('ABCDEF', 'host');
    await Promise.all([partner.open('ABCDEF', 'client'), intruder.open('ABCDEF', 'client')]);
    partner.send({ s: 'join', peer: 'mira.0', name: 'Mira', build: 'b' });
    await waitFor(() => got.length === 1);
    intruder.send({ s: 'bye', peer: 'mira.1' });
    intruder.send({ s: 'join', peer: 'fremd.0', name: 'F', build: 'b' }); // its own identity is fine
    await waitFor(() => got.length === 2);
    partner.send({ s: 'bye', peer: 'mira.1' });
    await waitFor(() => got.length === 3);
    expect(got).toEqual([
      { peer: 'mira.0', kind: 'join', verified: true },
      { peer: 'fremd.0', kind: 'join', verified: false },
      { peer: 'mira.1', kind: 'bye', verified: true },
    ]);
  });

  it('a broker that refuses the subscription is retried and used once it accepts', async () => {
    let refuse = true;
    a.aedes.authorizeSubscribe = (_client, sub, done) => done(null, refuse ? null : sub);
    const host = make([a.url, b.url], SECRET, Date.now() + 60000);
    await host.open('ABCDEF', 'host');
    await waitFor(() => host.readyCount === 1, 2000);
    await new Promise((r) => setTimeout(r, 200));
    expect(host.readyCount).toBe(1); // only the healthy broker counts as usable
    refuse = false;
    await waitFor(() => host.readyCount === 2, 6000, 'second broker joined later');
  });
});
