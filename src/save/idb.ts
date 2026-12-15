/**
 * Minimal promise wrapper around IndexedDB: one database, one key/value object store with string values.
 * No dependency on globals — the IDBFactory is passed in (tests use fake-indexeddb).
 */

export function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

export function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

/** Open (and create / upgrade) a database. Rejects when blocked for longer than `timeoutMs`. */
export function openDatabase(
  factory: IDBFactory,
  name: string,
  version: number,
  upgrade: (db: IDBDatabase, oldVersion: number) => void,
  timeoutMs = 4000,
): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('IndexedDB open timed out'));
      }
    }, timeoutMs);
    const finish = (fn: () => void): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };
    let req: IDBOpenDBRequest;
    try {
      req = factory.open(name, version);
    } catch (err) {
      finish(() => reject(err instanceof Error ? err : new Error(String(err))));
      return;
    }
    req.onupgradeneeded = (ev) => {
      try {
        upgrade(req.result, ev.oldVersion);
      } catch (err) {
        finish(() => reject(err instanceof Error ? err : new Error(String(err))));
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      if (settled) {
        db.close();
        return;
      }
      finish(() => resolve(db));
    };
    req.onerror = () => finish(() => reject(req.error ?? new Error('IndexedDB open failed')));
    req.onblocked = () => finish(() => reject(new Error('IndexedDB open blocked by another tab')));
  });
}

/** String key/value store on top of one object store. */
export class KvDatabase {
  private constructor(
    private readonly db: IDBDatabase,
    private readonly storeName: string,
  ) {}

  static async open(factory: IDBFactory, name: string, storeName = 'kv'): Promise<KvDatabase> {
    const db = await openDatabase(factory, name, 1, (d) => {
      if (!d.objectStoreNames.contains(storeName)) d.createObjectStore(storeName);
    });
    // another tab upgrading the schema must not be blocked by this connection
    db.onversionchange = () => db.close();
    return new KvDatabase(db, storeName);
  }

  async get(key: string): Promise<string | undefined> {
    const tx = this.db.transaction(this.storeName, 'readonly');
    const value = await requestToPromise(tx.objectStore(this.storeName).get(key) as IDBRequest<unknown>);
    return typeof value === 'string' ? value : undefined;
  }

  /** Write several entries in ONE transaction (all or nothing). */
  async setMany(entries: readonly (readonly [string, string])[]): Promise<void> {
    const tx = this.db.transaction(this.storeName, 'readwrite');
    const done = transactionDone(tx);
    const store = tx.objectStore(this.storeName);
    for (const [key, value] of entries) store.put(value, key);
    await done;
  }

  async remove(keys: readonly string[]): Promise<void> {
    const tx = this.db.transaction(this.storeName, 'readwrite');
    const done = transactionDone(tx);
    const store = tx.objectStore(this.storeName);
    for (const key of keys) store.delete(key);
    await done;
  }

  close(): void {
    this.db.close();
  }
}
