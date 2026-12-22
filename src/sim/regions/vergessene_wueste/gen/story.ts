/**
 * Stages of the story beats and event rooms (`staging` of the beats, `staging` of EventRoomDef). Every one sets the
 * spot 'story' / 'altar', two places for tablets and the marks 'npc' and 'boss' the cutscenes look at.
 */
import { Tile } from '../../../api';
import type { Board } from './board';

const F = Tile.Floor;
const ALT = Tile.FloorAlt;
const WALL = Tile.Wall;
const PIT = Tile.Pit;
const PLANK = Tile.Bridge;
const ICE = Tile.Ice;
const FRONT = Math.PI / 2;
const EXITS = { one: 0.5, two: [0.28, 0.72], three: [0.2, 0.5, 0.8] } as const;

/** Main spot of a scene, tablets and marks around it. */
function scene(s: Board, x: number, y: number, lore = 5): void {
  s.spot('story', x, y);
  s.spot('altar', x, y);
  s.spot('lore0', x - lore, y + 1.5);
  s.spot('lore1', x + lore, y + 1.5);
  s.spot('npc', x + 2.6, y + 2);
}

/** sb_vw_1: a crossing whose signpost has lost its names, in the ruin of a way station. */
export function wegkreuz(s: Board): void {
  const { w, h, c, n } = s;
  const cx = Math.floor(w / 2) + 0.5;
  s.disc(cx, h * 0.54, w * 0.42, h * 0.38, F, { rough: 2.4 });
  s.disc(w * 0.24, h * 0.36, w * 0.18, h * 0.22, F, { rough: 1.6 });
  s.disc(w * 0.78, h * 0.36, w * 0.18, h * 0.22, F, { rough: 1.6 });
  // three ways meet here; the station's walls stand only on the up-wind side
  for (const [u, v] of [[0.5, 1], [0.1, 0.5], [0.9, 0.44], [0.5, 0]]) s.caravan([{ x: cx, y: h * 0.45 }, { x: cx + (w * u - cx) * 0.5 + 1, y: h * (0.45 + (v - 0.45) * 0.5) }, { x: w * u, y: h * v }], 2.2);
  s.block(cx - 7.4, h * 0.3, 3, 0.9, 0.08, WALL);
  s.block(cx - 10, h * 0.42, 0.9, 2.4, 0.08, WALL);
  s.block(cx + 8, h * 0.28, 2.4, 0.9, -0.1, WALL);
  s.barchan(w * 0.82, h * 0.66, 3.4, n.wind);
  scene(s, cx, h * 0.42);
  s.fix('vw_signpost_blank', cx, h * 0.42 - 2.4, FRONT, 1.6);
  s.fix('vw_sandstone_pillar', cx - 4.4, h * 0.3, 0);
  s.fix('vw_sandstone_pillar_broken', cx + 4.6, h * 0.3, 0);
  s.fix('vw_awning_tattered', cx - 7.4, h * 0.4, FRONT);
  for (let i = 0; i < 5; i++) s.fix('vw_blank_gravestone', cx - 9 + i * 1.5, h * 0.68 + (i % 2) * 1.1, FRONT);
  s.fix('vw_rib_arch', w * 0.24, h * 0.72, 0.6);
  c.scenes.push({ x: w * 0.17, y: h * 0.42, r: 1.8 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt(EXITS, (x) => s.northRow(x));
}

/** sb_vw_3: a lecture hall with tiers; the flood of sand came in through the back. */
export function hoersaal(s: Board): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const y0 = 8;
  s.rect(4, 4, w - 5, h - 3, F, { cut: 5 });
  // tiers: arcs of benches around the lectern, broken by three stairs
  for (let r = 0; r < 3; r++) {
    const rad = 7 + r * 3.6;
    s.ring(cx, y0, rad * 1.15, rad, 1.1, WALL, { from: 0.32, arc: Math.PI - 0.64, over: [F] });
  }
  s.stroke([{ x: cx, y: y0 }, { x: cx, y: h - 4 }], 3.6, F);
  for (const k of [-1, 1]) s.stroke([{ x: cx + k * 3, y: y0 + 1 }, { x: cx + k * w * 0.42, y: h * 0.78 }], 3, F);
  s.disc(cx, y0, 5, 3.6, ALT, { over: [F] });
  const k = rng.pick([-1, 1]);
  s.disc(cx + k * w * 0.36, h - 5, 6, 3.6, WALL, { rough: 1.6, over: [F] });
  scene(s, cx, y0, 7);
  s.fix('vw_lectern', cx, y0 - 2, FRONT, 1.3);
  s.fix('vw_gold_tablet', cx - 1.6, y0 - 2.6, FRONT, 1.4);
  s.fix('vw_statue_scribe', cx - 5.4, y0 - 2.6, FRONT);
  s.fix('vw_statue_scribe', cx + 5.4, y0 - 2.6, FRONT);
  for (const [a, r] of [[0.7, 8.6], [1.1, 8.8], [2.3, 8.7], [0.6, 12.4], [2.1, 12.2], [2.6, 12.6]]) s.fix('vw_clockwork_servant', cx + Math.cos(a) * r * 1.15, y0 + Math.sin(a) * r, -FRONT);
  s.fix('vw_brazier', cx - 3.4, y0 + 2.4);
  s.fix('vw_brazier', cx + 3.4, y0 + 2.4);
  c.scenes.push({ x: cx - k * w * 0.4, y: h - 5.5, r: 1.6 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.26, 0.74], three: [0.24, 0.5, 0.76] }, (x) => s.northRow(x));
}

/** sb_vw_4: a vault of fused glass; the object stands on a plate over a bottomless split. */
export function glasgewoelbe(s: Board): void {
  const { w, h, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.44) + 0.5;
  s.shard(cx, h * 0.5, w * 0.42, h * 0.43, 8, F, 0.1);
  s.rect(cx - 9, cy - 5, cx + 9, cy + 6, F, { cut: 4 });
  s.shard(cx, cy, 7.6, 6, 8, PIT, 0.06);
  s.shard(cx, cy, 4.6, 3.8, 7, ALT, 0.05);
  s.rect(cx - 1.5, cy + 2, cx + 1.4, cy + 7, PLANK, { over: [PIT] });
  s.rect(cx - 8, cy - 0.5, cx - 4, cy + 0.5, Tile.Cracked, { over: [PIT] });
  s.shard(cx + 9, h * 0.72, 3.2, 2.4, 6, ICE, 0.1, [F]);
  scene(s, cx, cy, 3);
  s.spot('lore0', cx - 10, cy + 3);
  s.spot('lore1', cx + 10, cy - 1);
  s.spot('npc', cx + 2.4, cy + 1);
  for (const [dx, dy, k] of [[-9.4, -4.4, 1.2], [-8, -5.6, 0.8], [9.4, -4, 1.3], [10.4, 2.8, 0.9], [-10.6, 5.6, 1.1], [7.4, 7.4, 0.8]]) s.fix('vw_glass_spire', cx + dx, cy + dy, undefined, k);
  s.fix('vw_sunglass_lens', cx - 3.4, cy + 8, 0.6);
  s.fix('vw_sunglass_lens', cx + 5.4, cy - 7, 2.2);
  c.spawn = { x: cx, y: h - 4.5 };
  s.poly([{ x: cx - 4, y: h - 3 }, { x: cx + 4, y: h - 3 }, { x: cx + 4, y: cy + 6 }, { x: cx - 4, y: cy + 6 }], F, [WALL]);
  s.exitsAt({ one: 0.5, two: [0.3, 0.7], three: [0.26, 0.5, 0.74] }, (x) => s.northRow(x));
}

/** sb_vw_5 / sb_vw_6: the hall of the ritual, before and after: the same plan, the second time the dome is open. */
export function ritual(after: boolean): (s: Board) => void {
  return (s) => {
    const { w, h, c } = s;
    const cx = Math.floor(w / 2) + 0.5;
    const cy = Math.floor(h * 0.46) + 0.5;
    s.disc(cx, cy, w * 0.38, h * 0.38, F);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      s.disc(cx + Math.cos(a) * w * 0.38, cy + Math.sin(a) * h * 0.37, 2.8, 2.6, F);
      s.fix(after && i % 2 === 0 ? 'vw_scroll_heap' : 'vw_bookshelf', cx + Math.cos(a) * w * 0.4, cy + Math.sin(a) * h * 0.39, a + Math.PI);
    }
    s.rect(cx - 3, cy, cx + 3, h - 3, F, { cut: 1 });
    s.ring(cx, cy, 6.6, 5.4, 1.2, ALT, { over: [F] });
    s.ring(cx, cy, 3.2, 2.6, 1.2, ALT, { over: [F] });
    if (after) {
      s.quicksand(cx - w * 0.24, cy + h * 0.16, 2.2);
      s.disc(cx + w * 0.27, cy - h * 0.18, 4.4, 3.2, WALL, { rough: 1.2, over: [F] });
    }
    scene(s, cx, cy, 7);
    s.spot('boss', cx, cy - 4);
    s.spot('npc', cx + 2.4, cy + 2.4);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.62;
      s.fix(after ? 'vw_scroll_heap' : 'vw_brazier', cx + Math.cos(a) * 6.6, cy + Math.sin(a) * 5.4);
    }
    s.fix('vw_hourglass_large', cx - 9, cy + 1.4, 0, after ? 0.9 : 1.3);
    s.fix('vw_statue_scribe', cx + 9, cy + 1.4, Math.PI);
    s.fix('vw_gold_tablet', cx, cy - 2.6, FRONT, 1.6);
    c.spawn = { x: cx, y: h - 4.5 };
    s.exitsAt({ one: 0.5, two: [0.34, 0.66], three: [0.26, 0.5, 0.74] }, (x) => s.northRow(x));
  };
}

/** blank_grave: one stone in a field of nameless ones, a lamp still burns at it. */
export function grabfeld(s: Board): void {
  const { w, h, rng, c, n } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = h * 0.42;
  s.disc(cx, h * 0.52, w * 0.43, h * 0.4, F, { rough: 3 });
  s.barchan(w * 0.2, h * 0.34, 3.4, n.wind);
  s.barchan(w * 0.8, h * 0.68, 3.4, n.wind, 0);
  scene(s, cx, cy);
  s.disc(cx, cy, 3.4, 2.8, ALT);
  s.fix('vw_obelisk_blank', cx, cy - 2.6, FRONT, 0.9);
  s.fix('vw_brazier', cx + 2.2, cy - 1.6);
  for (let r = 0; r < 2; r++) {
    const k = 9 + r * 5;
    for (let i = 0; i < k; i++) {
      const a = Math.PI * 0.62 + (i / (k - 1)) * Math.PI * 1.76;
      if (rng.chance(0.82)) s.fix('vw_blank_gravestone', cx + Math.cos(a) * (5.4 + r * 2.8), cy + Math.sin(a) * (4.4 + r * 2.4), a + Math.PI, rng.range(0.85, 1.15));
    }
  }
  s.fix('vw_rib_arch', w * 0.76, h * 0.3, 0.5);
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt(EXITS, (x) => s.northRow(x));
}

/** hourglass: a drained cistern under a giant hourglass; its sand still runs, along the floor. */
export function stundenglas(s: Board): void {
  const { w, h, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.42) + 0.5;
  s.rect(cx - w * 0.36, cy - h * 0.3, cx + w * 0.36, cy + h * 0.32, F, { cut: 6 });
  s.rect(cx - 4, h * 0.6, cx + 4, h - 3, F, { cut: 1 });
  for (const k of [-1, 1]) {
    s.rect(cx + k * w * 0.36, cy - 2, cx + k * (w * 0.36 + 3), cy + 2, F, { cut: 1 });
    s.fix('vw_gear_pile', cx + k * (w * 0.36 + 1), cy);
    s.fix('vw_clockwork_servant', cx + k * 5.4, cy + 3.4, k > 0 ? Math.PI : 0);
    s.quicksand(cx + k * w * 0.23, cy + h * 0.18, 2.2);
    s.fix('vw_sandstone_pillar', cx + k * 6.4, cy - 4.6, 0);
  }
  s.disc(cx, cy, 5.4, 4.4, ALT);
  scene(s, cx, cy + 1, 4.6);
  s.fix('vw_hourglass_large', cx, cy - 2.4, 0, 1.7);
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.32, two: [0.28, 0.72], three: [0.24, 0.5, 0.76] }, (x) => s.northRow(x));
}

/** mirage: an oasis that is none: the pond is a mirror of glass, the palms are ribs. */
export function fata(s: Board): void {
  const { w, h, c, n } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = h * 0.46;
  s.disc(cx, h * 0.52, w * 0.43, h * 0.4, F, { rough: 2.6 });
  s.disc(cx, cy, 7, 4.6, ALT, { rough: 1.2 });
  s.disc(cx, cy, 5.4, 3.2, ICE, { rough: 1 });
  s.barchan(w * 0.16, h * 0.62, 3.2, n.wind);
  s.barchan(w * 0.8, h * 0.28, 3, n.wind);
  scene(s, cx, cy + 5, 6);
  for (const [a, k] of [[0.5, 1], [2.5, 1.1], [3.6, 0.9], [5.6, 1.2], [4.6, 0.8]]) s.fix('vw_rib_arch', cx + Math.cos(a) * 9, cy + Math.sin(a) * 5.8, a, k);
  s.fix('vw_glass_spire', cx - 6.6, cy - 3.4, 0, 0.8);
  s.fix('vw_glass_spire', cx + 7, cy - 1.4, 1, 0.9);
  s.fix('vw_awning_tattered', cx + 5, cy + 5.6, FRONT);
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt(EXITS, (x) => s.northRow(x));
}

/** beetle_nest: scroll heaps gnawed into a ring of cells; the queen's chamber is in the middle. */
export function nest(s: Board): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = h * 0.44;
  s.disc(cx, cy, 8.4, 6.6, F, { rough: 1.6 });
  s.rect(cx - 2, cy, cx + 2, h - 3, F);
  s.disc(cx, h - 5.5, 5, 3, F, { rough: 1 });
  for (let i = 0; i < 6; i++) {
    const a = -0.2 + (i / 6) * Math.PI * 2;
    const x = cx + Math.cos(a) * w * 0.33;
    const y = cy + Math.sin(a) * h * 0.29;
    s.disc(x, y, 2.6, 2.3, F, { rough: 0.8 });
    s.stroke([{ x, y }, { x: cx + Math.cos(a) * 5, y: cy + Math.sin(a) * 4 }], 2.4, F, { over: [WALL] });
    c.scenes.push({ x, y, r: 1.4 });
  }
  for (let i = 0; i < 10; i++) {
    const a = 0.3 + (i / 10) * Math.PI * 2;
    if (Math.abs(a - FRONT) < 0.5) continue;
    s.fix(i % 3 === 2 ? 'vw_scroll_heap' : 'vw_urn_scroll', cx + Math.cos(a) * 5.2, cy + Math.sin(a) * 4.1, rng.range(0, 6));
  }
  s.disc(cx, cy, 3, 2.4, ALT);
  scene(s, cx, cy, 4);
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.36, 0.64], three: [0.24, 0.5, 0.76] }, (x) => s.northRow(x));
  for (const e of c.exits) s.stroke([{ x: e.x, y: e.y }, { x: cx + (e.x - cx) * 0.4, y: cy - 4 }], 3, F, { over: [WALL] });
}

/** lantern_dune (NG+): a spiral path up a dune; a single light at its end. */
export function laternenduene(s: Board): void {
  const { w, h, c, n } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.42) + 0.5;
  s.disc(cx, h * 0.5, w * 0.43, h * 0.42, F, { rough: 2 });
  s.ring(cx, cy, 8.4, 6.6, 1.8, WALL, { from: FRONT + 0.7, arc: Math.PI * 1.66, over: [F] });
  s.ring(cx, cy, 5.2, 4, 1.4, WALL, { from: -FRONT + 0.6, arc: Math.PI * 1.55, over: [F] });
  s.disc(cx, cy, 3, 2.4, ALT);
  s.barchan(w * 0.16, h * 0.7, 3, n.wind);
  scene(s, cx, cy, 2);
  s.spot('lore0', w * 0.14, h * 0.36);
  s.spot('lore1', w * 0.86, h * 0.4);
  s.fix('vw_rib_arch', w * 0.82, h * 0.72, 0.4);
  s.fix('vw_blank_gravestone', w * 0.76, h * 0.76, FRONT);
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt(EXITS, (x) => s.northRow(x));
}
