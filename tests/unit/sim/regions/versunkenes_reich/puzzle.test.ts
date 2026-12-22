/** The double sluice (puzzle variant 'sluice') in a running expedition: together and alone, too slow, reward. */
import { describe, expect, it } from 'vitest';
import '../../../../../src/data/content/enemies';
import { begin, drain, gotoRoom, loadout, mkSim, stepSec } from '../../expedition/kit';

function setup(players: 1 | 2) {
  const sim = mkSim(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('arkanistin')], 5);
  begin(sim, { regionId: 'versunkenes_reich', expeditionId: 'vr_exp2', seed: 5 });
  const s = gotoRoom(sim, 'puzzle', { variant: 'sluice', theme: 'vr_kronschleusen' });
  stepSec(sim, 1);
  drain(sim);
  return { sim, s, turn: (tag: string, player: number) => s.onInteract(s.it(tag)!, player) };
}

describe('puzzle: Doppel-Schleuse', () => {
  it('stands with two wheels, a held raft and a closed gate', () => {
    const { sim, s } = setup(2);
    expect(s.rt.variant).toBe('sluice');
    expect(s.it('lock1')!.usable && s.it('lock2')!.usable).toBe(true);
    expect(s.it('chest')!.usable).toBe(false);
    expect(s.rt.gates.get('gate')!.open).toBe(false);
    const raft = sim.world.hazards.find((h) => h.def.id === 'hz_moving_platform');
    expect(raft).toBeDefined();
    const at = raft!.n[0];
    stepSec(sim, 6);
    expect(raft!.n[0]).toBe(at);
  });
  it('co-op: four seconds apart springs back, within three seconds it opens', () => {
    const { sim, s, turn } = setup(2);
    turn('lock1', 0);
    stepSec(sim, 4);
    expect(s.it('lock1')!.on).toBe(false);
    turn('lock2', 1);
    stepSec(sim, 0.5);
    expect(s.rt.state).toBe(0);
    turn('lock1', 0);
    stepSec(sim, 0.2);
    expect(s.rt.state).toBe(1);
    expect(s.rt.gates.get('gate')!.open).toBe(true);
    expect(s.it('chest')!.usable).toBe(true);
    const raft = sim.world.hazards.find((h) => h.def.id === 'hz_moving_platform')!;
    stepSec(sim, 5);
    expect(raft.n[0]).not.toBe(0);
    expect(drain(sim).some((e) => e.t === 'announce' && e.text === 'Seelenrätsel gelöst')).toBe(true);
  });
  it('co-op: every failed attempt gives three seconds more', () => {
    const { sim, s, turn } = setup(2);
    turn('lock1', 0);
    stepSec(sim, 3.3);
    expect(s.it('lock1')!.on).toBe(false);
    turn('lock1', 0);
    stepSec(sim, 5);
    expect(s.it('lock1')!.on).toBe(true);
    turn('lock2', 1);
    stepSec(sim, 0.2);
    expect(s.rt.state).toBe(1);
  });
  it('alone: the soul echo holds the first wheel long enough to walk to the other', () => {
    const { sim, s, turn } = setup(1);
    turn('lock1', 0);
    stepSec(sim, 7);
    expect(s.it('lock1')!.on).toBe(true);
    turn('lock2', 0);
    stepSec(sim, 0.2);
    expect(s.rt.state).toBe(1);
  });
});
