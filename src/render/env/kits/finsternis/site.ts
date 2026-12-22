/**
 * Reads a room of the realm of darkness as architecture. The walls follow the shared reading of masonry
 * (versunkenes_reich/site.ts); what differs: beyond the walls there is no lake but nothing, a floor that ends at the
 * void has no wall at all, and in front of the palace gate the rampart is open.
 */
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import { readSite as read, wallRuns as readRuns } from '../versunkenes_reich/site';
import type { Site as Reading } from '../versunkenes_reich/site';

export { corners, shade } from '../versunkenes_reich/site';
export interface Site extends Reading {
  /** 1 = mass that stands free inside the room (kept low). */
  block: Uint8Array;
}

/** Visible faces of the masonry; what is walled up behind another part of the block is left out. */
export function wallRuns(l: RoomLayout, s: Site): ReturnType<typeof readRuns> {
  const out: ReturnType<typeof readRuns> = [];
  for (const r of readRuns(l, s)) {
    if (r.face !== 's') {
      out.push(r);
      continue;
    }
    let from = r.x;
    for (let x = r.x; x <= r.x + r.len; x++) {
      if (x < r.x + r.len && !s.terrace[(r.y + 1) * s.w + x]) continue;
      if (x > from) out.push({ ...r, x: from, len: x - from });
      from = x + 1;
    }
  }
  return out;
}

/** Layout whose walls in front of a palace gate are forecourt. */
export function forecourt(l: RoomLayout): RoomLayout {
  const gates = l.props.filter((p) => p.def === 'fi_gate_palace');
  if (gates.length === 0) return l;
  const tiles = new Uint8Array(l.tiles);
  for (const g of gates) for (let y = Math.max(0, Math.floor(g.y)); y < l.h; y++) {
    let hit = false;
    for (let x = Math.max(0, Math.floor(g.x - 3.4)); x < Math.min(l.w, g.x + 3.4); x++) {
      const i = y * l.w + x;
      if (tiles[i] === Tile.Wall) tiles[i] = Tile.Floor;
      else if (Math.abs(x + 0.5 - g.x) < 1) hit = true;
    }
    if (hit) break;
  }
  return { ...l, tiles };
}

export function readSite(l: RoomLayout): Site {
  const s = read(l);
  const n = l.tiles.length;
  for (let i = 0; i < n; i++) {
    s.raft[i] = 0;
    if (l.tiles[i] === Tile.Void) {
      s.wall[i] = 0;
      s.terrace[i] = 0;
      s.lake[i] = 1;
    }
  }
  // a block never steps down towards the camera: its bare inner flank would be the first thing one sees
  const { w, h } = s;
  for (let y = h - 2; y >= 0; y--) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const below = s.wall[i + w] as number;
    if (below > 0 && (s.wall[i] as number) > below) s.wall[i] = below;
  }
  // what stands free in the middle of a room stays knee-high: a block the camera has to look over is only in the way
  const block = new Uint8Array(n);
  const seen = new Uint8Array(n);
  const mass = (i: number): boolean => (s.wall[i] as number) > 0 || (s.terrace[i] as number) > 0;
  for (let i = 0; i < n; i++) {
    if (seen[i] || !mass(i)) continue;
    const part = [i];
    seen[i] = 1;
    let free = true;
    for (let k = 0; k < part.length; k++) {
      const c = part[k] as number;
      const x = c % w;
      const y = (c - x) / w;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) free = false;
      for (const d of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w]) {
        if (d < 0 || d >= n) continue;
        if (s.lake[d]) free = false;
        if (seen[d] || !mass(d)) continue;
        seen[d] = 1;
        part.push(d);
      }
    }
    if (free) for (const c of part) {
      block[c] = 1;
      if (s.wall[c]) s.wall[c] = 1;
    }
  }
  return Object.assign(s, { block });
}

/** Tiles as the ground painter needs them: laid floor, wall footings, holes where there is nothing. */
export function plateTiles(l: RoomLayout, s: Site): Uint8Array {
  const out = new Uint8Array(l.tiles.length);
  for (let i = 0; i < out.length; i++) {
    const t = l.tiles[i] as number;
    if (s.lake[i] || t === Tile.Pit || t === Tile.Bridge) out[i] = Tile.Pit;
    else if (s.wall[i] || s.terrace[i]) out[i] = Tile.Wall;
    else out[i] = t === Tile.Cracked ? Tile.Cracked : Tile.Floor;
  }
  return out;
}
