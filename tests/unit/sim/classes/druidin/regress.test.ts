/** Druidin regressions: two druids with Rindenhaut, shields that outlive a room change, whole-pulse talents, the twin spirit's leash. */
import { describe, expect, it } from 'vitest';
import { HF } from '../../../../../src/sim/combat/flags';
import { dealDamage } from '../../../../../src/sim/combat/damage';
import { S } from '../../../../../src/sim/core/stats';
import { loadRoom } from '../../../../../src/sim/scenes/common';
import { DB, Slot, bag, cast, foe, lab, lost, minions, stepN, stepSec, type Lab } from './kit';

const HEILUNG: [string, string, string] = ['dr_lebensbluete', 'dr_rindenhaut', 'dr_heilkreis'];
const SPLITTER = { drh_rindenhaut: 1, drh_splitternde_rinde: 1 };
const DRUID = { classId: 'druidin' as const, skills: HEILUNG, talents: { drh_rindenhaut: 1 } };

function castAs(l: Lab, player: number, slot: number, after: number): void {
  const p = l.w.players[player]!;
  p.slots[slot].cd = 0;
  p.slots[slot].charges = p.slots[slot].maxCharges;
  p.resource = p.actor.stats[S.resourceMax];
  l.sim.command(player, { c: 'cast', slot });
  stepSec(l.sim, after);
}
const thorns = (l: Lab, i: number): number => l.w.players[i]!.actor.stats[S.thorns];

describe('Rindenhaut of two druids', () => {
  it('Splitternde Rinde bursts although the bark of the partner was there first', () => {
    const l = lab({ talents: SPLITTER, skills: HEILUNG, partner: DRUID });
    l.pa!.y = 12;
    const mine = foe(l, 9.5, 5);
    const theirs = foe(l, 9.5, 12);
    castAs(l, 1, Slot.Skill2, 1);
    const first = l.a.shield;
    expect(first).toBeGreaterThan(0);
    cast(l, Slot.Skill2, 0.3);
    expect(l.a.shield).toBeGreaterThan(first * 1.4); // a shield of her own
    stepSec(l.sim, 7);
    expect(l.a.shield + l.pa!.shield).toBe(0);
    expect(lost(mine)).toBeCloseTo(100, 0);
    expect(lost(theirs)).toBeCloseTo(100, 0);
  });
  it('the thorns of each bark end with its own shield', () => {
    const l = lab({ skills: HEILUNG, talents: { drh_rindenhaut: 1 }, partner: DRUID });
    castAs(l, 1, Slot.Skill2, 3);
    const one = thorns(l, 0);
    expect(one).toBeGreaterThan(0);
    cast(l, Slot.Skill2, 0.3);
    expect(thorns(l, 0)).toBeCloseTo(one * 2, 5);
    stepSec(l.sim, 3.2); // the first bark is over, the second still holds
    expect(l.a.shield).toBeGreaterThan(0);
    expect(thorns(l, 0)).toBeCloseTo(one, 5);
    stepSec(l.sim, 3);
    expect(thorns(l, 0)).toBe(0);
  });
});

describe('Rindenhaut and doors', () => {
  it('still splinters in the next room, broken or expired, and the thorns end with the shield', () => {
    for (const broken of [true, false]) {
      const l = lab({ talents: SPLITTER, skills: HEILUNG });
      cast(l, Slot.Skill2, 0.5);
      loadRoom(l.w, l.w.layout);
      expect(l.a.shield).toBeGreaterThan(0);
      const e = foe(l, l.a.x + 1.5, l.a.y);
      if (broken) dealDamage(l.w, e, l.a, l.a.shield + 1, 0, HF.True, null, null);
      stepSec(l.sim, broken ? 0.2 : 7);
      expect(lost(e)).toBeCloseTo(100, 0);
      expect(l.a.stats[S.thorns]).toBe(0);
    }
  });
  it('a new run starts without a leftover burst', () => {
    const l = lab({ talents: SPLITTER, skills: HEILUNG });
    cast(l, Slot.Skill2, 0.5);
    l.sim.enterTraining();
    l.sim.command(0, { c: 'training', action: 'clear' });
    const e = foe(l, l.a.x + 1.5, l.a.y);
    stepSec(l.sim, 0.5);
    expect(lost(e)).toBe(0);
  });
});

describe('talents that change a whole pulse / shield', () => {
  const ratio = (ability: string, talents: Record<string, number>): number[] => {
    const l = lab({ talents, skills: HEILUNG });
    const base = DB.abilities.get(ability).params;
    const now = l.pl.build.ability(ability)!.params;
    const keys = ability === 'dr_heilkreis' ? ['healCoeff', 'healPct'] : ['shieldCoeff', 'shieldPct'];
    return keys.map((k) => Math.round((now[k]! / base[k]!) * 1000) / 1000);
  };
  it('Quell des Lebens +30 %, Dornenring −20 %, Eisenrinde +36 %', () => {
    expect(ratio('dr_heilkreis', { drc_quell_des_lebens: 3 })).toEqual([1.3, 1.3]);
    expect(ratio('dr_heilkreis', { drm_hk_tiefe_wurzeln: 1, drm_hk_dornenring: 1 })).toEqual([0.8, 0.8]);
    expect(ratio('dr_rindenhaut', { drh_rindenhaut: 1, drh_eisenrinde: 3 })).toEqual([1.36, 1.36]);
  });
});

describe('Zwillingsgeist', () => {
  it('stays with a partner far away from the druid and comes back while he is down', () => {
    const l = lab({ talents: { drb_naturgeist: 1, drb_zwillingsgeist: 1 }, skills: ['dr_bestienruf', 'dr_naturgeist', 'dr_jagdbefehl'], partner: { classId: 'vernichter' } });
    const pa = l.pa!;
    l.a.x = 3;
    pa.x = 21;
    pa.y = 5;
    cast(l, Slot.Skill2, 3);
    const near = (a: { x: number; y: number }, r: number): number => minions(l, 'summon_naturgeist').filter((g) => Math.hypot(g.x - a.x, g.y - a.y) <= r).length;
    for (let i = 0; i < 100; i++) {
      stepN(l.sim, 6);
      expect([near(l.a, 5), near(pa, 5)]).toEqual([1, 1]);
    }
    // it fights at his side: an enemy only he is close to
    const e = bag(l, 24, 5);
    stepSec(l.sim, 4);
    expect(lost(e)).toBeGreaterThan(0);
    pa.downed = true;
    stepSec(l.sim, 3);
    expect(near(l.a, 5)).toBe(2);
  });
});
