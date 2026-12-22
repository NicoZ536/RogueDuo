// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import '../../../../src/data/content';
import { DB, finalizeRegistry } from '../../../../src/data/registry';
import type { RunState } from '../../../../src/sim/api';
import { EventRoom } from '../../../../src/ui/game/overlays';

finalizeRegistry();

const def = DB.events.all().find((e) => e.options.some((o) => o.requiresGold))!;
const paid = def.options.findIndex((o) => o.requiresGold);

function room(gold: number): { ev: EventRoom; run: RunState; option: () => HTMLButtonElement; hint: () => string } {
  const ev = new EventRoom({ send: () => {}, flags: () => [], gold: () => gold });
  const run = { event: { id: def.id, resultText: null }, players: [null, null], votes: [-1, -1] } as unknown as RunState;
  const option = (): HTMLButtonElement => ev.el.querySelectorAll<HTMLButtonElement>('.rdg-choice')[paid]!;
  const hint = (): string => [...option().querySelectorAll<HTMLElement>('.rdg-choice__hint')].filter((e) => !e.hidden).map((e) => e.textContent).join('|');
  return { ev, run, option, hint };
}

describe('event room', () => {
  it('follows the locks of the simulation while the vote runs', () => {
    const { ev, run, option, hint } = room(99999);
    const locked: (string | null)[] = def.options.map(() => null);
    run.event!.locked = locked;
    ev.sync(run);
    expect(option().disabled).toBe(false);
    run.event!.locked = locked.map((l, i) => (i === paid ? 'Mira hat nicht genug Gold' : l));
    ev.sync(run);
    expect(option().disabled).toBe(true);
    expect(hint()).toContain('Mira hat nicht genug Gold');
    run.event!.locked = locked; // the partner left or got gold
    ev.sync(run);
    expect(option().disabled).toBe(false);
    expect(hint()).not.toContain('Mira');
  });

  it('checks the own gold as long as the simulation names no locks', () => {
    const poor = room(0);
    poor.ev.sync(poor.run);
    expect(poor.option().disabled).toBe(true);
    expect(poor.hint()).toContain('Nicht genug Gold');
    const rich = room(99999);
    rich.ev.sync(rich.run);
    expect(rich.option().disabled).toBe(false);
  });
});
