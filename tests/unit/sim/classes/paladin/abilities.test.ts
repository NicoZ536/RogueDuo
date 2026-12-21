/** Paladin: every ability and every ability form does what its text says (damage shape, status, heal, shield …). */
import { describe, expect, it } from 'vitest';
import { DB, Slot, attack, buff, cast, castRaw, drain, dummy, lab, lost, place, setInput, sfxOf, statusTime, stepN, stepSec, strike, synergies, target, vfx } from './kit';
import { hasStatus } from '../../../../../src/sim/combat/status';
import { applyStatusId } from '../../../../../src/sim/combat/status';
import { countSummons } from '../../../../../src/sim/abilities/summons';
import type { Actor } from '../../../../../src/sim/core/entities';

const S1 = Slot.Skill1;
const S2 = Slot.Skill2;
const S3 = Slot.Skill3;
/** Balance numbers come from the data; the tests check shapes and rules (attack damage in the lab = 100). */
const P = (id: string): Record<string, number> => DB.abilities.get(id).params;
const near = (v: number, want: number): void => expect(v).toBeCloseTo(want, 0);
const husk = (l: ReturnType<typeof lab>, x: number, y: number, o: object = {}): Actor => target(l.w, x, y, 'core_husk', { hpMul: 500, ...o });

describe('basic attacks', () => {
  it('Hammer: two arcs, then an Erdstoß that hits a circle and stuns; no windup is longer than 0.3 s', () => {
    const l = lab({ weapon: 'hammer' });
    const c = P('pa_basic_hammer');
    const e = dummy(l, 7.8, 9);
    const side = dummy(l, 6.6, 6.7); // outside the 110° arc, inside the Erdstoß circle
    setInput(l.sim, 0, 0, 0, 1);
    stepSec(l.sim, 0.45);
    near(lost(e), 100 * c.coeff!);
    expect(lost(side)).toBe(0);
    stepSec(l.sim, 0.55);
    near(lost(e), 200 * c.coeff!);
    expect(hasStatus(e, 'stun')).toBe(false);
    drain(l.sim);
    stepSec(l.sim, 0.45);
    near(lost(e), 200 * c.coeff! + 100 * c.finisherCoeff!);
    near(lost(side), 100 * c.finisherCoeff!);
    expect(hasStatus(e, 'stun') && hasStatus(side, 'stun')).toBe(true);
    const ev = drain(l.sim);
    expect(vfx(ev)).toContain('ground_crack_holy');
    expect(sfxOf(ev)).toContain('sfx_hammer_slam');
    expect(l.pl.resource).toBe(3 * DB.classes.get('paladin').resource.onBasicHit); // per swing, not per enemy
  });

  it('Klinge und Schild: the third attack pushes and grants a stacking, capped shield — only when it connects', () => {
    const l = lab({ weapon: 'schwert_schild' });
    attack(l, 1.2);
    expect(l.a.shield).toBe(0);
    const m = lab({ weapon: 'schwert_schild' });
    const e = husk(m, 7.6, 9);
    setInput(m.sim, 0, 0, 0, 1);
    let first = 0;
    for (let i = 0; i < 80 && first === 0; i++) {
      stepN(m.sim, 1);
      first = m.a.shield;
    }
    near(first, 1000 * P('pa_basic_schwert_schild').bashShieldPct!);
    expect(e.kx).toBeGreaterThan(15);
    const d = lab({ weapon: 'schwert_schild' });
    dummy(d, 7.6, 9);
    attack(d, 12);
    const cap = 1000 * P('pa_basic_schwert_schild').bashShieldCap!;
    expect(d.a.shield).toBeGreaterThan(cap * 0.6);
    expect(d.a.shield).toBeLessThanOrEqual(cap + 0.001);
  });

  it('Kettenschwung: the rim hits harder than the inside and momentum speeds the swings up', () => {
    const l = lab({ weapon: 'morgenstern' });
    const close = dummy(l, 7.2, 9.6);
    const rim = dummy(l, 6.4, 11.6);
    // manual aim: no gliding, the distances stay as placed
    setInput(l.sim, 0, 0, 0, 1, 1, 0);
    stepSec(l.sim, 0.3);
    near(lost(close), 100 * P('pa_basic_morgenstern').coeff!);
    near(lost(rim), 100 * P('pa_basic_morgenstern').tipCoeff!);
    expect(lost(rim)).toBeGreaterThan(lost(close));
    expect(buff(l.a, 'pa_schwung')).toBe(1);
    stepSec(l.sim, 3);
    expect(buff(l.a, 'pa_schwung')).toBe(5);
    setInput(l.sim, 0);
    stepSec(l.sim, 2);
    expect(buff(l.a, 'pa_schwung')).toBe(0);
  });
});

describe('Schildansturm', () => {
  it('charges through enemies: damage, sideways push, +6 faith once', () => {
    const l = lab();
    const a = husk(l, 8, 9.3);
    const b = husk(l, 10, 8.8);
    castRaw(l, Slot.Dash, 0, [5, 0]);
    expect(l.a.invulnT).toBeGreaterThan(0.2);
    expect(lost(a)).toBeGreaterThan(0);
    expect(lost(b)).toBeGreaterThan(0);
    expect(Math.abs(a.ky)).toBeGreaterThan(Math.abs(a.kx));
    expect(a.ky).toBeGreaterThan(0);
    expect(b.ky).toBeLessThan(0);
    expect(l.pl.resource).toBe(6);
    stepSec(l.sim, 0.3);
    near(l.a.x, 11.5);
  });
  it('Rammbock doubles the damage, stuns and stops in front of an elite', () => {
    const l = lab({ talents: { pac_dash_rammbock: 1 } });
    const n = husk(l, 7.5, 9);
    const el = husk(l, 9.5, 9, { elite: true });
    castRaw(l, Slot.Dash, 0, [5, 0]);
    expect(n.kx).toBeGreaterThan(5);
    expect(hasStatus(n, 'stun') && hasStatus(el, 'stun')).toBe(true);
    expect(vfx(drain(l.sim))).toContain('ground_crack_physical');
    stepSec(l.sim, 0.3);
    expect(l.a.x).toBeLessThan(el.x - el.radius - l.a.radius + 0.05);
    expect(l.a.x).toBeGreaterThan(7.5);
  });
  it('Lichtschritt teleports without damage, has two charges and leaves Geweihten Boden at the start', () => {
    const l = lab({ talents: { pac_dash_lichtschritt: 1 } });
    const e = husk(l, 8, 9);
    expect(l.pl.slots[Slot.Dash].maxCharges).toBe(2);
    castRaw(l, Slot.Dash, 0, [5, 0]);
    near(l.a.x, 11.5);
    expect(lost(e)).toBe(0);
    expect(l.pl.resource).toBe(0);
    const z = l.w.zones.find((q) => q.def.id === 'pa_geweihter_boden')!;
    near(z.x, 6);
    expect(vfx(drain(l.sim)).filter((f) => f === 'teleport_holy').length).toBe(2);
  });
});

describe('Lichtlanze', () => {
  it('pierces with a first-hit bonus and falloff, heals the partner once, stops at its range', () => {
    const l = lab({ partner: { classId: 'vernichter' } });
    place(l.sim, 1, 10, 9);
    l.pa.hp = 500;
    const d = [8, 12, 14].map((x) => dummy(l, x, 9));
    cast(l, S2, 1, [14, 0]);
    near(lost(d[0]!), 247);
    near(lost(d[1]!), 190 * 0.88);
    near(lost(d[2]!), 190 * 0.76);
    near(l.pa.hp, 540);
    expect(l.w.projectiles.length).toBe(0);
  });
  it('Gebündeltes Licht + Heilende Lanze heal more and bless', () => {
    const l = lab({ talents: { pam_lanze_fokus: 3, pal_heilende_lanze: 2 }, partner: { classId: 'vernichter' } });
    place(l.sim, 1, 10, 9);
    l.pa.hp = 500;
    cast(l, S2, 1, [14, 0]);
    near(l.pa.hp, 500 + 1000 * (0.04 + 0.03 + 0.04));
    expect(statusTime(l.pa, 'blessed')).toBeGreaterThan(2);
  });
  it('Sonnenspeer explodes at the first enemy: everybody in 3.5 m is hit and blinded, nothing behind', () => {
    const l = lab({ talents: { pam_lanze_sonnenspeer: 1 }, partner: { classId: 'vernichter' } });
    place(l.sim, 1, 11, 11);
    l.pa.hp = 500;
    const a = dummy(l, 11, 9);
    const b = dummy(l, 12.5, 11);
    const c = dummy(l, 18, 9);
    cast(l, S2, 0.8, [14, 0]);
    near(lost(a), 190 * 1.15 * 1.3);
    near(lost(b), 190 * 1.15);
    expect(lost(c)).toBe(0);
    expect(hasStatus(a, 'blind') && hasStatus(b, 'blind')).toBe(true);
    near(l.pa.hp, 540);
    const ev = drain(l.sim);
    expect(vfx(ev)).toContain('explosion_holy');
    expect(sfxOf(ev)).toContain('sfx_light_lance_explode');
  });
  it('Prismenlanze splits once behind the first enemy; the splinters never hit it', () => {
    const l = lab({ talents: { pam_lanze_prisma: 1 } });
    const a = dummy(l, 9, 9);
    const side = dummy(l, 14, 9 + 5 * Math.tan((20 * Math.PI) / 180)); // on the outer splinter's path
    cast(l, S2, 0.27, [14, 0]);
    expect(l.w.projectiles.filter((p) => p.def.id === 'pa_lichtlanze_splitter').length).toBe(3);
    stepSec(l.sim, 0.8);
    near(lost(a), 190 * 0.85 * 1.3);
    near(lost(side), 45);
  });
  it('Läuternder Strahl: six pulses, heals the partner in the beam, can be dashed out of', () => {
    const l = lab({ talents: { pam_lanze_strahl: 1 }, partner: { classId: 'vernichter' } });
    place(l.sim, 1, 9, 9);
    l.pa.hp = 500;
    const e = dummy(l, 12, 9);
    cast(l, S2, 2);
    near(lost(e), 6 * 45);
    near(l.pa.hp, 500 + 6 * 1000 * 0.04 * 0.4);
    expect(l.pl.build.ability('pa_lichtlanze')!.cooldown).toBeCloseTo(8);
    const before = lost(e);
    cast(l, S2, 0.35);
    castRaw(l, Slot.Dash, 1.2, [0, -4]);
    expect(lost(e) - before).toBeLessThan(3 * 45 + 1);
  });
  it('fires Göttliche Nova in a partner heal circle — projectile and beam, never in the own circle', () => {
    const forms: Record<string, number>[] = [{}, { pam_lanze_strahl: 1 }, { pam_lanze_sonnenspeer: 1 }];
    for (const talents of forms) {
      const l = lab({ talents, partner: { classId: 'paladin', skills: ['pa_weihe', 'pa_lichtlanze', 'pa_heiliger_schild'], talents: { pal_weihe: 1 } } });
      place(l.sim, 1, 12, 9);
      cast(l, S1, 0.5, undefined, 1);
      dummy(l, 12.5, 9);
      drain(l.sim);
      cast(l, S2, 1.6, [14, 0]);
      expect(synergies(drain(l.sim)), JSON.stringify(talents)).toEqual(['goettliche_nova']);
    }
    const own = lab({ skills: ['pa_weihe', 'pa_lichtlanze', 'pa_vergeltungsschlag'], talents: { pal_weihe: 1 }, partner: { classId: 'vernichter' } });
    cast(own, S1, 0.5);
    cast(own, S2, 1, [14, 0]);
    expect(synergies(drain(own.sim))).toEqual([]);
  });
});

describe('Vergeltungsschlag', () => {
  it('generates 12 faith without a target and hits a 140° arc', () => {
    const l = lab();
    castRaw(l, S3, 0.5);
    expect(l.pl.resource).toBe(12);
    const m = lab();
    const e = dummy(m, 8, 9);
    const back = dummy(m, 4, 9);
    cast(m, S3, 0.5, [2, 0]);
    near(lost(e), 200);
    expect(lost(back)).toBe(0);
  });
  it('releases half of the damage taken in the last 4 s: main target fully, others 50 %, capped, then empty', () => {
    const l = lab();
    const e = dummy(l, 7.6, 9);
    const o = dummy(l, 7.6, 10.6);
    strike(l, e, l.a, 300);
    stepSec(l.sim, 2); // counter window over
    l.a.hp = 1000;
    cast(l, S3, 0.5, [1.6, 0]);
    near(lost(e), 200 + 150);
    near(lost(o), 200 + 75);
    cast(l, S3, 0.5, [1.6, 0]);
    near(lost(e), 350 + 200);
    strike(l, e, l.a, 900);
    stepSec(l.sim, 2);
    cast(l, S3, 0.5, [1.6, 0]);
    near(lost(e), 550 + 200 + 250); // cap 250 %
  });
  it('is a guaranteed crit with a shorter cooldown right after a hit (shield damage counts too)', () => {
    const l = lab();
    const e = dummy(l, 7.6, 9);
    cast(l, S1, 0.3);
    strike(l, e, l.a, 100);
    expect(l.a.hp).toBe(1000);
    cast(l, S3, 0.5, [1.6, 0]);
    near(lost(e), (200 + 50) * 1.5);
    expect(l.pl.slots[S3].cd).toBeLessThan(7 * 0.6);
  });
  it('Parade: a hit from the front is negated, stored in full, counts as a block and answered with a stunning crit', () => {
    const l = lab({ talents: { pam_schlag_parade: 1 } });
    const e = dummy(l, 7.6, 9);
    cast(l, S3, 0.1);
    const faith = l.pl.resource;
    drain(l.sim);
    expect(strike(l, e, l.a, 100)).toBe(0);
    expect(l.a.hp).toBe(1000);
    expect(l.pl.resource).toBeGreaterThanOrEqual(faith); // onBlock faith of the passive
    stepSec(l.sim, 0.15);
    near(lost(e), (200 + 50) * 1.8 * 1.5);
    expect(hasStatus(e, 'stun')).toBe(true);
    expect(sfxOf(drain(l.sim))).toContain('sfx_parry');
    // from behind it hurts
    const m = lab({ talents: { pam_schlag_parade: 1 } });
    const b = dummy(m, 4, 9);
    cast(m, S3, 0.1, [2, 0]);
    expect(strike(m, b, m.a, 100)).toBe(100);
    // nothing parried: 30 % weaker at the end of the stance
    const n = lab({ talents: { pam_schlag_parade: 1 } });
    const t = dummy(n, 7.6, 9);
    cast(n, S3, 0.45);
    expect(lost(t)).toBe(0);
    stepSec(n.sim, 0.2);
    near(lost(t), 140);
  });
  it('Richthammer flies out and back; the stored damage only strikes the first enemy', () => {
    const l = lab({ talents: { pam_schlag_richthammer: 1 } });
    const a = dummy(l, 9, 9);
    const b = dummy(l, 12, 9);
    strike(l, a, l.a, 200);
    stepSec(l.sim, 2);
    cast(l, S3, 2, [10, 0]);
    near(lost(a), 160 + 100 + 80);
    near(lost(b), 160 + 80);
    expect(l.w.projectiles.length).toBe(0);
  });
  it('Erschütterung hits all around, slows and leaves Geweihten Boden', () => {
    const l = lab({ talents: { pam_schlag_erschuetterung: 1 } });
    const back = dummy(l, 3, 9);
    cast(l, S3, 0.3);
    near(lost(back), 170);
    expect(hasStatus(back, 'slow')).toBe(true);
    expect(l.w.zones.some((z) => z.def.id === 'pa_geweihter_boden')).toBe(true);
  });
});

describe('Richtspruch', () => {
  const o = { skills: ['pa_richtspruch', 'pa_lichtlanze', 'pa_vergeltungsschlag'] as [string, string, string] };
  it('hits the group, marks, taunts (not wardens) and pays 3 faith per enemy up to 15', () => {
    const l = lab({ ...o, partner: { classId: 'vernichter' } });
    l.w.rules.aiEnabled = true;
    const es = [0, 1, 2].map((i) => target(l.w, 12, 8 + i, 'core_husk', { hpMul: 500, noAi: false }));
    place(l.sim, 1, 13, 9);
    cast(l, S1, 0);
    l.pl.resource = 15;
    stepSec(l.sim, 0.2);
    for (const e of es) {
      expect(lost(e)).toBeGreaterThan(0);
      expect(hasStatus(e, 'mark')).toBe(true);
    }
    near(l.pl.resource, 9);
    stepSec(l.sim, 1);
    for (const e of es) expect(e.ai!.targetId).toBe(l.a.id);
  });
  it('Kettenurteil: the mark jumps when its bearer dies', () => {
    const l = lab({ ...o, talents: { pac_kettenurteil: 1 } });
    const a = target(l.w, 10, 9, 'core_husk', { hpMul: 100 });
    const b = husk(l, 16.7, 9);
    cast(l, S1, 0.4, [4, 0]);
    expect(hasStatus(a, 'mark')).toBe(true);
    expect(hasStatus(b, 'mark')).toBe(false);
    strike(l, l.a, a, 1e6);
    stepSec(l.sim, 0.3);
    expect(hasStatus(b, 'mark')).toBe(true);
    // without the talent it does not
    const m = lab(o);
    const c = target(m.w, 10, 9, 'core_husk', { hpMul: 100 });
    const d = husk(m, 16.7, 9);
    cast(m, S1, 0.4, [4, 0]);
    strike(m, m.a, c, 1e6);
    stepSec(m.sim, 0.3);
    expect(hasStatus(d, 'mark')).toBe(false);
  });
});

describe('Licht', () => {
  const o = { skills: ['pa_weihe', 'pa_lichtsegen', 'pa_vergeltungsschlag'] as [string, string, string], ult: 'pa_erloesung' };
  it('Weihe heals allies and burns enemies once per second; only one at a time', () => {
    const l = lab({ ...o, partner: { classId: 'vernichter' } });
    const e = dummy(l, 7, 9);
    l.a.hp = l.pa.hp = 500;
    cast(l, S1, 2.5);
    near(l.a.hp, 575);
    near(l.pa.hp, 575);
    near(lost(e), 90);
    cast(l, S1, 0.5);
    expect(l.w.zones.filter((z) => z.def.id === 'pa_weihe_zone').length).toBe(1);
    const z = l.w.zones[0]!;
    near(z.radius, 4);
    expect(z.dur).toBeCloseTo(8);
  });
  it('Weite Weihe, Sonnenfeuer and Zuflucht change size, damage, blindness and protection', () => {
    const sun = lab({ ...o, talents: { pal_weite_weihe: 3, pal_weihe_sonnenfeuer: 1 } });
    const e = dummy(sun, 7, 9);
    const pack = [e, dummy(sun, 5, 9), dummy(sun, 6, 7.5), dummy(sun, 6, 10.5)];
    sun.a.hp = 500;
    cast(sun, S1, 0.6);
    const z = sun.w.zones[0]!;
    expect([z.def.visual, +z.radius.toFixed(2), z.dur]).toEqual(['circle_holy_fire', 5.2, 11]);
    near(lost(e), 60);
    near(sun.a.hp, 512.5);
    let blinded = false;
    for (let i = 0; i < 60 * 10; i++) {
      stepN(sun.sim, 1);
      blinded ||= pack.some((t) => hasStatus(t, 'blind'));
    }
    expect(blinded).toBe(true);
    const ref = lab({ ...o, talents: { pal_weihe_zuflucht: 1 }, partner: { classId: 'vernichter' } });
    const d = dummy(ref, 7, 9);
    applyStatusId(ref.w, ref.pa, 'weaken', 1, 30, d);
    cast(ref, S1, 0.6);
    expect(ref.w.zones[0]!.def.visual).toBe('circle_holy_sanctuary');
    expect(buff(ref.pa, 'pa_weihe_zuflucht')).toBe(1);
    near(strike(ref, d, ref.pa, 100), 85);
    near(lost(d), 15);
    expect(hasStatus(ref.pa, 'weaken')).toBe(true);
    stepSec(ref.sim, 1.2);
    expect(hasStatus(ref.pa, 'weaken')).toBe(false);
  });
  it('Lichtsegen heals and blesses whoever is hurt more and explodes there', () => {
    const l = lab({ ...o, partner: { classId: 'vernichter' } });
    place(l.sim, 1, 14, 9);
    l.a.hp = 700;
    l.pa.hp = 400;
    const e = dummy(l, 15, 10);
    cast(l, S2, 0.3);
    near(l.pa.hp, 540);
    near(l.a.hp, 700);
    expect(hasStatus(l.pa, 'blessed')).toBe(true);
    near(lost(e), 120);
    l.a.hp = 100;
    cast(l, S2, 0.3);
    near(l.a.hp, 240);
  });
  it('Erlösung heals, cleanses, protects, revives without a token, burns and blinds', () => {
    const l = lab({ ...o, partner: { classId: 'vernichter' } });
    l.w.rules.downed = 'coop';
    l.w.reviveTokens = 1;
    const e = dummy(l, 9, 9);
    strike(l, e, l.pa, 5000);
    expect(l.pa.downed).toBe(true);
    l.a.hp = 300;
    applyStatusId(l.w, l.a, 'weaken', 1, 30, e);
    castRaw(l, Slot.Ultimate);
    expect(l.a.invulnT).toBe(0); // no charge: nothing happens
    cast(l, Slot.Ultimate, 0.1);
    expect(strike(l, e, l.a, 100)).toBe(0); // invulnerable while casting
    stepSec(l.sim, 0.5);
    expect(l.pa.downed).toBe(false);
    expect(l.w.reviveTokens).toBe(1);
    expect(l.pa.hp).toBeGreaterThan(900);
    near(l.a.hp, 800);
    expect(hasStatus(l.a, 'weaken')).toBe(false);
    expect(hasStatus(l.a, 'blessed') && hasStatus(l.pa, 'invulnerable')).toBe(true);
    near(lost(e), 350);
    expect(hasStatus(e, 'blind')).toBe(true);
    expect(l.pl.ultCharge).toBeLessThan(20);
  });
});

describe('Schutz', () => {
  const o = { skills: ['pa_schildwurf', 'pa_lichtwaechter', 'pa_heiliger_schild'] as [string, string, string], ult: 'pa_goettlicher_schutz' };
  it('Schildwurf: one hit plus four bounces between two enemies, weakens, shields per hit, comes home', () => {
    const l = lab(o);
    const a = dummy(l, 9, 9);
    const b = dummy(l, 12, 10);
    cast(l, S1, 3);
    near(lost(a) + lost(b), 5 * 130);
    near(lost(a), 3 * 130);
    expect(l.w.projectiles.length).toBe(0);
    cast(l, S1, 1);
    expect(hasStatus(a, 'weaken')).toBe(true);
    expect(l.a.shield).toBeGreaterThan(60);
  });
  it('Schildwurf on a single enemy rebounds twice (2 bounces each)', () => {
    const l = lab(o);
    const a = dummy(l, 9, 9);
    cast(l, S1, 3);
    near(lost(a), 3 * 130);
    expect(l.w.projectiles.length).toBe(0);
  });
  it('Schild des Richters pierces out and back and stuns the first enemy', () => {
    const l = lab({ ...o, talents: { pas_wurf_richter: 1 } });
    const a = dummy(l, 9, 9);
    const b = dummy(l, 13, 9);
    cast(l, S1, 0.35, [10, 0]);
    expect(hasStatus(a, 'stun')).toBe(true);
    stepSec(l.sim, 2);
    near(lost(a), 2 * 182);
    near(lost(b), 2 * 182);
    expect(hasStatus(b, 'stun')).toBe(false);
  });
  it('Schild des Hüters also shields partner and Lichtwächter; alone the paladin gets it', () => {
    const l = lab({ ...o, talents: { pas_wurf_hueter: 1 }, partner: { classId: 'vernichter' } });
    dummy(l, 9, 9);
    cast(l, S1, 0.4);
    near(l.pa.shield, 60);
    const s = lab({ ...o, talents: { pas_wurf_hueter: 1 } });
    const e = dummy(s, 9, 9);
    cast(s, S1, 0.4);
    expect(lost(e)).toBeGreaterThan(0);
    near(s.a.shield, 80);
  });
  it('Lichtwächter: spawn blast, one at a time, taunts, pulses a shield every 3 s, farewell nova on expiry', () => {
    const l = lab({ ...o, partner: { classId: 'vernichter' } });
    const def = DB.summons.get('summon_lichtwaechter');
    const e = dummy(l, 9, 9);
    cast(l, S2, 0.4, [2.5, 0]);
    expect(lost(e)).toBeGreaterThanOrEqual(100);
    const g = l.w.getAlive(l.st.guardId)!;
    near(g.maxHp, 700);
    expect(g.taunt).toBeGreaterThan(0);
    expect(l.a.shield).toBe(0);
    stepSec(l.sim, 3);
    near(l.a.shield, 50);
    near(l.pa.shield, 50);
    const hit = lost(e);
    stepSec(l.sim, 3);
    expect(lost(e)).toBeGreaterThan(hit + 54); // fights along
    cast(l, S2, 0.4, [2.5, 0]);
    expect(countSummons(l.w, l.a.id, def)).toBe(1);
    stepSec(l.sim, 15);
    expect(countSummons(l.w, l.a.id, def)).toBe(0);
  });
  it('Banner des Lichts: untargetable, protects and heals, never attacks, leaves without a nova', () => {
    const l = lab({ ...o, talents: { pas_waechter_banner: 1 } });
    const e = dummy(l, 9, 9);
    cast(l, S2, 0.4, [2, 0]);
    const g = l.w.getAlive(l.st.guardId)!;
    expect(g.targetable).toBe(false);
    const after = lost(e);
    l.a.hp = 500;
    stepSec(l.sim, 2.05);
    near(l.a.hp, 530);
    near(strike(l, e, l.a, 100), 90);
    stepSec(l.sim, 17);
    expect(lost(e)).toBe(after);
    expect(l.w.getAlive(g.id)).toBeNull();
  });
  it('Racheengel guards the partner: takes 25 % of their damage, stays close, hits harder', () => {
    const l = lab({ ...o, talents: { pas_waechter_racheengel: 1 }, partner: { classId: 'vernichter' } });
    place(l.sim, 1, 14, 9);
    cast(l, S2, 0.4, [2, 0]);
    const g = l.w.getAlive(l.st.guardId)!;
    expect(g.taunt).toBe(0);
    expect(g.dmgCoeffMul).toBeCloseTo(1.4);
    stepSec(l.sim, 2);
    expect(Math.hypot(g.x - l.pa.x, g.y - l.pa.y)).toBeLessThan(2.6);
    const e = dummy(l, 16, 9);
    const hp = g.hp;
    l.pa.hp = 1000;
    l.pa.shield = 0;
    for (const s of l.pa.shields) s.amount = 0;
    near(strike(l, e, l.pa, 100), 75);
    near(hp - g.hp, 25);
    near(strike(l, e, l.a, 100), 100); // not the paladin while the partner stands
  });
  it('Göttlicher Schutz throws enemies out, protects inside and shatters projectiles from outside', () => {
    const l = lab({ ...o, partner: { classId: 'vernichter' } });
    const e = husk(l, 8, 9);
    cast(l, Slot.Ultimate, 1.2);
    expect(lost(e)).toBeGreaterThan(0);
    expect(Math.hypot(e.x - l.a.x, e.y - l.a.y)).toBeGreaterThan(6);
    expect(hasStatus(l.pa, 'invulnerable')).toBe(true);
    stepSec(l.sim, 1);
    near(strike(l, e, l.pa, 100), 40);
    expect(hasStatus(l.pa, 'unstoppable')).toBe(true);
    const shot = (x: number): void => {
      const p = l.w.spawnProjectile();
      p.def = DB.projectiles.get('enemy_bolt');
      p.team = 1;
      p.x = p.sx = x;
      p.y = p.sy = 9;
      p.vx = -11;
      p.speed = 11;
      p.dir = Math.PI;
      p.radius = 0.28;
      p.life = p.maxLife = 3;
      p.amount = 50;
    };
    shot(15);
    drain(l.sim);
    stepSec(l.sim, 0.6);
    expect(l.w.projectiles.length).toBe(0);
    expect(sfxOf(drain(l.sim))).toContain('sfx_divine_protection_block');
    stepSec(l.sim, 5);
    near(strike(l, e, l.pa, 100), 100);
  });
});

describe('Vergeltung', () => {
  const o = { skills: ['pa_hammer_des_zorns', 'pa_aura_der_vergeltung', 'pa_vergeltungsschlag'] as [string, string, string], ult: 'pa_heiliger_sturm' };
  it('Hammer des Zorns: bonus damage and stun in the centre, slow around it, faith per enemy', () => {
    const l = lab(o);
    const mid = dummy(l, 12, 9);
    const rim = dummy(l, 12, 12);
    cast(l, S1, 0, [6, 0]);
    l.pl.resource = 25;
    stepSec(l.sim, 0.7);
    near(l.a.x, 12);
    near(lost(mid), 240 * 1.35);
    near(lost(rim), 240);
    expect(hasStatus(mid, 'stun') && hasStatus(rim, 'slow')).toBe(true);
    expect(hasStatus(rim, 'stun')).toBe(false);
    near(l.pl.resource, 8);
  });
  it('a dash cancels the leap: no landing blow', () => {
    const l = lab(o);
    const mid = dummy(l, 12, 9);
    cast(l, S1, 0.25, [6, 0]);
    castRaw(l, Slot.Dash, 1, [0, -4]);
    expect(lost(mid)).toBe(0);
    expect(l.a.targetable).toBe(true);
  });
  it('Himmelssturz: untargetable in the air, steerable, bigger; targetable again on the ground', () => {
    const l = lab({ ...o, talents: { pav_hammer_himmelssturz: 1 } });
    const e = dummy(l, 12, 9);
    cast(l, S1, 0.3, [6, 0]);
    expect(l.a.targetable).toBe(false);
    setInput(l.sim, 0, 0, 1);
    stepSec(l.sim, 0.7);
    setInput(l.sim, 0);
    expect(l.a.targetable).toBe(true);
    expect(l.a.y).toBeGreaterThan(10.5);
    expect(lost(e)).toBeGreaterThan(300);
  });
  it('Zwillingshammer: two charges, the second leap within 4 s is free, the third is not', () => {
    const l = lab({ ...o, talents: { pav_hammer_zwilling: 1 } });
    expect(l.pl.slots[S1].maxCharges).toBe(2);
    l.pl.resource = 30;
    castRaw(l, S1, 0.8, [3, 0]);
    near(l.pl.resource, 5);
    expect(castRaw(l, S1, 0.8, [-3, 0])).toBe(true);
    near(l.pl.resource, 5);
    l.pl.slots[S1].charges = 2;
    expect(castRaw(l, S1, 0, [3, 0])).toBe(false);
  });
  it('Aura der Vergeltung: less damage, a counter per hit (0.35 s lock), discharge grows with the counters', () => {
    const l = lab(o);
    const e = dummy(l, 7.5, 9);
    const far = dummy(l, 14, 9);
    cast(l, S2, 0.3);
    near(strike(l, far, l.a, 100), 85);
    near(lost(e), 70);
    near(lost(far), 70);
    strike(l, far, l.a, 100);
    near(lost(far), 70); // locked
    stepSec(l.sim, 0.4);
    strike(l, far, l.a, 100);
    near(lost(far), 140);
    stepSec(l.sim, 8);
    near(lost(e), 140 + 150 + 40);
    near(strike(l, far, l.a, 100), 100);
  });
  it('Heiliger Sturm: 16 ticks plus the flash; dash allowed, other slots locked, moves, unstoppable', () => {
    const l = lab(o);
    const e = dummy(l, 7.5, 9);
    cast(l, Slot.Ultimate, 0.3);
    expect(hasStatus(l.a, 'unstoppable')).toBe(true);
    expect(l.sim.hud(0).slots[Slot.Ultimate].active).toBe(true);
    near(strike(l, e, l.a, 100), 70);
    expect(castRaw(l, S2)).toBe(false);
    expect(castRaw(l, Slot.Basic)).toBe(false);
    expect(castRaw(l, Slot.Dash, 0, [0, 2])).toBe(true);
    stepSec(l.sim, 4.2);
    const dash = 50;
    expect(lost(e)).toBeGreaterThanOrEqual(16 * 55 + 300 - 1);
    expect(lost(e)).toBeLessThanOrEqual(16 * 55 + 300 + dash + 1);
    near(strike(l, e, l.a, 100), 100);
    expect(castRaw(l, S3)).toBe(true);
  });
  it('the storm pulls enemies in', () => {
    const l = lab(o);
    const e = husk(l, 9.5, 9);
    cast(l, Slot.Ultimate, 2);
    expect(e.x).toBeLessThan(8);
  });
});
