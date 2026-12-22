/**
 * Fault injection: whatever the storage does (does not open, hangs, fails to read, is written by a second tab),
 * an existing save must survive and the player must be told.
 */
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import '@/data/content/items';
import '@/data/content/hub';
import { IndexedDbBackend, MemoryBackend } from '@/save/backends';
import type { StorageLike } from '@/save/backends';
import { parseEnvelope } from '@/save/envelope';
import { storageHealth } from '@/save/health';
import { KEY_HOME, KEY_OTHER } from '@/save/load';
import { DEFAULT_DB_NAME, KEY_BACKUP, KEY_PRIMARY, createProfileStore } from '@/save/store';
import type { ProfileStoreHandle, ProfileStoreOptions } from '@/save/store';
import { refreshQuests, setActiveClass } from '@/meta';
import { mergeCampaigns } from '@/meta/campaign';
import type { Profile } from '@/save/schema';
import { registerFixtures } from '../meta/fixtures';

class FakeStorage implements StorageLike {
  map = new Map<string, string>();
  failWrites = false;
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.failWrites) throw new Error('QuotaExceededError');
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  save(): Profile | null {
    return decode(this.map.get(`${DEFAULT_DB_NAME}:${KEY_PRIMARY}`));
  }
}

/** IndexedDB whose open() can be broken like a real device breaks it. */
class FaultyFactory {
  readonly real = new IDBFactory();
  mode: 'ok' | 'error' | 'throw' | 'hang' | 'blocked' = 'ok';
  /** Number of faulty opens before it works again (Infinity = until changed). */
  faults = Infinity;
  opens = 0;
  readonly open = (name: string, version?: number): IDBOpenDBRequest => {
    this.opens++;
    if (this.mode === 'ok' || this.faults <= 0) return this.real.open(name, version) as unknown as IDBOpenDBRequest;
    this.faults--;
    if (this.mode === 'throw') throw new Error('SecurityError');
    const req = { error: new Error('Connection to Indexed Database server lost') } as unknown as IDBOpenDBRequest & Record<'onerror' | 'onblocked', (() => void) | null>;
    const mode = this.mode;
    setTimeout(() => (mode === 'error' ? req.onerror?.() : mode === 'blocked' ? req.onblocked?.() : undefined), 0);
    return req;
  };
  get idb(): IDBFactory {
    return this as unknown as IDBFactory;
  }
  async read(key: string): Promise<Profile | null> {
    const b = await IndexedDbBackend.open(this.real as unknown as globalThis.IDBFactory, DEFAULT_DB_NAME);
    const raw = await b.get(key);
    b.close();
    return decode(raw);
  }
}

function decode(raw: string | undefined): Profile | null {
  const env = raw === undefined ? null : parseEnvelope(raw);
  return env?.ok ? (env.profile as Profile) : null;
}

const open: ProfileStoreHandle[] = [];
let clock = 1_700_000_000_000;
let idCounter = 0;
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function start(opts: ProfileStoreOptions): Promise<ProfileStoreHandle & { errors: { message: string; fatal: boolean }[] }> {
  const store = await createProfileStore({ localStorage: null, debounceMs: 15, retryMs: 100_000, lifecycle: false, requestPersistence: false, now: () => clock++, newId: () => 'id' + ++idCounter, ...opts });
  open.push(store);
  const errors: { message: string; fatal: boolean }[] = [];
  store.on('error', (e) => errors.push(e));
  return Object.assign(store, { errors });
}
/** What src/app/boot.ts does right after creating the store. */
function boot(store: ProfileStoreHandle): void {
  store.update('campaign', (p) => void refreshQuests(p));
}
const setGold = (store: ProfileStoreHandle, gold: number): void => store.update('resources', (p) => void (p.gold = gold));

async function established(factory: FaultyFactory, storage: FakeStorage | null): Promise<string> {
  const s = await start({ indexedDB: factory.idb, localStorage: storage });
  boot(s);
  s.update('character', (p) => void setActiveClass(p, 'vernichter'));
  setGold(s, 99999);
  await s.flush();
  const id = s.profile.id;
  await s.dispose();
  return id;
}

beforeAll(() => registerFixtures());
afterEach(async () => {
  vi.useRealTimers();
  for (const s of open.splice(0)) await s.dispose();
  vi.unstubAllGlobals();
});

describe('IndexedDB does not open at launch', () => {
  it('a single failed open is retried and goes unnoticed', async () => {
    for (const mode of ['error', 'throw'] as const) {
      const factory = new FaultyFactory();
      const id = await established(factory, new FakeStorage());
      factory.mode = mode;
      factory.faults = 1;
      const s = await start({ indexedDB: factory.idb, localStorage: new FakeStorage() });
      expect(s.storage).toMatchObject({ kind: 'indexeddb', loaded: 'primary', readOnly: false });
      expect(s.profile).toMatchObject({ id, gold: 99999 });
      expect(s.errors).toEqual([]);
    }
  });

  it.each(['error', 'throw', 'hang', 'blocked'] as const)('open keeps failing (%s): the save survives, nothing is written, the player is told', async (mode) => {
    const factory = new FaultyFactory();
    const storage = new FakeStorage();
    const id = await established(factory, storage);

    factory.mode = mode;
    if (mode === 'hang' || mode === 'blocked') vi.useFakeTimers();
    const pending = start({ indexedDB: factory.idb, localStorage: storage });
    if (mode === 'hang' || mode === 'blocked') await vi.advanceTimersByTimeAsync(9000);
    vi.useRealTimers();
    const broken = await pending;
    expect(broken.storage).toMatchObject({ kind: 'memory', loaded: 'fresh_unreadable', readOnly: true });
    expect(broken.errors).toEqual([{ fatal: true, message: expect.stringContaining('Er ist nicht gelöscht und wird nicht überschrieben') }]);
    expect(broken.errors[0]!.message).toContain('lade die App neu');
    boot(broken);
    broken.update('character', (p) => void setActiveClass(p, 'paladin'));
    setGold(broken, 1);
    await broken.flush();
    await wait(40);
    expect(storage.save()).toBeNull(); // no competing save
    await broken.dispose();

    factory.mode = 'ok';
    const next = await start({ indexedDB: factory.idb, localStorage: storage });
    boot(next);
    await next.flush();
    await wait(40);
    expect(next.profile).toMatchObject({ id, gold: 99999 });
    expect(await factory.read(KEY_PRIMARY)).toMatchObject({ id, gold: 99999 });
    expect((await factory.read(KEY_BACKUP))?.id).toBe(id);
  });

  it('a slow open within the time limit is not a failure', async () => {
    const factory = new FaultyFactory();
    const id = await established(factory, new FakeStorage());
    const slow = {
      open: (name: string, version: number) => {
        const proxy = {} as Record<string, unknown>;
        setTimeout(() => {
          const req = factory.real.open(name, version);
          req.onsuccess = () => {
            proxy.result = req.result;
            (proxy.onsuccess as () => void)();
          };
        }, 60);
        return proxy;
      },
    } as unknown as IDBFactory;
    const s = await start({ indexedDB: slow as unknown as globalThis.IDBFactory, localStorage: new FakeStorage() });
    expect(s.profile.id).toBe(id);
  });

  it('a stand-in save from localStorage never beats the real one, even without the marker of this version', async () => {
    const factory = new FaultyFactory();
    const storage = new FakeStorage();
    const id = await established(factory, storage);
    storage.map.delete(`${DEFAULT_DB_NAME}:${KEY_HOME}`); // saved by an older app version

    factory.mode = 'error';
    const standIn = await start({ indexedDB: factory.idb, localStorage: storage });
    expect(standIn.storage).toMatchObject({ kind: 'localstorage', readOnly: false });
    expect(standIn.errors[0]!.message).toContain('Dein Spielstand ist nicht gelöscht');
    boot(standIn);
    standIn.update('character', (p) => void setActiveClass(p, 'paladin'));
    await standIn.flush();
    const standInId = standIn.profile.id;
    await standIn.dispose();

    factory.mode = 'ok';
    for (let launch = 0; launch < 2; launch++) {
      const s = await start({ indexedDB: factory.idb, localStorage: storage });
      expect(s.profile).toMatchObject({ id, gold: 99999 });
      expect(s.errors.map((e) => e.message.slice(0, 32))).toEqual(launch === 0 ? ['Dein ursprünglicher Spielstand is'.slice(0, 32)] : []);
      boot(s);
      s.updateSettings((x) => void (x.graphics.showFps = launch === 0));
      await s.flush();
      await s.dispose();
    }
    expect(await factory.read(KEY_PRIMARY)).toMatchObject({ id, gold: 99999 });
    expect(await factory.read(KEY_BACKUP)).toMatchObject({ id, gold: 99999 });
    expect((await factory.read(KEY_OTHER))?.id).toBe(standInId); // set aside, not destroyed
  });

  it('without localStorage it stays in memory and saves nothing either', async () => {
    const factory = new FaultyFactory();
    const id = await established(factory, null);
    factory.mode = 'error';
    const s = await start({ indexedDB: factory.idb, localStorage: null });
    expect(s.storage).toMatchObject({ kind: 'memory', readOnly: true, loaded: 'fresh_unreadable' });
    await s.dispose();
    expect((await factory.read(KEY_PRIMARY))?.id).toBe(id);
  });
});

describe('the way out of an unreadable save', () => {
  it('loads the save by itself as soon as it can be read, keeping settings changed in the meantime', async () => {
    const factory = new FaultyFactory();
    const storage = new FakeStorage();
    const id = await established(factory, storage);
    factory.mode = 'error';
    const s = await start({ indexedDB: factory.idb, localStorage: storage, retryMs: 20 });
    boot(s);
    s.updateSettings((x) => void (x.audio.music = 0.11));
    expect(storageHealth()).toEqual({ problem: 'unreachable', unsaved: false });
    const changes: string[] = [];
    s.on('change', (c) => changes.push(c.what));
    factory.mode = 'ok';
    await vi.waitFor(() => expect(s.storage.readOnly).toBe(false), 3000);
    expect(s.storage).toMatchObject({ kind: 'indexeddb', loaded: 'primary' });
    expect(s.profile).toMatchObject({ id, gold: 99999 });
    expect(s.profile.settings.audio.music).toBe(0.11);
    expect(changes).toContain('all');
    // the report follows the first write of the merged settings
    await vi.waitFor(() => expect(storageHealth()).toEqual({ problem: null, unsaved: false }), 3000);
    setGold(s, 100_000);
    await s.flush();
    expect(await factory.read(KEY_PRIMARY)).toMatchObject({ id, gold: 100_000 });
  });

  it('does not swap the profile under a running game: it only reports that a reload helps', async () => {
    const factory = new FaultyFactory();
    const storage = new FakeStorage();
    const id = await established(factory, storage);
    factory.mode = 'error';
    const s = await start({ indexedDB: factory.idb, localStorage: storage, retryMs: 20 });
    s.update('character', (p) => void setActiveClass(p, 'paladin'));
    const own = s.profile.id;
    expect(storageHealth()).toEqual({ problem: 'unreachable', unsaved: true });
    factory.mode = 'ok';
    await vi.waitFor(() => expect(storageHealth().problem).toBe('readable'), 3000);
    expect(s.profile.id).toBe(own);
    await s.flush();
    expect(await factory.read(KEY_PRIMARY)).toMatchObject({ id, gold: 99999 });
  });

  it('starts saving when it turns out that there was no save yet', async () => {
    const factory = new FaultyFactory();
    factory.mode = 'error';
    const s = await start({ indexedDB: factory.idb, localStorage: null, retryMs: 20 });
    s.update('character', (p) => void setActiveClass(p, 'paladin'));
    factory.mode = 'ok';
    await vi.waitFor(() => expect(s.storage.readOnly).toBe(false), 3000);
    await s.flush();
    expect((await factory.read(KEY_PRIMARY))?.id).toBe(s.profile.id);
  });

  it('importing a backup or deleting the save works while IndexedDB is down and is respected later', async () => {
    for (const action of ['import', 'reset'] as const) {
      const factory = new FaultyFactory();
      const storage = new FakeStorage();
      await established(factory, storage);
      const other = await start({ backend: new MemoryBackend() });
      setGold(other, 4711);
      const backup = other.exportBackup();

      factory.mode = 'throw';
      const s = await start({ indexedDB: factory.idb, localStorage: storage });
      if (action === 'import') expect(await s.importBackup(backup)).toEqual({ ok: true });
      else await s.reset();
      expect(s.storage).toMatchObject({ kind: 'localstorage', readOnly: false });
      const chosen = s.profile.id;
      expect(storage.save()?.id).toBe(chosen);
      await s.dispose();

      factory.mode = 'ok';
      const next = await start({ indexedDB: factory.idb, localStorage: storage });
      expect(next.profile.id, action).toBe(chosen);
      expect((await factory.read(KEY_PRIMARY))?.id).toBe(chosen);
    }
  });
});

describe('reading fails although the database is open', () => {
  /** Rejects reads of the save slots, optionally only some of them or only for a while. */
  class DeafBackend extends MemoryBackend {
    deaf: string[] = [];
    reads = Infinity;
    override async get(key: string): Promise<string | undefined> {
      if (this.deaf.includes(key) && this.reads-- > 0) throw new Error('Connection to Indexed Database server lost');
      return super.get(key);
    }
  }
  async function saved(): Promise<{ backend: DeafBackend; before: Map<string, string>; id: string }> {
    const backend = new DeafBackend();
    const s = await start({ backend });
    s.update('character', (p) => void setActiveClass(p, 'vernichter'));
    setGold(s, 99999);
    await s.flush();
    setGold(s, 100_001);
    await s.flush();
    await s.dispose();
    return { backend, before: new Map(backend.data), id: s.profile.id };
  }

  it.each([[[KEY_PRIMARY, KEY_BACKUP]], [[KEY_PRIMARY]], [[KEY_BACKUP]]])('failing reads of %j leave every slot untouched and are reported', async (deaf) => {
    const { backend, before, id } = await saved();
    backend.deaf = deaf;
    const s = await start({ backend });
    expect(s.storage).toMatchObject({ loaded: 'fresh_unreadable', readOnly: true });
    expect(s.errors).toEqual([{ fatal: true, message: expect.stringContaining('kann gerade nicht gelesen werden') }]);
    boot(s);
    setGold(s, 3);
    await s.flush();
    await wait(40);
    await s.dispose();
    expect(backend.data).toEqual(before);
    backend.deaf = [];
    const next = await start({ backend });
    expect(next.profile).toMatchObject({ id, gold: 100_001 });
  });

  it('one failed read is repeated', async () => {
    const { backend, id } = await saved();
    backend.deaf = [KEY_PRIMARY];
    backend.reads = 1;
    const s = await start({ backend });
    expect(s.storage.loaded).toBe('primary');
    expect(s.profile.id).toBe(id);
    expect(s.errors).toEqual([]);
  });

  it('IndexedDB requests that never answer time out instead of blocking the start', async () => {
    const factory = new FaultyFactory();
    const storage = new FakeStorage();
    const id = await established(factory, storage);
    const get = IDBObjectStore.prototype.get;
    const spy = vi.spyOn(IDBObjectStore.prototype, 'get').mockImplementation(function (this: IDBObjectStore, key) {
      return key === '__probe' ? get.call(this, key) : ({ onsuccess: null, onerror: null } as never);
    });
    const { READ_TIMEOUT_MS } = await import('@/save/idb');
    expect(READ_TIMEOUT_MS).toBeLessThanOrEqual(5000);
    let s: Awaited<ReturnType<typeof start>>;
    try {
      s = await start({ indexedDB: factory.idb, localStorage: storage });
    } finally {
      spy.mockRestore();
    }
    expect(s.storage).toMatchObject({ loaded: 'fresh_unreadable', readOnly: true });
    expect(await factory.read(KEY_PRIMARY)).toMatchObject({ id, gold: 99999 });
  });
});

describe('two tabs on one database', () => {
  async function twoTabs(): Promise<{ factory: FaultyFactory; a: Awaited<ReturnType<typeof start>>; b: Awaited<ReturnType<typeof start>>; id: string }> {
    const factory = new FaultyFactory();
    const id = await established(factory, null);
    const a = await start({ indexedDB: factory.idb });
    boot(a);
    await a.flush();
    const b = await start({ indexedDB: factory.idb });
    boot(b);
    await b.flush();
    return { factory, a, b, id };
  }

  it('an older in-memory profile does not overwrite newer progress; its own change is kept', async () => {
    const { factory, a, b } = await twoTabs();
    setGold(b, 77777);
    await b.flush();
    b.update('campaign', (p) => void p.campaign.flags.push('seal_1_restored'));
    await b.flush();
    const changes: string[] = [];
    a.on('change', (c) => changes.push(c.what));
    a.updateSettings((x) => void (x.audio.music = 0.05));
    await a.flush();
    for (const p of [a.profile, (await factory.read(KEY_PRIMARY))!]) {
      expect(p.gold).toBe(77777);
      expect(p.campaign.flags).toContain('seal_1_restored');
      expect(p.settings.audio.music).toBe(0.05);
    }
    expect((await factory.read(KEY_BACKUP))!.gold).toBe(77777);
    expect(changes).toEqual(['settings', 'all']);
    expect(a.errors).toEqual([{ fatal: false, message: expect.stringContaining('In einem anderen Tab wurde weitergespielt') }]);
    // and back: tab B takes over what A has stored
    b.update('resources', (p) => void (p.gold += 3));
    await b.flush();
    expect(await factory.read(KEY_PRIMARY)).toMatchObject({ gold: 77780, settings: { audio: { music: 0.05 } } });
  });

  it('alternating changes in both tabs add up', async () => {
    const { factory, a, b } = await twoTabs();
    for (let i = 0; i < 10; i++) {
      a.update('resources', (p) => void (p.gold += 1));
      b.update('resources', (p) => void (p.gold += 100));
      await Promise.all([a.flush(), b.flush()]);
    }
    expect((await factory.read(KEY_PRIMARY))!.gold).toBe(99999 + 1010);
    expect(a.errors.length + b.errors.length).toBe(2); // one notice per tab, not one per save
  });

  it('merely opening a second tab writes nothing', async () => {
    const factory = new FaultyFactory();
    await established(factory, null);
    const a = await start({ indexedDB: factory.idb });
    const saves: number[] = [];
    const b = await start({ indexedDB: factory.idb });
    b.on('saved', (e) => saves.push(e.at));
    boot(b);
    await b.flush();
    expect(saves).toEqual([]);
    setGold(a, 5);
    await a.flush();
    expect(a.errors).toEqual([]); // the playing tab was not disturbed
    expect(b.errors).toEqual([]);
  });

  it('a replayed co-op merge keeps what the other tab has achieved', async () => {
    const { a, b } = await twoTabs();
    b.update('campaign', (p) => void p.campaign.flags.push('from_b'));
    await b.flush();
    const merged = mergeCampaigns(a.profile.campaign, { ...a.profile.campaign, flags: ['from_partner'] });
    a.update('campaign', (p) => void (p.campaign = merged));
    await a.flush();
    expect(a.profile.campaign.flags).toEqual(expect.arrayContaining(['from_b', 'from_partner']));
  });

  it('progress made right after a co-op merge counts once when it is replayed', async () => {
    const { a, b } = await twoTabs();
    b.update('resources', (p) => void (p.gold += 1));
    await b.flush();
    const merged = mergeCampaigns(a.profile.campaign, a.profile.campaign);
    a.update('campaign', (p) => void (p.campaign = merged));
    a.update('campaign', (p) => void p.campaign.ngPlusLevel++);
    await a.flush();
    expect(a.profile.gold).toBe(100_000);
    expect(a.profile.campaign.ngPlusLevel).toBe(1);
  });

  it('a tab that comes back into view shows the newest save', async () => {
    const listeners: Record<string, () => void> = {};
    const doc = { visibilityState: 'visible', addEventListener: (t: string, fn: () => void) => (listeners[t] = fn), removeEventListener: () => undefined };
    vi.stubGlobal('document', doc);
    const factory = new FaultyFactory();
    await established(factory, null);
    const a = await start({ indexedDB: factory.idb, lifecycle: true });
    const back = listeners.visibilitychange!;
    const b = await start({ indexedDB: factory.idb });
    setGold(b, 12345);
    await b.flush();
    back();
    await vi.waitFor(() => expect(a.profile.gold).toBe(12345));
  });

  it('a save replaced by a reset in the other tab is taken as it is', async () => {
    const { factory, a, b } = await twoTabs();
    await b.reset();
    setGold(a, 99);
    await a.flush();
    expect(a.profile.id).toBe(b.profile.id);
    expect((await factory.read(KEY_PRIMARY))!.gold).toBe(100);
    expect(a.errors[0]!.message).toContain('ersetzt oder gelöscht');
  });
});

describe('writing fails while playing', () => {
  it('replaces a lost connection and saves without a fallback', async () => {
    const factory = new FaultyFactory();
    const storage = new FakeStorage();
    await established(factory, storage);
    const s = await start({ indexedDB: factory.idb, localStorage: storage });
    // e.g. iOS after a long time in the background
    const put = IDBObjectStore.prototype.put;
    let failures = 1;
    const spy = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args) {
      if (failures-- > 0) throw new Error('InvalidStateError');
      return put.apply(this, args);
    });
    setGold(s, 5);
    await s.flush();
    spy.mockRestore();
    expect(s.storage.kind).toBe('indexeddb');
    expect(s.errors).toEqual([]);
    expect((await factory.read(KEY_PRIMARY))!.gold).toBe(5);
  });

  it('reports progress that only exists in memory and saves it once there is room again', async () => {
    const factory = new FaultyFactory();
    const id = await established(factory, null);
    const s = await start({ indexedDB: factory.idb });
    const spy = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    s.update('resources', (p) => void (p.gold += 1));
    await s.flush();
    expect(s.storage.kind).toBe('memory');
    expect(storageHealth()).toEqual({ problem: null, unsaved: true });
    s.update('resources', (p) => void (p.gold += 1));
    await s.flush();
    expect((await factory.read(KEY_PRIMARY))!.gold).toBe(99999);
    spy.mockRestore();
    // meanwhile another tab has saved: both survive
    const b = await start({ indexedDB: factory.idb });
    b.update('resources', (p) => void (p.gold += 1000));
    await b.flush();
    clock += 60_000;
    await s.flush();
    expect(s.storage.kind).toBe('indexeddb');
    expect(storageHealth().unsaved).toBe(false);
    expect(await factory.read(KEY_PRIMARY)).toMatchObject({ id, gold: 99999 + 1002 });
  });
});

describe('moving a save from localStorage back into IndexedDB', () => {
  const failingPuts = (): { mockRestore(): void } =>
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
  /** IndexedDB refused to save during play: the newest state is in localStorage, IndexedDB holds an older one. */
  async function newestInLocalStorage(): Promise<{ factory: FaultyFactory; storage: FakeStorage; id: string }> {
    const factory = new FaultyFactory();
    const storage = new FakeStorage();
    const id = await established(factory, storage);
    const s = await start({ indexedDB: factory.idb, localStorage: storage });
    const spy = failingPuts();
    setGold(s, 200_000);
    await s.flush();
    spy.mockRestore();
    expect(s.storage.kind).toBe('localstorage');
    await s.dispose();
    return { factory, storage, id };
  }

  it('keeps the localStorage copy when the move ends in memory', async () => {
    const { factory, storage, id } = await newestInLocalStorage();
    const spy = failingPuts();
    // the probe of the start passes, writing the save does not
    const set = storage.setItem.bind(storage);
    storage.setItem = (key, value) => {
      if (value.length > 100) throw new Error('QuotaExceededError');
      set(key, value);
    };
    const s = await start({ indexedDB: factory.idb, localStorage: storage });
    expect(s.storage.kind).toBe('memory');
    expect(s.profile.gold).toBe(200_000);
    spy.mockRestore();
    expect(storage.save()).toMatchObject({ id, gold: 200_000 }); // the only copy on the device
    // the app is killed here; next launch
    storage.setItem = set;
    const next = await start({ indexedDB: factory.idb, localStorage: storage });
    expect(next.profile).toMatchObject({ id, gold: 200_000 });
    expect(await factory.read(KEY_PRIMARY)).toMatchObject({ id, gold: 200_000 });
    expect(storage.save()).toBeNull();
  });

  it('a leftover import from localStorage does not beat progress saved after it', async () => {
    const factory = new FaultyFactory();
    const storage = new FakeStorage();
    await established(factory, storage);
    const other = await start({ backend: new MemoryBackend() });
    setGold(other, 4711);
    factory.mode = 'throw';
    const s = await start({ indexedDB: factory.idb, localStorage: storage });
    await s.importBackup(other.exportBackup());
    await s.dispose();
    const leftover = new Map(storage.map);
    factory.mode = 'ok';
    const moved = await start({ indexedDB: factory.idb, localStorage: storage });
    setGold(moved, 5000);
    await moved.flush();
    await moved.dispose();
    for (const [k, v] of leftover) storage.map.set(k, v); // e.g. the page was killed before the copy was cleared
    const next = await start({ indexedDB: factory.idb, localStorage: storage });
    expect(next.profile.gold).toBe(5000);
  });
});

describe('relay login in backups', () => {
  const net = (p: Profile): Profile['settings']['gameplay']['network'] => p.settings.gameplay.network;
  it('never leaves the device and survives an import', async () => {
    const s = await start({ backend: new MemoryBackend() });
    s.updateSettings((x) => Object.assign(x.gameplay.network, { turnUrl: 'turn:relay.example:3478', turnUser: 'mira', turnCredential: 'geheim-123' }));
    const json = s.exportBackup();
    expect(json).not.toContain('geheim-123');
    expect(json).not.toContain('mira');
    expect(net(s.profile).turnCredential).toBe('geheim-123'); // the live profile is untouched
    expect(parseEnvelope(json).ok).toBe(true); // checksum covers what was exported
    expect(await s.importBackup(json)).toEqual({ ok: true });
    expect(net(s.profile)).toMatchObject({ turnUrl: 'turn:relay.example:3478', turnUser: 'mira', turnCredential: 'geheim-123' });
  });
  it('is not handed to another server named by the backup', async () => {
    const a = await start({ backend: new MemoryBackend() });
    a.updateSettings((x) => void (x.gameplay.network.turnUrl = 'turn:other.example'));
    const b = await start({ backend: new MemoryBackend() });
    b.updateSettings((x) => Object.assign(x.gameplay.network, { turnUrl: 'turn:mine.example', turnUser: 'u', turnCredential: 'c' }));
    await b.importBackup(a.exportBackup());
    expect(net(b.profile)).toMatchObject({ turnUrl: 'turn:other.example', turnUser: '', turnCredential: '' });
  });
});
