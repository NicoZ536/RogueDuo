/**
 * ProfileStore against fake-indexeddb (a fresh in-memory IDBFactory per test), a fake Web Storage and the
 * memory backend. No real browser storage is involved.
 */
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import '@/data/content/items';
import '@/data/content/hub';
import { IndexedDbBackend, LocalStorageBackend, MemoryBackend } from '@/save/backends';
import type { KvBackend, StorageLike } from '@/save/backends';
import { encodeEnvelope, parseEnvelope, profileChecksum } from '@/save/envelope';
import { DEFAULT_DB_NAME, KEY_BACKUP, KEY_CORRUPT, KEY_PRIMARY, createProfileStore } from '@/save/store';
import type { ProfileStoreHandle, ProfileStoreOptions } from '@/save/store';
import { createProfile } from '@/meta/profile';
import { generateItem } from '@/meta/loot';
import type { Profile } from '@/save/schema';
import { SAVE_VERSION } from '@/shared/ids';
import { Rng } from '@/shared/rng';
import { syncCollection } from '@/meta/collection';
import { registerFixtures } from '../meta/fixtures';

class FakeStorage implements StorageLike {
  map = new Map<string, string>();
  failWrites = false;
  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }
  setItem(key: string, value: string): void {
    if (this.failWrites) throw new Error('QuotaExceededError');
    this.map.set(key, String(value));
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

const open: ProfileStoreHandle[] = [];
let clock = 1_700_000_000_000;
let idCounter = 0;

async function makeStore(opts: ProfileStoreOptions = {}): Promise<ProfileStoreHandle> {
  const store = await createProfileStore({ localStorage: null, debounceMs: 15, lifecycle: false, requestPersistence: false, now: () => clock++, newId: () => 'id' + ++idCounter, ...opts });
  open.push(store);
  return store;
}
function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
async function raw(factory: IDBFactory): Promise<IndexedDbBackend> {
  return IndexedDbBackend.open(factory, DEFAULT_DB_NAME);
}
async function readSlot(factory: IDBFactory, key: string): Promise<string | undefined> {
  const b = await raw(factory);
  const v = await b.get(key);
  b.close();
  return v;
}
async function writeSlot(factory: IDBFactory, key: string, value: string): Promise<void> {
  const b = await raw(factory);
  await b.setMany([[key, value]]);
  b.close();
}
function errorsOf(store: ProfileStoreHandle): { message: string; fatal: boolean }[] {
  const list: { message: string; fatal: boolean }[] = [];
  store.on('error', (e) => list.push(e));
  return list;
}

beforeAll(() => registerFixtures());
afterEach(async () => {
  for (const s of open.splice(0)) await s.dispose();
  vi.unstubAllGlobals();
});

describe('start-up and round trip', () => {
  it('creates and immediately persists a fresh profile in IndexedDB', async () => {
    const factory = new IDBFactory();
    const store = await makeStore({ indexedDB: factory, defaultName: 'Mira' });
    expect(store.storage).toMatchObject({ kind: 'indexeddb', loaded: 'fresh', readOnly: false });
    expect(store.profile.name).toBe('Mira');
    expect(store.profile.version).toBe(SAVE_VERSION);
    expect(errorsOf(store)).toEqual([]);
    const saved = parseEnvelope((await readSlot(factory, KEY_PRIMARY)) as string);
    expect(saved.ok && (saved.profile as Profile).id).toBe(store.profile.id);
    expect(await readSlot(factory, KEY_BACKUP)).toBeUndefined();
  });

  it('round-trips the whole profile through IndexedDB', async () => {
    const factory = new IDBFactory();
    const a = await makeStore({ indexedDB: factory });
    const item = generateItem(new Rng(3), { classId: 'vernichter', ilvl: 33, rarity: 'legendary', unique: 'uq_seelenschneider' });
    a.buildLoadout('vernichter');
    a.update('all', (p) => {
      p.activeClass = 'vernichter';
      p.gold = 4321;
      p.soulShards = 12;
      p.materials = { mat_runenstaub: 9 };
      p.inventory.push(item);
      syncCollection(p); // items normally arrive through addItem(), which keeps the collection
      p.campaign.flags.push('seal_1_restored');
      p.campaign.quests.q1 = { progress: [1, 2], state: 'ready' };
      p.characters.vernichter!.talents = { t_root: 2 };
      p.characters.vernichter!.level = 5;
      p.settings.audio.music = 0.25;
      p.appliedGrants = { s1: 7 };
      p.mailbox = [{ ...item, uid: 'mail-1' }];
    });
    await a.flush();
    const snapshot = JSON.parse(JSON.stringify(a.profile)) as Profile;
    await a.dispose();
    const b = await makeStore({ indexedDB: factory });
    expect(b.storage.loaded).toBe('primary');
    expect(b.profile).toEqual(snapshot);
    expect(b.profile.inventory[0]).toEqual(item);
    expect(b.profile.characters.vernichter!.equipment.weapon).toBeDefined();
  });

  it('exposes the ProfileStore contract: update emits change, updateSettings, buildLoadout', async () => {
    const store = await makeStore({ indexedDB: new IDBFactory() });
    const changes: string[] = [];
    store.on('change', (c) => changes.push(c.what));
    const before = store.profile.updatedAt;
    store.update('resources', (p) => {
      p.gold += 5;
    });
    store.updateSettings((s) => {
      s.graphics.showFps = true;
    });
    expect(changes).toEqual(['resources', 'settings']);
    expect(store.profile.updatedAt).toBeGreaterThan(before);
    expect(store.profile.settings.graphics.showFps).toBe(true);
    expect(store.profile.characters.vernichter).toBeUndefined();
    const loadout = store.buildLoadout('vernichter');
    expect(loadout.classId).toBe('vernichter');
    expect(loadout.items.length).toBe(3);
    expect(store.profile.characters.vernichter).toBeDefined(); // created and scheduled for saving
    expect(changes).toEqual(['resources', 'settings', 'character']);
    expect(store.buildLoadout('vernichter').items).toEqual(loadout.items);
    expect(changes.length).toBe(3);
  });
});

describe('debounced saving', () => {
  it('collapses a burst of updates into one save and reports it', async () => {
    const factory = new IDBFactory();
    const store = await makeStore({ indexedDB: factory, debounceMs: 40 });
    let saves = 0;
    store.on('saved', () => saves++);
    for (let i = 0; i < 10; i++) store.update('resources', (p) => p.gold++);
    await wait(5);
    expect(saves).toBe(0);
    const stale = parseEnvelope((await readSlot(factory, KEY_PRIMARY)) as string);
    expect(stale.ok && (stale.profile as Profile).gold).toBe(100);
    await wait(120);
    expect(saves).toBe(1);
    const fresh = parseEnvelope((await readSlot(factory, KEY_PRIMARY)) as string);
    expect(fresh.ok && (fresh.profile as Profile).gold).toBe(110);
  });

  it('flush() writes immediately and is a no-op when nothing changed', async () => {
    const factory = new IDBFactory();
    const store = await makeStore({ indexedDB: factory, debounceMs: 10_000 });
    let saves = 0;
    store.on('saved', () => saves++);
    store.update('resources', (p) => {
      p.gold = 777;
    });
    await store.flush();
    expect(saves).toBe(1);
    const saved = parseEnvelope((await readSlot(factory, KEY_PRIMARY)) as string);
    expect(saved.ok && (saved.profile as Profile).gold).toBe(777);
    await store.flush();
    expect(saves).toBe(1);
  });

  it('flushes when the page is hidden or unloaded', async () => {
    const listeners: Record<string, () => void> = {};
    const doc = { visibilityState: 'visible', addEventListener: (t: string, fn: () => void) => (listeners['doc:' + t] = fn), removeEventListener: vi.fn() };
    const win = { addEventListener: (t: string, fn: () => void) => (listeners['win:' + t] = fn), removeEventListener: vi.fn() };
    vi.stubGlobal('document', doc);
    vi.stubGlobal('window', win);
    const factory = new IDBFactory();
    const store = await makeStore({ indexedDB: factory, debounceMs: 10_000, lifecycle: true });
    expect(Object.keys(listeners).sort()).toEqual(['doc:visibilitychange', 'win:pagehide']);
    const goldOnDisk = async (): Promise<number> => {
      const e = parseEnvelope((await readSlot(factory, KEY_PRIMARY)) as string);
      return e.ok ? (e.profile as Profile).gold : -1;
    };
    store.update('resources', (p) => {
      p.gold = 1;
    });
    listeners['doc:visibilitychange']!(); // still visible: nothing happens
    await wait(20);
    expect(await goldOnDisk()).toBe(100);
    doc.visibilityState = 'hidden';
    listeners['doc:visibilitychange']!();
    await wait(20);
    expect(await goldOnDisk()).toBe(1);
    store.update('resources', (p) => {
      p.gold = 2;
    });
    listeners['win:pagehide']!();
    await wait(20);
    expect(await goldOnDisk()).toBe(2);
    await store.dispose();
    expect(doc.removeEventListener).toHaveBeenCalled();
    expect(win.removeEventListener).toHaveBeenCalled();
  });

  it('requests persistent storage from the browser', async () => {
    const persist = vi.fn(async () => true);
    vi.stubGlobal('navigator', { storage: { persist } });
    const store = await makeStore({ indexedDB: new IDBFactory(), requestPersistence: true });
    await wait(5);
    expect(persist).toHaveBeenCalledTimes(1);
    expect(store.storage.persisted).toBe(true);
  });
});

describe('second slot and corruption recovery', () => {
  async function twoSaves(factory: IDBFactory): Promise<{ first: string; second: string }> {
    const store = await makeStore({ indexedDB: factory });
    store.update('resources', (p) => {
      p.gold = 111;
    });
    await store.flush();
    const first = (await readSlot(factory, KEY_PRIMARY)) as string;
    store.update('resources', (p) => {
      p.gold = 222;
    });
    await store.flush();
    const second = (await readSlot(factory, KEY_PRIMARY)) as string;
    await store.dispose();
    return { first, second };
  }

  it('keeps the previous good save in the second slot', async () => {
    const factory = new IDBFactory();
    const { first, second } = await twoSaves(factory);
    expect(first).not.toBe(second);
    expect(await readSlot(factory, KEY_BACKUP)).toBe(first);
    expect(await readSlot(factory, KEY_PRIMARY)).toBe(second);
  });

  it('recovers from the second slot when the primary save is corrupted, and tells the player', async () => {
    const factory = new IDBFactory();
    const { first, second } = await twoSaves(factory);
    const broken = second.replace('"gold":222', '"gold":999'); // checksum no longer matches
    await writeSlot(factory, KEY_PRIMARY, broken);
    const store = await makeStore({ indexedDB: factory });
    expect(store.storage.loaded).toBe('backup');
    expect(store.profile.gold).toBe(111);
    const errors = errorsOf(store); // queued start-up error is delivered to the first listener
    expect(errors.length).toBe(1);
    expect(errors[0]!.fatal).toBe(false);
    expect(errors[0]!.message).toMatch(/^Der letzte Spielstand war beschädigt\. Die vorherige Sicherung vom \d\d\.\d\d\.\d{4}, \d\d:\d\d Uhr wurde geladen/);
    expect(await readSlot(factory, KEY_CORRUPT)).toBe(broken); // the unreadable data is preserved
    // the next save keeps the good backup in the second slot
    store.update('resources', (p) => {
      p.gold = 333;
    });
    await store.flush();
    expect(await readSlot(factory, KEY_BACKUP)).toBe(first);
    const now = parseEnvelope((await readSlot(factory, KEY_PRIMARY)) as string);
    expect(now.ok && (now.profile as Profile).gold).toBe(333);
  });

  it('also recovers when the primary is truncated or not JSON at all', async () => {
    for (const garbage of ['', '{"format":"rogue-duo-eclipse-save","version":1,"prof', 'null', '[1,2,3]']) {
      const factory = new IDBFactory();
      await twoSaves(factory);
      await writeSlot(factory, KEY_PRIMARY, garbage);
      const store = await makeStore({ indexedDB: factory });
      expect(store.storage.loaded, JSON.stringify(garbage)).toBe('backup');
      expect(store.profile.gold).toBe(111);
    }
  });

  it('starts fresh with a fatal error when both slots are unreadable, keeping the raw data', async () => {
    const factory = new IDBFactory();
    await twoSaves(factory);
    await writeSlot(factory, KEY_PRIMARY, 'garbage-1');
    await writeSlot(factory, KEY_BACKUP, 'garbage-2');
    const store = await makeStore({ indexedDB: factory });
    expect(store.storage.loaded).toBe('fresh_after_corruption');
    expect(store.profile.gold).toBe(100);
    const errors = errorsOf(store);
    expect(errors).toEqual([{ fatal: true, message: expect.stringContaining('beschädigt und konnten nicht geladen werden') }]);
    expect(await readSlot(factory, KEY_CORRUPT)).toBe('garbage-1');
  });

  it('never overwrites a save from a newer game version', async () => {
    const factory = new IDBFactory();
    const future = createProfile('Zukunft', { id: 'future', campaignId: 'c', now: 1 });
    future.version = SAVE_VERSION + 3;
    future.gold = 9999;
    const json = encodeEnvelope(future, 5);
    await writeSlot(factory, KEY_PRIMARY, json);
    const store = await makeStore({ indexedDB: factory });
    expect(store.storage).toMatchObject({ loaded: 'fresh_newer_save', readOnly: true });
    const errors = errorsOf(store);
    expect(errors[0]).toMatchObject({ fatal: true });
    expect(errors[0]!.message).toContain('neueren Spielversion');
    store.update('resources', (p) => {
      p.gold = 1;
    });
    await store.flush();
    await wait(30);
    expect(await readSlot(factory, KEY_PRIMARY)).toBe(json);
    expect(await readSlot(factory, KEY_CORRUPT)).toBeUndefined();
  });

  it('migrates an old save on load (fabricated v0 -> v1) and keeps the old file as the second slot', async () => {
    const factory = new IDBFactory();
    const current = createProfile('Alt', { id: 'old-profile', campaignId: 'c', now: 1 });
    const { gold, ...rest } = current;
    const v0 = { ...rest, version: 0, coins: gold + 400 }; // v0 called the field "coins"
    const oldJson = JSON.stringify({ format: 'rogue-duo-eclipse-save', version: 0, savedAt: 9, checksum: profileChecksum(v0), profile: v0 });
    await writeSlot(factory, KEY_PRIMARY, oldJson);
    const store = await makeStore({
      indexedDB: factory,
      migrations: { 0: (p) => { const { coins, ...r } = p; return { ...r, gold: coins }; } },
      saveVersion: 1,
    });
    expect(store.storage.loaded).toBe('primary');
    expect(store.profile.id).toBe('old-profile');
    expect(store.profile.gold).toBe(500);
    expect(store.profile.version).toBe(1);
    expect((store.profile as unknown as Record<string, unknown>).coins).toBeUndefined();
    store.update('resources', (p) => {
      p.gold += 1;
    });
    await store.flush();
    expect(await readSlot(factory, KEY_BACKUP)).toBe(oldJson);
    const saved = parseEnvelope((await readSlot(factory, KEY_PRIMARY)) as string);
    expect(saved.ok && saved.version).toBe(1);
  });
});

describe('backup export / import', () => {
  it('exports a verifiable envelope and imports it into another device', async () => {
    const a = await makeStore({ indexedDB: new IDBFactory() });
    a.buildLoadout('vernichter');
    a.update('all', (p) => {
      p.gold = 5000;
      p.campaign.flags.push('seal_2_restored');
    });
    const backup = a.exportBackup();
    const env = parseEnvelope(backup);
    expect(env.ok && (env.profile as Profile).gold).toBe(5000);

    const factoryB = new IDBFactory();
    const b = await makeStore({ indexedDB: factoryB });
    const oldId = b.profile.id;
    const changes: string[] = [];
    b.on('change', (c) => changes.push(c.what));
    expect(await b.importBackup(backup)).toEqual({ ok: true });
    expect(changes).toEqual(['all']);
    expect(b.profile.id).toBe(a.profile.id);
    expect(b.profile.gold).toBe(5000);
    expect(b.profile.campaign.flags).toEqual(['seal_2_restored']);
    // persisted immediately; the replaced profile is still in the second slot
    const primary = parseEnvelope((await readSlot(factoryB, KEY_PRIMARY)) as string);
    const previous = parseEnvelope((await readSlot(factoryB, KEY_BACKUP)) as string);
    expect(primary.ok && (primary.profile as Profile).id).toBe(a.profile.id);
    expect(previous.ok && (previous.profile as Profile).id).toBe(oldId);
  });

  it('rejects a backup with a bad checksum and leaves the profile untouched', async () => {
    const a = await makeStore({ indexedDB: new IDBFactory() });
    a.update('resources', (p) => {
      p.gold = 123;
    });
    const tampered = a.exportBackup().replace('"gold":123', '"gold":999999');
    const b = await makeStore({ indexedDB: new IDBFactory() });
    const before = JSON.stringify(b.profile);
    const res = await b.importBackup(tampered);
    expect(res).toEqual({ ok: false, error: 'Die Prüfsumme stimmt nicht: Die Sicherung ist beschädigt oder wurde verändert und wird nicht importiert.' });
    expect(JSON.stringify(b.profile)).toBe(before);
  });

  it('explains every other import failure in German', async () => {
    const store = await makeStore({ indexedDB: new IDBFactory() });
    const before = store.profile.id;
    const good = store.exportBackup();
    expect((await store.importBackup('')).error).toBe('Die Sicherung ist leer.');
    expect((await store.importBackup(good.slice(0, 80))).error).toContain('kein lesbares JSON');
    expect((await store.importBackup('{"hello":"world"}')).error).toBe('Das ist kein Spielstand von ROGUE DUO – ECLIPSE.');
    const future = createProfile('Z', { id: 'z', campaignId: 'c' });
    future.version = SAVE_VERSION + 1;
    expect((await store.importBackup(encodeEnvelope(future, 1))).error).toBe(`Die Sicherung stammt aus einer neueren Spielversion (Format ${SAVE_VERSION + 1}, dieses Spiel: ${SAVE_VERSION}). Aktualisiere die App und versuche es erneut.`);
    const hollow = { version: SAVE_VERSION, id: 'x', inventory: 'kaputt' };
    const hollowJson = JSON.stringify({ format: 'rogue-duo-eclipse-save', version: SAVE_VERSION, savedAt: 1, checksum: profileChecksum(hollow), profile: hollow });
    expect((await store.importBackup(hollowJson)).error).toBe('Die Sicherung ist unvollständig: Das Inventar des Profils ist beschädigt.');
    const ancient = { version: 0, id: 'x' };
    const ancientJson = JSON.stringify({ format: 'rogue-duo-eclipse-save', version: 0, savedAt: 1, checksum: profileChecksum(ancient), profile: ancient });
    expect((await store.importBackup(ancientJson)).error).toBe('Die Sicherung (Format 0) kann nicht in das aktuelle Format überführt werden.');
    expect(store.profile.id).toBe(before);
  });

  it('migrates old backups on import and repairs missing optional fields', async () => {
    const store = await makeStore({
      indexedDB: new IDBFactory(),
      migrations: { 0: (p) => { const { coins, ...r } = p; return { ...r, gold: coins }; } },
      saveVersion: 1,
    });
    const current = createProfile('Alt', { id: 'imported', campaignId: 'c', now: 1 });
    const { gold: _gold, mailbox: _mailbox, ...rest } = current;
    const v0 = { ...rest, version: 0, coins: 42 };
    const json = JSON.stringify({ format: 'rogue-duo-eclipse-save', version: 0, savedAt: 9, checksum: profileChecksum(v0), profile: v0 });
    expect(await store.importBackup(json)).toEqual({ ok: true });
    expect(store.profile).toMatchObject({ id: 'imported', gold: 42, version: 1, mailbox: [] });
  });
});

describe('fallback chain', () => {
  it('falls back to localStorage when IndexedDB is unavailable and explains the consequence', async () => {
    const storage = new FakeStorage();
    const store = await makeStore({ indexedDB: null, localStorage: storage });
    expect(store.storage.kind).toBe('localstorage');
    const errors = errorsOf(store);
    expect(errors).toEqual([{ fatal: false, message: expect.stringContaining('einfachen Browserspeicher') }]);
    expect(errors[0]!.message).toContain('Backup');
    store.update('resources', (p) => {
      p.gold = 808;
    });
    await store.flush();
    expect(storage.map.has(DEFAULT_DB_NAME + ':' + KEY_PRIMARY)).toBe(true);
    expect(storage.map.has(DEFAULT_DB_NAME + ':' + KEY_BACKUP)).toBe(true);
    await store.dispose();
    const again = await makeStore({ indexedDB: null, localStorage: storage });
    expect(again.storage.loaded).toBe('primary');
    expect(again.profile.gold).toBe(808);
  });

  it('falls back when IndexedDB exists but cannot be opened (e.g. private mode)', async () => {
    const brokenFactory = { open: () => { throw new Error('SecurityError'); } } as unknown as IDBFactory;
    const storage = new FakeStorage();
    const store = await makeStore({ indexedDB: brokenFactory, localStorage: storage });
    expect(store.storage.kind).toBe('localstorage');
    const hanging = { open: () => ({}) } as unknown as IDBFactory; // never fires an event -> open times out
    vi.useFakeTimers();
    const pending = makeStore({ indexedDB: hanging, localStorage: storage });
    await vi.advanceTimersByTimeAsync(9000); // two attempts
    vi.useRealTimers();
    expect((await pending).storage.kind).toBe('localstorage');
  });

  it('runs in memory with a fatal warning when no storage works at all', async () => {
    const dead = new FakeStorage();
    dead.failWrites = true;
    const store = await makeStore({ indexedDB: null, localStorage: dead });
    expect(store.storage.kind).toBe('memory');
    const errors = errorsOf(store);
    expect(errors).toEqual([{ fatal: true, message: expect.stringContaining('geht verloren, sobald du die App schließt') }]);
    // the game stays playable and export still works
    store.update('resources', (p) => {
      p.gold = 5;
    });
    await store.flush();
    const env = parseEnvelope(store.exportBackup());
    expect(env.ok && (env.profile as Profile).gold).toBe(5);
    const none = await makeStore({ indexedDB: null, localStorage: null });
    expect(none.storage.kind).toBe('memory');
  });

  it('degrades to localStorage when IndexedDB stops accepting writes mid-session', async () => {
    const factory = new IDBFactory();
    const storage = new FakeStorage();
    const store = await makeStore({ indexedDB: factory, localStorage: storage });
    expect(store.storage.kind).toBe('indexeddb');
    const errors = errorsOf(store);
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = () => {
      throw new Error('QuotaExceededError');
    };
    try {
      store.update('resources', (p) => {
        p.gold = 4242;
      });
      await store.flush();
    } finally {
      IDBObjectStore.prototype.put = put;
    }
    expect(store.storage.kind).toBe('localstorage');
    expect(errors).toEqual([{ fatal: false, message: expect.stringContaining('einfachen Browserspeicher') }]);
    const saved = parseEnvelope(storage.map.get(DEFAULT_DB_NAME + ':' + KEY_PRIMARY) as string);
    expect(saved.ok && (saved.profile as Profile).gold).toBe(4242);
    await store.dispose();
    // next start: IndexedDB works again but holds the older save -> ... the newer localStorage copy must not be lost
    const again = await makeStore({ indexedDB: factory, localStorage: storage });
    expect(again.profile.gold).toBe(4242);
  });

  it('adopts a save written during a localStorage session once IndexedDB works again', async () => {
    const storage = new FakeStorage();
    const first = await makeStore({ indexedDB: null, localStorage: storage });
    first.update('resources', (p) => {
      p.gold = 606;
    });
    await first.flush();
    const id = first.profile.id;
    await first.dispose();
    const factory = new IDBFactory();
    const second = await makeStore({ indexedDB: factory, localStorage: storage });
    expect(second.storage.kind).toBe('indexeddb');
    expect(second.profile.id).toBe(id);
    expect(second.profile.gold).toBe(606);
    const moved = parseEnvelope((await readSlot(factory, KEY_PRIMARY)) as string);
    expect(moved.ok && (moved.profile as Profile).gold).toBe(606);
    expect(storage.map.has(DEFAULT_DB_NAME + ':' + KEY_PRIMARY)).toBe(false);
  });

  it('retries after a failed save with an explicit backend and reports the failure', async () => {
    class Flaky extends MemoryBackend {
      fail = false;
      override async setMany(entries: readonly (readonly [string, string])[]): Promise<void> {
        if (this.fail) throw new Error('disk full');
        return super.setMany(entries);
      }
    }
    const backend = new Flaky();
    const store = await makeStore({ backend: backend as KvBackend });
    const errors = errorsOf(store);
    backend.fail = true;
    store.update('resources', (p) => {
      p.gold = 31;
    });
    await store.flush();
    expect(errors).toEqual([{ fatal: false, message: expect.stringContaining('Speichern fehlgeschlagen') }]);
    backend.fail = false;
    await store.flush(); // still dirty: retried
    const saved = parseEnvelope(backend.data.get(KEY_PRIMARY) as string);
    expect(saved.ok && (saved.profile as Profile).gold).toBe(31);
  });
});

describe('reset', () => {
  it('deletes every slot and starts with a new profile', async () => {
    const factory = new IDBFactory();
    const store = await makeStore({ indexedDB: factory });
    store.update('resources', (p) => {
      p.gold = 999;
    });
    await store.flush();
    store.update('resources', (p) => {
      p.gold = 1000;
    });
    await store.flush();
    const oldId = store.profile.id;
    const changes: string[] = [];
    store.on('change', (c) => changes.push(c.what));
    await store.reset();
    expect(changes).toEqual(['all']);
    expect(store.profile.id).not.toBe(oldId);
    expect(store.profile.gold).toBe(100);
    expect(await readSlot(factory, KEY_BACKUP)).toBeUndefined();
    const saved = parseEnvelope((await readSlot(factory, KEY_PRIMARY)) as string);
    expect(saved.ok && (saved.profile as Profile).id).toBe(store.profile.id);
    await store.dispose();
    const again = await makeStore({ indexedDB: factory });
    expect(again.profile.id).toBe(store.profile.id);
  });
});

describe('localStorage backend', () => {
  it('prefixes keys and probes usability', async () => {
    const storage = new FakeStorage();
    const b = new LocalStorageBackend(storage, 'pre:');
    b.probe();
    await b.setMany([['a', '1'], ['b', '2']]);
    expect([...storage.map.keys()].sort()).toEqual(['pre:a', 'pre:b']);
    expect(await b.get('a')).toBe('1');
    expect(await b.get('zzz')).toBeUndefined();
    await b.remove(['a']);
    expect(await b.get('a')).toBeUndefined();
    storage.failWrites = true;
    expect(() => b.probe()).toThrow();
  });
});
