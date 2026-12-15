import { describe, expect, it } from 'vitest';
import { playback, type PlaybackResult } from './helpers/playback';

const fmt = (r: PlaybackResult): string =>
  `frames ${r.frames} backwards ${r.backwards} (max ${(r.maxBackwardStep * 100).toFixed(1)} cm) timeBack ${r.timeBackwards} stalled ${r.stalled} (longest ${(r.longestStall * 1000).toFixed(0)} ms) ` +
  `speedErr rms ${(r.speedErrorRms * 100).toFixed(1)} % max ${(r.speedErrorMax * 100).toFixed(0)} % rough ${r.roughFrames} lag ${(r.meanLag * 1000).toFixed(0)}/${(r.maxLag * 1000).toFixed(0)} ms delay ${(r.delay * 1000).toFixed(0)} ms jitter ${(r.jitter * 1000).toFixed(1)} ms`;

describe('interpolation smoothness (probe)', () => {
  for (const fps of [60, 120]) {
    it(`probe ${fps} Hz`, () => {
      const scenarios: Record<string, Parameters<typeof playback>[0]['latency']> = {
        'clean 30 ms': () => 0.03,
        'jitter ±10 ms': (_k, _t, r) => 0.03 + r() * 0.02,
        'jitter 0-40 ms': (_k, _t, r) => 0.03 + r() * 0.04,
        'loss 10 %': (_k, _t, r) => (r() < 0.1 ? -1 : 0.03 + r() * 0.01),
        'loss 30 % + jitter 30': (_k, _t, r) => (r() < 0.3 ? -1 : 0.03 + r() * 0.03),
        'one late packet 250 ms': (k) => (k === 100 ? 0.28 : 0.03),
        'wifi stall 300 ms (burst)': (k, t) => (t >= 5 && t < 5.3 ? 5.3 - t + 0.03 : 0.03),
        'stall 300 ms every 3 s': (_k, t) => (t % 3 < 0.3 ? 0.3 - (t % 3) + 0.03 : 0.03),
        'latency step +80 ms': (_k, t) => (t > 5 ? 0.11 : 0.03),
      };
      for (const [name, latency] of Object.entries(scenarios)) {
        const r = playback({ fps, duration: 12, latency, seed: 7 });
        console.info(`[interp ${fps} Hz] ${name.padEnd(28)} ${fmt(r)}`);
        expect(r.frames).toBeGreaterThan(100);
      }
    });
  }
});
