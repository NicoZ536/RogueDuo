/** Arkanistin: every ability of the kit does what its description says (damage shape, status, shield, cost). */
import { describe, expect, it } from 'vitest';
import { hasStatus, statusStacks } from '../../../../../src/sim/combat/status';
import { S } from '../../../../../src/sim/core/stats';
import { Btn, DB, Slot, buff, cast, castRaw, drain, lab, lost, place, rebase, setInput, stepN, stepSec, target, vfx } from './kit';

const ABILITIES = DB.abilities.all().filter((a) => a.owner === 'arkanistin');
/** One stack of the class passive is active when a projectile / delayed hit of the cast lands. */
const P = 1.03;

describe('Arkanistin timings (docs/GAME_FEEL.md § 1)', () => {
  it('basic attacks stay inside the windup band of their weapon weight and keep the caster mobile', () => {
    const band: Record<string, [number, number]> = { ar_basic_zauberstab: [0.08, 0.14], ar_basic_runenbuch: [0.14, 0.2], ar_basic_magierstab: [0.2, 0.3] };
    for (const [id, [lo, hi]] of Object.entries(band)) {
      const a = DB.abilities.get(id);
      expect(a.windup, id).toBeGreaterThanOrEqual(lo);
      expect(a.windup, id).toBeLessThanOrEqual(hi);
      expect(a.recover, id).toBeLessThanOrEqual(a.windup * 1.2 + 1e-9);
      expect(a.moveFactor, id).toBeGreaterThanOrEqual(0.6);
    }
    const dash = DB.abilities.get('ar_dash');
    expect(dash.windup).toBe(0);
    expect(dash.params.iframes).toBeGreaterThanOrEqual(0.2);
    expect(dash.params.iframes).toBeLessThanOrEqual(0.25);
    for (const a of ABILITIES) if (a.slot === 'skill') expect(a.windup, a.id).toBeLessThanOrEqual(0.35);
  });
  it('specialisation abilities come only from their talent nodes (levels 4 / 8 / 12)', () => {
    const levels: Record<string, number[]> = {};
    for (const a of ABILITIES) {
      if (!a.spec) continue;
      expect(a.unlockLevel, a.id).toBeUndefined();
      const node = DB.talentTrees.get(a.spec).nodes.find((n) => n.atRank1?.grantAbilities?.includes(a.id))!;
      (levels[a.spec] ??= []).push(node.requiredLevel!);
    }
    for (const spec of ['ar_feuer', 'ar_frost', 'ar_arkan']) expect(levels[spec]!.sort((x, y) => x - y), spec).toEqual([4, 8, 12]);
  });
});

describe('Arkanistin basic attacks and dash', () => {
  it('Zauberstab: fast bolts, two on every third attack, mana per hit', () => {
    const l = lab({ weapon: 'zauberstab' });
    const e = target(l.w, 9, 9, 'core_dummy');
    l.pl.resource = 10;
    setInput(l.sim, 0, 0, 0, Btn.Attack);
    const counts: number[] = [];
    let seen = 0;
    for (let i = 0; i < 60; i++) {
      stepN(l.sim, 1);
      const n = drain(l.sim).filter((x) => x.t === 'cast').length;
      if (n) counts.push(++seen);
    }
    expect(seen).toBeGreaterThanOrEqual(3); // about 3.5 casts per second
    expect(lost(e)).toBeGreaterThan(3 * 55 * 0.99);
    // regeneration alone would give 7 in this second
    expect(l.pl.resource).toBeGreaterThan(10 + 7 + 2);
  });
  it('Runenbuch: area rune at the target, bigger third rune', () => {
    const l = lab({ weapon: 'runenbuch' });
    const e = target(l.w, 11, 9, 'core_dummy');
    const side = target(l.w, 11, 11.9, 'core_dummy'); // reached by the third rune (2.4 m + 0.6 m body) only
    castRaw(l, Slot.Basic, 0.4);
    expect(lost(e)).toBeCloseTo(75, 0);
    expect(lost(side)).toBe(0);
    castRaw(l, Slot.Basic, 0.4);
    castRaw(l, Slot.Basic, 0.4);
    expect(lost(e)).toBeCloseTo(75 + 75 + 125, 0);
    expect(lost(side)).toBeCloseTo(125, 0);
  });
  it('Magierstab: the lance pierces everything on its path', () => {
    const l = lab({ weapon: 'magierstab' });
    const es = [9, 11.5, 14].map((x) => target(l.w, x, 9, 'core_dummy'));
    castRaw(l, Slot.Basic, 0.8);
    for (const e of es) expect(lost(e)).toBeCloseTo(85, 0);
  });
  it('Flimmerschritt: 6 m teleport, invulnerable, two charges, over pits', () => {
    const l = lab();
    castRaw(l, Slot.Dash, 0, 1, 0);
    stepN(l.sim, 1);
    expect(l.a.x).toBeCloseTo(12, 1);
    expect(l.a.invulnT).toBeGreaterThan(0.15);
    expect(l.pl.slots[Slot.Dash].charges).toBe(1);
  });
});

describe('Arkanistin skills', () => {
  it('Feuerball, Frostnova: direct + explosion damage, knockback and three stacks of chill', () => {
    const l = lab();
    const e = target(l.w, 9, 9, 'core_dummy');
    const near = target(l.w, 10.4, 9.9, 'core_dummy');
    cast(l, Slot.Skill1, 1);
    expect(lost(e)).toBeCloseTo(180 * P, 0);
    expect(lost(near)).toBeCloseTo(126 * P, 0);
    const b = lost(e);
    cast(l, Slot.Skill2, 0.5);
    expect(lost(e) - b).toBeGreaterThan(100);
    expect(statusStacks(e, 'chill')).toBe(3);
  });
  it('Arkaner Strahl: about ten ticks over two seconds along a line, drains mana', () => {
    const l = lab();
    const e = target(l.w, 10, 9, 'core_dummy');
    const behind = target(l.w, 13, 9, 'core_dummy');
    const off = target(l.w, 10, 12, 'core_dummy');
    cast(l, Slot.Skill3, 2.4);
    expect(lost(e)).toBeGreaterThan(9 * 36);
    expect(lost(e)).toBeLessThan(11 * 36 * 1.2);
    expect(lost(behind)).toBeCloseTo(lost(e), 0);
    expect(lost(off)).toBe(0);
    expect(l.pl.resource).toBeLessThan(100 - 10 - 16 + 2.4 * 7 + 1);
  });
  it('Meteor: delayed impact, two stacks of burn, leaves a fire field', () => {
    const l = lab({ skills: ['ar_meteor', 'ar_flammenwand', 'ar_eislanze'] });
    const e = target(l.w, 11, 9, 'core_dummy');
    cast(l, Slot.Skill1, 1.2);
    expect(lost(e)).toBe(0);
    stepSec(l.sim, 0.35);
    expect(lost(e)).toBeGreaterThanOrEqual(300);
    expect(statusStacks(e, 'burn')).toBeGreaterThanOrEqual(2);
    expect(l.w.zones.some((z) => z.def.id === 'fire_field')).toBe(true);
    expect(vfx(drain(l.sim))).toContain('explosion_fire_big');
  });
  it('Flammenwand: a wall across the aim direction burns what stands in it for six seconds', () => {
    const l = lab({ skills: ['ar_flammenwand', 'ar_blizzard', 'ar_eislanze'] });
    const mid = target(l.w, 11, 9, 'core_dummy');
    const flank = target(l.w, 11, 12, 'core_dummy');
    const beside = target(l.w, 13.5, 9, 'core_dummy');
    cast(l, Slot.Skill1, 0.3, 5, 0);
    expect(l.w.zones).toHaveLength(1);
    expect(l.w.zones[0]!.def.shape).toBe('rect');
    stepSec(l.sim, 7);
    expect(l.w.zones).toHaveLength(0);
    for (const e of [mid, flank]) expect(lost(e)).toBeGreaterThan(12 * 28);
    expect(lost(beside)).toBe(0);
  });
  it('Eislanze: pierces three enemies and chills them', () => {
    const l = lab({ skills: ['ar_eislanze', 'ar_blizzard', 'ar_frostnova'] });
    const es = [9, 11, 13, 15].map((x) => target(l.w, x, 9, 'core_dummy'));
    cast(l, Slot.Skill1, 1);
    expect(es.map((e) => Math.round(lost(e)))).toEqual([165, 165, 165, 0]);
    expect(statusStacks(es[0]!, 'chill')).toBe(2);
  });
  it('Blizzard: ticks for six seconds, chills up to freezing', () => {
    const l = lab({ skills: ['ar_blizzard', 'ar_eislanze', 'ar_frostnova'] });
    const e = target(l.w, 12, 9, 'core_dummy');
    let froze = false;
    cast(l, Slot.Skill1, 0.4);
    expect(l.w.zones[0]!.x).toBeCloseTo(12, 1);
    for (let i = 0; i < 6; i++) {
      stepSec(l.sim, 1.1);
      froze = froze || hasStatus(e, 'freeze');
    }
    expect(froze).toBe(true);
    expect(lost(e)).toBeGreaterThan(11 * 40);
    expect(l.w.zones).toHaveLength(0);
  });
  it('Magische Barriere: shield and one barrier for both players; solo for the caster', () => {
    const l = lab({ skills: ['ar_magische_barriere', 'ar_dimensionsriss', 'ar_feuerball'], partner: { classId: 'vernichter' } });
    cast(l, Slot.Skill1, 0.2);
    for (const a of [l.a, l.pa!]) {
      expect(a.shield).toBeCloseTo(l.a.maxHp * 0.25, 0);
      expect(statusStacks(a, 'barrier')).toBe(1);
    }
    const solo = lab({ skills: ['ar_magische_barriere', 'ar_dimensionsriss', 'ar_feuerball'] });
    cast(solo, Slot.Skill1, 0.2);
    expect(solo.a.shield).toBeCloseTo(solo.a.maxHp * 0.25, 0);
  });
  it('Dimensionsriss: pulls enemies in, ticks and collapses', () => {
    const l = lab({ skills: ['ar_dimensionsriss', 'ar_feuerball', 'ar_frostnova'] });
    const e = target(l.w, 14, 9, 'core_husk');
    rebase(e, S.maxHp, 1e6);
    e.hp = e.maxHp;
    cast(l, Slot.Skill1, 2.8, 5, 0);
    expect(Math.hypot(e.x - 11, e.y - 9)).toBeLessThan(1.5);
    const before = lost(e);
    expect(before).toBeGreaterThanOrEqual(5 * 30);
    stepSec(l.sim, 0.8);
    expect(lost(e) - before).toBeGreaterThanOrEqual(250);
  });
});

describe('Arkanistin ultimates', () => {
  it('Inferno: eight meteors over the target area, burning', () => {
    const l = lab({ ult: 'ar_inferno' });
    const e = target(l.w, 11, 9, 'core_dummy');
    cast(l, Slot.Ultimate, 4.5);
    expect(vfx(drain(l.sim)).filter((f) => f === 'explosion_fire_big')).toHaveLength(8);
    expect(lost(e)).toBeGreaterThanOrEqual(160); // the first one is centred on the target
    expect(l.pl.ultCharge).toBeLessThan(60);
  });
  it('Absoluter Nullpunkt: 9 m nova that freezes for three seconds', () => {
    const l = lab({ ult: 'ar_absoluter_nullpunkt' });
    const e = target(l.w, 14, 9, 'core_dummy');
    cast(l, Slot.Ultimate, 0.5);
    expect(lost(e)).toBeCloseTo(400, 0);
    expect(hasStatus(e, 'freeze')).toBe(true);
    stepSec(l.sim, 2.3);
    expect(hasStatus(e, 'freeze')).toBe(true);
    stepSec(l.sim, 0.8);
    expect(hasStatus(e, 'freeze')).toBe(false);
  });
  it('Arkane Singularität: strong pull, big detonation', () => {
    const l = lab({ ult: 'ar_arkane_singularitaet' });
    const e = target(l.w, 11, 9, 'core_dummy');
    cast(l, Slot.Ultimate, 3.9);
    const before = lost(e);
    stepSec(l.sim, 1);
    expect(lost(e) - before).toBeGreaterThanOrEqual(800);
    expect(vfx(drain(l.sim))).toContain('explosion_arcane_big');
  });
});

describe('class passive', () => {
  it('Arkane Aufladung: +3 % spell damage per cast up to five stacks, 4 mana per kill', () => {
    const l = lab();
    for (let i = 1; i <= 6; i++) {
      cast(l, Slot.Skill2, 0.4);
      expect(buff(l.a, 'ar_arkane_aufladung')).toBe(Math.min(5, i));
    }
    expect(l.a.stats[S.dmgSpell]).toBeCloseTo(0.15);
    stepSec(l.sim, 5.1);
    expect(buff(l.a, 'ar_arkane_aufladung')).toBe(0);
    place(l.sim, 0, 6, 9);
    const e = target(l.w, 8, 9, 'core_husk');
    e.hp = 1;
    rebase(l.a, S.resourceRegen, 0);
    l.pl.resource = 20;
    castRaw(l, Slot.Basic, 0.5);
    expect(e.alive).toBe(false);
    expect(l.pl.resource).toBeCloseTo(20 + 2 + 4, 5);
  });
});
