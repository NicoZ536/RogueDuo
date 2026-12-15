import { describe, expect, it } from 'vitest';
import { ReliableLayer } from '../../../src/net/reliable';

/** Two layers joined by an in-memory "channel" that can be cut. */
function pair(opts = {}) {
  const a = new ReliableLayer(opts);
  const b = new ReliableLayer(opts);
  const gotA: string[] = [];
  const gotB: string[] = [];
  const ctlB: string[] = [];
  let connected = true;
  const toB = (frame: string): void => {
    if (!connected) return;
    const r = b.receive(frame);
    if (r?.kind === 'message') gotB.push(r.json);
    else if (r?.kind === 'control') ctlB.push(r.json);
  };
  const toA = (frame: string): void => {
    if (!connected) return;
    const r = a.receive(frame);
    if (r?.kind === 'message') gotA.push(r.json);
  };
  return {
    a,
    b,
    gotA,
    gotB,
    ctlB,
    sendA: (json: string) => a.framesFor(a.push(json), toB),
    sendB: (json: string) => b.framesFor(b.push(json), toA),
    cut: () => (connected = false),
    heal: () => {
      connected = true;
      a.resend(toB);
      b.resend(toA);
    },
    toA,
    toB,
  };
}

describe('reliable layer', () => {
  it('delivers in order and prunes the queue on acknowledgement', () => {
    const p = pair();
    p.sendA('"1"');
    p.sendA('"2"');
    p.sendA('"3"');
    expect(p.gotB).toEqual(['"1"', '"2"', '"3"']);
    expect(p.a.pending).toBe(3); // nothing came back yet
    p.sendB('"x"'); // carries ack = 3
    expect(p.gotA).toEqual(['"x"']);
    expect(p.a.pending).toBe(0);
    expect(p.b.pending).toBe(1);
    // control frames carry acks too
    p.toB(p.a.control('{"m":"ping","t":1}'));
    expect(p.ctlB).toEqual(['{"m":"ping","t":1}']);
    expect(p.b.pending).toBe(0);
  });

  it('re-sends unacknowledged messages after a reconnect without duplicates', () => {
    const p = pair();
    p.sendA('"a1"');
    p.sendB('"b1"');
    p.cut();
    p.sendA('"a2"');
    p.sendA('"a3"');
    p.sendB('"b2"');
    expect(p.gotB).toEqual(['"a1"']);
    expect(p.a.pending).toBe(2);
    p.heal();
    expect(p.gotB).toEqual(['"a1"', '"a2"', '"a3"']);
    expect(p.gotA).toEqual(['"b1"', '"b2"']);
    // a second resend (e.g. another reconnect before acks arrived) delivers nothing twice
    p.a.resend(p.toB);
    p.b.resend(p.toA);
    expect(p.gotB).toEqual(['"a1"', '"a2"', '"a3"']);
    expect(p.gotA).toEqual(['"b1"', '"b2"']);
  });

  it('drops duplicates of already delivered messages (frames replayed verbatim)', () => {
    const a = new ReliableLayer();
    const b = new ReliableLayer();
    const frames: string[] = [];
    for (let i = 1; i <= 5; i++) a.framesFor(a.push(`"${i}"`), (f) => frames.push(f));
    const got: string[] = [];
    const feed = (f: string): void => {
      const r = b.receive(f);
      if (r?.kind === 'message') got.push(r.json);
    };
    frames.slice(0, 3).forEach(feed);
    frames.forEach(feed); // 1..3 again, then 4, 5
    frames.forEach(feed);
    expect(got).toEqual(['"1"', '"2"', '"3"', '"4"', '"5"']);
    expect(b.ack).toBe(5);
  });

  it('fragments large messages and reassembles them, also across an interrupted transfer', () => {
    const big = JSON.stringify({ text: 'äöü€😀'.repeat(4000), n: 1 });
    const p = pair({ chunkChars: 1000 });
    const frames: string[] = [];
    const n = p.a.push(big);
    p.a.framesFor(n, (f) => frames.push(f));
    expect(frames.length).toBeGreaterThan(20);
    for (const f of frames) {
      expect(f.length).toBeLessThanOrEqual(1000 + 40);
      // no frame ends with a lone high surrogate
      const last = f.charCodeAt(f.length - 1);
      expect(last >= 0xd800 && last <= 0xdbff).toBe(false);
      // every frame survives UTF-8 encoding unchanged
      expect(new TextDecoder().decode(new TextEncoder().encode(f))).toBe(f);
    }
    // half of the fragments arrive, then the connection drops
    frames.slice(0, 10).forEach(p.toB);
    expect(p.gotB).toEqual([]);
    p.a.resend(p.toB);
    expect(p.gotB).toEqual([big]);
    // and once more → no duplicate
    p.a.resend(p.toB);
    expect(p.gotB).toHaveLength(1);
    // small message afterwards keeps the order
    p.sendA('"after"');
    expect(p.gotB[1]).toBe('"after"');
  });

  it('keeps separate sequence spaces per direction and survives reset()', () => {
    const p = pair();
    for (let i = 0; i < 10; i++) p.sendA(`"a${i}"`);
    for (let i = 0; i < 3; i++) p.sendB(`"b${i}"`);
    expect(p.gotB).toHaveLength(10);
    expect(p.gotA).toHaveLength(3);
    p.a.reset();
    p.b.reset();
    p.sendA('"fresh"');
    expect(p.gotB[10]).toBe('"fresh"');
    expect(p.a.pending).toBe(1);
  });

  it('ignores malformed frames and flags queue overflow', () => {
    const l = new ReliableLayer({ maxQueued: 3 });
    expect(l.receive('')).toBeNull();
    expect(l.receive('garbage')).toBeNull();
    expect(l.receive('Mx,y|{}')).toBeNull();
    expect(l.receive('M5,0|{}')).toBeNull(); // gap: cannot be delivered
    expect(l.receive('F1,0,1,3|part')).toBeNull(); // fragment without its start
    expect(l.ack).toBe(0);
    for (let i = 0; i < 3; i++) l.push('1');
    expect(l.overflow).toBe(false);
    l.push('1');
    expect(l.overflow).toBe(true);
  });
});
