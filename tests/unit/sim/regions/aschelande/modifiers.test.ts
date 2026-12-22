/** Region modifiers: ember rain in every fight room, an extra rank of soldiers after the last wave. */
import { describe, expect, it } from 'vitest';
import '../../../../../src/data/content/enemies';
import { Bots, SETUP, drain, loadout, mkSim } from '../../expedition/kit';

function firstFight(modifiers: string[]): { texts: string[]; soldiers: number; rain: number; cleared: boolean } {
  const sim = mkSim([loadout('vernichter'), loadout('arkanistin')], 9);
  drain(sim);
  sim.startExpedition({ ...SETUP, regionId: 'aschelande', expeditionId: 'al_exp1', seed: 9, modifiers: [...(SETUP.modifiers ?? []), ...modifiers] });
  const bots = new Bots(sim);
  let rain = 0;
  let cleared = false;
  let fought = false;
  bots.run(() => {
    const ex = sim.run.expedition;
    if (ex?.roomType === 'combat' && sim.run.phase === 'combat') {
      fought = true;
      rain = Math.max(rain, sim.world.hazards.filter((h) => h.def.id === 'hz_ember_rain').length);
    } else if (fought) cleared = true;
    return cleared;
  }, 60 * 6, 'the first fight');
  return { texts: bots.events.flatMap((e) => (e.t === 'announce' ? [e.text] : [])), soldiers: bots.events.filter((e) => e.t === 'progress' && e.ev.p === 'kill' && (e.ev.enemy === 'al_glutsoldat' || e.ev.enemy === 'al_schlackenschild')).length, rain, cleared };
}
describe('region modifiers', () => {
  it('mod_al_glutregen: it rains embers, exactly once per room', () => {
    const r = firstFight(['mod_al_glutregen']);
    expect(r.cleared).toBe(true);
    expect(r.rain).toBe(1);
  }, 60000);
  it('mod_al_die_zehntausend: the ranks close up once after the last wave and the room still ends', () => {
    const plain = firstFight([]);
    const r = firstFight(['mod_al_die_zehntausend']);
    expect(plain.cleared && r.cleared).toBe(true);
    expect(plain.texts).not.toContain('Die Reihen rücken nach.');
    expect(r.texts.filter((t) => t === 'Die Reihen rücken nach.').length).toBe(1);
    expect(r.soldiers).toBeGreaterThan(plain.soldiers);
  }, 60000);
});
