/**
 * ProfileStore — single owner of the persistent Profile (contract: src/app/api.ts).
 *
 * Storage layout (key → JSON SaveEnvelope; all keys in ./load.ts):
 *   'profile'          current save
 *   'profile.prev'     the previous good save (rolling second slot; written in the same transaction)
 *   'profile.corrupt'  raw content of a save that could not be decoded (kept for manual recovery, never loaded)
 *   'profile.other'    the save that lost when IndexedDB and localStorage held different ones
 *
 * Behaviour
 *  - update() mutates the profile, emits 'change' and schedules a debounced save (≈1 s);
 *    flush() writes immediately; saves are also flushed on visibilitychange→hidden and pagehide.
 *  - Every save moves the last verified save into the second slot before the new one is written. If the current
 *    save cannot be decoded at start-up, the second slot is loaded and an 'error' event explains what happened.
 *  - Fallback chain IndexedDB → localStorage → memory; each step down emits an 'error' event stating the
 *    consequence in German. Errors raised during start-up are queued and delivered to the first 'error' listener.
 *  - A save written by a NEWER game version is never overwritten: the store runs read-only with a fresh
 *    in-memory profile until the app is updated (or a backup is imported / reset() is called).
 *
 * A save is never overwritten because of a storage problem:
 *  - "Could not be read" is not "does not exist". When reading fails, or IndexedDB does not open although it is
 *    known to hold the save (KEY_HOME), the store runs read-only ('fresh_unreadable') and keeps trying.
 *  - A fallback save in localStorage only replaces the IndexedDB save when it continues the same profile.
 *  - Every write checks in its own transaction that the stored save is still the one this page read or wrote. If
 *    another tab was faster, its save is loaded and the changes since our last save are applied to it again.
 */
import { Emitter } from '../shared/emitter';
import type { Unsubscribe } from '../shared/emitter';
import { SAVE_VERSION } from '../shared/ids';
import type { ClassId } from '../shared/ids';
import { randomId } from '../shared/rng';
import type { ProfileStore, ProfileStoreEvents } from '../app/api';
import type { PlayerLoadout } from '../sim/api';
import { mergeCampaigns } from '../meta/campaign';
import { buildLoadout, createProfile, ensureCharacter } from '../meta/profile';
import { validateTalents } from '../meta/talents';
import { MemoryBackend, requestPersistentStorage } from './backends';
import type { BackendKind, CasResult, KvBackend, StorageLike } from './backends';
import { keepRelayLogin, readBackup, writeBackup } from './backup';
import { encodeEnvelope } from './envelope';
import { setStorageHealth } from './health';
import { KEY_BACKUP, KEY_CORRUPT, KEY_CORRUPT_BACKUP, KEY_HOME, KEY_OTHER, KEY_PRIMARY, KEY_PROBE, KEY_REPLACES, decodeSave, isUntouched, scanWithRetry } from './load';
import type { SlotScan } from './load';
import { MSG } from './messages';
import { MIGRATIONS } from './migrations';
import type { MigrationTable } from './migrations';
import type { Profile, Settings } from './schema';
import { preserve, startUp } from './startup';
import type { LoadedFrom } from './startup';

export { KEY_BACKUP, KEY_CORRUPT, KEY_OTHER, KEY_PRIMARY } from './load';
export const DEFAULT_DB_NAME = 'rogue-duo-eclipse';

export interface ProfileStoreOptions {
  /** IndexedDB factory; undefined = globalThis.indexedDB, null = do not use IndexedDB. */
  indexedDB?: IDBFactory | null;
  /** Web Storage for the fallback; undefined = globalThis.localStorage, null = do not use it. */
  localStorage?: StorageLike | null;
  /** Use exactly this backend (skips the fallback chain). */
  backend?: KvBackend;
  dbName?: string;
  /** Delay between a change and the save it triggers (default 1000 ms). */
  debounceMs?: number;
  /** Pause between attempts to reach an unreadable save (default 5000 ms). */
  retryMs?: number;
  now?: () => number;
  newId?: () => string;
  /** Name of a freshly created profile. */
  defaultName?: string;
  /** Attach visibilitychange / pagehide flushes (default: true when document / window exist). */
  lifecycle?: boolean;
  /** Ask the browser for persistent storage (default true). */
  requestPersistence?: boolean;
  /** Overrides for tests of the migration chain. */
  migrations?: MigrationTable;
  saveVersion?: number;
}

export interface StorageStatus {
  kind: BackendKind;
  /** Result of navigator.storage.persist(): true / false, null = unknown or not supported. */
  persisted: boolean | null;
  /** How the profile was obtained at start-up. */
  loaded: LoadedFrom;
  /** True when saves are disabled to protect a stored save (newer game version, or it cannot be read right now). */
  readOnly: boolean;
}

/** The store returned by createProfileStore(): the ProfileStore contract plus status and teardown. */
export interface ProfileStoreHandle extends ProfileStore {
  readonly storage: StorageStatus;
  /** Flush pending changes, detach listeners and close the database. */
  dispose(): Promise<void>;
}

type ProfileUpdate = (p: Profile) => void;

/** Unsaved updates kept for re-applying them to another tab's save (normally those of one second). */
const MAX_LOG = 20_000;
/** Rounds of "another tab was faster" within one save before the next save tries again. */
const MAX_CONFLICTS = 8;
/** Minimum pause between two notices about another tab. */
const TAB_NOTICE_MS = 60_000;
/** Minimum pause between two attempts to get from memory back to a real storage. */
const RESTORE_MS = 15_000;
/** Time limit when an unreachable IndexedDB is tried again in the background. */
const RETRY_TIMEOUTS: readonly number[] = [3000];

/**
 * An update that put a whole new campaign object in place (co-op merge). Later updates change that very object, so
 * repeating `fn` alone would bring their effects along and they would count twice: keep the state from now.
 */
function frozenCampaign(fn: ProfileUpdate, placed: Profile['campaign']): ProfileUpdate {
  const json = JSON.stringify(placed);
  return (p) => {
    fn(p);
    if (p.campaign === placed) p.campaign = JSON.parse(json) as Profile['campaign'];
  };
}

export async function createProfileStore(opts: ProfileStoreOptions = {}): Promise<ProfileStoreHandle> {
  const now = opts.now ?? ((): number => Date.now());
  const newId = opts.newId ?? ((): string => randomId(8));
  const debounceMs = opts.debounceMs ?? 1000;
  const dbName = opts.dbName ?? DEFAULT_DB_NAME;
  const table = opts.migrations ?? MIGRATIONS;
  const target = opts.saveVersion ?? SAVE_VERSION;
  const emitter = new Emitter<ProfileStoreEvents>();
  const pendingErrors: ProfileStoreEvents['error'][] = [];
  let errorListeners = 0;

  const reportError = (message: string, fatal: boolean): void => {
    if (errorListeners === 0) pendingErrors.push({ message, fatal });
    else emitter.emit('error', { message, fatal });
  };

  const freshProfile = (): Profile => {
    const p = createProfile(opts.defaultName ?? 'Wanderer', { id: newId(), campaignId: newId(), now: now() });
    p.version = target;
    return p;
  };

  // ── load ──────────────────────────────────────────────────────────────────
  const start = await startUp(opts.backend, { indexedDB: opts.indexedDB, localStorage: opts.localStorage, dbName }, table, target);
  const { storages } = start;
  let { backend, secondary, lastGood, homeMarked } = start;
  /** Raw content of the primary slot as this page last read or wrote it; anything else is another tab's save. */
  let seen = start.seen;
  let profile = start.profile ?? freshProfile();
  /** The save exists (or may exist) but cannot be read: nothing is written until it can. */
  let unreachable = start.loaded === 'fresh_unreadable';
  const status: StorageStatus = {
    kind: unreachable ? 'memory' : backend.kind,
    persisted: null,
    loaded: start.loaded,
    readOnly: unreachable || start.loaded === 'fresh_newer_save',
  };
  for (const m of start.messages) reportError(m.message, m.fatal);
  validateTalents(profile);

  // ── saving ────────────────────────────────────────────────────────────────
  let dirty = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let chain: Promise<void> = Promise.resolve();
  let disposed = false;
  /** Updates since the last save, to repeat them on top of another tab's save. */
  let log: ProfileUpdate[] = [];
  /** The player did more than look at menus and settings since the start. */
  let played = false;
  /** An unreachable save became readable after the player had started without it. */
  let readableAgain = false;
  /** Content of a write that failed or timed out: it may have reached the disk nevertheless. */
  let uncertain: string | null = null;
  /** Import and reset replace whatever is stored. */
  let forceNext = false;
  /** The storage that was given up for memory, with its state, to return to it when it recovers. */
  let given: { backend: KvBackend; seen: string | undefined; lastGood: string | null; uncertain: string | null; triedAt: number } | null = null;
  let lastTabNotice = -Infinity;

  const publishHealth = (): void => {
    const inMemory = !opts.backend && status.kind === 'memory';
    setStorageHealth(unreachable ? (readableAgain ? 'readable' : 'unreachable') : null, unreachable ? played : inMemory && (given !== null || played));
  };

  /** Remember in localStorage that IndexedDB holds the save (or that it no longer does). */
  const markHome = async (inIndexedDb: boolean): Promise<void> => {
    const ls = storages?.local;
    if (!ls || homeMarked === inIndexedDb) return;
    try {
      if (inIndexedDb) await ls.setMany([[KEY_HOME, 'indexeddb']]);
      else await ls.remove([KEY_HOME]);
      homeMarked = inIndexedDb;
    } catch {
      /* only sharpens the diagnosis of a later start */
    }
  };

  const slots = (json: string): [string, string][] => (lastGood !== null && lastGood !== json ? [[KEY_BACKUP, lastGood], [KEY_PRIMARY, json]] : [[KEY_PRIMARY, json]]);

  /** Write to the current backend; a lost connection is replaced once. Rejects when the storage takes no data. */
  const commit = async (json: string, force: boolean): Promise<CasResult> => {
    const attempt = async (): Promise<CasResult> => {
      if (!force) return backend.compareAndSet(KEY_PRIMARY, seen, slots(json));
      const entries = slots(json);
      if (backend.kind === 'localstorage') entries.push([KEY_REPLACES, '1']);
      await backend.setMany(entries);
      return { ok: true };
    };
    try {
      return await attempt();
    } catch (err) {
      uncertain = json;
      if (!backend.reopen) throw err;
      await backend.reopen();
      return attempt();
    }
  };

  /** The storage refuses to save: continue with the next link of the fallback chain. */
  const degrade = async (json: string, force: boolean): Promise<boolean> => {
    if (opts.backend) return false;
    if (backend.kind === 'indexeddb' && secondary) {
      const ls = secondary;
      try {
        await ls.setMany(force ? [...slots(json), [KEY_REPLACES, '1']] : slots(json));
        backend.close();
        backend = ls;
        secondary = null;
        status.kind = 'localstorage';
        seen = json;
        await markHome(false);
        reportError(MSG.degradedToLocal, false);
        return true;
      } catch {
        /* fall through to memory */
      }
    }
    if (backend.kind === 'memory') return false;
    given = { backend, seen, lastGood, uncertain, triedAt: now() };
    backend.close();
    backend = new MemoryBackend();
    seen = undefined;
    secondary = null;
    status.kind = 'memory';
    reportError(MSG.degradedToMemory, true);
    return true;
  };

  /** In memory after a failure: see whether the real storage takes data again. */
  const restoreGiven = async (): Promise<void> => {
    if (!given || now() - given.triedAt < RESTORE_MS) return;
    given.triedAt = now();
    const g = given;
    try {
      await g.backend.reopen?.(RETRY_TIMEOUTS);
      // a real write proves that there is room again
      await g.backend.setMany([[KEY_PROBE, encodeEnvelope(profile, now())]]);
      await g.backend.remove([KEY_PROBE]);
    } catch {
      g.backend.close();
      return;
    }
    backend = g.backend;
    seen = g.seen;
    lastGood = g.lastGood;
    uncertain = g.uncertain;
    dirty = true;
    status.kind = backend.kind;
    if (backend.kind === 'indexeddb') secondary = storages?.local ?? null;
    given = null;
  };

  const replay = (p: Profile, updates: readonly ProfileUpdate[]): void => {
    for (const fn of updates) {
      const before = p.campaign;
      try {
        fn(p);
      } catch (err) {
        console.warn('[save] an update does not fit the newer save', err);
      }
      // a co-op merge replaces the whole campaign: keep what the newer save has achieved
      if (p.campaign !== before) p.campaign = mergeCampaigns(before, p.campaign);
    }
  };

  /**
   * Another tab stored `raw`: make it our profile and repeat the unsaved updates on it. Returns false when it
   * must not or need not be written again.
   */
  const takeOver = async (raw: string, updates: readonly ProfileUpdate[]): Promise<boolean> => {
    const d = decodeSave(raw, table, target);
    if (!d.ok) {
      if (d.reason === 'newer') {
        status.readOnly = true;
        reportError(MSG.newer(d.version), true);
        return false;
      }
      await preserve(backend, [[KEY_CORRUPT, raw]]);
      seen = raw;
      return true;
    }
    const same = d.profile.id === profile.id;
    const wasUntouched = isUntouched(profile);
    seen = raw;
    lastGood = raw;
    profile = d.profile;
    if (same) replay(profile, updates);
    validateTalents(profile);
    if (!same) {
      // untouched: two tabs opened on the very first start
      if (!wasUntouched) reportError(MSG.otherTabReplaced, false);
    } else if (now() - lastTabNotice >= TAB_NOTICE_MS) {
      lastTabNotice = now();
      reportError(MSG.otherTab, false);
    }
    return same && updates.length > 0;
  };

  /** Nothing but the time stamp differs from the stored save. */
  const unchanged = (): boolean => {
    if (lastGood === null || lastGood !== seen) return false;
    const at = /"updatedAt":(\d+)/.exec(lastGood);
    if (!at) return false;
    const current = profile.updatedAt;
    profile.updatedAt = Number(at[1]);
    const body = JSON.stringify(profile);
    profile.updatedAt = current;
    return lastGood.endsWith(`"profile":${body}}`);
  };

  const writeNow = async (): Promise<void> => {
    if (status.readOnly || (!dirty && !given)) return;
    await restoreGiven();
    if (!dirty) return;
    dirty = false;
    const force = forceNext;
    let batch = log;
    log = [];
    let swapped = false;
    let done = false;
    for (let round = 0; round < MAX_CONFLICTS && !done; round++) {
      // e.g. the start-up check of a second tab: a save without changes would only disturb the tab that plays
      if (!force && !played && unchanged()) {
        done = true;
        break;
      }
      const json = encodeEnvelope(profile, now());
      let res: CasResult;
      try {
        res = await commit(json, force);
      } catch {
        if (!(await degrade(json, force))) {
          reportError(MSG.saveFailed, false);
          break;
        }
        res = { ok: true };
      }
      if (res.ok) {
        seen = json;
        lastGood = json;
        uncertain = null;
        if (force) forceNext = false;
        if (backend.kind === 'indexeddb') await markHome(true);
        emitter.emit('saved', { at: now() });
        done = true;
      } else if (res.current === undefined) {
        seen = undefined; // the browser data was cleared meanwhile
      } else if (res.current === uncertain) {
        seen = uncertain; // our own write had arrived after all
        lastGood = uncertain;
        uncertain = null;
      } else {
        batch = batch.concat(log);
        log = [];
        dirty = false;
        done = !(await takeOver(res.current, batch));
        swapped = true;
      }
    }
    if (!done) dirty = true;
    // what only exists in memory is still unsaved
    if (!done || given) log = batch.concat(log).slice(-MAX_LOG);
    publishHealth();
    if (swapped) emitter.emit('change', { profile, what: 'all' });
  };

  const enqueue = (job: () => Promise<void>): Promise<void> => {
    chain = chain.then(job).catch((err) => console.error('[save] unexpected failure', err));
    return chain;
  };

  const schedule = (): void => {
    dirty = true;
    if (status.readOnly || disposed) return;
    if (timer !== null) return;
    timer = setTimeout(() => {
      timer = null;
      void enqueue(writeNow);
    }, debounceMs);
  };

  const flush = (): Promise<void> => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    return enqueue(writeNow);
  };

  /** Back in view: another tab may have played on in the meantime. */
  const refresh = async (): Promise<void> => {
    if (status.readOnly || dirty || disposed || given) return;
    let raw: string | undefined;
    try {
      raw = await backend.get(KEY_PRIMARY);
    } catch {
      return; // the next save finds out
    }
    if (raw === undefined || raw === seen || dirty) return;
    if (!decodeSave(raw, table, target).ok) return; // decided when there is something to save
    await takeOver(raw, []);
    emitter.emit('change', { profile, what: 'all' });
  };

  // ── an unreadable save ────────────────────────────────────────────────────
  const retryMs = opts.retryMs ?? 5000;

  /** Try to read the save that was unreachable at the start. */
  const recover = async (): Promise<void> => {
    if (!unreachable || readableAgain || disposed) return;
    let next: KvBackend = backend;
    let found: SlotScan;
    try {
      if (storages?.indexedDb) await storages.indexedDb.reopen(RETRY_TIMEOUTS);
      else if (storages?.retryIndexedDb) storages.indexedDb = await storages.retryIndexedDb(RETRY_TIMEOUTS);
      else if (storages) return;
      next = storages?.indexedDb ?? backend;
      found = await scanWithRetry(next, table, target);
    } catch {
      if (next !== backend) next.close();
      return;
    }
    backend = next;
    seen = found.primary;
    if (found.kind === 'ok') lastGood = found.raw;
    if (found.kind === 'empty' || (found.kind === 'ok' && !played)) {
      unreachable = false;
      status.readOnly = false;
      status.kind = backend.kind;
      dirty = true;
      if (found.kind === 'ok') {
        status.loaded = found.from;
        profile = found.profile;
        replay(profile, log);
        validateTalents(profile);
        emitter.emit('change', { profile, what: 'all' });
      } else status.loaded = 'fresh';
      await writeNow();
    } else {
      // the regular start-up decides about it; swapping the profile under a running game would lose either side
      readableAgain = true;
    }
    publishHealth();
  };

  const scheduleRetry = (): void => {
    retryTimer = setTimeout(() => {
      retryTimer = null;
      void enqueue(recover).then(() => {
        if (unreachable && !readableAgain && !disposed) scheduleRetry();
      });
    }, retryMs);
  };

  /** Import / reset: the player decides to replace the save, whatever state the storage is in. */
  const replaceProfile = async (next: Profile, keepPrevious: boolean): Promise<void> => {
    await enqueue(recover);
    if (unreachable) {
      unreachable = false;
      if (storages && backend.kind === 'memory') {
        backend = storages.local ?? backend;
        secondary = null;
        seen = undefined;
        if (backend.kind === 'localstorage') await markHome(false);
        if (backend.kind === 'memory') reportError(MSG.memory, true);
      }
      status.kind = backend.kind;
    }
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    // not in between: a running save could still swap the profile
    await enqueue(async () => {
      if (keepPrevious) {
        // another tab may have saved since: its save is the previous one
        const current = await backend.get(KEY_PRIMARY).catch(() => undefined);
        if (current !== undefined && current !== seen && decodeSave(current, table, target).ok) lastGood = current;
      } else lastGood = null;
      profile = next;
      status.readOnly = false;
      readableAgain = false;
      log = [];
      dirty = true;
      forceNext = true;
      await writeNow();
    });
  };

  if (start.adopt && secondary) {
    // move the adopted save into the main backend, then clear the fallback copy
    dirty = true;
    forceNext = true;
    const ls = secondary;
    await flush();
    // only once the main storage really has it (the flush may have fallen back to memory); a leftover copy is harmless
    if (!dirty && backend === start.backend) await ls.remove([KEY_PRIMARY, KEY_BACKUP, KEY_REPLACES]).catch(() => undefined);
  } else if (status.loaded === 'fresh') {
    // make sure a profile id exists on disk from the first start on
    dirty = true;
    await flush();
  } else if (backend.kind === 'indexeddb' && !status.readOnly) await markHome(true);
  if (unreachable) scheduleRetry();
  publishHealth();

  // ── persistence request & lifecycle hooks ─────────────────────────────────
  if (opts.requestPersistence !== false && backend.kind !== 'memory') requestPersistentStorage((granted) => (status.persisted = granted));

  const doc = (globalThis as { document?: Document }).document;
  const win = (globalThis as { window?: Window }).window;
  const onVisibility = (): void => {
    if (!doc) return;
    if (doc.visibilityState === 'hidden') void flush();
    else void enqueue(unreachable ? recover : refresh);
  };
  const onPageHide = (): void => {
    void flush();
  };
  const useLifecycle = opts.lifecycle ?? true;
  if (useLifecycle) {
    if (doc && typeof doc.addEventListener === 'function') doc.addEventListener('visibilitychange', onVisibility);
    if (win && typeof win.addEventListener === 'function') win.addEventListener('pagehide', onPageHide);
  }

  // ── public surface ────────────────────────────────────────────────────────
  const store: ProfileStoreHandle = {
    get profile(): Profile {
      return profile;
    },
    get storage(): StorageStatus {
      return status;
    },
    on<K extends keyof ProfileStoreEvents>(event: K, fn: (payload: ProfileStoreEvents[K]) => void): Unsubscribe {
      const off = emitter.on(event, fn);
      if (event !== 'error') return off;
      errorListeners++;
      if (pendingErrors.length > 0) {
        const queued = pendingErrors.splice(0, pendingErrors.length);
        for (const e of queued) (fn as (p: ProfileStoreEvents['error']) => void)(e);
      }
      let active = true;
      return () => {
        if (!active) return;
        active = false;
        errorListeners--;
        off();
      };
    },
    update(what, fn): void {
      const p = profile;
      const { campaign } = p;
      fn(p);
      p.updatedAt = now();
      if (what !== 'settings' && what !== 'campaign' && !played) {
        played = true;
        publishHealth();
      }
      // while a save is unreachable only the menu-level changes are repeated on it
      if (log.length < MAX_LOG && !(unreachable && played)) log.push(p.campaign === campaign || given ? fn : frozenCampaign(fn, p.campaign));
      schedule();
      emitter.emit('change', { profile: p, what });
    },
    updateSettings(fn: (s: Settings) => void): void {
      store.update('settings', (p) => fn(p.settings));
    },
    flush,
    exportBackup(): string {
      return writeBackup(profile, now());
    },
    async importBackup(json: string): Promise<{ ok: boolean; error?: string }> {
      const res = readBackup(json, table, target);
      if (!res.ok) return res;
      const imported = res.profile;
      imported.updatedAt = now();
      keepRelayLogin(imported, profile);
      await replaceProfile(imported, true);
      emitter.emit('change', { profile: imported, what: 'all' });
      return { ok: true };
    },
    async reset(): Promise<void> {
      await replaceProfile(freshProfile(), false);
      const old = [KEY_BACKUP, KEY_CORRUPT, KEY_CORRUPT_BACKUP, KEY_OTHER];
      try {
        await backend.remove(old);
        if (secondary) await secondary.remove([KEY_PRIMARY, ...old]);
      } catch {
        reportError(MSG.saveFailed, false);
      }
      emitter.emit('change', { profile, what: 'all' });
    },
    buildLoadout(classId: ClassId): PlayerLoadout {
      const p = profile;
      if (!p.characters[classId]) store.update('character', (q) => void ensureCharacter(q, classId));
      return buildLoadout(p, classId);
    },
    async dispose(): Promise<void> {
      if (disposed) return;
      await flush();
      disposed = true;
      if (retryTimer !== null) clearTimeout(retryTimer);
      if (useLifecycle) {
        if (doc && typeof doc.removeEventListener === 'function') doc.removeEventListener('visibilitychange', onVisibility);
        if (win && typeof win.removeEventListener === 'function') win.removeEventListener('pagehide', onPageHide);
      }
      emitter.clear();
      backend.close();
    },
  };
  return store;
}
