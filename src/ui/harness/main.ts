/**
 * UI harness (dev only): drives every screen and state by query parameter.
 *
 *   /ui-harness.html?screen=lobby_host&net=pending
 *   /ui-harness.html?screen=settings&tab=graphics
 *   /ui-harness.html?screen=main&panel=class_overview
 *
 * Game screen / HUD: ?hud=<scenario> (see ./hud/boot.ts for its parameters).
 *
 * Parameters: screen, panel, tab, mode, offline, net, room, role, fresh, content=real, safe=1, toast=1, modal=1,
 * sheet=1, progress=<0..1>, speed=<factor>, camera=denied|none.
 */
import type { ScreenId } from '@/app/api';
import { createUi, registerScreen } from '../index';
import { KitScreen } from './kit';
import { registerMockClasses } from './mockClasses';
import { createMockContext } from './mockContext';

async function main(): Promise<void> {
  const q = new URLSearchParams(location.search);
  const root = document.getElementById('app')!;

  if (q.has('hud')) {
    // game screen + HUD over a scripted mock fight: /ui-harness.html?hud=fight (see ./hud/boot.ts)
    const { bootHud } = await import('./hud/boot');
    await bootHud(q, root);
    return;
  }

  if (q.get('content') === 'real') {
    try {
      await import('@/data');
    } catch (err) {
      console.warn('[harness] real content failed to load, using placeholders', err);
    }
  }
  registerMockClasses();

  if (q.get('safe') === '1') {
    // simulate the iPhone 15 Pro landscape insets (notch left, home indicator bottom)
    const s = document.documentElement.style;
    s.setProperty('--rd-safe-l', '59px');
    s.setProperty('--rd-safe-r', '59px');
    s.setProperty('--rd-safe-b', '21px');
  }

  // camera=denied|none: make getUserMedia fail the way a real device does, so the scanner states can be reviewed
  const camera = q.get('camera');
  if ((camera === 'denied' || camera === 'none') && navigator.mediaDevices) {
    const name = camera === 'denied' ? 'NotAllowedError' : 'NotFoundError';
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException(camera === 'denied' ? 'Permission denied' : 'Requested device not found', name));
  }

  const ctx = createMockContext({ net: { scenario: q.get('net') ?? 'ok', room: q.get('room') ?? '', speed: Number(q.get('speed') ?? 1) }, fresh: q.get('fresh') === '1' });
  registerScreen('kit' as ScreenId, (c, p) => new KitScreen(c, p));
  const ui = createUi(ctx, root);
  ctx.navigate = (screen, params) => ui.show(screen, params);
  ctx.toast = (text, style) => ui.toast(text, style);
  ctx.confirm = (opts) => ui.confirm(opts);
  Object.assign(window, { __ui: ui, __ctx: ctx });

  const screen = (q.get('screen') ?? 'title') as ScreenId;
  const params: Record<string, unknown> = {};
  for (const key of ['tab', 'mode', 'classId', 'ticketText']) if (q.has(key)) params[key] = q.get(key);
  if (q.get('offline') === '1') params.offline = true;

  if (screen === 'lobby_room') {
    // reach the room the way a player does: through a connected session
    const role = q.get('role') === 'client' ? 'client' : 'host';
    const net = createMockContext({ net: { scenario: 'partner', room: q.get('room') ?? '', speed: 0.05 } }).net;
    const session = role === 'host' ? await net.host({ name: 'Lyra', signaling: 'auto' }) : await net.join({ name: 'Lyra', ticket: { code: 'K7M2QX', secret: 'h4Jq0ZxW2mB7c9LkT1vN8A' }, signaling: 'auto' });
    await new Promise<void>((resolve) => {
      if (session.state.link === 'connected') resolve();
      else session.on('connected', () => resolve());
    });
    params.session = session;
  }
  if (screen === 'boot') ui.setLoadProgress(Number(q.get('progress') ?? 0.45), 'Lade Spielinhalte …');
  if (screen === 'game') ctx.game = null;
  ui.show(screen, params);

  const panel = q.get('panel');
  if (panel) ui.openPanel(panel, params);
  if (q.get('toast') === '1') {
    ui.toast('Fortschritt gespeichert.', 'good');
    ui.toast('Der Verbindungsdienst ist nicht erreichbar.', 'bad');
    ui.toast('Legendäre Beute: Flammenherz', 'loot', { action: { label: 'Ansehen', run: () => ui.toast('Inventar folgt mit dem Inventar-Panel.') } });
  }
  if (q.get('modal') === '1') void ui.confirm({ title: 'Lobby verlassen?', text: 'Die Verbindung zu deinem Partner wird getrennt.', ok: 'Verlassen', cancel: 'Bleiben', danger: true });
  if (q.get('sheet') === '1') {
    ui.sheet({ title: 'Feuerball', sub: 'Fähigkeit · Arkanistin', icon: 'fireball:fire', body: 'Schleudert einen Feuerball, der beim Einschlag explodiert und Gegner 4 s lang entzündet.', stats: [{ label: 'Abklingzeit', value: '6 s' }, { label: 'Kosten', value: '20 Mana' }, { label: 'Reichweite', value: '9 m' }] });
  }
}

void main();
