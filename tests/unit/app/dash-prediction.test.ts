/** The joining device predicts its dash: real GameSim as host, inputs / snapshots / HUD with a fixed delay. */
import { describe, expect, it } from 'vitest';
import type { ClassId } from '../../../src/shared/ids';
import { DashPrediction } from '../../../src/app/session/dashPrediction';
import { MovePredictor } from '../../../src/net/replication/predictor';
import { quantizeInput } from '../../../src/net/replication/inputCodec';
import { Btn, createSnapshot, type PlayerHud, type PlayerInput, type Snapshot } from '../../../src/sim/api';
import { loadout, mkLab, place } from '../sim/helpers';

const DT = 1 / 60;
const CLASSES: ClassId[] = ['vernichter', 'arkanistin', 'schatten', 'druidin', 'paladin', 'nekromant'];

interface Run {
  /** Metres the client has moved 3 ticks after the press. */
  early: number;
  /** Total way of client and host. */
  client: number;
  host: number;
  /** Largest distance between the client and the host `delay` ticks later. */
  max: number;
  end: number;
  replays: number;
}

function duel(cls: ClassId, delay: number, from: [number, number], stick: (t: number) => [number, number], presses: number[]): Run {
  const sim = mkLab([loadout('vernichter'), loadout(cls)]);
  const a = place(sim, 1, from[0], from[1]);
  sim.step();
  const pred = new MovePredictor({ propRadius: sim.world.propRadius });
  const dash = new DashPrediction(pred);
  pred.setLayout(sim.layout);
  pred.reset(a.x, a.y);
  const cloneHud = (): PlayerHud => JSON.parse(JSON.stringify(sim.hud(1))) as PlayerHud;
  let hud = cloneHud();
  const facing = a.facing;
  const up: { at: number; input: PlayerInput }[] = [];
  const down: { at: number; snap: Snapshot; hud: PlayerHud }[] = [];
  const hostPath: number[][] = [];
  const clientPath: number[][] = [];
  const snap = createSnapshot();
  const TICKS = 150;
  for (let t = 1; t <= TICKS; t++) {
    const [mx, my] = stick(t);
    const buttons = presses.some((p) => t >= p && t < p + 4) ? Btn.Dash : 0;
    const input = { ...quantizeInput({ seq: t, mx, my, buttons, ax: 0, ay: 0 }) };
    dash.tick(input, hud, sim.layout, facing);
    pred.tick(input, hud);
    up.push({ at: t + delay, input });
    while (up.length > 0 && up[0]!.at <= t) sim.setInput(1, up.shift()!.input);
    sim.step();
    hostPath.push([a.x, a.y]);
    clientPath.push([pred.predictedX, pred.predictedY]);
    if (t % 3 === 0) {
      sim.writeSnapshot(snap);
      down.push({ at: t + delay, snap: { ...snap, ents: snap.ents.slice(0, snap.count).map((e) => ({ ...e })), playerEnt: [...snap.playerEnt], ackSeq: [...snap.ackSeq] }, hud: cloneHud() });
    }
    while (down.length > 0 && down[0]!.at <= t) {
      const d = down.shift()!;
      hud = d.hud;
      pred.reconcile(d.snap, 1);
    }
    pred.present(DT, 1);
  }
  const dist = (p: number[], q: number[]): number => Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!);
  let max = 0;
  for (let t = 0; t + delay < TICKS; t++) max = Math.max(max, dist(clientPath[t]!, hostPath[t + delay]!));
  const at = presses[0]! - 2;
  return {
    early: dist(clientPath[at]!, clientPath[at + 3]!),
    client: dist(clientPath[at]!, clientPath[TICKS - 1]!),
    host: dist(hostPath[at]!, hostPath[TICKS - 1]!),
    max,
    end: dist(clientPath[TICKS - 1]!, hostPath[TICKS - 1]!),
    replays: pred.stats.replays,
  };
}

describe('dash prediction on the joining device', () => {
  for (const cls of CLASSES) {
    it(`${cls}: starts at once and ends where the host ends, with 100 ms of delay`, () => {
      const r = duel(cls, 6, [8, 9], () => [0, 0], [30]);
      expect(r.host).toBeGreaterThan(4);
      expect(r.early).toBeGreaterThan(0.8);
      expect(r.max).toBeLessThan(0.75); // less than two ticks of dash travel
      expect(r.end).toBeLessThan(0.03);
      expect(r.replays).toBeLessThanOrEqual(1);
    });
  }

  it('stops at a wall like the host', () => {
    const r = duel('schatten', 6, [3, 9], () => [-1, 0], [20]);
    expect(r.max).toBeLessThan(0.75);
    expect(r.end).toBeLessThan(0.03);
  });

  it('does not predict a dash the host will refuse: one charge, two quick presses', () => {
    const r = duel('arkanistin', 8, [8, 9], () => [0, 0], [30, 40]);
    expect(Math.abs(r.client - r.host)).toBeLessThan(0.05);
    expect(r.end).toBeLessThan(0.03);
  });
});
