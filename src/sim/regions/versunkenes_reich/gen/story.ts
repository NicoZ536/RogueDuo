/**
 * Compositions of the story and event rooms (StoryBeatDef.staging / EventRoomDef.staging, E-F8). Every room sets the
 * station of its type ('story' or 'altar'), two places for tablets and the camera marks 'npc' and 'exit'.
 */
import { Tile } from '../../../api';
import type { Site } from './site';

const F = Tile.Floor;
const LOW = Tile.FloorAlt;
const SEA = Tile.Water;
const DEEP = Tile.Pit;
const WALL = Tile.Wall;
const PLANK = Tile.Bridge;
const HALF = Math.PI / 2;

const THREE = { one: 0.5, two: [0.3, 0.7], three: [0.2, 0.5, 0.8] } as const;

/** A square with belfries at its corners and alleys leading off; the herald's podium in front of the north door. */
export function platz(s: Site): void {
  const { w, h, rng, c } = s;
  const event = s.l.roomType === 'event';
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.5) + 0.5;
  s.rect(6, 5, w - 7, h - 5, F, { cut: 5 });
  s.rect(2, cy - 1, 7, cy + 2, SEA);
  s.rect(w - 8, cy - 3, w - 3, cy, SEA);
  s.rect(cx - 3, h - 6, cx + 3, h - 3, F);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const x = cx + sx * (w * 0.31);
    const y = cy + sy * (h * 0.27);
    s.rect(x - 1.5, y - 1, x + 1.5, y + 1, WALL);
    c.fixtures.push({ def: 'vr_bell', x: x - sx * 3, y: y + 0.6, scale: 0.95 });
  }
  // sunken middle, ankle-deep in the story version
  s.disc(cx, cy + 1, w * 0.24, h * 0.2, LOW, { over: [F] });
  if (!event) s.ring(cx, cy + 1, w * 0.2, h * 0.17, 2.6, SEA, { from: rng.range(0, 6), arc: 3.6, over: [LOW, F] });
  s.disc(cx, 8.5, 4, 2.6, F);
  s.spot(event ? 'altar' : 'story', cx, 9);
  s.spot('lore0', cx - 7, 9.5);
  s.spot('lore1', cx + 7, 9.5);
  s.spot('npc', cx + 3, cy + 1);
  const rows = event ? 3 : 2;
  for (let r = 0; r < rows; r++) for (const k of [-1, 1]) c.fixtures.push({ def: 'vr_bench_court', x: cx + k * 3.4, y: cy + 0.6 + r * 2.5, rot: HALF });
  c.fixtures.push({ def: 'vr_banner_elar', x: cx - 3.4, y: 6.6, rot: HALF }, { def: 'vr_banner_elar', x: cx + 3.4, y: 6.6, rot: HALF });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt(THREE, (x) => s.northRow(x));
}

/** The nursery: a room that has kept its north wall; the east half is gone and lies in the lake. */
export function kinderzimmer(s: Site): void {
  const { w, h, c } = s;
  const event = s.l.roomType === 'event';
  s.rect(3, 4, w - 6, h - 5, F, { cut: 1 });
  s.rect(6, h - 6, 14, h - 3, F);
  // anteroom, broken floor, the lake behind it
  s.disc(w - 3, h * 0.55, w * 0.32, h * 0.4, SEA, { over: [F], rough: 1.6 });
  s.disc(w - 1.5, h * 0.6, w * 0.21, h * 0.3, DEEP, { over: [F, SEA, WALL], rough: 1.4 });
  s.rect(3, h * 0.45, 5, h * 0.45 + 2, WALL);
  s.rect(w * 0.42, h - 7, w * 0.42, h - 5, WALL);
  const px = Math.floor(w * 0.42) + 0.5;
  s.spot(event ? 'altar' : 'story', px, 7.5);
  s.spot('lore0', 6.5, 6.5);
  s.spot('lore1', Math.min(w - 8, px + 6), 6.5);
  s.spot('npc', px + 3, 9.5);
  c.fixtures.push({ def: 'vr_bench_court', x: 6, y: h - 8, rot: 0, scale: 0.7 }, { def: 'vr_treasure_coffer', x: 5, y: 9.4, scale: 0.7 }, { def: 'vr_chandelier_fallen', x: px + 4.5, y: h * 0.62, scale: 0.75 }, { def: 'vr_sunglass_lamp', x: px - 3.4, y: 5.6 }, { def: 'vr_amphora', x: 7.4, y: h - 9.4, scale: 0.7 });
  c.spawn = { x: 10.5, y: h - 4.5 };
  s.exitsAt({ one: 0.62, two: [0.24, 0.68], three: [0.2, 0.44, 0.7] }, () => 4);
}

/** Hall of columns where the court waits in rows. */
export function vorzimmer(s: Site): void {
  const { w, h, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  s.rect(4, 5, w - 5, h - 5, F, { cut: 3 });
  s.disc(cx, 6, 6, 3.4, F);
  s.rect(cx - 4, h - 6, cx + 4, h - 3, F);
  s.rect(2, h * 0.45, 5, h * 0.45 + 3, F);
  s.rect(w - 6, h * 0.45, w - 3, h * 0.45 + 3, F);
  s.rect(6, 9, cx - 6, h - 8, SEA, { cut: 2 });
  s.rect(cx + 6, 9, w - 7, h - 8, SEA, { cut: 2 });
  s.rect(cx - 1.5, 6, cx + 1.5, h - 4, LOW, { over: [F] });
  for (let i = 0; i < 4; i++) for (const k of [-1, 1]) c.columns.push({ x: cx + k * 5, y: 8 + (i * (h - 16)) / 3 });
  for (let i = 0; i < 6; i++) for (const k of [-1, 1]) c.fixtures.push({ def: 'vr_hollow_courtier', x: cx + k * (3.1 + (i % 2) * 0.5), y: 9 + (i * (h - 17)) / 5, rot: k > 0 ? Math.PI : 0 });
  for (let i = 0; i < 4; i++) for (const k of [-1, 1]) c.fixtures.push({ def: 'vr_hollow_courtier', x: cx + k * 7.4, y: 9.6 + (i * (h - 17)) / 3.6, rot: k > 0 ? Math.PI : 0 });
  s.spot('story', cx, 7.5);
  s.spot('altar', cx, 7.5);
  s.spot('lore0', 4.5, h * 0.45 + 2);
  s.spot('lore1', w - 4.5, h * 0.45 + 2);
  s.spot('npc', cx + 1.4, 10.5);
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.34, 0.66], three: [0.18, 0.5, 0.82] }, (x) => s.northRow(x));
}

/** The archive: rows of shelves half under water, the reading desk stands dry on a gallery. */
export function archiv(s: Site): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  s.rect(3, 4, w - 4, h - 4, F, { cut: 2 });
  s.rect(3, h * 0.42, w - 4, h - 6, SEA, { over: [F] });
  s.rect(cx - 1, 8, cx + 1, h - 3, F);
  const rows = 3;
  for (let r = 0; r < rows; r++) {
    const y = Math.round(h * 0.44 + r * 3.4);
    if (y > h - 7) break;
    for (const k of [-1, 1]) {
      const a = cx + k * 4;
      const b = cx + k * (w / 2 - 6 - rng.int(0, 2));
      s.rect(a, y, b, y, WALL);
      // a shelf that has fallen over leaves a gap
      const g = a + (b - a) * rng.range(0.35, 0.65);
      if (r % 2 === (k > 0 ? 0 : 1)) s.rect(g - 1, y, g + 1, y, SEA);
    }
  }
  s.rect(4, 8, 6, 9, WALL);
  s.rect(w - 7, 8, w - 5, 9, WALL);
  s.disc(cx, 8, 5, 3, LOW, { over: [F] });
  s.spot('story', cx, 7.5);
  s.spot('altar', cx, 7.5);
  s.spot('lore0', cx - 7, 6.5);
  s.spot('lore1', cx + 7, 6.5);
  s.spot('npc', cx + 2.6, 9.5);
  c.fixtures.push({ def: 'vr_bench_court', x: cx - 3, y: 9.6, rot: 0 }, { def: 'vr_sunglass_lamp', x: cx - 3.6, y: 6 }, { def: 'vr_sunglass_lamp', x: cx + 3.6, y: 6 });
  c.scenes.push({ x: 5.6, y: h - 7, r: 1.8 }, { x: w - 5.6, y: h - 7, r: 1.8 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.28, 0.72], three: [0.2, 0.5, 0.8] }, () => 4);
}

/** A drained pond with the old well in it. */
export function brunnen(s: Site): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.45) + 0.5;
  s.disc(cx, h * 0.5, w * 0.44, h * 0.43, F, { rough: 1.8 });
  s.disc(cx, cy, w * 0.27, h * 0.27, LOW, { rough: 1 });
  s.ring(cx, cy, w * 0.21, h * 0.2, 2, SEA, { from: rng.range(0, 6), arc: 2.6, over: [LOW] });
  s.disc(cx, cy, 4, 3.4, F);
  s.disc(4.5, h * 0.42, 2.8, 2.6, F);
  s.disc(w - 4.5, h * 0.6, 2.8, 2.6, F);
  s.spot('altar', cx, cy + 0.5);
  s.spot('story', cx, cy + 0.5);
  s.spot('lore0', 5.5, h * 0.42);
  s.spot('lore1', w - 5.5, h * 0.6);
  s.spot('npc', cx + 3, cy + 1.5);
  c.fixtures.push({ def: 'vr_fountain_dry', x: cx, y: cy - 3.6 }, { def: 'vr_statue_coral', x: cx - 6.5, y: cy - 3 }, { def: 'vr_statue_coral', x: cx + 6.5, y: cy - 3 });
  c.scenes.push({ x: 4.6, y: h * 0.42, r: 1.8 }, { x: w - 4.6, y: h * 0.6, r: 1.8 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt(THREE, () => 3);
}

/** A quay with a single sluice wheel; the canal beside it runs. */
export function schleusenrad(s: Site): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  s.rect(3, 4, w - 4, h - 3, F, { cut: 3 });
  const y0 = Math.round(h * 0.5);
  s.rect(2, y0, w - 3, y0 + 3, SEA);
  s.rect(cx + 5, y0, cx + 7, y0 + 3, PLANK, { over: [SEA] });
  s.rect(3, h - 7, 6, h - 3, WALL);
  s.rect(w - 9, h - 5, w - 4, h - 3, WALL);
  s.rect(w * 0.3, 4, w * 0.3 + 3, 5, WALL);
  s.disc(cx - 1, y0 - 2.5, 6, 3.4, F);
  s.spot('altar', cx - 1, y0 - 3);
  s.spot('story', cx - 1, y0 - 3);
  s.spot('lore0', 6.5, y0 - 4);
  s.spot('lore1', w - 6.5, y0 - 4);
  s.spot('npc', cx + 2, y0 - 2);
  c.lanes.push({ x0: Math.round(cx - 11), y0, x1: Math.round(cx - 2), y1: y0 + 3, dir: rng.chance(0.5) ? 0 : Math.PI });
  c.fixtures.push({ def: 'vr_sluice_wheel', x: cx - 1, y: y0 - 5.6 }, { def: 'vr_pipe_conduit', x: cx - 4, y: y0 - 5 }, { def: 'vr_pipe_conduit', x: cx + 2, y: y0 - 5 }, { def: 'vr_bell', x: w - 7, y: 7 });
  c.scenes.push({ x: 6, y: 7, r: 1.8 });
  c.spawn = { x: cx + 3, y: h - 4.5 };
  s.exitsAt(THREE, () => 4);
}

/** The banquet: a long table on which the water has laid itself; the guests have stayed. */
export function bankett(s: Site): void {
  const { w, h, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  s.rect(4, 5, w - 5, h - 5, F, { cut: 4 });
  s.disc(cx, h * 0.5, w * 0.4, h * 0.34, SEA, { over: [F] });
  s.rect(cx - 3, h - 6, cx + 3, h - 3, F);
  s.rect(2, h * 0.36, 5, h * 0.36 + 3, F);
  s.rect(w - 6, h * 0.56, w - 3, h * 0.56 + 3, F);
  // the table runs west–east through the middle of the hall, open at both ends
  const ty = Math.floor(h * 0.54) + 0.5;
  const n = 5;
  for (let i = 0; i < n; i++) {
    const x = cx + (i - (n - 1) / 2) * 2.1;
    c.fixtures.push({ def: 'vr_bench_court', x, y: ty, rot: HALF, scale: 1.1 });
    if (i !== 2) c.fixtures.push({ def: 'vr_hollow_courtier', x: x + 0.4, y: ty - 1.7, rot: HALF }, { def: 'vr_hollow_courtier', x: x - 0.4, y: ty + 1.8, rot: -HALF });
  }
  c.fixtures.push({ def: 'vr_chandelier_fallen', x: cx + 7.6, y: ty + 1.4 }, { def: 'vr_sunglass_lamp', x: cx - 5, y: 7 }, { def: 'vr_sunglass_lamp', x: cx + 5, y: 7 });
  s.disc(cx, 8.5, 4, 2.4, F);
  s.spot('altar', cx, 8.5);
  s.spot('story', cx, 8.5);
  s.spot('lore0', 4.5, h * 0.36 + 2);
  s.spot('lore1', w - 4.5, h * 0.56 + 2);
  s.spot('npc', cx + 3, 9.5);
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt(THREE, () => 5);
}

/** One lamp on a quay; everything else is dark water. */
export function laternenkai(s: Site): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w * 0.5) + 0.5;
  s.disc(w / 2, h * 0.52, w * 0.46, h * 0.46, DEEP, { rough: 1.5 });
  const pts = [{ x: cx, y: h - 4 }, { x: cx - 2, y: h * 0.7 }, { x: cx, y: h * 0.5 }, { x: cx + 1, y: h * 0.32 }, { x: cx, y: 5 }];
  s.stroke(s.curve(pts, 6), 4.6, F, { over: [DEEP, WALL] });
  s.disc(cx, h * 0.46, 5.4, 4.2, F);
  s.rect(4, 4, w - 5, 6, F, { cut: 1 });
  s.rect(cx - 13, h * 0.48, cx - 4, h * 0.48 + 1, PLANK, { over: [DEEP] });
  s.disc(cx - 11, h * 0.5, 2.6, 2.4, LOW);
  s.disc(cx + 9, h * 0.66, 2.8, 2.2, LOW);
  s.stroke([{ x: cx + 9, y: h * 0.66 }, { x: cx + 2, y: h * 0.72 }], 2.4, PLANK, { over: [DEEP] });
  s.spot('altar', cx, Math.floor(h * 0.46) + 0.5);
  s.spot('story', cx, Math.floor(h * 0.46) + 0.5);
  s.spot('lore0', cx - 11, h * 0.5);
  s.spot('lore1', cx + 9, h * 0.66);
  s.spot('npc', cx + 3, h * 0.46 + 1);
  c.fixtures.push({ def: 'vr_sunglass_lamp', x: cx - 2.6, y: h * 0.46 - 2.4, scale: 1.3 }, { def: 'vr_boat_wreck', x: cx - 6 + rng.range(-1, 1), y: h * 0.76, rot: 0.8 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt(THREE, () => 4);
}

/** The throne hall on its short axis: the throne stands in the east, the small chair beside it. `dry` = vision. */
export function thronsaal(dry: boolean): (s: Site) => void {
  return (s) => {
    const { w, h, c } = s;
    const cy = Math.floor(h * 0.5) + 0.5;
    const floor = dry ? F : SEA;
    s.rect(3, 6, w - 4, h - 4, floor, { cut: 2 });
    s.rect(8, 4, 13, 7, F);
    s.rect(w - 14, 4, w - 9, 7, F);
    s.rect(w / 2 - 3, 4, w / 2 + 3, 7, F);
    s.rect(6, h - 6, 14, h - 3, F);
    s.rect(3, 6, w - 4, 7, F);
    // dais and the bubble around the small chair
    s.rect(w - 10, cy - 4, w - 3, cy + 4, F, { cut: 1 });
    s.rect(5, cy - 1, w - 10, cy + 1, LOW);
    s.disc(w - 7, cy + 6.5, 2.4, 2.2, F);
    const seat = { x: w - 6.5, y: cy };
    s.spot('boss', seat.x, seat.y);
    s.spot('chair', w - 6.5, cy + 6.5);
    s.spot('seal', w - 11.5, cy);
    s.spot('npc', w - 9, cy + 6);
    s.spot('story', w - 13.5, cy);
    s.spot('altar', w - 13.5, cy);
    s.spot('lore0', 7.5, 9.5);
    s.spot('lore1', w / 2, h - 7);
    for (const x of [6, 12, 18, w - 14]) for (const y of [9.2, h - 6.4]) if (!(y > h - 8 && x < 16)) c.columns.push({ x, y });
    if (!dry) for (let i = 0; i < 6; i++) for (const k of [-1, 1]) c.fixtures.push({ def: 'vr_hollow_courtier', x: 9 + i * 2.1, y: cy + k * 3.4, rot: -k * HALF });
    c.fixtures.push({ def: 'vr_banner_elar', x: w - 4.4, y: cy - 3, rot: Math.PI }, { def: 'vr_banner_elar', x: w - 4.4, y: cy + 3, rot: Math.PI }, { def: 'vr_sunglass_lamp', x: w - 9.4, y: cy - 3.4 }, { def: 'vr_sunglass_lamp', x: w - 9.4, y: cy + 3.4 });
    c.spawn = { x: 10.5, y: h - 4.5 };
    s.exitsAt({ one: 0.5, two: [0.28, 0.72], three: [0.28, 0.5, 0.72] }, () => 4);
  };
}
