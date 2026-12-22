// @vitest-environment happy-dom
/** Pause menu: what "Expedition aufgeben" offers depends on who is still there to agree. */
import { describe, expect, it } from 'vitest';
import type { AppContext } from '@/app/api';
import { PausePanel } from '@/ui/game/panels';
import { registerMockClasses } from '@/ui/harness/mockClasses';
import { createMockContext } from '@/ui/harness/mockContext';
import { ensureHudContent } from '@/ui/harness/hud/mockContent';
import { HudMockGame } from '@/ui/harness/hud/mockGame';

describe('pause panel', () => {
  it('waits for the partner to agree, and offers the button again when they have left', () => {
    registerMockClasses();
    const game = new HudMockGame({ scenario: 'fight', role: 'host', classId: 'arkanistin', partnerClass: 'vernichter', content: ensureHudContent(), onEvent: () => undefined });
    const ctx = createMockContext() as unknown as AppContext;
    (ctx as { game: unknown }).game = game;
    const panel = new PausePanel(ctx);
    panel.mount();
    const btn = Array.from(panel.el.querySelectorAll('button')).find((b) => b.textContent!.includes('Expedition aufgeben'))!;
    const note = panel.el.querySelector('.rdg-pause__note') as HTMLElement;
    const paint = (): void => (panel as unknown as { paintAbandon(r: unknown): void }).paintAbandon(game.run);
    game.run.abandon = [true, false];
    paint();
    expect([btn.disabled, note.hidden]).toEqual([true, false]);
    game.run.players[1] = null;
    paint();
    expect([btn.disabled, note.hidden]).toEqual([false, true]);
  });
});
