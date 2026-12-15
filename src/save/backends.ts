/**
 * Storage backends for the profile store and the fallback chain IndexedDB → localStorage → memory.
 * Values are JSON strings (SaveEnvelope).
 */
import { KvDatabase } from './idb';

export type BackendKind = 'indexeddb' | 'localstorage' | 'memory';

export interface KvBackend {
  readonly kind: BackendKind;
  get(key: string): Promise<string | undefined>;
  /** Write all entries; atomic where the backend supports it (IndexedDB). */
  setMany(entries: readonly (readonly [string, string])[]): Promise<void>;
  remove(keys: readonly string[]): Promise<void>;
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
  async remove(keys: readonly string[]): Promise<void> {
    for (const k of keys) this.storage.removeItem(this.prefix + k);
  }
  close(): void {
    /* nothing to release */
  }
}

export class IndexedDbBackend implements KvBackend {
  readonly kind = 'indexeddb' as const;
  private constructor(private readonly db: KvDatabase) {}

  /** Opens the database and performs a test read; rejects when IndexedDB is unusable. */
  static async open(factory: IDBFactory, dbName: string): Promise<IndexedDbBackend> {
    const db = await KvDatabase.open(factory, dbName);
    try {
      await db.get('__probe');
    } catch (err) {
      db.close();
      throw err;
    }
    return new IndexedDbBackend(db);
  }
  get(key: string): Promise<string | undefined> {
    return this.db.get(key);
  }
  setMany(entries: readonly (readonly [string, string])[]): Promise<void> {
    return this.db.setMany(entries);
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
  backend: KvBackend;
  /** A usable localStorage backend when the primary is IndexedDB (to pick up saves written during a fallback session). */
  secondary: LocalStorageBackend | null;
  /** Why earlier links of the chain were skipped (technical text for logs). */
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

/** Try IndexedDB, then localStorage, then fall back to memory. Never rejects. */
export async function openBackendChain(opts: BackendChainOptions): Promise<BackendChainResult> {
  const failures: string[] = [];
  const idbFactory = opts.indexedDB === undefined ? globalIndexedDb() : opts.indexedDB;
  const storage = opts.localStorage === undefined ? globalLocalStorage() : opts.localStorage;
  if (idbFactory) {
    try {
      const backend = await IndexedDbBackend.open(idbFactory, opts.dbName);
      return { backend, secondary: openLocalStorage(storage, opts.dbName, []), failures };
    } catch (err) {
      failures.push('IndexedDB: ' + (err instanceof Error ? err.message : String(err)));
    }
  } else {
    failures.push('IndexedDB: not available');
  }
  const ls = openLocalStorage(storage, opts.dbName, failures);
  if (ls) return { backend: ls, secondary: null, failures };
  return { backend: new MemoryBackend(), secondary: null, failures };
}
