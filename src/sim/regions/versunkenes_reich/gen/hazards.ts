/** Hazard quotas of the themes (E-F2 … E-F6, E-F8) and their fairness margins. */
import { Tile, type RoomLayout } from '../../../api';
import { addHazard, addLight } from '../../../world/grid';
import type { RoomBuilder, RoomRequest } from '../../../world/roomgen';
import type { Composition, Lane, Rect } from './site';
import type { VrTheme } from './themes';

const has = (l: RoomLayout, tile: number): boolean => l.tiles.includes(tile);

/** Share of the rectangle that is really water. */
function wetShare(l: RoomLayout, r: Rect): number {
  let n = 0;
  let k = 0;
  for (let y = r.y0; y <= r.y1; y++) {
    for (let x = r.x0; x <= r.x1; x++) {
      n++;
      if (l.tiles[y * l.w + x] === Tile.Water) k++;
    }
  }
  return n > 0 ? k / n : 0;
}
/**
 * Shorten a strip from the end that lies closer to the players until its circumscribed square (the rule of
 * validate.ts) keeps clear of the start and the doors. Returns null when nothing useful is left.
 */
export function fairRect(b: RoomBuilder, r: Rect, min = 4): Rect | null {
  const o = { ...r };
  const points = b.l.spawns.map((s) => ({ x: s.x, y: s.y, m: 2.2 })).concat(b.meta.exits.map((e) => ({ x: e.x, y: e.y, m: 1 })));
  for (;;) {
    const cx = (o.x0 + o.x1 + 1) / 2;
    const cy = (o.y0 + o.y1 + 1) / 2;
    const half = Math.max(o.x1 + 1 - o.x0, o.y1 + 1 - o.y0) / 2;
    const bad = points.find((p) => Math.hypot(p.x - cx, p.y - cy) < half + p.m);
    if (!bad) return o;
    if (o.x1 - o.x0 >= o.y1 - o.y0) {
      if (o.x1 - o.x0 + 1 <= min) return null;
      if (bad.x > cx) o.x1--;
      else o.x0++;
    } else {
      if (o.y1 - o.y0 + 1 <= min) return null;
      if (bad.y > cy) o.y1--;
      else o.y0++;
    }
  }
}
function rectHazard(l: RoomLayout, def: string, r: Rect, o: { dir?: number; phase?: number }): void {
  addHazard(l, def, 'rect', (r.x0 + r.x1 + 1) / 2, (r.y0 + r.y1 + 1) / 2, (r.x1 + 1 - r.x0) / 2, { h: (r.y1 + 1 - r.y0) / 2, ...o });
}

const PERIOD = 6; // hz_electrified_water

/** Everything a room may still get after its quota: used by elite rooms ("one more"). */
interface Offer {
  lanes: Lane[];
  basins: Rect[];
  flood: boolean;
}

export function deepWater(l: RoomLayout): void {
  if (has(l, Tile.Pit)) addHazard(l, 'hz_deep_water', 'rect', l.w / 2, l.h / 2, 0, { h: 0 });
}
export function flood(l: RoomLayout, phase: number): void {
  addHazard(l, 'hz_flood', 'rect', l.w / 2, l.h / 2, 0, { h: 0, phase });
}
export function raftsOf(b: RoomBuilder, c: Composition, chance: number, max: number): void {
  let n = 0;
  for (const r of c.rafts) {
    if (n >= max || !b.rng.chance(chance)) continue;
    addHazard(b.l, 'hz_moving_platform', 'circle', r.x, r.y, r.r, { h: r.len, dir: r.dir, phase: b.rng.range(0, 2) });
    for (const k of [0, 1]) addLight(b.l, r.x + Math.cos(r.dir) * r.len * k, r.y + Math.sin(r.dir) * r.len * k, 0xf2d27a, 0.6, 4, 1);
    n++;
  }
}

/** Fighting rooms. Returns the lanes that flow (their sluice wheel is placed by the caller). */
export function themeHazards(b: RoomBuilder, c: Composition, t: VrTheme, req: RoomRequest): number {
  const { l, rng } = b;
  // the first two rooms of an expedition teach the enemies, not the water
  const quiet = req.layer !== undefined && req.layer <= 2;
  if (quiet) return 0;
  const exp = req.expeditionId ?? '';
  const q = t.quota;
  const offer: Offer = { lanes: [], basins: [], flood: has(l, Tile.FloorAlt) };
  const lanes = c.lanes.map((r) => (wetShare(l, r) >= 0.7 ? fairRect(b, r) : null)).map((r, i) => (r ? { ...r, dir: c.lanes[i].dir } : null)).filter((r): r is Lane => r !== null);
  const basins = c.basins.map((r) => (wetShare(l, r) >= 0.55 ? fairRect(b, r, 3) : null)).filter((r): r is Rect => r !== null);
  let flowing = 0;
  const run = (r: Lane): void => {
    rectHazard(l, 'hz_current', r, { dir: r.dir });
    flowing++;
  };
  const picked: Rect[] = [];
  rng.shuffle(lanes);
  for (const r of lanes) {
    if (flowing < q.lanes && rng.chance(q.lane)) run(r);
    else offer.lanes.push(r);
  }
  for (const r of basins) {
    const early = t.id === 'vr_hofgaerten' && exp === 'vr_exp1';
    if (picked.length < q.basins && !early && rng.chance(q.basin)) picked.push(r);
    else offer.basins.push(r);
  }
  let floods = offer.flood && rng.chance(q.flood);
  if (floods) offer.flood = false;
  raftsOf(b, c, q.raft, exp === 'vr_exp3' || exp === '' ? 2 : 1);
  if (req.roomType === 'elite') {
    // exactly one more than the quota: whatever the room still has to offer, the rarer thing first
    if (offer.basins.length > 0 && rng.chance(0.6)) picked.push(rng.pick(offer.basins));
    else if (offer.lanes.length > 0) run(rng.pick(offer.lanes));
    else if (offer.flood && !floods) floods = true;
    else if (offer.basins.length > 0) picked.push(rng.pick(offer.basins));
  }
  if (floods) flood(l, rng.range(0, 6));
  picked.forEach((r, i) => electrify(l, r, ((i + 0.35) * PERIOD) / picked.length));
  return flowing;
}
export function electrify(l: RoomLayout, r: Rect, phase: number): void {
  rectHazard(l, 'hz_electrified_water', r, { phase });
  addLight(l, (r.x0 + r.x1 + 1) / 2, (r.y0 + r.y1 + 1) / 2, 0x9fe8ff, 0.7, 6, 0.6, 0.2);
}
export function current(l: RoomLayout, r: Lane): void {
  rectHazard(l, 'hz_current', r, { dir: r.dir });
}
