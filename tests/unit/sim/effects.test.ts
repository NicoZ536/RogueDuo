import { describe, expect, it } from 'vitest';
import { DB, drain, loadout, mkLab, place, stepSec, target } from './helpers';
import type { EffectOp } from '../../../src/data/types';
import { Slot } from '../../../src/sim/api';
import { buffStacks } from '../../../src/sim/combat/buffs';
import { registerEffectScript, runEffects } from '../../../src/sim/combat/effects';
import { applyStatusId, ensureStats, hasStatus, refreshStats, statusStacks } from '../../../src/sim/combat/status';
import { countSummons } from '../../../src/sim/abilities/summons';
import { S } from '../../../src/sim/core/stats';
import type { Actor } from '../../../src/sim/core/entities';
import type { GameSimImpl } from '../../../src/sim';

function lab(two = false): { sim: GameSimImpl; p: Actor; e: Actor } {
  const sim = mkLab(two ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')]);
  const p = place(sim, 0, 10, 9, 0);
  p.base.add[S.critChance] = 0;
  p.base.add[S.weaponDamage] = 100;
  refreshStats(p);
  if (two) place(sim, 1, 11, 10);
  const e = target(sim.world, 13, 9, 'core_dummy');
  return { sim, p, e };
}
const run = (sim: GameSimImpl, ops: EffectOp[], src: Actor | null, tgt: Actor | null, scale = 1): void =>
  runEffects(sim.world, ops, src, tgt, tgt ? tgt.x : src ? src.x : 0, tgt ? tgt.y : src ? src.y : 0, scale);
const dmg = (a: Actor): number => Math.round(a.maxHp - a.hp);

describe('effect ops', () => {
  it('damage: coeff, flat, pctTargetMaxHp, scale, every target kind and chains', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    const near = target(w, 14.5, 9, 'core_dummy');
    const far = target(w, 20, 13, 'core_dummy');
    run(sim, [{ op: 'damage', coeff: 0.5, flat: 7, dtype: 'physical', target: 'target', canCrit: false }], p, e);
    expect(dmg(e)).toBe(57);
    run(sim, [{ op: 'damage', coeff: 0.5, dtype: 'physical', target: 'target' }], p, e, 2);
    expect(dmg(e)).toBe(157);
    run(sim, [{ op: 'damage', pctTargetMaxHp: 0.01, dtype: 'physical', target: 'target' }], p, e);
    expect(dmg(e)).toBe(157 + e.maxHp * 0.01);
    run(sim, [{ op: 'damage', flat: 10, dtype: 'physical', target: 'aoeTarget', radius: 2 }], p, e);
    expect(dmg(near)).toBe(10);
    expect(dmg(far)).toBe(0);
    run(sim, [{ op: 'damage', flat: 10, dtype: 'physical', target: 'aoeSelf', radius: 30 }], p, null);
    expect(dmg(far)).toBe(10);
    run(sim, [{ op: 'damage', flat: 10, dtype: 'physical', target: 'allEnemies' }], p, null);
    expect(dmg(far)).toBe(20);
    const before = dmg(e);
    run(sim, [{ op: 'damage', flat: 10, dtype: 'physical', target: 'nearest' }], p, null);
    expect(dmg(e)).toBe(before + 10);
    const total = (): number => dmg(e) + dmg(near) + dmg(far);
    const t0 = total();
    run(sim, [{ op: 'damage', flat: 10, dtype: 'physical', target: 'random', radius: 30 }], p, null);
    expect(total()).toBe(t0 + 10);
    // chains: target, then the closest unvisited enemies within 7 m
    const farBefore = dmg(far);
    const nearBefore = dmg(near);
    run(sim, [{ op: 'damage', flat: 10, dtype: 'lightning', target: 'target', chains: 1 }], p, e);
    expect(dmg(near)).toBe(nearBefore + 10);
    expect(dmg(far)).toBe(farBefore);
    expect(drain(sim).some((ev) => ev.t === 'vfx' && ev.x2 !== undefined)).toBe(true);
  });

  it('status (chance, stacks, duration, radius), cleanse, heal, shield', () => {
    const { sim, p, e } = lab(true);
    const w = sim.world;
    const partner = w.players[1]!.actor;
    run(sim, [{ op: 'status', status: 'burn', stacks: 3, duration: 9, target: 'target' }], p, e);
    expect(statusStacks(e, 'burn')).toBe(3);
    expect(e.st[0].t).toBeCloseTo(9);
    run(sim, [{ op: 'status', status: 'slow', target: 'target', chance: 0 }], p, e);
    expect(hasStatus(e, 'slow')).toBe(false);
    applyStatusId(w, p, 'slow');
    applyStatusId(w, p, 'weaken');
    run(sim, [{ op: 'cleanse', target: 'self', count: 1 }], p, null);
    expect(Number(hasStatus(p, 'slow')) + Number(hasStatus(p, 'weaken'))).toBe(1);
    run(sim, [{ op: 'cleanse', target: 'self' }], p, null);
    expect(p.debuffMask).toBe(0);
    p.hp = 100;
    partner.hp = 50;
    run(sim, [{ op: 'heal', pctMaxHp: 0.1, flat: 5, target: 'self' }], p, null);
    expect(p.hp).toBeCloseTo(105 + p.maxHp * 0.1);
    run(sim, [{ op: 'heal', flat: 20, target: 'lowestAlly' }], p, null);
    expect(partner.hp).toBeCloseTo(70);
    run(sim, [{ op: 'heal', flat: 1, target: 'partner' }, { op: 'heal', flat: 1, target: 'allies' }], p, null);
    expect(partner.hp).toBeCloseTo(72);
    run(sim, [{ op: 'shield', pctMaxHp: 0.2, duration: 4, target: 'allies' }], p, null);
    expect(p.shield).toBeCloseTo(p.maxHp * 0.2);
    expect(partner.shield).toBeCloseTo(partner.maxHp * 0.2);
  });

  it('buff (stacks, scale, expiry), resource, soulEnergy, ultCharge, cooldown', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const pl = w.players[0]!;
    const buff: EffectOp = { op: 'buff', id: 'tb', name: 'Test', stats: [{ stat: 'power', op: 'add', value: 0.1 }], duration: 2, maxStacks: 2, target: 'self' };
    run(sim, [buff], p, null);
    run(sim, [buff], p, null);
    run(sim, [buff], p, null);
    expect(buffStacks(p, 'tb')).toBe(2);
    ensureStats(p);
    expect(p.stats[S.power]).toBeCloseTo(0.2);
    expect(sim.hud(0).buffs.find((b) => b.id === 'tb')).toMatchObject({ name: 'Test', stacks: 2, debuff: false });
    stepSec(sim, 2.1);
    ensureStats(p);
    expect(p.stats[S.power]).toBeCloseTo(0);
    pl.combatT = 1e9;
    pl.resource = 10;
    run(sim, [{ op: 'resource', amount: 5, pct: 0.1 }], p, null);
    expect(pl.resource).toBeCloseTo(25);
    run(sim, [{ op: 'soulEnergy', amount: 12 }], p, null, 0.5);
    expect(w.soulEnergy).toBeCloseTo(6);
    run(sim, [{ op: 'ultCharge', amount: 40 }], p, null);
    expect(pl.ultCharge).toBeCloseTo(40);
    pl.resource = 100;
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    stepSec(sim, 1);
    const cd = pl.slots[Slot.Skill1].cd;
    run(sim, [{ op: 'cooldown', seconds: 2 }], p, null);
    expect(pl.slots[Slot.Skill1].cd).toBeCloseTo(cd - 2);
    run(sim, [{ op: 'cooldown', ability: 'vn_zerschmetterer', pct: 1 }], p, null);
    stepSec(sim, 0.05);
    expect(pl.slots[Slot.Skill1].charges).toBe(1);
  });

  it('projectile, zone, summon, knockback, vfx and script', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    run(sim, [{ op: 'projectile', proj: 'ember_fire', count: 3, spreadDeg: 120, coeff: 0.5, dtype: 'fire', aim: 'target' }], p, e);
    expect(w.projectiles.length).toBe(3);
    stepSec(sim, 1);
    expect(dmg(e)).toBe(50);
    run(sim, [{ op: 'projectile', proj: 'ember_fire', count: 8, coeff: 0.1, dtype: 'fire', aim: 'ring' }], p, null);
    expect(new Set(w.projectiles.map((x) => Math.round(x.dir * 100))).size).toBe(8);
    run(sim, [{ op: 'zone', zone: 'fire_field', at: 'target', duration: 1, radius: 2, coeff: 0.3 }], p, e);
    expect(w.zones.length).toBe(1);
    expect(w.zones[0].radius).toBe(2);
    expect(w.zones[0].amount).toBeCloseTo(30);
    run(sim, [{ op: 'summon', summon: 'summon_wolf', count: 2 }], p, null);
    expect(countSummons(w, p.id, DB.summons.get('summon_wolf'))).toBe(2);
    const mover = target(w, 11.5, 9, 'core_husk');
    run(sim, [{ op: 'knockback', force: 9, target: 'aoeSelf', radius: 2 }], p, null);
    stepSec(sim, 0.4);
    expect(mover.x).toBeGreaterThan(12);
    drain(sim);
    run(sim, [{ op: 'vfx', fx: 'nova_test', at: 'self', scale: 2 }], p, null);
    expect(drain(sim).find((ev) => ev.t === 'vfx')).toMatchObject({ fx: 'nova_test', scale: 2 });
    let seen = 0;
    registerEffectScript('t_script', (c, args) => {
      seen = (args.n as number) * c.scale;
    });
    run(sim, [{ op: 'script', id: 't_script', args: { n: 21 } }], p, null, 2);
    expect(seen).toBe(42);
    run(sim, [{ op: 'script', id: 'unknown_script' }], p, null); // ignored
  });

  it('neutral effects (no source) hit every team; effects never recurse endlessly', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    const hp = p.hp;
    runEffects(w, [{ op: 'damage', flat: 10, dtype: 'fire', target: 'aoeTarget', radius: 5 }], null, null, 11.5, 9);
    expect(p.hp).toBeLessThan(hp);
    expect(dmg(e)).toBe(10);
    registerEffectScript('t_loop', (c) => runEffects(c.w, [{ op: 'script', id: 't_loop' }], c.src, null, 0, 0));
    expect(() => run(sim, [{ op: 'script', id: 't_loop' }], p, null)).not.toThrow();
  });
});
