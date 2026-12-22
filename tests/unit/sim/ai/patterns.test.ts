import { describe, expect, it } from 'vitest';
import type { EnemyAttackDef } from '../../../../src/data/types';
import { EntFlag } from '../../../../src/sim/api';
import { brainOf, initBrain } from '../../../../src/sim/ai/brain';
import { getAttackPattern, registerAiArchetype } from '../../../../src/sim/enemies/ai';
import { aiDamaged } from '../../../../src/sim/ai/brain';
import { pickAttack } from '../../../../src/sim/ai/select';
import { applyStatusId, hasStatus } from '../../../../src/sim/combat/status';
import { S } from '../../../../src/sim/core/stats';
import type { Actor } from '../../../../src/sim/core/entities';
import { Recorder, attack, enemy, loadout, mkRoom, openRoom, probe, put, spawn, sturdy } from './kit';
import { DB } from './kit';
import { Tile } from '../../../../src/sim/api';
import { fillRect } from '../../../../src/sim/world/grid';

// Stands still, always targets player 0 and repeats its first attack whenever it is ready.
registerAiArchetype('t_stand' as never, {
  init(c) {
    initBrain(c);
  },
  pickTarget(c) {
    return c.w.playerActor(0);
  },
  onDamaged: aiDamaged,
  think(c) {
    if (c.target) pickAttack(c);
  },
});

if (!DB.zones.has('t_puddle')) {
  DB.zones.add({ id: 't_puddle', shape: 'circle', radius: 1.3, duration: 4, tickInterval: 0.5, tags: [], visual: 'x' });
  DB.zones.add({ id: 't_mine', shape: 'circle', radius: 1.1, duration: 10, tickInterval: 0.1, tags: [], visual: 'x' });
  DB.projectiles.add({ id: 't_slow_bolt', speed: 7, radius: 0.3, lifetime: 1.6, pierce: 0, visual: 'x' });
}

interface Case {
  name: string;
  atk: Partial<EnemyAttackDef> & { pattern: string };
  /** Distance of the (standing) target. */
  dist: number;
  seconds?: number;
  /** Extra tolerance on top of the victim's radius (projectile radius etc.). */
  pad?: number;
  speed?: number;
  moving?: boolean;
}

const CASES: Case[] = [
  { name: 'melee_arc', atk: { pattern: 'melee_arc', range: [0, 2], params: { radius: 2.4, arc: 110 } }, dist: 1.6 },
  { name: 'melee_arc (lunge, 3 hits)', atk: { pattern: 'melee_arc', range: [0, 3.5], params: { radius: 2, arc: 100, hits: 3, hitDelay: 0.5, lunge: 1.2 } }, dist: 3 },
  { name: 'thrust', atk: { pattern: 'thrust', range: [0, 5], params: { length: 5, width: 1.2, lunge: 1 } }, dist: 3.5 },
  { name: 'slam', atk: { pattern: 'slam', range: [0, 3], params: { radius: 3.2 } }, dist: 2 },
  { name: 'slam (ring with safe centre)', atk: { pattern: 'slam', range: [0, 6], params: { radius: 5, inner: 2 } }, dist: 3.5 },
  { name: 'sweep', atk: { pattern: 'sweep', range: [0, 4], params: { radius: 3.5, arc: 180, sweepTime: 0.5 } }, dist: 2.5 },
  { name: 'line', atk: { pattern: 'line', range: [0, 12], params: { length: 7, width: 1.4, delay: 0.8, waves: 2, rotateEach: 60 } }, dist: 6, seconds: 6 },
  { name: 'cross', atk: { pattern: 'cross', range: [0, 12], params: { length: 7, width: 1.4, delay: 0.8 } }, dist: 6, seconds: 6 },
  { name: 'ground_aoe', atk: { pattern: 'ground_aoe', range: [0, 12], params: { count: 4, radius: 2, delay: 0.8, stagger: 0.3, spread: 4 } }, dist: 7, seconds: 6 },
  { name: 'ground_aoe (per player)', atk: { pattern: 'ground_aoe', range: [0, 12], params: { perTarget: 2, radius: 2, stagger: 0.3 } }, dist: 7, seconds: 6 },
  { name: 'wave (ring)', atk: { pattern: 'wave', range: [0, 12], params: { radius: 9, speed: 8, gaps: 2, gapDeg: 60 } }, dist: 5, seconds: 6 },
  { name: 'wave (line)', atk: { pattern: 'wave', range: [0, 12], params: { length: 10, width: 6, speed: 8, gaps: 1, gapWidth: 1.5, count: 2 } }, dist: 5, seconds: 7 },
  { name: 'trail', atk: { pattern: 'trail', range: [0, 12], zone: 't_puddle', cooldown: 6, params: { duration: 2.5, interval: 1, zoneDmg: 0.5 } }, dist: 8, seconds: 8, speed: 4 },
  { name: 'mine', atk: { pattern: 'mine', range: [0, 12], zone: 't_mine', cooldown: 6, params: { count: 1, atTarget: 1, radius: 2, armTime: 1, fuse: 0.5 } }, dist: 5, seconds: 6 },
  { name: 'mark_target', atk: { pattern: 'mark_target', range: [0, 12], cooldown: 5, params: { delay: 2, lockTime: 0.6, radius: 2.4 } }, dist: 6, seconds: 7 },
  { name: 'pull (hook)', atk: { pattern: 'pull', range: [0, 9], params: { length: 9, width: 1.4, pullTo: 2 } }, dist: 7 },
  { name: 'pull (vortex)', atk: { pattern: 'pull', range: [0, 9], cooldown: 5, params: { radius: 8, duration: 2, pullSpeed: 2, endRadius: 8, tick: 0.5 } }, dist: 6, seconds: 6 },
  { name: 'push', atk: { pattern: 'push', range: [0, 4], params: { radius: 4, angle: 120, force: 12 } }, dist: 2.5 },
  { name: 'shot', atk: { pattern: 'shot', range: [0, 12], proj: 'enemy_bolt' }, dist: 8, pad: 0.3 },
  { name: 'shot (moving target, lead)', atk: { pattern: 'shot', range: [0, 14], proj: 'enemy_bolt', params: { lead: 0.5, lockTime: 0.3 } }, dist: 8, pad: 0.3, moving: true, seconds: 8 },
  { name: 'spread', atk: { pattern: 'spread', range: [0, 12], proj: 'enemy_bolt', params: { count: 5, spreadDeg: 60 } }, dist: 6, pad: 0.3 },
  { name: 'burst', atk: { pattern: 'burst', range: [0, 12], proj: 'enemy_arrow', params: { count: 4, interval: 0.25, jitter: 5 } }, dist: 7, pad: 0.3, moving: true, seconds: 7 },
  { name: 'ring (projectiles)', atk: { pattern: 'ring', range: [0, 12], proj: 't_slow_bolt', params: { count: 14, gaps: 2, gapDeg: 50, rings: 2, rotateEach: 30 } }, dist: 6, pad: 0.35, seconds: 7 },
  { name: 'ring (shock ring)', atk: { pattern: 'ring', range: [0, 12], params: { inner: 1, radius: 9, speed: 8 } }, dist: 6, seconds: 6 },
  { name: 'spiral', atk: { pattern: 'spiral', range: [0, 12], proj: 't_slow_bolt', cooldown: 5, params: { arms: 3, count: 12, interval: 0.15, turnDeg: 14 } }, dist: 6, pad: 0.35, seconds: 8 },
  { name: 'mortar', atk: { pattern: 'mortar', range: [0, 14], proj: 'enemy_lob', params: { count: 4, radius: 2, airTime: 1, stagger: 0.3, spread: 4 } }, dist: 8, seconds: 7 },
  { name: 'beam (tracking)', atk: { pattern: 'beam', range: [0, 12], cooldown: 5, params: { length: 12, width: 1.2, duration: 2, tick: 0.25, turnRate: 60 } }, dist: 7, seconds: 8, moving: true },
  { name: 'beam (2 beams sweeping)', atk: { pattern: 'beam', range: [0, 12], cooldown: 5, params: { count: 2, length: 11, width: 1.2, duration: 2.5, tick: 0.25, sweepDeg: 140 } }, dist: 7, seconds: 8 },
  { name: 'breath', atk: { pattern: 'breath', range: [0, 7], cooldown: 4, params: { radius: 7, arc: 60, duration: 1.6, tick: 0.3, sweepDeg: 40 } }, dist: 4, seconds: 7 },
  { name: 'charge', atk: { pattern: 'charge', range: [0, 12], cooldown: 4, windup: 0.8, params: { length: 10, width: 1.8, speed: 14 } }, dist: 7, seconds: 7, speed: 4 },
  { name: 'leap', atk: { pattern: 'leap', range: [0, 8], cooldown: 3, params: { radius: 2, airTime: 0.5 } }, dist: 6, seconds: 6 },
  { name: 'teleport_strike', atk: { pattern: 'teleport_strike', range: [0, 12], cooldown: 4, windup: 0.6, params: { radius: 1.8, repeats: 2, repeatDelay: 0.6 } }, dist: 7, seconds: 7 },
  { name: 'tether', atk: { pattern: 'tether', range: [0, 8], cooldown: 6, params: { duration: 2, tick: 0.5, breakRange: 10 } }, dist: 6, seconds: 6 },
];

let serial = 0;
function runCase(cs: Case): { rec: Recorder; e: Actor; p: Actor; mine: number } {
  const id = `t_pat_${serial++}`;
  enemy(id, 't_stand', [attack(`${id}_atk`, cs.atk.pattern, { cooldown: 2.5, windup: 0.6, recover: 0.3, range: [0, 12], dtype: 'shadow', ...cs.atk, params: { needsLos: 0, ...(cs.atk.params ?? {}) } })], {
    speed: cs.speed ?? 0,
    hp: 100000,
    ccResist: 1,
    radius: 0.5,
  });
  const sim = mkRoom([loadout('vernichter')], openRoom(40, 30));
  const w = sim.world;
  const p = sturdy(sim, 0);
  put(sim, 0, 20 + cs.dist, 15, Math.PI);
  const e = spawn(w, id, 20, 15);
  // probes all over the room: whatever the attack touches is checked against the telegraphs
  for (let y = 4; y <= 26; y += 1.7) {
    for (let x = 6; x <= 34; x += 1.7) {
      if (Math.hypot(x - 20, y - 15) < 1.2 || Math.hypot(x - p.x, y - p.y) < 1) continue;
      probe(w, x, y);
    }
  }
  const rec = new Recorder(sim);
  let k = 0;
  rec.run(cs.seconds ?? 5, () => {
    if (!cs.moving) return;
    // the target walks up and down
    k++;
    const a = sim.world.players[0]!.actor;
    const dir = Math.floor(k / 90) % 2 === 0 ? 1 : -1;
    sim.setInput(0, { seq: k, mx: 0, my: dir * 0.5, buttons: 0, ax: 0, ay: 0 });
    void a;
  });
  return { rec, e, p, mine: e.id };
}

describe('attack patterns: telegraph first, damage only inside the telegraphed shape', () => {
  for (const cs of CASES) {
    it(cs.name, () => {
      expect(getAttackPattern(cs.atk.pattern)).toBeDefined();
      const { rec, e } = runCase(cs);
      const mine = rec.damage.filter((d) => d.source === e.id);
      const hostile = rec.teles.filter((t) => t.hostile);
      expect(hostile.length).toBeGreaterThan(0);
      expect(mine.length).toBeGreaterThan(0);
      // nothing lands before the first announcement had time to be read
      expect(mine[0].t).toBeGreaterThan(hostile[0].t + 0.3);
      const pad = 0.45 + 0.35 + (cs.pad ?? 0);
      const outside = mine.filter((d) => !rec.announced(d, pad));
      expect(outside.map((d) => `${d.x.toFixed(1)},${d.y.toFixed(1)}@${d.t.toFixed(2)}`)).toEqual([]);
    });
  }

  it('the library covers every required pattern id', () => {
    const required = [
      'melee_arc', 'thrust', 'slam', 'ground_aoe', 'charge', 'leap', 'shot', 'spread', 'burst', 'ring', 'spiral', 'mortar', 'beam', 'breath', 'wave', 'trail',
      'pull', 'push', 'teleport_strike', 'summon', 'heal_allies', 'buff_allies', 'shield_allies', 'mine', 'trap', 'tether', 'mark_target', 'cross', 'line', 'sweep', 'enrage',
    ];
    for (const id of required) expect(getAttackPattern(id), id).toBeDefined();
  });
});

describe('attack patterns: specific behaviour', () => {
  it('safe spots are safe: ring-slam centre, wave gaps, dash i-frames through a shock ring', () => {
    // target inside the safe centre of a ring slam
    let r = runCase({ name: '', atk: { pattern: 'slam', params: { radius: 6, inner: 3 } }, dist: 1.6 });
    expect(r.rec.damage.some((d) => d.target === r.p.id)).toBe(false);
    expect(r.rec.damage.some((d) => d.source === r.e.id)).toBe(true);
    // the first gap of a radial wave is centred on the aim direction: the target stands in it
    r = runCase({ name: '', atk: { pattern: 'wave', params: { radius: 9, speed: 8, gaps: 1, gapDeg: 50 } }, dist: 5, seconds: 6 });
    expect(r.rec.damage.some((d) => d.target === r.p.id)).toBe(false);
    expect(r.rec.damage.some((d) => d.source === r.e.id)).toBe(true);
    // invulnerability (dash i-frames) at the moment the front arrives avoids the hit
    const id = `t_pat_${serial++}`;
    enemy(id, 't_stand', [attack(`${id}_atk`, 'wave', { range: [0, 12], cooldown: 9, windup: 0.6, params: { radius: 9, speed: 8, needsLos: 0 } })], { speed: 0, hp: 1e5 });
    const sim = mkRoom([loadout('vernichter')], openRoom());
    const p = sturdy(sim, 0);
    put(sim, 0, 25, 15);
    spawn(sim.world, id, 20, 15);
    const rec = new Recorder(sim);
    let fired = -1;
    rec.run(4, () => {
      // the front needs (5 m − radii) / 8 m/s ≈ 0.5 s from the cast to the target: dash through it
      if (fired < 0 && rec.events.some((ev) => ev.t === 'vfx' && ev.fx.startsWith('wave_'))) fired = sim.time;
      if (fired >= 0 && sim.time > fired + 0.3 && sim.time < fired + 0.8) p.invulnT = 0.1;
    });
    expect(fired).toBeGreaterThan(0);
    expect(rec.damage.some((d) => d.target === p.id)).toBe(false);
  });

  it('charge: crashes into walls and pillars when it misses, not when it hits; hard CC cancels telegraphs', () => {
    const id = `t_pat_${serial++}`;
    enemy(id, 't_stand', [attack(`${id}_atk`, 'charge', { range: [0, 14], cooldown: 6, windup: 0.8, params: { length: 14, width: 1.8, speed: 14, wallStun: 2, needsLos: 0 } })], { speed: 4, hp: 1e5 });
    // miss: the target steps aside during the windup, the wall is 6 m behind it
    let layout = openRoom(40, 30);
    fillRect(layout, 30, 5, 2, 20, Tile.Wall);
    let sim = mkRoom([loadout('vernichter')], layout);
    let p = sturdy(sim, 0);
    put(sim, 0, 26, 15);
    let e = spawn(sim.world, id, 16, 15);
    let rec = new Recorder(sim);
    // wait for the final lane (second telegraph: the aim is locked), then step aside
    const lockIn = (r: Recorder): void => {
      for (let i = 0; i < 240 && r.teles.length < 2; i++) r.run(1 / 60);
      expect(r.teles.length).toBe(2);
    };
    lockIn(rec);
    put(sim, 0, 26, 20);
    rec.run(1.5);
    expect(rec.damage.some((d) => d.target === p.id)).toBe(false);
    expect(brainOf(e.ai!)!.exposedUntil).toBeGreaterThan(sim.time);
    expect(e.x).toBeGreaterThan(27.5);
    expect(e.x).toBeLessThan(29.6);
    const x0 = e.x;
    rec.run(1);
    expect(e.x).toBeCloseTo(x0, 1); // dazed: it does not act
    // hit: the target stays in the lane → no daze even though the wall stops the run
    sim = mkRoom([loadout('vernichter')], layout);
    p = sturdy(sim, 0);
    put(sim, 0, 26, 15);
    e = spawn(sim.world, id, 16, 15);
    rec = new Recorder(sim);
    rec.run(3);
    expect(rec.damage.some((d) => d.target === p.id)).toBe(true);
    expect(brainOf(e.ai!)!.exposedUntil).toBeLessThan(sim.time);
    // pillar: same as a wall
    layout = openRoom(40, 30);
    layout.props.push({ def: 't_pillar', x: 29, y: 15, rot: 0, scale: 1, variant: 0, ent: 0 });
    sim = mkRoom([loadout('vernichter')], layout);
    sturdy(sim, 0);
    put(sim, 0, 26, 15);
    e = spawn(sim.world, id, 16, 15);
    rec = new Recorder(sim);
    lockIn(rec);
    put(sim, 0, 26, 21);
    rec.run(1.5);
    expect(brainOf(e.ai!)!.exposedUntil).toBeGreaterThan(sim.time);
    expect(e.x).toBeLessThan(28);
    // stun during a windup removes the telegraph and nothing happens
    sim = mkRoom([loadout('vernichter')], openRoom());
    p = sturdy(sim, 0);
    put(sim, 0, 26, 15);
    e = spawn(sim.world, id, 16, 15);
    rec = new Recorder(sim);
    for (let i = 0; i < 240 && rec.teles.length < 1; i++) rec.run(1 / 60);
    expect(rec.teles.length).toBe(1);
    applyStatusId(sim.world, e, 'stun', 1, 1.5);
    rec.run(1);
    expect(rec.events.some((ev) => ev.t === 'telegraphEnd')).toBe(true);
    expect(rec.damage.some((d) => d.target === p.id)).toBe(false);
    expect(e.x).toBeCloseTo(16, 0);
  });

  it('summon respects its cap and the co-op count; heal / buff / shield act on allies; enrage is one-off', () => {
    enemy('t_sup_add', 'chaser', [], { hp: 30, speed: 0 });
    const caster = `t_pat_${serial++}`;
    enemy(caster, 't_stand', [attack(`${caster}_atk`, 'summon', { range: [0, 30], cooldown: 1, windup: 0.3, summon: 't_sup_add', params: { count: 2, countCoop: 3, cap: 5, needsLos: 0 } })], { speed: 0, hp: 1e5 });
    let sim = mkRoom([loadout('vernichter'), loadout('arkanistin')], openRoom());
    sturdy(sim, 0);
    sturdy(sim, 1);
    put(sim, 0, 30, 15);
    put(sim, 1, 30, 17);
    let e = spawn(sim.world, caster, 12, 15, { level: 5 });
    let rec = new Recorder(sim);
    rec.run(1);
    const adds = (): Actor[] => sim.world.actors.filter((a) => a.alive && a.spawnedBy === e.id);
    expect(adds().length).toBe(3); // countCoop
    expect(adds()[0].level).toBe(5);
    expect(adds()[0].xp).toBeGreaterThan(0);
    expect(adds().reduce((n, a) => n + a.xp, 0)).toBeLessThanOrEqual(e.xp);
    rec.run(8);
    expect(adds().length).toBe(5); // cap

    // heal / shield / buff
    const healer = `t_pat_${serial++}`;
    enemy(healer, 't_stand', [attack(`${healer}_atk`, 'heal_allies', { range: [0, 30], cooldown: 1, windup: 0.2, params: { heal: 0.1, radius: 8, needsLos: 0 } })], { speed: 0 });
    const shielder = `t_pat_${serial++}`;
    enemy(shielder, 't_stand', [attack(`${shielder}_atk`, 'shield_allies', { range: [0, 30], cooldown: 4, windup: 0.2, params: { shieldPct: 0.2, radius: 8, duration: 5, needsLos: 0 } })], { speed: 0 });
    const buffer = `t_pat_${serial++}`;
    enemy(buffer, 't_stand', [attack(`${buffer}_atk`, 'buff_allies', { range: [0, 30], cooldown: 4, windup: 0.2, status: { id: 'haste', chance: 1, duration: 4 }, params: { radius: 8, needsLos: 0 } })], { speed: 0 });
    sim = mkRoom([loadout('vernichter')], openRoom());
    sturdy(sim, 0);
    put(sim, 0, 32, 15);
    const hurt = spawn(sim.world, 't_sup_add', 12, 15, { noAi: true, hpMul: 100 });
    hurt.hp = hurt.maxHp * 0.5;
    spawn(sim.world, healer, 10, 15);
    spawn(sim.world, shielder, 10, 17);
    spawn(sim.world, buffer, 10, 13);
    rec = new Recorder(sim);
    rec.run(1.5);
    expect(hurt.hp).toBeGreaterThan(hurt.maxHp * 0.55);
    expect(hurt.shield).toBeCloseTo(hurt.maxHp * 0.2, 0);
    expect(hasStatus(hurt, 'haste')).toBe(true);
    // a healthy pack: the healer has nothing to do
    hurt.hp = hurt.maxHp;
    const heals = rec.events.filter((ev) => ev.t === 'heal').length;
    rec.run(3);
    expect(rec.events.filter((ev) => ev.t === 'heal').length).toBe(heals);
    // an elite has nine times the hp and gets a much smaller share, or nobody could wear it down alone
    const elite = spawn(sim.world, 't_sup_add', 13, 15, { noAi: true, elite: true, hpMul: 100 });
    elite.hp = elite.maxHp * 0.5;
    rec.run(1.5);
    expect(elite.hp).toBeGreaterThan(elite.maxHp * 0.5);
    expect(elite.hp).toBeLessThan(elite.maxHp * 0.54);

    // enrage
    const rager = `t_pat_${serial++}`;
    enemy(rager, 't_stand', [attack(`${rager}_atk`, 'enrage', { range: [0, 30], cooldown: 0.5, windup: 0.2, dmg: 0, params: { dmgMul: 2, speedMul: 1.5, cdMul: 0.5, needsLos: 0 } })], { speed: 3, damage: 10 });
    sim = mkRoom([loadout('vernichter')], openRoom());
    sturdy(sim, 0);
    put(sim, 0, 30, 15);
    e = spawn(sim.world, rager, 12, 15);
    rec = new Recorder(sim);
    rec.run(3);
    const b = brainOf(e.ai!)!;
    expect(b.enraged).toBe(true);
    expect(b.attacks).toBe(1);
    expect(b.cdRate).toBeCloseTo(2);
    expect(e.flags & EntFlag.Enraged).toBeTruthy();
    expect(e.stats[S.weaponDamage] * (1 + e.statAdd[S.power]) * e.statMul[S.power]).toBeCloseTo(20);
  });

  it('phase and co-op parameter variants (<name>_p<n>, <name>Coop) are applied', () => {
    const id = `t_pat_${serial++}`;
    enemy(id, 't_stand', [attack(`${id}_atk`, 'ground_aoe', { range: [0, 30], cooldown: 3, windup: 0.3, params: { count: 1, countCoop: 3, radius: 1.5, delay: 0.6, stagger: 0.05, needsLos: 0 } })], { speed: 0, hp: 1e5 });
    const solo = mkRoom([loadout('vernichter')], openRoom());
    sturdy(solo, 0);
    put(solo, 0, 26, 15);
    spawn(solo.world, id, 16, 15);
    let rec = new Recorder(solo);
    rec.run(1.2);
    expect(rec.teles.filter((t) => t.shape.k === 'circle' && t.shape.r === 1.5).length).toBe(1);
    const duo = mkRoom([loadout('vernichter'), loadout('arkanistin')], openRoom());
    sturdy(duo, 0);
    sturdy(duo, 1);
    put(duo, 0, 26, 15);
    put(duo, 1, 26, 18);
    spawn(duo.world, id, 16, 15);
    rec = new Recorder(duo);
    rec.run(1.2);
    expect(rec.teles.filter((t) => t.shape.k === 'circle' && t.shape.r === 1.5).length).toBe(3);
  });
});
