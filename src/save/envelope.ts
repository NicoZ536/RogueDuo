/** SaveEnvelope: wraps a profile with format marker, version, timestamp and an FNV-1a checksum. */
import { hashString } from '../shared/rng';
import type { Profile, SaveEnvelope } from './schema';

export const SAVE_FORMAT = 'rogue-duo-eclipse-save' as const;

/** FNV-1a (32 bit) of JSON.stringify(profile) as 8 hex digits. */
export function profileChecksum(profile: unknown): string {
  return hashString(JSON.stringify(profile)).toString(16).padStart(8, '0');
}

export function makeEnvelope(profile: Profile, savedAt: number): SaveEnvelope {
  return { format: SAVE_FORMAT, version: profile.version, savedAt, checksum: profileChecksum(profile), profile };
}

export function encodeEnvelope(profile: Profile, savedAt: number): string {
  return JSON.stringify(makeEnvelope(profile, savedAt));
}

export type EnvelopeProblem = 'not_json' | 'not_a_save' | 'checksum';

export type ParsedEnvelope =
  | { ok: true; version: number; savedAt: number; profile: unknown }
  | { ok: false; problem: EnvelopeProblem };

/** Parse and verify (format marker + checksum). The profile is returned untyped: it may be an older version. */
export function parseEnvelope(json: string): ParsedEnvelope {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, problem: 'not_json' };
  }
  if (typeof raw !== 'object' || raw === null) return { ok: false, problem: 'not_a_save' };
  const env = raw as Partial<SaveEnvelope>;
  if (env.format !== SAVE_FORMAT || typeof env.version !== 'number' || typeof env.checksum !== 'string' || typeof env.profile !== 'object' || env.profile === null) {
    return { ok: false, problem: 'not_a_save' };
  }
  if (profileChecksum(env.profile) !== env.checksum) return { ok: false, problem: 'checksum' };
  return { ok: true, version: env.version, savedAt: typeof env.savedAt === 'number' ? env.savedAt : 0, profile: env.profile };
}
