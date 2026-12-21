/**
 * Shared scaffolding of the adversarial session tests: host and client sessions are built directly and wired
 * through
 *   • Wire      — programmable in-memory signaling (drop / hold / reorder / inject), and
 *   • FakeLink  — the in-memory stand-in for RTCPeerConnection (see fakeLink.ts),
 * so every ordering and failure can be forced deterministically.
 */
import { vi } from 'vitest';
import type { NetConfig, NetMessage } from '../../../src/net/api';
import { DEFAULT_NET_CONFIG, DEFAULT_TUNING, mergeNetConfig, type NetTuning } from '../../../src/net/config';
import type { LinkFactory, LinkLike } from '../../../src/net/peerLink';
import type { SessionDeps } from '../../../src/net/session';
import { ClientSession } from '../../../src/net/sessionClient';
import { HostSession } from '../../../src/net/sessionHost';
import { generateTicket } from '../../../src/net/ticket';
import { FakeNet } from './fakeLink';
import { Wire } from './wireSignaling';

export const baseCfg: NetConfig = { ...mergeNetConfig(DEFAULT_NET_CONFIG, null), heartbeatMs: 40, timeoutMs: 300, reconnectWindowMs: 1500, lobbyTtl: 60 };
export const baseTuning: NetTuning = {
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

export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
// real clock: some tests skew Date.now / performance.now
export const realNow = Date.now.bind(Date);
export function waitFor(cond: () => boolean, timeoutMs = 3000, what = 'condition'): Promise<void> {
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

export interface Probe<S> {
  session: S;
  messages: NetMessage[];
  connected: boolean[];
  disconnected: { final: boolean; reason: string }[];
  links: LinkLike[];
  ice: (RTCIceCandidateInit | null)[];
  /** Raw reliable frames this side sent (all links). */
  frames: string[];
}

export const chat = (text: string): NetMessage => ({ m: 'chat', text });
export const texts = (p: Probe<unknown>): string[] => p.messages.filter((m) => m.m === 'chat').map((m) => (m as { text: string }).text);
export const internals = (s: unknown): { resumeToken: string; linkGen: number; peerId: string; phase: string } => s as never;

export interface WorldOptions {
  cfg?: Partial<NetConfig>;
  tuning?: Partial<NetTuning>;
  hostBuild?: string;
  wrapClientLink?: (make: LinkFactory) => LinkFactory;
  wrapHostLink?: (make: LinkFactory) => LinkFactory;
}

/** Call once per describe block; register `cleanup` with afterEach. */
export function sessionWorlds() {
  const open: { close(): void }[] = [];

  function world(over: WorldOptions = {}) {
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
    const host = mk((deps) => new HostSession(cfg, deps, 'local', 'Brannok'), over.hostBuild ?? 'b1', over.wrapHostLink);
    host.session.openLobby(wire.host, ticket, 'https://game.test/');
    const join = (name = 'Mira', withSecret = true): Probe<ClientSession> => {
      wire.verified = withSecret;
      wire.client.closed = false; // an earlier client session may have closed this end; a new device opens its own
      const client = mk((deps) => new ClientSession(cfg, deps, 'local', name), 'b1', over.wrapClientLink);
      client.session.beginJoin(wire.client, withSecret ? ticket : { code: ticket.code });
      return client;
    };
    return { net, wire, cfg, tuning, host, join, ticket };
  }

  async function connected(over: WorldOptions = {}) {
    const w = world(over);
    const client = w.join();
    await waitFor(() => w.host.session.state.link === 'connected' && client.session.state.link === 'connected', 3000, 'both connected');
    return { ...w, client };
  }

  /** Make Date.now and performance.now jump ahead (a page that was frozen). Restored by `cleanup`. */
  function skewClocks(): (ms: number) => void {
    let skew = 0;
    const perf = performance.now.bind(performance);
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + skew);
    vi.spyOn(performance, 'now').mockImplementation(() => perf() + skew);
    return (ms) => {
      skew += ms;
    };
  }

  async function cleanup(): Promise<void> {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    for (const s of open.splice(0)) s.close();
    await sleep(15);
  }

  return { world, connected, skewClocks, cleanup };
}
