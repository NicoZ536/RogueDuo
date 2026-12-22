/** Nekromant regressions: Knochenpanzer and Leichenexplosion across a door, percentages that mean what the text says. */
import { describe, expect, it } from 'vitest';
import { dealDamage } from '../../../../../src/sim/combat/damage';
import { HF } from '../../../../../src/sim/combat/flags';
import { loadRoom } from '../../../../../src/sim/scenes/common';
import { DB, Slot, cast, foe, lab, lost, minions, pacify, stepSec } from './kit';

const ARMOR: [string, string, string] = ['ne_knochenpanzer', 'ne_opferritual', 'ne_seelenraub'];
const BONES: [string, string, string] = ['ne_skelettbeschwoerung', 'ne_skelettmagier', 'ne_leichenexplosion'];

describe('Knochenpanzer and doors', () => {
  it('bursts in the next room when it breaks, expires or is renewed', () => {
    for (const end of ['broken', 'expired', 'renewed'] as const) {
      const l = lab({ skills: ARMOR });
      cast(l, Slot.Skill1, 0.5);
      loadRoom(l.w, l.w.layout);
      expect(l.a.shield).toBeGreaterThan(0);
      const e = foe(l, l.a.x + 2, l.a.y);
      if (end === 'broken') dealDamage(l.w, null, l.a, l.a.shield + 1, 0, HF.True, null, null);
      if (end === 'renewed') cast(l, Slot.Skill1);
      stepSec(l.sim, end === 'expired' ? 6 : 0.2);
      expect(lost(e)).toBeCloseTo(140, 0);
      if (end !== 'renewed') continue;
      stepSec(l.sim, 6.2);
      expect(lost(e)).toBeCloseTo(280, 0);
    }
  });
  it('a new run starts without a leftover burst', () => {
    const l = lab({ skills: ARMOR });
    cast(l, Slot.Skill1, 0.5);
    l.sim.enterTraining();
    l.sim.command(0, { c: 'training', action: 'clear' });
    const e = foe(l, l.a.x + 2, l.a.y);
    stepSec(l.sim, 0.5);
    expect(lost(e)).toBe(0);
  });
});

describe('Leichenexplosion and doors', () => {
  it('blown up skeletons get up again in the next room, once', () => {
    const l = lab({ skills: BONES });
    foe(l, 12, 5);
    cast(l, Slot.Skill1, 0.6);
    pacify(l);
    cast(l, Slot.Skill3, 0.5);
    expect(minions(l)).toHaveLength(0);
    loadRoom(l.w, l.w.layout);
    const back = minions(l, 'summon_skelettkrieger');
    expect(back).toHaveLength(2);
    expect(back[0]!.hp / back[0]!.maxHp).toBeCloseTo(0.5, 1);
    expect(back[0]!.life).toBeGreaterThan(20);
    stepSec(l.sim, 4);
    expect(minions(l)).toHaveLength(2);
    loadRoom(l.w, l.w.layout);
    expect(minions(l)).toHaveLength(2);
  });
  it('they never exceed the pool', () => {
    const l = lab({ skills: BONES });
    foe(l, 12, 5);
    cast(l, Slot.Skill1, 0.6);
    pacify(l);
    cast(l, Slot.Skill3, 0.5);
    cast(l, Slot.Skill1, 0.6);
    cast(l, Slot.Skill1, 0.6);
    expect(minions(l)).toHaveLength(4);
    loadRoom(l.w, l.w.layout);
    expect(minions(l)).toHaveLength(4);
  });
  it('neither the living nor the blown up ones of the last run appear after a visit to the hub', () => {
    const l = lab({ skills: BONES });
    foe(l, 12, 5);
    cast(l, Slot.Skill1, 0.6);
    cast(l, Slot.Skill1, 0.6);
    pacify(l);
    cast(l, Slot.Skill3, 0.5);
    expect(minions(l)).toHaveLength(2);
    l.sim.enterHub();
    stepSec(l.sim, 0.2);
    expect(minions(l)).toHaveLength(0);
    l.sim.enterTraining();
    stepSec(l.sim, 4);
    expect(minions(l)).toHaveLength(0);
  });
});

describe('"+X % Schaden" raises the damage by X %', () => {
  const cases: [string, number, string, string, number][] = [
    ['nesk_golemherz', 3, 'ne_knochengolem', 'slamCoeff', 2.2],
    ['nesk_sprengknochen', 2, 'ne_leichenexplosion', 'coeff', 1.6],
    ['nem_sr_tiefer_zug', 3, 'ne_seelenraub', 'coeff', 1.45],
    ['nef_wuergegriff', 2, 'ne_grabesgriff', 'coeff', 1.8],
    ['nec_splitterpanzer', 2, 'ne_knochenpanzer', 'burstCoeff', 1.8],
    ['nem_sk_verstaerkung', 3, 'ne_skelettbeschwoerung', 'impactCoeff', 1.6],
  ];
  it.each(cases)('%s', (talent, rank, ability, param, want) => {
    const l = lab({ talents: { [talent]: rank }, skills: [ability === 'ne_knochengolem' ? 'ne_seelenraub' : ability, 'ne_opferritual', 'ne_todesfluch'] });
    expect(l.pl.build.ability(ability)!.params[param]! / DB.abilities.get(ability).params[param]!).toBeCloseTo(want, 5);
  });
});
