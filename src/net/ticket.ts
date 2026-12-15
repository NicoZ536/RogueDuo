/**
 * Lobby tickets: short code (typed / shown), optional 128 bit secret (only in the QR code / link) and the
 * join URL format `<origin+path>?j=<code>.<secret>`.
 */
import type { LobbyTicket } from './api';
import { bytesToBase64Url, randomBytes } from './util/bytes';

/** 32 unambiguous characters: no 0/O, no 1/I. */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;

const CODE_RE = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);
/** 128 bit as unpadded base64url = 22 characters; accept 16..64 for forward compatibility. */
const SECRET_RE = /^[A-Za-z0-9_-]{16,64}$/;

export function generateCode(): string {
  const bytes = randomBytes(CODE_LENGTH);
  let out = '';
  // 32 symbols → 5 bits per byte, no modulo bias
  for (let i = 0; i < CODE_LENGTH; i++) out += CODE_ALPHABET[bytes[i]! & 31]!;
  return out;
}

export function generateSecret(): string {
  return bytesToBase64Url(randomBytes(16));
}

export function generateTicket(ttlSeconds: number, now = Date.now()): LobbyTicket {
  return { code: generateCode(), secret: generateSecret(), expires: now + Math.round(ttlSeconds * 1000) };
}

/** 'ABCDEF' → 'ABC-DEF' (display form). */
export function formatCode(code: string): string {
  return code.length === CODE_LENGTH ? `${code.slice(0, 3)}-${code.slice(3)}` : code;
}

/** Normalise typed input: upper case, drop spaces / dashes / dots / underscores. Returns null if not a valid code. */
export function normalizeCode(text: string): string | null {
  const c = text.toUpperCase().replace(/[\s\-_.·–—]/g, '');
  return CODE_RE.test(c) ? c : null;
}

export function isValidSecret(secret: string): boolean {
  return SECRET_RE.test(secret);
}

/** Join URL for the QR code / share link. `base` = origin + path of the app (no query, no hash). */
export function buildJoinUrl(base: string, ticket: LobbyTicket): string {
  const clean = base.replace(/[?#].*$/, '');
  return `${clean}?j=${ticket.code}${ticket.secret ? '.' + ticket.secret : ''}`;
}

function parseToken(token: string): LobbyTicket | null {
  let t = token.trim();
  try {
    t = decodeURIComponent(t);
  } catch {
    // keep as is
  }
  const dot = t.indexOf('.');
  if (dot < 0) {
    const code = normalizeCode(t);
    return code ? { code } : null;
  }
  const code = normalizeCode(t.slice(0, dot));
  const secret = t.slice(dot + 1).trim();
  if (code && secret === '') return { code };
  if (code && isValidSecret(secret)) return { code, secret };
  // 'ABC.DEF' typed with a dot as separator; a damaged secret is rejected (it would silently yield a wrong key).
  const whole = normalizeCode(t);
  return whole ? { code: whole } : null;
}

/**
 * Parse a scanned QR text / pasted link / typed code.
 *  - full or partial URL containing `j=<code>[.<secret>]` (query or hash)
 *  - `<code>.<secret>`
 *  - bare code in any case with optional dashes / spaces (`abc-def`, `ABC DEF`)
 */
export function parseTicket(text: string): LobbyTicket | null {
  if (typeof text !== 'string') return null;
  const t = text.trim();
  if (!t || t.length > 2048) return null;
  const m = /(?:^|[?&#])j=([^&#\s]+)/.exec(t);
  if (m) return parseToken(m[1]!);
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) return null; // some other URL
  return parseToken(t);
}
