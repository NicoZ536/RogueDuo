import { describe, expect, it } from 'vitest';
import { SnapshotInterpolator, createFrameView } from '../../../src/net/replication/interpolator';
import { EntKind, createSnapEntity, createSnapshot, type SnapEntity, type Snapshot } from '../../../src/sim/api';
import type { ViewEntity } from '../../../src/render/api';

function ent(id: number, over: Partial<SnapEntity> = {}): SnapEntity {
  return { ...createSnapEntity(), id, kind: EntKind.Enemy, maxHp: 10, hp: 10, ...over };
}
function snap(tick: number, time: number, ents: SnapEntity[], over: Partial<Snapshot> = {}): Snapshot {
  return { ...createSnapshot(), tick, time, ents, count: ents.length, playerEnt: [1, 2], ...over };
}
function find(frame: { ents: ViewEntity[]; count: number }, id: number): ViewEntity | undefined {
  for (let i = 0; i < frame.count; i++) if (frame.ents[i]!.id === id) return frame.ents[i];
  return undefined;
}

/** Client with a controllable clock: wall == presentation time. */
function client(delayOpts = {}) {
  let wall = 0;
  const interp = new SnapshotInterpolator({ mode: 'client', localPlayer: 1, now: () => wall, ...delayOpts });
  return {
    interp,
    frame: createFrameView(),
    setTime: (t: number) => (wall = t),
    /** Feed 20 Hz snapshots of a function of sim time, arriving `latency` after their sim time. */
    feed(from: number, to: number, make: (t: number, tick: number) => SnapEntity[], latency = 0.03) {
      for (let k = from; k <= to; k++) {
        const t = k * 0.05;
        wall = t + latency;
        interp.push(snap(k, t, make(t, k)));
      }
    },
    sample(t: number) {
      wall = t;
      interp.sample(t, this.frame);
      return this.frame;
    },
  };
}

/**
 * Real-time playback: 20 Hz snapshots arrive `latency` after their sim time while frames are sampled at 60 fps.
 * `onFrame` sees every frame from `from` on.
 */
function play(
  c: ReturnType<typeof client>,
  from: number,
  to: number,
  make: (t: number, tick: number) => SnapEntity[] | null,
  onFrame: (f: ReturnType<typeof createFrameView>, t: number) => void,
  latency = 0.03,
): void {
  let next = Math.ceil((from - latency) / 0.05 - 1e-9);
  for (let i = 0; ; i++) {
    const t = from + i / 60;
    if (t > to) break;
    while (next * 0.05 + latency <= t + 1e-9) {
      const ents = make(next * 0.05, next);
      if (ents) {
        c.setTime(next * 0.05 + latency);
        c.interp.push(snap(next, next * 0.05, ents));
      }
      next++;
    }
    onFrame(c.sample(t), t);
  }
}

describe('SnapshotInterpolator (client)', () => {
  it('interpolates positions linearly and angles along the shortest arc', () => {
    const c = client();
    // moves 4 m/s along x; facing crosses ±π
    c.feed(0, 40, (t) => [ent(1, { x: 4 * t, y: 2, facing: Math.PI - 0.2 + t * 0.4 > Math.PI ? Math.PI - 0.2 + t * 0.4 - 2 * Math.PI : Math.PI - 0.2 + t * 0.4 })]);
    const f = c.sample(2.03);
    const e = find(f, 1)!;
    const shown = c.interp.displayedTime;
    // about two intervals behind the newest snapshot (t = 2.0)
    expect(2.0 - shown).toBeGreaterThan(0.07);
    expect(2.0 - shown).toBeLessThan(0.16);
    expect(e.x).toBeCloseTo(4 * shown, 5);
    expect(e.y).toBe(2);
    expect(e.vx).toBeCloseTo(4, 1);
    expect(e.vy).toBeCloseTo(0, 5);
    // facing: continuous through the wrap
    const want = Math.PI - 0.2 + shown * 0.4;
    const diff = Math.atan2(Math.sin(e.facing - want), Math.cos(e.facing - want));
    expect(Math.abs(diff)).toBeLessThan(1e-6);
    expect(f.localEnt).toBe(2);
    expect(f.partnerEnt).toBe(1);
    expect(f.time).toBe(2.03);
  });

  it('renders smoothly between snapshots (monotonic motion, no steps)', () => {
    const c = client();
    c.feed(0, 20, (t) => [ent(1, { x: 3 * t })]);
    let last = -Infinity;
    let maxStep = 0;
    let next = 21;
    for (let t = 1.03; t < 2.5; t += 1 / 60) {
      while (next * 0.05 + 0.03 <= t) {
        c.setTime(next * 0.05 + 0.03);
        c.interp.push(snap(next, next * 0.05, [ent(1, { x: 3 * next * 0.05 })]));
        next++;
      }
      const e = find(c.sample(t), 1)!;
      expect(e.x).toBeGreaterThanOrEqual(last);
      if (last > -Infinity) maxStep = Math.max(maxStep, e.x - last);
      last = e.x;
    }
    expect(maxStep).toBeLessThan(3 / 60 + 0.01);
    expect(c.interp.stats.extrapolated).toBe(0);
    expect(c.interp.stats.interval).toBeCloseTo(0.05, 3);
  });

  it('marks new entities once and reports removed ids at the right display time', () => {
    const c = client();
    const seen: string[] = [];
    let oneWasNewAgain = false;
    // entity 7 exists from tick 11 to 14 (sim time 0.55 .. 0.70)
    play(
      c,
      0,
      1.5,
      (_t, k) => (k >= 11 && k <= 14 ? [ent(1), ent(7, { x: 5 })] : [ent(1)]),
      (f, t) => {
        const e = find(f, 7);
        if (e) seen.push(e.isNew ? 'new@' + c.interp.displayedTime.toFixed(3) : 'old');
        if (f.removed.includes(7)) seen.push('removed@' + c.interp.displayedTime.toFixed(3));
        if (t > 0.5 && (find(f, 1)?.isNew || f.removed.includes(1))) oneWasNewAgain = true;
      },
    );
    expect(seen[0]!.startsWith('new@')).toBe(true);
    expect(seen.filter((x) => x.startsWith('new@'))).toHaveLength(1);
    // it appeared when the display time reached its first snapshot (0.55) …
    const born = Number(seen[0]!.split('@')[1]);
    expect(born).toBeGreaterThanOrEqual(0.55);
    expect(born).toBeLessThan(0.58);
    // … and vanished when the display time reached the first snapshot without it (0.75)
    const removed = seen[seen.length - 1]!;
    expect(removed.startsWith('removed@')).toBe(true);
    expect(Number(removed.split('@')[1])).toBeGreaterThanOrEqual(0.75);
    expect(Number(removed.split('@')[1])).toBeLessThan(0.78);
    expect(seen.filter((x) => x.startsWith('removed@'))).toHaveLength(1);
    expect(oneWasNewAgain).toBe(false);
  });

  it('snaps teleports instead of sliding', () => {
    const c = client();
    const xs: number[] = [];
    play(
      c,
      0,
      1.2,
      (t) => [ent(1, { x: t < 0.5 ? 2 : 30, y: 0 })],
      (f) => {
        const e = find(f, 1);
        if (e) xs.push(e.x);
      },
    );
    expect(xs.length).toBeGreaterThan(40);
    for (const x of xs) expect(x === 2 || x === 30).toBe(true);
    expect(xs[0]).toBe(2);
    expect(xs[xs.length - 1]).toBe(30);
  });

  it('extrapolates at most 100 ms, then freezes with zero velocity', () => {
    const c = client();
    c.feed(0, 20, (t) => [ent(1, { x: 5 * t })]); // newest: t = 1.0, x = 5
    // the stream stops; time goes on
    const at = (t: number): ViewEntity => find(c.sample(t), 1)!;
    const a = at(1.03 + 0.12); // display time ≈ 1.05 → 50 ms past the newest sample
    expect(a.x).toBeGreaterThan(5);
    expect(a.x).toBeLessThanOrEqual(5.5 + 1e-6);
    expect(c.interp.stats.extrapolated).toBe(1);
    const b = at(2.0);
    expect(b.x).toBeCloseTo(5.5, 5); // 5 m/s × 0.1 s cap
    const d = at(3.0);
    expect(d.x).toBeCloseTo(5.5, 5);
    for (let i = 0; i < 30; i++) at(3.0 + i / 60);
    expect(Math.abs(at(3.6).vx)).toBeLessThan(0.01);
  });

  it('tracks animSeq → animTime in display time', () => {
    const c = client();
    const log: { shown: number; seq: number; animTime: number }[] = [];
    // the action animation restarts at sim time 1.0 (tick 20)
    play(
      c,
      0,
      1.6,
      (_t, k) => [ent(1, { anim: 3, animSeq: k >= 20 ? 6 : 5, animDur: 0.4 })],
      (f) => {
        const e = find(f, 1);
        if (e) log.push({ shown: c.interp.displayedTime, seq: e.animSeq, animTime: e.animTime });
      },
    );
    const first = log[0]!;
    expect(first.seq).toBe(5);
    expect(first.animTime).toBeCloseTo(first.shown - 0, 5); // running since it was first seen (sim time 0)
    const before = log.filter((l) => l.seq === 5);
    const after = log.filter((l) => l.seq === 6);
    expect(before.length).toBeGreaterThan(10);
    expect(after.length).toBeGreaterThan(10);
    // switches exactly when the display time passes 1.0 and counts from there
    expect(before[before.length - 1]!.shown).toBeLessThan(1.0);
    expect(after[0]!.shown).toBeGreaterThanOrEqual(1.0);
    for (const l of after) expect(l.animTime).toBeCloseTo(l.shown - 1.0, 5);
    for (let i = 1; i < after.length; i++) expect(after[i]!.animTime - after[i - 1]!.animTime).toBeCloseTo(1 / 60, 3);
  });

  it('applies partial snapshots: untouched id ranges keep interpolating, removal only inside the range', () => {
    const c = client();
    const part = { tick: 0, part: 0, parts: 2, idLo: 1, idHi: 100 };
    let last = createFrameView();
    const got50: boolean[] = [];
    // from tick 11 on only the datagram covering ids 1..100 arrives; it no longer lists id 50
    let next = 0;
    for (let i = 0; i < 80; i++) {
      const t = i / 60;
      while (next * 0.05 + 0.03 <= t + 1e-9) {
        const st = next * 0.05;
        c.setTime(st + 0.03);
        if (next <= 10) c.interp.push(snap(next, st, [ent(1, { x: st }), ent(50, { x: 10 }), ent(900, { x: 20 })]));
        else c.interp.push(snap(next, st, [ent(1, { x: st })]), { ...part, tick: next });
        next++;
      }
      last = c.sample(t);
      got50.push(!!find(last, 50));
    }
    expect(got50.includes(true)).toBe(true);
    expect(find(last, 50)).toBeUndefined(); // removed: inside the covered range and not listed
    expect(find(last, 900)).toBeDefined(); // outside the covered range → untouched (frozen, not removed)
    expect(find(last, 900)!.x).toBe(20);
    expect(find(last, 1)!.x).toBeGreaterThan(1.0); // keeps moving
  });

  it('drops out-of-order snapshots and resets on room change', () => {
    const c = client();
    c.feed(0, 20, (t) => [ent(1, { x: t }), ent(2, { x: 3 })], 0.03);
    c.interp.push(snap(15, 0.75, [ent(1, { x: 99 })]));
    expect(c.interp.stats.droppedStale).toBe(1);
    const f = c.sample(1.03);
    expect(find(f, 1)!.x).toBeLessThan(2);
    // new room: old entities are reported as removed, new ones appear
    c.setTime(1.08);
    c.interp.push(snap(21, 1.05, [ent(5, { x: 7 })], { roomId: 1 }));
    // straggler from the old room is ignored
    c.interp.push(snap(20, 1.0, [ent(1, { x: 1 })], { roomId: 0 }));
    c.setTime(1.13);
    c.interp.push(snap(22, 1.1, [ent(5, { x: 7 })], { roomId: 1 }));
    const g = c.sample(1.3);
    expect(g.roomId).toBe(1);
    expect(g.removed.sort()).toEqual([1, 2]);
    expect(find(g, 5)!.isNew).toBe(true);
    expect(find(g, 1)).toBeUndefined();
  });

  it('treats a reused id with a different def as a new entity', () => {
    const c = client();
    let sawRemoved = false;
    let sawNew = false;
    let sawOld = false;
    play(
      c,
      0,
      1.2,
      (_t, k) => [k <= 10 ? ent(4, { def: 1, x: 1 }) : ent(4, { def: 2, x: 30 })],
      (f) => {
        if (f.removed.includes(4)) sawRemoved = true;
        const e = find(f, 4);
        if (e && e.def === 1) sawOld = true;
        if (e && e.def === 2 && e.isNew) sawNew = true;
        if (e && e.def === 2) expect(e.x).toBe(30); // never slides over from the old entity's position
      },
    );
    expect(sawOld).toBe(true);
    expect(sawRemoved).toBe(true);
    expect(sawNew).toBe(true);
  });

  it('adapts the delay to jitter and stays within bounds', () => {
    const calm = client();
    calm.feed(0, 100, (t) => [ent(1, { x: t })], 0.03);
    calm.sample(5.04);
    for (let i = 1; i < 120; i++) calm.sample(5.04 + i / 60);
    expect(calm.interp.stats.delay).toBeGreaterThan(0.095);
    expect(calm.interp.stats.delay).toBeLessThan(0.115);

    const jittery = client();
    let wall = 0;
    for (let k = 0; k <= 200; k++) {
      const t = k * 0.05;
      wall = t + 0.03 + (k % 3) * 0.02; // 0 / 20 / 40 ms extra
      jittery.setTime(wall);
      jittery.interp.push(snap(k, t, [ent(1, { x: t })]));
      jittery.sample(wall);
    }
    expect(jittery.interp.stats.jitter).toBeGreaterThan(0.008);
    expect(jittery.interp.stats.delay).toBeGreaterThan(calm.interp.stats.delay + 0.015);
    expect(jittery.interp.stats.delay).toBeLessThanOrEqual(0.35);
  });

  it('follows the host clock: re-anchors after a pause instead of freezing for long', () => {
    const c = client();
    c.feed(0, 20, (t) => [ent(1, { x: t })]);
    c.sample(1.03);
    // host paused for 3 s of wall time; sim time continues from 1.0
    for (let k = 21; k <= 40; k++) {
      const t = k * 0.05;
      c.setTime(t + 3 + 0.03);
      c.interp.push(snap(k, t, [ent(1, { x: t })]));
    }
    const e = find(c.sample(2.0 + 3 + 0.03), 1)!;
    expect(e.x).toBeGreaterThan(1.8);
    expect(e.x).toBeLessThanOrEqual(2.0);
  });

  it('uses the local override for the own player only', () => {
    const c = client();
    c.feed(0, 20, (t) => [ent(1, { x: t, kind: EntKind.Player }), ent(2, { x: 10, facing: 1, kind: EntKind.Player })]);
    c.interp.setLocalOverride(42, 43, 1, 2);
    let f = c.sample(1.03);
    expect(find(f, 2)).toMatchObject({ x: 42, y: 43, vx: 1, vy: 2, facing: 1 });
    expect(find(f, 1)!.x).toBeLessThan(2);
    c.interp.setLocalOverride(42, 43, 0, 0, 2.5);
    f = c.sample(1.04);
    expect(find(f, 2)!.facing).toBe(2.5);
    c.interp.clearLocalOverride();
    f = c.sample(1.05);
    expect(find(f, 2)!.x).toBe(10);
  });

  it('reuses ViewEntity objects and the removed array', () => {
    const c = client();
    c.feed(0, 20, (t) => [ent(1, { x: t }), ent(2), ent(3)]);
    const f1 = c.sample(1.03);
    const objs = f1.ents.slice(0, 3);
    const removedRef = f1.removed;
    c.feed(21, 40, (t) => [ent(1, { x: t }), ent(2), ent(3)]);
    const f2 = c.sample(2.03);
    expect(f2.ents.slice(0, 3)).toEqual(objs);
    for (let i = 0; i < 3; i++) expect(f2.ents[i]).toBe(objs[i]);
    expect(f2.removed).toBe(removedRef);
    expect(f2.ents.length).toBe(3);
  });

  it('reset() reports everything as removed and starts clean', () => {
    const c = client();
    c.feed(0, 20, () => [ent(1), ent(2)]);
    c.sample(1.03);
    c.interp.reset();
    const f = c.sample(1.1);
    expect(f.count).toBe(0);
    expect(f.removed.sort()).toEqual([1, 2]);
    expect(c.sample(1.2).removed).toEqual([]);
  });
});

describe('SnapshotInterpolator (host)', () => {
  it('shows the own simulation with about one tick of delay', () => {
    const interp = new SnapshotInterpolator({ mode: 'host', localPlayer: 0, now: () => 0 });
    const frame = createFrameView();
    const dt = 1 / 60;
    let acc = 0;
    let simTime = 0;
    let tick = 0;
    let present = 0;
    let worst = 0;
    let lastX = -1;
    // variable frame times around 60 fps
    const frames = [0.016, 0.017, 0.015, 0.02, 0.014, 0.0167, 0.033, 0.016, 0.0167, 0.012];
    for (let i = 0; i < 600; i++) {
      const fdt = frames[i % frames.length]!;
      present += fdt;
      acc += fdt;
      while (acc >= dt) {
        acc -= dt;
        tick++;
        simTime += dt;
        interp.push(snap(tick, simTime, [ent(1, { x: 6 * simTime, kind: EntKind.Player })]), null, present - acc);
      }
      interp.sample(present, frame);
      if (i < 5) continue;
      const e = find(frame, 1)!;
      const lag = present - e.x / 6; // how far behind "now" the displayed state is
      worst = Math.max(worst, lag);
      expect(lag).toBeGreaterThan(-1e-6);
      expect(e.x).toBeGreaterThanOrEqual(lastX);
      lastX = e.x;
    }
    expect(worst).toBeLessThan(2.2 * dt);
    expect(frame.localEnt).toBe(1);
    expect(frame.partnerEnt).toBe(2);
    expect(interp.stats.delay).toBeCloseTo(dt, 6);
  });

  it('also works without explicit arrival times (wall clock estimate)', () => {
    let wall = 100;
    const interp = new SnapshotInterpolator({ mode: 'host', localPlayer: 0, now: () => wall });
    const frame = createFrameView();
    const dt = 1 / 60;
    let present = 0;
    for (let i = 1; i <= 300; i++) {
      wall += dt;
      present += dt;
      interp.push(snap(i, i * dt, [ent(1, { x: i * dt })]));
      interp.sample(present, frame);
    }
    const e = find(frame, 1)!;
    expect(300 * dt - e.x).toBeGreaterThanOrEqual(0);
    expect(300 * dt - e.x).toBeLessThan(2.5 * dt);
  });
});

describe('interpolator: scene clock restarts while the tick counter runs on', () => {
  it('a straggler of the old scene (same room index, late scene time) does not freeze the new scene', () => {
    const c = client();
    // the app reset the interpolator for the new layout, then a last datagram of the old scene arrives …
    c.setTime(9.98);
    c.interp.push(snap(2000, 480, [ent(1, { x: 99 }), ent(7, { x: 50 })]));
    c.sample(10);
    // … followed by the new scene: tick continues, time starts at zero, ids are reused
    let frame = c.frame;
    for (let k = 0; k <= 40; k++) {
      const at = 10.02 + k * 0.05;
      c.setTime(at);
      c.interp.push(snap(2003 + k * 3, k * 0.05, [ent(1, { x: k * 0.1 })]));
      frame = c.sample(at + 0.005);
    }
    const e = find(frame, 1)!;
    expect(e.x).toBeGreaterThan(3.4); // 2 m/s for 2 s minus the playout delay
    expect(e.x).toBeLessThanOrEqual(4);
    expect(find(frame, 7)).toBeUndefined();
  });
});

describe('interpolator: wrong guesses during a stall', () => {
  /** An enemy runs at 6 m/s and changes course at t = 2 s, exactly when 250 ms of snapshots get stuck. */
  function stall(pos: (t: number) => { x: number; y: number }, fps: number): { step: number; back: number; error: number }[] {
    const c = client();
    const out: { step: number; back: number; error: number }[] = [];
    let k = 1;
    let last: { x: number; y: number } | null = null;
    for (let i = 0; i / fps <= 4; i++) {
      const now = 0.2 + i / fps;
      for (; k * 0.05 + 0.03 <= now; k++) {
        const t = k * 0.05;
        if (t > 2 && t <= 2.25 && now < 2.3) break; // stuck in a buffer, released together at 2.3 s
        c.setTime(now);
        c.interp.push(snap(k, t, [ent(1, pos(t))]));
      }
      const e = find(c.sample(now), 1);
      if (!e) continue;
      if (last) {
        const real = pos(c.interp.displayedTime);
        out.push({ step: Math.hypot(e.x - last.x, e.y - last.y), back: last.x - e.x, error: Math.hypot(e.x - real.x, e.y - real.y) });
      }
      last = { x: e.x, y: e.y };
    }
    return out;
  }

  for (const fps of [60, 120]) {
    it(`${fps} Hz: an enemy that stopped during the stall glides back instead of jumping`, () => {
      const f = stall((t) => ({ x: Math.min(t, 2) * 6, y: 3 }), fps);
      const overshoot = Math.max(...f.map((s) => s.error));
      expect(overshoot).toBeGreaterThan(0.4); // the guess really was wrong …
      expect(Math.max(...f.map((s) => s.back))).toBeLessThan(overshoot * 0.2 * (60 / fps) + 1e-6); // … but no frame snaps
      expect(f.at(-1)!.error).toBeLessThan(0.001);
    });

    it(`${fps} Hz: an enemy that turned during the stall never moves further in one frame than running allows`, () => {
      const f = stall((t) => (t <= 2 ? { x: t * 6, y: 3 } : { x: 12, y: 3 + (t - 2) * 6 }), fps);
      expect(Math.max(...f.map((s) => s.error))).toBeGreaterThan(0.4);
      // 6 m/s, up to 1.5× while catching up, plus the easing
      expect(Math.max(...f.map((s) => s.step))).toBeLessThan((6 * 1.5) / fps + 0.17 * (60 / fps));
      expect(f.at(-1)!.error).toBeLessThan(0.001);
    });
  }
});
