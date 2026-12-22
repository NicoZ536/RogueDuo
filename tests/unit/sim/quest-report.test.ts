/** The giver answers a hand-in: command 'questReport' in the refuge, with the real content. */
import '../../../src/data/content';
import { describe, expect, it } from 'vitest';
import type { GameSimImpl } from '../../../src/sim';
import type { SimEvent } from '../../../src/sim/api';
import { DB, campaign, drain, loadout, mkSim, stepN } from './helpers';

/** Skips through whatever is on screen; returns the dialogs in the order they started. */
function listen(sim: GameSimImpl, log: SimEvent[] = []): string[] {
  const heard: string[] = [];
  let last = '';
  let quiet = 0;
  while (quiet < 30) {
    const d = sim.run.dialog;
    if (d && d.id !== last) heard.push(d.id);
    last = d?.id ?? '';
    quiet = d ? 0 : quiet + 1;
    if (d) for (const p of [0, 1]) sim.command(p, d.choosing ? { c: 'vote', choice: 0 } : { c: 'dialogNext' });
    sim.step();
    log.push(...drain(sim));
  }
  return heard;
}
const seenIn = (log: SimEvent[]): string[] => log.flatMap((e) => (e.t === 'progress' && e.ev.p === 'event' ? [e.ev.id] : []));
const reported = DB.quests.all().filter((q) => q.completeDialog);

describe('quest reports in the refuge', () => {
  it('play the closing dialog of every quest that has one', () => {
    expect(reported.length).toBeGreaterThan(30);
    for (const q of reported) {
      const sim = mkSim([loadout('vernichter')], 1, campaign());
      sim.command(0, { c: 'questReport', quest: q.id });
      expect(listen(sim)[0], q.id).toBe(q.completeDialog);
      expect(sim.run.phase, q.id).toBe('idle');
    }
  });

  it('wait for each other and for a running conversation', () => {
    const sim = mkSim([loadout('vernichter'), loadout('arkanistin')], 1, campaign());
    const [a, b] = reported.filter((q) => !q.repeatable && !DB.dialogs.get(q.completeDialog!).choices?.length) as [(typeof reported)[0], (typeof reported)[0]];
    // somebody is already talking to Brannok
    const npc = sim.world.interactables.find((i) => i.active && i.tag === 'npc_brannok')!;
    sim.scene.onInteract!(npc, 0);
    const talk = sim.run.dialog!.id;
    sim.command(0, { c: 'questReport', quest: a.id });
    sim.command(1, { c: 'questReport', quest: a.id }); // both players were paid
    sim.command(1, { c: 'questReport', quest: b.id });
    stepN(sim, 5);
    expect(sim.run.dialog!.id).toBe(talk);
    const log: SimEvent[] = [];
    expect(listen(sim, log)).toEqual([talk, a.completeDialog, b.completeDialog]);
    expect(seenIn(log)).toEqual(expect.arrayContaining([a.completeDialog, b.completeDialog]));
    // told once is told
    sim.command(1, { c: 'questReport', quest: a.id });
    expect(listen(sim)).toEqual([]);
  });

  it('stay silent when the campaign has heard them, repeatable quests speak once per stay', () => {
    const main = reported.find((q) => q.kind === 'main')!;
    const known = mkSim([loadout('vernichter')], 1, campaign({ seenEvents: [main.completeDialog!] }));
    known.command(0, { c: 'questReport', quest: main.id });
    expect(listen(known)).toEqual([]);
    const bounty = reported.find((q) => q.repeatable)!;
    const sim = mkSim([loadout('vernichter')], 1, campaign({ seenEvents: [bounty.completeDialog!] }));
    for (const want of [[bounty.completeDialog], []]) {
      sim.command(0, { c: 'questReport', quest: bounty.id });
      expect(listen(sim)).toEqual(want);
    }
    sim.enterHub();
    sim.command(0, { c: 'questReport', quest: bounty.id });
    expect(listen(sim)).toEqual([bounty.completeDialog]);
  });

  it('ignore unknown quests and do not follow the players out of the refuge', () => {
    const sim = mkSim([loadout('vernichter')], 1, campaign());
    sim.command(0, { c: 'questReport', quest: 'nope' });
    expect(listen(sim)).toEqual([]);
    sim.command(0, { c: 'questReport', quest: reported[0]!.id });
    sim.enterTraining();
    stepN(sim, 30);
    expect(sim.run.dialog).toBeNull();
  });
});
