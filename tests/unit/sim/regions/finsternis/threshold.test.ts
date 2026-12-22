/** Phase V of Nharos, „Die Schwelle“: the floor, the stones, the bar, the call, the broken ring (E-A17, E-A18, E-C12 … E-C15). */
import { describe, expect, it } from 'vitest';
import { Btn, Tile } from '../../../../../src/sim/api';
import { segmentOf } from '../../../../../src/sim/regions/finsternis/nharos_gate';
import { inLight } from '../../../../../src/sim/regions/finsternis/room';
import { reach, walkMask } from '../../../../../src/sim/world/validate';
import { NHAROS, put, setInput } from './kit';
import { stage, type Stage, type StageOpts } from './stage';

function threshold(players: number, opts: StageOpts = {}): Stage {
  const s = stage(NHAROS, players, 0.11, opts);
  expect(s.until(() => s.boss.ai!.phase === 4 && s.nh().floorT < 0 && s.w.interactables.some((i) => i.tag === 'rune1' && i.usable), 30)).toBe(true);
  s.run(6);
  return s;
}
const stone = (s: Stage, k: number) => s.w.interactables.find((i) => i.active && i.tag === `rune${k + 1}`)!;
/** Player i stands at stone k and holds. */
const hold = (s: Stage, i: number, k: number): void => {
  const t = stone(s, k);
  if (Math.hypot(s.p[i].x - t.x, s.p[i].y - t.y) > 1.6) put(s.sim, i, t.x, t.y + 1.1);
  setInput(s.sim, i, 0, 0, Btn.Interact);
};
const far = (s: Stage, x: number, y: number): number => Math.hypot(x - s.w.layout.tags.center.x, y - s.w.layout.tags.center.y);

/** The ground as it is now: what broke or fell is no obstacle any more. */
const live = (s: Stage) => ({ ...s.w.layout, props: s.w.layout.props.filter((p) => p.ent === 0 || !s.w.deadProps.has(p.ent)) });

describe('the floor falls', () => {
  it('a black disc of 17 metres, a ring on which every point can be reached, everybody stands on it, nobody can strike him', () => {
    for (const players of [1, 2]) {
      const s = threshold(players);
      const l = s.w.layout;
      for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) if (far(s, x + 0.5, y + 0.5) < 16.9) expect(l.tiles[y * l.w + x] === Tile.Pit || l.tiles[y * l.w + x] === Tile.Void).toBe(true);
      const seen = reach(live(s), walkMask(live(s)), { x: l.tags.center.x, y: l.tags.center.y + 20.6 });
      for (let k = 0; k < 72; k++) {
        const a = (k * Math.PI) / 36;
        const x = Math.floor(l.tags.center.x + Math.cos(a) * 19.5);
        const y = Math.floor(l.tags.center.y + Math.sin(a) * 19.5);
        if ([0, 1].some((q) => Math.hypot(stone(s, q).x - x - 0.5, stone(s, q).y - y - 0.5) < 1.5)) continue; // the stone itself
        const free = [0, 1, -1].some((q) => seen[Math.floor(l.tags.center.y + Math.sin(a) * (19.5 + q)) * l.w + Math.floor(l.tags.center.x + Math.cos(a) * (19.5 + q))] === 1);
        expect(free, `${k * 5} degrees`).toBe(true);
      }
      for (const q of s.p) expect(far(s, q.x, q.y)).toBeGreaterThan(17);
      expect(s.hit(0, s.boss, 1e5)).toBe(0);
      expect(s.w.actors.some((a) => a.alive && a.enemyDef?.id === 'fi_kettenanker')).toBe(false);
    }
  });
});

describe('Die Tür halten', () => {
  it('together: it only closes while both stones are held, about thirty seconds; blows do not tear anybody away', () => {
    const s = threshold(2);
    s.run(4, null, () => hold(s, 0, 0));
    expect(s.nh().bar).toBe(0);
    expect(inLight(s.w, stone(s, 0).x, stone(s, 0).y + 2)).toBe(true);
    s.run(5, null, () => (hold(s, 0, 0), hold(s, 1, 1)));
    const b = s.nh().bar;
    expect(b).toBeGreaterThan(0.14);
    expect(b).toBeLessThan(0.18);
    // rooted, but a blow does not let go
    const x = s.p[0].x;
    s.hit(1, s.p[0], 0);
    s.p[0].hp -= 1;
    s.p[0].lastDamagedT = s.sim.time;
    s.run(0.5, null, () => (hold(s, 0, 0), hold(s, 1, 1)));
    expect(s.nh().held).toEqual([true, true]);
    expect(s.p[0].x).toBe(x);
    // let go: it slips slowly, never behind the last bolt
    s.run(9, null, () => (hold(s, 0, 0), hold(s, 1, 1)));
    expect(s.said('Ein Riegel fällt')).toBeGreaterThanOrEqual(1);
    const top = s.nh().bar;
    setInput(s.sim, 0, 0, 0, 0);
    setInput(s.sim, 1, 0, 0, 0);
    s.run(30);
    expect(s.nh().bar).toBeLessThan(top);
    expect(s.nh().bar).toBeGreaterThanOrEqual(0.25 * Math.floor(top * 4) - 1e-6);
    expect(s.until(() => !s.boss.alive, 40, null, () => (hold(s, 0, 0), hold(s, 1, 1)))).toBe(true);
  });
  it('alone: the echo holds the other stone for twenty seconds, then it has to be relieved', () => {
    const s = threshold(1);
    s.run(3, null, () => hold(s, 0, 0));
    expect(s.nh().held).toEqual([true, true]);
    const early = s.nh().bar;
    expect(early).toBeGreaterThan(0.05);
    let k = 0;
    let changes = 0;
    const done = s.until(() => !s.boss.alive, 90, null, () => {
      // the echo at the other stone tires: over there
      if (s.nh().echoUntil[1 - k] <= s.sim.time + 1 && s.nh().holdT[0] > 5) (k = 1 - k), changes++;
      hold(s, 0, k);
    });
    expect(done).toBe(true);
    expect(changes).toBeGreaterThanOrEqual(1);
  });
  it('Ewige Finsternis: the full bar waits for the last act', () => {
    for (const players of [1, 2]) {
      const s = threshold(players, { ngPlus: true });
      s.nh().bar = 0.97;
      s.run(3, null, () => (hold(s, 0, 0), players > 1 && hold(s, 1, 1)));
      expect(s.nh().bar).toBe(1);
      expect(s.boss.alive).toBe(true);
      expect(s.said('Jetzt')).toBe(1);
      s.run(0.5);
      for (let i = 0; i < players; i++) setInput(s.sim, i, 0, 0, Btn.Soul);
      s.rec.run(1.5);
      expect(s.boss.alive, `${players}`).toBe(false);
    }
  });
});

describe('Heimruf', () => {
  function call(players: number): Stage {
    const s = threshold(players);
    s.run(9, null, () => (hold(s, 0, 0), players > 1 && hold(s, 1, 1)));
    const b = s.nh().bar;
    expect(s.until(() => s.nh().callWarn > 0, 4, 'heimruf')).toBe(true);
    s.until(() => s.nh().callT > 0, 3, null, () => (hold(s, 0, 0), players > 1 && hold(s, 1, 1)));
    expect(s.nh().bar).toBeLessThan(b + 0.08);
    return s;
  }
  it('tears both from the stones and locks them; who runs against the pull stays, who stands still is swallowed and comes back', () => {
    const s = call(2);
    s.run(0.2, null, () => (hold(s, 0, 0), hold(s, 1, 1)));
    expect(s.nh().held).toEqual([false, false]);
    expect(stone(s, 0).usable).toBe(false);
    const c = s.w.layout.tags.center;
    put(s.sim, 0, c.x - 19.5, c.y);
    put(s.sim, 1, c.x + 19.5, c.y);
    setInput(s.sim, 1, 0, 0, 0);
    let gone = false;
    s.run(3, null, () => {
      setInput(s.sim, 0, -1, 0);
      gone ||= s.nh().goneT[1] > 0;
      expect(s.nh().goneT[0]).toBe(0);
    });
    expect(gone).toBe(true);
    s.until(() => s.nh().callT <= 0 && s.nh().goneT[1] <= 0, 8, null, () => (setInput(s.sim, 0, -1, 0), setInput(s.sim, 1, 1, 0)));
    s.run(1);
    expect(far(s, s.p[1].x, s.p[1].y)).toBeGreaterThan(17);
    expect(s.p[1].targetable).toBe(true);
    expect(s.p[1].downed).toBe(false);
    expect(stone(s, 0).usable).toBe(true);
  });
  it('alone as well, and the echo is gone with it', () => {
    const s = call(1);
    s.run(0.1);
    expect(s.nh().echoUntil[0] > s.sim.time || s.nh().echoUntil[1] > s.sim.time).toBe(false);
  });
});

describe('Ringbruch (Verdammnis)', () => {
  it('pieces of the ring go dark after a warning, never those with a stone, never both ways between the stones, and come back', () => {
    const s = threshold(2, { difficulty: 'verdammnis' });
    const spare = [0, 1].map((k) => segmentOf(Math.atan2(stone(s, k).y - s.w.layout.tags.center.y, stone(s, k).x - s.w.layout.tags.center.x)));
    const c = s.w.layout.tags.center;
    const cell = (deg: number): number => s.w.layout.tiles[Math.floor(c.y + Math.sin((deg * Math.PI) / 180) * 19.5) * s.w.layout.w + Math.floor(c.x + Math.cos((deg * Math.PI) / 180) * 19.5)];
    for (let round = 0; round < 6; round++) {
      const i = s.def.attacks.findIndex((a) => a.id === 'ringbruch');
      s.nh().cds[i] = 0;
      s.rec.run(1 / 30);
      const dead = [...s.nh().deadSegments];
      expect(dead.length).toBeGreaterThanOrEqual(1);
      for (const k of dead) expect(spare).not.toContain(k);
      // whoever stands there is moved to the light
      const a = (dead[0] * Math.PI) / 4;
      put(s.sim, 0, c.x + Math.cos(a) * 19.5, c.y + Math.sin(a) * 19.5);
      const t0 = s.sim.time;
      s.until(() => s.nh().segmentT > 0, 4);
      expect(s.sim.time - t0).toBeGreaterThan(1);
      expect(cell(dead[0] * 45)).toBe(Tile.Pit);
      expect(dead).not.toContain(segmentOf(Math.atan2(s.p[0].y - c.y, s.p[0].x - c.x)));
      const seen = reach(live(s), walkMask(live(s)), stone(s, 0));
      const t = stone(s, 1);
      let ok = false;
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) ok ||= seen[(Math.floor(t.y) + y) * s.w.layout.w + Math.floor(t.x) + x] === 1;
      expect(ok, 'one way between the stones stays').toBe(true);
      s.until(() => s.nh().segmentT <= 0, 10);
      expect(cell(dead[0] * 45)).toBe(Tile.FloorAlt);
    }
  });
});
