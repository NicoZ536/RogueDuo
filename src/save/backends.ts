/**
 * Storage backends for the profile store and the fallback chain IndexedDB → localStorage → memory.
 * Values are JSON strings (SaveEnvelope).
 */
import { KvDatabase } from './idb';
import type { CasResult } from './idb';

export type { CasResult } from './idb';

export type BackendKind = 'indexeddb' | 'localstorage' | 'memory';

export interface KvBackend {
  readonly kind: BackendKind;
  /** undefined = the key does not exist. A value that could not be READ must reject, never resolve to undefined. */
  get(key: string): Promise<string | undefined>;
  /** Write all entries; atomic where the backend supports it (IndexedDB). */
  setMany(entries: readonly (readonly [string, string])[]): Promise<void>;
  /** Write the entries only if `key` still holds `expected` (guards against another tab's newer save). */
  compareAndSet(key: string, expected: string | undefined, entries: readonly (readonly [string, string])[]): Promise<CasResult>;
  remove(keys: readonly string[]): Promise<void>;
  /** Replace a lost connection; rejects when the storage stays unreachable. */
  reopen?(timeouts?: readonly number[]): Promise<void>;
  close(): void;
}

export class MemoryBackend implements KvBackend {
  readonly kind = 'memory' as const;
  readonly data = new Map<string, string>();
  async get(key: string): Promise<string | undefined> {
    return this.data.get(key);
  }
  async setMany(entries: readonly (readonly [string, string])[]): Promise<void> {
    for (const [k, v] of entries) this.data.set(k, v);
  }
  async compareAndSet(key: string, expected: string | undefined, entries: readonly (readonly [string, string])[]): Promise<CasResult> {
    const current = this.data.get(key);
    if (current !== expected) return { ok: false, current };
    await this.setMany(entries);
    return { ok: true };
  }
  async remove(keys: readonly string[]): Promise<void> {
    for (const k of keys) this.data.delete(k);
  }
  close(): void {
    /* nothing to release */
  }
}

/** Minimal part of the Web Storage API that is needed. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class LocalStorageBackend implements KvBackend {
  readonly kind = 'localstorage' as const;
  constructor(
    private readonly storage: StorageLike,
    private readonly prefix: string,
  ) {}

  /** Throws when the storage is not usable (private mode, disabled, quota 0). */
  probe(): void {
    const key = this.prefix + '__probe';
    this.storage.setItem(key, '1');
    this.storage.removeItem(key);
  }
  async get(key: string): Promise<string | undefined> {
    const v = this.storage.getItem(this.prefix + key);
    return v === null ? undefined : v;
  }
  async setMany(entries: readonly (readonly [string, string])[]): Promise<void> {
    for (const [k, v] of entries) this.storage.setItem(this.prefix + k, v);
  }
  async compareAndSet(key: string, expected: string | undefined, entries: readonly (readonly [string, string])[]): Promise<CasResult> {
    const current = this.storage.getItem(this.prefix + key) ?? undefined;
    if (current !== expected) return { ok: false, current };
    await this.setMany(entries);
    return { ok: true };
  }
  async remove(keys: readonly string[]): Promise<void> {
    for (const k of keys) this.storage.removeItem(this.prefix + k);
  }
  close(): void {
    /* nothing to release */
  }
}

/**
 * Time limits of the attempts to open IndexedDB, one per attempt. A single failed or slow open is common (iOS
 * after a cold start, another tab closing) and must not send the player to the fallback storage.
 */
export const OPEN_TIMEOUTS_MS: readonly number[] = [3000, 5000];
const RETRY_PAUSE_MS = 150;

async function openWithRetry(factory: IDBFactory, dbName: string, timeouts: readonly number[]): Promise<KvDatabase> {
  let failure: unknown = new Error('IndexedDB: no attempt made');
  for (let i = 0; i < timeouts.length; i++) {
    if (i > 0) await new Promise<void>((r) => setTimeout(r, RETRY_PAUSE_MS));
    try {
      const db = await KvDatabase.open(factory, dbName, timeouts[i]);
      try {
        await db.get('__probe');
        return db;
      } catch (err) {
        db.close();
        throw err;
      }
    } catch (err) {
      failure = err;
    }
  }
  throw failure;
}

export class IndexedDbBackend implements KvBackend {
  readonly kind = 'indexeddb' as const;
  private constructor(
    private db: KvDatabase,
    private readonly factory: IDBFactory,
    private readonly dbName: string,
  ) {}

  /** Opens the database and performs a test read; rejects when IndexedDB stays unusable after the last attempt. */
  static async open(factory: IDBFactory, dbName: string, timeouts: readonly number[] = OPEN_TIMEOUTS_MS): Promise<IndexedDbBackend> {
    return new IndexedDbBackend(await openWithRetry(factory, dbName, timeouts), factory, dbName);
  }
  async reopen(timeouts: readonly number[] = OPEN_TIMEOUTS_MS): Promise<void> {
    this.db.close();
    this.db = await openWithRetry(this.factory, this.dbName, timeouts);
  }
  get(key: string): Promise<string | undefined> {
    return this.db.get(key);
  }
  setMany(entries: readonly (readonly [string, string])[]): Promise<void> {
    return this.db.setMany(entries);
  }
  compareAndSet(key: string, expected: string | undefined, entries: readonly (readonly [string, string])[]): Promise<CasResult> {
    return this.db.compareAndSet(key, expected, entries);
  }
  remove(keys: readonly string[]): Promise<void> {
    return this.db.remove(keys);
  }
  close(): void {
    this.db.close();
  }
}

export interface BackendChainOptions {
  /** undefined = globalThis.indexedDB, null = skip. */
  indexedDB?: IDBFactory | null;
  /** undefined = globalThis.localStorage, null = skip. */
  localStorage?: StorageLike | null;
  dbName: string;
}

export interface BackendChainResult {
  /** The storages that answered (null = not available or not answering). */
  indexedDb: IndexedDbBackend | null;
  local: LocalStorageBackend | null;
  /** Tries IndexedDB again; null when this browser offers none. */
  retryIndexedDb: ((timeouts?: readonly number[]) => Promise<IndexedDbBackend>) | null;
  /** Why links of the chain were skipped (technical text for logs). */
  failures: string[];
}

function globalIndexedDb(): IDBFactory | null {
  try {
    return (globalThis as { indexedDB?: IDBFactory }).indexedDB ?? null;
  } catch {
    return null; // some browsers throw on access when storage is blocked
  }
}
function globalLocalStorage(): StorageLike | null {
  try {
    return (globalThis as { localStorage?: StorageLike }).localStorage ?? null;
  } catch {
    return null;
  }
}

function openLocalStorage(storage: StorageLike | null, dbName: string, failures: string[]): LocalStorageBackend | null {
  if (!storage) {
    failures.push('localStorage: not available');
    return null;
  }
  try {
    const ls = new LocalStorageBackend(storage, dbName + ':');
    ls.probe();
    return ls;
  } catch (err) {
    failures.push('localStorage: ' + (err instanceof Error ? err.message : String(err)));
    return null;
  }
}

/** Open IndexedDB and localStorage. Never rejects; the profile store decides which one holds the save. */
export async function openBackendChain(opts: BackendChainOptions): Promise<BackendChainResult> {
  const failures: string[] = [];
  const factory = opts.indexedDB === undefined ? globalIndexedDb() : opts.indexedDB;
  const storage = opts.localStorage === undefined ? globalLocalStorage() : opts.localStorage;
  let indexedDb: IndexedDbBackend | null = null;
  if (factory) {
    try {
      indexedDb = await IndexedDbBackend.open(factory, opts.dbName);
    } catch (err) {
      failures.push('IndexedDB: ' + (err instanceof Error ? err.message : String(err)));
    }
  } else {
    failures.push('IndexedDB: not available');
  }
  const local = openLocalStorage(storage, opts.dbName, failures);
  return { indexedDb, local, retryIndexedDb: factory ? (timeouts) => IndexedDbBackend.open(factory, opts.dbName, timeouts) : null, failures };
}

/** Ask the browser not to evict our data; reports true / false, or null when it does not say. */
export function requestPersistentStorage(done: (granted: boolean | null) => void): void {
  try {
    const nav = (globalThis as { navigator?: { storage?: { persist?: () => Promise<boolean> } } }).navigator;
    void nav?.storage?.persist?.call(nav.storage).then(
      (granted) => done(!!granted),
      () => done(null),
    );
  } catch {
    /* not supported */
  }
}
