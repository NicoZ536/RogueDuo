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
});
