import { describe, expect, it } from 'vitest';
import { applyStatusId } from '../../../../src/sim/combat/status';
import { dealDamage } from '../../../../src/sim/combat/damage';
import { HF } from '../../../../src/sim/combat/flags';
import { hasLos } from '../../../../src/sim/core/collision';
import { brainOf } from '../../../../src/sim/ai/brain';
import { navField } from '../../../../src/sim/ai/nav';
import { isBurrowed } from '../../../../src/sim/ai/archetypes/special';
import type { AiArchetype, BossDef } from '../../../../src/data/types';
import { EntFlag, Tile } from '../../../../src/sim/api';
import { Recorder, attack, bossDef, enemy, loadout, mkRoom, obstacleRoom, openRoom, put, spawn, sturdy, walkTo } from './kit';

const MELEE = attack('t_ai_hit', 'melee_arc', { range: [0, 1.4], cooldown: 1.2 });
const SHOT = attack('t_ai_shot', 'shot', { range: [2, 11], cooldown: 1.6, proj: 'enemy_bolt', dtype: 'shadow' });

enemy('t_add', 'chaser', [attack('t_add_hit', 'melee_arc', { range: [0, 1.2] })], { hp: 20, speed: 4.5 });
const DEFS: Record<AiArchetype, string> = {
  chaser: enemy('t_chaser', 'chaser', [MELEE]).id,
  charger: enemy('t_charger', 'charger', [attack('t_charger_run', 'charge', { range: [4, 11], cooldown: 4, windup: 0.7, params: { length: 11, speed: 14, wallStun: 1 } }), MELEE]).id,
  kiter: enemy('t_kiter', 'kiter', [SHOT]).id,
  caster: enemy('t_caster', 'caster', [attack('t_caster_aoe', 'ground_aoe', { range: [2, 12], cooldown: 2.5, params: { radius: 2, delay: 0.8 }, dtype: 'shadow' })]).id,
  summoner: enemy('t_summoner', 'summoner', [attack('t_summoner_call', 'summon', { range: [0, 16], cooldown: 5, summon: 't_add', params: { count: 2, cap: 3, needsLos: 0 } }), SHOT]).id,
  assassin: enemy('t_assassin', 'assassin', [attack('t_assassin_port', 'teleport_strike', { range: [3, 10], cooldown: 5, windup: 0.6, params: { radius: 1.6, needsLos: 0 } }), MELEE], { speed: 5.4 }).id,
  guardian: enemy('t_guardian', 'guardian', [attack('t_guardian_hit', 'melee_arc', { range: [0, 1.6], cooldown: 1.6 })], { speed: 3.2, ccResist: 0.5 }).id,
  leaper: enemy('t_leaper', 'leaper', [attack('t_leaper_jump', 'leap', { range: [3, 7], cooldown: 4, params: { radius: 1.6, airTime: 0.45 } }), MELEE], { speed: 4.6 }).id,
  bomber: enemy('t_bomber', 'bomber', [attack('t_bomber_boom', 'slam', { range: [0, 1.4], cooldown: 3, windup: 0.9, params: { radius: 2.4, moveFactor: 0.9, suicide: 1 } })], { speed: 4.6 }).id,
  turret: enemy('t_turret', 'turret', [attack('t_turret_shot', 'shot', { range: [0, 14], cooldown: 1.5, proj: 'enemy_arrow' })], { speed: 0 }).id,
  burrower: enemy('t_burrower', 'burrower', [attack('t_burrower_emerge', 'slam', { range: [0, 3], cooldown: 2, windup: 0.7, params: { radius: 2.2, emerge: 1 } }), MELEE], { ai: { archetype: 'burrower', params: { surface: 3, startBurrowed: 1 } } }).id,
  support: enemy('t_support', 'support', [attack('t_support_heal', 'heal_allies', { range: [0, 30], cooldown: 2, params: { heal: 0.2, radius: 10, needsLos: 0 } }), MELEE]).id,
  boss: bossDef({
    ...enemy('t_boss_base', 'boss', []),
    id: 't_boss',
    category: 'boss',
    hp: 4000,
    radius: 1,
    speed: 3.4,
    attacks: [attack('t_boss_hit', 'melee_arc', { range: [0, 2.4], cooldown: 2 }), attack('t_boss_shot', 'shot', { range: [3, 12], cooldown: 3, proj: 'enemy_bolt' })],
    title: 'Testboss',
    phases: [{ name: 'Eins', hpBelow: 1, attacks: ['t_boss_hit', 't_boss_shot'] }],
    arena: 'none',
    trophy: 'x',
    lore: '',
  } as BossDef).id,
};

/** The player patrols behind the dividing wall; the enemy starts on the other side. */
function hunt(archetype: AiArchetype, seconds: number): { rec: Recorder; attacks: number; firstAttack: number; minDist: number; closeShare: number; hits: number; alive: boolean; adds: number } {
  const sim = mkRoom([loadout('vernichter')], obstacleRoom());
  const w = sim.world;
  const p = sturdy(sim, 0);
  put(sim, 0, 26, 5);
  // the turret cannot walk: it stands where the patrol passes
  const e = archetype === 'turret' ? spawn(w, DEFS[archetype], 30, 9) : spawn(w, DEFS[archetype], 6, 6);
  const rec = new Recorder(sim);
  const way = [
    { x: 26, y: 5 },
    { x: 30, y: 11 },
    { x: 24, y: 12 },
  ];
  let leg = 0;
  let first = -1;
  let minDist = Infinity;
  let ticks = 0;
  let close = 0;
  rec.run(seconds, () => {
    if (walkTo(sim, 0, way[leg].x, way[leg].y, 0.35)) leg = (leg + 1) % way.length;
    const b = e.ai ? brainOf(e.ai) : null;
    if (first < 0 && b && b.attacks > 0) first = sim.time;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (e.alive) minDist = Math.min(minDist, d);
    ticks++;
    if (d < 2.5) close++;
  });
  const b = e.ai ? brainOf(e.ai) : null;
  const hits = rec.damage.filter((d) => d.target === p.id).length;
  let adds = 0;
  for (const a of w.actors) if (a.alive && a.spawnedBy === e.id) adds++;
  return { rec, attacks: b ? b.attacks : 0, firstAttack: first, minDist, closeShare: close / ticks, hits, alive: e.alive, adds };
}

describe('library archetypes hunt a moving target around obstacles', () => {
  const melee: AiArchetype[] = ['chaser', 'charger', 'guardian', 'leaper', 'assassin', 'burrower', 'support', 'boss'];
  for (const arch of melee) {
    it(`${arch}: reaches the target and keeps attacking`, () => {
      const r = hunt(arch, 30);
      expect(r.firstAttack).toBeGreaterThan(0);
      expect(r.firstAttack).toBeLessThan(20);
      expect(r.attacks).toBeGreaterThanOrEqual(3);
      expect(r.minDist).toBeLessThan(3.2);
      expect(r.hits).toBeGreaterThan(0);
      expect(r.rec.teles.some((t) => t.hostile)).toBe(true);
    });
  }
  for (const arch of ['kiter', 'caster', 'summoner', 'turret'] as AiArchetype[]) {
    it(`${arch}: gets into range and keeps attacking from a distance`, () => {
      const r = hunt(arch, 30);
      expect(r.firstAttack).toBeGreaterThan(0);
      expect(r.firstAttack).toBeLessThan(20);
      expect(r.attacks).toBeGreaterThanOrEqual(3);
      expect(r.hits).toBeGreaterThan(0);
      // ranged archetypes do not stay in melee (the patrol may brush past them behind a pillar)
      if (arch !== 'turret') expect(r.closeShare).toBeLessThan(0.1);
      if (arch === 'summoner') expect(r.adds).toBeGreaterThan(0);
    });
  }
  it('bomber: runs in, lights the fuse and blows itself up next to the target', () => {
    const r = hunt('bomber', 25);
    expect(r.firstAttack).toBeGreaterThan(0);
    expect(r.alive).toBe(false);
    expect(r.minDist).toBeLessThan(2.4);
    expect(r.rec.teles.some((t) => t.hostile && t.shape.k === 'circle')).toBe(true);
  });
});

describe('shared brain', () => {
  it('flow fields are shared and recomputed at most every 0.25 s; the flying variant crosses pits', () => {
    const sim = mkRoom([loadout('vernichter')], obstacleRoom());
    const w = sim.world;
    put(sim, 0, 26, 17.5);
    const ground = navField(w, 0, false)!;
    const air = navField(w, 0, true)!;
    // (21.5, 17.5) lies in the pit pool: unreachable on foot, a normal cell in the air
    expect(ground.distance(21.5, 17.5)).toBe(-1);
    expect(air.distance(21.5, 17.5)).toBeGreaterThan(0);
    expect(ground.distance(6, 6)).toBeGreaterThan(air.distance(6, 6) - 1);
    const before = ground.computes;
    for (let i = 0; i < 60; i++) {
      // the player keeps changing cells
      put(sim, 0, 24 + (i % 5), 17.5);
      sim.step();
      for (let k = 0; k < 20; k++) navField(w, 0, false);
    }
    expect(ground.computes - before).toBeLessThanOrEqual(5);
    expect(ground.computes - before).toBeGreaterThanOrEqual(3);
  });

  it('threat: sticks to whoever hurts it, taunting summons pull aggro, assassins prefer the weaker player', () => {
    const sim = mkRoom([loadout('vernichter'), loadout('arkanistin')], openRoom());
    const w = sim.world;
    const a = sturdy(sim, 0);
    const b = sturdy(sim, 1);
    put(sim, 0, 15, 15);
    put(sim, 1, 24.5, 15);
    const e = spawn(w, DEFS.chaser, 19, 15, { hpMul: 1000 });
    for (let i = 0; i < 40; i++) sim.step();
    expect(e.ai!.targetId).toBe(a.id); // nearer
    // the far player deals the damage: threat outweighs the distance
    for (let i = 0; i < 60; i++) {
      dealDamage(w, b, e, e.maxHp * 0.01, 0, HF.NoCrit, null, null);
      sim.step();
    }
    expect(e.ai!.targetId).toBe(b.id);
    // assassin: equal distance, player 0 is badly hurt → it goes for player 0
    const s = spawn(w, DEFS.assassin, 20, 22);
    put(sim, 0, 14, 22);
    put(sim, 1, 26, 22);
    a.hp = a.maxHp * 0.2;
    for (let i = 0; i < 40; i++) sim.step();
    expect(s.ai!.targetId).toBe(a.id);
  });

  it('respects stealth, blind and fear; staggers on heavy hits only where ccResist allows', () => {
    const sim = mkRoom([loadout('vernichter')], openRoom());
    const w = sim.world;
    const p = sturdy(sim, 0);
    put(sim, 0, 12, 15);
    const e = spawn(w, DEFS.chaser, 22, 15, { hpMul: 50 });
    const tough = spawn(w, DEFS.guardian, 22, 18, { hpMul: 50 });
    for (let i = 0; i < 30; i++) sim.step();
    expect(e.ai!.targetId).toBe(p.id);
    // stealth: the hunter loses its prey
    applyStatusId(w, p, 'stealth', 1, 3);
    for (let i = 0; i < 60; i++) sim.step();
    expect(e.ai!.targetId).toBe(0);
    for (let i = 0; i < 180; i++) sim.step();
    expect(e.ai!.targetId).toBe(p.id);
    // fear: runs away instead of closing in
    const d0 = Math.hypot(e.x - p.x, e.y - p.y);
    e.fearX = p.x;
    e.fearY = p.y;
    applyStatusId(w, e, 'fear', 1, 1.5, p);
    for (let i = 0; i < 60; i++) sim.step();
    expect(Math.hypot(e.x - p.x, e.y - p.y)).toBeGreaterThan(d0);
    // heavy hit: the chaser staggers (its windup is cancelled), the guardian (ccResist 0.5) does not
    for (let i = 0; i < 400 && e.ai!.state !== 1; i++) sim.step();
    expect(e.ai!.state).toBe(1);
    dealDamage(w, p, e, e.maxHp * 0.3, 0, HF.NoCrit | HF.True, null, null);
    expect(e.ai!.state).toBe(0);
    expect(brainOf(e.ai!)!.staggerUntil).toBeGreaterThan(sim.time);
    dealDamage(w, p, tough, tough.maxHp * 0.3, 0, HF.NoCrit | HF.True, null, null);
    expect(brainOf(tough.ai!)!.staggerUntil).toBeLessThan(sim.time);
  });

  it('blinded enemies only notice what is close; leashed enemies return to their post', () => {
    const sim = mkRoom([loadout('vernichter')], openRoom(60, 20));
    const w = sim.world;
    sturdy(sim, 0);
    put(sim, 0, 50, 10);
    enemy('t_leashed', 'chaser', [attack('t_leashed_hit', 'melee_arc', { range: [0, 1.4] })], { ai: { archetype: 'chaser', params: { aggro: 30, leash: 8 } } });
    const e = spawn(w, 't_leashed', 30, 10);
    applyStatusId(w, e, 'blind', 1, 2);
    for (let i = 0; i < 60; i++) sim.step();
    expect(e.ai!.targetId).toBe(0); // 20 m away, blind: aggro 30 × 0.35
    for (let i = 0; i < 600; i++) sim.step();
    // it noticed the player once the blindness wore off, but the leash holds it near its post
    expect(Math.hypot(e.x - 30, e.y - 10)).toBeLessThan(9.5);
  });

  it('guardian: hits from the front are reduced, hits in the back are not', () => {
    const sim = mkRoom([loadout('vernichter')], openRoom());
    const w = sim.world;
    const p = sturdy(sim, 0);
    const g = spawn(w, DEFS.guardian, 20, 15, { hpMul: 1000, noAi: true });
    g.facing = Math.PI; // looks west
    put(sim, 0, 16, 15);
    const front = dealDamage(w, p, g, 100, 0, HF.NoCrit | HF.Unavoidable, null, null);
    put(sim, 0, 24, 15);
    const back = dealDamage(w, p, g, 100, 0, HF.NoCrit | HF.Unavoidable, null, null);
    expect(front).toBeCloseTo(back * 0.3, 3);
  });

  it('burrower: untargetable below ground, announces where it surfaces and is hittable again', () => {
    const sim = mkRoom([loadout('vernichter')], openRoom());
    const w = sim.world;
    sturdy(sim, 0);
    put(sim, 0, 12, 15);
    const e = spawn(w, DEFS.burrower, 24, 15);
    const rec = new Recorder(sim);
    let under = 0;
    rec.run(1, () => {
      if (isBurrowed(e)) under++;
    });
    expect(under).toBeGreaterThan(20);
    expect(e.targetable).toBe(false);
    expect(e.flags & EntFlag.Burrowed).toBeTruthy();
    rec.run(6);
    expect(isBurrowed(e) && e.targetable).toBe(false);
    expect(rec.teles.some((t) => t.hostile && t.shape.k === 'circle')).toBe(true);
    expect(rec.damage.length).toBeGreaterThan(0);
  });

  it('support: heals a wounded ally and keeps away from the player', () => {
    const sim = mkRoom([loadout('vernichter')], openRoom());
    const w = sim.world;
    const p = sturdy(sim, 0);
    put(sim, 0, 10, 15);
    const ally = spawn(w, DEFS.guardian, 16, 15, { hpMul: 100 });
    ally.hp = ally.maxHp * 0.4;
    const s = spawn(w, DEFS.support, 19, 15);
    const rec = new Recorder(sim);
    rec.run(6);
    expect(rec.events.some((ev) => ev.t === 'heal' && ev.target === ally.id)).toBe(true);
    expect(Math.hypot(s.x - p.x, s.y - p.y)).toBeGreaterThan(5);
  });

  it('support: two healers alone do not hide behind each other, they attack', () => {
    const sim = mkRoom([loadout('vernichter')], openRoom());
    const w = sim.world;
    const p = sturdy(sim, 0);
    put(sim, 0, 10, 15);
    spawn(w, DEFS.support, 17, 14);
    spawn(w, DEFS.support, 17, 16);
    const rec = new Recorder(sim);
    rec.run(10);
    expect(rec.damage.some((d) => d.target === p.id)).toBe(true);
  });

  it('leaper: while the leap recharges it walks round a wall instead of circling out of sight', () => {
    const l = openRoom();
    // long enough to cut the whole near half of the orbit: a circling leaper only bounces off its ends
    for (let y = 6; y <= 24; y++) l.tiles[y * l.w + 13] = Tile.Wall;
    const sim = mkRoom([loadout('vernichter')], l);
    const w = sim.world;
    sturdy(sim, 0);
    put(sim, 0, 11.5, 15);
    const e = spawn(w, DEFS.leaper, 16.5, 15);
    let seen = false;
    for (let k = 0; k < 60 * 12 && !seen; k++) {
      e.ai!.cds[0] = 1; // almost ready, never quite
      sim.step();
      seen = hasLos(w, e.x, e.y, 11.5, 15);
    }
    expect(seen).toBe(true);
  });
});
