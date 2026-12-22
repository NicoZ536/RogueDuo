// @vitest-environment happy-dom
/** Lobby screens and the in-game join assist around failed joins, reloads and partners who had to restart the app. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// behaves like the real scanner: it keeps running after a result until stop()
const cam = { starts: 0, stops: 0, active: false, show: (_text: string): void => undefined };
vi.mock('@/net/qr', () => ({
  qrSvg: (text: string) => `<svg xmlns="http://www.w3.org/2000/svg" data-text="${text}"></svg>`,
  QrScanner: class {
    constructor(
      _video: HTMLVideoElement,
      readonly opts: { onResult(text: string): void },
    ) {}
    static isSupported(): boolean {
      return true;
    }
    async start(): Promise<void> {
      cam.starts++;
      cam.active = true;
      cam.show = (text) => void (cam.active && this.opts.onResult(text));
    }
    stop(): void {
      cam.stops++;
      cam.active = false;
    }
  },
}));

import type { ScreenId } from '@/app/api';
import type { LobbyState } from '@/net/api';
import { registerPanel } from '@/ui/core/registry';
import type { UiRoot } from '@/ui/core/types';
import { createUi } from '@/ui/core/ui';
import { registerMockClasses } from '@/ui/harness/mockClasses';
import { createMockContext, type MockContext } from '@/ui/harness/mockContext';
import { MockSession } from '@/ui/harness/mockNet';
import { captureJoinLink, dropJoinLink, hasJoinLink, setJoinLink, takeJoinLink } from '@/ui/screens/joinLink';
import { setLobbyStartHooks } from '@/ui/screens/lobby/common';
import { attachJoinAssist, type JoinAssist } from '@/ui/screens/lobby/joinAssist';
import { registerCoreScreens } from '@/ui/screens/register';
import { forgetRejoin, rejoinText, rememberRejoin } from '@/ui/screens/rejoin';
import { setAppReload, updateInstalled } from '@/ui/screens/reload';
import { ClassOverviewPanel } from '@/ui/screens/classes/screens';

const SECRET = 'h4Jq0ZxW2mB7c9LkT1vN8A';
const LINK = `https://example.org/app/?j=K7M2QX.${SECRET}`;
const flush = async (n = 6): Promise<void> => {
  for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0));
};
const buttons = (root: ParentNode, text: string): HTMLButtonElement[] =>
  Array.from(root.querySelectorAll('button')).filter((b) => !b.closest('[hidden]') && (b.textContent ?? '').trim().startsWith(text)) as HTMLButtonElement[];
function button(root: ParentNode, text: string): HTMLButtonElement {
  const b = buttons(root, text)[0];
  if (!b) throw new Error(`button "${text}" not found`);
  return b;
}

let ctx: MockContext;
let ui: UiRoot;
let root: HTMLElement;
let assist: JoinAssist | null = null;

function setup(opts: Parameters<typeof createMockContext>[0] = {}): void {
  ctx = createMockContext({ delay: 0, ...opts, net: { speed: 0, ...opts.net } });
  root = document.createElement('div');
  document.body.appendChild(root);
  registerCoreScreens();
  registerPanel('class_overview', (c, p) => new ClassOverviewPanel(c, p));
  ui = createUi(ctx, root, { transitions: false, backHandling: false, guards: false });
  ctx.navigate = (s: ScreenId, p?: Record<string, unknown>) => ui.show(s, p);
  ctx.toast = (t, s) => ui.toast(t, s);
  ctx.confirm = (o) => ui.confirm(o);
}

beforeEach(() => {
  registerMockClasses();
  cam.starts = cam.stops = 0;
  cam.active = false;
  setJoinLink(null);
  dropJoinLink();
  forgetRejoin();
  setLobbyStartHooks({});
});
afterEach(() => {
  assist?.dispose();
  assist = null;
  ui?.dispose();
  root?.remove();
  setAppReload(() => undefined);
});

function hostSession(state: Partial<LobbyState> = {}): MockSession {
  const s = new MockSession('host', { scenario: 'ok', room: '', speed: 0 }, 'Lyra', 'mqtt');
  s.state = { ...s.state, ticket: { code: 'K7M2QX', secret: SECRET, expires: Date.now() + 600_000 }, joinUrl: LINK, ...state };
  return s;
}

describe('scanner', () => {
  it('a foreign QR code does not end the scan: the lobby code is still read, without asking for the camera again', async () => {
    setup({ net: { scenario: 'slow' } });
    ui.show('lobby_join');
    await flush();
    cam.show('WIFI:S:Zuhause;T:WPA;P:geheim;;');
    expect(root.textContent).toContain('Das ist kein Lobbycode');
    expect(cam.active).toBe(true);
    cam.show(LINK);
    await flush();
    expect(ctx.net.sessions).toHaveLength(1);
    expect(cam.starts).toBe(1);
    expect(cam.active).toBe(false);
  });

  it('host: a wrong answer code can be followed by the right one; the refused one is not reported in every frame', async () => {
    setup();
    ui.show('lobby_host', { offline: true });
    await flush();
    button(root, 'Antwort scannen').click();
    await flush();
    const sound = vi.spyOn(ctx.audio, 'play');
    for (let i = 0; i < 5; i++) {
      cam.show('RDE1.O.falsch');
      await flush(2);
    }
    expect(sound.mock.calls.filter((c) => c[0] === 'ui_error')).toHaveLength(1);
    expect(cam.active).toBe(true);
    cam.show('RDE1.A.richtig');
    await flush();
    expect(ui.current).toBe('lobby_room');
  });
});

describe('host lobby', () => {
  it('a failed join is a notice, not the end of the lobby', async () => {
    setup();
    ui.show('lobby_host');
    await flush();
    const s = ctx.net.sessions[0]!;
    s.patch({ link: 'connecting' });
    s.patch({ link: 'signaling', error: 'unknown', errorDetail: 'Der Partner hat den Beitritt abgebrochen.' });
    expect(s.closed).toBe(false);
    expect(root.querySelector('.rd-lobby__error')).toBeNull();
    expect(root.querySelector('.rd-qr__code')).not.toBeNull();
    expect(root.textContent).toContain('Der Partner hat den Beitritt abgebrochen. Die Lobby bleibt offen.');
    s.patch({ link: 'connecting', error: null, errorDetail: undefined });
    expect(root.querySelector<HTMLElement>('.rd-lobby__side .rd-bad')!.hidden).toBe(true);
    s.patch({ link: 'failed', error: 'expired' });
    expect(root.querySelector('.rd-lobby__error')).not.toBeNull();
    expect(s.closed).toBe(true);
  });
});

describe('join screen', () => {
  it('a timeout after the session exists offers a retry with the same ticket', async () => {
    setup({ net: { scenario: 'slow' } });
    ui.show('lobby_join', { ticketText: LINK });
    await flush();
    ctx.net.sessions[0]!.fail('timeout', 'Der Host hat nicht geantwortet.');
    button(root, 'Erneut versuchen').click();
    await flush();
    expect(ctx.net.sessions).toHaveLength(2);
    expect(ctx.net.sessions[1]!.state.ticket).toEqual({ code: 'K7M2QX', secret: SECRET });
  });

  it('a pasted link joins at once; a pasted code keeps all six characters', async () => {
    setup({ net: { scenario: 'slow' } });
    ui.show('lobby_join');
    await flush();
    const input = root.querySelector<HTMLInputElement>('.rd-codeinput')!;
    expect(input.hasAttribute('maxlength')).toBe(false); // browsers cut pasted text to it before 'input' fires
    const paste = (text: string): void => {
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    paste('  abc-def ');
    expect(input.value).toBe('ABC-DEF');
    expect(button(root, 'Beitreten').disabled).toBe(false);
    paste('ABC-DEFG'); // one character too many while typing
    expect(input.value).toBe('ABC-DEF');
    paste('https://example.org/');
    expect(input.value).toBe('');
    expect(root.textContent).toContain('kein gültiger Beitrittslink');
    expect(ctx.net.sessions).toHaveLength(0);
    paste(`Tritt meiner Lobby bei: ${LINK}`);
    await flush();
    expect(ctx.net.sessions[0]!.state.ticket).toEqual({ code: 'K7M2QX', secret: SECRET });
  });
});

describe('join link across a reload', () => {
  const open = (search: string): void => {
    history.replaceState(null, '', `/app/${search}`);
    captureJoinLink();
  };
  /** A reload keeps sessionStorage and the address, nothing else. */
  const reload = (): void => {
    setJoinLink(null);
    captureJoinLink();
  };

  it('survives the automatic reload for an update, even after it was taken, and ends with the join', async () => {
    open(`?j=K7M2QX.${SECRET}`);
    expect(location.search).toBe('');
    reload();
    expect(takeJoinLink()).toContain(SECRET);
    reload();
    expect(hasJoinLink()).toBe(true);

    setup({ net: { scenario: 'partner' } });
    ui.show('lobby_join', { ticketText: takeJoinLink() });
    await flush();
    expect(ui.current).toBe('lobby_room');
    reload();
    expect(hasJoinLink()).toBe(false);
  });

  it('is forgotten when the player gives up, when the lobby is gone and when it is too old', async () => {
    setup({ net: { scenario: 'slow' } });
    open(`?j=K7M2QX.${SECRET}`);
    ui.show('lobby_join', { ticketText: takeJoinLink() });
    await flush();
    button(root, 'Abbrechen').click();
    reload();
    expect(hasJoinLink()).toBe(false);

    open(`?j=K7M2QX.${SECRET}`);
    ui.show('lobby_join', { ticketText: takeJoinLink() });
    await flush();
    ctx.net.sessions.at(-1)!.fail('expired');
    reload();
    expect(hasJoinLink()).toBe(false);

    open(`?j=K7M2QX.${SECRET}`);
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now + 20 * 60_000);
    reload();
    expect(hasJoinLink()).toBe(false);
    vi.restoreAllMocks();
  });

  it('a scanned ticket that needs a newer app is kept for the reload, which goes through the update', async () => {
    setup({ net: { scenario: 'slow' } });
    const update = vi.fn();
    setAppReload(update);
    ui.show('lobby_join');
    await flush();
    cam.show(LINK);
    await flush();
    ctx.net.sessions[0]!.fail('version_mismatch');
    button(root, 'App neu laden').click();
    expect(update).toHaveBeenCalledTimes(1);
    reload();
    expect(ctx.net.parseTicket(takeJoinLink()!)).toEqual({ code: 'K7M2QX', secret: SECRET });
  });
});

describe('"App neu laden"', () => {
  it('waits until a version that was just found is downloaded, but not forever', async () => {
    const worker = Object.assign(new EventTarget(), { state: 'installing' });
    let installing: unknown = worker;
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { getRegistration: async () => ({ installing }) } });
    try {
      let done = false;
      const wait = updateInstalled().then(() => (done = true));
      await flush();
      expect(done).toBe(false);
      worker.state = 'installed';
      worker.dispatchEvent(new Event('statechange'));
      await wait;
      worker.state = 'installing';
      await updateInstalled(5);
      installing = null;
      await updateInstalled();
    } finally {
      Reflect.deleteProperty(navigator, 'serviceWorker');
    }
  });
});

describe('guest: back into the session after a restart of the app', () => {
  it('the main menu offers the last session until it is left on purpose', async () => {
    setup({ net: { scenario: 'partner' } });
    ui.show('lobby_join', { ticketText: LINK });
    await flush();
    expect(ui.current).toBe('lobby_room');
    expect(rejoinText()).toBe(`K7M2QX.${SECRET}`);
    ui.dispose(); // the page is gone …
    root.remove();
    rememberRejoin({ code: 'K7M2QX', secret: SECRET }); // … and nobody left the session on purpose

    setup({ net: { scenario: 'partner' } });
    ui.show('main');
    button(root, 'Zurück zu deinem Partner').click();
    await flush();
    expect(ui.current).toBe('lobby_room');
    expect(ctx.net.sessions[0]!.state.ticket).toEqual({ code: 'K7M2QX', secret: SECRET });
    ui.show('main'); // leaves the lobby
    expect(rejoinText()).toBeNull();
    expect(button(root, 'Lobby beitreten')).toBeTruthy();
  });

  it('a new device without a class: the start signal of the running game waits for the class choice', async () => {
    setup({ fresh: true, net: { scenario: 'partner' } });
    ctx.profile.profile.activeClass = null;
    ctx.profile.profile.settings.gameplay.lastClass = null;
    const clientStart = vi.fn(async (..._args: unknown[]) => undefined);
    setLobbyStartHooks({ clientStart });
    const session = (await ctx.net.join({ name: 'Neu', ticket: { code: 'K7M2QX', secret: SECRET }, signaling: 'auto' })) as MockSession;
    await flush();
    ui.show('lobby_room', { session });
    session.events.emit('message', { m: 'scene', scene: 'hub' });
    expect(clientStart).not.toHaveBeenCalled();
    expect(root.textContent).toContain('Das Spiel läuft bereits');
    const pick = button(root.querySelector('.rd-room__banner')!, 'Klasse wählen');
    session.patch({}, 'neue Verbindungswerte');
    expect(pick.isConnected).toBe(true); // not rebuilt under the finger
    pick.click();
    await flush();
    button(root.querySelector('[data-panel="class_overview"]')!, 'Diese Klasse wählen').click();
    await flush();
    expect(clientStart).toHaveBeenCalledTimes(1);
    const classId = ctx.profile.profile.activeClass;
    expect(classId).toBeTruthy();
    expect(clientStart.mock.calls[0]!.slice(1)).toEqual([session, classId, { m: 'scene', scene: 'hub' }]);
  });
});

describe('host: join assist on top of the running game', () => {
  it('shows a request made with a typed code, passes the answer on and disappears when the request lapses', () => {
    setup();
    const s = hostSession({ link: 'reconnecting' });
    const confirm = vi.spyOn(s, 'confirmJoin');
    assist = attachJoinAssist(ui, s);
    const card = root.querySelector<HTMLElement>('.rd-joinassist__request')!;
    expect(card.hidden).toBe(true);
    s.patch({ pendingJoin: { name: 'Mira' } });
    expect(card.textContent).toContain('Mira möchte beitreten');
    const accept = button(card, 'Annehmen');
    s.patch({}, 'irgendein Protokolleintrag');
    expect(accept.isConnected).toBe(true); // not rebuilt under the finger
    s.patch({ pendingJoin: null });
    expect(card.hidden).toBe(true);
    s.patch({ pendingJoin: { name: 'Mira' } });
    button(card, 'Annehmen').click();
    expect(confirm).toHaveBeenCalledWith(true);
    s.patch({ pendingJoin: { name: 'Fremder' } });
    button(card, 'Ablehnen').click();
    expect(confirm).toHaveBeenLastCalledWith(false);
  });

  it('a request does not cover the screen of a host who already went on alone', () => {
    setup();
    const s = hostSession({ link: 'reconnecting', pendingJoin: { name: 'Mira' } });
    let paused = true;
    assist = attachJoinAssist(ui, s, { waiting: () => paused });
    const card = root.querySelector<HTMLElement>('.rd-joinassist__request')!;
    expect(card.classList.contains('is-center')).toBe(true);
    paused = false; // 'Allein fortsetzen': the link is still 'reconnecting', the fight runs
    assist.refresh();
    expect(card.classList.contains('is-center')).toBe(false);
    expect(button(card, 'Annehmen')).toBeTruthy();
  });

  it('offers code and QR while the seat is empty and closes them when the partner is back', () => {
    setup();
    const s = hostSession({ link: 'reconnecting' });
    let paused = true;
    assist = attachJoinAssist(ui, s, { offer: () => paused });
    const offer = root.querySelector<HTMLElement>('.rd-joinassist__offer')!;
    expect(offer.hidden).toBe(false);
    expect(offer.textContent).toContain('K7M-2QX');
    offer.click();
    expect(root.querySelector('.rd-qr__code svg')?.getAttribute('data-text')).toBe(LINK);
    s.patch({ link: 'connected' });
    expect(root.querySelector('.rd-qr__code')).toBeNull();
    expect(offer.hidden).toBe(true);
    s.patch({ link: 'signaling' });
    expect(offer.hidden).toBe(false);
    paused = false;
    assist.refresh();
    expect(offer.hidden).toBe(true);
  });

  it('the lobby room asks as well and can show the code again', async () => {
    setup();
    const s = hostSession({ link: 'signaling' });
    ui.show('lobby_room', { session: s });
    s.events.emit('disconnected', { final: true, reason: 'timeout' });
    button(root, 'Code zeigen').click();
    expect(root.querySelector('.rd-qr__code svg')).not.toBeNull();
    s.patch({ pendingJoin: { name: 'Mira' } });
    button(root, 'Annehmen').click();
    await flush();
    expect(s.state.link).toBe('connected');
    ui.show('main');
    expect(root.querySelector('.rd-joinassist')).toBeNull();
  });
});
