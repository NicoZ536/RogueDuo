/** Every AbilityMod flag / parameter variant of the Nekromant trees changes the ability as described. */
import { describe, expect, it } from 'vitest';
import { S } from '../../../../../src/sim/core/stats';
import { HF } from '../../../../../src/sim/combat/flags';
import { dealDamage, killActor } from '../../../../../src/sim/combat/damage';
import { curseOn } from '../../../../../src/sim/scripts/nekromant/curses';
import { Slot, applyStatusId, cast, castRaw, drain, foe, hasStatus, hitsOn, lab, lost, minions, pacify, rebase, statusStacks, stepSec, vfx } from './kit';

const SK = (extra: Record<string, number>): Record<string, number> => ({ nem_sk_verstaerkung: 1, ...extra });

describe('Skelettbeschwörung', () => {
  it('Gehärtetes Gebein: +8 % skeleton damage and +20 % impact per rank, +1 m impact radius at rank 3', () => {
    const l = lab({ talents: { nem_sk_verstaerkung: 3 } });
    const e = foe(l, 12, 5);
    cast(l, Slot.Skill1, 0.25);
    expect(lost(e)).toBeCloseTo(60 * 1.6, 0);
    expect(minions(l)[0]!.summonDef!.damageCoeff).toBeCloseTo(0.2 * 1.24, 4);
    expect(l.pl.build.ability('ne_skelettbeschwoerung')!.params.impactRadius).toBe(3);
  });

  it('Knochenschützen: shoot from 9 m with 30 % less hp', () => {
    const l = lab({ talents: SK({ nem_sk_schuetzen: 1 }) });
    const e = foe(l, 14, 5);
    cast(l, Slot.Skill1, 0.5, -1, 0);
    const m = minions(l)[0]!;
    expect(m.maxHp).toBeCloseTo(l.a.maxHp * 0.35 * 0.7, 0);
    expect(m.extra & 1).toBe(1);
    let arrow = false;
    for (let i = 0; i < 90; i++) {
      stepSec(l.sim, 1 / 60);
      if (l.w.projectiles.some((p) => p.active && p.def.id === 'ne_proj_knochenpfeil')) arrow = true;
    }
    expect(arrow).toBe(true);
    expect(lost(e)).toBeGreaterThan(20);
    expect(minions(l).every((x) => Math.hypot(x.x - e.x, x.y - e.y) > 4)).toBe(true);
  });

  it('Opferbrut: four runners that explode on contact or when their time is over, no undead refunds', () => {
    const l = lab({ talents: SK({ nem_sk_opferbrut: 1 }) });
    expect(l.pl.build.ability('ne_skelettbeschwoerung')!.cost).toBe(20);
    const e = foe(l, 13, 5);
    cast(l, Slot.Skill1, 0.25, 1, 0);
    const r = minions(l, 'summon_knochenlaeufer');
    expect(r).toHaveLength(4);
    expect(r[0]!.life).toBeLessThan(6.1);
    l.pl.resource = 0;
    stepSec(l.sim, 2);
    expect(minions(l)).toHaveLength(0);
    // 1.3 × (1 + 8 % of one rank Gehärtetes Gebein) each
    expect(lost(e)).toBeGreaterThanOrEqual(4 * 140 - 2);
    expect(l.pl.resource).toBeLessThan(2);
    // nobody to run at: they blow up when they expire
    const l2 = lab({ talents: SK({ nem_sk_opferbrut: 1 }) });
    cast(l2, Slot.Skill1, 0.3, 1, 0);
    const bystander = foe(l2, 9, 5.5);
    for (const m of minions(l2)) {
      m.atkCd = 1e9;
      m.life = 0.05;
    }
    const b = lost(bystander);
    stepSec(l2.sim, 0.2);
    expect(lost(bystander) - b).toBeGreaterThan(300);
  });

  it('Seelengebundene: soul damage, spirit tag, 1 Seelenkraft per hit, half the duration', () => {
    const l = lab({ talents: SK({ nem_sk_seelengebunden: 1 }) });
    const e = foe(l, 12, 5);
    cast(l, Slot.Skill1, 0.3);
    const m = minions(l)[0]!;
    expect(m.life).toBeLessThan(20.1);
    expect(m.summonDef!.tags).toEqual(expect.arrayContaining(['undead', 'spirit']));
    l.pl.resource = 0;
    drain(l.sim);
    stepSec(l.sim, 3);
    const hits = hitsOn(drain(l.sim), e).filter((h) => h.source !== l.a.id);
    expect(hits.length).toBeGreaterThanOrEqual(3);
    expect(hits.every((h) => h.dtype === 'soul')).toBe(true);
    expect(l.pl.resource).toBeGreaterThanOrEqual(hits.length);
    expect(l.pl.resource).toBeLessThan(hits.length + 2);
  });

  it('Elitegarde: one Grabwächter per cast, two at most, sweeping blows; archers pierce', () => {
    const base = { nesk_elitegarde: 1 };
    const l = lab({ talents: base });
    const e = foe(l, 12, 5);
    const beside = foe(l, 12.8, 6);
    for (let i = 0; i < 3; i++) cast(l, Slot.Skill1, 0.6);
    const g = minions(l);
    expect(g).toHaveLength(2);
    expect(g[0]!.scale).toBeCloseTo(1.3, 5);
    expect(g[0]!.maxHp).toBeCloseTo(l.a.maxHp * 0.35 * 1.9, 0);
    drain(l.sim);
    stepSec(l.sim, 2);
    const ev = drain(l.sim);
    expect(hitsOn(ev, e).length).toBeGreaterThan(0);
    expect(hitsOn(ev, beside).length).toBeGreaterThan(0);
    expect(hitsOn(ev, e)[0]!.amount).toBeCloseTo(20 * 1.8, 0);
    expect(vfx(ev)).toContain('slash_physical');
    expect(lab({ talents: { ...base, ...SK({ nem_sk_schuetzen: 1 }) } }).pl.build.ability('ne_skelettbeschwoerung')!.flags.has('sk_archers')).toBe(true);
  });

  it('Horde, Grabesruf, Meister der Gebeine, Meister des Grabes and Herr der Legion change count, cap, cost', () => {
    const l = lab({ talents: { nesk_horde: 1, nesk_grabesruf: 2, nesk_meister_der_gebeine: 5, nec_meister_des_grabes: 1, nesk_herr_der_legion: 1 } });
    const ab = l.pl.build.ability('ne_skelettbeschwoerung')!;
    expect([ab.params.count, ab.params.cap, ab.cost, ab.cooldown]).toEqual([4, 7, 19, 4.5]);
    for (let i = 0; i < 3; i++) cast(l, Slot.Skill1, 0.6);
    expect(minions(l, 'summon_skelettkrieger')).toHaveLength(8);
    expect(l.a.shield).toBeGreaterThan(0);
  });

  it('Magierzirkel: +30 % damage, a third mage, cursing skull bolts', () => {
    const l = lab({ talents: { nesk_magierzirkel: 2 }, skills: ['ne_skelettmagier', 'ne_seelenraub', 'ne_todesfluch'] });
    const e = foe(l, 15, 5);
    for (let i = 0; i < 4; i++) cast(l, Slot.Skill1, 0.6);
    expect(minions(l, 'summon_skelettmagier')).toHaveLength(3);
    stepSec(l.sim, 2.5);
    expect(hasStatus(e, 'curse')).toBe(true);
    expect(hitsOn(drain(l.sim), e).some((h) => Math.abs(h.amount - 54.6) < 1 || Math.abs(h.amount - 61.2) < 1)).toBe(true);
  });
});

describe('Seelenraub', () => {
  const T = (extra: Record<string, number>): Record<string, number> => ({ nem_sr_tiefer_zug: 1, ...extra });
  it('Tiefer Zug: damage, Seelenkraft and at rank 3 a shorter cooldown', () => {
    const ab = lab({ talents: { nem_sr_tiefer_zug: 3 } }).pl.build.ability('ne_seelenraub')!;
    expect([ab.params.coeff, ab.params.resourceGain, ab.cooldown].map((v) => Math.round(v * 1000) / 1000)).toEqual([2.175, 24, 4]); // 1.5 × 1.45
  });

  it('Seelenkette: three more victims with 20 % less damage each, every soul pays', () => {
    const l = lab({ talents: T({ nem_sr_seelenkette: 1 }) });
    const es = [foe(l, 12, 5), foe(l, 15, 5), foe(l, 18, 5), foe(l, 21, 5), foe(l, 24, 5)];
    l.pl.resource = 0;
    castRaw(l, Slot.Skill2, 0.18);
    expect(es.map((e) => Math.round(lost(e)))).toEqual([173, 138, 110, 88, 0]);
    expect(vfx(drain(l.sim))).toContain('chain_soul');
    stepSec(l.sim, 1.2);
    expect(l.pl.resource).toBeGreaterThanOrEqual(4 * 12);
    expect(l.pl.resource).toBeLessThan(4 * 12 + 1.5);
  });

  it('Seelenfessel: a 2 s channel with 8 ticks, Seelenkraft per tick, slows, heals at the end', () => {
    const l = lab({ talents: T({ nem_sr_seelenfessel: 1 }) });
    const e = foe(l, 14, 5);
    l.pl.resource = 0;
    l.a.hp = l.a.maxHp / 2;
    castRaw(l, Slot.Skill2, 1);
    expect(hasStatus(e, 'slow')).toBe(true);
    expect(l.pl.cast.state).toBe(2);
    const mid = l.pl.resource;
    expect(mid).toBeGreaterThan(12);
    stepSec(l.sim, 1.6);
    drain(l.sim);
    // 8 ticks × 0.36 × 1.15, 8 × 4 × 20 / 18 Seelenkraft
    expect(l.pl.abilityDmg.get('ne_seelenraub')!).toBeCloseTo(8 * 36 * 1.15, 0);
    expect(l.pl.resource).toBeGreaterThanOrEqual(35.5);
    expect(l.pl.resource).toBeLessThan(37.5);
    expect(l.a.hp / l.a.maxHp).toBeGreaterThan(0.535);
    // a dash ends the channel
    stepSec(l.sim, 5);
    castRaw(l, Slot.Skill2, 0.5);
    castRaw(l, Slot.Dash, 0.3, 0, 3);
    const d = l.pl.abilityDmg.get('ne_seelenraub')!;
    stepSec(l.sim, 1);
    expect(l.pl.abilityDmg.get('ne_seelenraub')).toBe(d);
  });

  it('Lebensraub: shadow damage, heals caster and partner, no Seelenkraft', () => {
    const l = lab({ talents: T({ nem_sr_lebensraub: 1 }), partner: { classId: 'vernichter' } });
    const e = foe(l, 12, 5);
    l.a.hp = l.a.maxHp / 2;
    l.pa!.hp = l.pa!.maxHp / 2;
    l.pl.resource = 0;
    castRaw(l, Slot.Skill2, 0.6);
    expect(hitsOn(drain(l.sim), e)[0]!.dtype).toBe('shadow');
    expect(l.a.hp / l.a.maxHp).toBeGreaterThanOrEqual(0.6);
    expect(l.pa!.hp / l.pa!.maxHp).toBeGreaterThanOrEqual(0.55);
    expect(l.pl.resource).toBeLessThan(1);
  });
});

describe('Todesfluch', () => {
  const T = (extra: Record<string, number>): Record<string, number> => ({ nem_tf_langes_leiden: 1, ...extra });
  it('Langes Leiden and Meister der Flüche: longer, stronger, more jumps', () => {
    const ab = lab({ talents: { nem_tf_langes_leiden: 3, nef_meister_der_flueche: 5 } }).pl.build.ability('ne_todesfluch')!;
    expect([Math.round(ab.params.tickCoeff * 100), ab.params.duration, ab.params.jumps]).toEqual([33, 11, 4]);
  });

  it('Seuchenfluch: poison damage, infects the neighbours for the remaining time, does not jump on death', () => {
    const l = lab({ talents: T({ nem_tf_seuche: 1 }) });
    const e = foe(l, 13, 5);
    const near = foe(l, 15, 5.5);
    cast(l, Slot.Skill3, 0.25, 3, 0); // circle r 3 around x = 11: only e
    expect(curseOn(l.w, 0, near.id)).toBeNull();
    stepSec(l.sim, 2.1);
    expect(hitsOn(drain(l.sim), e).filter((h) => h.dot).every((h) => h.dtype === 'poison')).toBe(true);
    const caught = curseOn(l.w, 0, near.id)!;
    expect(caught).not.toBeNull();
    expect(caught.n1).toBeLessThanOrEqual(7);
    const late = foe(l, 17.5, 9);
    dealDamage(l.w, l.a, near, 1e9, 0, HF.NoCrit, null, null);
    stepSec(l.sim, 0.2);
    expect(curseOn(l.w, 0, late.id)).toBeNull();
    stepSec(l.sim, 12);
    expect(l.w.delayed.length).toBe(0); // the plague burns out
  });

  it('Todesurteil: one target, no DoT, 600 % after 4 s, +50 % on the wounded; moves on when the victim dies', () => {
    const l = lab({ talents: T({ nem_tf_todesurteil: 1 }) });
    const e = foe(l, 13, 5);
    const other = foe(l, 14, 6);
    cast(l, Slot.Skill3, 0.3);
    const marked = [e, other].filter((x) => hasStatus(x, 'mark'));
    expect(marked).toHaveLength(1);
    stepSec(l.sim, 3.6);
    expect(lost(marked[0]!)).toBe(0);
    stepSec(l.sim, 0.5);
    expect(lost(marked[0]!)).toBeGreaterThanOrEqual(600);
    expect(lost(marked[0]!)).toBeLessThan(740);

    const l2 = lab({ talents: T({ nem_tf_todesurteil: 1 }) });
    const victim = foe(l2, 13, 5);
    cast(l2, Slot.Skill3, 1.2);
    const heir = foe(l2, 16, 5);
    heir.hp = heir.maxHp * 0.3;
    const before = heir.hp;
    killActor(l2.w, victim, l2.a);
    stepSec(l2.sim, 0.1);
    expect(hasStatus(heir, 'mark')).toBe(true);
    stepSec(l2.sim, 3.2);
    expect(before - heir.hp).toBeGreaterThanOrEqual(900);
  });

  it('Fluchsiegel: a trap that waits, curses and roots everybody inside; two charges, two sigils', () => {
    const l = lab({ talents: T({ nem_tf_fluchsiegel: 1 }) });
    expect(l.pl.slots[Slot.Skill3].maxCharges).toBe(2);
    cast(l, Slot.Skill3, 1, 5, 0);
    expect(l.w.zones.filter((z) => z.def.id === 'ne_zone_fluchsiegel')).toHaveLength(1);
    const e = foe(l, 13, 5);
    const e2 = foe(l, 14.5, 5);
    stepSec(l.sim, 0.1);
    expect([curseOn(l.w, 0, e.id), curseOn(l.w, 0, e2.id)].every((d) => d !== null)).toBe(true);
    expect(hasStatus(e, 'root')).toBe(true);
    expect(l.w.zones).toHaveLength(0);
    for (const y of [4, 6, 8]) cast(l, Slot.Skill3, 0.5, -4, y - 5);
    expect(l.w.zones.filter((z) => z.active)).toHaveLength(2);
  });
});

describe('übrige Fähigkeiten', () => {
  it('Splitterpanzer: stronger burst and shield, half of it for the minions', () => {
    const l = lab({ talents: { nec_splitterpanzer: 2 }, skills: ['ne_skelettbeschwoerung', 'ne_knochenpanzer', 'ne_seelenraub'] });
    cast(l, Slot.Skill1, 0.5);
    cast(l, Slot.Skill2, 0.05);
    expect(l.a.shield / l.a.maxHp).toBeCloseTo(0.28, 2);
    expect(minions(l)[0]!.shield).toBeCloseTo(l.a.shield / 2, 0);
    expect(l.pl.build.ability('ne_knochenpanzer')!.params.burstCoeff).toBeCloseTo(1.4 * 1.8, 5);
  });

  it('Blutzoll: more Seelenkraft for less blood', () => {
    const ab = lab({ talents: { nec_blutzoll: 2 } }).pl.build.ability('ne_opferritual')!;
    expect([ab.params.resourceGain, Math.round(ab.params.hpCostPct * 100)]).toEqual([60, 8]);
  });

  it('Seelenriss: the dash cuts through the enemies on its path and drinks Seelenkraft', () => {
    const l = lab({ talents: { nec_wandel_seelenriss: 1 } });
    const on = foe(l, 11, 5.2);
    const off = foe(l, 11, 8);
    l.pl.resource = 0;
    castRaw(l, Slot.Dash, 0.3, 1, 0);
    expect(lost(on)).toBeCloseTo(110, 0);
    expect(hitsOn(drain(l.sim), on)[0]!.dtype).toBe('soul');
    expect(lost(off)).toBe(0);
    expect(l.pl.resource).toBeGreaterThanOrEqual(3);
  });

  it('Golemherz: longer, harder slam, and at rank 3 a taunting pulse that hardens the golem', () => {
    const l = lab({ talents: { nesk_golemherz: 3 } });
    const e = foe(l, 12, 5);
    cast(l, Slot.Ultimate, 0.45);
    expect(lost(e)).toBeCloseTo(350 * 2.2, 0);
    const g = minions(l, 'summon_knochengolem')[0]!;
    expect(g.life).toBeGreaterThan(33);
    expect(e.ai!.tauntId).toBe(0);
    stepSec(l.sim, 6.1);
    expect(e.ai!.tauntId).toBe(g.id);
    expect(1 + g.stats[S.damageTaken]).toBeCloseTo(0.7, 5);
  });

  it('Sprengknochen: +1 m, +60 % damage, minions return after 1.5 s', () => {
    const l = lab({ talents: { nesk_sprengknochen: 2 }, skills: ['ne_skelettbeschwoerung', 'ne_leichenexplosion', 'ne_seelenraub'] });
    const ab = l.pl.build.ability('ne_leichenexplosion')!;
    expect([ab.params.radius, Math.round(ab.params.coeff * 100), Math.round(ab.params.fallbackCoeff * 100), ab.params.reviveDelay]).toEqual([4.5, 352, 176, 1.5]);
    foe(l, 12, 5);
    cast(l, Slot.Skill1, 0.6);
    cast(l, Slot.Skill2, 0.5);
    expect(minions(l)).toHaveLength(0);
    stepSec(l.sim, 1.5);
    expect(minions(l)).toHaveLength(2);
  });

  it('Nachbeben / Überfließende Seele: every point beyond the cost adds 1.2 %, the tank is empty afterwards', () => {
    const skills: [string, string, string] = ['ne_seelenexplosion', 'ne_seelenschwarm', 'ne_seelenraub'];
    expect(lab({ talents: { nese_nachbeben: 2 } }).pl.build.ability('ne_seelenexplosion')!.params).toMatchObject({ radius: 5, fragmentCoeff: 0.5 });
    const l = lab({ talents: { nese_ueberfliessende_seele: 1 }, skills });
    const e = foe(l, 13, 5);
    expect(l.a.stats[S.resourceMax]).toBe(150);
    cast(l, Slot.Skill1, 0.25);
    expect(l.pl.resource).toBeLessThan(1);
    stepSec(l.sim, 0.5);
    expect(lost(e)).toBeCloseTo(240 * (1 + 115 * 0.012), -1);
    expect(vfx(drain(l.sim))).toContain('explosion_soul_big');
  });

  it('Überfließende Seele: basic attacks yield nothing any more', () => {
    const l = lab({ talents: { nese_ueberfliessende_seele: 1 }, weapon: 'knochensense' });
    foe(l, 10, 5);
    l.pl.resource = 0;
    for (let i = 0; i < 6; i++) castRaw(l, Slot.Basic, 0.39);
    expect(l.pl.resource).toBeLessThan(2); // regeneration only
  });

  it('Schwarmgeist: two more souls, a second stack of soul rot', () => {
    const l = lab({ talents: { nese_schwarmgeist: 2 }, skills: ['ne_seelenschwarm', 'ne_seelenraub', 'ne_todesfluch'] });
    const e = foe(l, 13, 5);
    cast(l, Slot.Skill1, 0.18);
    expect(l.w.projectiles).toHaveLength(7);
    let stacks = 0;
    for (let i = 0; i < 60 && stacks === 0; i++) {
      stepSec(l.sim, 1 / 60);
      stacks = statusStacks(e, 'soulrot');
    }
    expect(stacks).toBeGreaterThanOrEqual(2);
  });

  it('Heerschar: nine spirits for 15 s that detonate at the end', () => {
    const l = lab({ talents: { nese_heerschar: 3 }, ult: 'ne_geisterarmee' });
    const e = foe(l, 10, 5);
    cast(l, Slot.Ultimate, 0.5);
    const g = minions(l, 'summon_geist');
    expect(g).toHaveLength(9);
    for (const m of g) {
      m.atkCd = 1e9;
      m.x = 10;
      m.y = 6;
      m.life = 0.03;
    }
    const b = lost(e);
    stepSec(l.sim, 0.1);
    expect(lost(e) - b).toBeCloseTo(900, -1);
    expect(vfx(drain(l.sim))).toContain('explosion_soul_small');
  });

  it('Tiefes Siechtum, Würgegriff, Lehre der Ohnmacht, Reiche Ernte', () => {
    const l = lab({ talents: { nef_tiefes_siechtum: 2, nef_wuergegriff: 2, nef_lehre_ohnmacht: 1, nef_reiche_ernte: 3 }, skills: ['ne_siechtum', 'ne_grabesgriff', 'ne_todesfluch'], ult: 'ne_schwarze_ernte' });
    const e = foe(l, 13, 5);
    expect(l.pl.build.ability('ne_siechtum')!.params).toMatchObject({ radius: 5, duration: 11 });
    cast(l, Slot.Skill2, 0.7);
    expect(lost(e)).toBeCloseTo(120 * 1.8, 0);
    expect(hasStatus(e, 'silence')).toBe(true);
    expect(e.st.some((s) => s.active && s.dur > 2.9 && s.dur < 3.1)).toBe(true); // root 2 + 1 s
    const ult = l.pl.build.ability('ne_schwarze_ernte')!.params;
    expect([Math.round(ult.executePct * 100), Math.round(ult.perDebuffPct * 100), ult.harvestResource]).toEqual([21, 29, 20]);
    cast(l, Slot.Skill3, 0.3);
    expect(hasStatus(e, 'slow')).toBe(true); // Lehre der Ohnmacht: curses slow
  });

  it('areaSize, statusDuration and duration stats reach the class scripts', () => {
    const l = lab({ skills: ['ne_siechtum', 'ne_knochenpanzer', 'ne_todesfluch'] });
    rebase(l.a, S.areaSize, 0.5);
    rebase(l.a, S.statusDuration, 0.5);
    const e = foe(l, 13, 5);
    cast(l, Slot.Skill1, 0.3);
    expect(l.w.zones[0]!.radius).toBeCloseTo(6, 5);
    cast(l, Slot.Skill3, 0.35);
    expect(curseOn(l.w, 0, e.id)!.n1).toBeGreaterThan(10.9);
    expect(applyStatusId(l.w, e, 'weaken', 1, 2, l.a)).toBe(true);
    pacify(l);
  });
});
