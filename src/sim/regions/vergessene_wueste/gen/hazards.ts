/** Hazard quotas of the themes and their fairness margins (docs/regions/vergessene_wueste.md (f)). */
import { Tile, type RoomLayout } from '../../../api';
import { addHazard, addLight, addProp, floodFill, type Point } from '../../../world/grid';
import type { RoomBuilder, RoomRequest } from '../../../world/roomgen';
import { cellOf } from '../../../world/validate';
import { ENDLESS } from '../storm';
import type { Notes, Rail, TrapSpot } from './board';
import type { VwTheme } from './themes';

/** hz_shifting_room */
const INTERVAL = 20;
const TRAPS = ['hz_hidden_trap', 'hz_hidden_trap_blade', 'hz_hidden_trap_floor'] as const;

function points(b: RoomBuilder): (Point & { m: number })[] {
  const out = b.l.spawns.map((s) => ({ x: s.x, y: s.y, m: 2.4 })).concat(b.meta.exits.map((e) => ({ x: e.x, y: e.y, m: 2 })));
  for (const it of b.meta.interactables) out.push({ x: it.x, y: it.y, m: 1.2 });
  return out;
}
/** Turn a quicksand disc back into floor. */
function dry(l: RoomLayout, d: { x: number; y: number; r: number }): void {
  for (let y = Math.floor(d.y - d.r - 1); y <= d.y + d.r + 1; y++) {
    for (let x = Math.floor(d.x - d.r - 1); x <= d.x + d.r + 1; x++) {
      if (x < 0 || y < 0 || x >= l.w || y >= l.h || l.tiles[y * l.w + x] !== Tile.Sand) continue;
      if (Math.hypot(x + 0.5 - d.x, y + 0.5 - d.y) < d.r + 0.6) l.tiles[y * l.w + x] = Tile.Floor;
    }
  }
}
/**
 * Every Tile.Sand belongs to one hz_quicksand of the same form. Hollows on doors, stations or the start disappear,
 * and so does a hollow without which a door could only be reached through the sand.
 */
export function quicksand(b: RoomBuilder, n: Notes): void {
  const { l } = b;
  const near = points(b);
  let list = n.sand.filter((d) => {
    let cells = 0;
    for (let y = Math.floor(d.y - d.r); y <= d.y + d.r; y++) for (let x = Math.floor(d.x - d.r); x <= d.x + d.r; x++) if (x >= 0 && y >= 0 && x < l.w && y < l.h && l.tiles[y * l.w + x] === Tile.Sand && Math.hypot(x + 0.5 - d.x, y + 0.5 - d.y) < d.r) cells++;
    const ok = cells >= d.r * d.r * 1.6 && near.every((p) => Math.hypot(p.x - d.x, p.y - d.y) > d.r + p.m);
    if (!ok) dry(l, d);
    return ok;
  });
  const dryWay = (): Point | null => {
    const solid = { ...l, tiles: l.tiles.slice() } as RoomLayout;
    for (let i = 0; i < solid.tiles.length; i++) if (solid.tiles[i] === Tile.Sand) solid.tiles[i] = Tile.Wall;
    const mask = floodFill(solid, l.spawns[0].x, l.spawns[0].y).mask;
    for (const p of [...b.meta.exits, ...b.meta.interactables.filter((i) => i.early)]) if (b.mask[cellOf(l, p)] && !mask[cellOf(l, p)]) return p;
    return null;
  };
  for (let p = dryWay(); p && list.length > 0; p = dryWay()) {
    const q = p;
    const worst = list.reduce((a, d) => (Math.hypot(d.x - q.x, d.y - q.y) < Math.hypot(a.x - q.x, a.y - q.y) ? d : a));
    dry(l, worst);
    list = list.filter((d) => d !== worst);
  }
  for (const d of list) addHazard(l, 'hz_quicksand', 'circle', d.x, d.y, d.r, {});
  // whatever sand is left without a hazard is only decoration and must not look like a trap
  for (let i = 0; i < l.tiles.length; i++) {
    if (l.tiles[i] !== Tile.Sand) continue;
    const x = (i % l.w) + 0.5;
    const y = Math.floor(i / l.w) + 0.5;
    if (!list.some((d) => Math.hypot(d.x - x, d.y - y) <= d.r + 0.05)) l.tiles[i] = Tile.Floor;
  }
}

/** Shelves and their hazard; phases are spread so that two groups never ride at the same moment. */
export function rails(b: RoomBuilder, list: readonly Rail[]): number {
  const { l, rng } = b;
  const first = rng.range(0, INTERVAL);
  let n = 0;
  list.forEach((r, i) => {
    const near = points(b);
    const ride = near.every((p) => Math.abs(p.x - r.x) > r.hw + 0.9 || Math.abs(p.y - r.y) > r.hh + 0.9) && l.spawns.every((s) => Math.hypot(s.x - r.x, s.y - r.y) > Math.max(r.hw, r.hh) + 1.1);
    if (!ride) return;
    const free = r.shelves.every((s) => {
      const t = l.tiles[cellOf(l, { x: r.x + s.x, y: r.y + s.y })];
      return t === Tile.Floor || t === Tile.FloorAlt;
    });
    if (!free) return;
    addHazard(l, 'hz_shifting_room', 'rect', r.x, r.y, r.hw, { h: r.hh, dir: r.dir, phase: (first + (i * INTERVAL) / list.length) % (INTERVAL - 5) });
    const face = Math.abs(Math.cos(r.dir)) > 0.5 ? Math.PI / 2 : 0;
    for (const s of r.shelves) {
      addProp(l, 'vw_bookshelf_rail', r.x + s.x, r.y + s.y, { rot: face, variant: rng.int(0, 255) });
    }
    b.keepOut.push({ x: r.x, y: r.y, r: Math.max(r.hw, r.hh) * 0.7 });
    for (const k of [-1, 1]) {
      const o = Math.abs(Math.cos(r.dir)) > 0.5 ? { x: k * r.hw, y: 0 } : { x: 0, y: k * r.hh };
      addLight(l, r.x + o.x, r.y + o.y, 0x3fd0c0, 0.6, 4, 1.2);
    }
    n++;
  });
  return n;
}

/** Hidden plates on the inlaid lanes, and one lever that can be reached without stepping on any of them. */
export function traps(b: RoomBuilder, n: Notes, want: number, kinds: readonly number[] = [5, 3, 2]): number {
  const { l, rng } = b;
  if (want <= 0) return 0;
  const near = points(b);
  const taken: TrapSpot[] = [];
  for (const t of rng.shuffle(n.traps.slice())) {
    if (taken.length >= want) break;
    if (!b.mask[cellOf(l, t)] || taken.some((q) => Math.hypot(q.x - t.x, q.y - t.y) < 3)) continue;
    if (near.some((p) => Math.hypot(p.x - t.x, p.y - t.y) < p.m + 1.4)) continue;
    taken.push(t);
  }
  for (const t of taken) {
    const kind = TRAPS[rng.weighted([0, 1, 2], (k) => kinds[k]) ?? 0];
    addHazard(l, kind, 'circle', t.x, t.y, 0.8, { dir: t.dir });
  }
  if (taken.length > 0) lever(b, n, taken);
  return taken.length;
}
function lever(b: RoomBuilder, n: Notes, taken: readonly TrapSpot[]): void {
  const { l } = b;
  const solid = { ...l, tiles: l.tiles.slice() } as RoomLayout;
  for (const t of taken) for (let y = Math.floor(t.y - 1); y <= t.y + 1; y++) for (let x = Math.floor(t.x - 1); x <= t.x + 1; x++) if (Math.hypot(x + 0.5 - t.x, y + 0.5 - t.y) < 1.3) solid.tiles[y * l.w + x] = Tile.Wall;
  const mask = floodFill(solid, l.spawns[0].x, l.spawns[0].y).mask;
  const far = (p: Point): number => b.meta.exits.reduce((m, e) => Math.min(m, Math.hypot(e.x - p.x, e.y - p.y)), 99);
  const ok = (p: Point): boolean => !!mask[cellOf(l, p)] && !b.meta.interactables.some((i) => Math.hypot(i.x - p.x, i.y - p.y) < 2);
  let at: Point | null = n.levers.find((p) => ok(p) && far(p) >= 10) ?? null;
  if (!at) {
    // the farthest quiet corner that can be reached dry-shod
    let best = -1;
    for (let y = 3; y < l.h - 3; y++) {
      for (let x = 3; x < l.w - 3; x++) {
        const p = { x: x + 0.5, y: y + 0.5 };
        if (!ok(p) || Math.hypot(p.x - l.spawns[0].x, p.y - l.spawns[0].y) < 4) continue;
        const v = Math.min(far(p), 14) - Math.hypot(p.x - l.spawns[0].x, p.y - l.spawns[0].y) * 0.12;
        if (v > best) {
          best = v;
          at = p;
        }
      }
    }
  }
  if (!at) return;
  const p = b.station('lever', 'disarm', at.x, at.y, 1);
  addLight(l, p.x, p.y, 0x3fd0c0, 0.9, 6, 1.6);
}

/** Splinter fields on the straight ways between the covers: walking is safe, dashing costs blood. */
export function shards(b: RoomBuilder, n: Notes, lo: number, hi: number): number {
  const { l, rng } = b;
  if (hi <= 0) return 0;
  const near = points(b);
  const fair = (x: number, y: number, r: number): boolean => !!b.mask[cellOf(l, { x, y })] && near.every((p) => Math.hypot(p.x - x, p.y - y) > r + p.m);
  const own: { x: number; y: number; r: number }[] = n.shards.filter((d) => fair(d.x, d.y, d.r)).slice(0, hi);
  const want = rng.int(lo, hi);
  const props = l.props.filter((p) => b.mask[cellOf(l, p)] && p.def !== 'vw_gold_tablet' && p.def !== 'vw_dune_ridge');
  for (let t = 0; t < 120 && own.length < want && props.length > 1; t++) {
    const a = rng.pick(props);
    const c = rng.pick(props);
    const d = Math.hypot(a.x - c.x, a.y - c.y);
    if (d < 6 || d > 14) continue;
    const x = (a.x + c.x) / 2;
    const y = (a.y + c.y) / 2;
    const r = rng.range(2, 2.9);
    if (!fair(x, y, r) || own.some((q) => Math.hypot(q.x - x, q.y - y) < q.r + r - 0.6)) continue;
    own.push({ x, y, r });
  }
  for (const d of own) addHazard(l, 'hz_glass_shards', 'circle', d.x, d.y, d.r, {});
  return own.length;
}

export function storm(l: RoomLayout, wind: number, endless = false): void {
  addHazard(l, 'hz_sandstorm', 'rect', l.w / 2, l.h / 2, 0, { h: 0, dir: wind, phase: endless ? ENDLESS : 0 });
}
export function devils(b: RoomBuilder, n: Notes, count: number): void {
  const { l, rng } = b;
  const spots = rng.shuffle(n.devils.filter((p) => b.mask[cellOf(l, p)] && l.spawns.every((s) => Math.hypot(s.x - p.x, s.y - p.y) > 6)));
  for (const p of spots.slice(0, count)) addHazard(l, 'hz_dust_devil', 'circle', p.x, p.y, 1.6, { dir: n.wind + rng.range(-0.6, 0.6) });
}

/** Weather and theme hazards of a fighting room. */
export function fightHazards(b: RoomBuilder, n: Notes, t: VwTheme, req: RoomRequest): void {
  const elite = req.roomType === 'elite';
  const early = (req.layer ?? 9) <= 2;
  if (!elite) {
    const [lo, hi] = t.traps;
    traps(b, n, b.rng.int(lo, early ? Math.min(hi, 3) : hi), early ? [1, 0, 0] : undefined);
  }
  if (b.l.weather === 'sandstorm') storm(b.l, n.wind);
  if (b.l.weather === 'dust_devils') devils(b, n, b.rng.int(2, 3));
  shards(b, n, elite ? 2 : t.shards[0], t.shards[1]);
}
