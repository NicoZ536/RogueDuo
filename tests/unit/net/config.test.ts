import { describe, expect, it } from 'vitest';
import { DEFAULT_NET_CONFIG, applyUserNetwork, loadNetConfig, mergeNetConfig, normalizeTurnUrl } from '../../../src/net/config';
import { readFileSync } from 'node:fs';

describe('net config', () => {
  it('has the documented defaults', () => {
    expect(DEFAULT_NET_CONFIG.mqttBrokers).toEqual(['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt']);
    expect(DEFAULT_NET_CONFIG.topicPrefix).toBe('rde1');
    expect(DEFAULT_NET_CONFIG.iceServers).toEqual([{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }]);
    expect(DEFAULT_NET_CONFIG).toMatchObject({ lobbyTtl: 900, heartbeatMs: 1000, timeoutMs: 6000, reconnectWindowMs: 60000 });
  });

  it('never throws: missing file, network error, HTML fallback, bad JSON', async () => {
    const cases: (typeof fetch)[] = [
      (async () => new Response('not found', { status: 404 })) as typeof fetch,
      (async () => {
        throw new TypeError('offline');
      }) as typeof fetch,
      (async () => new Response('<!doctype html><html></html>', { status: 200 })) as typeof fetch,
      (async () => new Response('{"mqttBrokers": 5, "lobbyTtl": "x", "iceServers": [{"nope":1}]', { status: 200 })) as typeof fetch,
      (async () => new Response('[1,2,3]', { status: 200 })) as typeof fetch,
    ];
    for (const fetchFn of cases) {
      const cfg = await loadNetConfig({ fetchFn });
      expect(cfg.mqttBrokers).toEqual(DEFAULT_NET_CONFIG.mqttBrokers);
      expect(cfg.lobbyTtl).toBe(900);
    }
    // no fetch at all
    const cfg = await loadNetConfig({ fetchFn: undefined });
    expect(cfg.topicPrefix).toBe('rde1');
  });

  it('applies overrides from network.json and ignores invalid fields', async () => {
    let requested = '';
    const fetchFn = (async (url: string) => {
      requested = url;
      return new Response(
        JSON.stringify({
          mqttBrokers: ['wss://my.broker/mqtt', 'http://not-a-ws'],
          iceServers: [{ urls: 'stun:my.stun:3478' }, { urls: ['turn:t.example:3478'], username: 'u', credential: 'c' }, 'bad'],
          lobbyTtl: 300,
          timeoutMs: -1,
          topicPrefix: 'bad prefix!',
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;
    const cfg = await loadNetConfig({ fetchFn });
    expect(requested).toBe('./config/network.json');
    expect(cfg.mqttBrokers).toEqual(['wss://my.broker/mqtt']);
    expect(cfg.iceServers).toEqual([{ urls: 'stun:my.stun:3478' }, { urls: ['turn:t.example:3478'], username: 'u', credential: 'c' }]);
    expect(cfg.lobbyTtl).toBe(300);
    expect(cfg.timeoutMs).toBe(6000);
    expect(cfg.topicPrefix).toBe('rde1');
  });

  it('adds the TURN server from the user settings', async () => {
    const cfg = await loadNetConfig({
      fetchFn: (async () => new Response('', { status: 404 })) as typeof fetch,
      user: { turnUrl: ' turn.example.org:3478 ', turnUser: 'me', turnCredential: 'pw', signaling: 'auto' },
    });
    expect(cfg.iceServers).toHaveLength(3);
    expect(cfg.iceServers[2]).toEqual({ urls: 'turn:turn.example.org:3478', username: 'me', credential: 'pw' });
    expect(applyUserNetwork(DEFAULT_NET_CONFIG, { turnUrl: '', turnUser: 'x', turnCredential: 'y', signaling: 'auto' }).iceServers).toHaveLength(2);
    expect(normalizeTurnUrl('turns:a.b:5349?transport=tcp')).toBe('turns:a.b:5349?transport=tcp');
    expect(normalizeTurnUrl('https://a.b:3478')).toBe('turn:a.b:3478');
  });

  it('does not mutate the defaults', () => {
    const cfg = mergeNetConfig(DEFAULT_NET_CONFIG, { mqttBrokers: ['ws://x'] });
    cfg.iceServers.push({ urls: 'stun:x' });
    expect(DEFAULT_NET_CONFIG.iceServers).toHaveLength(2);
    expect(DEFAULT_NET_CONFIG.mqttBrokers).toHaveLength(3);
  });

  it('public/config/network.json is valid and equals the defaults', () => {
    const file = JSON.parse(readFileSync(new URL('../../../public/config/network.json', import.meta.url), 'utf8'));
    const cfg = mergeNetConfig(DEFAULT_NET_CONFIG, file);
    expect(cfg).toEqual(mergeNetConfig(DEFAULT_NET_CONFIG, null));
  });
});
