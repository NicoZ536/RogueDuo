/** Reading saves: decoding one slot and judging what a storage has to offer. Nothing in here writes. */
import { profileShapeError, sanitizeProfile } from '../meta/profile';
import type { KvBackend } from './backends';
import { parseEnvelope } from './envelope';
import { MigrationError, migrateProfile } from './migrations';
import type { MigrationTable } from './migrations';
import type { Profile } from './schema';

export const KEY_PRIMARY = 'profile';
export const KEY_BACKUP = 'profile.prev';
/** Raw content of a save that could not be decoded (and of its equally broken backup). */
export const KEY_CORRUPT = 'profile.corrupt';
export const KEY_CORRUPT_BACKUP = 'profile.corrupt.prev';
/** The save that lost the decision when two storages held different ones. */
export const KEY_OTHER = 'profile.other';
/** Short-lived test write that proves there is room again. */
export const KEY_PROBE = 'profile.probe';
/** localStorage only: IndexedDB holds the save; if it cannot be opened, the save is unreachable, not missing. */
export const KEY_HOME = 'profile.home';
/** localStorage only: the player deliberately replaced the save (import / reset) while IndexedDB was down. */
export const KEY_REPLACES = 'profile.replaces';

export type Decoded = { ok: true; profile: Profile; savedAt: number } | { ok: false; reason: 'corrupt' | 'newer' | 'migration'; version?: number };

export function decodeSave(json: string, table: MigrationTable, target: number): Decoded {
  const env = parseEnvelope(json);
  if (!env.ok) return { ok: false, reason: 'corrupt' };
  let upgraded: unknown;
  try {
    upgraded = migrateProfile(env.profile, env.version, target, table);
  } catch (err) {
    if (err instanceof MigrationError && err.code === 'newer') return { ok: false, reason: 'newer', version: env.version };
    return { ok: false, reason: 'migration', version: env.version };
  }
  if (profileShapeError(upgraded)) return { ok: false, reason: 'corrupt' };
  const profile = sanitizeProfile(upgraded as Profile);
  profile.version = target;
  return { ok: true, profile, savedAt: env.savedAt };
}

/** `primary` is the raw content of the primary slot in every case: the next write must find it unchanged. */
export type SlotScan =
  | { kind: 'empty'; primary?: undefined }
  | { kind: 'ok'; profile: Profile; raw: string; savedAt: number; from: 'primary' | 'backup'; primary: string | undefined }
  | { kind: 'newer'; version?: number; primary: string | undefined }
  | { kind: 'corrupt'; primary: string | undefined; backup: string | undefined };

/** Read both slots of a storage. Rejects when a slot cannot be READ, which says nothing about its content. */
export async function scanSlots(b: KvBackend, table: MigrationTable, target: number): Promise<SlotScan> {
  const primary = await b.get(KEY_PRIMARY);
  const backup = await b.get(KEY_BACKUP);
  if (primary === undefined && backup === undefined) return { kind: 'empty' };
  let version: number | undefined;
  for (const from of ['primary', 'backup'] as const) {
    const raw = from === 'primary' ? primary : backup;
    if (raw === undefined) continue;
    const d = decodeSave(raw, table, target);
    if (d.ok) return { kind: 'ok', profile: d.profile, raw, savedAt: d.savedAt, from, primary };
    version = d.version;
    if (d.reason === 'newer') return { kind: 'newer', version, primary };
  }
  return { kind: 'corrupt', primary, backup };
}

/** scanSlots with a second try on a fresh connection. */
export async function scanWithRetry(b: KvBackend, table: MigrationTable, target: number): Promise<SlotScan> {
  try {
    return await scanSlots(b, table, target);
  } catch {
    await b.reopen?.();
    return scanSlots(b, table, target);
  }
}

/** Nothing was ever played with this profile. */
export function isUntouched(p: Profile): boolean {
  return Object.keys(p.characters).length === 0 && p.inventory.length === 0;
}
