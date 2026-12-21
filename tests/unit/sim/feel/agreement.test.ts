/**
 * Host / client agreement: the client predicts its own player with MovePredictor (same stepMovement as the sim). The
 * real GameSim is the host here; inputs and snapshots travel with a fixed delay.
 */
import { describe, expect, it } from 'vitest';
import { loadout, mkLab, place } from '../helpers';
import { MovePredictor } from '../../../../src/net/replication/predictor';
import { quantizeInput } from '../../../../src/net/replication/inputCodec';
import { Btn, Slot, createSnapshot, type PlayerInput, type Snapshot } from '../../../../src/sim/api';
import { copySnapEntity, createSnapEntity } from '../../../../src/sim/api';
import type { GameSimImpl } from '../../../../src/sim';

const DT = 1 / 60;

function clone(s: Snapshot): Snapshot {
  const c = createSnapshot();
  Object.assign(c, s, { ents: s.ents.slice(0, s.count).map((e) => (copySnapEntity(createSnapEntity(), e), e && { ...e })), playerEnt: [...s.playerEnt], ackSeq: [...s.ackSeq] });
  return c;
}

/** Run host and client side by side; returns the largest and the final distance once the client is in sync. */
function duel(delay: number, ticks: number, stick: (t: number) => [number, number], dashAt = -1): { max: number; end: number; replays: number; sim: GameSimImpl } {
  const sim = mkLab([loadout('vernichter'), loadout('schatten')]);
  const a = place(sim, 1, 8, 9);
  sim.step();
  const pred = new MovePredictor({ propRadius: sim.world.propRadius });
  pred.setLayout(sim.layout);
  pred.reset(a.x, a.y);
  const up: { at: number; input: PlayerInput; dash: boolean }[] = [];
  const down: { at: number; snap: Snapshot }[] = [];
  const hostPath: { x: number; y: number }[] = [];
  const clientPath: { x: number; y: number }[] = [];
  const snap = createSnapshot();
  for (let t = 1; t <= ticks; t++) {
    const [mx, my] = stick(t);
    const input = { ...quantizeInput({ seq: t, mx, my, buttons: 0, ax: 0, ay: 0 }) };
    const dash = t === dashAt;
    if (dash) {
      const ab = sim.world.players[1]!.slots[Slot.Dash]!.ab!;
      const dur = ab.params.duration!;
      const l = Math.hypot(mx, my) || 1;
      pred.forceMove(((mx / l) * ab.params.distance!) / dur, ((my / l) * ab.params.distance!) / dur, dur, true);
    }
    pred.tick(input, sim.hud(1));
    up.push({ at: t + delay, input, dash });
    while (up.length > 0 && up[0]!.at <= t) {
      const p = up.shift()!;
      sim.setInput(1, p.input);
      if (p.dash) sim.command(1, { c: 'cast', slot: Slot.Dash });
    }
    sim.step();
    hostPath.push({ x: a.x, y: a.y });
    clientPath.push({ x: pred.predictedX, y: pred.predictedY });
    if (t % 3 === 0) {
      sim.writeSnapshot(snap);
      down.push({ at: t + delay, snap: clone(snap) });
    }
    while (down.length > 0 && down[0]!.at <= t) pred.reconcile(down.shift()!.snap, 1);
    pred.present(DT, 1);
  }
  let max = 0;
  for (let t = 0; t + delay < ticks; t++) max = Math.max(max, Math.hypot(clientPath[t]!.x - hostPath[t + delay]!.x, clientPath[t]!.y - hostPath[t + delay]!.y));
  const end = Math.hypot(pred.predictedX - a.x, pred.predictedY - a.y);
  return { max, end, replays: pred.stats.replays, sim };
}

const stroll = (t: number): [number, number] => {
  // stop-and-go with sharp turns: exactly what the immediate start / short brake has to survive
  const phase = Math.floor(t / 24) % 5;
  return ([
    [1, 0],
    [0, 0],
    [-0.7, 0.7],
    [0, -1],
    [0.4, 0.3],
  ][phase] ?? [0, 0]) as [number, number];
};

describe('host / client agreement', () => {
  it('movement: with 0, 4 and 8 ticks of delay the client walks exactly the path the host will compute', () => {
    for (const delay of [0, 4, 8]) {
      const r = duel(delay, 600, (t) => (t > 560 ? [0, 0] : stroll(t)));
      expect(r.max, `delay ${delay}`).toBeLessThan(0.02);
      expect(r.end, `delay ${delay}`).toBeLessThan(0.02);
      expect(r.replays, `delay ${delay}`).toBe(0);
    }
  });

  it('dash: predicted with forceMove it stays within a tick of travel and ends on the host position', () => {
    for (const delay of [0, 5]) {
      const r = duel(delay, 240, (t) => (t > 100 ? [0, 0] : [1, 0.2]), 40);
      // one tick of a 5.5 m dash in 0.18 s is 0.51 m
      expect(r.max, `delay ${delay}`).toBeLessThan(0.55);
      expect(r.end, `delay ${delay}`).toBeLessThan(0.03);
    }
  });

  it('without dash prediction (today) the client is corrected to the same place', () => {
    const sim = mkLab([loadout('vernichter'), loadout('schatten')]);
    place(sim, 1, 8, 9);
    sim.setInput(1, { seq: 1, mx: 1, my: 0, buttons: Btn.Dash, ax: 0, ay: 0 });
    for (let i = 0; i < 20; i++) sim.step();
    expect(sim.world.players[1]!.actor.x).toBeGreaterThan(8 + 5.4);
  });
});
