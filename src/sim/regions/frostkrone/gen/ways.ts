/**
 * What breaks may be a short cut, never the only way: once every plate and every snow bridge has fallen, all doors,
 * stations and bowls of fire are still within reach (E-R3). Where a drawing misses that, the plates in question hold.
 */
import { Tile, type RoomLayout } from '../../../api';
import type { Point } from '../../../world/grid';
import type { RoomBuilder } from '../../../world/roomgen';
import { reach, walkMask } from '../../../world/validate';

const breaks = (t: number): boolean => t === Tile.Cracked || t === Tile.Bridge;

/** Fewest breaking cells between `from` and every cell; `prev` leads back. */
function flood(l: RoomLayout, mask: Uint8Array, from: number): { cost: Int32Array; prev: Int32Array } {
  const n = l.w * l.h;
  const cost = new Int32Array(n).fill(1 << 20);
  const prev = new Int32Array(n).fill(-1);
  let ring = [from];
  cost[from] = 0;
  for (let c = 0; ring.length > 0 && c < 200; c++) {
    const next: number[] = [];
    for (let i = 0; i < ring.length; i++) {
      const at = ring[i];
      if (cost[at] !== c) continue;
      const x = at % l.w;
      for (const to of [x > 0 ? at - 1 : -1, x < l.w - 1 ? at + 1 : -1, at - l.w, at + l.w]) {
        if (to < 0 || to >= n || !mask[to]) continue;
        const k = c + (breaks(l.tiles[to]) ? 1 : 0);
        if (k >= cost[to]) continue;
        cost[to] = k;
        prev[to] = at;
        (k === c ? ring : next).push(to);
      }
    }
    ring = next;
  }
  return { cost, prev };
}

/** Turns the plates on the cheapest way to every goal into ground that holds. Returns the number of cells. */
export function secureWays(b: RoomBuilder, extra: readonly Point[]): number {
  const { l, meta } = b;
  if (!l.tiles.some(breaks)) return 0;
  const open = meta.gates.flatMap((g) => g.cells).concat(meta.secretWalls.flatMap((s) => s.cells));
  const mask = walkMask(l, open, true);
  const from = Math.floor(l.spawns[0].y) * l.w + Math.floor(l.spawns[0].x);
  let n = 0;
  for (const g of [...meta.exits, ...meta.interactables, ...extra]) {
    const { cost, prev } = flood(l, mask, from);
    let best = -1;
    // stations stand in the way of themselves: the nearest free cell beside them counts
    for (let y = Math.floor(g.y) - 2; y <= g.y + 2; y++) for (let x = Math.floor(g.x) - 2; x <= g.x + 2; x++) {
      const c = y * l.w + x;
      if (x < 0 || y < 0 || x >= l.w || y >= l.h || !mask[c] || breaks(l.tiles[c]) || Math.hypot(x + 0.5 - g.x, y + 0.5 - g.y) > 1.8) continue;
      if (best < 0 || cost[c] < cost[best]) best = c;
    }
    if (best < 0 || cost[best] === 0 || prev[best] < 0) continue;
    for (let c = best; c >= 0; c = prev[c]) {
      if (!breaks(l.tiles[c])) continue;
      for (const o of [0, -1, 1, -l.w, l.w]) if (breaks(l.tiles[c + o])) {
        l.tiles[c + o] = Tile.Floor;
        n++;
      }
    }
  }
  return n;
}

/** Doors and stations out of reach on foot, without smashing anything; what lies behind a gate or a slab counts as open. */
export function blockedWays(b: RoomBuilder): number {
  const { l, meta } = b;
  const open = meta.gates.flatMap((g) => g.cells).concat(meta.secretWalls.flatMap((s) => s.cells));
  const early = reach(l, walkMask(l, open), l.spawns[0]);
  const full = reach(l, walkMask(l, open, true), l.spawns[0]);
  let n = 0;
  for (const g of [...meta.exits, ...meta.interactables]) {
    const seen = 'early' in g && g.early === false ? full : early;
    let ok = false;
    for (let y = Math.floor(g.y) - 2; y <= g.y + 2 && !ok; y++) for (let x = Math.floor(g.x) - 2; x <= g.x + 2 && !ok; x++) {
      if (x >= 0 && y >= 0 && x < l.w && y < l.h && seen[y * l.w + x] && Math.hypot(x + 0.5 - g.x, y + 0.5 - g.y) < 1.8) ok = true;
    }
    if (!ok) n++;
  }
  return n;
}
