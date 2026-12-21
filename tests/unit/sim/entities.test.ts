import { describe, expect, it } from 'vitest';
import { DB, drain, loadout, mkLab, place, stepN, stepSec, target } from './helpers';
import type { ProjectileDef, SummonDef, ZoneDef } from '../../../src/data/types';
import { EntKind } from '../../../src/sim/api';
import { aimLobbed, spawnProjectile } from '../../../src/sim/abilities/projectiles';
import { countSummons, spawnSummon } from '../../../src/sim/abilities/summons';
import { spawnZone } from '../../../src/sim/abilities/zones';
import { dealDamage } from '../../../src/sim/combat/damage';
import { HF } from '../../../src/sim/combat/flags';
import { hasStatus, refreshStats } from '../../../src/sim/combat/status';
import { S } from '../../../src/sim/core/stats';
import type { Actor } from '../../../src/sim/core/entities';
import type { GameSimImpl } from '../../../src/sim';

let autoId = 0;
const proj = (over: Partial<ProjectileDef>): ProjectileDef => ({ id: `tp_auto${++autoId}`, speed: 12, radius: 0.3, lifetime: 1, pierce: 0, visual: 'bolt_arcane', ...over });
function reg(def: ProjectileDef): ProjectileDef {
  DB.projectiles.add(def);
  return def;
}
const P_STRAIGHT = reg(proj({ id: 'tp_straight' }));
const P_PIERCE = reg(proj({ id: 'tp_pierce', pierce: 1 }));
const P_INF = reg(proj({ id: 'tp_inf', pierce: -1 }));
const P_HOMING = reg(proj({ id: 'tp_homing', homing: 8, lifetime: 2 }));
const P_LOB = reg(proj({ id: 'tp_lob', lobbed: true, explodeRadius: 2 }));
const P_BOUNCE = reg(proj({ id: 'tp_bounce', bounces: 2, lifetime: 1.5 }));
const P_RETURN = reg(proj({ id: 'tp_return', returns: true, pierce: -1, lifetime: 1 }));
const P_BOOM = reg(proj({ id: 'tp_boom', explodeRadius: 2.5 }));
const P_GHOST = reg(proj({ id: 'tp_ghost', hitsWalls: false, lifetime: 0.5 }));
const P_ONHIT = reg(proj({ id: 'tp_onhit', onHit: [{ op: 'status', status: 'slow', target: 'target' }] }));

function lab(): { sim: GameSimImpl; p: Actor } {
  const sim = mkLab([loadout('vernichter')]);
  const p = place(sim, 0, 5, 9, 0);
  p.base.add[S.critChance] = 0;
  p.base.add[S.weaponDamage] = 100;
  refreshStats(p);
  return { sim, p };
}
const dmg = (a: Actor): number => Math.round(a.maxHp - a.hp);

describe('projectiles', () => {
  it('straight: hits the first enemy and stops', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const a = target(w, 9, 9, 'core_dummy');
    const b = target(w, 12, 9, 'core_dummy');
    spawnProjectile(w, P_STRAIGHT, p, p.x, p.y, 0, 50, 'arcane');
    stepSec(sim, 1.2);
    expect([dmg(a), dmg(b)]).toEqual([50, 0]);
    expect(w.projectiles.length).toBe(0);
  });

  it('piercing: passes through `pierce` enemies; -1 = unlimited', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const list = [8, 10, 12].map((x) => target(w, x, 9, 'core_dummy'));
    spawnProjectile(w, P_PIERCE, p, p.x, p.y, 0, 50, 'arcane');
    stepSec(sim, 1.2);
    expect(list.map(dmg)).toEqual([50, 50, 0]);
    spawnProjectile(w, P_INF, p, p.x, p.y, 0, 10, 'arcane');
    stepSec(sim, 1.2);
    expect(list.map(dmg)).toEqual([60, 60, 10]);
  });

  it('homing: turns towards a target off its path', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const e = target(w, 10, 13, 'core_dummy');
    spawnProjectile(w, P_STRAIGHT, p, p.x, p.y, 0, 50, 'arcane');
    stepSec(sim, 1.2);
    expect(dmg(e)).toBe(0);
    spawnProjectile(w, P_HOMING, p, p.x, p.y, 0, 50, 'arcane');
    stepSec(sim, 2.1);
    expect(dmg(e)).toBe(50);
  });

  it('lobbed: flies over enemies and explodes at the landing point', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const inPath = target(w, 8, 9, 'core_dummy');
    const atLanding = target(w, 13, 9.5, 'core_dummy');
    const pr = spawnProjectile(w, P_LOB, p, p.x, p.y, 0, 50, 'arcane');
    aimLobbed(pr, 13, 9);
    stepN(sim, 10);
    expect(pr.z).toBeGreaterThan(1);
    stepSec(sim, 1.2);
    expect([dmg(inPath), dmg(atLanding)]).toEqual([0, 50]);
  });

  it('bouncing: jumps to further enemies', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const a = target(w, 9, 9, 'core_dummy');
    const b = target(w, 10, 12, 'core_dummy');
    const c = target(w, 13, 13, 'core_dummy');
    spawnProjectile(w, P_BOUNCE, p, p.x, p.y, 0, 50, 'arcane');
    stepSec(sim, 2.5);
    expect([dmg(a), dmg(b), dmg(c)]).toEqual([50, 50, 50]);
  });

  it('returning: comes back to the owner and can hit again on the way', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const a = target(w, 8, 9, 'core_dummy');
    spawnProjectile(w, P_RETURN, p, p.x, p.y, 0, 50, 'arcane');
    stepSec(sim, 2);
    expect(dmg(a)).toBe(100);
    expect(w.projectiles.length).toBe(0);
  });

  it('exploding: area damage on impact and on wall hits; walls stop projectiles unless hitsWalls is false', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const a = target(w, 9, 9, 'core_dummy');
    const near = target(w, 10.5, 10.5, 'core_dummy');
    const pr = spawnProjectile(w, P_BOOM, p, p.x, p.y, 0, 50, 'arcane');
    pr.explodeMul = 0.5;
    stepSec(sim, 1);
    expect([dmg(a), dmg(near)]).toEqual([50, 25]);
    expect(drain(sim).some((e) => e.t === 'vfx' && e.fx === 'explosion_arcane')).toBe(true);
    // wall: fly left into the border wall (x < 1)
    const atWall = target(w, 2.2, 9, 'core_dummy');
    p.x = 3.5;
    const wallShot = spawnProjectile(w, P_BOOM, p, 4.5, 12, Math.PI, 40, 'arcane');
    wallShot.explodeRadius = 4;
    stepSec(sim, 1);
    expect(dmg(atWall)).toBe(40);
    const ghost = spawnProjectile(w, P_GHOST, p, 2, 14, Math.PI, 40, 'arcane');
    stepN(sim, 12);
    expect(ghost.active).toBe(true);
    expect(ghost.x).toBeLessThan(1);
  });

  it('applies on-hit effects and statuses of the projectile', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const a = target(w, 9, 9, 'core_dummy');
    const pr = spawnProjectile(w, P_ONHIT, p, p.x, p.y, 0, 50, 'arcane');
    pr.statuses = [{ status: 'burn', idx: 0, chance: 1, duration: 0, stacks: 2 }];
    stepSec(sim, 1);
    expect(hasStatus(a, 'slow')).toBe(true);
    expect(hasStatus(a, 'burn')).toBe(true);
  });
});

describe('zones', () => {
  const zone = (over: Partial<ZoneDef>): ZoneDef => {
    const def: ZoneDef = { id: `tz_auto${++autoId}`, shape: 'circle', radius: 3, duration: 3, tickInterval: 0.5, tags: [], visual: 'field_fire', ...over };
    DB.zones.add(def);
    return def;
  };

  it('ticks enemy and ally effects for actors inside and expires', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const def = zone({ enemyTick: [{ op: 'damage', coeff: 0.1, dtype: 'fire', target: 'target' }], allyTick: [{ op: 'heal', flat: 5, target: 'target' }] });
    const inside = target(w, 10, 9, 'core_dummy');
    const outside = target(w, 15, 9, 'core_dummy');
    p.x = 10.5;
    p.hp = 100;
    spawnZone(w, def, p, 10, 9);
    stepSec(sim, 3.2);
    // ticks at 0.15, 0.65 … 2.65 → 6 ticks of 0.1 × 100
    expect(dmg(inside)).toBe(60);
    expect(dmg(outside)).toBe(0);
    expect(p.hp).toBeGreaterThanOrEqual(130);
    expect(w.zones.length).toBe(0);
  });

  it('the spawner amount replaces the coefficient of damage ops', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const def = zone({ enemyTick: [{ op: 'damage', coeff: 0.1, dtype: 'fire', target: 'target' }], duration: 0.6 });
    const e = target(w, 10, 9, 'core_dummy');
    const z = spawnZone(w, def, p, 10, 9);
    z.amount = 33;
    stepSec(sim, 1);
    expect(dmg(e)).toBe(33);
  });

  it('attached zones follow their owner; ring / cone / rect shapes are respected', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const follow = spawnZone(w, zone({ attached: true }), p, p.x, p.y);
    p.x = 12;
    stepN(sim, 2);
    expect(follow.x).toBeCloseTo(12);
    const tick = [{ op: 'damage' as const, flat: 10, dtype: 'fire' as const, target: 'target' as const }];
    const ringDef = zone({ shape: 'ring', radius: 4, width: 2.5, enemyTick: tick, duration: 0.3 });
    const centre = target(w, 20, 5, 'core_dummy');
    const onRing = target(w, 23.2, 5, 'core_dummy');
    spawnZone(w, ringDef, null, 20, 5);
    const coneDef = zone({ shape: 'cone', radius: 5, width: Math.PI / 6, enemyTick: tick, duration: 0.3 });
    const inCone = target(w, 8, 14.5, 'core_dummy');
    const beside = target(w, 5.5, 16.5, 'core_dummy'); // 90° off the cone direction
    const cz = spawnZone(w, coneDef, null, 5, 14.5);
    cz.dir = 0;
    const rectDef = zone({ shape: 'rect', radius: 4, width: 0.6, enemyTick: tick, duration: 0.3 });
    const onLine = target(w, 22, 13, 'core_dummy');
    const offLine = target(w, 19, 15, 'core_dummy');
    const rz = spawnZone(w, rectDef, null, 19, 13);
    rz.dir = 0;
    stepSec(sim, 0.5);
    expect([dmg(centre), dmg(onRing)]).toEqual([0, 10]);
    expect([dmg(inCone), dmg(beside)]).toEqual([10, 0]);
    expect([dmg(onLine), dmg(offLine)]).toEqual([10, 0]);
  });

  it('traps arm, trigger once on the first enemy and vanish', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const z = spawnZone(w, DB.zones.get('shadow_trap'), p, 10, 9);
    const e = target(w, 10.5, 9, 'core_husk');
    e.base.add[S.maxHp] = 100000;
    refreshStats(e);
    e.hp = e.maxHp;
    stepSec(sim, 0.5);
    expect(dmg(e)).toBe(0); // arming
    stepSec(sim, 0.5);
    expect(dmg(e)).toBe(150); // coeff 2 × 100, husks resist 25 % shadow
    expect(hasStatus(e, 'root')).toBe(true);
    expect(z.active).toBe(false);
  });

  it('pulling zones drag enemies to the centre', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const e = target(w, 13, 9, 'core_husk');
    const z = spawnZone(w, zone({ radius: 5 }), p, 10, 9);
    z.pull = 3;
    stepSec(sim, 0.5);
    expect(e.x).toBeLessThan(11.8);
  });
});

describe('summons', () => {
  // the class spirits have brains of their own: the generic healer AI is covered with a plain def
  DB.summons.add({ ...DB.summons.get('summon_naturgeist'), id: 't_generic_healer', damageCoeff: 0.5, attack: { range: 7, cooldown: 2.5, windup: 0.5, dtype: 'nature' }, onDeath: undefined });
  const ids = { melee: 'summon_skelettkrieger', ranged: 'summon_skelettmagier', tank: 'summon_knochengolem', kamikaze: 'summon_knochenlaeufer', healer: 't_generic_healer', turret: 'summon_dornenranke', decoy: 'summon_doppelgaenger' };
  const def = (k: keyof typeof ids): SummonDef => DB.summons.get(ids[k]);

  it('inherit owner stats via hpPct / damageCoeff and minionHp / minionDamage', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const plain = spawnSummon(w, def('melee'), p, 6, 9);
    expect(plain.kind).toBe(EntKind.Summon);
    expect(plain.maxHp).toBeCloseTo(p.maxHp * 0.35);
    expect(plain.stats[S.weaponDamage]).toBeCloseTo(100);
    p.base.add[S.minionHp] = 1;
    p.base.add[S.minionDamage] = 0.5;
    refreshStats(p);
    const strong = spawnSummon(w, def('melee'), p, 6, 10);
    expect(strong.maxHp).toBeCloseTo(p.maxHp * 0.7);
    expect(strong.stats[S.weaponDamage]).toBeCloseTo(150);
    expect(drain(sim).some((e) => e.t === 'spawn' && e.how === 'summon')).toBe(true);
  });

  it('respect the cap (+ minionCount) by replacing the oldest', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const d = def('tank'); // cap 1
    const first = spawnSummon(w, d, p, 6, 9);
    const second = spawnSummon(w, d, p, 6, 10);
    expect(first.alive).toBe(false);
    expect(countSummons(w, p.id, d)).toBe(1);
    p.base.add[S.minionCount] = 1;
    refreshStats(p);
    spawnSummon(w, d, p, 6, 11);
    expect(countSummons(w, p.id, d)).toBe(2);
    expect(second.alive).toBe(true);
  });

  it('melee and ranged summons attack, kamikaze explodes, healer heals, turret stays, decoy taunts', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const e = target(w, 12, 9, 'core_dummy');
    const melee = spawnSummon(w, def('melee'), p, 7, 9);
    stepSec(sim, 3);
    // walked from x = 7 up to its own attack range (the stopping distance depends on the def)
    expect(12 - melee.x).toBeLessThan(def('melee').attack.range + melee.radius + e.radius + 0.2);
    expect(melee.x).toBeGreaterThan(8.5);
    const afterMelee = dmg(e);
    expect(afterMelee).toBeGreaterThan(0);
    melee.life = 0;
    const ranged = spawnSummon(w, def('ranged'), p, 7, 10);
    stepSec(sim, 3);
    expect(dmg(e)).toBeGreaterThan(afterMelee);
    ranged.life = 0;
    const afterRanged = dmg(e);
    const boom = spawnSummon(w, def('kamikaze'), p, 8, 9);
    stepSec(sim, 2);
    expect(boom.alive).toBe(false);
    expect(dmg(e)).toBeGreaterThanOrEqual(afterRanged + 90); // 1.0 × 100 before the target's mitigation
    expect(hasStatus(e, 'soulrot') || dmg(e) > afterRanged).toBe(true);
    // healer
    p.hp = p.maxHp * 0.5;
    p.base.add[S.hpRegen] = 0;
    refreshStats(p);
    const hp = p.hp;
    spawnSummon(w, def('healer'), p, 6, 9);
    stepSec(sim, 4);
    expect(p.hp).toBeGreaterThan(hp + 40);
    // turret does not move
    const turret = spawnSummon(w, def('turret'), p, 7, 12);
    const tx = turret.x;
    stepSec(sim, 2);
    expect(turret.x).toBe(tx);
    // decoy has taunt weight and never attacks
    const decoy = spawnSummon(w, def('decoy'), p, 7, 14);
    expect(decoy.taunt).toBeGreaterThan(0);
  });

  it('expire after their duration and die when killed (onDeath effects, owner trigger context)', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const s = spawnSummon(w, def('melee'), p, 6, 9, 0.5);
    stepSec(sim, 1);
    expect(s.active).toBe(false);
    // doppelgaenger explodes on death, centred on itself
    const near = target(w, 16, 9, 'core_dummy');
    const dop = spawnSummon(w, def('decoy'), p, 15, 9);
    dealDamage(w, near, dop, 1e9, 0, HF.NoCrit, null, null);
    expect(dop.alive).toBe(false);
    expect(dmg(near)).toBeGreaterThan(100);
    // … and when its time runs out
    const near2 = target(w, 20, 14, 'core_dummy');
    spawnSummon(w, def('decoy'), p, 19, 14, 0.3);
    stepSec(sim, 0.6);
    expect(dmg(near2)).toBeGreaterThan(100);
  });
});
