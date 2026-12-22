/**
 * Soak: 20 simulated minutes of random inputs and commands from two players across every scene change
 * (hub → expedition → hub → training → benchmark → hub → expedition), with a player leaving, joining, dropping the
 * connection and pausing. No exception, no NaN, no leaking entity, event or vote.
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PlayerCommand, SimEvent } from '../../src/sim/api';
import { createSnapshot } from '../../src/sim/api';
import type { GameSimImpl } from '../../src/sim/sim';
import { Rng } from '../../src/shared/rng';
import { loadout, mkSim, SETUP, type ExpeditionScene } from '../unit/sim/expedition/kit';

const TICKS_PER_MINUTE = 60 * 60;

interface Peaks {
  actors: number;
  projectiles: number;
  zones: number;
  pickups: number;
  interactables: number;
  props: number;
  delayed: number;
  watchers: number;
  events: number;
}
const COUNTED = ['actors', 'projectiles', 'zones', 'pickups', 'interactables', 'props', 'delayed'] as const;

const COMMANDS: ((r: Rng) => PlayerCommand)[] = [
  (r) => ({ c: 'cast', slot: r.int(0, 6), ax: r.range(-1, 1), ay: r.range(-1, 1), ground: r.next() < 0.3 }),
  () => ({ c: 'potion' }),
  () => ({ c: 'soulAct' }),
  () => ({ c: 'interact' }),
  () => ({ c: 'interact' }),
  (r) => ({ c: 'vote', choice: r.int(-1, 5) }),
  () => ({ c: 'dialogNext' }),
  () => ({ c: 'dialogNext' }),
  () => ({ c: 'skipCutscene' }),
  () => ({ c: 'cutsceneDone', id: 'nope' }),
  (r) => ({ c: 'shopBuy', offer: r.int(-1, 9) }),
  (r) => ({ c: 'boonPick', option: r.int(-1, 4) }),
  () => ({ c: 'boonReroll' }),
  (r) => ({ c: 'eventPick', option: r.int(-1, 4) }),
  (r) => ({ c: 'ready', ready: r.next() < 0.5 }),
  (r) => ({ c: 'ping', x: r.range(-5, 60), y: r.range(-5, 60) }),
  (r) => ({ c: 'training', action: (['spawn', 'clear', 'reset', 'toggleAi', 'godmode'] as const)[r.int(0, 4)], arg: r.next() < 0.5 ? 'fw_waldwolf' : undefined }),
];

class Monkey {
  readonly peaks: Peaks = { actors: 0, projectiles: 0, zones: 0, pickups: 0, interactables: 0, props: 0, delayed: 0, watchers: 0, events: 0 };
  readonly seen: string[] = [];
  readonly rooms = new Set<number>();
  private readonly rng: Rng;
  private readonly heading = [0, 0];
  private readonly buf: SimEvent[] = [];
  private readonly snap = createSnapshot();
  private seq = 0;
  private tick = 0;

  constructor(
    readonly sim: GameSimImpl,
    seed: number,
  ) {
    this.rng = new Rng(seed);
  }

  minutes(n: number): void {
    for (let k = 0; k < n * TICKS_PER_MINUTE; k++) this.step();
  }

  private step(): void {
    const { sim, rng } = this;
    const w = sim.world;
    this.tick++;
    for (let i = 0; i < 2; i++) {
      if (this.tick % 25 === i) this.heading[i] = rng.range(0, Math.PI * 2);
      const mag = rng.next() < 0.9 ? 1 : 0;
      // two random walkers hardly ever meet in one doorway: with the doors open they mostly head for the first one
      const door = sim.run.phase === 'choice' && this.tick % 600 < 450 ? (w.scene as Partial<ExpeditionScene>).rt?.exits[0] : undefined;
      const me = w.players[i]?.actor;
      if (door && me) this.heading[i] = Math.atan2(door.y - me.y, door.x - me.x);
      sim.setInput(i, { seq: ++this.seq, mx: Math.cos(this.heading[i]) * mag, my: Math.sin(this.heading[i]) * mag, buttons: rng.int(0, 511), ax: rng.range(-1, 1), ay: rng.range(-1, 1) });
      if (rng.next() < 0.08) sim.command(i, COMMANDS[rng.int(0, COMMANDS.length - 1)](rng));
    }
    // now and then somebody opens the menu, loses the connection, leaves or comes back
    const roll = rng.int(0, 6000);
    if (roll === 1) sim.setPaused(true, 'menu');
    else if (roll === 2) sim.setConnected(1, false);
    else if (roll === 3) sim.setPlayer(1, null);
    else if (roll < 40) {
      sim.setPaused(false, '');
      if (!w.players[1]) sim.setPlayer(1, loadout(rng.next() < 0.5 ? 'arkanistin' : 'vernichter'));
      sim.setConnected(1, true);
    }
    sim.step();
    const peaks = this.peaks;
    peaks.events = Math.max(peaks.events, w.events.length);
    this.buf.length = 0;
    sim.drainEvents(this.buf);
    if (this.tick % 30 === 0) this.check();
  }

  private check(): void {
    const { sim, peaks } = this;
    const w = sim.world;
    for (const k of COUNTED) peaks[k] = Math.max(peaks[k], w[k].length);
    peaks.watchers = Math.max(peaks.watchers, w.damageWatchers.length);
    const scene = sim.run.scene;
    if (this.seen[this.seen.length - 1] !== scene) this.seen.push(scene);
    if (sim.run.expedition) this.rooms.add(w.roomSerial);
    for (const a of w.actors) {
      if (![a.x, a.y, a.z, a.vx, a.vy, a.kx, a.ky, a.hp, a.maxHp, a.shield, a.facing].every(Number.isFinite)) throw new Error(`actor ${a.id} (${a.enemyDef?.id ?? a.kind}) has a NaN in ${scene}: ${[a.x, a.y, a.z, a.vx, a.vy, a.kx, a.ky, a.hp, a.maxHp, a.shield, a.facing].join()}`);
      if (a.x < 0 || a.y < 0 || a.x > w.layout.w || a.y > w.layout.h) throw new Error(`actor ${a.id} left the room in ${scene}: ${a.x},${a.y}`);
    }
    for (const p of w.projectiles) if (!Number.isFinite(p.x + p.y)) throw new Error(`projectile ${p.id} has a NaN`);
    for (const p of w.players) if (p && !Number.isFinite(p.resource + p.ultCharge)) throw new Error(`player ${p.index} has a NaN resource`);
    if (!Number.isFinite(sim.run.soulEnergy)) throw new Error('soul energy NaN');
    sim.writeSnapshot(this.snap);
    for (let i = 0; i < 2; i++) sim.hud(i);
  }
}

function soak(seed: number): Monkey {
  const sim = mkSim([loadout('vernichter'), loadout('arkanistin')], seed);
  const m = new Monkey(sim, seed);
  m.minutes(1);
  sim.startExpedition({ ...SETUP, seed }); // godlike bots: the run gets far, not just into the first grave
  m.minutes(7);
  sim.enterHub();
  m.minutes(1);
  sim.enterTraining();
  m.minutes(3);
  sim.enterBenchmark(3);
  m.minutes(2);
  sim.enterHub();
  m.minutes(1);
  sim.startExpedition({ ...SETUP, expeditionId: 'fw_exp3', modifiers: [], seed: seed + 1 });
  m.minutes(5);
  // back to a quiet hub: everything the scenes created is gone again
  sim.setPaused(false, '');
  sim.enterHub();
  return m;
}

describe('soak', () => {
  it('20 minutes of random input across all scenes: no exception, no NaN, no leak', () => {
    const m = soak(20);
    for (const scene of ['hub', 'fluesterwald', 'training', 'benchmark']) expect(m.seen).toContain(scene);
    // ceilings of the design: 65535 ids, but a phone draws and syncs far less
    expect(m.peaks.actors).toBeLessThan(120);
    expect(m.peaks.projectiles).toBeLessThan(400);
    expect(m.peaks.zones).toBeLessThan(150);
    expect(m.peaks.pickups).toBeLessThan(250);
    expect(m.peaks.interactables).toBeLessThan(80);
    expect(m.peaks.props).toBeLessThan(200);
    expect(m.peaks.delayed).toBeLessThan(400);
    expect(m.peaks.events).toBeLessThan(2500);
    if (process.env.SOAK_REPORT) writeFileSync(process.env.SOAK_REPORT, JSON.stringify([m.peaks, m.seen, m.rooms.size, m.sim.tick / TICKS_PER_MINUTE]));
    expect(m.rooms.size).toBeGreaterThan(4);
    expect(m.sim.tick / TICKS_PER_MINUTE).toBeGreaterThan(19); // pauses do not count
    const w = m.sim.world;
    expect(w.projectiles.length).toBe(0);
    expect(w.zones.length).toBe(0);
    expect(w.pickups.length).toBe(0);
    expect(w.delayed.length).toBe(0);
    expect(w.damageWatchers.length).toBe(0);
    expect(w.players.filter((p) => p !== null).every((p) => p!.up)).toBe(true);
  }, 300000);

  it('the same seed gives the same twenty minutes', () => {
    const digest = (m: Monkey): string => JSON.stringify([m.peaks, m.seen, m.sim.tick, m.sim.world.players.map((p) => p && [p.actor.x, p.actor.y, p.actor.hp, p.dmgDone])]);
    expect(digest(soak(33))).toBe(digest(soak(33)));
  }, 600000);

  it('nobody drains the events: the queue stays bounded', () => {
    const sim = mkSim([loadout('vernichter'), loadout('arkanistin')], 5);
    sim.enterBenchmark(3);
    for (let k = 0; k < 3 * TICKS_PER_MINUTE; k++) {
      for (let i = 0; i < 2; i++) sim.setInput(i, { seq: k, mx: Math.cos(k / 50 + i), my: Math.sin(k / 50), buttons: 1 | (k % 60 === 0 ? 14 : 0), ax: 0, ay: 0 });
      sim.step();
    }
    expect(sim.world.events.length).toBeLessThan(60000);
  }, 120000);
});
