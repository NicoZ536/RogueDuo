import { describe, expect, it } from 'vitest';
import { BinTag } from '../../../src/net/api';
import { InputDecoder, InputEncoder, quantizeInput } from '../../../src/net/replication/inputCodec';
import { Btn, type PlayerInput } from '../../../src/sim/api';
import { Rng } from '../../../src/shared/rng';

function input(seq: number, over: Partial<PlayerInput> = {}): PlayerInput {
  return { seq, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0, ...over };
}

describe('input codec', () => {
  it('round trips stick, buttons and aim within quantisation bounds', () => {
    const enc = new InputEncoder();
    const dec = new InputDecoder();
    const rng = new Rng(1);
    for (let seq = 1; seq <= 200; seq++) {
      const a = rng.range(-Math.PI, Math.PI);
      const aim = rng.chance(0.5);
      const src = input(seq, {
        mx: rng.range(-1, 1),
        my: rng.range(-1, 1),
        buttons: rng.int(0, 511),
        ax: aim ? Math.cos(a) : 0,
        ay: aim ? Math.sin(a) : 0,
      });
      const got: PlayerInput[] = [];
      expect(dec.decode(enc.encode(src), (i) => got.push({ ...i }))).toBe(1);
      const g = got[0]!;
      expect(g.seq).toBe(seq);
      expect(Math.abs(g.mx - src.mx)).toBeLessThanOrEqual(0.5 / 127 + 1e-9);
      expect(Math.abs(g.my - src.my)).toBeLessThanOrEqual(0.5 / 127 + 1e-9);
      expect(g.buttons).toBe(src.buttons);
      if (aim) {
        const d = Math.acos(Math.min(1, g.ax * src.ax + g.ay * src.ay));
        expect(d).toBeLessThanOrEqual(Math.PI / 256 + 1e-6);
        expect(Math.hypot(g.ax, g.ay)).toBeCloseTo(1, 6);
      } else {
        expect(g.ax).toBe(0);
        expect(g.ay).toBe(0);
      }
      // the decoded value equals what quantizeInput predicts
      const q = quantizeInput({ ...src });
      expect(g.mx).toBe(q.mx);
      expect(g.my).toBe(q.my);
      expect(g.ax).toBeCloseTo(q.ax, 12);
    }
  });

  it('packets are tiny and tagged', () => {
    const enc = new InputEncoder();
    expect(enc.encode(input(1)).length).toBe(12);
    expect(enc.encode(input(2)).length).toBe(18);
    const p = enc.encode(input(3, { buttons: Btn.Attack | Btn.Soul }));
    expect(p.length).toBe(24);
    expect(p[0]).toBe(BinTag.Input);
    expect(enc.encode(input(4)).length).toBe(24);
  });

  it('recovers lost packets from the redundancy (up to 2 in a row) and never delivers twice', () => {
    const enc = new InputEncoder();
    const dec = new InputDecoder();
    const packets: Uint8Array[] = [];
    for (let seq = 1; seq <= 30; seq++) packets.push(enc.encode(input(seq, { mx: seq / 100 })).slice());
    const seen: number[] = [];
    const deliver = (i: number): number => dec.decode(packets[i]!, (inp) => seen.push(inp.seq));
    // drop packets 5,6 (seq 6,7), 11 (seq 12); duplicate and reorder a few
    for (let i = 0; i < 30; i++) {
      if (i === 5 || i === 6 || i === 11) continue;
      deliver(i);
      if (i === 8) deliver(i); // duplicate
      if (i === 15) deliver(13); // late old packet
    }
    expect(seen).toEqual(Array.from({ length: 30 }, (_, k) => k + 1));
    expect(dec.stats.recovered).toBe(3);
    expect(dec.stats.lost).toBe(0);
    expect(dec.lastSeq).toBe(30);
  });

  it('reports inputs lost beyond the redundancy and continues', () => {
    const enc = new InputEncoder();
    const dec = new InputDecoder();
    const packets: Uint8Array[] = [];
    for (let seq = 1; seq <= 12; seq++) packets.push(enc.encode(input(seq)).slice());
    const seen: number[] = [];
    for (let i = 0; i < 12; i++) {
      if (i >= 3 && i <= 6) continue; // seq 4..7 lost; packet for seq 8 carries 8,7,6
      dec.decode(packets[i]!, (inp) => seen.push(inp.seq));
    }
    expect(seen).toEqual([1, 2, 3, 6, 7, 8, 9, 10, 11, 12]);
    expect(dec.stats.lost).toBe(2);
  });

  it('carries the correct values for redundant records', () => {
    const enc = new InputEncoder();
    const dec = new InputDecoder();
    enc.encode(input(10, { mx: 1, buttons: 1 }));
    enc.encode(input(11, { mx: -1, buttons: 2 }));
    const p = enc.encode(input(12, { my: 1, buttons: 4, ax: 0, ay: 1 })).slice();
    const got: PlayerInput[] = [];
    dec.decode(p, (i) => got.push({ ...i }));
    expect(got.map((g) => [g.seq, g.mx, g.my, g.buttons])).toEqual([
      [10, 1, 0, 1],
      [11, -1, 0, 2],
      [12, 0, 1, 4],
    ]);
    expect(got[2]!.ay).toBeCloseTo(1, 6);
  });

  it('supports inputs held for several ticks (same seq re-encoded) and seq gaps', () => {
    const enc = new InputEncoder();
    const dec = new InputDecoder();
    const seen: [number, number][] = [];
    const push = (seq: number, mx: number): void => {
      dec.decode(enc.encode(input(seq, { mx })), (i) => seen.push([i.seq, i.mx]));
    };
    push(1, 0);
    push(1, 1); // replaced before the host saw a newer seq → not delivered again
    push(2, 1);
    push(600, -1); // gap larger than a delta byte: redundancy is dropped, newest still arrives
    expect(seen).toEqual([
      [1, 0],
      [2, 1],
      [600, -1],
    ]);
  });

  it('accepts a restarted sender and rejects garbage', () => {
    const enc = new InputEncoder();
    const dec = new InputDecoder();
    dec.decode(enc.encode(input(500000)), () => undefined);
    expect(dec.lastSeq).toBe(500000);
    const enc2 = new InputEncoder();
    let n = 0;
    dec.decode(enc2.encode(input(1)), () => n++);
    expect(n).toBe(1);
    expect(dec.lastSeq).toBe(1);
    expect(dec.decode(new Uint8Array([BinTag.Snapshot, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), () => n++)).toBe(0);
    expect(dec.decode(new Uint8Array([BinTag.Input, 3, 0, 0]), () => n++)).toBe(0);
    expect(dec.decode(new ArrayBuffer(0), () => n++)).toBe(0);
    expect(n).toBe(1);
  });
  it('a sender that skips sequence numbers on purpose (60 Hz inputs, every 2nd sent) causes no phantom losses', () => {
    const enc = new InputEncoder();
    const dec = new InputDecoder();
    const packets: Uint8Array[] = [];
    for (let seq = 2; seq <= 80; seq += 2) packets.push(enc.encode(input(seq)).slice());
    const seen: number[] = [];
    for (let i = 0; i < packets.length; i++) {
      if (i === 4 || i === 9 || i === 10) continue; // single loss, double loss: bridged by the redundancy
      if (i >= 20 && i <= 23) continue; // four in a row: seq 42..48 never arrive, 50 carries 50,48,46
      dec.decode(packets[i]!, (inp) => seen.push(inp.seq));
    }
    const expected: number[] = [];
    for (let seq = 2; seq <= 80; seq += 2) if (seq !== 42 && seq !== 44) expected.push(seq);
    expect(seen).toEqual(expected);
    expect(dec.stats.recovered).toBe(3 + 2);
    expect(dec.stats.lost).toBe(2); // exactly the two inputs nobody carried any more — not one per skipped number
  });

  it('hostile packets: repeated sequence numbers are not delivered, random bytes never throw or go backwards', () => {
    const dec = new InputDecoder();
    const seen: number[] = [];
    // count 3, newest 9, both redundancy deltas 0 → would be "9, 9, 9"
    const forged = new Uint8Array(24);
    forged[0] = BinTag.Input;
    forged[1] = 3;
    new DataView(forged.buffer).setUint32(2, 9, true);
    expect(dec.decode(forged, (i) => seen.push(i.seq))).toBe(1);
    expect(seen).toEqual([9]);
    // deltas that lead below zero
    const below = forged.slice();
    new DataView(below.buffer).setUint32(2, 12, true);
    below[12] = 200;
    below[18] = 200;
    dec.decode(below, (i) => seen.push(i.seq));
    expect(seen).toEqual([9, 12]);

    let state = 0x9e3779b9;
    const rnd = (): number => {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return (state >>> 0) / 4294967296;
    };
    const fuzz = new InputDecoder();
    let last = 0;
    let calls = 0;
    for (let k = 0; k < 20000; k++) {
      const len = Math.floor(rnd() * 40);
      const b = new Uint8Array(len);
      for (let i = 0; i < len; i++) b[i] = Math.floor(rnd() * 256);
      if (len > 0 && rnd() < 0.8) b[0] = BinTag.Input;
      if (len > 1 && rnd() < 0.8) b[1] = 1 + Math.floor(rnd() * 3);
      // keep sequence numbers in a small range so that packets are not all "restarts"
      if (len > 5) new DataView(b.buffer).setUint32(2, Math.floor(rnd() * 5000), true);
      expect(() =>
        fuzz.decode(b, (i) => {
          calls++;
          expect(Number.isInteger(i.seq)).toBe(true);
          expect(i.seq).toBeGreaterThan(last);
          expect(Math.abs(i.mx)).toBeLessThanOrEqual(1.01);
          expect(Math.abs(i.my)).toBeLessThanOrEqual(1.01);
          expect(i.buttons).toBeLessThanOrEqual(0x7fff);
          last = i.seq;
        }),
      ).not.toThrow();
      last = fuzz.lastSeq;
    }
    expect(calls).toBeGreaterThan(0);
  });
});
