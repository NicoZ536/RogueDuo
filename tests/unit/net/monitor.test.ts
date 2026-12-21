import { describe, expect, it } from 'vitest';
import type { LinkStats } from '../../../src/net/api';
import { LinkMonitor, qualityBars } from '../../../src/net/monitor';

const blank = (): LinkStats => ({ rtt: 0, jitter: 0, loss: 0, route: 'unknown', bytesIn: 0, bytesOut: 0, quality: 0 });

describe('link monitor', () => {
  it('maps measurements to 0–4 bars', () => {
    expect(qualityBars(10, 2, 0, false)).toBe(0);
    expect(qualityBars(10, 2, 0, true)).toBe(4);
    expect(qualityBars(90, 10, 0.01, true)).toBe(3);
    expect(qualityBars(200, 40, 0.08, true)).toBe(2);
    expect(qualityBars(500, 10, 0, true)).toBe(1);
    expect(qualityBars(20, 5, 0.3, true)).toBe(1);
  });

  it('smooths the RTT and derives jitter from its variation', () => {
    const m = new LinkMonitor();
    m.reset(0);
    m.noteRtt(20);
    expect(m.rtt).toBe(20);
    for (let i = 0; i < 100; i++) m.noteRtt(40);
    expect(m.rtt).toBeCloseTo(40, 1);
    expect(m.jitter(0)).toBeLessThan(0.5);
    for (let i = 0; i < 100; i++) m.noteRtt(i % 2 ? 20 : 60);
    expect(m.jitter(0)).toBeGreaterThan(15);
    m.noteRtt(-5);
    m.noteRtt(NaN);
    expect(Number.isFinite(m.rtt)).toBe(true);
  });

  it('a slow first round trip (connection still settling) is forgotten within a few heartbeats', () => {
    const m = new LinkMonitor();
    m.reset(0);
    m.noteRtt(400);
    for (let i = 0; i < 7; i++) m.noteRtt(20);
    expect(m.rtt).toBeLessThan(70); // 3–4 heartbeats (two pongs each); plain 1/8 smoothing would still show ~170 ms
  });

  it('resetLoss(): an outage that is over no longer counts', () => {
    const m = new LinkMonitor();
    m.reset(0);
    for (let s = 0; s < 20; s++) m.notePeerPing(s);
    m.resetLoss();
    for (let s = 35; s < 38; s++) m.notePeerPing(s); // 15 pings went into the void
    expect(m.loss).toBe(0);
    m.notePeerPing(39);
    expect(m.loss).toBeCloseTo(0.2, 5); // real loss after the return is measured as usual
  });

  it('estimates loss from the peer ping sequence, including wrap-around and reordering', () => {
    const m = new LinkMonitor();
    m.reset(0);
    for (let s = 0; s < 40; s++) m.notePeerPing(s);
    expect(m.loss).toBe(0);
    // every 4th ping lost
    for (let s = 40; s < 104; s++) if (s % 4 !== 0) m.notePeerPing(s);
    expect(m.loss).toBeCloseTo(0.25, 2);
    // late arrival of a "lost" one inside the window repairs it
    const before = m.loss;
    m.notePeerPing(100);
    expect(m.loss).toBeLessThan(before);
    // wrap-around
    const w = new LinkMonitor();
    w.reset(0);
    for (let s = 65500; s < 65536 + 40; s++) w.notePeerPing(s & 0xffff);
    expect(w.loss).toBe(0);
    // long outage → window empty except the newest
    w.notePeerPing(500);
    expect(w.loss).toBeGreaterThan(0.9);
  });

  it('prefers arrival jitter of the data stream while it flows', () => {
    const m = new LinkMonitor();
    m.reset(0);
    m.noteRtt(30);
    m.noteRtt(30);
    let t = 1000;
    for (let i = 0; i < 100; i++) {
      t += 50;
      m.noteArrival(t);
    }
    expect(m.jitter(t)).toBeLessThan(0.5);
    for (let i = 0; i < 100; i++) {
      t += i % 2 ? 20 : 80;
      m.noteArrival(t);
    }
    expect(m.jitter(t)).toBeGreaterThan(15);
    // stream stopped → falls back to RTT jitter
    expect(m.jitter(t + 5000)).toBeLessThan(1);
  });

  it('fills LinkStats', () => {
    const m = new LinkMonitor();
    m.reset(0);
    const s = blank();
    m.fill(s, null, true, 0);
    expect(s.quality).toBe(0); // nothing measured yet
    m.noteRtt(12);
    m.fill(s, { rtt: 3, route: 'host', bytesIn: 10, bytesOut: 20, localType: 'host', remoteType: 'host' }, true, 0);
    expect(s).toMatchObject({ rtt: 12, route: 'host', bytesIn: 10, bytesOut: 20, quality: 4, loss: 0 });
    m.fill(s, null, false, 0);
    expect(s.quality).toBe(0);
    expect(s.route).toBe('host'); // last known route is kept
  });
});
