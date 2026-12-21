/** Every Nekromant ability casts and does what its description says (base versions, no talents). */
import { describe, expect, it } from 'vitest';
import { S } from '../../../../../src/sim/core/stats';
import { HF } from '../../../../../src/sim/combat/flags';
import { dealDamage } from '../../../../../src/sim/combat/damage';
import { curseOn } from '../../../../../src/sim/scripts/nekromant/curses';
import { Btn, Slot, applyStatusId, buff, cast, castRaw, drain, foe, hasStatus, hitsOn, lab, lost, minions, pacify, setInput, statusStacks, stepSec, vfx } from './kit';

/** Hold the basic attack for `n` attacks. */
function swing(l: ReturnType<typeof lab>, seconds: number): void {
  setInput(l.sim, 0, 0, 0, Btn.Attack);
  stepSec(l.sim, seconds);
  setInput(l.sim, 0, 0, 0, 0);
}

describe('Grundangriffe', () => {
  it('Knochensense: two swings, then the Ernteschnitt with a wider arc and Seelenkraft per enemy', () => {
    const l = lab({ weapon: 'knochensense' });
    const front = foe(l, 10, 5);
    const flank = foe(l, 7.9, 7.6); // ~92° off the swing: only inside the 200° arc
    l.pl.resource = 0;
    swing(l, 0.3);
    expect(lost(front)).toBeCloseTo(50, 0);
    expect(lost(flank)).toBe(0);
    const one = l.pl.resource;
    expect(one).toBeGreaterThanOrEqual(3);
    expect(one).toBeLessThan(3.5);
    swing(l, 0.88);
    expect(lost(front)).toBeCloseTo(50 + 50 + 90, 0);
    expect(lost(flank)).toBeCloseTo(90, 0);
    // three swings × 3 + two enemies × 3 (+ regeneration)
    expect(l.pl.resource).toBeGreaterThanOrEqual(15);
    expect(l.pl.resource).toBeLessThan(16.5);
    expect(vfx(drain(l.sim))).toContain('slash_shadow_big');
  });

  it('Seelenstab: homing bolts, every fourth shot is a piercing Seelenlicht that brings Seelenkraft home', () => {
    const l = lab({ weapon: 'seelenstab' });
    const e1 = foe(l, 12, 5);
    const e2 = foe(l, 14, 5);
    l.pl.resource = 0;
    swing(l, 0.78); // three bolts
    stepSec(l.sim, 0.3);
    expect(lost(e1)).toBeCloseTo(108, 0);
    expect(lost(e2)).toBe(0);
    const before = l.pl.resource;
    swing(l, 0.2);
    stepSec(l.sim, 2.2);
    expect(lost(e2)).toBeCloseTo(70, 0); // out and back
    expect(lost(e1)).toBeCloseTo(108 + 70, 0);
    // the hits of the light (out / back) pay like basic hits, the return adds 5 once
    expect(l.pl.resource - before).toBeGreaterThanOrEqual(8);
    expect(l.w.projectiles.length).toBe(0);
  });

  it('Ritualbuch: delayed rune in a small area, curses with 25 %', () => {
    const l = lab({ weapon: 'ritualbuch' });
    const e1 = foe(l, 13, 5);
    const e2 = foe(l, 14, 5.5);
    const far = foe(l, 13, 9);
    swing(l, 0.2);
    expect(lost(e1)).toBe(0);
    stepSec(l.sim, 0.3);
    expect(lost(e1)).toBeCloseTo(52, 0);
    expect(lost(e2)).toBeCloseTo(52, 0);
    let cursed = 0;
    for (let i = 0; i < 60; i++) {
      swing(l, 0.39);
      if (hasStatus(e1, 'curse')) cursed++;
    }
    expect(cursed).toBeGreaterThan(15);
    expect(lost(far)).toBe(0);
    expect(l.pl.resource).toBe(100);
  });
});

describe('Dash und Startfähigkeiten', () => {
  it('Grabeswandel: 6 m, invulnerable, two charges, through enemies', () => {
    const l = lab();
    foe(l, 10, 5);
    castRaw(l, Slot.Dash, 0.05, 1, 0);
    expect(l.a.invulnT).toBeGreaterThan(0);
    stepSec(l.sim, 0.25);
    expect(l.a.x).toBeCloseTo(14, 0);
    expect(l.pl.slots[Slot.Dash].charges).toBe(1);
  });

  it('Skelettbeschwörung: two warriors, each enemy struck once, cap 4 with silent replacement', () => {
    const l = lab();
    const e = foe(l, 12, 5);
    cast(l, Slot.Skill1, 0.25);
    expect(minions(l, 'summon_skelettkrieger')).toHaveLength(2);
    expect(hitsOn(drain(l.sim), e).filter((h) => h.source === l.a.id)).toHaveLength(1);
    expect(lost(e)).toBeCloseTo(60, 0);
    const m = minions(l)[0]!;
    expect(m.maxHp).toBeCloseTo(l.a.maxHp * 0.35, 0);
    expect(m.life).toBeGreaterThan(39);
    for (let i = 0; i < 3; i++) cast(l, Slot.Skill1, 0.6);
    expect(minions(l, 'summon_skelettkrieger')).toHaveLength(4);
    // they fight on their own
    const before = lost(e);
    stepSec(l.sim, 3);
    expect(lost(e)).toBeGreaterThan(before + 4 * 20);
    expect(l.pl.abilityDmg.get('summon_skelettkrieger')).toBeGreaterThan(0);
  });

  it('Seelenraub: soul damage, soul rot, loot arrives with the soul and doubles on a kill', () => {
    const l = lab();
    const e = foe(l, 14, 5);
    l.pl.resource = 0;
    l.a.hp = l.a.maxHp / 2;
    castRaw(l, Slot.Skill2, 0.17);
    expect(lost(e)).toBeCloseTo(150, 0);
    expect(statusStacks(e, 'soulrot')).toBe(1);
    expect(l.pl.resource).toBeLessThan(1);
    stepSec(l.sim, 0.5);
    expect(l.pl.resource).toBeGreaterThanOrEqual(18);
    expect(l.pl.resource).toBeLessThan(19);
    expect(l.a.hp / l.a.maxHp).toBeGreaterThan(0.535);
    // kill: twice the loot + the harvest of the class passive
    stepSec(l.sim, 5);
    const weak = foe(l, 11, 5, 100);
    e.targetable = false;
    l.pl.resource = 0;
    castRaw(l, Slot.Skill2, 0.7);
    expect(weak.alive).toBe(false);
    expect(l.pl.resource).toBeGreaterThanOrEqual(36 + 6);
    expect(l.pl.resource).toBeLessThan(36 + 6 + 1);
  });

  it('Seelenraub without a target is not cast: no cooldown', () => {
    const l = lab();
    castRaw(l, Slot.Skill2, 0.5);
    expect(l.pl.slots[Slot.Skill2].charges).toBe(1);
    expect(l.pl.slots[Slot.Skill2].cd).toBe(0);
    foe(l, 12, 5);
    castRaw(l, Slot.Skill2, 0.5);
    expect(l.pl.slots[Slot.Skill2].cd).toBeGreaterThan(4);
  });

  it('Todesfluch: 8 ticks of 0.24 on everybody in the circle, +12 % from the curse itself', () => {
    const l = lab();
    const e = foe(l, 13, 5);
    const near = foe(l, 14.5, 5);
    const far = foe(l, 13, 11);
    cast(l, Slot.Skill3, 0.25);
    expect([hasStatus(e, 'curse'), hasStatus(near, 'curse'), hasStatus(far, 'curse')]).toEqual([true, true, false]);
    expect(lost(e)).toBe(0);
    stepSec(l.sim, 9.5);
    expect(lost(e)).toBeGreaterThan(8 * 24 * 1.1);
    expect(lost(e)).toBeLessThan(8 * 24 * 1.13);
    expect(l.w.delayed.length).toBe(0);
  });

  it('Todesfluch jumps from a corpse to two enemies within 5 m, at most three generations deep', () => {
    const l = lab();
    const first = foe(l, 13, 5, 20);
    const heirs = [foe(l, 16.5, 5), foe(l, 17, 6), foe(l, 17.8, 4)];
    cast(l, Slot.Skill3, 0.25, 4.5, 0);
    expect(curseOn(l.w, 0, heirs[0]!.id)).toBeNull();
    stepSec(l.sim, 1.2);
    expect(first.alive).toBe(false);
    expect(heirs.filter((h) => curseOn(l.w, 0, h.id) !== null)).toHaveLength(2);
    expect(curseOn(l.w, 0, heirs[0]!.id)!.n2).toBe(1);
    expect(vfx(drain(l.sim))).toContain('chain_shadow');
    curseOn(l.w, 0, heirs[0]!.id)!.n2 = 3;
    const free = heirs.find((h) => !curseOn(l.w, 0, h.id))!;
    dealDamage(l.w, l.a, heirs[0]!, 1e9, 9, HF.NoCrit, null, null);
    stepSec(l.sim, 0.1);
    expect(curseOn(l.w, 0, free.id)).toBeNull();
  });
});

describe('Klassenfähigkeiten', () => {
  const skills: [string, string, string] = ['ne_knochenpanzer', 'ne_opferritual', 'ne_seelenraub'];
  it('Knochenpanzer: 20 % shield; bursts once when broken, once when it expires', () => {
    const l = lab({ skills });
    const e = foe(l, 10, 5);
    cast(l, Slot.Skill1, 0.05);
    expect(l.a.shield).toBeCloseTo(l.a.maxHp * 0.2, 0);
    dealDamage(l.w, null, l.a, l.a.maxHp * 0.6, 0, HF.True, null, null);
    stepSec(l.sim, 0.1);
    expect(lost(e)).toBeCloseTo(140, 0);
    stepSec(l.sim, 7);
    expect(lost(e)).toBeCloseTo(140, 0);
    cast(l, Slot.Skill1, 5.9);
    expect(lost(e)).toBeCloseTo(140, 0);
    stepSec(l.sim, 0.4);
    expect(lost(e)).toBeCloseTo(280, 0);
    // recast while it holds: the old armour bursts, the new one stays
    cast(l, Slot.Skill1, 0.2);
    cast(l, Slot.Skill1, 0.2);
    expect(lost(e)).toBeCloseTo(420, 0);
    expect(l.a.shield).toBeGreaterThan(0);
  });

  it('Opferritual: 12 % of the current hp for 40 Seelenkraft, +20 % damage for the Nekromant and his minions', () => {
    const l = lab({ skills: ['ne_skelettbeschwoerung', 'ne_opferritual', 'ne_seelenraub'] });
    const e = foe(l, 11, 5);
    cast(l, Slot.Skill1, 0.5);
    pacify(l);
    l.pl.resource = 0;
    const hp = l.a.hp;
    castRaw(l, Slot.Skill2, 0.3);
    expect(l.a.hp / hp).toBeGreaterThan(0.875);
    expect(l.a.hp / hp).toBeLessThan(0.89);
    expect(l.pl.resource).toBeGreaterThanOrEqual(40);
    expect(l.a.stats[S.power]).toBeCloseTo(0.2, 5);
    expect(minions(l).every((m) => Math.abs(m.stats[S.power] - 0.2) < 1e-6)).toBe(true);
    const before = lost(e);
    castRaw(l, Slot.Skill3, 0.2);
    expect(lost(e) - before).toBeCloseTo(180, 0);
    stepSec(l.sim, 6);
    expect(l.a.stats[S.power]).toBeCloseTo(0, 5);
    expect(minions(l).every((m) => Math.abs(m.stats[S.power]) < 1e-6)).toBe(true);
  });
});

describe('Skelette', () => {
  const o = { skills: ['ne_skelettbeschwoerung', 'ne_skelettmagier', 'ne_leichenexplosion'] as [string, string, string], ult: 'ne_knochengolem' };
  it('Skelettmagier: one ranged unit, cap 2', () => {
    const l = lab(o);
    const e = foe(l, 16, 5);
    for (let i = 0; i < 3; i++) cast(l, Slot.Skill2, 0.6);
    expect(minions(l, 'summon_skelettmagier')).toHaveLength(2);
    stepSec(l.sim, 4);
    expect(l.pl.abilityDmg.get('summon_skelettmagier')).toBeGreaterThan(90);
    expect(lost(e)).toBeGreaterThan(90);
  });

  it('Leichenexplosion: blows up two skeletons, both hit, both get up again at half hp', () => {
    const l = lab(o);
    const e = foe(l, 12, 5);
    cast(l, Slot.Skill1, 0.6);
    pacify(l);
    const before = lost(e);
    l.pl.resource = 50;
    l.pl.slots[Slot.Skill3].cd = 0;
    castRaw(l, Slot.Skill3, 0.5);
    expect(lost(e) - before).toBeCloseTo(440, 0);
    expect(minions(l)).toHaveLength(0);
    // cost 15, 2 × 4 Seelenkraft for the fallen (class passive)
    expect(l.pl.resource).toBeGreaterThanOrEqual(43);
    expect(l.pl.resource).toBeLessThan(44);
    stepSec(l.sim, 3);
    const back = minions(l, 'summon_skelettkrieger');
    expect(back).toHaveLength(2);
    expect(back[0]!.hp / back[0]!.maxHp).toBeCloseTo(0.5, 1);
    expect(back[0]!.life).toBeGreaterThan(20);
  });

  it('Leichenexplosion without skeletons: a weaker heap of bones', () => {
    const l = lab(o);
    const e = foe(l, 12, 5);
    cast(l, Slot.Skill3, 0.3);
    expect(lost(e)).toBeCloseTo(110, 0);
  });

  it('Knochengolem: slam, stun, one taunting golem; recast lets the old one burst', () => {
    const l = lab(o);
    const e = foe(l, 12, 5);
    cast(l, Slot.Ultimate, 0.45);
    expect(lost(e)).toBeCloseTo(350, 0);
    expect(hasStatus(e, 'stun')).toBe(true);
    const golem = minions(l, 'summon_knochengolem');
    expect(golem).toHaveLength(1);
    expect(golem[0]!.taunt).toBeGreaterThan(0);
    expect(l.pl.ultCharge).toBeLessThan(20);
    stepSec(l.sim, 0.3);
    pacify(l);
    const before = lost(e);
    cast(l, Slot.Ultimate, 0.45);
    expect(minions(l, 'summon_knochengolem')).toHaveLength(1);
    expect(lost(e) - before).toBeGreaterThanOrEqual(500); // slam 350 + death burst 150
    minions(l)[0]!.life = 0.05;
    minions(l)[0]!.atkCd = 1e9;
    const b2 = lost(e);
    stepSec(l.sim, 0.2);
    expect(lost(e) - b2).toBeGreaterThanOrEqual(149); // expiry bursts as well
  });
});

describe('Seelen', () => {
  const o = { skills: ['ne_seelenexplosion', 'ne_seelenschwarm', 'ne_seelenraub'] as [string, string, string], ult: 'ne_geisterarmee' };
  it('Seelenexplosion: detonates after a delay, spends fragments, hits rotting souls harder', () => {
    const l = lab(o);
    const e = foe(l, 13, 5);
    const rot = foe(l, 14, 6);
    cast(l, Slot.Skill1, 0.3);
    expect(lost(e)).toBe(0);
    stepSec(l.sim, 0.4);
    expect(lost(e)).toBeCloseTo(240, 0);
    // three fragments from three deaths
    for (let i = 0; i < 3; i++) {
      const v = foe(l, 9, 6, 1);
      dealDamage(l.w, l.a, v, 10, 0, HF.NoCrit | HF.Proc, null, null);
    }
    stepSec(l.sim, 0.05);
    expect(buff(l.a, 'ne_seelenfragment')).toBe(3);
    applyStatusId(l.w, rot, 'soulrot', 1, 0.8, l.a);
    const [b1, b2] = [lost(e), lost(rot)];
    cast(l, Slot.Skill1, 0.65);
    expect(buff(l.a, 'ne_seelenfragment')).toBe(0);
    expect(lost(e) - b1).toBeCloseTo(100 * (2.4 + 0.9), -1);
    expect(lost(rot) - b2).toBeGreaterThan((lost(e) - b1) * 1.2);
  });

  it('Seelenschwarm: five souls spread over the enemies and leave soul rot', () => {
    const l = lab(o);
    const es = [foe(l, 14, 3), foe(l, 15, 5), foe(l, 14, 7), foe(l, 16, 4), foe(l, 16, 7)];
    cast(l, Slot.Skill2, 1.6);
    const ev = drain(l.sim);
    const direct = es.map((e) => hitsOn(ev, e).filter((h) => !h.dot).length);
    expect(direct.reduce((x, y) => x + y, 0)).toBe(5);
    // a body in the way may catch a soul meant for somebody behind it
    expect(direct.filter((n) => n > 0).length).toBeGreaterThanOrEqual(4);
    expect(es.filter((e) => hasStatus(e, 'soulrot')).length).toBe(direct.filter((n) => n > 0).length);
  });

  it('Geisterarmee: nova, fear, six untouchable spirits for 12 s', () => {
    const l = lab(o);
    const e = foe(l, 11, 5);
    cast(l, Slot.Ultimate, 0.42);
    expect(lost(e)).toBeCloseTo(150, 0);
    expect(hasStatus(e, 'fear')).toBe(true);
    const g = minions(l, 'summon_geist');
    expect(g).toHaveLength(6);
    expect(g.every((m) => !m.targetable && m.flying)).toBe(true);
    stepSec(l.sim, 11);
    expect(l.pl.abilityDmg.get('summon_geist')).toBeGreaterThan(1000);
    stepSec(l.sim, 1.5);
    expect(minions(l)).toHaveLength(0);
    // recast replaces leftovers instead of doubling them
    cast(l, Slot.Ultimate, 0.5);
    cast(l, Slot.Ultimate, 0.9);
    expect(minions(l, 'summon_geist')).toHaveLength(6);
  });
});

describe('Flüche', () => {
  const o = { skills: ['ne_siechtum', 'ne_grabesgriff', 'ne_todesfluch'] as [string, string, string], ult: 'ne_schwarze_ernte' };
  it('Siechtum: ticks as damage over time, slows, stacks soul rot; overlapping fields do not add up', () => {
    const l = lab(o);
    const e = foe(l, 13, 5);
    cast(l, Slot.Skill1, 0.6);
    expect(hasStatus(e, 'slow')).toBe(true);
    expect(statusStacks(e, 'soulrot')).toBe(1);
    drain(l.sim);
    stepSec(l.sim, 2);
    const single = hitsOn(drain(l.sim), e).filter((h) => h.dtype === 'shadow');
    expect(single).toHaveLength(4);
    expect(single.every((h) => h.dot === true && !h.crit)).toBe(true);
    expect(single[0]!.amount).toBeCloseTo(18, 0);
    expect(statusStacks(e, 'soulrot')).toBe(3);
    cast(l, Slot.Skill1, 0.6);
    expect(l.w.zones.length).toBe(2);
    drain(l.sim);
    stepSec(l.sim, 2);
    expect(hitsOn(drain(l.sim), e).filter((h) => h.dtype === 'shadow').length).toBeLessThanOrEqual(5);
  });

  it('Grabesgriff: damage, root and weakness after the telegraph, the hands linger', () => {
    const l = lab(o);
    const e = foe(l, 13, 5);
    cast(l, Slot.Skill2, 0.35);
    expect(lost(e)).toBe(0);
    stepSec(l.sim, 0.35);
    expect(lost(e)).toBeCloseTo(120, 0);
    expect([hasStatus(e, 'root'), hasStatus(e, 'weaken'), hasStatus(e, 'silence')]).toEqual([true, true, false]);
    expect(l.w.zones.some((z) => z.active && z.def.id === 'ne_zone_grabesgriff')).toBe(true);
  });

  it('Schwarze Ernte: more damage per debuff, harvests the remaining DoTs, executes the weak, heals per soul', () => {
    const l = lab(o);
    const clean = foe(l, 11, 3);
    const cursed = foe(l, 11, 5);
    const weak = foe(l, 11, 7, 10000);
    applyStatusId(l.w, cursed, 'weaken', 1, 10, l.a);
    applyStatusId(l.w, cursed, 'slow', 1, 10, l.a);
    weak.hp = 1700; // 17 %, falls below 15 % after the reap
    l.a.hp = l.a.maxHp / 2;
    l.pl.resource = 0;
    l.pl.ultCharge = 100;
    castRaw(l, Slot.Ultimate, 0.2);
    expect(hasStatus(l.a, 'unstoppable')).toBe(true);
    stepSec(l.sim, 0.35);
    expect(lost(clean)).toBeCloseTo(400, 0);
    expect(lost(cursed)).toBeCloseTo(560, 0);
    expect(weak.alive).toBe(false);
    expect(l.pl.resource).toBeGreaterThanOrEqual(10);
    expect(l.a.hp / l.a.maxHp).toBeGreaterThan(0.525);

    // the rest of a fresh Todesfluch (8 ticks) and soul rot is paid out at once, both are gone, the curse stays
    const l2 = lab(o);
    const e = foe(l2, 11, 5, 1000);
    e.maxHp = 1000;
    cast(l2, Slot.Skill3, 0.4);
    applyStatusId(l2.w, e, 'soulrot', 1, 5, l2.a);
    e.hp = e.maxHp = 1e6;
    e.base.add[S.maxHp] = 1e6;
    l2.pl.ultCharge = 100;
    castRaw(l2, Slot.Ultimate, 0.5);
    expect(curseOn(l2.w, 0, e.id)).toBeNull();
    expect([hasStatus(e, 'soulrot'), hasStatus(e, 'curse')]).toEqual([false, true]);
    // 4 × (1 + 2 × 0.2) × 1.12 curse + at least the 8 × 0.24 of the curse
    expect(lost(e)).toBeGreaterThan((560 + 192) * 1.12);
  });

  it('Schwarze Ernte never executes bosses and wardens', () => {
    const l = lab(o);
    const boss = foe(l, 11, 5, 1e5, undefined, 't_ne_boss');
    const warden = foe(l, 11, 8, 1e5, undefined, 't_ne_warden');
    boss.hp = warden.hp = 5000;
    cast(l, Slot.Ultimate, 0.6);
    expect(boss.alive && warden.alive).toBe(true);
  });
});
