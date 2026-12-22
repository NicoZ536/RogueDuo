/**
 * Compositions of the calm rooms (E-F8): every room type is a place of its own.
 *   steg        landing stage in the shallows (start)          kai          the merchant's barge at a quay
 *   truhe       drained cistern, chest behind a moat (treasure) kapelle      round chapel in a pond (shrine)
 *   gewoelbe    flooded vault (secret)                         wachstube    dry guard room with a lake window (rest)
 *   takt        four basins in turn (challenge)                doppelschleuse two quays, two currents (puzzle)
 */
import { Tile } from '../../../api';
import type { Site } from './site';

const F = Tile.Floor;
const LOW = Tile.FloorAlt;
const SEA = Tile.Water;
const DEEP = Tile.Pit;
const WALL = Tile.Wall;
const PLANK = Tile.Bridge;

const EXITS = { one: 0.5, two: [0.28, 0.72], three: [0.2, 0.5, 0.8] } as const;

export function steg(s: Site): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  // the lake in front of the city wall: shallows with two deep troughs beside the jetty
  s.disc(w / 2, h * 0.56, w * 0.47, h * 0.5, SEA, { rough: 1.6 });
  s.disc(w * 0.2, h * 0.68, w * 0.12, h * 0.2, DEEP, { over: [SEA], rough: 1 });
  s.disc(w * 0.82, h * 0.6, w * 0.11, h * 0.22, DEEP, { over: [SEA], rough: 1 });
  // quay with two bastions
  s.rect(4, 4, w - 5, 6, F, { cut: 1 });
  s.disc(6, 7, 3.2, 3, F);
  s.disc(w - 6, 7, 3.2, 3, F);
  s.rect(cx - 5, 6, cx + 5, 7, LOW);
  // jetty: a landing platform, the walk, a cross arm for the wreck
  s.rect(cx - 4, h - 6, cx + 4, h - 3, F, { cut: 1 });
  s.rect(cx - 1.5, 7, cx + 1.5, h - 5, F);
  const side = rng.chance(0.5) ? 1 : -1;
  s.rect(cx, h * 0.54, cx + side * 7, h * 0.54 + 1, PLANK);
  c.fixtures.push({ def: 'vr_boat_wreck', x: cx + side * 8.8, y: h * 0.54 + 2.6, rot: 0.5, scale: 1.1 }, { def: 'vr_sunglass_lamp', x: cx - 3.4, y: h - 6.2 }, { def: 'vr_sunglass_lamp', x: cx + 3.4, y: h - 6.2 }, { def: 'vr_bronze_statue', x: 5.4, y: 6.4, rot: Math.PI / 2 }, { def: 'vr_bronze_statue', x: w - 5.4, y: 6.4, rot: Math.PI / 2 });
  c.scenes.push({ x: 6, y: 8, r: 2.2 }, { x: w - 6, y: 8, r: 2.2 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt(EXITS, () => 3);
}

export function kai(s: Site): void {
  const { w, h, rng, c } = s;
  // an L-shaped quay around a berth; the barge fills the berth
  s.rect(3, 4, w - 4, h - 3, F, { cut: 3 });
  s.rect(w * 0.34, 8, w - 3, h - 8, DEEP);
  s.rect(3, h * 0.42, 6, h * 0.42 + 3, WALL);
  s.rect(w * 0.2, h - 5, w * 0.34, h - 3, WALL);
  const bx = Math.round(w * 0.6);
  const by = Math.round(h * 0.47);
  s.rect(bx - 7, by - 2, bx + 6, by + 3, F, { cut: 2 });
  s.rect(bx - 8, by, bx - 7, by + 1, F);
  s.rect(w * 0.3, by, bx - 8, by + 1, PLANK, { over: [DEEP] });
  s.rect(bx + 2, by + 3, bx + 3, h - 7, PLANK, { over: [DEEP] });
  s.spot('merchant', bx, by);
  c.fixtures.push({ def: 'vr_boat_wreck', x: bx + 5.6, y: by + 1, rot: 0, scale: 0.8 }, { def: 'vr_sunglass_lamp', x: bx - 5.6, y: by - 1.6 }, { def: 'vr_sunglass_lamp', x: bx + 3.4, y: by - 1.9 }, { def: 'vr_amphora', x: bx + 2.4, y: by - 1.7 }, { def: 'vr_amphora', x: bx + 3.1, y: by + 2.6 }, { def: 'vr_amphora', x: bx - 4.2, y: by + 2.4 }, { def: 'vr_treasure_coffer', x: bx - 3.2, y: by - 2.1, scale: 0.8 }, { def: 'vr_bench_court', x: w * 0.2, y: 7, rot: Math.PI / 2 });
  c.scenes.push({ x: 5.5, y: h - 6.5, r: 2 });
  c.spawn = { x: Math.round(w * rng.range(0.5, 0.6)) + 0.5, y: h - 4.5 };
  s.exitsAt({ one: 0.42, two: [0.24, 0.72], three: [0.2, 0.5, 0.8] }, () => 4);
}

export function truhe(s: Site): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.44) + 0.5;
  // drained cistern: an oval floor below, a walkway along the wall, the island behind its moat
  s.disc(w / 2, h / 2, w * 0.45, h * 0.44, F);
  s.disc(w / 2, h * 0.48, w * 0.37, h * 0.34, LOW);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    s.disc(w / 2 + Math.cos(a) * w * 0.44, h / 2 + Math.sin(a) * h * 0.42, 2.4, 2.2, F);
  }
  s.disc(cx, cy, 6.6, 5.4, DEEP);
  s.disc(cx, cy, 3.4, 3, F);
  // the causeway lies under water at high tide
  s.rect(cx - 1.2, cy + 2, cx + 1.2, cy + 6, PLANK, { over: [DEEP] });
  s.spot('chest', cx, cy - 0.5);
  s.spot('ford0', cx, cy + 4);
  const side = rng.chance(0.5) ? 1 : -1;
  c.fixtures.push({ def: 'vr_treasure_coffer', x: cx - 2.2, y: cy + 0.8 }, { def: 'vr_treasure_coffer', x: cx + 2.2, y: cy + 0.8 }, { def: 'vr_sluice_wheel', x: cx + side * w * 0.38, y: h * 0.32, scale: 0.8 }, { def: 'vr_pipe_conduit', x: cx - side * w * 0.36, y: h * 0.34 });
  for (let i = 0; i < 4; i++) c.fixtures.push({ def: 'vr_amphora', x: cx + side * (w * 0.3 + (i % 2)), y: h * 0.62 + i * 0.9 });
  for (const k of [-1, 1]) c.columns.push({ x: cx + k * 8.6, y: cy - 1.5 }, { x: cx + k * 8.6, y: cy + 4 });
  c.scenes.push({ x: w * 0.12, y: h * 0.55, r: 2 }, { x: w * 0.88, y: h * 0.55, r: 2 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.32, 0.68], three: [0.26, 0.5, 0.74] }, () => 3);
}

export function kapelle(s: Site): void {
  const { w, h, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.46) + 0.5;
  const r = Math.min(w, h) * 0.37;
  s.disc(cx, cy, r + 0.4, r, F);
  // apses, sacristy, porch
  for (const a of [Math.PI, 0, -Math.PI * 0.75, -Math.PI * 0.25]) s.disc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.96, 3, 2.7, F);
  s.disc(cx, cy, r * 0.66, r * 0.62, SEA, { over: [F] });
  s.disc(cx, cy, 3.2, 2.9, F);
  s.rect(cx - 1, cy + 2, cx + 1, cy + r * 0.8, F);
  s.rect(cx - 3, h - 7, cx + 3, h - 3, F, { cut: 1 });
  s.spot('shrine', cx, cy);
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) c.fixtures.push({ def: 'vr_bell', x: cx + sx * r * 0.62, y: cy + sy * r * 0.58, scale: 0.9 });
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    if (Math.abs(Math.sin(a)) > 0.9) continue;
    c.columns.push({ x: cx + Math.cos(a) * r * 0.9, y: cy + Math.sin(a) * r * 0.86 });
  }
  c.scenes.push({ x: cx - r - 0.6, y: cy, r: 1.8 }, { x: cx + r + 0.6, y: cy, r: 1.8 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.3, 0.7], three: [0.22, 0.5, 0.78] }, () => 3);
  for (const e of c.exits) s.stroke([{ x: e.x, y: e.y + 1 }, { x: cx + (e.x - cx) * 0.6, y: cy - r * 0.8 }], 3.4, F);
}

export function gewoelbe(s: Site): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const side = rng.chance(0.5) ? 1 : -1;
  // three vaulted bays, the middle one flooded
  s.rect(4, 5, w - 5, h - 4, F, { cut: 2 });
  s.rect(cx - 5, 4, cx + 5, h - 8, SEA, { cut: 2 });
  s.rect(cx - 2, 5, cx + 2, 9, F, { cut: 1 });
  s.rect(2, h * 0.4, 5, h * 0.4 + 3, F);
  s.rect(w - 6, h * 0.55, w - 3, h * 0.55 + 3, F);
  for (const k of [-1, 1]) {
    s.rect(cx + k * 7, 5, cx + k * 7, 7, WALL);
    s.rect(cx + k * 7, h - 8, cx + k * 7, h - 6, WALL);
  }
  s.spot('chest', cx, 7);
  s.spot('lore0', cx - side * 8.6, h * 0.5);
  c.fixtures.push({ def: 'vr_treasure_coffer', x: cx + side * 9, y: 7.4 }, { def: 'vr_treasure_coffer', x: cx - side * 9, y: h - 7.4 }, { def: 'vr_sunglass_capacitor', x: cx + side * 3.4, y: 10.4 }, { def: 'vr_chandelier_fallen', x: cx + side * 5.6, y: h - 5.6, scale: 0.8 });
  for (let i = 0; i < 5; i++) c.fixtures.push({ def: 'vr_amphora', x: cx + side * (6.4 + (i % 3) * 0.9), y: h * 0.55 + Math.floor(i / 3) * 0.9 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.3, 0.7], three: [0.22, 0.5, 0.78] }, () => 4);
}

export function wachstube(s: Site): void {
  const { w, h, rng, c } = s;
  const side = rng.chance(0.5) ? 1 : -1;
  const m = w / 2;
  const X = (k: number): number => m + side * k;
  // guard room with an entrance hall, a bunk room and an armoury; one wall is a window onto the lake
  s.rect(X(-8), 5, X(7), h - 7, F, { cut: 1 });
  s.rect(X(-4), h - 8, X(4), h - 3, F);
  s.rect(X(8), 7, X(8), 9, F);
  s.rect(X(9), 5, X(12.5), 11, F);
  s.rect(X(-12.5), h - 11, X(-9), h - 5, F);
  s.rect(X(-9), h - 9, X(-8), h - 8, F);
  s.rect(X(-10.5), 4, X(-8.4), h - 14, DEEP);
  for (let y = 6; y < h - 13; y += 3) s.rect(X(-8.4), y, X(-8.4), y, WALL);
  s.spot('rest', Math.floor(m) + 0.5, Math.floor(h * 0.46) + 0.5);
  c.fixtures.push(
    { def: 'vr_bench_court', x: X(-4), y: h * 0.46, rot: side > 0 ? 0 : Math.PI },
    { def: 'vr_bench_court', x: X(4), y: h * 0.46, rot: side > 0 ? Math.PI : 0 },
    { def: 'vr_sunglass_lamp', x: X(-5.8), y: 6.4 },
    { def: 'vr_sunglass_lamp', x: X(5.8), y: h - 9 },
    { def: 'vr_banner_elar', x: X(-3), y: 5.2, rot: Math.PI / 2 },
    { def: 'vr_banner_elar', x: X(3), y: 5.2, rot: Math.PI / 2 },
    { def: 'vr_treasure_coffer', x: X(11.6), y: 6.2, scale: 0.8 },
    { def: 'vr_amphora', x: X(11.8), y: 8.6 },
    { def: 'vr_amphora', x: X(11.2), y: 9.7 },
    { def: 'vr_bench_court', x: X(-11.4), y: h - 6.6, rot: Math.PI / 2 },
  );
  c.scenes.push({ x: X(-11), y: h - 9, r: 1.6 });
  c.spawn = { x: Math.floor(m) + 0.5, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.36, 0.66], three: [0.32, 0.5, 0.68] }, () => 5);
}

export function takt(s: Site): void {
  const { w, h, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.52) + 0.5;
  s.rect(3, 4, w - 4, h - 3, F, { cut: 5 });
  // the ring walk is notched by pump houses, the altar platform stands between four basins
  s.rect(2, cy - 2, 5, cy + 2, WALL);
  s.rect(w - 6, cy - 2, w - 3, cy + 2, WALL);
  s.rect(cx - 9, h - 4, cx - 6, h - 3, WALL);
  s.rect(cx + 6, h - 4, cx + 9, h - 3, WALL);
  const bw = Math.min(8, Math.floor((w - 18) / 2.4));
  const bh = Math.min(6, Math.floor((h - 14) / 2.4));
  const dx = Math.round(w / 4 + 1);
  const dy = Math.round(h / 4 - 0.5);
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const bx = cx + sx * dx;
    const by = cy + sy * dy;
    c.basins.push(s.rect(bx - bw / 2, by - bh / 2, bx + bw / 2 - 1, by + bh / 2 - 1, SEA));
    for (const [ox, oy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) c.fixtures.push({ def: 'vr_pipe_conduit', x: bx + ox * (bw / 2 + 0.9), y: by + oy * (bh / 2 + 0.9), scale: 0.8 });
  }
  s.disc(cx, cy, 5, 4.4, LOW, { over: [F] });
  s.spot('altar', cx, cy);
  s.spot('chest', cx, 8);
  c.landmark = null;
  s.area('heart', cx, cy, 8, 6);
  c.scenes.push({ x: 5, y: h - 8, r: 1.6 }, { x: w - 5, y: 9, r: 1.6 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.28, 0.72], three: [0.24, 0.5, 0.76] }, () => 4);
}

export function doppelschleuse(s: Site): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  // two quays face each other over the lock; the gate wall is built into rows 1–6 later on
  s.rect(3, 7, w - 4, h - 3, F, { cut: 2 });
  s.rect(3, 13, 5, 15, WALL);
  s.rect(w - 6, h - 11, w - 4, h - 9, WALL);
  const x0 = Math.round(w * 0.3);
  const x1 = Math.round(w * 0.7) - 1;
  s.rect(x0, 12, x1, h - 8, DEEP);
  // two shallow races left and right of the deep lock
  s.rect(x0 - 4, 12, x0 - 1, h - 8, SEA);
  s.rect(x1 + 1, 12, x1 + 4, h - 8, SEA);
  c.lanes.push({ x0: x0 - 4, y0: 12, x1: x0 - 1, y1: h - 8, dir: Math.PI / 2 }, { x0: x1 + 1, y0: 12, x1: x1 + 4, y1: h - 8, dir: -Math.PI / 2 });
  // plank ways over the lock, not opposite each other
  const my = Math.round((h + 4) / 2);
  s.rect(x0, h - 10, x1, h - 9, PLANK, { over: [DEEP] });
  // the island with the coffers; the raft runs to it once the wheels have been turned
  const ix = cx;
  const iy = 14.5;
  s.rect(ix - 1.5, iy - 1, ix + 1.5, iy + 1, F);
  c.islands.push({ x: ix, y: iy, r: 2 });
  c.rafts.push({ x: x0 + 1.5, y: iy, dir: 0, len: Math.max(2, Math.floor(ix - 1.5 - 1.5 - (x0 + 1.5))), r: 1.5 });
  s.spot('sluiceL', 7.5, my);
  s.spot('sluiceR', w - 7.5, my - 3);
  c.fixtures.push({ def: 'vr_sluice_wheel', x: 4.9, y: my, scale: 0.9 }, { def: 'vr_sluice_wheel', x: w - 4.9, y: my - 3, scale: 0.9 }, { def: 'vr_bell', x: cx + rng.pick([-1, 1]) * 7, y: 9.4, scale: 0.9 });
  c.scenes.push({ x: 6, y: h - 6, r: 1.8 }, { x: w - 6, y: h - 6, r: 1.8 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.3, 0.7], three: [0.2, 0.5, 0.8] }, () => 2);
}
