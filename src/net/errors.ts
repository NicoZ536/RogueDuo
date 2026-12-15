import type { LobbyError } from './api';
import { LOBBY_ERROR_TEXT } from './api';

/**
 * Error type every rejected promise of the net layer carries (NetFactory.host/join, SignalingTransport.open,
 * ManualHandshake steps). `code` maps to LOBBY_ERROR_TEXT for the player-facing German message.
 */
export class LobbyFailure extends Error {
  readonly code: LobbyError;
  readonly detail: string | undefined;

  constructor(code: LobbyError, detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'LobbyFailure';
    this.code = code;
    this.detail = detail;
  }

  /** German text for the UI. */
  get text(): string {
    return LOBBY_ERROR_TEXT[this.code];
  }
}

/** Normalise anything thrown into a LobbyFailure. */
export function toLobbyFailure(err: unknown, fallback: LobbyError = 'unknown'): LobbyFailure {
  if (err instanceof LobbyFailure) return err;
  const detail = err instanceof Error ? err.message : typeof err === 'string' ? err : undefined;
  return new LobbyFailure(fallback, detail);
}
