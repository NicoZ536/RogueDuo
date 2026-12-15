/**
 * ProfileStore — single owner of the persistent Profile (contract: src/app/api.ts).
 *
 * Storage layout (key → JSON SaveEnvelope):
 *   'profile'          current save
 *   'profile.prev'     the previous good save (rolling second slot; written in the same transaction)
 *   'profile.corrupt'  raw content of a save that could not be read (kept for manual recovery, never loaded)
 *
 * Behaviour
 *  - update() mutates the profile, emits 'change' and schedules a debounced save (≈1 s);
 *    flush() writes immediately; saves are also flushed on visibilitychange→hidden and pagehide.
 *  - Every save moves the last verified save into the second slot before the new one is written. If the current
 *    save cannot be read at start-up, the second slot is loaded and an 'error' event explains what happened.
 *  - Fallback chain IndexedDB → localStorage → memory; each step down emits an 'error' event stating the
 *    consequence in German. Errors raised during start-up are queued and delivered to the first 'error' listener.
 *  - A save written by a NEWER game version is never overwritten: the store runs read-only with a fresh
 *    in-memory profile until the app is updated (or a backup is imported / reset() is called).
 */
import { Emitter } from '../shared/emitter';
import type { Unsubscribe } from '../shared/emitter';
import { SAVE_VERSION } from '../shared/ids';
import type { ClassId } from '../shared/ids';
import { randomId } from '../shared/rng';
import type { ProfileStore, ProfileStoreEvents } from '../app/api';
import type { PlayerLoadout } from '../sim/api';
import { buildLoadout, createProfile, ensureCharacter, profileShapeError, sanitizeProfile } from '../meta/profile';
import { validateTalents } from '../meta/talents';
import { LocalStorageBackend, MemoryBackend, openBackendChain } from './backends';
import type { BackendKind, KvBackend, StorageLike } from './backends';
import { encodeEnvelope, parseEnvelope } from './envelope';
import { MIGRATIONS, MigrationError, migrateProfile } from './migrations';
import type { MigrationTable } from './migrations';
import type { Profile, Settings } from './schema';

export const KEY_PRIMARY = 'profile';
export const KEY_BACKUP = 'profile.prev';
export const KEY_CORRUPT = 'profile.corrupt';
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
  loaded: 'fresh' | 'primary' | 'backup' | 'fresh_after_corruption' | 'fresh_newer_save';
  /** True when saves are disabled because the stored save belongs to a newer game version. */
  readOnly: boolean;
}

/** The store returned by createProfileStore(): the ProfileStore contract plus status and teardown. */
export interface ProfileStoreHandle extends ProfileStore {
  readonly storage: StorageStatus;
  /** Flush pending changes, detach listeners and close the database. */
  dispose(): Promise<void>;
}

type Decoded = { ok: true; profile: Profile; savedAt: number } | { ok: false; reason: 'corrupt' | 'newer' | 'migration'; version?: number };

function decodeSave(json: string, table: MigrationTable, target: number): Decoded {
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

function formatDate(ms: number): string {
  if (!ms) return 'unbekanntem Zeitpunkt';
  const d = new Date(ms);
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())} Uhr`;
}

const MSG = {
  localStorage:
    'Der Gerätespeicher (IndexedDB) ist nicht verfügbar. Dein Spielstand wird im einfachen Browserspeicher abgelegt – der Platz ist begrenzt und der Browser kann ihn eher löschen. Exportiere regelmäßig ein Backup in den Einstellungen.',
  memory:
    'Auf diesem Gerät kann nichts dauerhaft gespeichert werden (z. B. privater Modus oder blockierter Speicher). Dein Fortschritt geht verloren, sobald du die App schließt. Exportiere vorher ein Backup in den Einstellungen.',
  recovered: (date: string): string => `Der letzte Spielstand war beschädigt. Die vorherige Sicherung vom ${date} wurde geladen – Fortschritt danach fehlt möglicherweise.`,
  lost: 'Der Spielstand und seine Sicherung sind beschädigt und konnten nicht geladen werden. Es wurde ein neues Profil angelegt; die beschädigten Daten bleiben für eine Wiederherstellung aufbewahrt. Falls du ein Backup exportiert hast, kannst du es in den Einstellungen importieren.',
  newer: (v: number | undefined): string =>
    `Der gespeicherte Spielstand stammt aus einer neueren Spielversion (Format ${v ?? '?'}). Er wird nicht verändert. Aktualisiere die App, um weiterzuspielen – bis dahin wird nichts gespeichert.`,
  saveFailed: 'Speichern fehlgeschlagen. Deine letzten Änderungen sind noch nicht gesichert; es wird erneut versucht. Schließe die App nicht und exportiere zur Sicherheit ein Backup.',
  degradedToLocal: 'Der Gerätespeicher nimmt keine Daten mehr an. Dein Spielstand wird jetzt im einfachen Browserspeicher abgelegt. Exportiere bitte ein Backup in den Einstellungen.',
  degradedToMemory: 'Dein Spielstand kann nicht mehr auf dem Gerät gespeichert werden (Speicher voll oder gesperrt). Der Fortschritt geht beim Schließen der App verloren – exportiere jetzt ein Backup in den Einstellungen.',
};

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

  // ── choose the backend ────────────────────────────────────────────────────
  let backend: KvBackend;
  let secondary: LocalStorageBackend | null = null;
  if (opts.backend) backend = opts.backend;
  else {
    const chain = await openBackendChain({ indexedDB: opts.indexedDB, localStorage: opts.localStorage, dbName });
    backend = chain.backend;
    secondary = chain.secondary;
  }
  const status: StorageStatus = { kind: backend.kind, persisted: null, loaded: 'fresh', readOnly: false };
  if (!opts.backend) {
    if (backend.kind === 'localstorage') reportError(MSG.localStorage, false);
    else if (backend.kind === 'memory') reportError(MSG.memory, true);
  }

  // ── load ──────────────────────────────────────────────────────────────────
  type SlotScan =
    | { kind: 'empty' }
    | { kind: 'ok'; profile: Profile; raw: string; savedAt: number; from: 'primary' | 'backup'; corruptPrimary?: string }
    | { kind: 'newer'; version?: number }
    | { kind: 'corrupt'; corruptPrimary?: string };

  const readSlot = async (b: KvBackend, key: string): Promise<string | undefined> => {
    try {
      return await b.get(key);
    } catch {
      return undefined;
    }
  };

  /** Read both slots of a backend and decide what it can offer (no side effects). */
  const scan = async (b: KvBackend): Promise<SlotScan> => {
    const rawPrimary = await readSlot(b, KEY_PRIMARY);
    const rawBackup = await readSlot(b, KEY_BACKUP);
    if (rawPrimary === undefined && rawBackup === undefined) return { kind: 'empty' };
    const primary = rawPrimary !== undefined ? decodeSave(rawPrimary, table, target) : null;
    if (primary?.ok) return { kind: 'ok', profile: primary.profile, raw: rawPrimary as string, savedAt: primary.savedAt, from: 'primary' };
    if (primary && primary.reason === 'newer') return { kind: 'newer', version: primary.version };
    const backup = rawBackup !== undefined ? decodeSave(rawBackup, table, target) : null;
    if (backup?.ok) return { kind: 'ok', profile: backup.profile, raw: rawBackup as string, savedAt: backup.savedAt, from: 'backup', corruptPrimary: rawPrimary };
    if (backup && backup.reason === 'newer') return { kind: 'newer', version: backup.version };
    return { kind: 'corrupt', corruptPrimary: rawPrimary };
  };

  /** Keep unreadable data so later saves do not destroy it. */
  const preserveCorrupt = async (raw: string | undefined): Promise<void> => {
    if (raw === undefined) return;
    try {
      await backend.setMany([[KEY_CORRUPT, raw]]);
    } catch {
      /* best effort */
    }
  };

  let profile: Profile;
  /** JSON of the last save known to be good — becomes the second slot on the next write. */
  let lastGood: string | null = null;
  /** The chosen save came from the localStorage fallback and still has to be moved into the main backend. */
  let adoptFromSecondary = false;

  const main = await scan(backend);
  // a save written while a previous session had to fall back to localStorage may be newer than the main one
  const alt: SlotScan = secondary ? await scan(secondary) : { kind: 'empty' };
  if (main.kind === 'newer') {
    status.loaded = 'fresh_newer_save';
    status.readOnly = true;
    profile = freshProfile();
    reportError(MSG.newer(main.version), true);
  } else if (alt.kind === 'ok' && (main.kind !== 'ok' || alt.savedAt > main.savedAt)) {
    profile = alt.profile;
    lastGood = main.kind === 'ok' ? main.raw : null;
    status.loaded = alt.from;
    adoptFromSecondary = true;
    if (main.kind === 'corrupt') await preserveCorrupt(main.corruptPrimary);
    if (alt.from === 'backup' || main.kind === 'corrupt') reportError(MSG.recovered(formatDate(alt.savedAt)), false);
  } else if (main.kind === 'ok') {
    profile = main.profile;
    lastGood = main.raw;
    status.loaded = main.from;
    if (main.from === 'backup') {
      await preserveCorrupt(main.corruptPrimary);
      reportError(MSG.recovered(formatDate(main.savedAt)), false);
    }
  } else if (main.kind === 'corrupt' || alt.kind === 'corrupt') {
    status.loaded = 'fresh_after_corruption';
    profile = freshProfile();
    await preserveCorrupt(main.kind === 'corrupt' ? main.corruptPrimary : alt.kind === 'corrupt' ? alt.corruptPrimary : undefined);
    reportError(MSG.lost, true);
  } else {
    profile = freshProfile();
  }
  validateTalents(profile);

  // ── saving ────────────────────────────────────────────────────────────────
  let dirty = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let chain: Promise<void> = Promise.resolve();
  let disposed = false;

  const degrade = async (json: string): Promise<boolean> => {
    // try the next link of the fallback chain with the current state
    if (opts.backend) return false;
    if (backend.kind === 'indexeddb') {
      const ls = secondary ?? null;
      if (ls) {
        try {
          await ls.setMany(lastGood !== null && lastGood !== json ? [[KEY_BACKUP, lastGood], [KEY_PRIMARY, json]] : [[KEY_PRIMARY, json]]);
          backend.close();
          backend = ls;
          secondary = null;
          status.kind = 'localstorage';
          reportError(MSG.degradedToLocal, false);
          return true;
        } catch {
          /* fall through to memory */
        }
      }
    }
    if (backend.kind !== 'memory') {
      backend.close();
      const mem = new MemoryBackend();
      await mem.setMany([[KEY_PRIMARY, json]]);
      backend = mem;
      secondary = null;
      status.kind = 'memory';
      reportError(MSG.degradedToMemory, true);
      return true;
    }
    return false;
  };

  const writeNow = async (): Promise<void> => {
    if (status.readOnly || !dirty) return;
    dirty = false;
    const json = encodeEnvelope(profile, now());
    const entries: [string, string][] = lastGood !== null && lastGood !== json ? [[KEY_BACKUP, lastGood], [KEY_PRIMARY, json]] : [[KEY_PRIMARY, json]];
    try {
      await backend.setMany(entries);
      lastGood = json;
      emitter.emit('saved', { at: now() });
    } catch {
      if (await degrade(json)) {
        lastGood = json;
        emitter.emit('saved', { at: now() });
      } else {
        dirty = true;
        reportError(MSG.saveFailed, false);
      }
    }
  };

  const enqueueWrite = (): Promise<void> => {
    chain = chain.then(writeNow, writeNow);
    return chain;
  };

  const schedule = (): void => {
    dirty = true;
    if (status.readOnly || disposed) return;
    if (timer !== null) return;
    timer = setTimeout(() => {
      timer = null;
      void enqueueWrite();
    }, debounceMs);
  };

  const flush = (): Promise<void> => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    return enqueueWrite();
  };

  if (adoptFromSecondary && secondary) {
    // move the adopted save into the main backend, then clear the fallback copy
    dirty = true;
    const ls = secondary;
    await flush();
    if (!dirty && backend !== ls) {
      try {
        await ls.remove([KEY_PRIMARY, KEY_BACKUP]);
      } catch {
        /* harmless: the newer main copy wins on the next start */
      }
    }
  } else if (status.loaded === 'fresh') {
    // make sure a profile id exists on disk from the first start on
    dirty = true;
    await flush();
  }

  // ── persistence request & lifecycle hooks ─────────────────────────────────
  if (opts.requestPersistence !== false && backend.kind !== 'memory') {
    try {
      const nav = (globalThis as { navigator?: { storage?: { persist?: () => Promise<boolean>; persisted?: () => Promise<boolean> } } }).navigator;
      const persist = nav?.storage?.persist;
      if (persist) {
        void persist.call(nav.storage).then(
          (granted) => {
            status.persisted = !!granted;
          },
          () => {
            status.persisted = null;
          },
        );
      }
    } catch {
      /* not supported */
    }
  }

  const doc = (globalThis as { document?: Document }).document;
  const win = (globalThis as { window?: Window }).window;
  const onVisibility = (): void => {
    if (doc && doc.visibilityState === 'hidden') void flush();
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
      fn(p);
      p.updatedAt = now();
      schedule();
      emitter.emit('change', { profile: p, what });
    },
    updateSettings(fn: (s: Settings) => void): void {
      store.update('settings', (p) => fn(p.settings));
    },
    flush,
    exportBackup(): string {
      return encodeEnvelope(profile, now());
    },
    async importBackup(json: string): Promise<{ ok: boolean; error?: string }> {
      if (typeof json !== 'string' || json.trim().length === 0) return { ok: false, error: 'Die Sicherung ist leer.' };
      const env = parseEnvelope(json);
      if (!env.ok) {
        if (env.problem === 'not_json') return { ok: false, error: 'Die Sicherung ist keine gültige Datei (kein lesbares JSON). Wurde sie vollständig kopiert?' };
        if (env.problem === 'not_a_save') return { ok: false, error: 'Das ist kein Spielstand von ROGUE DUO – ECLIPSE.' };
        return { ok: false, error: 'Die Prüfsumme stimmt nicht: Die Sicherung ist beschädigt oder wurde verändert und wird nicht importiert.' };
      }
      let upgraded: unknown;
      try {
        upgraded = migrateProfile(env.profile, env.version, target, table);
      } catch (err) {
        if (err instanceof MigrationError && err.code === 'newer') {
          return { ok: false, error: `Die Sicherung stammt aus einer neueren Spielversion (Format ${env.version}, dieses Spiel: ${target}). Aktualisiere die App und versuche es erneut.` };
        }
        return { ok: false, error: `Die Sicherung (Format ${env.version}) kann nicht in das aktuelle Format überführt werden.` };
      }
      const shape = profileShapeError(upgraded);
      if (shape) return { ok: false, error: `Die Sicherung ist unvollständig: ${shape}` };
      const imported = sanitizeProfile(upgraded as Profile);
      imported.version = target;
      validateTalents(imported);
      imported.updatedAt = now();
      profile = imported;
      status.readOnly = false;
      dirty = true;
      await flush();
      emitter.emit('change', { profile: imported, what: 'all' });
      return { ok: true };
    },
    async reset(): Promise<void> {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      await chain;
      try {
        await backend.remove([KEY_PRIMARY, KEY_BACKUP, KEY_CORRUPT]);
        if (secondary) await secondary.remove([KEY_PRIMARY, KEY_BACKUP, KEY_CORRUPT]);
      } catch {
        reportError(MSG.saveFailed, false);
      }
      lastGood = null;
      status.readOnly = false;
      profile = freshProfile();
      dirty = true;
      await flush();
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
