// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface SwOptions {
  onNeedRefresh?(): void;
  onOfflineReady?(): void;
}
const sw: { options: SwOptions | null; update: ReturnType<typeof vi.fn> } = { options: null, update: vi.fn(async () => undefined) };
vi.mock('@/pwa/sw', () => ({
  registerSW: (options: SwOptions) => {
    sw.options = options;
    return sw.update;
  },
}));

import { initPwa, type PwaUi } from '@/pwa/register';
import { installState, isStandalone, onInstallChange, promptInstall } from '@/pwa/install';
import { setWakeLock, wakeLockActive } from '@/pwa/display';
import { Emitter } from '@/shared/emitter';
import type { UiRoot } from '@/ui/core/types';

// compile-time: the real UiRoot satisfies what the PWA shell needs
const _assignable = (ui: UiRoot): PwaUi => ui;
void _assignable;

function fakeUi(current = 'main'): PwaUi & { toasts: { text: string; style?: string; opts?: { action?: { label: string; run(): void } } }[]; go(to: string): void } {
  const em = new Emitter<{ screen: { from: string | null; to: string } }>();
  const ui = {
    current,
    toasts: [] as { text: string; style?: string; opts?: { action?: { label: string; run(): void } } }[],
    toast(text: string, style?: string, opts?: { action?: { label: string; run(): void } }) {
      ui.toasts.push({ text, style, opts });
    },
    on: (_event: 'screen', fn: (p: { from: string | null; to: string }) => void) => em.on('screen', fn),
    go(to: string) {
      const from = ui.current;
      ui.current = to;
      em.emit('screen', { from, to });
    },
  };
  return ui;
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 0));
};

describe('initPwa', () => {
  const requests: string[] = [];
  beforeEach(() => {
    sw.options = null;
    sw.update.mockClear();
    requests.length = 0;
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: {} });
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: {
        request: async (type: string) => {
          requests.push(type);
          const sentinel = { released: false, release: async () => void (sentinel.released = true), addEventListener: () => undefined };
          return sentinel;
        },
      },
    });
  });
  afterEach(() => setWakeLock(false));

  it('announces updates with an action that activates the new version', async () => {
    const ui = fakeUi('main');
    const pwa = initPwa(ui);
    await flush();
    expect(sw.options).not.toBeNull();
    expect(pwa.updateAvailable).toBe(false);
    sw.options!.onNeedRefresh!();
    expect(pwa.updateAvailable).toBe(true);
    expect(ui.toasts[0]!.text).toBe('Neue Version verfügbar – jetzt laden');
    ui.toasts[0]!.opts!.action!.run();
    await flush();
    expect(sw.update).toHaveBeenCalledWith(true);
    sw.options!.onOfflineReady!();
    expect(ui.toasts[1]!.text).toContain('Offline');
    pwa.dispose();
  });

  it('does not interrupt a running game and catches up in the menu', async () => {
    const ui = fakeUi('game');
    const pwa = initPwa(ui);
    await flush();
    sw.options!.onNeedRefresh!();
    expect(ui.toasts.length).toBe(0);
    ui.go('main');
    expect(ui.toasts.length).toBe(1);
    pwa.dispose();
  });

  it('holds a wake lock only while the game screen is shown', async () => {
    const ui = fakeUi('main');
    const pwa = initPwa(ui);
    await flush();
    expect(requests).toEqual([]);
    ui.go('game');
    await flush();
    expect(requests).toEqual(['screen']);
    expect(wakeLockActive()).toBe(true);
    ui.go('main');
    await flush();
    expect(wakeLockActive()).toBe(false);
    pwa.dispose();
  });
});

describe('install state', () => {
  it('captures beforeinstallprompt and reports the outcome', async () => {
    expect(isStandalone()).toBe(false);
    expect(installState().canPrompt).toBe(false);
    expect(await promptInstall()).toBe('unavailable');

    const changed = vi.fn();
    const off = onInstallChange(changed);
    const ev = new Event('beforeinstallprompt', { cancelable: true }) as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' }> };
    ev.prompt = vi.fn(async () => undefined);
    ev.userChoice = Promise.resolve({ outcome: 'accepted' as const });
    window.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(installState().canPrompt).toBe(true);
    expect(await promptInstall()).toBe('accepted');
    expect(ev.prompt).toHaveBeenCalledTimes(1);
    expect(installState().canPrompt).toBe(false);

    window.dispatchEvent(new Event('appinstalled'));
    expect(installState().standalone).toBe(true);
    off();
  });
});
