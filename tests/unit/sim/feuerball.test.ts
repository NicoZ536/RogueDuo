import { describe, expect, it } from 'vitest';
import { DB, drain, loadout, mkLab, place, stepN, stepSec, target } from './helpers';
import { Slot, type SimEvent } from '../../../src/sim/api';
import { applyStatusId, hasStatus, refreshStats, statusStacks } from '../../../src/sim/combat/status';
import { S } from '../../../src/sim/core/stats';
import type { Actor } from '../../../src/sim/core/entities';
import type { GameSimImpl } from '../../../src/sim';

function fb(talents: Record<string, number> = {}): { sim: GameSimImpl; p: Actor } {
  const sim = mkLab([loadout('arkanistin', { talents })]);
  const p = place(sim, 0, 6, 9, 0);
  p.base.add[S.critChance] = 0;
  p.base.add[S.weaponDamage] = 100;
  refreshStats(p);
  drain(sim);
  return { sim, p };
}
/** Class passive 'Arkane Aufladung': the cast itself grants +3 % spell damage before the projectile lands. */
const PASSIVE = 1.03;
const cast = (sim: GameSimImpl): void => sim.command(0, { c: 'cast', slot: Slot.Skill1 });
const vfx = (ev: SimEvent[]): string[] => ev.filter((e): e is Extract<SimEvent, { t: 'vfx' }> => e.t === 'vfx').map((e) => e.fx);
const defName = (sim: GameSimImpl): string[] => sim.world.projectiles.map((p) => p.def.id);

describe('Feuerball (base)', () => {
  it('fires one exploding projectile that damages the target and enemies around it', () => {
    const { sim } = fb();
    const w = sim.world;
    const main = target(w, 13, 9, 'core_dummy');
    const near = target(w, 14.6, 9.4, 'core_dummy');
    const far = target(w, 13, 14, 'core_dummy');
    cast(sim);
    stepSec(sim, 0.35);
    expect(defName(sim)).toEqual(['ar_feuerball']);
    expect(w.zones.length).toBe(0);
    stepSec(sim, 0.7);
    const dMain = main.maxHp - main.hp;
    const dNear = near.maxHp - near.hp;
    expect(dMain).toBeCloseTo(180 * PASSIVE, 0);
    expect(dNear).toBeCloseTo(180 * 0.7 * PASSIVE, 0); // explosion
    expect(far.hp).toBe(far.maxHp);
    expect(hasStatus(main, 'burn')).toBe(false);
    expect(vfx(drain(sim))).toContain('explosion_fire');
    expect(w.projectiles.length).toBe(0);
  });
});

describe('Feuerball variants (arkanistin_mods)', () => {
  it('Meteor: no projectile — a delayed, larger and stronger impact at the target point', () => {
    const { sim } = fb({ arm_fb_meteor: 1 });
    const w = sim.world;
    const pl = w.players[0]!;
    const base = DB.abilities.get('ar_feuerball');
    const ab = pl.slots[Slot.Skill1].ab!;
    expect(ab.cooldown).toBe(base.cooldown + 3);
    expect(ab.cost).toBe(base.cost + 10);
    const main = target(w, 13, 9, 'core_dummy');
    const edge = target(w, 16.2, 9, 'core_dummy'); // 3.2 m away: outside a normal explosion, inside the meteor
    cast(sim);
    stepSec(sim, 0.6);
    expect(w.projectiles.length).toBe(0);
    const early = drain(sim);
    expect(early.some((e) => e.t === 'telegraph' && e.shape.k === 'circle' && e.shape.r > 3)).toBe(true);
    expect(vfx(early)).toContain('meteor_fire');
    expect(main.hp).toBe(main.maxHp); // still falling
    stepSec(sim, 1);
    expect(main.maxHp - main.hp).toBeCloseTo(340 * PASSIVE, 0);
    expect(edge.maxHp - edge.hp).toBeCloseTo(340 * PASSIVE, 0);
    const late = drain(sim);
    expect(vfx(late)).toContain('explosion_fire_big');
    expect(vfx(late)).not.toContain('explosion_fire');
  });

  it('Seelenflamme: a homing projectile with its own def and impact vfx', () => {
    const { sim } = fb({ arm_fb_seelenflamme: 1 });
    const w = sim.world;
    const e = target(w, 13, 9, 'core_dummy');
    // aim straight up manually: only homing can bring the projectile to the target at +x
    sim.command(0, { c: 'cast', slot: Slot.Skill1, ax: 0.6, ay: -0.8 });
    stepSec(sim, 0.35);
    expect(defName(sim)).toEqual(['ar_feuerball_seelenflamme']);
    expect(w.projectiles[0].homing).toBeGreaterThan(0);
    stepSec(sim, 1.6);
    expect(e.maxHp - e.hp).toBeCloseTo(180 * 0.85 * PASSIVE, 0);
    expect(vfx(drain(sim))).toContain('explosion_soul');

    // control: the unmodified Feuerball misses with the same aim
    const plain = fb();
    const e2 = target(plain.sim.world, 13, 9, 'core_dummy');
    plain.sim.command(0, { c: 'cast', slot: Slot.Skill1, ax: 0.6, ay: -0.8 });
    stepSec(plain.sim, 2);
    expect(e2.hp).toBe(e2.maxHp);
  });

  it('Flammenwirbel: the impact leaves a rotating fire field that keeps burning enemies', () => {
    const { sim } = fb({ arm_fb_flammenwirbel: 1 });
    const w = sim.world;
    const e = target(w, 13, 9, 'core_dummy');
    cast(sim);
    stepSec(sim, 1);
    expect(w.zones.length).toBe(1);
    const z = w.zones[0];
    expect(z.def.id).toBe('ar_flammenwirbel');
    expect(z.spin).not.toBe(0);
    expect(z.tags).toContain('fire_field');
    const dir0 = z.dir;
    const hpAfterImpact = e.hp;
    stepSec(sim, 2);
    expect(z.dir).not.toBe(dir0);
    expect(hpAfterImpact - e.hp).toBeGreaterThan(100); // 4 ticks × 0.35 × 100
    stepSec(sim, 2.5);
    expect(w.zones.length).toBe(0);
  });

  it('Gewaltige Explosion: larger explosion radius per rank', () => {
    const plain = fb();
    const big = fb({ arm_fb_explosion: 3 });
    for (const { sim } of [plain, big]) {
      target(sim.world, 13, 9, 'core_dummy');
      target(sim.world, 15.9, 9, 'core_dummy'); // 2.9 m - 0.6 radius = 2.3 m > 2.2
      sim.command(0, { c: 'cast', slot: Slot.Skill1 });
      stepSec(sim, 1.2);
    }
    const hpPlain = plain.sim.world.actors.filter((a) => a.x > 15)[0];
    const hpBig = big.sim.world.actors.filter((a) => a.x > 15)[0];
    expect(hpPlain.hp).toBe(hpPlain.maxHp);
    expect(hpBig.hp).toBeLessThan(hpBig.maxHp);
  });

  it('Feuersalve: additional projectiles, each weaker', () => {
    const { sim } = fb({ arm_fb_mehrfach: 2 });
    const w = sim.world;
    const e = target(w, 9, 9, 'core_dummy');
    cast(sim);
    stepSec(sim, 0.35);
    expect(w.projectiles.length).toBe(3);
    const dirs = w.projectiles.map((p) => p.dir).sort((a, b) => a - b);
    expect(dirs[2] - dirs[0]).toBeGreaterThan(0.3);
    stepSec(sim, 1);
    // the centre projectile hits directly; coeff 1.8 × 0.56
    expect(e.maxHp - e.hp).toBeGreaterThanOrEqual(Math.floor(180 * 0.56));
  });

  it('Zündstoff: applies burn (two stacks at max rank)', () => {
    const { sim } = fb({ arm_fb_brand: 3 });
    const e = target(sim.world, 13, 9, 'core_dummy');
    cast(sim);
    stepSec(sim, 1);
    expect(statusStacks(e, 'burn')).toBe(2);
  });

  it('Verbrannte Erde: leaves a fire field at the impact', () => {
    const { sim } = fb({ arm_fb_feuerfeld: 1 });
    const w = sim.world;
    target(w, 13, 9, 'core_dummy');
    cast(sim);
    stepSec(sim, 1);
    expect(w.zones.map((z) => z.def.id)).toEqual(['fire_field']);
    expect(w.zones[0].spin).toBe(0);
  });

  it('Glutkern: crit chance bonus only for Feuerball', () => {
    const { sim } = fb({ arm_fb_krit: 3 });
    const w = sim.world;
    const pl = w.players[0]!;
    pl.actor.base.add[S.critChance] = 0.76; // + 0.24 = guaranteed
    refreshStats(pl.actor);
    const e = target(w, 13, 9, 'core_dummy');
    cast(sim);
    stepSec(sim, 1);
    expect(e.maxHp - e.hp).toBeCloseTo(180 * (1.5 + 0.3) * PASSIVE, 0); // atMax: +30 % crit damage
    expect(drain(sim).some((ev) => ev.t === 'damage' && ev.crit)).toBe(true);
  });

  it('Elementarer Einklang: bonus damage and chain lightning against chilled / wet targets', () => {
    const run = (talents: Record<string, number>): { main: number; other: number; ev: SimEvent[] } => {
      const { sim } = fb(talents);
      const w = sim.world;
      const main = target(w, 13, 9, 'core_dummy');
      const other = target(w, 13, 14, 'core_dummy'); // 5 m away: outside the explosion, inside chain range
      applyStatusId(w, main, 'wet');
      cast(sim);
      stepSec(sim, 1);
      return { main: main.maxHp - main.hp, other: other.maxHp - other.hp, ev: drain(sim) };
    };
    const plain = run({});
    const elem = run({ arm_fb_brand: 1, arm_fb_elementar: 1 });
    expect(plain.other).toBe(0);
    expect(elem.other).toBeGreaterThan(0);
    expect(elem.main).toBeGreaterThan(plain.main * 1.2);
    expect(vfx(elem.ev)).toContain('chain_lightning');
  });

  it('variants combine with the Meteor form (multiple meteors, fire field)', () => {
    const { sim } = fb({ arm_fb_meteor: 1, arm_fb_mehrfach: 1, arm_fb_feuerfeld: 1 });
    const w = sim.world;
    target(w, 13, 9, 'core_dummy');
    cast(sim);
    stepN(sim, 30);
    expect(drain(sim).filter((e) => e.t === 'telegraph').length).toBe(2);
    stepSec(sim, 1.2);
    expect(w.zones.filter((z) => z.def.id === 'fire_field').length).toBe(2);
  });
});
