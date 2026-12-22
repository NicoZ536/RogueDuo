/** Placement passes: what belongs to the drawing, rails, mirrors, breakables, and everything that hangs in the void. */
import { Tile } from '../../../api';
import { addProp } from '../../../world/grid';
import type { RoomBuilder } from '../../../world/roomgen';
import { hitsAny, isWalkable } from '../../../world/toolkit';
import { cellOf, propRadius } from '../../../world/validate';
import type { AbSite } from './site';
import { rimField } from './ways';

/** What may stand on the rim or in a wall because it belongs there. */
const BUILT_IN = new Set(['ab_pulpit_rail', 'ab_mirror_slab', 'ab_mirror_broken', 'ab_ruin_arch_floating', 'ab_stair_fragment', 'ab_echo_bell']);

export function nearUse(b: RoomBuilder, x: number, y: number, r: number): boolean {
  for (const it of b.meta.interactables) if (Math.hypot(it.x - x, it.y - y) < r + 1.1) return true;
  for (const e of b.meta.exits) if (Math.hypot(e.x - x, e.y - y) < r + 1.8) return true;
  for (const s of b.l.spawns) if (Math.hypot(s.x - x, s.y - y) < r + 1.2) return true;
  return false;
}
/** Would this stand on or in front of a bridge? */
function onSpan(s: AbSite, x: number, y: number, r: number): boolean {
  for (const p of s.spans) {
    const dx = p.b.x - p.a.x;
    const dy = p.b.y - p.a.y;
    const len = Math.hypot(dx, dy) || 1;
    const t = Math.max(0, Math.min(1, ((x - p.a.x) * dx + (y - p.a.y) * dy) / (len * len)));
    if (Math.hypot(p.a.x + dx * t - x, p.a.y + dy * t - y) < p.w / 2 + r + 0.35) return true;
  }
  return false;
}

export function placeFixtures(b: RoomBuilder, s: AbSite): void {
  const { l, rng } = b;
  const put = (def: string, x: number, y: number, rot: number, scale: number): boolean => {
    const r = propRadius(def) * scale;
    if (x < 1.5 || y < 1.5 || x > l.w - 1.5 || y > l.h - 1.5) return false;
    const i = cellOf(l, { x, y });
    if (b.protect[i] || (!isWalkable(l, Math.floor(x), Math.floor(y)) && !BUILT_IN.has(def))) return false;
    if (r > 0 && (nearUse(b, x, y, r) || onSpan(s, x, y, r) || (def !== 'ab_pulpit_rail' && hitsAny(b.keepOut, x, y, r * 0.6)))) return false;
    addProp(l, def, x, y, { rot, scale, variant: rng.int(0, 255) });
    if (r > 0 && def !== 'ab_pulpit_rail') b.keepOut.push({ x, y, r: r + 0.8 });
    return true;
  };
  for (const m of s.slabs) {
    // the drawing means a place: a step aside is still the same mirror
    for (const [ox, oy] of [[0, 0], [0, 1.5], [0, -1.5], [1.5, 0], [-1.5, 0]]) if (put('ab_mirror_slab', m.x + ox, m.y + oy, m.rot, 1)) break;
  }
  for (const f of s.c.fixtures) put(f.def, f.x, f.y, f.rot ?? rng.range(0, 6.28), f.scale ?? 1);
  for (const r of s.rails) put('ab_pulpit_rail', r.x, r.y, r.rot, 1);
}

/** Groups of smashable things near the edges, never on a bridge. */
export function smashables(b: RoomBuilder, defs: readonly string[], groups: number): void {
  const { l, rng } = b;
  const rim = rimField(l);
  let placed = 0;
  for (let t = 0; t < groups * 90 && placed < groups; t++) {
    const x = rng.range(2, l.w - 2);
    const y = rng.range(2, l.h - 2);
    const i = cellOf(l, { x, y });
    if (!b.mask[i] || rim[i] < 2 || (l.tiles[i] !== Tile.Floor && l.tiles[i] !== Tile.FloorAlt) || hitsAny(b.keepOut, x, y, 0.5)) continue;
    const n = rng.int(1, 3);
    for (let k = 0; k < n; k++) {
      const px = x + (k === 0 ? 0 : rng.range(-1.1, 1.1));
      const py = y + (k === 0 ? 0 : rng.range(-0.9, 0.9));
      const tile = l.tiles[cellOf(l, { x: px, y: py })];
      if (tile !== Tile.Floor && tile !== Tile.FloorAlt) continue;
      addProp(l, k === 0 ? rng.pick(defs) : 'urn', px, py, { rot: rng.range(0, 6.28), scale: rng.range(0.9, 1.1), variant: rng.int(0, 255) });
    }
    b.keepOut.push({ x, y, r: 2 });
    placed++;
  }
}

/** Loose things on the ground along the rim and at the foot of walls. */
export function litter(b: RoomBuilder, defs: readonly string[], per: number): void {
  const { l, rng } = b;
  if (defs.length === 0) return;
  const rim = rimField(l);
  const n = Math.round(b.area / per);
  for (let t = 0, k = 0; t < n * 14 && k < n; t++) {
    const x = rng.range(2, l.w - 2);
    const y = rng.range(2, l.h - 2);
    const i = cellOf(l, { x, y });
    if (!b.mask[i] || rim[i] > 3 || l.tiles[i] === Tile.Bridge || l.tiles[i] === Tile.Cracked || nearUse(b, x, y, 0.4)) continue;
    addProp(l, rng.pick(defs), x, y, { rot: rng.range(0, 6.28), scale: rng.range(0.7, 1.15), variant: rng.int(0, 255) });
    k++;
  }
}

/** Low things only where they would otherwise hide the ground north of them from the camera. */
const HIGH = new Set(['ab_chain_link_giant', 'ab_statue_inverted', 'ab_song_pipes', 'ab_ruin_wall_tilted']);
/** Rocks, stairs, statues and links that drift around the room, sparser with the distance. */
export function drift(b: RoomBuilder, s: AbSite, defs: readonly string[], per = 26): void {
  const { l, rng } = b;
  const own: { x: number; y: number; r: number }[] = [];
  const near = groundField(b);
  const hidesGround = (x: number, y: number, k: number): boolean => {
    for (let d = 1; d <= k; d++) if (y - d >= 0 && isWalkable(l, Math.floor(x), Math.floor(y - d))) return true;
    return false;
  };
  const add = (def: string, x: number, y: number, scale: number, rot: number): boolean => {
    if (x < 1 || y < 1 || x > l.w - 1 || y > l.h - 1) return false;
    const i = cellOf(l, { x, y });
    const r = Math.max(0.7, propRadius(def) * scale);
    if ((l.tiles[i] !== Tile.Pit && l.tiles[i] !== Tile.Void) || near[i] < r + 0.8 || own.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 0.6)) return false;
    if (HIGH.has(def) && hidesGround(x, y, 5)) return false;
    addProp(l, def, x, y, { rot, scale, variant: rng.int(0, 255) });
    own.push({ x, y, r });
    return true;
  };
  for (const g of s.hung) add(g.def, g.x, g.y, g.scale ?? 1, g.rot ?? rng.range(0, 6.28));
  if (defs.length === 0) return;
  let pit = 0;
  for (let i = 0; i < near.length; i++) if (near[i] >= 1.5 && near[i] < 8) pit++;
  const want = Math.min(46, Math.round(pit / per));
  for (let t = 0, n = 0; t < want * 30 && n < want; t++) {
    const x = rng.range(1, l.w - 1);
    const y = rng.range(1, l.h - 1);
    const d = near[cellOf(l, { x, y })];
    if (d < 1.5 || d > 8) continue;
    if (add(rng.pick(defs), x, y, d > 4 ? rng.range(1.2, 1.9) : rng.range(0.7, 1.2), rng.range(0, 6.28))) n++;
  }
}
/** Distance of every void cell to the next ground (straight, up to 9 m). */
function groundField(b: RoomBuilder): Float32Array {
  const { l } = b;
  const f = new Float32Array(l.w * l.h).fill(99);
  for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
    if (!isWalkable(l, x, y) && l.tiles[y * l.w + x] !== Tile.Wall) continue;
    f[y * l.w + x] = 0;
    for (let oy = -8; oy <= 8; oy++) for (let ox = -8; ox <= 8; ox++) {
      const nx = x + ox;
      const ny = y + oy;
      if (nx < 0 || ny < 0 || nx >= l.w || ny >= l.h) continue;
      const d = Math.hypot(ox, oy);
      if (d < f[ny * l.w + nx]) f[ny * l.w + nx] = d;
    }
  }
  return f;
}
