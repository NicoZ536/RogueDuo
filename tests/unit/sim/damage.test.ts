import { describe, expect, it } from 'vitest';
import { loadout, mkLab, place, stepSec, target, drain } from './helpers';
import { addShield, dealDamage, healActor, hitOpt, lastHit } from '../../../src/sim/combat/damage';
import { HF } from '../../../src/sim/combat/flags';
import { applyHitStatuses } from '../../../src/sim/combat/hits';
import { applyStatusId, hasStatus, refreshStats } from '../../../src/sim/combat/status';
import { knockback } from '../../../src/sim/core/collision';
import type { Actor } from '../../../src/sim/core/entities';
import { DTYPE_INDEX, S } from '../../../src/sim/core/stats';
import type { GameSimImpl } from '../../../src/sim';

const PHYS = DTYPE_INDEX.physical;
const FIRE = DTYPE_INDEX.fire;

function setBase(a: Actor, stat: number, value: number): void {
  a.base.add[stat] = value;
  refreshStats(a);
}
function lab(): { sim: GameSimImpl; p: Actor; e: Actor } {
  const sim = mkLab([loadout('vernichter')]);
  const p = place(sim, 0, 10, 9);
  setBase(p, S.critChance, 0);
  setBase(p, S.weaponDamage, 100);
  const e = target(sim.world, 12, 9, 'core_dummy');
  return { sim, p, e };
}

describe('damage pipeline', () => {
  it('multiplies base damage by (1 + power + matching dmg_* bonuses) × more', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    expect(dealDamage(w, p, e, 100, PHYS, HF.NoCrit, null, null)).toBeCloseTo(100);
    p.base.add[S.power] = 0.2;
    p.base.add[S.dmg_fire] = 0.3;
    p.base.add[S.dmgMelee] = 0.1;
    p.base.add[S.dmgSkill] = 0.15;
    p.base.add[S.dmgAoe] = 0.5; // not matching below
    p.base.more[S.dmg_fire] = 1.5;
    refreshStats(p);
    // fire + melee + skill: (1 + .2 + .3 + .1 + .15) × 1.5
    expect(dealDamage(w, p, e, 100, FIRE, HF.NoCrit | HF.Melee | HF.Skill, null, null)).toBeCloseTo(100 * 1.75 * 1.5);
    // physical basic: only power applies
    expect(dealDamage(w, p, e, 100, PHYS, HF.NoCrit | HF.Basic, null, null)).toBeCloseTo(120);
  });

  it('applies dmgVsElite, dmgVsBoss and dmgVsStatus only when they match', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    p.base.add[S.dmgVsElite] = 0.5;
    p.base.add[S.dmgVsStatus] = 0.25;
    p.base.add[S.dmgDot] = 1;
    refreshStats(p);
    expect(dealDamage(w, p, e, 100, PHYS, HF.NoCrit, null, null)).toBeCloseTo(100);
    e.elite = true;
    expect(dealDamage(w, p, e, 100, PHYS, HF.NoCrit, null, null)).toBeCloseTo(150);
    applyStatusId(w, e, 'slow', 1, 0, p);
    expect(dealDamage(w, p, e, 100, PHYS, HF.NoCrit, null, null)).toBeCloseTo(175);
    expect(dealDamage(w, p, e, 100, PHYS, HF.Dot | HF.NoCrit, null, null)).toBeCloseTo(275);
  });

  it('crits for 1.5 + critDamage and honours per-hit crit bonuses', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    setBase(p, S.critDamage, 0.5);
    expect(dealDamage(w, p, e, 100, PHYS, HF.ForceCrit, null, null)).toBeCloseTo(200);
    expect(lastHit.crit).toBe(true);
    hitOpt.critBonus = 1;
    hitOpt.critDmgBonus = 0.25;
    expect(dealDamage(w, p, e, 100, PHYS, 0, null, null)).toBeCloseTo(225);
    // the bonus is consumed by one hit
    expect(dealDamage(w, p, e, 100, PHYS, 0, null, null)).toBeCloseTo(100);
    // DoTs never crit
    setBase(p, S.critChance, 1);
    expect(dealDamage(w, p, e, 100, PHYS, HF.Dot, null, null)).toBeCloseTo(100);
  });

  it('mitigates physical damage by armor and elemental damage by capped resistances', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    setBase(e, S.armor, 100);
    expect(dealDamage(w, p, e, 100, PHYS, HF.NoCrit, null, null)).toBeCloseTo(50);
    expect(dealDamage(w, p, e, 100, FIRE, HF.NoCrit, null, null)).toBeCloseTo(100);
    hitOpt.armorPen = 0.5;
    expect(dealDamage(w, p, e, 100, PHYS, HF.NoCrit, null, null)).toBeCloseTo(100 / 1.5);
    setBase(e, S.res_fire, 0.9); // capped at 75 %
    expect(dealDamage(w, p, e, 100, FIRE, HF.NoCrit, null, null)).toBeCloseTo(25);
    setBase(e, S.res_fire, -0.5); // weakness
    expect(dealDamage(w, p, e, 100, FIRE, HF.NoCrit, null, null)).toBeCloseTo(150);
    expect(dealDamage(w, p, e, 100, FIRE, HF.NoCrit | HF.True, null, null)).toBeCloseTo(100);
  });

  it('applies damageTaken multiplicatively', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    e.base.add[S.damageTaken] = 0.2;
    e.base.more[S.damageTaken] = 0.5;
    refreshStats(e);
    expect(dealDamage(w, p, e, 100, PHYS, HF.NoCrit, null, null)).toBeCloseTo(60);
  });

  it('lets shields absorb first and reports shielded hits', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    const hp = e.hp;
    addShield(w, null, e, 150, 5);
    drain(sim);
    expect(dealDamage(w, p, e, 100, PHYS, HF.NoCrit, null, null)).toBeCloseTo(100);
    expect(e.hp).toBe(hp);
    expect(e.shield).toBeCloseTo(50);
    dealDamage(w, p, e, 100, PHYS, HF.NoCrit, null, null);
    expect(e.shield).toBe(0);
    expect(e.hp).toBeCloseTo(hp - 50);
    const dmg = drain(sim).filter((ev) => ev.t === 'damage');
    expect(dmg.length).toBe(2);
    expect(dmg.every((d) => d.t === 'damage' && d.shielded)).toBe(true);
    // shields expire
    addShield(w, null, e, 80, 0.5);
    stepSec(sim, 0.6);
    expect(e.shield).toBe(0);
  });

  it('dodges with the capped dodge chance and never dodges DoTs', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    setBase(e, S.dodge, 0.9); // capped at 0.5
    let hits = 0;
    for (let i = 0; i < 400; i++) if (dealDamage(w, p, e, 1, PHYS, HF.NoCrit, null, null) > 0) hits++;
    expect(hits).toBeGreaterThan(150);
    expect(hits).toBeLessThan(250);
    let dots = 0;
    for (let i = 0; i < 50; i++) if (dealDamage(w, p, e, 1, PHYS, HF.Dot, null, null) > 0) dots++;
    expect(dots).toBe(50);
    expect(drain(sim).some((ev) => ev.t === 'miss' && ev.reason === 'dodge')).toBe(true);
  });

  it('heals the attacker through lifesteal', () => {
    const { sim, p, e } = lab();
    setBase(p, S.lifesteal, 0.1);
    p.hp = 100;
    dealDamage(sim.world, p, e, 200, PHYS, HF.NoCrit, null, null);
    expect(p.hp).toBeCloseTo(120);
    dealDamage(sim.world, p, e, 200, PHYS, HF.NoCrit | HF.NoLifesteal, null, null);
    expect(p.hp).toBeCloseTo(120);
  });

  it('reflects thorns damage to melee attackers only', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    setBase(e, S.thorns, 0.5);
    setBase(e, S.weaponDamage, 40);
    setBase(p, S.armor, 0);
    const hp = p.hp;
    dealDamage(w, p, e, 100, PHYS, HF.NoCrit | HF.Ranged, null, null);
    expect(p.hp).toBe(hp);
    dealDamage(w, p, e, 100, PHYS, HF.NoCrit | HF.Melee, null, null);
    expect(p.hp).toBeCloseTo(hp - 20);
  });

  it('scales status application chance with statusChance', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    const st = [{ status: 'slow' as const, idx: 8, chance: 0.4, duration: 0.05, stacks: 1 }];
    let base = 0;
    for (let i = 0; i < 300; i++) {
      applyHitStatuses(w, p, e, st);
      if (hasStatus(e, 'slow')) base++;
      stepSec(sim, 0.1);
    }
    setBase(p, S.statusChance, 1); // doubles the chance
    let boosted = 0;
    for (let i = 0; i < 300; i++) {
      applyHitStatuses(w, p, e, st);
      if (hasStatus(e, 'slow')) boosted++;
      stepSec(sim, 0.1);
    }
    expect(base).toBeGreaterThan(90);
    expect(base).toBeLessThan(150);
    expect(boosted).toBeGreaterThan(210);
  });

  it('heals with healPower / healTaken and never above max hp', () => {
    const { sim, p } = lab();
    const w = sim.world;
    p.hp = 10;
    setBase(p, S.healPower, 0.5);
    expect(healActor(w, p, p, 20)).toBeCloseTo(30);
    p.base.add[S.healTaken] = -0.5;
    refreshStats(p);
    expect(healActor(w, p, p, 20)).toBeCloseTo(15);
    expect(healActor(w, p, p, 1e9)).toBeCloseTo(p.maxHp - 55);
    expect(p.hp).toBe(p.maxHp);
  });

  it('knocks actors back unless they are unstoppable or immovable', () => {
    const { sim, p, e } = lab();
    const mover = target(sim.world, 12, 12, 'core_husk');
    knockback(mover, 10, 12, 9);
    knockback(e, 10, 9, 9); // dummy: kbFactor 0
    stepSec(sim, 0.5);
    expect(mover.x).toBeGreaterThan(12.5);
    expect(e.x).toBeCloseTo(12);
    const x = mover.x;
    applyStatusId(sim.world, mover, 'unstoppable', 1, 0, null);
    knockback(mover, 10, 12, 9);
    stepSec(sim, 0.5);
    expect(mover.x).toBeCloseTo(x);
    void p;
  });

  it('ignores damage against invulnerable targets and emits kill information', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const e = target(w, 13, 9, 'core_husk');
    applyStatusId(w, e, 'invulnerable', 1, 1, null);
    expect(dealDamage(w, p, e, 1e6, PHYS, HF.NoCrit, null, null)).toBe(0);
    expect(lastHit.avoided).toBe(true);
    stepSec(sim, 1.1);
    drain(sim);
    dealDamage(w, p, e, 1e6, PHYS, HF.NoCrit, null, null);
    expect(e.alive).toBe(false);
    const ev = drain(sim);
    expect(ev.some((x) => x.t === 'damage' && x.kill)).toBe(true);
    expect(ev.some((x) => x.t === 'death' && x.ent === e.id)).toBe(true);
    expect(w.players[0]!.kills).toBe(1);
  });
});
