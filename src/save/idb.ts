/**
 * Minimal promise wrapper around IndexedDB: one database, one key/value object store with string values.
 * No dependency on globals — the IDBFactory is passed in (tests use fake-indexeddb).
 */

/** Outcome of a conditional write; `current` is what another writer has stored. */
export type CasResult = { ok: true } | { ok: false; current: string | undefined };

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

/** A read that takes longer than this counts as failed (iOS can leave requests of a lost connection unanswered). */
export const READ_TIMEOUT_MS = 4000;
/** A write that takes longer than this is aborted. */
export const WRITE_TIMEOUT_MS = 8000;

/** Settle with `work`, or abort the transaction and reject after `ms`. */
function withTimeout<T>(work: Promise<T>, tx: IDBTransaction, ms: number, what: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`IndexedDB ${what} timed out`));
      try {
        tx.abort();
      } catch {
        /* already finished */
      }
    }, ms);
    work.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

/**
 * Open (and create / upgrade) a database. Rejects after `timeoutMs`. A 'blocked' event is not a failure: the
 * request stays pending until the other tab lets go, so only the timeout ends the wait.
 */
export function openDatabase(
  factory: IDBFactory,
  name: string,
  version: number,
  upgrade: (db: IDBDatabase, oldVersion: number) => void,
  timeoutMs = 4000,
): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolve, reject) => {
    let settled = false;
    let blocked = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error(blocked ? 'IndexedDB open blocked by another tab' : 'IndexedDB open timed out'));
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
    req.onblocked = () => {
      blocked = true;
    };
  });
}

/** String key/value store on top of one object store. */
export class KvDatabase {
  private constructor(
    private readonly db: IDBDatabase,
    private readonly storeName: string,
  ) {}

  static async open(factory: IDBFactory, name: string, timeoutMs?: number, storeName = 'kv'): Promise<KvDatabase> {
    const db = await openDatabase(factory, name, 1, (d) => {
      if (!d.objectStoreNames.contains(storeName)) d.createObjectStore(storeName);
    }, timeoutMs);
    // another tab upgrading the schema must not be blocked by this connection
    db.onversionchange = () => db.close();
    return new KvDatabase(db, storeName);
  }

  /** Rejects when the value could not be read; undefined means that the key does not exist. */
  async get(key: string): Promise<string | undefined> {
    const tx = this.db.transaction(this.storeName, 'readonly');
    const value = await withTimeout(requestToPromise(tx.objectStore(this.storeName).get(key) as IDBRequest<unknown>), tx, READ_TIMEOUT_MS, 'read');
    return typeof value === 'string' ? value : undefined;
  }

  /** Write several entries in ONE transaction (all or nothing). */
  async setMany(entries: readonly (readonly [string, string])[]): Promise<void> {
    const tx = this.db.transaction(this.storeName, 'readwrite');
    const done = transactionDone(tx);
    const store = tx.objectStore(this.storeName);
    try {
      for (const [key, value] of entries) store.put(value, key);
    } catch (err) {
      done.catch(() => undefined);
      tx.abort(); // nothing of a half-written batch may survive
      throw err;
    }
    await withTimeout(done, tx, WRITE_TIMEOUT_MS, 'write');
  }

  /**
   * Write the entries only if `key` still holds `expected`. Check and write share one transaction, so no other
   * tab can write in between. On a mismatch nothing is written and the stored value is returned.
   */
  async compareAndSet(key: string, expected: string | undefined, entries: readonly (readonly [string, string])[]): Promise<CasResult> {
    const tx = this.db.transaction(this.storeName, 'readwrite');
    const done = transactionDone(tx);
    const store = tx.objectStore(this.storeName);
    let result: CasResult = { ok: true };
    const req = store.get(key) as IDBRequest<unknown>;
    req.onsuccess = () => {
      const current = typeof req.result === 'string' ? req.result : undefined;
      if (current !== expected) {
        result = { ok: false, current };
        return;
      }
      try {
        for (const [k, value] of entries) store.put(value, k);
        // the page may be about to freeze: do not wait for the automatic commit
        tx.commit?.();
      } catch {
        tx.abort(); // rejects `done`
      }
    };
    await withTimeout(done, tx, WRITE_TIMEOUT_MS, 'write');
    return result;
  }

  async remove(keys: readonly string[]): Promise<void> {
    const tx = this.db.transaction(this.storeName, 'readwrite');
    const done = transactionDone(tx);
    const store = tx.objectStore(this.storeName);
    for (const key of keys) store.delete(key);
    await withTimeout(done, tx, WRITE_TIMEOUT_MS, 'write');
  }

  close(): void {
    this.db.close();
  }
}
