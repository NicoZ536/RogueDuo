/** Public surface of the networking module (see ./api.ts for the contract and docs/NETWORKING.md). */
export * from './api';
export { DEFAULT_NET_CONFIG, DEFAULT_TUNING, applyUserNetwork, loadNetConfig, mergeNetConfig, normalizeTurnUrl, offlineGuestWindowMs } from './config';
export type { LoadNetConfigOptions, NetTuning } from './config';
export { LobbyFailure, toLobbyFailure } from './errors';
export { createNetFactory } from './factory';
export type { NetFactoryDeps, NetFactoryEx } from './factory';
export { CODE_ALPHABET, CODE_LENGTH, buildJoinUrl, formatCode, generateTicket, normalizeCode, parseTicket } from './ticket';
export { manualBlobKind } from './signaling/sdpPack';
export { NET_PROTO } from './session';
export { routeText } from './util/clock';
export { qualityBars } from './monitor';
export { isWebRtcSupported } from './peerLink';
export { QrScanner, qrSvg } from './qr';
export * from './replication';
