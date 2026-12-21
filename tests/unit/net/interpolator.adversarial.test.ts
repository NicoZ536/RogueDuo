/**
 * Interpolation under adversarial network conditions, at 60 Hz and 120 Hz presentation with 20 Hz snapshots.
 * A deterministic rig (helpers/playback.ts) plays a host stream through a lossy / jittery "network" into the
 * client interpolator and measures the displayed motion of an entity that moves with constant speed.
 *
 * Invariants that must hold whatever the network does:
 *   • the displayed simulation time never runs backwards
 *   • the entity never moves backwards (it only ever moves forward on the host)
 * plus per-scenario smoothness budgets. The same scenarios run against real WebRTC datagrams in
 * tests/e2e/net/smoothness.mjs.
 */
import { describe, expect, it } from 'vitest';
import { SnapshotInterpolator, createFrameView } from '../../../src/net/replication/interpolator';
import { EntKind, createSnapEntity, createSnapshot } from '../../../src/sim/api';
import { playback, rng, type PlaybackOptions, type PlaybackResult } from './helpers/playback';

const fmt = (r: PlaybackResult): string =>
  `frames ${r.frames} backwards ${r.backwards} (max ${(r.maxBackwardStep * 100).toFixed(1)} cm) timeBack ${r.timeBackwards} stalled ${r.stalled} (longest ${(r.longestStall * 1000).toFixed(0)} ms) ` +
  `speedErr rms ${(r.speedErrorRms * 100).toFixed(1)} % max ${(r.speedErrorMax * 100).toFixed(0)} % rough ${r.roughFrames} lag ${(r.meanLag * 1000).toFixed(0)}/${(r.maxLag * 1000).toFixed(0)} ms ` +
  `delay ${(r.delay * 1000).toFixed(0)} ms jitter ${(r.jitter * 1000).toFixed(1)} ms jumps ${r.clockJumps} stale ${r.droppedStale}`;

interface Scenario extends Omit<PlaybackOptions, 'fps'> {
  check(r: PlaybackResult, fps: number): void;
}

const base = { duration: 12, seed: 7 };

const scenarios: Record<string, Scenario> = {
  'clean, 30 ms latency': {
    ...base,
    latency: () => 0.03,
    check: (r) => {
      expect(r.stalled).toBe(0);
      expect(r.speedErrorMax).toBeLessThan(0.01);
      expect(r.meanLag).toBeGreaterThan(0.1); // 2 snapshot intervals + latency
      expect(r.meanLag).toBeLessThan(0.16);
      expect(r.clockJumps).toBe(0);
    },
  },
  'jitter ±10 ms': {
    ...base,
    latency: (_k, _t, r) => 0.03 + r() * 0.02,
    check: (r) => {
      expect(r.stalled).toBe(0);
      expect(r.speedErrorRms).toBeLessThan(0.02);
      expect(r.speedErrorMax).toBeLessThan(0.06);
      expect(r.clockJumps).toBe(0);
    },
  },
  'jitter 0–40 ms': {
    ...base,
    latency: (_k, _t, r) => 0.03 + r() * 0.04,
    check: (r) => {
      expect(r.stalled).toBe(0);
      expect(r.speedErrorRms).toBeLessThan(0.03);
      expect(r.speedErrorMax).toBeLessThan(0.1);
      expect(r.clockJumps).toBe(0);
    },
  },
  '10 % loss': {
    ...base,
    latency: (_k, _t, r) => (r() < 0.1 ? -1 : 0.03 + r() * 0.01),
    check: (r) => {
      expect(r.stalled).toBe(0);
      expect(r.speedErrorRms).toBeLessThan(0.03);
      expect(r.speedErrorMax).toBeLessThan(0.1);
      expect(r.clockJumps).toBe(0);
    },
  },
  '30 % loss + 30 ms jitter': {
    ...base,
    latency: (_k, _t, r) => (r() < 0.3 ? -1 : 0.03 + r() * 0.03),
    check: (r) => {
      expect(r.longestStall).toBeLessThan(0.12);
      expect(r.speedErrorRms).toBeLessThan(0.15);
      expect(r.roughFrames).toBeLessThan(r.frames * 0.03);
      expect(r.maxLag).toBeLessThan(0.35);
      expect(r.clockJumps).toBe(0);
    },
  },
  'one datagram 250 ms late': {
    ...base,
    latency: (k) => (k === 100 ? 0.28 : 0.03),
    check: (r) => {
      // a single straggler must not disturb anything (it is stale when it arrives)
      expect(r.stalled).toBe(0);
      expect(r.speedErrorMax).toBeLessThan(0.05);
      expect(r.droppedStale).toBe(1);
      expect(r.clockJumps).toBe(0);
    },
  },
  're-ordering: every second datagram overtaken by its successor': {
    ...base,
    latency: (k) => (k % 2 === 1 ? 0.095 : 0.03),
    check: (r) => {
      expect(r.droppedStale).toBeGreaterThan(50); // the overtaken ones are refused, never applied late
      expect(r.longestStall).toBeLessThan(0.1);
      expect(r.speedErrorRms).toBeLessThan(0.1);
      expect(r.clockJumps).toBe(0);
    },
  },
  'every datagram duplicated (copy 12 ms later)': {
    ...base,
    latency: () => 0.03,
    duplicateAfter: 0.012,
    check: (r) => {
      expect(r.stalled).toBe(0);
      expect(r.speedErrorMax).toBeLessThan(0.01);
      expect(r.clockJumps).toBe(0);
    },
  },
  'Wi-Fi stall 300 ms, released as a burst': {
    ...base,
    latency: (_k, t) => (t >= 5 && t < 5.3 ? 5.3 - t + 0.03 : 0.03),
    check: (r) => {
      // the picture may hold for a moment (extrapolation limit), then continues from where it was
      expect(r.longestStall).toBeLessThan(0.2);
      expect(r.maxLag).toBeLessThan(0.36);
      expect(r.clockJumps).toBe(0);
    },
  },
  'after a Wi-Fi stall the picture is smooth again within 2 s': {
    ...base,
    warmup: 7.3,
    latency: (_k, t) => (t >= 5 && t < 5.3 ? 5.3 - t + 0.03 : 0.03),
    check: (r) => {
      expect(r.stalled).toBe(0);
      expect(r.speedErrorRms).toBeLessThan(0.02);
      expect(r.meanLag).toBeLessThan(0.17);
    },
  },
  'stall of 300 ms every 3 s': {
    ...base,
    latency: (_k, t) => (t % 3 < 0.3 ? 0.3 - (t % 3) + 0.03 : 0.03),
    check: (r) => {
      expect(r.longestStall).toBeLessThan(0.2);
      expect(r.maxLag).toBeLessThan(0.36);
      expect(r.clockJumps).toBe(0);
    },
  },
  'latency step +80 ms (route change)': {
    ...base,
    latency: (_k, t) => (t > 5 ? 0.11 : 0.03),
    check: (r) => {
      expect(r.stalled).toBe(0); // slows down to absorb the step, never freezes
      expect(r.speedErrorMax).toBeLessThan(0.3);
      expect(r.clockJumps).toBe(0);
    },
  },
  'latency step: settles at the new latency': {
    ...base,
    warmup: 8,
    latency: (_k, t) => (t > 5 ? 0.11 : 0.03),
    check: (r) => {
      expect(r.speedErrorRms).toBeLessThan(0.02);
      expect(r.meanLag).toBeGreaterThan(0.18);
      expect(r.meanLag).toBeLessThan(0.25);
    },
  },
  'clock drift: host 500 ppm fast for 3 minutes': {
    duration: 180,
    seed: 3,
    drift: 5e-4,
    latency: (_k, _t, r) => 0.03 + r() * 0.01,
    check: (r) => {
      // 180 s × 500 ppm = 90 ms of accumulated drift: followed continuously, never by a jump
      expect(r.clockJumps).toBe(0);
      expect(r.stalled).toBe(0);
      expect(r.speedErrorRms).toBeLessThan(0.02);
      expect(r.maxLag).toBeLessThan(0.2);
      expect(r.meanLag).toBeGreaterThan(0.1);
    },
  },
  'clock drift: host 500 ppm slow for 3 minutes': {
    duration: 180,
    seed: 4,
    drift: -5e-4,
    latency: (_k, _t, r) => 0.03 + r() * 0.01,
    check: (r) => {
      expect(r.clockJumps).toBe(0);
      expect(r.stalled).toBe(0);
      expect(r.speedErrorRms).toBeLessThan(0.02);
      expect(r.maxLag).toBeLessThan(0.2);
      expect(r.meanLag).toBeGreaterThan(0.1);
    },
  },
  'one 250 ms frame (app hitch) on the client': {
    ...base,
    latency: () => 0.03,
    hitchAt: 6,
    hitchLength: 0.25,
    check: (r, fps) => {
      // catches up by playing faster for a moment — no jump back, no freeze
      expect(r.stalled).toBe(0);
      expect(r.roughFrames).toBeLessThan(0.6 * fps);
      expect(r.maxLag).toBeLessThan(0.4);
    },
  },
};

describe('SnapshotInterpolator (client) — adversarial network, 20 Hz snapshots', () => {
  for (const fps of [60, 120]) {
    describe(`${fps} Hz presentation`, () => {
      for (const [name, sc] of Object.entries(scenarios)) {
        it(name, () => {
          const { check, ...opts } = sc;
          const r = playback({ fps, ...opts });
          try {
            expect(r.frames).toBeGreaterThan(100);
            // the two invariants
            expect(r.timeBackwards).toBe(0);
            expect(r.backwards).toBe(0);
            check(r, fps);
          } catch (err) {
            console.info(`[interp ${fps} Hz] ${name}: ${fmt(r)}`);
            throw err;
          }
        });
      }
    });
  }

  it('prints the measured smoothness table', () => {
    for (const fps of [60, 120]) {
      for (const [name, sc] of Object.entries(scenarios)) {
        const { check: _check, ...opts } = sc;
        console.info(`[interp ${fps} Hz] ${name.padEnd(62)} ${fmt(playback({ fps, ...opts }))}`);
      }
    }
  });
});

describe('SnapshotInterpolator (host) — own 60 Hz simulation shown at 60 / 120 Hz', () => {
  for (const fps of [60, 120]) {
    it(`${fps} Hz presentation with frame-time noise: smooth, never backwards, about one tick behind`, () => {
      const rand = rng(11);
      const simDt = 1 / 60;
      const speed = 6;
      const interp = new SnapshotInterpolator({ mode: 'host', localPlayer: 0, now: () => 0 });
      const frame = createFrameView();
      const snap = createSnapshot();
      const e = { ...createSnapEntity(), id: 1, kind: EntKind.Enemy, maxHp: 10, hp: 10 };
      snap.ents = [e];
      snap.count = 1;
      let acc = 0;
      let tick = 0;
      let lastT = 0;
      let lastX = NaN;
      let lastShown = -Infinity;
      let frames = 0;
      let backwards = 0;
      let timeBackwards = 0;
      let stalled = 0;
      let sumSq = 0;
      let maxLag = 0;
      for (let i = 1; i < fps * 10; i++) {
        // ±2 ms frame timing noise; every 97th frame is late by a whole frame
        let t = i / fps + (rand() * 2 - 1) * 0.002 + (i % 97 === 0 ? 1 / fps : 0);
        if (t <= lastT) t = lastT + 0.001;
        acc += t - lastT;
        while (acc >= simDt) {
          acc -= simDt;
          tick++;
          e.x = tick * simDt * speed;
          snap.tick = tick;
          snap.time = tick * simDt;
          interp.push(snap, null, t - acc);
        }
        interp.sample(t, frame);
        const x = frame.count > 0 ? frame.ents[0]!.x : NaN;
        if (t > 1 && x === x && lastX === lastX) {
          const dx = x - lastX;
          frames++;
          if (dx < -1e-9) backwards++;
          if (interp.displayedTime < lastShown - 1e-9) timeBackwards++;
          if (Math.abs(dx) < 1e-9) stalled++;
          const err = dx / (t - lastT) / speed - 1;
          sumSq += err * err;
          const lag = tick * simDt - x / speed;
          if (lag > maxLag) maxLag = lag;
        }
        lastX = x;
        lastShown = interp.displayedTime;
        lastT = t;
      }
      expect(frames).toBeGreaterThan(fps * 8);
      expect(backwards).toBe(0);
      expect(timeBackwards).toBe(0);
      expect(stalled).toBe(0);
      expect(Math.sqrt(sumSq / frames)).toBeLessThan(0.05);
      expect(maxLag).toBeLessThan(2.5 * simDt);
    });
  }
});
