/**
 * Adversarial prediction tests: the situations in which client-side prediction classically falls apart —
 * corners and wall sliding, ice (velocity carries over, the host's velocity is not in the snapshot), roots /
 * stuns that the client learns about late, lossy and reordered snapshots.
 *
 * Host model: the simulation applies the newest input it has each tick (what src/sim does) and reports
 * position + ackSeq in 20 Hz snapshots; both directions have a jittery delay.
 */
import { describe, expect, it } from 'vitest';
import { MovePredictor } from '../../../src/net/replication/predictor';
import { quantizeInput } from '../../../src/net/replication/inputCodec';
import { Tile, type PlayerHud, type PlayerInput, type RoomLayout } from '../../../src/sim/api';
import { circleBlocked, stepMovement, type MoveState } from '../../../src/sim/movement';
import { rng } from './helpers/playback';

const DT = 1 / 60;
const RADIUS = 0.45;
type Hud = Pick<PlayerHud, 'moveSpeed' | 'radius' | 'moveFlags'>;
const hud = (speed = 6): Hud => ({ moveSpeed: speed, radius: RADIUS, moveFlags: { inverted: false, flying: false } });

/** 30×20 room: border walls, a pillar block, an L-shaped wall and an ice field on the right half. */
function arena(): RoomLayout {
  const w = 30;
  const h = 20;
  const tiles = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let t: number = Tile.Floor;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) t = Tile.Wall;
      else if (x >= 18 && x <= 27 && y >= 3 && y <= 16) t = Tile.Ice;
      tiles[y * w + x] = t;
    }
  for (let y = 6; y <= 8; y++) for (let x = 8; x <= 9; x++) tiles[y * w + x] = Tile.Wall; // pillar
  for (let x = 4; x <= 12; x++) tiles[13 * w + x] = Tile.Wall; // L-shaped wall
  for (let y = 13; y <= 17; y++) tiles[y * w + 12] = Tile.Wall;
  return {
    roomId: 0,
    scene: 'training',
    roomType: 'combat' as RoomLayout['roomType'],
    theme: '',
    seed: 1,
    w,
    h,
    tiles,
    props: [],
    hazards: [],
    lights: [],
    spawns: [{ x: 5, y: 4 }],
    weather: '',
    darkness: 0,
    tags: {},
  };
}

interface RigOptions {
  ticks: number;
  start: [number, number];
  stick: (tick: number) => [number, number];
  /** One-way delay in ticks for the packet sent at `tick` (default 3). */
  delay?: (tick: number, rand: () => number) => number;
  /** Probability that a snapshot is lost. */
  loss?: number;
  hostHud?: (tick: number) => Hud;
  clientHud?: (tick: number) => Hud;
  disturb?: (tick: number, s: MoveState) => void;
  seed?: number;
}

interface RigResult {
  pred: MovePredictor;
  host: MoveState;
  /** Largest per-tick movement of the rendered position (m). */
  maxStep: number;
  /** Largest distance between the rendered position and the host's CURRENT position (m). */
  maxAhead: number;
  /** Ticks in which the rendered position overlapped a blocking tile. */
  insideWall: number;
  /** Rendered positions over time. */
  path: { x: number; y: number; hx: number; hy: number }[];
}

function run(o: RigOptions): RigResult {
  const layout = arena();
  const rand = rng(o.seed ?? 11);
  const delay = o.delay ?? (() => 3);
  const pred = new MovePredictor();
  pred.setLayout(layout);
  pred.reset(o.start[0], o.start[1]);
  const host: MoveState = { x: o.start[0], y: o.start[1], vx: 0, vy: 0 };
  const toHost: { at: number; input: PlayerInput }[] = [];
  const toClient: { at: number; tick: number; ack: number; x: number; y: number }[] = [];
  let latest: PlayerInput = { seq: 0, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 };
  let lastApplied = 0;
  const res: RigResult = { pred, host, maxStep: 0, maxAhead: 0, insideWall: 0, path: [] };
  let lx = o.start[0];
  let ly = o.start[1];
  for (let tick = 1; tick <= o.ticks; tick++) {
    const [mx, my] = o.stick(tick);
    const input = quantizeInput({ seq: tick, mx, my, buttons: 0, ax: 0, ay: 0 });
    pred.tick(input, (o.clientHud ?? o.hostHud ?? (() => hud()))(tick));
    toHost.push({ at: tick + Math.max(1, Math.round(delay(tick, rand))), input: { ...input } });
    // host: newest input that has arrived
    for (let i = 0; i < toHost.length; ) {
      if (toHost[i]!.at <= tick) {
        if (toHost[i]!.input.seq > latest.seq) latest = toHost[i]!.input;
        toHost.splice(i, 1);
      } else i++;
    }
    const h = (o.hostHud ?? (() => hud()))(tick);
    const sp = h.moveSpeed;
    stepMovement(host, sp > 0 ? latest.mx : 0, sp > 0 ? latest.my : 0, { speed: sp, radius: h.radius, flying: h.moveFlags.flying, inverted: h.moveFlags.inverted }, layout, DT);
    o.disturb?.(tick, host);
    if (tick % 3 === 0 && rand() >= (o.loss ?? 0)) {
      toClient.push({ at: tick + Math.max(1, Math.round(delay(tick, rand))), tick, ack: latest.seq, x: Math.round(host.x * 64) / 64, y: Math.round(host.y * 64) / 64 });
    }
    // client receives (possibly out of order); stale snapshots are ignored like MovePredictor.reconcile does
    for (let i = 0; i < toClient.length; ) {
      const s = toClient[i]!;
      if (s.at <= tick) {
        if (s.tick > lastApplied) {
          lastApplied = s.tick;
          pred.reconcileAt(s.ack, s.x, s.y);
        }
        toClient.splice(i, 1);
      } else i++;
    }
    pred.present(DT, 1);
    if (tick > 1) res.maxStep = Math.max(res.maxStep, Math.hypot(pred.x - lx, pred.y - ly));
    lx = pred.x;
    ly = pred.y;
    res.maxAhead = Math.max(res.maxAhead, Math.hypot(pred.x - host.x, pred.y - host.y));
    if (circleBlocked(layout, pred.x, pred.y, RADIUS - 0.08, false)) res.insideWall++;
    res.path.push({ x: pred.x, y: pred.y, hx: host.x, hy: host.y });
  }
  return res;
}

const jitter = (_t: number, r: () => number): number => 2 + Math.floor(r() * 4); // 2–5 ticks each way (≈ 60–170 ms RTT)
const info = (name: string, r: RigResult): void =>
  console.info(
    `[predictor] ${name}: replays ${r.pred.stats.replays}, nudges ${r.pred.stats.nudges}, snaps ${r.pred.stats.snaps}, max step ${(r.maxStep * 100).toFixed(1)} cm, ` +
      `max distance to host ${(r.maxAhead * 100).toFixed(0)} cm, frames inside wall ${r.insideWall}, final error ${(Math.hypot(r.pred.x - r.host.x, r.pred.y - r.host.y) * 100).toFixed(1)} cm`,
  );

describe('MovePredictor under adversarial conditions', () => {
  it('walls: sliding along walls and around corners with jittery latency never tunnels, snaps or jitters', () => {
    // run circles that grind along the pillar, the L-shaped wall and the border
    const r = run({
      ticks: 1800,
      start: [5, 4],
      stick: (t) => {
        const a = t / 50;
        return [Math.cos(a) * (t % 400 < 200 ? 1 : -1), Math.sin(a * 1.3)];
      },
      delay: jitter,
    });
    info('walls', r);
    expect(r.pred.stats.snaps).toBe(0);
    expect(r.insideWall).toBe(0);
    expect(r.maxStep).toBeLessThan(6 * DT * 2.5); // never more than 2.5× a normal step in one tick
    expect(r.maxAhead).toBeLessThan(1.4); // ≈ RTT (≤ 10 ticks) × speed + tolerance
  });

  it('walls: pushing diagonally into a corner stays put (no oscillation against the wall)', () => {
    const r = run({ ticks: 600, start: [3, 3], stick: () => [-0.8, -0.6], delay: jitter });
    info('corner', r);
    const tail = r.path.slice(-300);
    const spread = Math.max(...tail.map((p) => Math.hypot(p.x - tail[0]!.x, p.y - tail[0]!.y)));
    expect(spread).toBeLessThan(0.02);
    expect(r.insideWall).toBe(0);
    expect(Math.hypot(r.pred.x - r.host.x, r.pred.y - r.host.y)).toBeLessThan(0.03);
  });

  it('ice: sliding with direction changes stays close to the host and converges when the stick is released', () => {
    const r = run({
      ticks: 1500,
      start: [20, 6],
      stick: (t) => (t > 1200 ? [0, 0] : [Math.cos(t / 70), Math.sin(t / 45)]),
      delay: jitter,
    });
    info('ice', r);
    expect(r.pred.stats.snaps).toBe(0);
    expect(r.insideWall).toBe(0);
    expect(r.maxStep).toBeLessThan(6 * DT * 2.5);
    expect(Math.hypot(r.pred.x - r.host.x, r.pred.y - r.host.y)).toBeLessThan(0.05);
  });

  it('ice: a knock-back the client cannot know about (position AND velocity change) is absorbed without a snap', () => {
    const r = run({
      ticks: 900,
      start: [20, 6],
      stick: () => [0.5, 0.3],
      delay: jitter,
      disturb: (t, s) => {
        if (t === 300) {
          s.vx = -9;
          s.vy = 6;
        }
      },
    });
    info('ice knock-back', r);
    expect(r.pred.stats.snaps).toBe(0);
    expect(r.insideWall).toBe(0);
    // the correction is blended: no single tick moves the picture by more than ~35 cm
    expect(r.maxStep).toBeLessThan(0.35);
    // and prediction is back on track well before the end
    const late = r.path.slice(700);
    expect(Math.max(...late.map((p) => Math.hypot(p.x - p.hx, p.y - p.hy)))).toBeLessThan(1.2);
  });

  it('rooted: the host stops the player 20 ticks before the HUD says so — bounded rubber band, no jitter, exact afterwards', () => {
    const r = run({
      ticks: 600,
      start: [3, 10],
      stick: () => [1, 0],
      delay: () => 3,
      hostHud: (t) => hud(t >= 120 && t < 240 ? 0 : 6),
      clientHud: (t) => hud(t >= 140 && t < 260 ? 0 : 6),
    });
    info('rooted', r);
    expect(r.pred.stats.snaps).toBe(0);
    // while rooted on the host the picture must not run away: at most the unacknowledged inputs ahead
    const rooted = r.path.slice(125, 239);
    const ahead = Math.max(...rooted.map((p) => p.x - p.hx));
    expect(ahead).toBeLessThan(1.3);
    // once the HUD arrived the picture rests exactly on the host position
    const settled = r.path.slice(175, 239);
    expect(Math.max(...settled.map((p) => Math.hypot(p.x - p.hx, p.y - p.hy)))).toBeLessThan(0.03);
    // and it never moves backwards-and-forwards visibly (monotonic pull back while rooted)
    let wobble = 0;
    for (let i = 131; i < 239; i++) if (r.path[i]!.x > r.path[i - 1]!.x + 0.011) wobble++;
    console.info(`[predictor] rooted: forward steps while the host stands still: ${wobble}, max ahead ${(ahead * 100).toFixed(0)} cm`);
    expect(wobble).toBeLessThanOrEqual(24); // only until the HUD arrives (≤ 20 ticks) plus the round trip
  });

  it('lossy, reordered snapshots (30 % loss, 1–8 ticks delay) do not destabilise the prediction', () => {
    const r = run({
      ticks: 1800,
      start: [5, 4],
      stick: (t) => [Math.cos(t / 40), Math.sin(t / 55)],
      delay: (_t, rand) => 1 + Math.floor(rand() * 8),
      loss: 0.3,
    });
    info('lossy', r);
    expect(r.pred.stats.snaps).toBe(0);
    expect(r.insideWall).toBe(0);
    expect(r.maxStep).toBeLessThan(6 * DT * 2.5);
    expect(r.maxAhead).toBeLessThan(2.0);
  });
});
