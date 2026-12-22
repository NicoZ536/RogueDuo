/** What stands on the wall mass: built walls with their tops, rocks and wrecks on the dunes, the depths of the archive. */
import { Color } from 'three';
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import type { Steps } from '../../../core/steps';
import { InkMat } from '../../../ink/glsl';
import type { ChunkedMesh } from '../../ink/chunks';
import { Bank } from '../../ink/terrain';
import { corners, shade, wallRuns } from '../versunkenes_reich/site';
import type { Site } from '../versunkenes_reich/site';
import type { DuneField } from './dunes';
import { VW } from './palette';
import type { VwTheme } from './palette';
import { hash } from './pieces';
import { HEAD, SHARDS, YARDANG } from './rocks';
import { GEAR, HEAP, ROOFTOP, STACK, WALL_HEIGHT, WALL_VARIANTS, placeBay, wallId } from './walls';
import type { Built, WallClass } from './walls';

const CLS: readonly WallClass[] = ['low', 'low', 'mid', 'full'];
const YAW = { s: 0, e: Math.PI / 2, w: -Math.PI / 2, n: Math.PI } as const;
/** Crown and flank colours of the wall mass. */
const MASS: Record<Built, readonly [number, number, number]> = {
  stadt: [VW.stone, VW.stoneMid, InkMat.Stone],
  gruft: [VW.stoneMid, VW.stoneMid, InkMat.Stone],
  archiv: [VW.wood, VW.woodDark, InkMat.Wood],
};
export const isBuilt = (t: VwTheme): t is Built => t === 'stadt' || t === 'gruft' || t === 'archiv';

/** One long slab instead of two. */
const WHOLE = [[0, 1]] as const;

function* mass(out: ChunkedMesh, l: RoomLayout, s: Site, theme: Built, floor: number): Steps {
  const [topC, sideC, mat] = MASS[theme];
  const top = new Color(topC);
  const side = new Color(sideC);
  const at = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= s.w || y >= s.h) return 0;
    const i = y * s.w + x;
    const c = s.terrace[i] ? Math.min(3, shade(l, x, y)) : (s.wall[i] as number);
    return c > 0 ? WALL_HEIGHT[theme][CLS[c] as WallClass] : 0;
  };
  const col = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const put = (a: number[], b: number[], c: number[], d: number[], n: number[], base: Color, k0: number, k1: number, m: number): void => {
    const nn = [...n, ...n, ...n];
    const set = (i: number, k: number): void => {
      col[i * 3] = base.r * k;
      col[i * 3 + 1] = base.g * k;
      col[i * 3 + 2] = base.b * k;
    };
    set(0, k0);
    set(1, k0);
    set(2, k1);
    out.tri([...a, ...b, ...c], nn, col, m, 1, stump);
    set(1, k1);
    out.tri([...a, ...c, ...d], nn, col, m, 1, stump);
  };
  const n = theme === 'archiv' ? 4 : 2;
  // wherever a wall draws back in the foreground, its mass and the sand on it sink with it to the height of a parapet
  const knee = WALL_HEIGHT[theme].low;
  let stump: number | undefined;
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; x++) {
      const h = at(x, y);
      // closed blocks are filled with sand (dunes.ts); the archive has none
      if (h === 0 || (theme !== 'archiv' && s.terrace[y * s.w + x])) continue;
      const seed = x * 71 + y * 37 + l.seed;
      const g = 0.02;
      // the bed of the joints sinks a little deeper than the slabs, or both would end up in one plane
      stump = h > knee ? knee - 0.11 : undefined;
      put([x, h - 0.1, y + 1], [x + 1, h - 0.1, y + 1], [x + 1, h - 0.1, y], [x, h - 0.1, y], [0, 1, 0], side, 0.7, 0.7, mat);
      if (stump !== undefined) stump = knee - 0.04;
      for (let k = 0; k < n; k++) {
        const a = k / n + g;
        const b = (k + 1) / n - g;
        // the crowns stay a tone below the floor: the lightest surface is the one people walk on
        const t = (0.72 + hash(seed + k * 7) * 0.2) * (h < 1 ? 0.88 : 1);
        const dy = h - 0.04 + (hash(seed + k * 11) - 0.5) * 0.05;
        // planks run along x in the archive, slabs lie in half bond elsewhere
        const m = theme === 'archiv' ? 0 : 0.4 + hash(seed + k) * 0.2;
        if (theme === 'archiv') put([x, dy, y + b], [x + 1, dy, y + b], [x + 1, dy, y + a], [x, dy, y + a], [0, 1, 0], top, t * 0.9, t * 0.82, mat);
        else for (const [p, q] of hash(seed * 3 + k * 5) < 0.4 ? WHOLE : ([[g, m - g], [m + g, 1 - g]] as const)) put([x + p, dy, y + b], [x + q, dy, y + b], [x + q, dy, y + a], [x + p, dy, y + a], [0, 1, 0], top, t * (0.94 + hash(seed + p * 90) * 0.12), t * 0.94, mat);
      }
      // sand lies on the crowns in long tongues, never in a grid
      if (theme !== 'archiv' && hash(seed * 1.7 + 5) < 0.24) placeBay(out, HEAP, seed % 3, x + 0.3 + hash(seed) * 0.5, h - 0.06, y + 0.3 + hash(seed + 9) * 0.4, hash(seed + 2) * 0.9 - 0.45, 0.7 + hash(seed + 4) * 0.4, 0.9, h > 1.4, h > 1.4 ? knee - 0.06 : undefined);
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
        const o = at(x + dx, y + dy);
        if (o >= h - 0.01) continue;
        const foot = o > 0 ? o - 0.1 : floor;
        const ax = dx === 0 ? (dy > 0 ? x : x + 1) : dx > 0 ? x + 1 : x;
        const az = dx === 0 ? (dy > 0 ? y + 1 : y) : dx > 0 ? y + 1 : y;
        const bx = dx === 0 ? (dy > 0 ? x + 1 : x) : ax;
        const bz = dx === 0 ? az : dx > 0 ? y : y + 1;
        // the mass is laid in courses like the fronts, or its flanks look like cardboard
        const rows = theme === 'archiv' ? 1 : Math.max(1, Math.round((h - foot) / 0.6));
        for (let q = 0; q < rows; q++) {
          const y0 = foot + ((h - 0.04 - foot) * q) / rows;
          const y1 = foot + ((h - 0.04 - foot) * (q + 1)) / rows;
          const k = rows === 1 ? 1 : 0.9 + hash(seed + q * 13 + dx * 5) * 0.22;
          put([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [dx, 0, dy], side, rows === 1 ? 0.75 : k * 0.84, k, mat);
        }
      }
    }
    yield;
  }
}

function* bays(out: ChunkedMesh, l: RoomLayout, s: Site, theme: Built): Steps {
  let n = l.seed % 97;
  const knee = WALL_HEIGHT[theme].low;
  for (const r of wallRuns(l, s)) {
    if (r.face === 'n' && r.cls > 1) continue;
    const cls = CLS[r.cls] as WallClass;
    let k = 0;
    while (k < r.len) {
      const left = r.len - k;
      let w = left >= 3 ? (left === 4 ? 2 : 3) : left;
      if (k === 0 && r.len > 6 && hash(n + 3) < 0.4) w = 2;
      const v = Math.floor(hash(n * 7 + r.x * 3 + r.y * 5) * WALL_VARIANTS);
      const c = k + w / 2;
      const id = wallId(theme, cls, w);
      const tone = 0.94 + hash(n * 3) * 0.12;
      const tall = r.cls > 1;
      if (r.face === 's') placeBay(out, id, v, r.x + c, 0, r.y + 1, YAW.s, 1, tone, tall, tall ? knee : undefined);
      else if (r.face === 'n') placeBay(out, id, v, r.x + c, 0, r.y, YAW.n, 1, tone);
      else if (r.face === 'e') placeBay(out, id, v, r.x + 1, 0, r.y + c, YAW.e, 1, tone, tall, tall ? knee : undefined);
      else placeBay(out, id, v, r.x, 0, r.y + c, YAW.w, 1, tone, tall, tall ? knee : undefined);
      n++;
      k += w;
    }
    yield;
  }
  for (const [x, y, c] of corners(l, s)) placeBay(out, wallId(theme, CLS[c] as WallClass, 0), n++, x, 0, y, Math.floor(hash(n) * 4) * (Math.PI / 2), 1, 1, c > 1, c > 1 ? knee : undefined);
}

/** Rocks, wrecks and splinters on the dunes; nothing tall between the ground and the camera. */
function* scatter(out: ChunkedMesh, l: RoomLayout, s: Site, theme: VwTheme, field: DuneField, detail: number, clear: [number, number, number][]): Steps {
  const bank = new Bank(l, false, 1);
  const rnd = ((): (() => number) => {
    let n = (l.seed % 991) * 13;
    return () => hash(n++ * 1.37 + 11);
  })();
  const free = (x: number, y: number, r: number): boolean => clear.every(([px, py, pr]) => Math.hypot(px - x, py - y) > pr + r);
  const buried = isBuilt(theme);
  const mayStand = (x: number, y: number, h: number): boolean => {
    if (bank.lowness(x, y) > 0.25) return false;
    // the pitched view hides 0.7 m of ground per metre of height
    for (let k = 0.5; k < h * 0.8 + 1; k += 0.7) if (bank.inside(x, y - k) < 0.3 && x > 0 && x < l.w && y - k > 0 && y - k < l.h) return false;
    return true;
  };
  const set = (id: string, v: number, x: number, y: number, r: number, h: number, scale: number, sink = 0.15): boolean => {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (buried && cx >= 0 && cy >= 0 && cx < l.w && cy < l.h && !s.lake[cy * l.w + cx]) return false;
    if (!buried && bank.inside(x, y) < 0.72) return false;
    if (!free(x, y, r) || !mayStand(x, y, h)) return false;
    clear.push([x, y, r]);
    placeBay(out, id, v, x, Math.max(0, field.height(x, y)) - sink, y, (rnd() - 0.5) * 1.2, scale, 0.92 + rnd() * 0.12, h > 1.4);
    return true;
  };
  // one giant per room, in the north where the picture has space
  if (theme !== 'gruft') for (let i = 0; i < 90; i++) {
    const x = l.w * (0.2 + rnd() * 0.6);
    const y = -4 + rnd() * (l.h * 0.42);
    if (set(theme === 'stadt' ? 'vw_tower_top' : HEAD, 0, x, y, 3.2, 3.4, theme === 'stadt' ? 1.25 : 1.05, 0.5)) break;
  }
  yield;
  const want = Math.round((l.w + 24) * (l.h + 20) * (theme === 'gruft' ? 0.013 : 0.022) * (0.5 + 0.5 * detail));
  for (let i = 0, n = 0; i < want * 9 && n < want; i++) {
    const x = -13 + rnd() * (l.w + 26);
    const y = -11 + rnd() * (l.h + 22);
    const k = rnd();
    const v = Math.floor(rnd() * 8);
    let ok = false;
    if (theme === 'glas') ok = k < 0.62 ? set(SHARDS, v, x, y, 1.5, 2.2, 0.8 + rnd() * 0.7) : k < 0.84 ? set(YARDANG, v, x, y, 1.9, 2.6, 0.7 + rnd() * 0.4) : set('vw_obelisk_blank', v, x, y, 1.2, 4, 0.95, 0.5);
    else if (theme === 'stadt') ok = k < 0.3 ? set('vw_roof_buried', v, x, y, 2.6, 1.4, 1, 0.2) : k < 0.5 ? set('vw_tower_top', v, x, y, 2.2, 5, 0.85, 1.1) : k < 0.78 ? set(ROOFTOP, v, x, y, 1.3, 1.2, 1.05) : set(YARDANG, v, x, y, 2, 2.4, 0.7);
    else if (theme === 'gruft') ok = k < 0.5 ? set(YARDANG, v, x, y, 2, 1.8, 0.6) : k < 0.75 ? set('vw_obelisk_blank', v, x, y, 1.2, 3.4, 0.8, 1) : set('vw_sandstone_pillar_broken', v, x, y, 1.4, 1.2, 1);
    else ok = k < 0.66 ? set(YARDANG, v, x, y, 2.1, 2.6, 0.75 + rnd() * 0.65, 0.3) : k < 0.8 ? set('vw_rib_arch', v, x, y, 1.9, 2.6, 0.9, 0.5) : k < 0.92 ? set('vw_sandstone_pillar_broken', v, x, y, 1.5, 1.2, 1) : set('vw_obelisk_blank', v, x, y, 1.3, 4.2, 0.95, 0.6);
    if (ok) n++;
    if (i % 24 === 0) yield;
  }
}

/** Roofs of the town carry what people left there. */
function* roofs(out: ChunkedMesh, l: RoomLayout, s: Site): Steps {
  for (let y = 1; y < s.h - 1; y++) for (let x = 1; x < s.w - 1; x++) {
    const i = y * s.w + x;
    if (!s.terrace[i] || shade(l, x, y) < 3 || hash(i * 3 + l.seed) > 0.22) continue;
    let ok = true;
    for (const o of [-1, 1, -s.w, s.w]) if (!s.terrace[i + o] && !s.wall[i + o]) ok = false;
    if (ok) placeBay(out, ROOFTOP, i % 4, x + 0.5, WALL_HEIGHT.stadt.full - 0.05, y + 0.5, hash(i) * 0.6, 0.85, 1, true, WALL_HEIGHT.stadt.low);
  }
  yield;
}

/** The archive goes on below: row behind row, each a little deeper and darker than the last. */
function* depths(out: ChunkedMesh, l: RoomLayout, s: Site): Steps {
  const { w, h } = s;
  const open = (x: number, y: number): boolean => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) {
      const cx = Math.floor(x + dx);
      const cy = Math.floor(y + dy);
      if (cx >= 0 && cy >= 0 && cx < w && cy < h && !s.lake[cy * w + cx]) return false;
    }
    return true;
  };
  const near = (x: number, y: number): number => {
    let best = 9;
    for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) {
      const cx = Math.floor(x + dx);
      const cy = Math.floor(y + dy);
      if (cx < 0 || cy < 0 || cx >= w || cy >= h || !(s.wall[cy * w + cx] || s.terrace[cy * w + cx])) continue;
      best = Math.min(best, Math.hypot(dx, dy));
    }
    return best;
  };
  let n = l.seed % 331;
  for (let y = -11; y < h + 7; y += 2.6) for (let x = -14; x < w + 14; x += 3.5) {
    n++;
    const px = x + ((Math.round(y / 2.6) & 1) !== 0 ? 1.75 : 0);
    if (!open(px, y) || hash(n * 3) < 0.12) continue;
    const d = near(px, y);
    if (d > 7) continue; // lost in the dark anyway
    placeBay(out, STACK, d > 3.4 ? 4 : Math.floor(hash(n) * 4), px, -0.42 - d * 0.17 - hash(n * 5) * 0.4, y, (hash(n * 7) - 0.5) * 0.06, 1, Math.max(0.72, 1.06 - d * 0.05));
    if (n % 8 === 0) yield;
  }
}

/** Brass rails the shelves ride on, with a stop at each end. */
function rails(out: ChunkedMesh, l: RoomLayout): void {
  const c = new Color(VW.brassLight);
  const k = new Color(VW.brassDark);
  const box = (x0: number, z0: number, x1: number, z1: number, h: number, t: Color): void => {
    const col = [t.r, t.g, t.b, t.r, t.g, t.b, t.r, t.g, t.b];
    const up = [0, 1, 0, 0, 1, 0, 0, 1, 0];
    out.tri([x0, h, z1, x1, h, z1, x1, h, z0], up, col, InkMat.Metal, 1);
    out.tri([x0, h, z1, x1, h, z0, x0, h, z0], up, col, InkMat.Metal, 1);
    const s = [0, 0, 1, 0, 0, 1, 0, 0, 1];
    out.tri([x0, 0, z1, x1, 0, z1, x1, h, z1], s, col, InkMat.Metal, 1);
    out.tri([x0, 0, z1, x1, h, z1, x0, h, z1], s, col, InkMat.Metal, 1);
  };
  for (const hz of l.hazards) {
    if (hz.def !== 'hz_shifting_room') continue;
    const hw = hz.r;
    const hh = hz.h ?? hz.r;
    const along = hh >= hw; // rails run along the longer side
    for (const o of [-0.62, 0.62]) {
      if (along) {
        box(hz.x + o - 0.05, hz.y - hh, hz.x + o + 0.05, hz.y + hh, 0.05, c);
        for (let z = -hh + 0.3; z < hh; z += 0.8) box(hz.x + o - 0.16, hz.y + z - 0.05, hz.x + o + 0.16, hz.y + z + 0.05, 0.03, k);
        for (const e of [-1, 1]) box(hz.x + o - 0.14, hz.y + e * hh - 0.1, hz.x + o + 0.14, hz.y + e * hh + 0.1, 0.24, k);
      } else {
        box(hz.x - hw, hz.y + o - 0.05, hz.x + hw, hz.y + o + 0.05, 0.05, c);
        for (let x = -hw + 0.3; x < hw; x += 0.8) box(hz.x + x - 0.05, hz.y + o - 0.16, hz.x + x + 0.05, hz.y + o + 0.16, 0.03, k);
        for (const e of [-1, 1]) box(hz.x + e * hw - 0.1, hz.y + o - 0.14, hz.x + e * hw + 0.1, hz.y + o + 0.14, 0.24, k);
      }
    }
  }
}

/** Clockwork under the holes in the archive floor. */
function works(out: ChunkedMesh, l: RoomLayout): void {
  const pit = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < l.w && y < l.h && l.tiles[y * l.w + x] === Tile.Pit;
  const used: [number, number, number][] = [];
  for (let r = 3; r >= 1; r--) for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
    let ok = true;
    for (let dy = 0; dy < r && ok; dy++) for (let dx = 0; dx < r; dx++) if (!pit(x + dx, y + dy)) ok = false;
    const cx = x + r / 2;
    const cy = y + r / 2;
    if (!ok || used.some(([ux, uy, ur]) => Math.hypot(ux - cx, uy - cy) < (ur + r) * 0.42)) continue;
    used.push([cx, cy, r]);
    placeBay(out, GEAR, 0, cx, -0.7 - hash(x * 3 + y * 7) * 0.7, cy, hash(x + y * 5) * 6.28, r * 0.6, 0.8);
  }
}

/** Planks over holes and gullies. */
function decks(out: ChunkedMesh, l: RoomLayout): void {
  const c = new Color(VW.woodLight);
  const isB = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < l.w && y < l.h && l.tiles[y * l.w + x] === Tile.Bridge;
  for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
    if (!isB(x, y)) continue;
    const alongX = isB(x - 1, y) || isB(x + 1, y);
    for (let k = 0; k < 4; k++) {
      const q = x * 37 + y * 11 + k;
      const t = 0.78 + hash(q) * 0.4;
      const col = [0, 1, 2].flatMap(() => [c.r * t, c.g * t, c.b * t]);
      const a = k / 4 + 0.02;
      const b = (k + 1) / 4 - 0.02;
      const o = (hash(q * 3) - 0.5) * 0.06;
      const [x0, x1, z0, z1] = alongX ? [x + a, x + b, y - 0.03 + o, y + 1.03 + o] : [x - 0.03 + o, x + 1.03 + o, y + a, y + b];
      const h = 0.04 + hash(q * 5) * 0.02;
      const up = [0, 1, 0, 0, 1, 0, 0, 1, 0];
      out.tri([x0, h, z1, x1, h, z1, x1, h, z0], up, col, InkMat.Wood, 1);
      out.tri([x0, h, z1, x1, h, z0, x0, h, z0], up, col, InkMat.Wood, 1);
    }
  }
}

export function* buildStanding(out: ChunkedMesh, l: RoomLayout, s: Site, theme: VwTheme, field: DuneField | null, detail: number): Steps {
  const built = isBuilt(theme);
  if (built) {
    yield* mass(out, l, s, theme, theme === 'archiv' ? -5 : -0.4);
    yield* bays(out, l, s, theme);
    if (theme === 'stadt') yield* roofs(out, l, s);
  }
  // what the layout itself put on the mass keeps its place
  const clear: [number, number, number][] = l.props.filter((p) => l.tiles[Math.floor(p.y) * l.w + Math.floor(p.x)] === Tile.Wall).map((p) => [p.x, p.y, 1.1]);
  if (field) yield* scatter(out, l, s, theme, field, detail, clear);
  if (theme === 'archiv') {
    yield* depths(out, l, s);
    works(out, l);
  }
  rails(out, l);
  decks(out, l);
}
