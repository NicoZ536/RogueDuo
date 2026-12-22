// @vitest-environment happy-dom
/** Signs for the partner without a touch screen, call-outs above the figure, names of doors and places. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameRole } from '@/app/api';
import { ActionCore } from '@/input/core';
import { GamepadInput } from '@/input/gamepad';
import type { PlayerCommand, SimEvent } from '@/sim/api';
import { createUi } from '@/ui';
import type { UiRoot } from '@/ui/core/types';
import { installGameUi, type GameUi } from '@/ui/game';
import { ensureHudContent } from '@/ui/harness/hud/mockContent';
import { HudMockGame, type HudScenario } from '@/ui/harness/hud/mockGame';
import { createMockWorldRenderer } from '@/ui/harness/hud/mockWorld';
import { registerMockClasses } from '@/ui/harness/mockClasses';
import { createMockContext } from '@/ui/harness/mockContext';
import { PLACE_NAMES, hintText, hintWarns } from '@/ui/hud/content';
import { Callouts, MAX_CALLOUTS } from '@/ui/hud/feed';
import { hintText as mapHintText } from '@/ui/panels/expedition/map/model';
import { readFileSync } from 'node:fs';

let host: HTMLElement;
let ui: UiRoot;
let gameUi: GameUi;
let game: HudMockGame;

const boot = (scenario: HudScenario, role: GameRole = 'host'): void => {
  const ctx = createMockContext({ delay: 0 });
  (ctx as unknown as { renderer: unknown }).renderer = createMockWorldRenderer();
  ui = createUi(ctx, host);
  ctx.navigate = (s, p) => ui.show(s, p);
  gameUi = installGameUi(ui);
  game = new HudMockGame({ scenario, role, classId: 'arkanistin', partnerClass: 'vernichter', content: ensureHudContent(), onEvent: (e: SimEvent) => gameUi.handleEvent(e) });
  ctx.game = game;
  ui.show('game');
  step();
};
const step = (n = 3, dt = 0.05): void => {
  for (let i = 0; i < n; i++) gameUi.update(dt, game, game.update(0));
};
const key = (code: string, k = ''): void => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code, key: k, cancelable: true }));
  window.dispatchEvent(new KeyboardEvent('keyup', { code, key: k }));
};
const row = (): HTMLElement => host.querySelector('.rdh-emotes') as HTMLElement;
const take = (): PlayerCommand[] => game.commands.splice(0);

beforeEach(() => {
  registerMockClasses();
  host = document.createElement('div');
  document.body.appendChild(host);
});
afterEach(() => {
  host.remove();
  vi.restoreAllMocks();
});

describe('signs on the keyboard', () => {
  it('V opens the row with its digits, a digit sends the sign instead of a skill, afterwards it is a skill again', () => {
    boot('fight');
    take();
    key('KeyV', 'v');
    expect(row().hidden).toBe(false);
    expect(row().classList.contains('is-keys')).toBe(true);
    expect(Array.from(row().querySelectorAll('.rdh-emotes__key')).map((e) => e.textContent)).toEqual(['1', '2', '3', '4', '5', '6']);
    key('Digit3', '3');
    expect(take()).toEqual([{ c: 'emote', id: 2 }]);
    expect(row().hidden).toBe(true);
    key('Digit3', '3');
    expect(take().map((c) => c.c)).toEqual(['cast']);
    ui.dispose();
  });

  it('V again closes it; alone there is nobody to call', () => {
    boot('fight');
    key('KeyV', 'v');
    key('KeyV', 'v');
    expect(row().hidden).toBe(true);
    take();
    key('Digit1', '1');
    expect(take().map((c) => c.c)).toEqual(['cast']);
    ui.dispose();
    host.replaceChildren();
    boot('fight', 'solo');
    key('KeyV', 'v');
    expect(row().hidden).toBe(true);
    ui.dispose();
  });
});

describe('signs on the gamepad', () => {
  it('the open choice gets D-pad left / right, A and B; other buttons go on as usual', () => {
    const cmds: PlayerCommand[] = [];
    const calls: string[] = [];
    const core = new ActionCore({ emit: (c) => cmds.push(c) });
    const pad = new GamepadInput({ core, now: () => 1000, action: (a) => calls.push(a), activity: () => undefined });
    const press = (...i: number[]): void => {
      pad.apply([0, 0, 0, 0], Array.from({ length: 16 }, (_, k) => ({ pressed: i.includes(k) })));
      pad.apply([0, 0, 0, 0], Array.from({ length: 16 }, () => ({ pressed: false })));
    };
    press(13);
    expect(calls.splice(0)).toEqual(['emotes']);
    pad.picker = { pick: () => undefined, move: (s) => calls.push(`move ${s}`), confirm: () => calls.push('ok'), cancel: () => calls.push('close') };
    press(15);
    press(14);
    press(0);
    press(1);
    expect(calls.splice(0)).toEqual(['move 1', 'move -1', 'ok', 'close']);
    expect(cmds).toEqual([]);
    press(2);
    expect(cmds.map((c) => c.c)).toEqual(['cast']);
    pad.picker = null;
    press(1);
    expect(cmds).toHaveLength(2);
    // a button that was down before the choice opened is let go properly
    pad.apply([0, 0, 0, 0], [{ pressed: true }]);
    expect(core.isHeld('attack')).toBe(true);
    pad.picker = { pick: () => undefined, move: () => undefined, confirm: () => undefined, cancel: () => undefined };
    pad.apply([0, 0, 0, 0], [{ pressed: false }]);
    expect(core.isHeld('attack')).toBe(false);
    pad.dispose();
  });
});

describe('call-outs', () => {
  it('never more than two: the third replaces the oldest, the same words are shown once', () => {
    const c = new Callouts();
    const texts = (): (string | null)[] => Array.from(c.el.querySelectorAll<HTMLElement>('.rdh-callout')).filter((e) => !e.hidden).map((e) => e.querySelector('.rdh-callout__text')!.textContent);
    expect(MAX_CALLOUTS).toBe(2);
    c.show('A!', '#fff');
    c.show('B!', '#fff');
    c.show('B!', '#fff');
    expect(texts()).toEqual(['A!', 'B!']);
    c.show('C!', '#fff');
    expect(texts()).toEqual(['B!', 'C!']);
    c.show('D!', '#fff');
    expect(texts()).toEqual(['C!', 'D!']);
    for (let i = 0; i < 20; i++) c.update(0.1);
    expect(texts()).toEqual([]);
  });
});

describe('names', () => {
  it('every hint the map can give has a German label on the door; dangerous rooms warn', () => {
    const table = /const HINTS[^{]*\{([^}]*)\}/.exec(readFileSync('src/sim/expedition/map.ts', 'utf8'))![1]!;
    const hints = new Set(Array.from(table.matchAll(/:\s*'(\w+)'/g), (m) => m[1]!));
    expect(hints).toContain('danger');
    for (const id of hints) {
      expect(hintText(id), id).toMatch(/^[A-ZÄÖÜ]/);
      expect(mapHintText(id), id).not.toBe('Etwas ist hier anders als sonst');
    }
    expect(hintText('danger')).toBe('Gefährlich');
    expect(hintWarns('danger')).toBe(true);
    expect(hintWarns('safe')).toBe(false);
    expect(hintText('new_id')).toBe(''); // ids are not for players
  });

  it('the pause window names refuge and training hall like the rest of the interface', () => {
    for (const [scene, name] of [['hub', 'Die Letzte Zuflucht'], ['training', 'Trainingshalle']] as const) {
      host.replaceChildren();
      boot('hub', 'solo');
      game.run.scene = scene;
      ui.openPanel('pause');
      expect(host.querySelector('.rdg-pause__name')!.textContent).toBe(name);
      expect(PLACE_NAMES[scene]).toBe(name);
      ui.dispose();
    }
    for (const f of ['panels', 'overlays']) expect(readFileSync(`src/ui/game/${f}.ts`, 'utf8')).not.toMatch(/Letztes Licht|Übungshalle|\bLager\b/);
  });
});
