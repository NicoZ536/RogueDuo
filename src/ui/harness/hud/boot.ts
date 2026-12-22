/**
 * HARNESS ONLY — boots the real game screen (input system, HUD, overlays) over the scripted mock game.
 *
 *   /ui-harness.html?hud=fight            scenarios: see HUD_SCENARIOS in mockGame.ts
 *
 * Parameters: hud=<scenario>, role=solo|host|client (default host), classId, partner, left=1 (left-handed),
 * fixed=1 (fixed joystick), aim=0 (manual aim off), hints=fresh (no coach mark seen yet) or hints=<id> (all but
 * this one seen), names=1 (ability names not introduced yet), safe=1 (notch) or
 * safe=<left>,<right>,<bottom> in px, scale=<HUD-Größe>, opacity=<0..1>,
 * lessons=1 (one-time explanations not read yet), stage=<beat>[,<beat>] (announce_boss, announce_region, warning,
 * synergy, loot, resonance and the signals of mockSignals.ts), away=1 (partner
 * off-screen), panel=<id> (pause, shop, settings …), editor=1 (control layout editor), layout=custom (a stored
 * custom layout), freeze=1 (stop the script after the first second – stable screenshots).
 *
 * `window.__hud` exposes { game, gameUi, ctx, ui, renderer, domStats } for the e2e script.
 */
import type { GameRole } from '@/app/api';
import { DB } from '@/data/registry';
import { openLayoutEditor } from '@/input/layoutEditor';
import type { ClassId } from '@/shared/ids';
import { createUi, registerPanel, Panel, h, hasPanel } from '../../index';
import { installGameUi } from '../../game';
import { domStats } from '../../hud';
import { LESSONS } from '../../hud/lessons';
import { registerMockClasses } from '../mockClasses';
import { createMockContext } from '../mockContext';
import { ensureHudContent } from './mockContent';
import { HUD_SCENARIOS, HudMockGame, type HudScenario } from './mockGame';
import { createMockWorldRenderer } from './mockWorld';

/** Stand-in for panels owned by other agents, so the HUD's quick buttons can be reviewed in the harness. */
class StubPanel extends Panel {
  override layout = 'window' as const;
  mount(): void {
    this.title = String(this.param('title', 'Panel'));
    this.el.appendChild(h('p.rd-text', { style: { maxWidth: '420px' } }, 'Platzhalter im Harness: Dieses Panel gehört einem anderen Bereich und wird im Spiel über die Panel-Registry eingehängt.'));
  }
}

export async function bootHud(q: URLSearchParams, root: HTMLElement): Promise<void> {
  try {
    await import('@/data');
  } catch (err) {
    console.warn('[harness] real content failed to load, using placeholders', err);
  }
  registerMockClasses();
  const content = ensureHudContent();

  const safe = q.get('safe');
  if (safe) {
    const [l, r, b] = safe === '1' ? [59, 59, 21] : safe.split(',').map(Number);
    const s = document.documentElement.style;
    s.setProperty('--rd-safe-l', `${l || 0}px`);
    s.setProperty('--rd-safe-r', `${r || 0}px`);
    s.setProperty('--rd-safe-b', `${b || 0}px`);
  }

  const ctx = createMockContext({ delay: 0 });
  const renderer = createMockWorldRenderer();
  (ctx as unknown as { renderer: typeof renderer }).renderer = renderer;
  ctx.profile.updateSettings((s) => {
    s.controls.leftHanded = q.get('left') === '1';
    s.controls.joystickMode = q.get('fixed') === '1' ? 'fixed' : 'floating';
    s.controls.manualAim = q.get('aim') !== '0';
    if (q.has('scale')) s.controls.hudScale = Number(q.get('scale'));
    if (q.has('opacity')) s.controls.buttonOpacity = Number(q.get('opacity'));
    // names=1: abilities are introduced by name, otherwise everything counts as known
    const known = ['move', 'attack', 'dash', 'skills', 'soul', 'revive', ...(q.get('names') === '1' ? [] : DB.abilities.all().map((a) => `ability:${a.id}`)), ...(q.get('lessons') === '1' ? [] : [...Object.values(LESSONS).map((l) => l.key), ...DB.eliteAffixes.all().map((a) => `lesson:affix_${a.id}`)])];
    s.gameplay.hints = q.get('hints') === 'fresh' ? [] : known.filter((id) => id !== q.get('hints'));
    if (q.get('layout') === 'custom') s.controls.layout = { attack: { x: 0.86, y: 0.72, scale: 1.2 }, ultimate: { x: 0.62, y: 0.82, scale: 1 }, stick: { x: 0.2, y: 0.62, scale: 1.1 } };
  });

  // panels of other agents: stubs unless something real is registered
  for (const [id, title] of [
    ['map', 'Karte'],
    ['inventory', 'Inventar'],
    ['character', 'Charakter'],
  ] as const) {
    if (!hasPanel(id)) registerPanel(id, (c, p) => new StubPanel(c, { ...p, title }));
  }

  const ui = createUi(ctx, root);
  ctx.navigate = (screen, params) => ui.show(screen, params);
  ctx.toast = (text, style) => ui.toast(text, style);
  ctx.confirm = (opts) => ui.confirm(opts);
  const gameUi = installGameUi(ui);

  const name = q.get('hud') ?? 'fight';
  const scenario: HudScenario = (HUD_SCENARIOS as readonly string[]).includes(name) ? (name as HudScenario) : 'fight';
  const role = (q.get('role') ?? 'host') as GameRole;
  const classId = (q.get('classId') ?? 'arkanistin') as ClassId;
  const partner = (q.get('partner') ?? 'vernichter') as ClassId;
  const game = new HudMockGame({
    scenario,
    role,
    classId,
    partnerClass: partner,
    content,
    onEvent: (e) => {
      renderer.handleEvent(e);
      gameUi.handleEvent(e);
    },
  });
  renderer.palette.players = [colorOf(game.run.players[0]?.classId), colorOf(game.run.players[1]?.classId)];
  ctx.game = game;
  ui.show('game');

  const freeze = q.get('freeze') === '1';
  let last = performance.now();
  let elapsed = 0;
  const loop = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    elapsed += dt;
    // freeze: the world script stops after a second, the HUD keeps being patched (stable screenshots)
    const frame = game.update(freeze && elapsed > 1 ? 0 : dt);
    renderer.render(frame, dt);
    gameUi.update(dt, game, frame);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  Object.assign(window, { __hud: { game, gameUi, ctx, ui, renderer, domStats }, __ui: ui, __ctx: ctx });

  const stage = q.get('stage');
  if (stage) setTimeout(() => stage.split(',').forEach((s) => game.stage(s as Parameters<HudMockGame['stage']>[0])), 350);
  if (q.get('away') === '1') game.partnerAway();
  const panel = q.get('panel');
  if (panel) setTimeout(() => ui.openPanel(panel, q.has('tab') ? { tab: q.get('tab') } : undefined), 300);
  if (q.get('editor') === '1') setTimeout(() => void openLayoutEditor(ctx), 300);
}

function colorOf(id: ClassId | undefined): string {
  return DB.classes.find(id)?.color ?? '#d9b36a';
}
