import { describe, expect, it } from 'vitest';
import { MovePredictor } from '../../../src/net/replication/predictor';
import { quantizeInput } from '../../../src/net/replication/inputCodec';
import { Tile, type PlayerHud, type PlayerInput, type RoomLayout } from '../../../src/sim/api';
import { stepMovement, type MoveState } from '../../../src/sim/movement';

const DT = 1 / 60;

function room(w = 30, h = 20): RoomLayout {
  const tiles = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) tiles[y * w + x] = x === 0 || y === 0 || x === w - 1 || y === h - 1 ? Tile.Wall : Tile.Floor;
  // a wall segment in the middle
  for (let y = 5; y < 12; y++) tiles[y * w + 15] = Tile.Wall;
  return {
    roomId: 0,
    scene: 'training',
    roomType: 'combat' as RoomLayout['roomType'],
    theme: '',
    seed: 1,
    w,
    h,
    tiles,
    props: [{ def: 'rock', x: 8, y: 14, rot: 0, scale: 1, variant: 0, ent: 0 }],
    hazards: [],
    lights: [],
    spawns: [{ x: 5, y: 8 }],
    weather: '',
    darkness: 0,
    tags: {},
  };
}

const propRadius = (def: string): number => (def === 'rock' ? 0.8 : 0);
type Hud = Pick<PlayerHud, 'moveSpeed' | 'radius' | 'moveFlags'>;
const hud = (speed = 6): Hud => ({ moveSpeed: speed, radius: 0.45, moveFlags: { inverted: false, flying: false } });

/**
 * Host + client + a delay line. The host applies exactly one input per tick in order (jitter buffer model) and
 * reports position + ackSeq; snapshots reach the client `delay` ticks later, inputs reach the host `delay`
 * ticks later.
 */
function simulate(opts: {
  ticks: number;
  delay: number;
  stick: (tick: number) => [number, number];
  hostHud?: (tick: number) => Hud;
  clientHud?: (tick: number) => Hud;
  disturb?: (tick: number, s: MoveState) => void;
  onTick?: (tick: number, pred: MovePredictor, host: MoveState) => void;
  snapshotEvery?: number;
}) {
  const layout = room();
  const pred = new MovePredictor({ propRadius });
  pred.setLayout(layout);
  pred.reset(5, 8);
  const host: MoveState = { x: 5, y: 8, vx: 0, vy: 0 };
  const toHost: { at: number; input: PlayerInput }[] = [];
  const toClient: { at: number; ack: number; x: number; y: number }[] = [];
  let hostInput: PlayerInput = { seq: 0, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 };
  let ack = 0;
  const every = opts.snapshotEvery ?? 3;
  let maxJump = 0;
  let lastX = 5;
  let lastY = 8;
  for (let tick = 1; tick <= opts.ticks; tick++) {
    // client
    const [mx, my] = opts.stick(tick);
    const input = quantizeInput({ seq: tick, mx, my, buttons: 0, ax: 0, ay: 0 });
    pred.tick(input, (opts.clientHud ?? opts.hostHud ?? (() => hud()))(tick));
    toHost.push({ at: tick + opts.delay, input });
    // host: one input per tick
    while (toHost.length && toHost[0]!.at <= tick) {
      hostInput = toHost.shift()!.input;
      const h = (opts.hostHud ?? (() => hud()))(tick);
      stepMovement(host, hostInput.mx, hostInput.my, { speed: h.moveSpeed, radius: h.radius, flying: h.moveFlags.flying, inverted: h.moveFlags.inverted }, layout, DT, propRadius);
      ack = hostInput.seq;
    }
    opts.disturb?.(tick, host);
    if (tick % every === 0) toClient.push({ at: tick + opts.delay, ack, x: host.x, y: host.y });
    // client receives
    while (toClient.length && toClient[0]!.at <= tick) {
      const s = toClient.shift()!;
      pred.reconcileAt(s.ack, s.x, s.y);
    }
    pred.present(DT, 1);
    const jump = Math.hypot(pred.x - lastX, pred.y - lastY);
    if (tick > 1) maxJump = Math.max(maxJump, jump);
    lastX = pred.x;
    lastY = pred.y;
    opts.onTick?.(tick, pred, host);
  }
  return { pred, host, maxJump };
}

describe('MovePredictor', () => {
  it('moves immediately with stepMovement semantics (acceleration, speed, walls, props)', () => {
    const layout = room();
    const pred = new MovePredictor({ propRadius });
    pred.setLayout(layout);
    pred.reset(5, 8);
    const ref: MoveState = { x: 5, y: 8, vx: 0, vy: 0 };
    let blockedTicks = 0;
    for (let t = 1; t <= 200; t++) {
      const input = { seq: t, mx: 1, my: t > 60 ? 1 : 0, buttons: 0, ax: 0, ay: 0 };
      pred.tick(input, hud());
      stepMovement(ref, input.mx, input.my, { speed: 6, radius: 0.45 }, layout, DT, propRadius);
      pred.present(DT, 1);
      expect(pred.x).toBeCloseTo(ref.x, 9);
      expect(pred.y).toBeCloseTo(ref.y, 9);
      expect(pred.vx).toBeCloseTo(ref.vx, 9);
      // held by the wall segment at x = 15 while sliding down along it
      if (pred.vx === 0 && pred.x > 14 && pred.x <= 15 - 0.45 + 1e-6) blockedTicks++;
      if (t === 30) expect(pred.x).toBeGreaterThan(5 + 6 * 0.5 - 0.5); // moved right away, close to full speed
    }
    expect(blockedTicks).toBeGreaterThan(10);
    expect(pred.x).toBeGreaterThan(15); // got around the wall segment
  });

  it('needs no corrections when the host processes the same inputs (120 ms round trip)', () => {
    const r = simulate({
      ticks: 600,
      delay: 4,
      stick: (t) => [Math.cos(t / 37), Math.sin(t / 23)],
    });
    expect(r.pred.stats.replays).toBe(0);
    expect(r.pred.stats.snaps).toBe(0);
    expect(r.pred.stats.lastError).toBeLessThan(0.02);
    // the client is ahead of the host by the input delay, never jumps
    expect(r.maxJump).toBeLessThan(6 * DT + 0.01);
    expect(r.pred.stats.pending).toBeLessThan(20);
  });

  it('predicts with the quantised stick the host decodes', () => {
    const r = simulate({ ticks: 300, delay: 3, stick: () => [0.3333333, -0.777777] });
    expect(r.pred.stats.replays).toBe(0);
    expect(r.pred.stats.nudges).toBeLessThan(3);
  });

  it('converges after the host stops (final position equals the authoritative one)', () => {
    const r = simulate({ ticks: 400, delay: 5, stick: (t) => (t < 200 ? [1, 0.2] : [0, 0]) });
    expect(Math.hypot(r.pred.x - r.host.x, r.pred.y - r.host.y)).toBeLessThan(0.02);
  });

  it('reconciles a knock-back from the host smoothly (replay + blend, no visible jump)', () => {
    let afterKnock = Infinity;
    const r = simulate({
      ticks: 400,
      delay: 4,
      stick: () => [0.5, 0],
      disturb: (tick, s) => {
        if (tick === 120) s.y += 1.2; // pushed by something the client cannot predict
      },
      onTick: (tick, pred, host) => {
        // 30 ticks (0.5 s) later the prediction must be consistent with the host again
        if (tick === 150 + 8) afterKnock = Math.abs(pred.predictedY - host.y);
      },
    });
    expect(r.pred.stats.replays).toBeGreaterThanOrEqual(1);
    expect(r.pred.stats.snaps).toBe(0);
    expect(afterKnock).toBeLessThan(0.05);
    // blended: the largest per-tick visual movement stays far below the 1.2 m correction
    expect(r.maxJump).toBeLessThan(0.45);
    expect(Math.hypot(r.pred.x - r.host.x - 0, r.pred.y - r.host.y)).toBeLessThan(0.5);
  });

  it('snaps on large corrections (teleport by the host)', () => {
    const r = simulate({
      ticks: 300,
      delay: 4,
      stick: () => [0, 0],
      disturb: (tick, s) => {
        if (tick === 100) {
          s.x = 24;
          s.y = 15;
        }
      },
    });
    expect(r.pred.stats.snaps).toBe(1);
    expect(r.pred.x).toBeCloseTo(24, 3);
    expect(r.pred.y).toBeCloseTo(15, 3);
    expect(r.maxJump).toBeGreaterThan(10);
  });

  it('adapts when the host slows the player down before the HUD tells the client', () => {
    // the host applies 3 m/s from tick 100, the client learns about it 20 ticks later
    const r = simulate({
      ticks: 400,
      delay: 4,
      stick: () => [0, 0.6],
      hostHud: (t) => hud(t >= 100 ? 3 : 6),
      clientHud: (t) => hud(t >= 120 ? 3 : 6),
    });
    expect(r.pred.stats.snaps).toBe(0);
    expect(r.maxJump).toBeLessThan(0.2);
    // predicted position is ahead of the host by about the input delay only
    expect(Math.abs(r.pred.y - r.host.y)).toBeLessThan(0.3);
  });

  it('tolerates the "latest input per tick" host model (inputs held 2 ticks, ±1 tick ambiguity)', () => {
    // Client produces a new input every 2 ticks (30 Hz); the host simply applies the latest input each tick.
    const layout = room();
    const pred = new MovePredictor({ propRadius });
    pred.setLayout(layout);
    pred.reset(5, 8);
    const host: MoveState = { x: 5, y: 8, vx: 0, vy: 0 };
    const toHost: { at: number; input: PlayerInput }[] = [];
    const toClient: { at: number; ack: number; x: number; y: number }[] = [];
    let latest: PlayerInput = { seq: 0, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 };
    let current = latest;
    let maxJump = 0;
    let lx = 5;
    let ly = 8;
    let worst = 0;
    for (let tick = 1; tick <= 900; tick++) {
      if (tick % 2 === 1) {
        const a = tick / 45;
        current = quantizeInput({ seq: (tick + 1) / 2, mx: Math.cos(a), my: Math.sin(a * 0.7), buttons: 0, ax: 0, ay: 0 });
        // jittery delivery: 3–5 ticks
        toHost.push({ at: tick + 3 + ((tick >> 1) % 3), input: current });
      }
      pred.tick(current, hud());
      for (let i = 0; i < toHost.length; ) {
        if (toHost[i]!.at <= tick) {
          if (toHost[i]!.input.seq > latest.seq) latest = toHost[i]!.input;
          toHost.splice(i, 1);
        } else i++;
      }
      stepMovement(host, latest.mx, latest.my, { speed: 6, radius: 0.45 }, layout, DT, propRadius);
      if (tick % 3 === 0) toClient.push({ at: tick + 4, ack: latest.seq, x: host.x, y: host.y });
      while (toClient.length && toClient[0]!.at <= tick) {
        const s = toClient.shift()!;
        pred.reconcileAt(s.ack, s.x, s.y);
      }
      pred.present(DT, 1);
      if (tick > 1) maxJump = Math.max(maxJump, Math.hypot(pred.x - lx, pred.y - ly));
      lx = pred.x;
      ly = pred.y;
      if (tick > 60) worst = Math.max(worst, pred.stats.lastError);
    }
    expect(pred.stats.snaps).toBe(0);
    expect(worst).toBeLessThan(0.6);
    // movement stays visually smooth: never more than ~2.5× a normal step per tick
    expect(maxJump).toBeLessThan(6 * DT * 2.5);
  });

  it('forceMove predicts a dash and is replayed during reconciliation', () => {
    const layout = room();
    const pred = new MovePredictor({ propRadius });
    pred.setLayout(layout);
    pred.reset(5, 3);
    pred.forceMove(20, 0, 0.2);
    for (let t = 1; t <= 12; t++) pred.tick({ seq: t, mx: 0, my: 1, buttons: 0, ax: 0, ay: 0 }, hud());
    pred.present(DT, 1);
    expect(pred.x).toBeCloseTo(5 + 20 * 0.2, 1); // 4 m dash along x, stick ignored meanwhile
    expect(pred.y).toBeCloseTo(3, 1);
    // host says: at seq 6 you were 0.5 m further up → replay keeps the remaining dash ticks
    const before = pred.predictedX;
    pred.reconcileAt(6, 5 + 20 * DT * 6, 2.5);
    expect(pred.stats.replays).toBe(1);
    expect(pred.predictedX).toBeCloseTo(before, 3);
    expect(pred.predictedY).toBeCloseTo(2.5, 2);
  });

  it('interpolates between fixed steps with alpha and ignores stale snapshots', () => {
    const layout = room();
    const pred = new MovePredictor();
    pred.setLayout(layout);
    expect(pred.ready).toBe(false);
    pred.reset(5, 8);
    expect(pred.ready).toBe(true);
    for (let t = 1; t <= 30; t++) pred.tick({ seq: t, mx: 1, my: 0, buttons: 0, ax: 0, ay: 0 }, hud());
    pred.present(DT, 1);
    const full = pred.x;
    pred.present(0, 0);
    const prev = pred.x;
    pred.present(0, 0.5);
    expect(pred.x).toBeCloseTo((prev + full) / 2, 9);
    expect(full - prev).toBeCloseTo(6 * DT, 6);

    // reconcile() picks the local player out of a (partial) snapshot and ignores older ticks
    const snap = { tick: 10, time: 0, roomId: 0, count: 1, ents: [{ id: 9, x: 5, y: 8 }], playerEnt: [3, 9], ackSeq: [0, 30], soulEnergy: 0, bossHp: -1 };
    pred.reconcile(snap as never, 1); // wildly different position → replay
    expect(pred.stats.replays + pred.stats.snaps).toBeGreaterThan(0);
    const replays = pred.stats.replays;
    pred.reconcile({ ...snap, tick: 9 } as never, 1);
    pred.reconcile({ ...snap, tick: 11, count: 0 } as never, 1); // local player not in this datagram
    expect(pred.stats.replays).toBe(replays);
  });
});
