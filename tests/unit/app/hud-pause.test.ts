// @vitest-environment happy-dom
/** HUD: what both players see while the game waits for somebody. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GameClient, GameRole } from '@/app/api';
import { createInput, type InputSystem } from '@/input';
import { ensureHudContent } from '@/ui/harness/hud/mockContent';
import { HudMockGame, type HudScenario } from '@/ui/harness/hud/mockGame';
import { createMockWorldRenderer } from '@/ui/harness/hud/mockWorld';
import { registerMockClasses } from '@/ui/harness/mockClasses';
import { createMockContext } from '@/ui/harness/mockContext';
import { Hud } from '@/ui/hud/hud';

let root: HTMLElement;
let input: InputSystem;
let hud: Hud;
let game: HudMockGame;

const boot = (scenario: HudScenario, role: GameRole): void => {
  game = new HudMockGame({ scenario, role, classId: 'arkanistin', partnerClass: 'vernichter', content: ensureHudContent(), onEvent: (e) => hud.handleEvent(e, game) });
};

beforeEach(() => {
  registerMockClasses();
  ensureHudContent();
  const ctx = createMockContext({ delay: 0 });
  (ctx as unknown as { renderer: unknown }).renderer = createMockWorldRenderer();
  root = document.createElement('div');
  input = createInput({ root, ctx });
  hud = new Hud({ ctx, input, onPause: () => undefined, onOpenPanel: () => undefined, onLeave: () => undefined });
  root.append(hud.worldEl, hud.el);
  hud.setViewport(852, 393);
});
afterEach(() => {
  hud.dispose();
  input.dispose();
});

describe('waiting', () => {
  it('"Allein fortsetzen" asks the session to go on alone; the overlay stays until it really does', () => {
    boot('reconnect', 'host');
    let asked = 0;
    (game as GameClient).continueSolo = () => void asked++;
    for (let i = 0; i < 40; i++) hud.update(0.05, game, game.update(0.05));
    const overlay = root.querySelector('.rdh-reconnect') as HTMLElement;
    Array.from(overlay.querySelectorAll('button')).find((b) => b.textContent!.includes('Allein fortsetzen'))!.click();
    hud.update(0.05, game, game.update(0.05));
    expect(asked).toBe(1);
    expect(overlay.hidden).toBe(false);
    game.run.paused = false;
    game.run.pauseReason = '';
    hud.update(0.05, game, game.update(0.05));
    expect(overlay.hidden).toBe(true);
  });

  it('says why the game stands still while the link is fine', () => {
    for (const role of ['host', 'client'] as const) {
      boot('fight', role);
      for (let i = 0; i < 40; i++) hud.update(0.05, game, game.update(0.05));
      const overlay = root.querySelector('.rdh-reconnect') as HTMLElement;
      const note = root.querySelector('.rdh-paused') as HTMLElement;
      expect([overlay.hidden, note.hidden]).toEqual([true, true]);
      const show = (paused: boolean, reason: typeof game.run.pauseReason): unknown[] => {
        game.run.paused = paused;
        game.run.pauseReason = reason;
        hud.update(0.05, game, game.update(0));
        return [overlay.hidden, note.hidden];
      };
      expect(show(true, 'menu')).toEqual([true, false]);
      // the other device is in the background: the host sees its partner's absence, the guest the host's
      expect(show(true, role === 'host' ? 'partner_disconnected' : 'background')).toEqual([false, true]);
      expect(overlay.textContent).toContain('Dein Partner hat die App verlassen');
      expect((overlay.querySelector('.rdh-reconnect__count') as HTMLElement).hidden).toBe(true);
      expect(show(false, '')).toEqual([true, true]);
    }
  });
});
