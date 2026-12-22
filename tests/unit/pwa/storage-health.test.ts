// @vitest-environment happy-dom
/** The PWA shell and a broken save storage: no automatic reload over unsaved progress, and a way out. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sw: { need: (() => void) | null; update: ReturnType<typeof vi.fn> } = { need: null, update: vi.fn(async () => undefined) };
vi.mock('@/pwa/sw', () => ({
  registerSW: (o: { onNeedRefresh?(): void }) => {
    sw.need = o.onNeedRefresh ?? null;
    return sw.update;
  },
}));

import { initPwa, type PwaHandle, type PwaUi } from '@/pwa/register';
import { setStorageHealth } from '@/save/health';
import { Emitter } from '@/shared/emitter';

type Opts = Parameters<PwaUi['toast']>[2];
function fakeUi(current: string): PwaUi & { toasts: { text: string; style?: string; opts?: Opts }[]; go(to: string): void } {
  const em = new Emitter<{ screen: { from: string | null; to: string } }>();
  const ui = {
    current,
    toasts: [] as { text: string; style?: string; opts?: Opts }[],
    toast: (text: string, style?: string, opts?: Opts) => void ui.toasts.push({ text, style, opts }),
    on: (_e: 'screen', fn: (p: { from: string | null; to: string }) => void) => em.on('screen', fn),
    go(to: string) {
      const from = ui.current;
      ui.current = to;
      em.emit('screen', { from, to });
    },
  };
  return ui;
}
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
let pwa: PwaHandle | null = null;

beforeEach(() => {
  setStorageHealth(null, false);
  sw.need = null;
  sw.update.mockClear();
  sessionStorage.clear();
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: {} });
});
afterEach(() => {
  pwa?.dispose();
  pwa = null;
});

describe('updates while progress only exists in memory', () => {
  it('does not reload by itself; the player can export first and decide', async () => {
    const ui = fakeUi('game');
    pwa = initPwa(ui, { beforeReload: async () => undefined });
    await vi.waitFor(() => expect(sw.need).not.toBeNull());
    setStorageHealth(null, true);
    sw.need!();
    ui.go('main');
    await wait(1100);
    expect(sw.update).not.toHaveBeenCalled();
    const t = ui.toasts.at(-1)!;
    expect(t.text).toContain('exportiere zuerst eine Sicherung');
    expect(t.opts).toMatchObject({ sticky: true, action: { label: 'Trotzdem laden' } });
    t.opts!.action!.run();
    await vi.waitFor(() => expect(sw.update).toHaveBeenCalledTimes(1));
  });

  it('goes on with the update once the progress is saved again', async () => {
    const ui = fakeUi('main');
    pwa = initPwa(ui, { beforeReload: async () => undefined });
    await vi.waitFor(() => expect(sw.need).not.toBeNull());
    setStorageHealth(null, true);
    sw.need!();
    ui.go('game');
    setStorageHealth(null, false);
    expect(ui.toasts.at(-1)).toMatchObject({ style: 'good', text: expect.stringContaining('wieder gesichert'), opts: { key: 'pwa-update' } });
    await wait(1100);
    expect(sw.update).not.toHaveBeenCalled(); // never during a game
    ui.go('main');
    await vi.waitFor(() => expect(sw.update).toHaveBeenCalledTimes(1), 3000);
  });

  it('stops when the save before the reload fails', async () => {
    const ui = fakeUi('main');
    pwa = initPwa(ui, { beforeReload: async () => setStorageHealth(null, true) });
    await vi.waitFor(() => expect(sw.need).not.toBeNull());
    sw.need!();
    await wait(1100);
    expect(sw.update).not.toHaveBeenCalled();
    expect(ui.toasts.at(-1)!.text).toContain('nicht gespeichert');
  });
});

describe('a save that cannot be read', () => {
  it('stays on screen with a reload button until the save is back', () => {
    setStorageHealth('unreachable', false); // the store is created before the shell
    const ui = fakeUi('title');
    pwa = initPwa(ui);
    expect(ui.toasts).toHaveLength(1);
    expect(ui.toasts[0]).toMatchObject({ style: 'bad', text: expect.stringContaining('nicht lesbar'), opts: { sticky: true, action: { label: 'Neu laden' } } });
    setStorageHealth('unreachable', true);
    expect(ui.toasts.at(-1)!.text).toContain('wird nicht gespeichert');
    setStorageHealth('readable', true);
    expect(ui.toasts.at(-1)).toMatchObject({ text: expect.stringContaining('wieder lesbar. Lade neu'), opts: { action: { label: 'Neu laden' } } });
    setStorageHealth(null, false);
    expect(ui.toasts.at(-1)).toMatchObject({ style: 'good' });
    expect(ui.toasts.at(-1)!.opts?.sticky).toBeUndefined();
    expect(new Set(ui.toasts.map((t) => t.opts?.key)).size).toBe(1); // one toast that is replaced
  });
});
