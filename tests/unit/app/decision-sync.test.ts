/** Story decisions on two devices: what a real vote of two sessions leaves in both profiles, also after a lost link. */
import { describe, expect, it } from 'vitest';
import type { ExpeditionScene } from '../../../src/sim/expedition/scene';
import { setFlag } from '../../../src/meta/campaign';
import { Duo } from './helpers/duo';

const ID = 'dlg_dec_schwelle';
/** The alphabetically smaller option: it used to win every merge. */
const OLD = 'decision_schwelle_aufreissen';
const NEW = 'decision_schwelle_tragen';

function atTheThreshold(): Duo {
  const d = new Duo({
    prepare: (host, guest) => {
      for (const p of [host, guest]) setFlag(p.campaign, OLD);
    },
  });
  d.depart();
  expect(d.sim.run.expedition).not.toBeNull();
  const s = d.world.scene as ExpeditionScene;
  s.reopens = () => true; // Nharos: asked every time
  s.story.play([{ k: 'dialog', id: ID, choiceOnly: true }]);
  d.play(0.3);
  expect(d.guest.run.dialog).toMatchObject({ id: ID, choosing: true });
  return d;
}
const answers = (d: Duo): (string | undefined)[] => [d.hostStore, d.guestStore].map((s) => s.profile.campaign.decisions[ID]);

describe('a decision taken again by two players', () => {
  it('counts on both devices and stays through the campaign sync', () => {
    const d = atTheThreshold();
    d.host.command({ c: 'vote', choice: 0 });
    d.guest.command({ c: 'vote', choice: 0 });
    d.play(8);
    expect(answers(d)).toEqual([NEW, NEW]);
    expect(d.world.campaign.decisions?.[ID]).toBe(NEW);
    for (const s of [d.hostStore, d.guestStore]) expect(s.profile.campaign.flags).toEqual(expect.arrayContaining([OLD, NEW, 'ending_siegel']));
    d.dispose();
  });
  it('taken by the one who stayed: the partner who comes back does not undo it', () => {
    const d = atTheThreshold();
    d.link.drop();
    d.host.continueSolo();
    d.host.command({ c: 'vote', choice: 0 });
    d.play(4);
    expect(answers(d)).toEqual([NEW, OLD]);
    d.link.restore();
    d.play(8);
    expect(answers(d)).toEqual([NEW, NEW]);
    expect(d.guestStore.profile.campaign.flags).toContain('ending_siegel');
    d.dispose();
  });
});
