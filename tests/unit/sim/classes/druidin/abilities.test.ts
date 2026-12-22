/** Every ability of the Druidin casts and does what docs/classes/druidin.md § 5.1 says. */
import { describe, expect, it } from 'vitest';
import { hasStatus, statusStacks } from '../../../../../src/sim/combat/status';
import { S } from '../../../../../src/sim/core/stats';
import { Btn, DB, Slot, bag, buff, cast, drain, foe, healsOn, hitsBy, hitsOn, lab, lost, minions, rebase, setInput, stepN, stepSec, vfx, zones } from './kit';

const NATUR: [string, string, string] = ['dr_wurzelgefaengnis', 'dr_sturmboee', 'dr_dornenwuchs'];
const BESTIEN: [string, string, string] = ['dr_bestienruf', 'dr_naturgeist', 'dr_jagdbefehl'];
const HEILUNG: [string, string, string] = ['dr_lebensbluete', 'dr_rindenhaut', 'dr_heilkreis'];

describe('basic attacks and dash', () => {
  it('Samenschuss: seed hits for 0.63 and mends the weakest ally', () => {
    const l = lab({ partner: { classId: 'vernichter' } });
    const e = bag(l, 14, 5);
    l.pa!.hp = l.pa!.maxHp * 0.5;
    const before = l.pa!.hp;
    setInput(l.sim, 0, 0, 0, Btn.Attack);
    stepN(l.sim, 12);
    setInput(l.sim, 0);
    stepSec(l.sim, 0.6);
    const ev = drain(l.sim);
    expect(hitsOn(ev, e)[0]!.amount).toBeCloseTo(63, 0);
    expect(hitsOn(ev, e)[0]!.dtype).toBe('nature');
    expect(l.pa!.hp).toBeCloseTo(before + 6 * hitsOn(ev, e).length, 0);
  });

  it('Mondsichel: two cuts in front, the third reaps half a circle and bleeds', () => {
    const l = lab({ weapon: 'sichel' });
    const front = bag(l, 9.8, 5);
    const side = bag(l, 8.5, 7.3); // ~80° off: only the 180° finisher reaches it
    setInput(l.sim, 0, 0, 0, Btn.Attack, 1, 0);
    stepN(l.sim, 26);
    expect([Math.round(lost(front)), lost(side), hasStatus(front, 'bleed')]).toEqual([76, 0, false]);
    stepN(l.sim, 16);
    setInput(l.sim, 0);
    const ev = drain(l.sim);
    expect(hitsOn(ev, front).map((h) => Math.round(h.amount))).toEqual([38, 38, 75]);
    expect(hitsOn(ev, side).map((h) => Math.round(h.amount))).toEqual([75]);
    expect([statusStacks(front, 'bleed'), statusStacks(side, 'bleed')]).toEqual([1, 1]);
    expect(vfx(ev)).toContain('slash_nature_big');
  });

  it('Dornensalve: three piercing thorns, some poison', () => {
    const l = lab({ weapon: 'dornenzepter' });
    const e = bag(l, 10, 5);
    const behind = bag(l, 12, 5);
    setInput(l.sim, 0, 0, 0, Btn.Attack);
    stepSec(l.sim, 5);
    const ev = drain(l.sim);
    expect(hitsOn(ev, e)[0]!.amount).toBeCloseTo(30, 0);
    expect(hitsOn(ev, behind).length).toBeGreaterThan(5);
    expect(hasStatus(e, 'poison')).toBe(true);
  });

  it('Blätterwirbel: 5.5 m, invulnerable, two charges, no trail without a talent', () => {
    const l = lab();
    cast(l, Slot.Dash, 0.05, 1, 0);
    expect(l.a.invulnT).toBeGreaterThan(0);
    stepSec(l.sim, 0.4);
    expect(l.a.x).toBeCloseTo(13.5, 0);
    expect(l.pl.slots[Slot.Dash].charges).toBe(1);
    expect(l.w.zones.length).toBe(0);
  });
});

describe('starter skills', () => {
  it('Heilkreis: pulses 0.2 × AD + 1.2 % on allies inside; a second circle replaces the first', () => {
    const l = lab({ partner: { classId: 'vernichter' } });
    const pa = l.pa!;
    pa.hp = 10;
    cast(l, Slot.Skill1, 1);
    const heals = healsOn(drain(l.sim), pa);
    expect(heals[0]!).toBeCloseTo(20 + pa.maxHp * 0.012, 0);
    pa.hp = 10;
    stepSec(l.sim, 5);
    expect(healsOn(drain(l.sim), pa).length).toBeGreaterThanOrEqual(4);
    expect(zones(l, 'dr_heilkreis_zone')[0]!.tags).toContain('heal_circle');
    cast(l, Slot.Skill1, 0.5);
    expect(zones(l, 'dr_heilkreis_zone').length).toBe(1);
  });

  it('Dornenwuchs: eruption after a short delay, then a slowing field whose ticks count as hits', () => {
    const l = lab();
    const e = bag(l, 14, 5);
    cast(l, Slot.Skill2, 0.3);
    expect(lost(e)).toBe(0); // telegraphed
    stepSec(l.sim, 0.2);
    const ev = drain(l.sim);
    expect(hitsOn(ev, e)[0]!.amount).toBeCloseTo(110, 0);
    stepSec(l.sim, 1.6);
    const ticks = hitsOn(drain(l.sim), e);
    expect(ticks.length).toBeGreaterThanOrEqual(3);
    expect(ticks[0]!.amount).toBeCloseTo(14, 0);
    expect(hasStatus(e, 'slow')).toBe(true);
    expect(buff(l.a, 'dr_lebenstau')).toBeGreaterThanOrEqual(2);
    expect(zones(l, 'dr_dornenfeld')[0]!.tags).toContain('thorns');
  });

  it('Bestienruf: a wolf leaps at the next enemy; two wolves at most', () => {
    const l = lab();
    const e = bag(l, 13, 5);
    cast(l, Slot.Skill3, 0.7);
    const wolf = minions(l, 'summon_wolf')[0]!;
    const hits = hitsBy(drain(l.sim), wolf);
    expect(hits[0]!.amount).toBeCloseTo(90, 0);
    expect(hasStatus(e, 'bleed')).toBe(true);
    stepSec(l.sim, 5);
    const bites = hitsBy(drain(l.sim), wolf);
    expect(bites.length).toBeGreaterThanOrEqual(4);
    expect(bites[0]!.amount).toBeCloseTo(46, 0);
    cast(l, Slot.Skill3, 0.5);
    cast(l, Slot.Skill3, 0.5);
    expect(minions(l, 'summon_wolf').length).toBe(2);
    expect(wolf.alive).toBe(false); // the oldest one left
  });

  it('companions return to the druid, keep up with her and vanish after their time', () => {
    const l = lab();
    cast(l, Slot.Skill3, 0.6);
    const wolf = minions(l)[0]!;
    l.a.x = 24;
    l.a.y = 12;
    stepSec(l.sim, 3);
    expect(Math.hypot(wolf.x - l.a.x, wolf.y - l.a.y)).toBeLessThan(4);
    stepSec(l.sim, 27.5);
    expect(minions(l).length).toBe(0);
  });
});

describe('dr_natur', () => {
  it('Wurzelgefängnis: roots, crushes when the root ends, crushes at once if it cannot root', () => {
    const l = lab({ skills: NATUR });
    const e = foe(l, 14, 5);
    cast(l, Slot.Skill1, 0.6);
    expect(hitsOn(drain(l.sim), e).map((h) => Math.round(h.amount))).toEqual([80]);
    expect(hasStatus(e, 'root')).toBe(true);
    stepSec(l.sim, 2.7);
    expect(hasStatus(e, 'root')).toBe(false);
    expect(hitsOn(drain(l.sim), e).map((h) => Math.round(h.amount))).toEqual([90]);
    // inside the immunity window (2 s after the root)
    cast(l, Slot.Skill1, 0.6);
    expect(hitsOn(drain(l.sim), e).map((h) => Math.round(h.amount))).toEqual([80, 90]);
  });

  it('Sturmböe: cone, knockback, slowing wind zone that hastens allies', () => {
    const l = lab({ skills: NATUR });
    const e = foe(l, 11, 5);
    const back = foe(l, 5, 5);
    cast(l, Slot.Skill2, 0.7, 5, 0);
    expect(hitsOn(drain(l.sim), e)[0]!.amount).toBeCloseTo(90, 0);
    expect(e.x).toBeGreaterThan(11.4);
    expect(lost(back)).toBe(0);
    const z = zones(l, 'dr_sturmboee_zone')[0]!;
    expect(z.x).toBeCloseTo(12, 0);
    expect(z.tags).toContain('wind');
    l.a.x = z.x;
    stepSec(l.sim, 1.2);
    expect([hasStatus(l.a, 'haste'), hasStatus(e, 'slow')]).toEqual([true, true]);
  });

  it('Zorn des Waldes: unstoppable, roots everyone, spears break out for its duration', () => {
    const l = lab();
    const e = bag(l, 13, 5);
    const f = foe(l, 6, 9);
    cast(l, Slot.Ultimate, 0.2);
    expect(hasStatus(l.a, 'unstoppable')).toBe(true);
    stepSec(l.sim, 0.35);
    const ev = drain(l.sim);
    expect(hitsOn(ev, e)[0]!.amount).toBeCloseTo(220, 0);
    expect(hasStatus(f, 'root')).toBe(true);
    stepSec(l.sim, 5);
    const spears = hitsOn(drain(l.sim), e);
    expect(spears.length).toBeGreaterThanOrEqual(5);
    expect(spears[0]!.amount).toBeCloseTo(60, 0);
    expect(hasStatus(l.a, 'fortify')).toBe(true);
    stepSec(l.sim, 7);
    expect(l.w.zones.length).toBe(0);
  });
});

describe('dr_bestien', () => {
  it('Naturgeist: shoots enemies and heals the weaker player without firing onHeal', () => {
    const l = lab({ skills: BESTIEN, partner: { classId: 'vernichter' } });
    const e = bag(l, 13, 5);
    l.pa!.hp = l.pa!.maxHp * 0.4;
    const hp = l.pa!.hp;
    cast(l, Slot.Skill2, 5);
    const ghost = minions(l, 'summon_naturgeist')[0]!;
    const ev = drain(l.sim);
    expect(hitsBy(ev, ghost).length).toBeGreaterThanOrEqual(2);
    expect(hitsOn(ev, e)[0]!.amount).toBeCloseTo(25, 0);
    expect(l.pa!.hp).toBeCloseTo(hp + 35, 0);
    expect(buff(l.a, 'dr_dornensaft')).toBe(0);
    // it bids farewell with a heal for both
    const before = l.pa!.hp;
    ghost.life = 0.01;
    stepN(l.sim, 2);
    expect(l.pa!.hp).toBeCloseTo(before + l.pa!.maxHp * 0.05, 0);
  });

  it('Jagdbefehl: bite and mark; all beasts leap, frenzy and stay on the target', () => {
    const l = lab({ skills: BESTIEN });
    cast(l, Slot.Skill1, 0.6);
    cast(l, Slot.Skill1, 0.6);
    const near = bag(l, 9.5, 8);
    const prey = bag(l, 15, 5);
    stepSec(l.sim, 0.5);
    drain(l.sim);
    cast(l, Slot.Skill3, 0.7, 7, 0);
    // manual aim: the bite takes the enemy in that direction
    const ev = drain(l.sim);
    const marked = hasStatus(prey, 'mark') ? prey : near;
    expect(hitsBy(ev, l.a)[0]!.amount).toBeCloseTo(140 * 1.08, 0);
    const wolves = minions(l, 'summon_wolf');
    expect(wolves.every((x) => buff(x, 'dr_raserei') === 1 && x.atkTargetId === marked.id)).toBe(true);
    expect(hitsOn(ev, marked).filter((h) => Math.abs(h.amount - 80 * 1.08) < 1).length).toBe(2);
    stepSec(l.sim, 3);
    expect(wolves.every((x) => x.atkTargetId === marked.id)).toBe(true);
  });

  it('Wilde Jagd: howl fears, five extra beasts beyond the caps, everybody empowered, gone afterwards', () => {
    const l = lab({ skills: BESTIEN, ult: 'dr_wilde_jagd' });
    cast(l, Slot.Skill1, 0.6);
    cast(l, Slot.Skill1, 0.6);
    const e = foe(l, 12, 5);
    cast(l, Slot.Ultimate, 0.5);
    expect(hasStatus(e, 'fear')).toBe(true);
    expect([minions(l, 'summon_wolf').length, minions(l, 'summon_baer').length, minions(l, 'summon_rabe').length]).toEqual([4, 1, 2]);
    expect(minions(l).every((m) => hasStatus(m, 'might') && hasStatus(m, 'haste'))).toBe(true);
    // a new call replaces ability wolves only, never hunt units
    cast(l, Slot.Skill1, 0.6);
    expect(minions(l, 'summon_wolf').length).toBe(4);
    stepSec(l.sim, 14);
    expect([minions(l, 'summon_wolf').length, minions(l, 'summon_baer').length, minions(l, 'summon_rabe').length]).toEqual([2, 0, 0]);
  });
});

describe('dr_heilung', () => {
  it('Lebensblüte: heals over time, blooms at the end, blooms early in danger', () => {
    const l = lab({ skills: HEILUNG, partner: { classId: 'vernichter' } });
    const pa = l.pa!;
    pa.hp = pa.maxHp * 0.5;
    cast(l, Slot.Skill1, 5.9);
    const hot = healsOn(drain(l.sim), pa);
    expect(hot.length).toBeGreaterThanOrEqual(5);
    expect(hot[0]!).toBeCloseTo(12, 0);
    stepSec(l.sim, 0.8);
    expect(healsOn(drain(l.sim), pa).some((h) => Math.abs(h - 90) < 1)).toBe(true);
    expect(l.w.zones.length).toBe(0);
    cast(l, Slot.Skill1, 1);
    drain(l.sim);
    pa.hp = pa.maxHp * 0.2;
    stepSec(l.sim, 0.3);
    expect(healsOn(drain(l.sim), pa).some((h) => Math.abs(h - 90) < 1)).toBe(true);
    // recast on the same bearer replaces the blossom
    pa.hp = pa.maxHp * 0.6;
    cast(l, Slot.Skill1, 0.4);
    cast(l, Slot.Skill1, 0.4);
    expect(zones(l, 'dr_lebensbluete_zone').length).toBe(1);
  });

  it('Rindenhaut: shield for the partner, half for the druid, thorns only while it holds', () => {
    const l = lab({ skills: HEILUNG, partner: { classId: 'vernichter' } });
    const pa = l.pa!;
    cast(l, Slot.Skill2, 0.3);
    expect(pa.shield).toBeCloseTo(100 + pa.maxHp * 0.1, 0);
    expect(l.a.shield).toBeCloseTo((100 + l.a.maxHp * 0.1) / 2, 0);
    expect(pa.stats[S.thorns] * pa.stats[S.weaponDamage]).toBeCloseTo(25, 0);
    pa.shield = 0;
    for (const s of pa.shields) s.amount = 0;
    stepSec(l.sim, 0.2);
    expect(buff(pa, 'dr_rindenhaut')).toBe(0);
    expect(buff(l.a, 'dr_rindenhaut')).toBe(1);
    stepSec(l.sim, 6);
    expect([l.a.shield, buff(l.a, 'dr_rindenhaut')]).toEqual([0, 0]);
  });

  it('Segen des Weltenbaums: burst, cleanse, healing shade, faster revives', () => {
    const l = lab({ skills: HEILUNG, ult: 'dr_weltenbaum', partner: { classId: 'vernichter' } });
    const pa = l.pa!;
    pa.hp = pa.maxHp * 0.2;
    foe(l, 20, 5);
    cast(l, Slot.Ultimate, 0.42);
    expect(pa.hp / pa.maxHp).toBeCloseTo(0.5, 1);
    stepSec(l.sim, 3);
    expect(pa.hp / pa.maxHp).toBeGreaterThan(0.6);
    expect(hasStatus(pa, 'fortify')).toBe(true);
    expect(l.a.stats[S.reviveSpeed]).toBeCloseTo(1, 2);
    stepSec(l.sim, 7);
    expect(l.a.stats[S.reviveSpeed]).toBe(0);
  });
});

describe('common rules', () => {
  it('every ability of the class has a registered script and casts without a target', () => {
    const skills = DB.abilities.all().filter((x) => x.owner === 'druidin' && x.slot === 'skill').map((x) => x.id);
    const ults = DB.abilities.all().filter((x) => x.owner === 'druidin' && x.slot === 'ultimate').map((x) => x.id);
    for (let i = 0; i < skills.length; i += 3) {
      const l = lab({ skills: [skills[i]!, skills[i + 1] ?? skills[0]!, skills[i + 2] ?? skills[1]!], ult: ults[(i / 3) % 3]! });
      expect(l.pl.build.warnings).toEqual([]);
      for (const slot of [Slot.Skill1, Slot.Skill2, Slot.Skill3, Slot.Ultimate]) {
        cast(l, slot, 1);
        expect(l.pl.slots[slot].cd > 0 || slot === Slot.Ultimate, `${slot}`).toBe(true);
      }
    }
  });

  it('feel: basics answer within 0.2 s, recover at most 1.2 × windup, moving stays possible', () => {
    for (const ab of DB.abilities.all().filter((x) => x.owner === 'druidin')) {
      if (ab.slot === 'basic') {
        expect(ab.windup, ab.id).toBeLessThanOrEqual(ab.weapon === 'sichel' ? 0.14 : 0.2);
        expect(ab.recover, ab.id).toBeLessThanOrEqual(ab.windup * 1.2 + 1e-9);
        expect(ab.moveFactor, ab.id).toBeGreaterThanOrEqual(0.6);
      } else if (ab.slot === 'skill') expect(ab.windup, ab.id).toBeLessThanOrEqual(0.25);
    }
  });

  it('a slot of the pack never outlives its owner leaving the game', () => {
    const l = lab({ partner: { classId: 'vernichter' } });
    cast(l, Slot.Skill3, 0.5);
    rebase(l.a, S.maxHp, 100);
    l.sim.setPlayer(0, null);
    stepN(l.sim, 2);
    expect(minions(l).length).toBe(0);
  });
});
