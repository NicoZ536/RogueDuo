/**
 * NetFactory — entry point for the app layer: create a lobby, join one, or start the serverless QR handshake.
 */
import type { LobbyTicket, NetConfig, NetFactory, NetSession, ManualHandshake, SignalingKind } from './api';
import { DEFAULT_TUNING, type NetTuning } from './config';
import { LobbyFailure, toLobbyFailure } from './errors';
import { createPeerLink, isWebRtcSupported, type LinkFactory } from './peerLink';
import type { SessionDeps } from './session';
import { ClientSession } from './sessionClient';
import { HostSession } from './sessionHost';
import { LocalSignaling } from './signaling/localSignaling';
import { MqttSignaling } from './signaling/mqttSignaling';
import type { SignalingEx } from './signaling/types';
import { generateTicket, normalizeCode, parseTicket } from './ticket';

export interface NetFactoryDeps {
  /** Build id (__BUILD_ID__): both devices must run the same build. */
  build: string;
  /** Content version / hash of the data registry. */
  content: string;
  /** Origin + path used for join links. Defaults to the current page location. */
  baseUrl?: string;
  /** Timing overrides (tests). */
  tuning?: Partial<NetTuning>;
  /** Replace the WebRTC link (tests only — production always uses RTCPeerConnection). */
  createLink?: LinkFactory;
  /** WebSocket implementation for MQTT (tests / non-browser). */
  WebSocketCtor?: typeof WebSocket;
}

export interface NetFactoryEx extends NetFactory {
  /** The effective configuration right now. */
  readonly config: NetConfig;
}

function defaultBaseUrl(): string {
  if (typeof location !== 'undefined' && location.origin && location.origin !== 'null') return location.origin + location.pathname;
  return 'https://localhost/';
}

/**
 * @param config static configuration or a getter (so changed TURN settings apply to the next lobby without
 *               recreating the factory)
 */
export function createNetFactory(config: NetConfig | (() => NetConfig), deps: NetFactoryDeps): NetFactoryEx {
  const getConfig = (): NetConfig => (typeof config === 'function' ? config() : config);
  const tuning: NetTuning = { ...DEFAULT_TUNING, ...deps.tuning };
  const sessionDeps: SessionDeps = {
    build: deps.build,
    content: deps.content,
    tuning,
    createLink: deps.createLink ?? createPeerLink,
  };

  const requireWebRtc = (): void => {
    if (!deps.createLink && !isWebRtcSupported()) throw new LobbyFailure('unknown', 'Dieser Browser unterstützt kein WebRTC.');
  };

  const resolveKind = (kind: SignalingKind | 'auto'): SignalingKind => (kind === 'auto' ? 'mqtt' : kind);

  const makeSignaling = (kind: SignalingKind, cfg: NetConfig, secret: string | undefined, expires: number | undefined): SignalingEx => {
    if (kind === 'local') return new LocalSignaling({ secret, expires, clockSkewMs: tuning.clockSkewMs });
    return new MqttSignaling({ brokers: cfg.mqttBrokers, topicPrefix: cfg.topicPrefix, secret, expires, tuning, WebSocketCtor: deps.WebSocketCtor });
  };

  return {
    get config(): NetConfig {
      return getConfig();
    },

    async host(opts: { name: string; signaling: SignalingKind | 'auto' }): Promise<NetSession> {
      requireWebRtc();
      const kind = resolveKind(opts.signaling);
      if (kind === 'manual') throw new LobbyFailure('unknown', 'Für den Offline-QR-Modus bitte NetFactory.manual() verwenden.');
      const cfg = getConfig();
      const ticket = generateTicket(cfg.lobbyTtl);
      const signaling = makeSignaling(kind, cfg, ticket.secret, ticket.expires);
      try {
        await signaling.open(ticket.code, 'host');
      } catch (err) {
        signaling.close();
        throw toLobbyFailure(err, 'signaling_unreachable');
      }
      const session = new HostSession(cfg, sessionDeps, kind, opts.name);
      session.openLobby(signaling, ticket, deps.baseUrl ?? defaultBaseUrl());
      return session;
    },

    async join(opts: { name: string; ticket: LobbyTicket; signaling: SignalingKind | 'auto' }): Promise<NetSession> {
      requireWebRtc();
      const kind = resolveKind(opts.signaling);
      if (kind === 'manual') throw new LobbyFailure('unknown', 'Für den Offline-QR-Modus bitte NetFactory.manual() verwenden.');
      const code = normalizeCode(opts.ticket.code ?? '');
      if (!code) throw new LobbyFailure('invalid_code');
      const ticket: LobbyTicket = { ...opts.ticket, code };
      const cfg = getConfig();
      const signaling = makeSignaling(kind, cfg, ticket.secret, undefined);
      try {
        await signaling.open(code, 'client');
      } catch (err) {
        signaling.close();
        throw toLobbyFailure(err, 'signaling_unreachable');
      }
      const session = new ClientSession(cfg, sessionDeps, kind, opts.name);
      session.beginJoin(signaling, ticket);
      return session;
    },

    manual(opts: { name: string; role: 'host' | 'client' }): { session: NetSession; handshake: ManualHandshake } {
      requireWebRtc();
      const cfg = getConfig();
      const session = opts.role === 'host' ? new HostSession(cfg, sessionDeps, 'manual', opts.name) : new ClientSession(cfg, sessionDeps, 'manual', opts.name);
      return { session, handshake: session.manualDriver() };
    },

    parseTicket,
  };
}
