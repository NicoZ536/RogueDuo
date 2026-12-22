/**
 * Start-up of the profile store: find the storages, read what they hold and decide which save is used.
 * The only writes are copies of saves that lost the decision or could not be decoded.
 */
import type { Profile } from './schema';
import { MemoryBackend, openBackendChain } from './backends';
import type { BackendChainOptions, BackendChainResult, KvBackend, LocalStorageBackend } from './backends';
import { KEY_BACKUP, KEY_CORRUPT, KEY_CORRUPT_BACKUP, KEY_HOME, KEY_OTHER, KEY_PRIMARY, KEY_REPLACES, isUntouched, scanWithRetry } from './load';
import type { SlotScan } from './load';
import { MSG } from './messages';
import type { MigrationTable } from './migrations';

/** How the profile was obtained at start-up. */
export type LoadedFrom = 'fresh' | 'primary' | 'backup' | 'fresh_after_corruption' | 'fresh_newer_save' | 'fresh_unreadable';

export interface StartupResult {
  /** null when exactly one given backend is used. */
  storages: BackendChainResult | null;
  backend: KvBackend;
  /** localStorage while IndexedDB is the main storage or unreachable. */
  secondary: LocalStorageBackend | null;
  loaded: LoadedFrom;
  /** null = start with a fresh profile. */
  profile: Profile | null;
  /** Raw content of the primary slot of `backend`. */
  seen: string | undefined;
  /** JSON of the last good save of `backend`. */
  lastGood: string | null;
  /** The profile comes from `secondary` and has to be moved into `backend`. */
  adopt: boolean;
  /** localStorage says that IndexedDB holds the save. */
  homeMarked: boolean;
  messages: { message: string; fatal: boolean }[];
}

/** Keep data that is about to be replaced (best effort). */
export async function preserve(backend: KvBackend, entries: readonly (readonly [string, string | undefined])[]): Promise<boolean> {
  const present = entries.filter((e): e is readonly [string, string] => e[1] !== undefined);
  if (present.length === 0) return true;
  try {
    await backend.setMany(present);
    return true;
  } catch {
    return false;
  }
}

export async function startUp(given: KvBackend | undefined, chain: BackendChainOptions, table: MigrationTable, target: number): Promise<StartupResult> {
  const storages = given ? null : await openBackendChain(chain);
  const local = storages?.local ?? null;
  const homeMarked = local ? (await local.get(KEY_HOME)) !== undefined : false;
  let backend: KvBackend;
  let secondary: LocalStorageBackend | null = null;
  /** The save exists (or may exist) but cannot be read. */
  let unreachable = false;
  if (given) backend = given;
  else if (storages?.indexedDb) {
    backend = storages.indexedDb;
    secondary = local;
  } else if (homeMarked || (storages?.retryIndexedDb && !local)) {
    // without localStorage nothing tells whether IndexedDB holds a save: assume it does
    unreachable = true;
    backend = new MemoryBackend();
    secondary = local;
  } else backend = local ?? new MemoryBackend();

  let main: SlotScan = { kind: 'empty' };
  let alt: SlotScan = { kind: 'empty' };
  /** The localStorage save replaced the other one on purpose (import / reset while IndexedDB was down). */
  let altReplaces = false;
  if (!unreachable) {
    try {
      main = await scanWithRetry(backend, table, target);
    } catch {
      unreachable = true;
    }
  }
  if (!unreachable && secondary) {
    try {
      alt = await scanWithRetry(secondary, table, target);
      altReplaces = (await secondary.get(KEY_REPLACES)) !== undefined;
    } catch {
      if (main.kind !== 'ok') unreachable = true;
    }
  }

  const out: StartupResult = { storages, backend, secondary, loaded: 'fresh', profile: null, seen: main.primary, lastGood: null, adopt: false, homeMarked, messages: [] };
  const tell = (message: string, fatal: boolean): void => void out.messages.push({ message, fatal });
  if (unreachable) {
    out.loaded = 'fresh_unreadable';
    tell(MSG.unreachable, true);
    return out;
  }

  // A save written while a previous session had to use localStorage may be newer than the main one. A foreign one
  // is only a stand-in from the time when the real save could not be reached.
  const altWins =
    alt.kind === 'ok' &&
    main.kind !== 'newer' &&
    (main.kind !== 'ok' || (altReplaces || alt.profile.id === main.profile.id ? alt.savedAt > main.savedAt : isUntouched(main.profile) && !isUntouched(alt.profile)));
  const newer = main.kind === 'newer' ? main : main.kind !== 'ok' && alt.kind === 'newer' ? alt : null;

  if (newer) {
    out.loaded = 'fresh_newer_save';
    tell(MSG.newer(newer.version), true);
  } else if (altWins && alt.kind === 'ok') {
    out.profile = alt.profile;
    out.lastGood = main.kind === 'ok' ? main.raw : null;
    out.loaded = alt.from;
    out.adopt = true;
    if (main.kind === 'corrupt') await preserve(backend, [[KEY_CORRUPT, main.primary], [KEY_CORRUPT_BACKUP, main.backup]]);
    else if (main.kind === 'ok') await preserve(backend, [[KEY_OTHER, main.raw]]);
    if (alt.from === 'backup' || main.kind === 'corrupt') tell(MSG.recovered(alt.savedAt), false);
  } else if (main.kind === 'ok') {
    out.profile = main.profile;
    out.lastGood = main.raw;
    out.loaded = main.from;
    if (main.from === 'backup') {
      await preserve(backend, [[KEY_CORRUPT, main.primary]]);
      tell(MSG.recovered(main.savedAt), false);
    }
    if (alt.kind === 'ok' && secondary && alt.profile.id !== main.profile.id && (await preserve(backend, [[KEY_OTHER, alt.raw]]))) {
      if (!isUntouched(alt.profile)) tell(MSG.originalBack, false);
      await secondary.remove([KEY_PRIMARY, KEY_BACKUP]).catch(() => undefined);
    }
  } else if (main.kind === 'corrupt' || alt.kind === 'corrupt') {
    out.loaded = 'fresh_after_corruption';
    const broken = main.kind === 'corrupt' ? main : alt.kind === 'corrupt' ? alt : null;
    if (broken) await preserve(backend, [[KEY_CORRUPT, broken.primary], [KEY_CORRUPT_BACKUP, broken.backup]]);
    tell(MSG.lost, true);
  }
  if (storages) {
    if (backend.kind === 'localstorage') tell(storages.retryIndexedDb && out.loaded === 'fresh' ? MSG.provisional : MSG.localStorage, false);
    else if (backend.kind === 'memory') tell(MSG.memory, true);
  }
  return out;
}
