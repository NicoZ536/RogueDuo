/**
 * The way back for a guest whose app was closed in the middle of a session (iOS discards pages in the background, a
 * swipe, a crash): the ticket of the running session is remembered on the device and offered in the main menu. With
 * the secret of a QR code or link the host's device recognises the guest; after a typed code the host confirms.
 */
import type { LobbyTicket } from '@/net/api';

const KEY = 'rde-rejoin';
/** The host's lobby stays open that long after the loss (NetConfig.lobbyTtl). */
const MAX_AGE_MS = 15 * 60_000;
/** How often a running session renews its entry. */
const TOUCH_MS = 60_000;

let touchedAt = 0;

/** "<code>.<secret>" or the bare code – both are understood by NetFactory.parseTicket. */
export function ticketText(ticket: LobbyTicket): string {
  return ticket.secret ? `${ticket.code}.${ticket.secret}` : ticket.code;
}

export function rememberRejoin(ticket: LobbyTicket | null): void {
  if (!ticket) return;
  touchedAt = Date.now();
  try {
    localStorage.setItem(KEY, JSON.stringify({ text: ticketText(ticket), at: touchedAt }));
  } catch {
    // storage blocked: the guest needs the code or link again
  }
}

/** The session is still running (called with every state update; writes once a minute). */
export function touchRejoin(ticket: LobbyTicket | null): void {
  if (Math.abs(Date.now() - touchedAt) >= TOUCH_MS) rememberRejoin(ticket);
}

export function forgetRejoin(): void {
  touchedAt = 0;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing was stored either
  }
}

/** Ticket text of a session this device dropped out of recently, null when there is none. */
export function rejoinText(): string | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { text?: unknown; at?: unknown } | null;
    if (v && typeof v.text === 'string' && typeof v.at === 'number' && Math.abs(Date.now() - v.at) < MAX_AGE_MS) return v.text;
  } catch {
    // blocked or damaged
  }
  return null;
}
