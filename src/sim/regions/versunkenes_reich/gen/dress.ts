/** Placement passes of the region: rails, courtiers, banners, capacitors, fixtures (docs/WORLD_GUIDE.md for the shared ones). */
import { Tile } from '../../../api';
import { addProp, type Point } from '../../../world/grid';
import type { RoomBuilder } from '../../../world/roomgen';
import { hitsAny, isWalkable, type Circle } from '../../../world/toolkit';
import { cellOf, propRadius } from '../../../world/validate';
import type { Composition, RaftSpot } from './site';

const HALF = Math.PI / 2;

/** Clear of everything people have to use: stations, doors, spawn points. */
function nearUse(b: RoomBuilder, x: number, y: number, r: number): boolean {
  for (const it of b.meta.interactables) if (Math.hypot(it.x - x, it.y - y) < r + 1.1) return true;
  for (const e of b.meta.exits) if (Math.hypot(e.x - x, e.y - y) < r + 1.8) return true;
  for (const s of b.l.spawns) if (Math.hypot(s.x - x, s.y - y) < r + 1.2) return true;
  return false;
}

/** Props that belong to the drawing: placed where it says, dropped if they block something. */
export function placeFixtures(b: RoomBuilder, c: Composition): number {
  const { l, rng } = b;
  const own: Circle[] = [];
  let n = 0;
  const put = (def: string, x: number, y: number, rot: number, scale: number): void => {
    const r = propRadius(def) * scale;
    if (x < 1.5 || y < 1.5 || x > l.w - 1.5 || y > l.h - 1.5 || b.protect[cellOf(l, { x, y })]) return;
    if (l.tiles[cellOf(l, { x, y })] === Tile.Wall) return;
    if (r > 0 && (nearUse(b, x, y, r) || hitsAny(own, x, y, r + 0.1))) return;
    addProp(l, def, x, y, { rot, scale, variant: rng.int(0, 255) });
    if (r > 0) {
      own.push({ x, y, r });
      b.keepOut.push({ x, y, r: r + 0.9 });
    }
    n++;
  };
  for (const p of c.columns) put(rng.chance(0.2) ? 'vr_column_broken' : 'vr_column_verdigris', p.x, p.y, rng.range(0, 6.28), 1);
  for (const f of c.fixtures) put(f.def, f.x, f.y, f.rot ?? rng.range(0, 6.28), f.scale ?? 1);
  return n;
}

/** Balustrades where a quay drops into deep water; bridges, landing stages and narrow walks stay open. */
export function rails(b: RoomBuilder, rafts: readonly RaftSpot[], share: number): number {
  const { l, rng } = b;
  const w = l.w;
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= l.h ? Tile.Wall : l.tiles[y * w + x]);
  const docks: Circle[] = [];
  for (const r of rafts) {
    docks.push({ x: r.x, y: r.y, r: r.r + 2 }, { x: r.x + Math.cos(r.dir) * r.len, y: r.y + Math.sin(r.dir) * r.len, r: r.r + 2 });
  }
  const placed: Circle[] = [];
  let n = 0;
  for (let y = 2; y < l.h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      if (at(x, y) !== Tile.Pit) continue;
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        // solid quay beside the water, at least four cells deep
        let ok = true;
        for (let k = 1; k <= 4 && ok; k++) {
          const t = at(x + dx * k, y + dy * k);
          ok = t === Tile.Floor || t === Tile.FloorAlt;
        }
        for (const o of [-1, 1]) if (at(x + (dy !== 0 ? o : 0), y + (dx !== 0 ? o : 0)) !== Tile.Pit) ok = false;
        if (!ok) continue;
        // centre of the edge, a hand's breadth over the water
        const px = x + 0.5 + dx * 0.12;
        const py = y + 0.5 + dy * 0.12;
        if (hitsAny(placed, px, py, 0.2) || hitsAny(docks, px, py, 0) || !rng.chance(share)) continue;
        let bridge = false;
        for (let oy = -2; oy <= 2 && !bridge; oy++) for (let ox = -2; ox <= 2; ox++) if (at(x + ox, y + oy) === Tile.Bridge) bridge = true;
        if (bridge || nearUse(b, px, py, 0.5)) continue;
        addProp(l, 'vr_bridge_rail', px, py, { rot: dy !== 0 ? HALF : 0, variant: rng.int(0, 255) });
        placed.push({ x: px, y: py, r: 1.5 });
        n++;
      }
    }
  }
  return n;
}

/** Hollow courtiers in twos and threes with their backs to a wall. */
export function courtiers(b: RoomBuilder, count: number): number {
  const { l, rng } = b;
  let n = 0;
  for (let t = 0; t < count * 30 && n < count; t++) {
    const x = rng.int(3, l.w - 4);
    const y = rng.int(3, l.h - 5);
    const along = rng.chance(0.65);
    const face = along ? HALF : rng.chance(0.5) ? 0 : Math.PI;
    const bx = along ? 0 : face === 0 ? -1 : 1;
    const by = along ? -1 : 0;
    const row = rng.int(2, 4);
    for (let k = 0; k < row && n < count; k++) {
      const cx = x + (along ? k * 1.35 : 0) + 0.5;
      const cy = y + (along ? 0 : k * 1.35) + 0.5;
      const ix = Math.floor(cx);
      const iy = Math.floor(cy);
      if (!isWalkable(l, ix, iy) || l.tiles[iy * l.w + ix] === Tile.Bridge || l.tiles[(iy + by) * l.w + ix + bx] !== Tile.Wall) break;
      if (nearUse(b, cx, cy, 0.6) || hitsAny(b.keepOut, cx, cy, 0.05)) break;
      addProp(l, 'vr_hollow_courtier', cx + bx * 0.1, cy + by * 0.1, { rot: face + rng.range(-0.12, 0.12), scale: rng.range(0.94, 1.06), variant: rng.int(0, 255) });
      n++;
      if (k === row - 1 || n === count) b.keepOut.push({ x: x + 0.5, y: y + 0.5, r: 1.6 });
    }
  }
  return n;
}

/** Banners on north walls. */
export function banners(b: RoomBuilder, count: number): void {
  const { l, rng } = b;
  const taken: Circle[] = [];
  for (let t = 0; t < count * 30 && taken.length < count; t++) {
    const x = rng.int(3, l.w - 4);
    const y = rng.int(2, l.h - 5);
    if (!isWalkable(l, x, y) || l.tiles[(y - 1) * l.w + x] !== Tile.Wall || hitsAny(taken, x, y, 4) || nearUse(b, x + 0.5, y, 0.4)) continue;
    addProp(l, 'vr_banner_elar', x + 0.5, y + 0.15, { rot: HALF, variant: rng.int(0, 255) });
    taken.push({ x, y, r: 0.5 });
  }
}

/** Capacitors beside basins (or near `near`): they have to be hit on purpose, never at the feet of the players. */
export function capacitors(b: RoomBuilder, c: Composition, count: number, near?: Point): number {
  const { l, rng } = b;
  let n = 0;
  for (let t = 0; t < count * 40 && n < count; t++) {
    let x: number;
    let y: number;
    if (near && n === 0) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(3.5, 8);
      x = near.x + Math.cos(a) * d;
      y = near.y + Math.sin(a) * d;
    } else if (c.basins.length > 0) {
      const r = rng.pick(c.basins);
      const side = rng.int(0, 3);
      x = side === 0 ? r.x0 - 1 : side === 1 ? r.x1 + 2 : rng.range(r.x0, r.x1 + 1);
      y = side === 2 ? r.y0 - 1 : side === 3 ? r.y1 + 2 : rng.range(r.y0, r.y1 + 1);
    } else {
      x = rng.range(4, l.w - 4);
      y = rng.range(4, l.h - 4);
    }
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (!isWalkable(l, cx, cy) || !b.mask[cy * l.w + cx] || l.tiles[cy * l.w + cx] === Tile.Bridge) continue;
    if (hitsAny(b.keepOut, x, y, 0.5) || hitsAny(b.fair, x, y, 3.6)) continue;
    addProp(l, 'vr_sunglass_capacitor', x, y, { rot: rng.range(0, 6.28), variant: rng.int(0, 255) });
    b.keepOut.push({ x, y, r: 1.9 });
    n++;
  }
  return n;
}

/** Groups of smashable things in corners and along the walls. */
export function smashables(b: RoomBuilder, edge: Uint8Array, defs: readonly string[], groups: number): number {
  const { l, rng } = b;
  let placed = 0;
  for (let t = 0; t < groups * 60 && placed < groups; t++) {
    const x = rng.range(2, l.w - 2);
    const y = rng.range(2, l.h - 2);
    const i = Math.floor(y) * l.w + Math.floor(x);
    if (!b.mask[i] || edge[i] < 1 || edge[i] > 2 || l.tiles[i] === Tile.Bridge || hitsAny(b.keepOut, x, y, 0.4)) continue;
    const n = rng.int(2, 4);
    for (let k = 0; k < n; k++) {
      const px = x + (k === 0 ? 0 : rng.range(-1.1, 1.1));
      const py = y + (k === 0 ? 0 : rng.range(-0.9, 0.9));
      const j = Math.floor(py) * l.w + Math.floor(px);
      if (!isWalkable(l, Math.floor(px), Math.floor(py)) || l.tiles[j] === Tile.Bridge) continue;
      addProp(l, k === 0 ? rng.pick(defs) : 'vr_amphora', px, py, { rot: rng.range(0, 6.28), scale: rng.range(0.9, 1.15), variant: rng.int(0, 255) });
    }
    b.keepOut.push({ x, y, r: 2.2 });
    placed++;
  }
  return placed;
}
