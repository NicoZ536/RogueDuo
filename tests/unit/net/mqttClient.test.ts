import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MqttClient } from '../../../src/net/signaling/mqttClient';
import { utf8 } from '../../../src/net/util/bytes';
import { startBroker, waitFor, type TestBroker } from './helpers/broker';

describe('MqttClient against an in-process aedes broker (ws)', () => {
  let broker: TestBroker;
  const clients: MqttClient[] = [];
  const make = (opts: Partial<ConstructorParameters<typeof MqttClient>[0]> = {}): MqttClient => {
    const c = new MqttClient({ url: broker.url, ...opts });
    clients.push(c);
    return c;
  };
  const up = async (c: MqttClient): Promise<void> => {
    c.start();
    await waitFor(() => c.state === 'up', 4000, 'CONNACK');
  };

  beforeEach(async () => {
    broker = await startBroker();
  });
  afterEach(async () => {
    for (const c of clients.splice(0)) c.close();
    await broker.close();
  });

  it('connects, subscribes, publishes and receives (QoS 0)', async () => {
    const a = make();
    const b = make();
    const got: { topic: string; text: string; retain: boolean }[] = [];
    b.onMessage = (topic, payload, retain) => got.push({ topic, text: new TextDecoder().decode(payload), retain });
    await Promise.all([up(a), up(b)]);
    await b.subscribe(['t/one', 't/two']);
    expect(a.publish('t/one', utf8('hello'))).toBe(true);
    expect(a.publish('t/two', utf8('wörld'))).toBe(true);
    a.publish('t/other', utf8('nope'));
    await waitFor(() => got.length >= 2);
    expect(got).toEqual([
      { topic: 't/one', text: 'hello', retain: false },
      { topic: 't/two', text: 'wörld', retain: false },
    ]);
  });

  it('delivers retained messages to late subscribers and clears them with an empty payload', async () => {
    const a = make();
    await up(a);
    a.publish('r/presence', utf8('{"exp":1}'), true);
    await waitFor(() => broker.published.some((p) => p.topic === 'r/presence'));
    const b = make();
    const got: string[] = [];
    b.onMessage = (_t, payload, retain) => got.push(`${retain ? 'R' : '-'}${new TextDecoder().decode(payload)}`);
    await up(b);
    await b.subscribe(['r/presence']);
    await waitFor(() => got.length === 1);
    expect(got[0]).toBe('R{"exp":1}');
    // clear
    a.publish('r/presence', new Uint8Array(0), true);
    await waitFor(() => broker.published.filter((p) => p.topic === 'r/presence').length === 2);
    const c = make();
    const late: string[] = [];
    c.onMessage = (_t, payload) => late.push(new TextDecoder().decode(payload));
    await up(c);
    await c.subscribe(['r/presence']);
    await new Promise((r) => setTimeout(r, 150));
    expect(late).toEqual([]);
  });

  it('publishes the will when the connection dies, but not after a clean close', async () => {
    const watcher = make();
    const got: string[] = [];
    watcher.onMessage = (topic, payload) => got.push(`${topic}:${payload.length}`);
    await up(watcher);
    await watcher.subscribe(['w/#']);

    const clean = make({ will: { topic: 'w/clean', payload: utf8('gone'), retain: false } });
    await up(clean);
    clean.close();
    await new Promise((r) => setTimeout(r, 150));
    expect(got).toEqual([]);

    const dirty = make({ will: { topic: 'w/dirty', payload: utf8('gone'), retain: false }, reconnect: false });
    await up(dirty);
    broker.kickNewest(); // the socket dies without DISCONNECT
    await waitFor(() => got.includes('w/dirty:4'), 4000, 'will message');
  });

  it('reconnects automatically and reports up/down', async () => {
    const c = make();
    const events: string[] = [];
    c.onUp = () => events.push('up');
    c.onDown = () => events.push('down');
    await up(c);
    broker.kick();
    await waitFor(() => events.includes('down'), 3000, 'down');
    await waitFor(() => events.filter((e) => e === 'up').length === 2, 5000, 'reconnect');
    expect(c.connects).toBe(2);
    // usable again
    const got: string[] = [];
    c.onMessage = (t) => got.push(t);
    await c.subscribe(['again']);
    c.publish('again', utf8('x'));
    await waitFor(() => got.length === 1);
  });

  it('reports failure for an unreachable broker and keeps the reason', async () => {
    const c = new MqttClient({ url: 'ws://127.0.0.1:9/mqtt', reconnect: false, connectTimeoutMs: 1500 });
    clients.push(c);
    let reason = '';
    c.onDown = (r) => (reason = r);
    c.start();
    await waitFor(() => c.state === 'down', 4000, 'failure');
    expect(reason).not.toBe('');
    expect(c.publish('x', utf8('y'))).toBe(false);
    await expect(c.subscribe(['x'])).rejects.toThrow();
  });

  it('answers keep-alive pings (connection survives several keep-alive periods)', async () => {
    const c = make({ keepAliveSec: 1 });
    let downs = 0;
    c.onDown = () => downs++;
    await up(c);
    await new Promise((r) => setTimeout(r, 2600));
    expect(c.state).toBe('up');
    expect(downs).toBe(0);
  });
  it('kick(): a socket that died silently (frozen page, network change) is replaced within the probe time', async () => {
    // A "zombie" socket: send() succeeds, nothing ever comes back and no close event fires — what a WebSocket
    // looks like after iOS froze the page for a while.
    class ZombieSocket extends WebSocket {
      static dead = false;
      override send(data: Parameters<WebSocket['send']>[0]): void {
        if (!ZombieSocket.dead) super.send(data);
      }
    }
    const c = make({ WebSocketCtor: ZombieSocket as unknown as typeof WebSocket });
    const downs: string[] = [];
    c.onDown = (r) => downs.push(r);
    await up(c);
    // healthy connection: the probe is answered, nothing happens
    c.kick(300);
    await new Promise((r) => setTimeout(r, 450));
    expect(c.state).toBe('up');
    expect(downs).toEqual([]);

    ZombieSocket.dead = true;
    expect(c.publish('lost/forever', utf8('x'))).toBe(true); // looks fine from the outside
    const t0 = Date.now();
    c.kick(300);
    await waitFor(() => downs.length === 1, 2000, 'zombie detected');
    expect(downs[0]).toBe('no answer to ping');
    expect(Date.now() - t0).toBeLessThan(800); // not the 60–90 s a keep-alive timeout would take
    ZombieSocket.dead = false;
    await waitFor(() => c.state === 'up', 4000, 'reconnected with a fresh socket');
    expect(c.connects).toBe(2);
  });

  it('kick() while waiting for a retry reconnects immediately instead of sitting out the back-off', async () => {
    const c = make();
    await up(c);
    // several failures in a row would push the back-off to many seconds
    (c as unknown as { attempts: number }).attempts = 4;
    broker.kick();
    await waitFor(() => c.state === 'down', 3000, 'down');
    const t0 = Date.now();
    c.kick();
    await waitFor(() => c.state === 'up', 3000, 'up again');
    expect(Date.now() - t0).toBeLessThan(1500); // back-off would have been 15 s
    c.kick(); // no-op on closed / idle clients as well
    c.close();
    expect(() => c.kick()).not.toThrow();
  });

  it('a SUBSCRIBE the broker never answers is reported instead of being awaited forever', async () => {
    broker.aedes.authorizeSubscribe = () => undefined; // never calls back → no SUBACK
    const c = make({ subackTimeoutMs: 150 });
    await up(c);
    await expect(c.subscribe(['t/x'])).rejects.toThrow('no answer to SUBSCRIBE');
    // restart() replaces the useless connection
    const downs: string[] = [];
    c.onDown = (r) => downs.push(r);
    c.restart('no subscription');
    expect(downs).toEqual(['no subscription']);
    await waitFor(() => c.state === 'up' && c.connects === 2, 4000, 'reconnected');
  });

  it('kick(): messages still buffered from before the freeze do not count as a sign of life', async () => {
    const sockets: LeftoverSocket[] = [];
    class LeftoverSocket extends WebSocket {
      dead = false;
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        sockets.push(this);
      }
      override send(data: Parameters<WebSocket['send']>[0]): void {
        if (!this.dead) super.send(data);
      }
    }
    const c = make({ WebSocketCtor: LeftoverSocket as unknown as typeof WebSocket });
    const got: string[] = [];
    c.onMessage = (_t, p) => got.push(new TextDecoder().decode(p));
    await up(c);
    await c.subscribe(['t/x']);
    sockets[0]!.dead = true;
    c.kick(300);
    const other = make();
    await up(other);
    other.publish('t/x', utf8('alt')); // arrives after the probe was sent
    await waitFor(() => got.length === 1);
    await waitFor(() => sockets.length >= 2 && c.state === 'up', 6000, 'dead socket replaced all the same');
  });
});
