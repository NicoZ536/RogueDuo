/** Arkanistin: behaviour of the general class tree, the passives tree and the mods tree in the running simulation. */
import { describe, expect, it } from 'vitest';
import { applyStatusId, hasStatus, statusStacks } from '../../../../../src/sim/combat/status';
import { TE, fireTriggers } from '../../../../../src/sim/combat/triggers';
import { S } from '../../../../../src/sim/core/stats';
import { Btn, Slot, buff, cast, castRaw, drain, enemyHit, lab, lost, place, rebase, setInput, settle, steam, stepN, stepSec, target, vfx, type Lab } from './kit';

const noRegen = (l: Lab): void => rebase(l.a, S.resourceRegen, 0);

describe('class tree: elements and basic attacks', () => {
  it('Kettenfunke: every fourth basic hit arcs to two more enemies', () => {
    const l = lab({ talents: { arc_kettenfunke: 1 }, weapon: 'magierstab' });
    const main = target(l.w, 9, 9, 'core_dummy');
    const others = [target(l.w, 9, 12, 'core_dummy'), target(l.w, 9, 6, 'core_dummy'), target(l.w, 12, 13, 'core_dummy')];
    for (let i = 0; i < 3; i++) castRaw(l, Slot.Basic, 0.6);
    expect(others.map(lost)).toEqual([0, 0, 0]);
    castRaw(l, Slot.Basic, 0.6);
    expect(others.filter((e) => lost(e) > 0)).toHaveLength(2);
    expect(Math.max(...others.map(lost))).toBeCloseTo(35, 0);
    expect(lost(main)).toBeGreaterThan(300);
  });
  it('Glutsprung / Frostsprung / Phasensprung: explosion, ice field or barrier at the start point', () => {
    const glut = lab({ talents: { arc_schritt_glut: 1 } });
    const e = target(glut.w, 7.5, 9, 'core_dummy');
    castRaw(glut, Slot.Dash, 0.1, 0, 5);
    expect(lost(e)).toBeCloseTo(120, 0);
    expect(hasStatus(e, 'burn')).toBe(true);
    const frost = lab({ talents: { arc_schritt_frost: 1 } });
    const f = target(frost.w, 7.5, 9, 'core_dummy');
    castRaw(frost, Slot.Dash, 1, 0, 5);
    expect(frost.w.zones[0]).toMatchObject({ x: 6, y: 9 });
    expect(hasStatus(f, 'chill')).toBe(true);
    const phase = lab({ talents: { arc_schritt_phase: 1 } });
    castRaw(phase, Slot.Dash, 0.4, 0, 5);
    expect(enemyHit(phase, 50)).toBe(0);
    expect(phase.a.hp).toBe(phase.a.maxHp);
    expect(phase.pl.slots[Slot.Dash].cdMax).toBeCloseTo(7.5);
  });
  it('Elementarwechsel: one element strengthens the two others', () => {
    const l = lab({ talents: { arc_elementarwechsel: 1 } });
    cast(l, Slot.Skill1, 0.6);
    expect(l.a.stats[S.dmg_frost]).toBeCloseTo(0.1);
    expect(l.a.stats[S.dmg_fire]).toBeCloseTo(0);
    cast(l, Slot.Skill2, 0.6);
    expect(l.a.stats[S.dmg_fire]).toBeCloseTo(0.1);
    expect(l.a.stats[S.dmg_arcane]).toBeCloseTo(0.2);
  });
  it('Thermoschock: fire on chilled and frost on burning enemies explode', () => {
    const l = lab({ talents: { arc_thermoschock: 1 } });
    const e = target(l.w, 9, 9, 'core_dummy');
    const side = target(l.w, 9, 11.8, 'core_dummy'); // outside the fireball blast, inside the 2.5 m shock
    applyStatusId(l.w, e, 'chill', 1, 0, l.a);
    cast(l, Slot.Skill1, 0.8);
    expect(vfx(drain(l.sim))).toContain('explosion_frost');
    expect(lost(side)).toBeGreaterThanOrEqual(90);
    settle(l, 1);
    applyStatusId(l.w, e, 'burn', 1, 0, l.a);
    cast(l, Slot.Skill2, 0.4);
    expect(vfx(drain(l.sim))).toContain('explosion_fire');
  });
});

describe('class tree: mana', () => {
  it('Manafluss: +1 mana per basic hit', () => {
    const l = lab({ talents: { arc_manafluss: 1 }, weapon: 'magierstab' });
    noRegen(l);
    target(l.w, 9, 9, 'core_dummy');
    l.pl.resource = 10;
    castRaw(l, Slot.Basic, 0.6);
    expect(l.pl.resource).toBeCloseTo(13);
  });
  it('Manaflut / Manabrand: buffs follow the fill level of the mana pool', () => {
    const flut = lab({ talents: { arc_pfad_manaflut: 1 } });
    target(flut.w, 20, 9, 'core_dummy');
    stepSec(flut.sim, 1.2);
    flut.pl.combatT = flut.w.time;
    stepSec(flut.sim, 1.2);
    expect(buff(flut.a, 'arc_manaflut')).toBe(1);
    noRegen(flut);
    flut.pl.resource = 20;
    stepSec(flut.sim, 1.6);
    expect(buff(flut.a, 'arc_manaflut')).toBe(0);
    const brand = lab({ talents: { arc_pfad_manabrand: 1 } });
    brand.pl.resource = 5;
    brand.pl.combatT = brand.w.time;
    stepSec(brand.sim, 1.1);
    expect(brand.a.stats[S.castSpeed]).toBeCloseTo(0.2);
    expect(brand.a.stats[S.resourceRegen]).toBeCloseTo(10);
  });
  it('Kritische Masse: crits restore 3 mana, at most every 0.5 s', () => {
    const l = lab({ talents: { arc_kritische_masse: 1 }, weapon: 'magierstab' });
    noRegen(l);
    rebase(l.a, S.critChance, 1);
    target(l.w, 9, 9, 'core_dummy');
    target(l.w, 11, 9, 'core_dummy');
    l.pl.resource = 10;
    castRaw(l, Slot.Basic, 0.7);
    // the lance pays 2 mana per enemy it reaches (different ticks), the crit bonus only once
    expect(l.pl.resource).toBeCloseTo(10 + 2 + 2 + 3);
  });
  it('Zauberfluss: every fourth cast shortens cooldowns and restores mana', () => {
    const l = lab({ talents: { arc_zauberfluss: 1 } });
    noRegen(l);
    for (let i = 0; i < 3; i++) cast(l, Slot.Skill2, 0.5);
    cast(l, Slot.Skill1, 0.1);
    l.pl.resource = 50;
    const cd = l.pl.slots[Slot.Skill2].cd;
    stepSec(l.sim, 0.2);
    expect(l.pl.resource).toBeCloseTo(50 - 15 + 10);
    expect(l.pl.slots[Slot.Skill2].cd).toBeCloseTo(cd - 0.2 - 1.5, 1);
  });
  it('Manaschild: a hit burns 15 % mana into a 10 % shield (6 s lock)', () => {
    const l = lab({ talents: { arc_manaschild: 1 } });
    noRegen(l);
    enemyHit(l, 20);
    expect(l.pl.resource).toBeCloseTo(85);
    expect(l.a.shield).toBeCloseTo(l.a.maxHp * 0.1, 0);
    l.a.shields.forEach((s) => (s.amount = 0));
    l.a.shield = 0;
    enemyHit(l, 20);
    expect(l.pl.resource).toBeCloseTo(85);
  });
  it('Großes Finale and Zehrende Macht: ultimate refunds half the pool; kills feed, regeneration starves', () => {
    const l = lab({ talents: { arc_grosses_finale: 1, arc_zehrende_macht: 1 } });
    expect(l.a.stats[S.resourceRegen]).toBeCloseTo(2.8);
    noRegen(l);
    l.pl.ultCharge = 100;
    l.pl.resource = 0;
    castRaw(l, Slot.Ultimate, 0.5);
    expect(l.pl.resource).toBeCloseTo(50);
    const e = target(l.w, 8, 9, 'core_husk');
    e.hp = 1;
    settle(l, 0.4);
    if (e.alive) castRaw(l, Slot.Basic, 0.5);
    expect(l.pl.resource).toBeGreaterThanOrEqual(50 + 4 + 5);
  });
  it('Resonanzkaskade: a reaction gives 15 mana and 2 s of cooldowns', () => {
    const l = lab({ talents: { arc_resonanzkaskade: 1 } });
    noRegen(l);
    cast(l, Slot.Skill2, 0.5);
    l.pl.resource = 10;
    const cd = l.pl.slots[Slot.Skill2].cd;
    steam(l, 16, 9);
    stepSec(l.sim, 0.3);
    expect(l.pl.resource).toBeCloseTo(25);
    expect(l.pl.slots[Slot.Skill2].cd).toBeCloseTo(cd - 0.3 - 2, 1);
  });
  it('Seelenleiter: a soul act refills the mana and hastens the caster', () => {
    const l = lab({ talents: { arc_seelenleiter: 1 } });
    noRegen(l);
    l.pl.resource = 3;
    l.w.soulEnergy = 100;
    setInput(l.sim, 0, 0, 0, Btn.Soul);
    stepSec(l.sim, 0.2);
    expect(l.pl.resource).toBeCloseTo(100);
    expect(hasStatus(l.a, 'haste')).toBe(true);
  });
});

describe('class tree: Arkane Entladung (ar_surge)', () => {
  const charged = (o: Parameters<typeof lab>[0] = {}): Lab => {
    const l = lab({ talents: { arc_entladung: 1 }, ...o });
    noRegen(l);
    for (let i = 0; i < 5; i++) cast(l, Slot.Skill2, 0.4);
    expect(buff(l.a, 'ar_arkane_aufladung')).toBe(5);
    drain(l.sim);
    return l;
  };
  it('five stacks buy a free skill with half its cooldown, even without any mana', () => {
    const l = charged();
    l.pl.resource = 0;
    expect(l.sim.hud(0).slots[Slot.Skill1].usable).toBe(true);
    castRaw(l, Slot.Skill1);
    stepSec(l.sim, 0.25);
    expect(l.pl.resource).toBe(0);
    expect(l.pl.slots[Slot.Skill1].cd).toBeLessThanOrEqual(1.5);
    expect(l.pl.slots[Slot.Skill1].cd).toBeGreaterThan(1.3);
    expect(buff(l.a, 'ar_arkane_aufladung')).toBe(1); // spent, the cast itself starts the next charge
    expect(vfx(drain(l.sim))).toContain('burst_arcane');
    settle(l, 2);
    // the next cast is a normal one again: no mana, no cast
    expect(l.sim.hud(0).slots[Slot.Skill3].usable).toBe(false);
  });
  it('the beam channels for free, basic attacks and dashes keep the charge, four stacks do nothing', () => {
    const l = charged();
    castRaw(l, Slot.Basic, 0.4);
    castRaw(l, Slot.Dash, 0.2, 1, 0);
    expect(buff(l.a, 'ar_arkane_aufladung')).toBe(5);
    l.pl.resource = 30;
    castRaw(l, Slot.Skill3, 2.4);
    expect(l.pl.resource).toBeCloseTo(30);
    const four = lab({ talents: { arc_entladung: 1 } });
    noRegen(four);
    for (let i = 0; i < 4; i++) cast(four, Slot.Skill2, 0.4);
    cast(four, Slot.Skill1, 0.3);
    expect(four.pl.resource).toBeCloseTo(85);
    expect(four.pl.slots[Slot.Skill1].cd).toBeGreaterThan(2.7);
  });
  it('without the talent five stacks change nothing', () => {
    const l = charged({ talents: {} });
    cast(l, Slot.Skill1, 0.3);
    expect(l.pl.resource).toBeCloseTo(85);
    expect(buff(l.a, 'ar_arkane_aufladung')).toBe(5);
  });
});

describe('class tree and passives: survival', () => {
  it('Letzte Zuflucht: below 30 % hp two barriers and a dash charge', () => {
    const l = lab({ talents: { arc_letzte_zuflucht: 1 } });
    castRaw(l, Slot.Dash, 0.5, 1, 0);
    castRaw(l, Slot.Dash, 0.5, -1, 0);
    expect(l.pl.slots[Slot.Dash].charges).toBe(0);
    l.a.hp = l.a.maxHp * 0.31;
    enemyHit(l, l.a.maxHp * 0.1);
    expect(statusStacks(l.a, 'barrier')).toBe(2);
    stepN(l.sim, 2);
    expect(l.pl.slots[Slot.Dash].charges).toBe(1);
  });
  it('Meditation, Verschwimmen, Lebensfunke', () => {
    const l = lab({ talents: { arp_meditation: 1, arp_verschwimmen: 1, arp_lebensfunke: 1 } });
    fireTriggers(l.w, l.pl, TE.onRoomStart, null);
    expect(statusStacks(l.a, 'barrier')).toBe(1);
    castRaw(l, Slot.Dash, 0.1, 1, 0);
    expect(l.a.stats[S.dodge]).toBeCloseTo(0.3);
    stepSec(l.sim, 2.1);
    expect(l.a.stats[S.dodge]).toBe(0);
    noRegen(l);
    l.pl.resource = 10;
    l.a.hp = 10;
    setInput(l.sim, 0, 0, 0, Btn.Potion);
    stepN(l.sim, 2);
    expect(l.pl.resource).toBeCloseTo(40);
    expect(l.a.hp).toBeGreaterThan(l.a.maxHp * 0.35);
  });
  it('Überlauf: a full pool charges the ultimate', () => {
    const l = lab({ talents: { arp_ueberlauf: 1 } });
    const run = (mana: number): number => {
      noRegen(l);
      l.pl.resource = mana;
      l.pl.ultCharge = 0;
      l.pl.combatT = l.w.time;
      stepSec(l.sim, 2.05);
      return l.pl.ultCharge;
    };
    expect(run(100)).toBeGreaterThanOrEqual(3);
    expect(run(50)).toBe(0);
  });
  it('Nachhall and Großwildjagd: kills shorten cooldowns, elites refill mana and ultimate', () => {
    const l = lab({ talents: { arp_nachhall: 1, arp_grosswildjagd: 1 } });
    noRegen(l);
    cast(l, Slot.Skill2, 0.5);
    l.pl.resource = 0;
    l.pl.ultCharge = 0;
    const cd = l.pl.slots[Slot.Skill2].cd;
    const e = target(l.w, 8, 9, 'core_husk', { elite: true });
    e.hp = 1;
    castRaw(l, Slot.Basic, 0.4);
    expect(e.alive).toBe(false);
    expect(l.pl.slots[Slot.Skill2].cd).toBeCloseTo(cd - 0.4 - 0.5, 1);
    expect(l.pl.resource).toBeCloseTo(50 + 4 + 2);
    expect(l.pl.ultCharge).toBeGreaterThanOrEqual(10);
  });
});

describe('mods tree', () => {
  it('Verbrannte Erde and Flammenwirbel leave fields; Gewaltige Explosion makes the fireball explosive', () => {
    const l = lab({ talents: { arm_fb_feuerfeld: 1, arm_fb_flammenwirbel: 1, arm_fb_explosion: 1 } });
    target(l.w, 10, 9, 'core_dummy');
    cast(l, Slot.Skill1, 0.8);
    expect(l.w.zones.map((z) => z.def.id).sort()).toEqual(['ar_flammenwirbel', 'fire_field']);
    expect(l.pl.slots[Slot.Skill1].ab!.tags).toContain('explosive');
  });
  it('Tiefkühlung: at max rank a single nova freezes; Gebündelter Strahl channels a second longer', () => {
    const l = lab({ talents: { arm_nova_tiefkuehl: 2, arm_strahl_fokus: 3 } });
    const e = target(l.w, 9, 9, 'core_dummy');
    cast(l, Slot.Skill2, 0.4);
    expect(hasStatus(e, 'freeze')).toBe(true);
    place(l.sim, 0, 6, 9, 0);
    const b = lost(e);
    cast(l, Slot.Skill3, 3.4);
    expect(lost(e) - b).toBeGreaterThan(14 * 36 * 1.3);
  });
});
