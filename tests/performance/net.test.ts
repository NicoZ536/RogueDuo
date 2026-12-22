import { describe, expect, it } from 'vitest';
import { SnapshotDecoder, SnapshotEncoder } from '../../src/net/replication/snapshotCodec';
import { createSnapshot } from '../../src/sim/api';
import { fight, median } from './fight';

describe('snapshots of a real fight', () => {
  it('fit the bandwidth of two phones and cost next to nothing to pack and unpack', () => {
    const { sim, tick } = fight();
    for (let i = 0; i < 180; i++) tick();
    const enc = new SnapshotEncoder();
    const dec = new SnapshotDecoder();
    const snap = createSnapshot();
    const out = createSnapshot();
    const pack: number[] = [];
    const unpack: number[] = [];
    let bytes = 0;
    let grams = 0;
    let ents = 0;
    const N = 300; // 15 s at 20 Hz
    for (let i = 0; i < N; i++) {
      for (let k = 0; k < 3; k++) tick();
      sim.writeSnapshot(snap);
      ents += snap.count;
      const parts: Uint8Array[] = [];
      let t = performance.now();
      enc.encode(snap, (d) => void parts.push(d.slice()));
      pack.push(performance.now() - t);
      t = performance.now();
      for (const d of parts) if (!dec.decode(d, out)) throw new Error('not decoded');
      unpack.push(performance.now() - t);
      for (const d of parts) bytes += d.length;
      grams += parts.length;
    }
    const rate = (bytes / N) * 20;
    console.log(`snapshot: ${Math.round(bytes / N)} byte, ${(ents / N).toFixed(0)} entities, ${(grams / N).toFixed(2)} datagrams, ${(rate / 1000).toFixed(1)} kB/s; encode ${median(pack).toFixed(3)} ms, decode ${median(unpack).toFixed(3)} ms`);
    expect(ents / N).toBeGreaterThan(32);
    expect(rate, 'bytes per second at 20 Hz').toBeLessThan(24000);
    expect(grams / N).toBeLessThan(1.5);
    expect(median(pack)).toBeLessThan(1);
    expect(median(unpack)).toBeLessThan(1);
  });
});
