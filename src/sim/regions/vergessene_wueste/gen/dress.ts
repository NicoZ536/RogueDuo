/** Placement passes of the desert: fixtures of the drawing, sand drifts, urn rows, wind shadow (docs (f)). */
import { DB } from '../../../../data/registry';
import { Tile } from '../../../api';
import { addProp } from '../../../world/grid';
import type { RoomBuilder } from '../../../world/roomgen';
import { hitsAny, isWalkable, type Circle } from '../../../world/toolkit';
import { cellOf, propRadius } from '../../../world/validate';
import type { Composition } from '../../versunkenes_reich/gen/site';

const HALF = Math.PI / 2;

/** Clear of everything people have to use: stations, doors, spawn points. */
export function nearUse(b: RoomBuilder, x: number, y: number, r: number): boolean {
  for (const it of b.meta.interactables) if (Math.hypot(it.x - x, it.y - y) < r + 1.1) return true;
  for (const e of b.meta.exits) if (Math.hypot(e.x - x, e.y - y) < r + 1.8) return true;
  for (const s of b.l.spawns) if (Math.hypot(s.x - x, s.y - y) < r + 1.2) return true;
  return false;
}

/** Props that belong to the drawing: placed where it says, left out if they would block something. */
export function placeFixtures(b: RoomBuilder, c: Composition): number {
  const { l, rng } = b;
  const own: Circle[] = [];
  let n = 0;
  const put = (def: string, x: number, y: number, rot: number, scale: number): void => {
    const r = propRadius(def) * scale;
    if (x < 1.5 || y < 1.5 || x > l.w - 1.5 || y > l.h - 1.5 || b.protect[cellOf(l, { x, y })]) return;
    const t = l.tiles[cellOf(l, { x, y })];
    if (t === Tile.Wall || t === Tile.Pit) return;
    if (r > 0 && (nearUse(b, x, y, r) || hitsAny(own, x, y, r + 0.05))) return;
    addProp(l, def, x, y, { rot, scale, variant: rng.int(0, 255) });
    if (r > 0) {
      own.push({ x, y, r });
      b.keepOut.push({ x, y, r: r + 0.9 });
    }
    n++;
  };
  for (const p of c.columns) put(rng.chance(0.25) ? 'vw_sandstone_pillar_broken' : 'vw_sandstone_pillar', p.x, p.y, rng.range(0, 6.28), 1);
  for (const f of c.fixtures) put(f.def, f.x, f.y, f.rot ?? rng.range(0, 6.28), f.scale ?? 1);
  return n;
}

/** Sand lies against every wall that breaks the wind: low ridges on the lee side, all turned the same way. */
export function drifts(b: RoomBuilder, wind: number, density: number, max: number): number {
  const { l, rng } = b;
  const dx = Math.round(Math.cos(wind));
  const dy = Math.round(Math.sin(wind));
  const own: Circle[] = [];
  const cells: number[] = [];
  for (let y = 2; y < l.h - 2; y++) {
    for (let x = 2; x < l.w - 2; x++) {
      const i = y * l.w + x;
      if (l.tiles[i] !== Tile.Floor || !b.mask[i]) continue;
      if (l.tiles[(y - dy) * l.w + x - dx] === Tile.Wall) cells.push(i);
    }
  }
  rng.shuffle(cells);
  let n = 0;
  for (const i of cells) {
    if (n >= max) break;
    if (!rng.chance(density)) continue;
    const x = (i % l.w) + 0.5 + rng.range(-0.2, 0.2);
    const y = Math.floor(i / l.w) + 0.5 + rng.range(-0.2, 0.2);
    if (hitsAny(own, x, y, 1.1) || nearUse(b, x, y, 0.4)) continue;
    addProp(l, 'vw_dune_ridge', x, y, { rot: wind + rng.range(-0.25, 0.25), scale: rng.range(0.8, 1.35), variant: rng.int(0, 255) });
    own.push({ x, y, r: 1.1 });
    n++;
  }
  return n;
}

/** Rows of urns against the north walls: the shelves of the dead. */
export function urnRows(b: RoomBuilder, count: number): number {
  const { l, rng } = b;
  let n = 0;
  for (let t = 0; t < count * 40 && n < count; t++) {
    const x = rng.int(3, l.w - 8);
    const y = rng.int(3, l.h - 5);
    const row = rng.int(3, 5);
    let ok = true;
    for (let k = 0; k < row && ok; k++) {
      const i = y * l.w + x + k;
      const px = x + k + 0.5;
      ok = l.tiles[i] !== Tile.Bridge && isWalkable(l, x + k, y) && isWalkable(l, x + k, y + 1) && isWalkable(l, x + k, y + 2) && l.tiles[i - l.w] === Tile.Wall && !nearUse(b, px, y + 0.4, 0.5) && !hitsAny(b.keepOut, px, y + 0.4, 0);
    }
    if (!ok) continue;
    for (let k = 0; k < row; k++) addProp(l, 'vw_urn_scroll', x + k + 0.5 + rng.range(-0.08, 0.08), y + 0.42, { rot: rng.range(0, 6.28), scale: rng.range(0.85, 1.1), variant: rng.int(0, 255) });
    b.keepOut.push({ x: x + row / 2, y: y + 0.5, r: row / 2 + 0.6 });
    n += row;
  }
  return n;
}

const isTall = (def: string): boolean => !!DB.props.find(def)?.tall;
/** Wind-shadow rule: in a room with a sand storm every 12 × 12 m of open ground hold something tall. */
export function windShelter(b: RoomBuilder, def: string): number {
  const { l, rng } = b;
  const nx = Math.max(1, Math.round(l.w / 12));
  const ny = Math.max(1, Math.round(l.h / 12));
  let added = 0;
  for (let gy = 0; gy < ny; gy++) {
    for (let gx = 0; gx < nx; gx++) {
      const x0 = (gx * l.w) / nx;
      const x1 = ((gx + 1) * l.w) / nx;
      const y0 = (gy * l.h) / ny;
      const y1 = ((gy + 1) * l.h) / ny;
      if (l.props.some((p) => p.x >= x0 && p.x < x1 && p.y >= y0 && p.y < y1 && isTall(p.def) && isWalkable(l, Math.floor(p.x), Math.floor(p.y)))) continue;
      let ground = 0;
      for (let y = Math.floor(y0); y < y1; y++) for (let x = Math.floor(x0); x < x1; x++) if (b.mask[y * l.w + x]) ground++;
      if (ground < 40) continue;
      for (let t = 0; t < 40; t++) {
        const x = rng.range(x0 + 1.5, x1 - 1.5);
        const y = rng.range(y0 + 1.5, y1 - 1.5);
        if (!b.mask[cellOf(l, { x, y })] || l.tiles[cellOf(l, { x, y })] === Tile.Sand || !b.prop(def, x, y)) continue;
        added++;
        break;
      }
    }
  }
  return added;
}

/** Destructible things in twos and threes along the edges. */
export function smashables(b: RoomBuilder, edge: Uint8Array, defs: readonly string[], groups: number): number {
  const { l, rng } = b;
  let n = 0;
  for (let t = 0; t < groups * 30 && n < groups; t++) {
    const x = rng.int(3, l.w - 4);
    const y = rng.int(3, l.h - 4);
    const e = edge[y * l.w + x];
    if (!b.mask[y * l.w + x] || e < 1 || e > 2 || l.tiles[y * l.w + x] === Tile.Bridge || l.tiles[y * l.w + x] === Tile.Sand) continue;
    if (nearUse(b, x + 0.5, y + 0.5, 1.4) || hitsAny(b.keepOut, x + 0.5, y + 0.5, 0.4)) continue;
    const def = rng.pick(defs);
    const k = rng.int(1, 3);
    const a0 = rng.range(0, 6.28);
    for (let i = 0; i < k; i++) {
      const px = x + 0.5 + Math.cos(a0 + i * 2.1) * (k > 1 ? 0.6 : 0);
      const py = y + 0.5 + Math.sin(a0 + i * 2.1) * (k > 1 ? 0.6 : 0);
      if (!isWalkable(l, Math.floor(px), Math.floor(py))) continue;
      addProp(l, i === 0 ? def : rng.pick(defs), px, py, { rot: rng.range(0, HALF * 4), scale: rng.range(0.85, 1.1), variant: rng.int(0, 255) });
    }
    b.keepOut.push({ x: x + 0.5, y: y + 0.5, r: 1.5 });
    n++;
  }
  return n;
}
