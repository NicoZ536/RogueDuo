// @vitest-environment happy-dom
/** Main menu offers, the install hint, the performance test's details and switches a device cannot use. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InstallState } from '@/pwa/install';

const install: InstallState = { standalone: false, canPrompt: false, ios: false, iosOtherBrowser: false };
vi.mock('@/pwa/install', () => ({ installState: () => install, onInstallChange: () => () => undefined, promptInstall: async () => 'unavailable' }));

import type { ScreenId } from '@/app/api';
import { registerScreen } from '@/ui/core/registry';
import type { UiRoot } from '@/ui/core/types';
import { createUi } from '@/ui/core/ui';
import { registerMockClasses } from '@/ui/harness/mockClasses';
import { createMockContext, type MockContext } from '@/ui/harness/mockContext';
import { LobbyHostScreen } from '@/ui/screens/lobby/host';
import { LobbyJoinScreen } from '@/ui/screens/lobby/join';
import { MainScreen } from '@/ui/screens/main';
import { SettingsScreen } from '@/ui/screens/settings/view';

let ctx: MockContext;
let ui: UiRoot;
let root: HTMLElement;

const flush = async (): Promise<void> => {
  for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
};
const find = (text: string): HTMLButtonElement | undefined => Array.from(root.querySelectorAll('button')).find((b) => (b.textContent ?? '').trim().startsWith(text) || b.getAttribute('aria-label')?.endsWith(text));
const tap = (text: string): void => {
  const b = find(text);
  if (!b) throw new Error(`button "${text}" not found`);
  b.click();
};

function setup(opts: { empty?: boolean } = {}): void {
  ctx = createMockContext({ delay: 0 });
  if (opts.empty) {
    ctx.profile.profile.characters = {};
    ctx.profile.profile.activeClass = null;
    ctx.profile.profile.playSeconds = 0;
  }
  root = document.createElement('div');
  document.body.appendChild(root);
  registerScreen('main', (c, p) => new MainScreen(c, p));
  registerScreen('settings', (c, p) => new SettingsScreen(c, p));
  ui = createUi(ctx, root, { transitions: false, backHandling: false, guards: false });
  ctx.navigate = (s: ScreenId, p?: Record<string, unknown>) => ui.show(s, p);
  ctx.toast = (t, s) => ui.toast(t, s);
  ctx.confirm = (o) => ui.confirm(o);
}

beforeEach(() => {
  registerMockClasses();
  Object.assign(install, { standalone: false, canPrompt: false, ios: false, iosOtherBrowser: false });
});
afterEach(() => {
  ui?.dispose();
  root?.remove();
});

const OFFER = 'Grafik an dein Gerät anpassen';

describe('performance test on the first start', () => {
  it('is offered in the menu without blocking it, runs on a tap and then disappears', async () => {
    setup();
    ui.show('main');
    expect(find(OFFER)).toBeDefined();
    expect(root.querySelector('.rd-modal')).toBeNull();
    expect(find('Allein aufbrechen')!.disabled).toBe(false);
    tap(OFFER);
    await flush();
    expect(ctx.calls).toContain('runBenchmark');
    expect(ctx.profile.profile.settings.graphics.autoPreset).toBe('high');
    expect(find(OFFER)).toBeUndefined();
  });

  it('stays away once declined', () => {
    setup();
    ui.show('main');
    tap('Nicht anpassen');
    expect(find(OFFER)).toBeUndefined();
    ui.show('settings');
    ui.show('main');
    expect(find(OFFER)).toBeUndefined();
    expect(ctx.calls).not.toContain('runBenchmark');
  });

  it('is not offered to a player who picked a level or has a result', () => {
    setup();
    ctx.profile.updateSettings((s) => (s.graphics.preset = 'high'));
    ui.show('main');
    expect(find(OFFER)).toBeUndefined();
    ctx.profile.updateSettings((s) => {
      s.graphics.preset = 'auto';
      s.graphics.autoPreset = 'low';
    });
    expect(find(OFFER)).toBeUndefined();
  });

  it('a cancelled test leaves the offer usable', async () => {
    setup();
    ctx.runBenchmark = () => Promise.reject(Object.assign(new Error('Leistungstest abgebrochen.'), { name: 'BenchmarkNotice' }));
    ui.show('main');
    tap(OFFER);
    await flush();
    expect(root.textContent).toContain('Leistungstest abgebrochen.');
    expect(find(OFFER)!.disabled).toBe(false);
  });
});

describe('report of the performance test', () => {
  it('opens behind "Details" and can be copied', async () => {
    setup();
    ctx.runBenchmark = async () => {
      ctx.profile.updateSettings((s) => {
        s.graphics.autoPreset = 'high';
        s.graphics.benchmarkScore = 61;
      });
      return { score: 61, preset: 'high', report: 'Engpass: GPU\nSpeicher: 42 MB' };
    };
    const writeText = vi.fn(async (_text: string) => undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    ui.show('settings', { tab: 'graphics' });
    tap('Leistungstest starten');
    await flush();
    expect(root.querySelector('.rd-bench__report')).toBeNull();
    tap('Details');
    expect(root.querySelector('.rd-bench__report')!.textContent).toBe('Engpass: GPU\nSpeicher: 42 MB');
    tap('Bericht kopieren');
    await flush();
    expect(writeText).toHaveBeenCalledWith('Engpass: GPU\nSpeicher: 42 MB');
    tap('Details');
    expect(root.querySelector('.rd-bench__report')).toBeNull();
  });
});

describe('the save and the installed iPhone app', () => {
  it('the install hint starts with the export when there is something to lose', () => {
    Object.assign(install, { ios: true });
    setup();
    const exported = vi.spyOn(ctx.profile, 'exportBackup');
    const flushed = vi.spyOn(ctx.profile, 'flush');
    ui.show('main');
    tap('Zum Home-Bildschirm');
    const steps = Array.from(root.querySelectorAll('.rd-steps li')).map((li) => li.textContent ?? '');
    expect(steps[0]).toContain('Sichere zuerst deinen Spielstand');
    expect(steps[steps.length - 1]).toContain('Spielstand importieren');
    tap('Sicherung exportieren');
    expect(flushed).toHaveBeenCalled();
    return flush().then(() => expect(exported).toHaveBeenCalled());
  });

  it('without progress the hint only explains the installation', () => {
    Object.assign(install, { ios: true });
    setup({ empty: true });
    ui.show('main');
    tap('Zum Home-Bildschirm');
    expect(root.querySelector('.rd-steps')!.textContent).not.toContain('Spielstand');
  });

  it('an empty installed app offers the import and restores without a warning about losses', async () => {
    Object.assign(install, { ios: true, standalone: true });
    setup({ empty: true });
    ui.show('main');
    expect(find('Spielstand importieren')).toBeDefined();
    expect(find(OFFER)).toBeUndefined(); // one offer at a time
    const restore = vi.spyOn(ctx.profile, 'importBackup').mockImplementation(async () => {
      ctx.profile.profile.playSeconds = 900;
      return { ok: true };
    });
    const confirm = vi.spyOn(ctx, 'confirm');
    const input = root.querySelector<HTMLInputElement>('.rd-main__offer input[type="file"]')!;
    Object.defineProperty(input, 'files', { configurable: true, value: [new File(['{}'], 'sicherung.json')] });
    input.dispatchEvent(new Event('change'));
    await flush();
    expect(restore).toHaveBeenCalledWith('{}');
    expect(confirm).not.toHaveBeenCalled();
    expect(root.textContent).toContain('Spielstand wiederhergestellt.');
  });

  it('no import offer in the browser or with an existing save', () => {
    Object.assign(install, { ios: true });
    setup({ empty: true });
    ui.show('main');
    expect(find('Spielstand importieren')).toBeUndefined();
    ui.dispose();
    root.remove();
    Object.assign(install, { ios: true, standalone: true });
    setup();
    ui.show('main');
    expect(find('Spielstand importieren')).toBeUndefined();
  });
});

describe('joining from an installed iPhone app', () => {
  const NOTE = 'App schon installiert?';
  const join = (): void => {
    registerScreen('lobby_join', (c, p) => new LobbyJoinScreen(c, p));
    ctx.net.join = () => new Promise(() => undefined);
    ui.show('lobby_join', { ticketText: 'https://example.org/app/?j=K7M2QX.h4Jq0ZxW2mB7c9LkT1vN8A' });
  };

  it('the host names the in-app scanner under the QR code', async () => {
    setup();
    registerScreen('lobby_host', (c, p) => new LobbyHostScreen(c, p));
    ui.show('lobby_host');
    await vi.waitFor(() => expect(root.textContent).toContain('Installierte App: in „Lobby beitreten“ scannen'));
  });

  it('a link opened in the iPhone browser without a save points to the app, elsewhere it does not', async () => {
    Object.assign(install, { ios: true });
    setup({ empty: true });
    join();
    await flush();
    expect(root.textContent).toContain('Suche die Lobby');
    expect(root.textContent).toContain(NOTE);
    ui.dispose();
    root.remove();
    setup(); // plays in the browser already
    join();
    await flush();
    expect(root.textContent).toContain('Suche die Lobby');
    expect(root.textContent).not.toContain(NOTE);
  });
});

describe('vibration switch', () => {
  const row = (): HTMLElement => Array.from(root.querySelectorAll<HTMLElement>('.rd-field')).find((f) => f.textContent!.startsWith('Vibration'))!;
  const had = Object.getOwnPropertyDescriptor(navigator, 'vibrate');
  afterEach(() => {
    if (had) Object.defineProperty(navigator, 'vibrate', had);
    else delete (navigator as { vibrate?: unknown }).vibrate;
  });

  it('is locked with the reason where the device cannot vibrate; the stored choice survives', () => {
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: undefined });
    setup();
    const before = ctx.profile.profile.settings.controls.haptics;
    ui.show('settings', { tab: 'controls' });
    const sw = row().querySelector<HTMLButtonElement>('.rd-toggle')!;
    expect(sw.disabled).toBe(true);
    expect(sw.getAttribute('aria-checked')).toBe('false');
    expect(row().textContent).toContain('Auf diesem Gerät nicht verfügbar');
    sw.click();
    expect(ctx.profile.profile.settings.controls.haptics).toBe(before);
  });

  it('works where the device can', () => {
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: () => true });
    setup();
    ui.show('settings', { tab: 'controls' });
    const before = ctx.profile.profile.settings.controls.haptics;
    row().querySelector<HTMLButtonElement>('.rd-toggle')!.click();
    expect(ctx.profile.profile.settings.controls.haptics).toBe(!before);
  });
});
