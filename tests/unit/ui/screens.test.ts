// @vitest-environment happy-dom
import { setPlayableClasses } from '@/data/playable';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The real scanner needs a camera; the tests drive the view through a controllable stand-in.
const scannerLog: string[] = [];
let scannerBehaviour: 'ok' | 'denied' | 'none' = 'ok';
let lastScanner: { opts: { onResult(text: string): void; onError(err: string, detail?: string): void } } | null = null;
vi.mock('@/net/qr', () => ({
  qrSvg: (text: string) => `<svg xmlns="http://www.w3.org/2000/svg" data-len="${text.length}"></svg>`,
  QrScanner: class {
    active = false;
    constructor(
      _video: HTMLVideoElement,
      readonly opts: { onResult(text: string): void; onError(err: string, detail?: string): void },
    ) {
      lastScanner = this;
    }
    static isSupported(): boolean {
      return true;
    }
    async start(): Promise<void> {
      scannerLog.push('start');
      if (scannerBehaviour === 'denied') this.opts.onError('camera_denied');
      else if (scannerBehaviour === 'none') this.opts.onError('camera_unavailable');
      else this.active = true;
    }
    stop(): void {
      scannerLog.push('stop');
      this.active = false;
    }
  },
}));

import type { ScreenId } from '@/app/api';
import { registerPanel, registerScreen } from '@/ui/core/registry';
import { createUi } from '@/ui/core/ui';
import type { UiRoot } from '@/ui/core/types';
import { registerMockClasses } from '@/ui/harness/mockClasses';
import { createMockContext, type MockContext } from '@/ui/harness/mockContext';
import { defaultSettings } from '@/ui/harness/mockProfile';
import type { MockSession } from '@/ui/harness/mockNet';
import { setJoinLink } from '@/ui/screens/joinLink';
import { setLobbyStartHooks } from '@/ui/screens/lobby/common';
import { registerCoreScreens } from '@/ui/screens/register';
import { SETTING_RANGES } from '@/ui/screens/settings/bindings';

const flush = async (n = 6): Promise<void> => {
  for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0));
};

function button(root: ParentNode, text: string): HTMLButtonElement {
  const b = Array.from(root.querySelectorAll('button')).find((x) => (x.textContent ?? '').trim().startsWith(text));
  if (!b) throw new Error(`button "${text}" not found`);
  return b as HTMLButtonElement;
}

function fieldControl<T extends Element>(root: ParentNode, label: string, selector: string): T {
  const field = Array.from(root.querySelectorAll('.rd-field')).find((f) => f.querySelector('.rd-field__label')?.textContent === label);
  const el = field?.querySelector<T>(selector);
  if (!el) throw new Error(`field "${label}" / ${selector} not found`);
  return el;
}

let ctx: MockContext;
let ui: UiRoot;
let root: HTMLElement;

function setup(opts: Parameters<typeof createMockContext>[0] = {}): void {
  ctx = createMockContext({ delay: 0, ...opts, net: { speed: 0, ...opts.net } });
  root = document.createElement('div');
  document.body.appendChild(root);
  registerCoreScreens();
  // other test files may have replaced ids in the shared registry
  registerScreen('main', (c, p) => new MainScreen(c, p));
  registerScreen('settings', (c, p) => new SettingsScreen(c, p));
  registerScreen('credits', (c, p) => new CreditsScreen(c, p));
  ui = createUi(ctx, root, { transitions: false, backHandling: false, guards: false });
  ctx.navigate = (s: ScreenId, p?: Record<string, unknown>) => {
    ctx.calls.push(`navigate:${s}`);
    ui.show(s, p);
  };
  ctx.toast = (t, s) => ui.toast(t, s);
  ctx.confirm = (o) => ui.confirm(o);
}

import { CreditsScreen } from '@/ui/screens/credits';
import { MainScreen } from '@/ui/screens/main';
import { SettingsScreen } from '@/ui/screens/settings/view';

beforeEach(() => {
  registerMockClasses();
  scannerLog.length = 0;
  scannerBehaviour = 'ok';
  lastScanner = null;
  setJoinLink(null);
  setLobbyStartHooks({});
});

afterEach(() => {
  ui?.dispose();
  root?.remove();
});

describe('settings bindings write through the profile store', () => {
  it('toggle, slider, segmented and text controls update settings and emit change', () => {
    setup();
    const changes: string[] = [];
    ctx.profile.on('change', (e) => changes.push(e.what));
    const volumes = vi.spyOn(ctx.audio, 'setVolumes');
    ui.show('settings', { tab: 'controls' });
    const s = (): ReturnType<typeof defaultSettings> => ctx.profile.profile.settings;

    fieldControl<HTMLButtonElement>(root, 'Linkshänder-Layout', '.rd-toggle').click();
    expect(s().controls.leftHanded).toBe(true);
    expect(changes).toEqual(['settings']);
    expect(volumes).toHaveBeenCalled();

    const range = fieldControl<HTMLInputElement>(root, 'Joystick-Größe', 'input[type="range"]');
    expect(Number(range.min)).toBe(SETTING_RANGES.joystickSize.min);
    range.value = '1.3';
    range.dispatchEvent(new Event('input', { bubbles: true }));
    expect(s().controls.joystickSize).toBeCloseTo(1.3);

    const fixed = Array.from(fieldControl<HTMLElement>(root, 'Joystick', '.rd-seg').querySelectorAll('button')).find((b) => b.textContent === 'Fest')!;
    fixed.click();
    expect(s().controls.joystickMode).toBe('fixed');
    expect(fixed.classList.contains('is-active')).toBe(true);

    button(root, 'Grafik').click();
    button(root, 'Hoch').click();
    expect(s().graphics.preset).toBe('high');
    button(root, 'Unbegrenzt').click();
    expect(s().graphics.fpsCap).toBe(0);
    const zoom = vi.spyOn(ctx.renderer.camera, 'setZoom');
    const zoomRange = fieldControl<HTMLInputElement>(root, 'Kamera-Zoom', 'input[type="range"]');
    zoomRange.value = '1.2';
    zoomRange.dispatchEvent(new Event('input', { bubbles: true }));
    expect(s().graphics.cameraZoom).toBeCloseTo(1.2);
    expect(zoom).toHaveBeenLastCalledWith(1.2);

    button(root, 'Audio').click();
    const music = fieldControl<HTMLInputElement>(root, 'Musik', 'input[type="range"]');
    music.value = '0.25';
    music.dispatchEvent(new Event('input', { bubbles: true }));
    expect(s().audio.music).toBeCloseTo(0.25);
    expect(volumes).toHaveBeenLastCalledWith(s().audio);

    button(root, 'Spiel').click();
    const name = fieldControl<HTMLInputElement>(root, 'Spielername', 'input');
    name.value = '  Ein viel zu langer Spielername  ';
    name.dispatchEvent(new Event('blur'));
    expect(s().gameplay.playerName).toBe('Ein viel zu lang');

    button(root, 'Netzwerk').click();
    button(root, 'Offline-QR').click();
    expect(s().gameplay.network.signaling).toBe('manual');
    const turn = fieldControl<HTMLInputElement>(root, 'TURN-Adresse', 'input');
    turn.value = 'turn:example.org:3478';
    turn.dispatchEvent(new Event('blur'));
    expect(s().gameplay.network.turnUrl).toBe('turn:example.org:3478');
    expect(changes.every((c) => c === 'settings')).toBe(true);
    expect(ctx.profile.writes).toBe(changes.length);
  });

  it('runs the benchmark through the app and shows the stored result', async () => {
    setup();
    ui.show('settings', { tab: 'graphics' });
    expect(root.querySelector('.rd-bench__result')?.textContent).toContain('Noch nicht');
    button(root, 'Leistungstest starten').click();
    await flush();
    expect(ctx.calls).toContain('runBenchmark');
    const text = root.querySelector('.rd-bench__result')?.textContent ?? '';
    expect(text).toContain('8.420 Punkte');
    expect(text).toContain('Hoch');
  });

  it('resets tutorial hints after confirmation', async () => {
    setup();
    ui.show('settings', { tab: 'game' });
    expect(ctx.profile.profile.settings.gameplay.hints.length).toBeGreaterThan(0);
    button(root, 'Zurücksetzen').click();
    button(root.querySelector('.rd-modal')!, 'Zurücksetzen').click();
    await flush();
    expect(ctx.profile.profile.settings.gameplay.hints).toEqual([]);
    expect(ctx.profile.profile.settings.gameplay.tutorialDone).toBe(false);
  });

  it('reset needs two confirmations and import reports validation errors', async () => {
    setup();
    ui.show('settings', { tab: 'save' });
    const reset = vi.spyOn(ctx.profile, 'reset');
    button(root, 'Spielstand löschen').click();
    button(root.querySelector('.rd-modal')!, 'Weiter').click();
    await flush();
    expect(reset).not.toHaveBeenCalled();
    const second = Array.from(root.querySelectorAll('.rd-modal')).pop()!;
    button(second, 'Doch nicht').click();
    await flush();
    expect(reset).not.toHaveBeenCalled();

    button(root, 'Spielstand löschen').click();
    button(root.querySelector('.rd-modal')!, 'Weiter').click();
    await flush();
    button(Array.from(root.querySelectorAll('.rd-modal')).pop()!, 'Endgültig löschen').click();
    await flush();
    expect(reset).toHaveBeenCalledTimes(1);
    expect(ui.current).toBe('title');

    // backup round trip + corrupted file
    const json = ctx.profile.exportBackup();
    expect((await ctx.profile.importBackup(json)).ok).toBe(true);
    const bad = await ctx.profile.importBackup(json.replace('"soulRank":1', '"soulRank":99'));
    expect(bad.ok).toBe(false);
    expect(bad.error).toContain('Prüfsumme');
  });

  it('works as an in-game panel as well', () => {
    setup();
    ui.show('main');
    ui.openPanel('settings', { tab: 'audio' });
    expect(ui.topPanel).toBe('settings');
    const panel = root.querySelector('[data-panel="settings"]')!;
    expect(panel.querySelector('.rd-window__title')?.textContent).toBe('Einstellungen');
    fieldControl<HTMLButtonElement>(panel, 'Im Hintergrund stumm', '.rd-toggle').click();
    expect(ctx.profile.profile.settings.audio.muteInBackground).toBe(false);
  });
});

describe('main menu', () => {
  it('shows the profile summary and navigates', () => {
    setup();
    ui.show('main');
    const profile = root.querySelector('.rd-profile')!;
    expect(profile.textContent).toContain('Lyra');
    expect(profile.textContent).toContain('Seelenrang 7');
    expect(profile.textContent).toContain('Arkanistin · Stufe 12');
    button(root, 'Lobby erstellen').click();
    expect(ui.current).toBe('lobby_host');
  });

  it('jumps into the join flow when opened through a join link', async () => {
    setup({ net: { scenario: 'slow' } });
    setJoinLink('https://example.org/app/?j=K7M2QX.h4Jq0ZxW2mB7c9LkT1vN8A');
    ui.show('main');
    await flush();
    expect(ui.current).toBe('lobby_join');
    expect(ctx.net.sessions.length).toBe(1);
    expect(ctx.net.sessions[0]!.state.ticket).toEqual({ code: 'K7M2QX', secret: 'h4Jq0ZxW2mB7c9LkT1vN8A' });
    expect(scannerLog).toEqual([]); // straight to connecting, the camera was never started
  });
});

describe('class select', () => {
  it('lists the registered classes, creates the character and starts solo', async () => {
    setup({ fresh: true });
    setPlayableClasses(['vernichter', 'arkanistin', 'schatten', 'druidin', 'paladin', 'nekromant']);
    ui.show('class_select', { mode: 'solo' });
    const tiles = root.querySelectorAll('.rd-classtile');
    expect(tiles.length).toBe(6);
    (root.querySelector('[data-class="paladin"]') as HTMLButtonElement).click();
    expect(root.querySelector('.rd-classes__name')?.textContent).toBe('Paladin');
    expect(root.querySelectorAll('.rd-spec').length).toBe(3);
    expect(root.querySelectorAll('.rd-chipbtn').length).toBe(3);
    (root.querySelector('.rd-skill') as HTMLButtonElement).click();
    expect(root.querySelector('.rd-sheet__title')?.textContent).toBe('Lichtlanze');
    ui.back();
    button(root, 'Allein aufbrechen').click();
    await flush();
    const p = ctx.profile.profile;
    expect(p.activeClass).toBe('paladin');
    expect(p.characters.paladin?.level).toBe(1);
    expect(p.characters.paladin?.skills.length).toBe(3);
    expect(p.settings.gameplay.lastClass).toBe('paladin');
    expect(ctx.calls).toContain('startSolo:paladin');
    expect(ui.current).toBe('game');
  });
});

describe('lobby flows', () => {
  it('host: shows code + QR, confirms a manual join and hands the session to the room', async () => {
    setup({ net: { scenario: 'pending' } });
    ui.show('lobby_host');
    await flush();
    expect(root.querySelector('.rd-lobby__code')?.textContent).toBe('K7M-2QX');
    expect(root.querySelector('.rd-qr__code svg')).not.toBeNull();
    const session = ctx.net.sessions[0]!;
    expect(session.state.pendingJoin).toEqual({ name: 'Mira' });
    button(root, 'Annehmen').click();
    await flush();
    expect(ui.current).toBe('lobby_room');
    expect(session.closed).toBe(false); // handed over, not closed by leaving the host screen
    expect(root.querySelectorAll('.rd-pcard').length).toBe(2);
  });

  it('host: a failed lobby shows the German error with retry and closes nothing twice', async () => {
    setup({ net: { scenario: 'unreachable' } });
    ui.show('lobby_host');
    await flush();
    expect(root.querySelector('.rd-lobby__error')?.textContent).toContain('Der Verbindungsdienst ist nicht erreichbar');
    expect(button(root, 'Erneut versuchen')).toBeTruthy();
    button(root, 'Offline-Modus').click();
    await flush();
    expect(root.querySelector('.rd-stepper .is-current')?.textContent).toContain('Angebot zeigen');
    expect(root.querySelector('.rd-qr__code svg')).not.toBeNull();
  });

  it('host: leaving the screen closes the lobby', async () => {
    setup();
    ui.show('lobby_host');
    await flush();
    const session = ctx.net.sessions[0]!;
    ui.back();
    expect(ui.current).toBe('main');
    expect(session.closed).toBe(true);
  });

  it('join: camera denied keeps manual entry usable; the code is formatted and joined', async () => {
    scannerBehaviour = 'denied';
    setup({ net: { scenario: 'partner' } });
    ui.show('lobby_join');
    await flush();
    expect(root.querySelector('.rd-scanner')?.getAttribute('data-state')).toBe('denied');
    expect(root.querySelector('.rd-scanner__msg')?.textContent).toContain('Kein Kamerazugriff');
    const input = root.querySelector<HTMLInputElement>('.rd-codeinput')!;
    const go = button(root, 'Beitreten');
    expect(go.disabled).toBe(true);
    input.value = 'k7m2qx';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(input.value).toBe('K7M-2QX');
    expect(go.disabled).toBe(false);
    go.click();
    await flush();
    expect(ctx.net.sessions[0]!.state.ticket).toEqual({ code: 'K7M2QX' });
    expect(ui.current).toBe('lobby_room');
  });

  it('join: a scanned ticket joins and the camera stops when the screen is left', async () => {
    setup({ net: { scenario: 'slow' } });
    ui.show('lobby_join');
    await flush();
    expect(root.querySelector('.rd-scanner')?.getAttribute('data-state')).toBe('scanning');
    lastScanner!.opts.onResult('https://example.org/?j=K7M2QX.h4Jq0ZxW2mB7c9LkT1vN8A');
    await flush();
    expect(scannerLog.filter((l) => l === 'stop').length).toBeGreaterThanOrEqual(1);
    expect(root.querySelector('.rd-lobby__busy')).not.toBeNull();

    // back from "connecting" returns to scanning and closes the pending session
    const session = ctx.net.sessions[0]!;
    ui.back();
    await flush();
    expect(session.closed).toBe(true);
    expect(root.querySelector('.rd-scanner')?.getAttribute('data-state')).toBe('scanning');
    const starts = scannerLog.filter((l) => l === 'start').length;
    const stops = scannerLog.filter((l) => l === 'stop').length;
    ui.show('main');
    expect(scannerLog.filter((l) => l === 'stop').length).toBe(stops + 1);
    expect(scannerLog.filter((l) => l === 'start').length).toBe(starts);
  });

  it('join: an invalid code shows the error and offers scanning again', async () => {
    scannerBehaviour = 'none';
    setup({ net: { scenario: 'invalid' } });
    ui.show('lobby_join');
    await flush();
    const input = root.querySelector<HTMLInputElement>('.rd-codeinput')!;
    input.value = 'ABCDEF';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    button(root, 'Beitreten').click();
    await flush();
    expect(root.querySelector('.rd-lobby__error')?.textContent).toContain('Der Code ist ungültig');
    expect(button(root, 'Anderen Code scannen')).toBeTruthy();
  });

  async function openRoom(role: 'host' | 'client', room = 'ready'): Promise<MockSession> {
    setup({ net: { scenario: 'partner', room } });
    const session = (role === 'host' ? await ctx.net.host({ name: 'Lyra', signaling: 'auto' }) : await ctx.net.join({ name: 'Lyra', ticket: { code: 'K7M2QX', secret: 'h4Jq0ZxW2mB7c9LkT1vN8A' }, signaling: 'auto' })) as MockSession;
    await flush();
    if (room === 'ready') expect(session.state.link).toBe('connected');
    ui.show('lobby_room', { session });
    await flush();
    return session;
  }

  it('room (host): announces class + ready, enables the start only when both are ready and calls startHost', async () => {
    const session = await openRoom('host');
    const first = session.sent.find((m) => m.m === 'lobbySet');
    expect(first).toMatchObject({ m: 'lobbySet', classId: 'arkanistin', level: 12, ready: false, name: 'Lyra' });
    const start = button(root, 'Zur Letzten Zuflucht aufbrechen');
    expect(start.disabled).toBe(true);
    expect(root.querySelector('[data-slot="partner"]')?.textContent).toContain('Mira');
    expect(root.querySelector('[data-slot="partner"]')?.textContent).toContain('Bereit');
    expect(root.querySelector('.rd-link__line')?.textContent).toBe('Direkt (WLAN)');
    expect(root.querySelector('.rd-bars')?.getAttribute('data-q')).toBe('4');

    button(root.querySelector('.rd-room__actions')!, 'Bereit').click();
    expect(session.sent.filter((m) => m.m === 'lobbySet').pop()).toMatchObject({ ready: true });
    expect(start.disabled).toBe(false);
    start.click();
    await flush();
    expect(ctx.calls).toContain('startHost:arkanistin');
    expect(ui.current).toBe('game');
    expect(session.closed).toBe(false);
  });

  it('room (client): starts through the hook when the host sends the scene', async () => {
    const session = await openRoom('client');
    const clientStart = vi.fn(async () => undefined);
    setLobbyStartHooks({ clientStart });
    expect(root.querySelector('.rd-room__actions')?.textContent).not.toContain('Zur Letzten Zuflucht');
    session.events.emit('message', { m: 'chat', text: 'hi' });
    expect(clientStart).not.toHaveBeenCalled();
    session.events.emit('message', { m: 'scene', scene: 'hub' });
    expect(clientStart).toHaveBeenCalledTimes(1);
    expect(clientStart.mock.calls[0]!.slice(1, 4)).toEqual([session, 'arkanistin', { m: 'scene', scene: 'hub' }]);
    session.events.emit('message', { m: 'scene', scene: 'hub' });
    expect(clientStart).toHaveBeenCalledTimes(1);
  });

  it('room: connection test shows fresh stats; leaving asks first and closes the session', async () => {
    const session = await openRoom('host');
    button(root, 'Verbindung testen').click();
    await flush();
    expect(root.querySelector('.rd-link__stats')?.textContent).toMatch(/ms Ping/);
    expect(Array.from(root.querySelectorAll('.rd-toast__text')).some((t) => t.textContent?.startsWith('Verbindungstest'))).toBe(true);

    ui.back();
    expect(root.querySelector('.rd-modal__title')?.textContent).toBe('Lobby verlassen?');
    button(root.querySelector('.rd-modal')!, 'Bleiben').click();
    await flush();
    expect(ui.current).toBe('lobby_room');
    ui.back();
    button(root.querySelector('.rd-modal')!, 'Verlassen').click();
    await flush();
    expect(ui.current).toBe('main');
    expect(session.closed).toBe(true);
  });

  it('room: shows reconnecting and partner-left states', async () => {
    const s1 = await openRoom('host', 'reconnecting');
    expect(s1.state.link).toBe('reconnecting');
    expect(root.querySelector('.rd-room__notice')?.textContent).toContain('Verbindung unterbrochen');
    expect(button(root.querySelector('.rd-room__actions')!, 'Bereit').disabled).toBe(true);
    ui.dispose();
    root.remove();

    await openRoom('client', 'left');
    expect(root.querySelector('.rd-room__notice--bad')?.textContent).toContain('Der Host hat die Lobby geschlossen');
    expect(root.querySelector('[data-slot="partner"]')?.classList.contains('is-empty')).toBe(true);
  });

  it('room: the class picker panel changes the announced class', async () => {
    const session = await openRoom('host');
    button(root, 'Klasse wählen').click();
    expect(ui.topPanel).toBe('class_overview');
    const panel = root.querySelector('[data-panel="class_overview"]')!;
    (panel.querySelector('[data-class="vernichter"]') as HTMLButtonElement).click();
    button(panel, 'Diese Klasse wählen').click();
    await flush();
    expect(ui.topPanel).toBeNull();
    expect(session.sent.filter((m) => m.m === 'lobbySet').pop()).toMatchObject({ classId: 'vernichter', level: 5 });
    expect(ctx.profile.profile.activeClass).toBe('vernichter');
    expect(root.querySelector('[data-slot="local"]')?.textContent).toContain('Vernichter');
  });
});

describe('fallback game screen', () => {
  it('is transparent, opens the settings panel and leaves after confirmation', async () => {
    setup();
    registerPanel('settings', (c, p) => new SettingsPanel(c, p));
    await ctx.startSolo('arkanistin');
    expect(ui.current).toBe('game');
    expect(root.classList.contains('rd-root--clear')).toBe(true);
    (root.querySelector('[aria-label="Einstellungen"]') as HTMLButtonElement).click();
    expect(ui.topPanel).toBe('settings');
    ui.back();
    ui.back();
    button(root.querySelector('.rd-modal')!, 'Verlassen').click();
    await flush();
    expect(ctx.calls).toContain('leave:menu');
    expect(ui.current).toBe('main');
  });
});

import { SettingsPanel } from '@/ui/screens/settings/view';

describe('class selector hook', () => {
  it('lets the app supply the character factory and restores the fallback', () => {
    setup({ fresh: true });
    const def = DB.classes.get('druidin');
    const custom = vi.fn((profile: Profile, d: ClassDef) => {
      profile.characters[d.id] = { ...newCharacter(d), level: 3 };
    });
    setClassSelector(custom);
    expect(selectClass(ctx, def)).toBe(true);
    expect(custom).toHaveBeenCalledTimes(1);
    expect(ctx.profile.profile.characters.druidin?.level).toBe(3);
    expect(ctx.profile.profile.activeClass).toBe('druidin');
    setClassSelector(null);
    expect(selectClass(ctx, DB.classes.get('schatten'))).toBe(true);
    expect(ctx.profile.profile.characters.schatten?.level).toBe(1);
    expect(selectClass(ctx, DB.classes.get('schatten'))).toBe(false);
  });
});

import { DB } from '@/data/registry';
import type { ClassDef } from '@/data/types';
import type { Profile } from '@/save/schema';
import { newCharacter, selectClass, setClassSelector } from '@/ui/screens/classes/character';
