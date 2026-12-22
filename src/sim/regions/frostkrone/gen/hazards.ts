/** Hazards of a room from the notes of its drawing (E-R1 … E-R6). Everything is announced; nothing lies on a spawn. */
import { Tile, type RoomLayout } from '../../../api';
import { addHazard } from '../../../world/grid';
import type { RoomBuilder } from '../../../world/roomgen';
import type { FkSite, Sheet } from './site';

const HALF = Math.PI / 2;

/** Does the circle still hold a cell of one of these kinds after carving, pads and trails? */
function holds(l: RoomLayout, c: Sheet, kinds: readonly number[]): boolean {
  for (let y = Math.max(0, Math.floor(c.y - c.r)); y <= Math.min(l.h - 1, c.y + c.r); y++)
    for (let x = Math.max(0, Math.floor(c.x - c.r)); x <= Math.min(l.w - 1, c.x + c.r); x++)
      if ((x + 0.5 - c.x) ** 2 + (y + 0.5 - c.y) ** 2 <= c.r * c.r && kinds.includes(l.tiles[y * l.w + x])) return true;
  return false;
}
/** Shrink a circle until it stays `gap` metres away from every spawn; 0 = no room for it. */
function fit(l: RoomLayout, c: Sheet, gap: number, min: number): number {
  let r = c.r;
  for (const s of l.spawns) r = Math.min(r, Math.hypot(c.x - s.x, c.y - s.y) - gap);
  return r >= min ? r : 0;
}

/** One circle per sheet of ice. */
export function iceFloor(b: RoomBuilder, s: FkSite): void {
  for (const c of s.sheets) {
    const r = fit(b.l, c, 1.2, 1);
    if (r > 0 && holds(b.l, { ...c, r }, [Tile.Ice])) addHazard(b.l, 'hz_ice_floor', 'circle', c.x, c.y, r);
  }
}
/** Thin plates and snow bridges; `icicles` adds the falling ones for the whole room. */
export function thinIce(b: RoomBuilder, s: FkSite, icicles: boolean): void {
  for (const c of s.thin) {
    const r = fit(b.l, c, 1.2, 0.8);
    if (r > 0 && holds(b.l, { ...c, r }, [Tile.Cracked, Tile.Bridge])) addHazard(b.l, 'hz_collapsing_ice', 'circle', c.x, c.y, r);
  }
  // a plate outside every circle would never break: it is ground
  const { l } = b;
  for (let i = 0; i < l.tiles.length; i++) {
    if (l.tiles[i] !== Tile.Cracked && l.tiles[i] !== Tile.Bridge) continue;
    const x = (i % l.w) + 0.5;
    const y = Math.floor(i / l.w) + 0.5;
    if (!l.hazards.some((h) => h.def === 'hz_collapsing_ice' && Math.hypot(h.x - x, h.y - y) <= h.r)) l.tiles[i] = Tile.Floor;
  }
  if (icicles) addHazard(b.l, 'hz_collapsing_ice', 'circle', b.l.w / 2, b.l.h / 2, 0, { dir: 1 });
}
/** Freezing fields of the drawing, never within reach of spawns, doors or stations. */
export function freezeFields(b: RoomBuilder, s: FkSite, lo: number, hi: number): number {
  const want = b.rng.int(lo, hi);
  let n = 0;
  for (const f of b.rng.shuffle(s.fields.slice())) {
    if (n >= want) break;
    const bound = f.shape === 'circle' ? f.r : Math.hypot(f.r, f.h ?? f.r);
    if (fit(b.l, { x: f.x, y: f.y, r: Math.max(f.r, f.h ?? f.r) }, 1.3, Math.max(f.r, f.h ?? f.r)) === 0 || b.fair.some((c) => c.r < 3 && Math.hypot(c.x - f.x, c.y - f.y) < bound + 0.8)) continue;
    addHazard(b.l, 'hz_freeze_zone', f.shape, f.x, f.y, f.r, { h: f.h, phase: f.phase ?? (n * 7) / Math.max(2, want) });
    n++;
  }
  return n;
}
/** The cold of the whole room (r 0 = everywhere) and, in a blizzard, the gusts. */
export function cold(l: RoomLayout): void {
  addHazard(l, 'hz_frost_aura', 'rect', l.w / 2, l.h / 2, 0, { h: 0 });
}
export function gusts(l: RoomLayout, dir?: number): void {
  if (l.weather === 'blizzard' || dir !== undefined) addHazard(l, 'hz_blizzard_gust', 'rect', l.w / 2, l.h / 2, 0, { h: 0, dir: dir ?? (l.w >= l.h ? 0 : HALF) });
}
