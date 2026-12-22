/** Paladin regressions: two paladins with the same shield, a leap started while the last landing is pending, stacked shields. */
import { describe, expect, it } from 'vitest';
import { HF, Slot, cast, castRaw, dummy, lab, lost, stepSec, strike, type Lab } from './kit';
import { addShield } from '../../../../../src/sim/combat/damage';

const S1 = Slot.Skill1;
const near = (v: number, want: number): void => expect(v).toBeCloseTo(want, 0);
/** Player 1 (index 0) has the talent, the partner is a plain paladin who shields both first. */
function covered(talents: Record<string, number>): Lab {
  const l = lab({ talents, partner: { classId: 'paladin', skills: ['pa_heiliger_schild', 'pa_lichtlanze', 'pa_vergeltungsschlag'] } });
  cast(l, S1, 0.3, undefined, 1);
  near(l.a.shield, 112);
  return l;
}

describe('two paladins: each Heiliger Schild belongs to its caster', () => {
  it('Zornesschild detonates the own shields and leaves those of the partner alone', () => {
    const l = covered({ pam_schild_zorn: 1 });
    const e = dummy(l, 7, 9);
    cast(l, S1, 0.5);
    near(l.a.shield, 112 + 160);
    expect(castRaw(l, S1)).toBe(true);
    near(lost(e), 90 * 1.5 * 2 + 160 + 112);
    near(l.a.shield, 112);
    near(l.pa.shield, 160);
  });
  it('Spiegelschild burns melee attackers', () => {
    const l = covered({ pam_schild_spiegel: 1 });
    const e = dummy(l, 7, 9);
    cast(l, S1, 0.3);
    strike(l, e, l.a, 10);
    near(lost(e), 35);
  });
  it('Geteilte Ägis redirects the damage of the partner', () => {
    const l = covered({ pam_schild_aegis: 1 });
    const e = dummy(l, 14, 9);
    cast(l, S1, 0.3);
    near(strike(l, e, l.pa, 100), 70);
  });
  it('the burst is credited to the paladin whose shield broke', () => {
    const l = covered({});
    const e = dummy(l, 7, 9);
    cast(l, S1, 0.3);
    strike(l, e, l.a, 112); // the older shield (partner) breaks first
    near(lost(e), 90);
    expect(l.pl.dmgDone).toBe(0);
    strike(l, e, l.a, 160);
    near(lost(e), 180);
    near(l.pl.dmgDone, 90);
  });
});

describe('Zwillingshammer', () => {
  it('leaping again right after a cancelled leap: the blow falls on landing, not in mid-air', () => {
    const l = lab({ skills: ['pa_hammer_des_zorns', 'pa_aura_der_vergeltung', 'pa_vergeltungsschlag'], talents: { pav_hammer_zwilling: 1 } });
    l.pl.resource = 100;
    expect(castRaw(l, S1, 0.25, [6, 0])).toBe(true);
    expect(l.st.leapUntil).toBeGreaterThan(l.w.time);
    castRaw(l, Slot.Dash, 0, [0, -2]);
    for (let i = 0; i < 40 && l.st.leapUntil >= 0; i++) l.sim.step();
    expect(l.st.leapUntil).toBe(-1);
    let air = 0;
    for (; air < 40 && l.st.leapUntil < 0; air++) {
      castRaw(l, S1, 0, [6, 0]);
      l.sim.step();
    }
    expect(l.st.leapUntil).toBeGreaterThan(l.w.time);
    const touchdown = l.st.leapUntil;
    // an enemy where this leap ends
    const e = dummy(l, l.a.x + 6, l.a.y);
    while (l.w.time < touchdown - 0.02) {
      l.sim.step();
      if (l.w.time < touchdown - 0.02) expect(l.st.leapUntil).toBe(touchdown);
    }
    stepSec(l.sim, 0.2);
    expect(lost(e)).toBeGreaterThanOrEqual(200);
    expect(l.st.leapUntil).toBe(-1);
  });
});

describe('Berstendes Licht', () => {
  it('triggers when one of several shields breaks, once per hit', () => {
    const l = lab({ talents: { pac_schildbrecher: 1 } });
    const e = dummy(l, 7.5, 9);
    addShield(l.w, l.a, l.a, 50, 9);
    addShield(l.w, l.a, l.a, 490, 9);
    strike(l, e, l.a, 40, HF.Ranged);
    expect(lost(e)).toBe(0);
    strike(l, e, l.a, 20, HF.Ranged);
    near(lost(e), 50);
    near(l.a.shield, 480);
    stepSec(l.sim, 4.2);
    strike(l, e, l.a, 600, HF.Ranged);
    near(lost(e), 100);
  });
});
