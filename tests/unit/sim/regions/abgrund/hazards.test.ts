/** Rules of the ground in the Abgrund: rim, gravity, time bubbles, rift fields, fading floor, echoes, brittle rims. */
import { describe, expect, it } from 'vitest';
import { Tile, type HazardInst, type RoomLayout } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { damageProp, dealDamage } from '../../../../../src/sim/combat/damage';
import { HF } from '../../../../../src/sim/combat/flags';
import { knockback } from '../../../../../src/sim/core/collision';
import type { Actor } from '../../../../../src/sim/core/entities';
import { startWave } from '../../../../../src/sim/ai/patterns/lib';
import { abRoom } from '../../../../../src/sim/regions/abgrund/room';
import { Recorder, loadout, mkRoom, openRoom, put, rimRoom, setInput, spawn, sturdy } from './kit';

function start(l: RoomLayout, players = 1): { sim: GameSimImpl; rec: Recorder; p: Actor } {
  const sim = mkRoom((['vernichter', 'arkanistin'] as const).slice(0, players).map((c) => loadout(c)), l, { level: 42, downed: 'coop' });
  for (let i = 0; i < players; i++) sturdy(sim, i);
  return { sim, rec: new Recorder(sim), p: sim.world.players[0]!.actor };
}
function add(l: RoomLayout, h: Partial<HazardInst>): RoomLayout {
  l.hazards.push({ id: l.hazards.length + 1, def: '', shape: 'circle', x: 20, y: 12, r: 0, ...h } as HazardInst);
  return l;
}
/** Something alive so that the room counts as a fight; it does nothing. */
function foe(sim: GameSimImpl, x = 5, y = 5, id = 'ab_leerenklinge'): Actor {
  const e = spawn(sim.world, id, x, y);
  e.noAi = true;
  return e;
}
const tileAt = (sim: GameSimImpl, a: Actor): number => sim.world.layout.tiles[Math.floor(a.y) * sim.world.layout.w + Math.floor(a.x)];

describe('hz_void_edge', () => {
  it('walking ends at the rim', () => {
    const { sim, rec, p } = start(rimRoom());
    put(sim, 0, 20, 12);
    rec.run(3, () => setInput(sim, 0, 1, 0));
    expect(p.x).toBeLessThan(24);
    expect(rec.damage).toEqual([]);
  });
  it('a push carries a player over it: 15 % health, back on firm ground, a moment untouchable', () => {
    const { sim, rec, p } = start(rimRoom());
    put(sim, 0, 18, 12);
    rec.run(0.5);
    put(sim, 0, 23, 12);
    knockback(p, 20, 12, 40);
    rec.run(0.6);
    expect(rec.damage.length).toBe(1);
    expect(rec.damage[0].amount / p.maxHp).toBeCloseTo(0.15, 2);
    expect(p.x).toBeLessThan(22.1);
    expect(tileAt(sim, p)).toBe(Tile.Floor);
    expect(p.invulnT).toBeGreaterThan(1);
  });
  it('a fall never takes the last point', () => {
    const { sim, rec, p } = start(rimRoom());
    put(sim, 0, 23, 12);
    p.hp = 5;
    knockback(p, 20, 12, 40);
    rec.run(0.6);
    expect(p.hp).toBeGreaterThanOrEqual(1);
    expect(sim.world.players[0]!.up).toBe(true);
  });
  it('enemies are gone, elites come back hurt, wardens stay', () => {
    const { sim, rec, p } = start(rimRoom());
    put(sim, 0, 10, 12);
    const plain = foe(sim, 23, 6);
    const elite = foe(sim, 23, 12);
    elite.elite = true;
    const warden = foe(sim, 22, 18, 'ab_mb_risswandler');
    dealDamage(sim.world, p, plain, 1, 0, HF.NoCrit, null, null);
    for (const e of [plain, elite, warden]) {
      e.kbFactor = 1;
      e.staggerT = 1; // elites and wardens only move while they stagger
      knockback(e, e.x - 3, e.y, 45);
    }
    rec.run(0.8);
    expect(plain.alive).toBe(false);
    expect(rec.events.some((e) => e.t === 'progress' && e.ev.p === 'kill' && e.ev.enemy === 'ab_leerenklinge')).toBe(true);
    expect(elite.alive).toBe(true);
    // (35 %, a little more because it staggers)
    expect(elite.hp / elite.maxHp).toBeGreaterThan(0.5);
    expect(elite.hp / elite.maxHp).toBeLessThan(0.7);
    expect(tileAt(sim, elite)).toBe(Tile.Floor);
    expect([warden.alive, warden.hp]).toEqual([true, warden.maxHp]);
  });
  it('pickups never lie in the void', () => {
    const { sim, rec } = start(rimRoom());
    put(sim, 0, 5, 12);
    const k = sim.world.spawnPickup();
    k.x = 27;
    k.y = 12;
    rec.run(0.1);
    expect(sim.world.layout.tiles[Math.floor(k.y) * sim.world.layout.w + Math.floor(k.x)]).toBe(Tile.Floor);
  });
});

describe('hz_gravity_shift', () => {
  const room = (): RoomLayout => add(rimRoom(), { def: 'hz_gravity_shift', x: 20, y: 12, r: 20 });
  it('warns for three seconds, pulls for six, everybody but the heavy ones', () => {
    const { sim, rec, p } = start(room());
    const e = foe(sim, 6, 6);
    const r = abRoom(sim.world);
    put(sim, 0, 10, 12);
    let on = 0;
    let warn = 0;
    let from = { x: 0, y: 0, ex: 0, ey: 0 };
    let moved = 0;
    let both = 0;
    rec.run(22, () => {
      if (r.gPhase === 1) warn++;
      if (r.gPhase === 2) {
        if (on === 0) from = { x: p.x, y: p.y, ex: e.x, ey: e.y };
        on++;
        if (on === 60) {
          moved = Math.hypot(p.x - from.x, p.y - from.y);
          both = Math.hypot(e.x - from.ex, e.y - from.ey);
        }
      } else put(sim, 0, 10, 12);
    });
    expect(warn / 60).toBeCloseTo(3, 0);
    expect(on / 60).toBeCloseTo(6, 0);
    expect(moved).toBeGreaterThan(1.5);
    expect(both).toBeGreaterThan(1);
    expect(rec.events.some((v) => v.t === 'env' && v.change === 'ab_gravity_warn')).toBe(true);
  });
  it('who only stands there is dragged over the rim, who walks against it is not', () => {
    for (const walk of [false, true]) {
      const { sim, rec, p } = start(room());
      foe(sim);
      const r = abRoom(sim.world);
      put(sim, 0, 21, 12);
      rec.run(20, () => {
        if (r.gPhase === 1) r.gDir = 0;
        if (r.gPhase !== 2) put(sim, 0, 21, 12);
        setInput(sim, 0, walk && r.gPhase === 2 && p.x > 19 ? -1 : 0, 0);
      });
      expect(rec.damage.length > 0, walk ? 'walking' : 'standing').toBe(!walk);
    }
  });
  it('a broken pylon ends the pull', () => {
    const l = room();
    l.props.push({ def: 'ab_gravity_pylon', x: 12, y: 8, rot: 0, scale: 1, variant: 0, ent: 0 });
    const { sim, rec, p } = start(l);
    foe(sim);
    put(sim, 0, 10, 12);
    const r = abRoom(sim.world);
    rec.run(16, () => {
      if (r.gPhase === 2 && r.gT < 5) damageProp(sim.world, sim.world.props.find((q) => q.active && q.id === l.props[0].ent)!, 1e6, p);
    });
    expect(r.gPhase).toBe(0);
    expect(r.gSuppressedUntil).toBeGreaterThan(sim.time);
  });
});

describe('hz_distortion', () => {
  const run = (phase: number | null): { walk: number; cd: number; foe: number } => {
    const l = openRoom(40, 24);
    if (phase !== null) add(l, { def: 'hz_distortion', x: 20, y: 12, r: 5, phase });
    const { sim, rec, p } = start(l);
    const e = foe(sim, 20, 10);
    put(sim, 0, 17, 12);
    rec.run(0.6);
    const s = sim.world.players[0]!.slots[1];
    s.charges = 0;
    s.cd = 5;
    e.ai!.cds[0] = 5;
    const x = p.x;
    rec.run(0.5, () => setInput(sim, 0, 1, 0));
    return { walk: p.x - x, cd: 5 - s.cd, foe: 5 - e.ai!.cds[0] };
  };
  it('slow bubble: half of everything, fast bubble: a third more', () => {
    const plain = run(null);
    const slow = run(0);
    const fast = run(1);
    expect(slow.walk / plain.walk).toBeGreaterThan(0.4);
    expect(slow.walk / plain.walk).toBeLessThan(0.65);
    expect(fast.walk / plain.walk).toBeGreaterThan(1.15);
    expect(slow.cd / plain.cd).toBeCloseTo(0.5, 1);
    expect(fast.cd / plain.cd).toBeCloseTo(1.3, 1);
  });
});

describe('hz_teleport_field', () => {
  it('two fields with the same glyph belong together; afterwards the pair rests', () => {
    const l = add(add(openRoom(40, 24), { def: 'hz_teleport_field', x: 10, y: 12, r: 1.2, phase: 0 }), { def: 'hz_teleport_field', x: 30, y: 12, r: 1.2, phase: 0 });
    const { sim, rec, p } = start(l);
    put(sim, 0, 10, 12);
    rec.run(0.1);
    expect(p.x).toBeGreaterThan(28);
    rec.run(0.5);
    expect(p.x).toBeGreaterThan(28);
  });
});

describe('hz_shifting_arena', () => {
  it('contour for two seconds, then a gap, then floor again; who stays falls', () => {
    const l = add(openRoom(40, 24), { def: 'hz_void_edge', shape: 'rect', h: 0 });
    add(l, { def: 'hz_shifting_arena', shape: 'rect', x: 20, y: 12, r: 2.5, h: 2.5, phase: 0 });
    const { sim, rec, p } = start(l);
    foe(sim);
    put(sim, 0, 20, 12);
    const at = 12 * l.w + 20;
    let warned = -1;
    let gone = -1;
    let back = -1;
    rec.run(32, () => {
      if (warned < 0 && rec.events.some((e) => (e.t === 'hazard' && e.state === 'warn') || (e.t === 'telegraph' && e.style === 'hazard'))) warned = sim.time;
      if (gone < 0 && l.tiles[at] === Tile.Pit) gone = sim.time;
      if (gone > 0 && back < 0 && l.tiles[at] !== Tile.Pit) back = sim.time;
    });
    expect(warned).toBeGreaterThan(0);
    expect(gone - warned).toBeGreaterThan(1.8);
    expect(back - gone).toBeGreaterThan(5.5);
    expect(back - gone).toBeLessThan(11.5);
    expect(rec.damage.length).toBe(1);
    expect(p.alive).toBe(true);
  });
});

describe('hz_echo_zone', () => {
  it('a blow struck inside strikes the same place again with half the damage, one from outside does not', () => {
    const l = add(openRoom(40, 24), { def: 'hz_echo_zone', x: 20, y: 12, r: 4 });
    for (const inside of [true, false]) {
      const { sim, rec, p } = start({ ...l, tiles: l.tiles.slice(), hazards: l.hazards.slice() });
      const e = foe(sim, 21, 12);
      e.maxHp = e.hp = 1e6;
      put(sim, 0, inside ? 19 : 10, 12);
      rec.run(0.1);
      const hp = e.hp;
      dealDamage(sim.world, p, e, 1000, 0, HF.NoCrit | HF.True, null, null);
      const first = hp - e.hp;
      rec.run(1.3);
      expect(hp - e.hp).toBeCloseTo(first, 0);
      rec.run(0.5);
      expect((hp - e.hp - first) / first).toBeCloseTo(inside ? 0.5 : 0, 1);
    }
  });
});

describe('brittle rim', () => {
  it('breaks under the feet of who stays on it', () => {
    const l = rimRoom();
    for (let y = 10; y < 14; y++) for (let x = 20; x < 24; x++) l.tiles[y * l.w + x] = Tile.Cracked;
    const { sim, rec, p } = start(l);
    put(sim, 0, 22, 12);
    rec.run(2);
    expect(rec.damage.length).toBeGreaterThanOrEqual(1);
    expect(tileAt(sim, p)).toBe(Tile.Floor);
  });
});

describe('shock fronts (shared pattern library)', () => {
  it('a front hits everybody once, even who runs along with it', () => {
    const { sim, rec, p } = start(openRoom(44, 30));
    const e = foe(sim, 10, 15, 'boss_stimme_der_leere');
    put(sim, 0, 13, 15);
    const atk = { ...e.enemyDef!.attacks[0], params: {}, status: undefined };
    startWave({ w: sim.world, e, def: e.enemyDef!, atk, ai: e.ai!, dt: 1 / 60, target: p, amount: 100, p: (_n, d = 0) => d }, 10, 15, 1.2, 28, 7);
    rec.run(4, () => setInput(sim, 0, 1, 0));
    expect(rec.damage.filter((v) => v.target === p.id).length).toBe(1);
  });
});
