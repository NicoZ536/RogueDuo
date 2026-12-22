/** Builds the standing part of a room from its Site: wall mass, bays, piers, bridge decks, the town in the lake. */
import { Color } from 'three';
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import type { Steps } from '../../../core/steps';
import { InkMat } from '../../../ink/glsl';
import type { ChunkedMesh } from '../../ink/chunks';
import { plateOutlines } from '../../ink/terrain';
import { propVisuals, registerPropVisual } from '../../props';
import { hash } from '../fluesterwald/growth';
import { VR } from './palette';
import type { VrArena, VrTheme } from './palette';
import { STUMP, bayRuns, ramparts } from './ramparts';
import { bridges, corners, plateTiles, shade, wallRuns } from './site';
import type { Edge, Site } from './site';
import { B, stone } from './stone';
import type { P } from './stone';
import { LAKE } from './town';
import { FILL, HEDGE_TOP, WALL_HEIGHT, WALL_VARIANTS, wallId } from './walls';
import type { WallClass } from './walls';

const CLS: readonly WallClass[] = ['low', 'low', 'mid', 'full'];
const YAW = { s: 0, e: Math.PI / 2, w: -Math.PI / 2, n: Math.PI } as const;
function place(out: ChunkedMesh, id: string, variant: number, x: number, y: number, z: number, yaw: number, scale: number, tint = 1, tall = false, stump?: number): void {
  const geo = propVisuals.geometry(id, propVisuals.variantOf(propVisuals.resolve(id), variant));
  if (geo) out.add(geo, x, y, z, yaw, scale, scale, tint, tall, stump);
}

/**
 * Wall height above a cell (0 = no mass, terraces are filled up to their neighbours). On a slant the camera rule gives
 * every other tile another class; single tiles would stand there as loose blocks, so small groups sink to the height
 * of the lower wall beside them (never rise: a wall must not grow in front of the floor).
 */
export function massHeight(l: RoomLayout, s: Site, theme: VrTheme): Float32Array {
  const { w, h } = s;
  const cls = new Uint8Array(w * h);
  for (let i = 0; i < cls.length; i++) cls[i] = s.terrace[i] ? Math.min(3, shade(l, i % w, Math.floor(i / w))) : (s.wall[i] as number);
  const group: number[] = [];
  for (let pass = 0; pass < 2; pass++) {
    const seen = new Uint8Array(cls.length);
    for (let i0 = 0; i0 < cls.length; i0++) {
      const c = cls[i0] as number;
      if (c < 2 || seen[i0]) continue;
      group.length = 0;
      group.push(i0);
      seen[i0] = 1;
      let lower = 0;
      for (let k = 0; k < group.length; k++) {
        const i = group[k] as number;
        const x = i % w;
        const y = (i - x) / w;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          if (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h) continue;
          const o = i + dy * w + dx;
          const n = cls[o] as number;
          if (n === c && !seen[o]) {
            seen[o] = 1;
            group.push(o);
          } else if (n > 0 && n < c) lower = Math.max(lower, n);
        }
      }
      if (lower > 0 && group.length <= 3) for (const i of group) cls[i] = lower;
    }
  }
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) if (cls[i]) out[i] = WALL_HEIGHT[theme][CLS[cls[i] as number] as WallClass];
  return out;
}

/** What grows on the crowns: hedge on the garden walls, a tuft of weed or a shell on the low ones. */
function* growth(out: ChunkedMesh, l: RoomLayout, s: Site, theme: VrTheme, H: Float32Array): Steps {
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; x++) {
      const h = H[y * s.w + x] as number;
      if (h === 0) continue;
      const seed = x * 71 + y * 37 + l.seed;
      const t = 0.86 + hash(seed) * 0.22;
      if (theme === 'gaerten' && h > 1) place(out, HEDGE_TOP, Math.floor(hash(seed + 5) * 4), x + 0.5, h - 0.06, y + 0.5, hash(seed + 7) * 6.28, 1.05, t, true, STUMP);
      else if (h <= 1 && hash(seed + 11) < 0.16) place(out, FILL, Math.floor(hash(seed + 13) * 3), x + 0.5, h - 0.04, y + 0.5, hash(seed + 17) * 6.28, 0.9, t);
    }
    yield;
  }
}

function* bays(out: ChunkedMesh, l: RoomLayout, s: Site, theme: VrTheme, runs: readonly [Edge, number, number][]): Steps {
  let n = l.seed % 97;
  for (const [r, from, len] of runs) {
    const cls = CLS[r.cls] as WallClass;
    let k = from;
    while (k < from + len) {
      const left = from + len - k;
      let w = left >= 3 ? (left === 4 ? 2 : 3) : left;
      if (k === from && len > 6 && hash(n + 3) < 0.4) w = 2;
      const v = Math.floor(hash(n * 7 + r.x * 3 + r.y * 5) * WALL_VARIANTS);
      const c = k + w / 2;
      const id = wallId(theme, cls, w);
      const tone = 0.94 + hash(n * 3) * 0.12;
      if (r.face === 's') place(out, id, v, r.x + c, 0, r.y + 1, YAW.s, 1, tone, true, STUMP);
      else if (r.face === 'e') place(out, id, v, r.x + 1, 0, r.y + c, YAW.e, 1, tone, true, STUMP);
      else place(out, id, v, r.x, 0, r.y + c, YAW.w, 1, tone, true, STUMP);
      n++;
      k += w;
    }
    yield;
  }
  // a pier with its ornament stands where two long fronts of a tall wall meet, never on the steps of a slant
  const kept: number[] = [];
  const solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < s.w && y < s.h && ((s.wall[y * s.w + x] as number) > 0 || s.terrace[y * s.w + x] === 1);
  for (const [x, y, c] of corners(l, s)) {
    if (c < 2) continue;
    n++;
    // the cell of the mass at this corner; both fronts have to run on from it
    const dx = solid(x - 1, y - 1) || solid(x - 1, y) ? -1 : 1;
    const dy = solid(x - 1, y - 1) || solid(x, y - 1) ? -1 : 1;
    let long = true;
    for (let k = 0; k < 3 && long; k++) {
      const cx = dx < 0 ? x - 1 - k : x + k;
      const cy = dy < 0 ? y - 1 - k : y + k;
      long = solid(cx, dy < 0 ? y - 1 : y) && !solid(cx, dy < 0 ? y : y - 1) && solid(dx < 0 ? x - 1 : x, cy) && !solid(dx < 0 ? x : x - 1, cy);
    }
    if (!long) continue;
    for (let i = 0; i < kept.length && long; i += 2) long = Math.hypot(x - (kept[i] as number), y - (kept[i + 1] as number)) >= 3.2;
    if (!long) continue;
    kept.push(x, y);
    place(out, wallId(theme, CLS[c] as WallClass, 0), n % 2, x + dx * 0.24, 0, y + dy * 0.24, Math.floor(hash(n) * 4) * (Math.PI / 2), 1, 1, true, STUMP);
  }
}

/**
 * Quay walls: wherever the floor ends at deep water, two courses of stone go down along the built outline of the
 * plate (ground/contour.ts), dry and pale above, dark with weed where the water stands.
 */
function* quays(out: ChunkedMesh, l: RoomLayout, s: Site): Steps {
  const dry = new Color(VR.limeLight);
  const wet = new Color(VR.limeWet);
  const sea = (x: number, y: number): boolean => {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (cx < 0 || cy < 0 || cx >= s.w || cy >= s.h) return false;
    const i = cy * s.w + cx;
    return s.raft[i] === 1 || l.tiles[i] === Tile.Pit;
  };
  let n = l.seed % 89;
  for (const p of plateOutlines({ ...l, tiles: plateTiles(l, s) }, true)) {
    for (let i = 0; i < p.length; i += 2) {
      const ax = p[i] as number;
      const ay = p[i + 1] as number;
      const bx = p[(i + 2) % p.length] as number;
      const by = p[(i + 3) % p.length] as number;
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 0.02) continue;
      const nx = (by - ay) / len;
      const ny = -(bx - ax) / len;
      const mx = (ax + bx) / 2;
      const my = (ay + by) / 2;
      if (!sea(mx + nx * 0.2, my + ny * 0.2) && !sea(mx + nx * 0.6, my + ny * 0.6)) continue;
      const m = Math.max(1, Math.round(len / 0.8));
      for (let k = 0; k < m; k++) for (const [y1, y0, c, lip] of [[0, -0.2, dry, 0.02], [-0.2, -0.9, wet, 0.07]] as const) {
        const t0 = k / m;
        const t1 = (k + 1) / m;
        const x0 = ax + (bx - ax) * t0 + nx * lip;
        const z0 = ay + (by - ay) * t0 + ny * lip;
        const x1 = ax + (bx - ax) * t1 + nx * lip;
        const z1 = ay + (by - ay) * t1 + ny * lip;
        const q = 0.88 + hash(n++) * 0.2;
        const col = [0, 1, 2].flatMap(() => [c.r * q, c.g * q, c.b * q]);
        const nn = [nx, 0, ny, nx, 0, ny, nx, 0, ny];
        // seen from the water the outline runs from right to left
        out.tri([x1, y0, z1, x0, y0, z0, x0, y1, z0], nn, col, InkMat.Stone, 1);
        out.tri([x1, y0, z1, x0, y1, z0, x1, y1, z1], nn, col, InkMat.Stone, 1);
      }
    }
    yield;
  }
}

// ── bridges and rafts ──────────────────────────────────────────────────────────────────────────────────────

export const DECK = 'vrw_deck';
export const RAFT = 'vrw_raft';
export const RAIL = 'vrw_rail';
export const SLAB = 'vrw_slab';

/** One metre of plank way, walked along z. */
function deck(v: number): P[] {
  const out: P[] = [];
  for (let i = 0; i < 4; i++) out.push({ shape: 'rbox', bone: B, segs: 0, size: [1.02 + hash(v * 9 + i) * 0.03, 0.09, 0.225], pos: [(hash(v + i * 3) - 0.5) * 0.04, 0.02 + (hash(v * 5 + i) - 0.5) * 0.02, -0.375 + i * 0.25], rot: [0, (hash(v * 3 + i) - 0.5) * 3, 0], round: 0.2, color: VR.wood, shade: 0.8 + hash(v * 7 + i) * 0.4, mat: 'wood', smooth: 24 });
  for (const x of [-0.4, 0.4]) out.push({ shape: 'box', bone: B, size: [0.12, 0.16, 1.0], pos: [x, -0.1, 0], color: VR.woodDark, mat: 'wood' });
  for (let i = 0; i < 4; i++) for (const x of [-0.4, 0.4]) out.push({ shape: 'sphere', bone: B, r: 0.02, detail: 0, pos: [x, 0.075, -0.375 + i * 0.25], color: VR.bronzeLight, mat: 'metal' });
  return out;
}

/** Side of a plank way: bronze-shod beam with a low post. */
function deckSide(v: number): P[] {
  return [
    { shape: 'rbox', bone: B, segs: 0, size: [0.15, 0.2, 1.0], pos: [0, 0.02, 0], round: 0.25, color: VR.woodDark, mat: 'wood', smooth: 24 },
    ...(v === 0 ? [
      { shape: 'lathe', bone: B, profile: [[0.09, -0.6], [0.09, 0.3], [0.12, 0.34], [0.1, 0.42], [0, 0.46]], sides: 7, color: VR.verdi, mat: 'metal' } as P,
      { shape: 'torus', bone: B, r: 0.1, tube: 0.03, segs: 9, sides: 4, pos: [0, 0.2, 0], color: VR.kelpLight, mat: 'cloth' } as P,
    ] : []),
  ];
}

/** Ferry of the drowned city: planks on bronze floats, a lamp on two of its corners. */
function raft(): P[] {
  const out: P[] = [];
  for (let i = 0; i < 9; i++) out.push({ shape: 'rbox', bone: B, segs: 0, size: [2.86 + hash(i) * 0.1, 0.1, 0.3], pos: [(hash(i * 3) - 0.5) * 0.06, 0.01, -1.28 + i * 0.32], round: 0.2, color: i === 4 ? VR.bronzeLight : VR.wood, shade: 0.82 + hash(i * 7) * 0.36, mat: 'wood', smooth: 24 });
  for (const x of [-1.42, 1.42]) out.push({ shape: 'rbox', bone: B, segs: 0, size: [0.2, 0.22, 3.0], pos: [x, 0.0, 0], round: 0.3, color: VR.verdi, mat: 'metal', smooth: 24 });
  for (const z of [-1.42, 1.42]) out.push({ shape: 'rbox', bone: B, segs: 0, size: [2.7, 0.18, 0.18], pos: [0, -0.02, z], round: 0.3, color: VR.verdiDark, mat: 'metal', smooth: 24 });
  for (const x of [-1.0, 0, 1.0]) out.push({ shape: 'loft', bone: B, path: [[x, -0.24, -1.6, 0.1], [x, -0.24, -1.2, 0.24], [x, -0.24, 1.2, 0.24], [x, -0.24, 1.6, 0.1]], sides: 8, color: VR.bronze, mat: 'metal' });
  // corner posts; two carry sunglass lamps
  for (const [i, x, z] of [[0, -1.36, -1.36], [1, 1.36, -1.36], [2, 1.36, 1.36], [3, -1.36, 1.36]] as const) {
    const lamp = i === 0 || i === 2;
    out.push({ shape: 'lathe', bone: B, profile: [[0.13, 0], [0.09, 0.12], [0.06, 0.2], [0.05, lamp ? 0.9 : 0.42], [0.09, lamp ? 0.94 : 0.46], [0, lamp ? 0.98 : 0.52]], sides: 8, pos: [x, 0.08, z], color: VR.bronze, mat: 'metal' });
    if (!lamp) continue;
    out.push({ shape: 'crystal', bone: B, r: 0.1, h: 0.26, sides: 6, pos: [x, 1.0, z], color: VR.glass, emissive: 0.85 }, { shape: 'torus', bone: B, r: 0.13, tube: 0.02, segs: 10, sides: 3, pos: [x, 1.15, z], color: VR.bronzeLight, mat: 'metal' });
    out.push({ shape: 'cone', bone: B, r: 0.14, h: 0.12, sides: 6, pos: [x, 1.26, z], color: VR.verdi, mat: 'metal' });
  }
  // wave crest of Elar in the middle
  out.push({ shape: 'torus', bone: B, r: 0.46, tube: 0.03, segs: 20, sides: 4, pos: [0, 0.065, 0], color: VR.crest, mat: 'metal' });
  for (const k of [-0.16, 0.06]) out.push({ shape: 'loft', bone: B, path: [[-0.32, 0.07, k, 0.018], [-0.16, 0.07, k + 0.12, 0.026], [0, 0.07, k, 0.026], [0.16, 0.07, k + 0.12, 0.026], [0.32, 0.07, k, 0.018]], sides: 4, subdiv: 1, color: VR.crest, mat: 'metal' });
  return out;
}

/** Broken-off island of the throne hall, five metres square. */
function slab(): P[] {
  const out: P[] = [stone([4.86, 0.5, 4.86], [0, -0.21, 0], 3, { color: VR.limeDark, round: 0.08 })];
  for (let i = 0; i < 5; i++) for (let k = 0; k < 5; k++) if (!(i === 4 && k === 0)) out.push(stone([0.92, 0.09, 0.92], [(i - 2) * 0.95, 0.045, (k - 2) * 0.95], i * 7 + k, { color: (i + k) % 2 === 0 ? VR.lime : VR.slate, round: 0.18 }));
  for (const s of [-1, 1]) out.push({ shape: 'rbox', bone: B, segs: 0, size: [4.96, 0.14, 0.12], pos: [0, 0.01, s * 2.44], round: 0.3, color: VR.crest, mat: 'metal' }, { shape: 'rbox', bone: B, segs: 0, size: [0.12, 0.14, 4.96], pos: [s * 2.44, 0.01, 0], round: 0.3, color: VR.crest, mat: 'metal' });
  return out;
}

function decks(out: ChunkedMesh, l: RoomLayout, s: Site): void {
  for (const b of bridges(l)) {
    const inside = new Set(b.cells);
    // rails of a raft are not a bridge
    if (b.cells.every((i) => s.raft[i]) && !b.deep) continue;
    for (const i of b.cells) {
      const x = (i % s.w) + 0.5;
      const y = Math.floor(i / s.w) + 0.5;
      if (railAt(l, x, y)) continue;
      const v = Math.floor(hash(i * 3) * 4);
      place(out, DECK, v, x, 0, y, b.alongX ? Math.PI / 2 : 0, 1, 0.94 + hash(i) * 0.12);
      for (const k of [-1, 1]) {
        const o = b.alongX ? k * s.w : k;
        if (inside.has(i + o)) continue;
        place(out, DECK, 4 + ((i % s.w) + Math.floor(i / s.w)) % 2, x + (b.alongX ? 0 : k * 0.5), 0, y + (b.alongX ? k * 0.5 : 0), b.alongX ? Math.PI / 2 : 0, 1);
      }
    }
  }
}

/** Bronze rails the rafts hang on, just under the surface, with a buffer at each end. */
function rails(out: ChunkedMesh, l: RoomLayout, s: Site): void {
  for (const hz of l.hazards) {
    if (hz.def !== 'hz_moving_platform') continue;
    const c = Math.round(Math.cos(hz.dir ?? 0));
    const d = Math.round(Math.sin(hz.dir ?? 0));
    const len = hz.h ?? 0;
    for (let k = -hz.r + 0.5; k < len + hz.r; k++) for (const v of [-0.7, 0.7]) {
      const x = hz.x + c * k - d * v * hz.r;
      const y = hz.y + d * k + c * v * hz.r;
      if (s.raft[Math.floor(y) * s.w + Math.floor(x)]) place(out, RAIL, 0, x, -0.31, y, c !== 0 ? Math.PI / 2 : 0, 1);
    }
  }
}

function railAt(l: RoomLayout, x: number, y: number): boolean {
  for (const hz of l.hazards) {
    if (hz.def !== 'hz_moving_platform') continue;
    const c = Math.cos(hz.dir ?? 0);
    const d = Math.sin(hz.dir ?? 0);
    const len = hz.h ?? 0;
    const u = (x - hz.x) * c + (y - hz.y) * d;
    const v = -(x - hz.x) * d + (y - hz.y) * c;
    if (u > -hz.r && u < len + hz.r && Math.abs(v) < hz.r) return true;
  }
  return false;
}

// ── the town around the room ───────────────────────────────────────────────────────────────────────────────

interface Pick { id: string; h: number; r: number; w: number; sink: number }
const T = (id: string, h: number, r: number, w: number, sink = 0): Pick => ({ id, h, r, w, sink });
const LOW = T(LAKE.low, 0.7, 1.7, 5);
const TOWN: Record<VrTheme, readonly Pick[]> = {
  schleusen: [T(LAKE.lock, 7, 2.2, 3), T(LAKE.tower, 7.5, 1.8, 2), T(LAKE.house, 3, 2.6, 4), T(LAKE.reef, 2, 1.7, 1)],
  gassen: [T(LAKE.house, 3, 2.5, 8), T(LAKE.tower, 7.5, 1.7, 2)],
  gaerten: [T(LAKE.ribs, 4, 2.9, 3), T(LAKE.reef, 2.4, 1.7, 5), T(LAKE.tower, 7.5, 1.8, 1), T(LAKE.house, 3, 2.6, 1)],
  kanal: [T(LAKE.boilers, 5, 2.4, 4), T(LAKE.lock, 7, 2.2, 2), T(LAKE.house, 3, 2.6, 1)],
  thron: [T(LAKE.tower, 7.5, 1.8, 3), T(LAKE.ribs, 4, 2.9, 3), T(LAKE.house, 3, 2.6, 2)],
};
const REACH = 13;

function* town(out: ChunkedMesh, l: RoomLayout, s: Site, theme: VrTheme, arena: VrArena, detail: number): Steps {
  const { w, h } = s;
  const free = (x: number, y: number, r: number): boolean => {
    for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
      if (dx * dx + dy * dy > r * r) continue;
      const cx = Math.floor(x + dx);
      const cy = Math.floor(y + dy);
      if (cx >= 0 && cy >= 0 && cx < w && cy < h && !s.lake[cy * w + cx]) return false;
    }
    return true;
  };
  /** Metres north of a point until walkable ground (the pitched view hides 0.7 m per metre of height). */
  const gapNorth = (x: number, y: number, r: number): number => {
    let best = 99;
    for (let dx = -r; dx <= r; dx++) {
      const cx = Math.floor(x + dx);
      if (cx < 0 || cx >= w) continue;
      for (let cy = Math.min(h - 1, Math.floor(y)); cy >= 0; cy--) {
        const i = cy * w + cx;
        if (s.lake[i] || s.wall[i] || s.terrace[i]) continue;
        best = Math.min(best, y - cy);
        break;
      }
    }
    return best;
  };
  const placed: [number, number, number][] = [];
  const clear = (x: number, y: number, r: number): boolean => placed.every(([px, py, pr]) => Math.hypot(px - x, py - y) > pr + r);
  let n = (l.seed % 991) * 13;
  const rnd = (): number => hash(n++ * 1.37 + 11);
  // the drowned king looks into the largest northern bay
  if (theme === 'schleusen' || theme === 'thron' || arena) {
    let best: [number, number] | null = null;
    let score = 1e9;
    for (let y = -8; y < h * 0.4; y++) for (let x = 3; x < w - 3; x += 1) {
      if (!free(x, y, 2.3) || gapNorth(x, y, 2) < 5) continue;
      const d = Math.abs(x - w * (0.35 + rnd() * 0.06)) + Math.abs(y + 1.2) * 1.4;
      if (d < score) {
        score = d;
        best = [x, y];
      }
    }
    if (best) {
      placed.push([best[0], best[1], 2.4]);
      place(out, LAKE.colossus, 0, best[0], -0.34, best[1], (rnd() - 0.5) * 0.5, 1.25, 1);
      yield;
    }
  }
  const set = TOWN[theme];
  let total = 0;
  for (const p of set) total += p.w;
  const tries = Math.round(900 * Math.max(0.5, detail));
  for (let i = 0; i < tries; i++) {
    const x = -REACH + rnd() * (w + REACH * 2);
    const y = -REACH + rnd() * (h + REACH * 1.5);
    let k = rnd() * total;
    let p = set[0] as Pick;
    for (const c of set) {
      k -= c.w;
      if (k <= 0) {
        p = c;
        break;
      }
    }
    const gap = gapNorth(x, y, 2);
    if (gap < p.h * 0.75 + p.r * 0.5) p = LOW;
    if (gap < 1.6 + p.r * 0.4) continue;
    const scale = 0.88 + rnd() * 0.24;
    if (!free(x, y, p.r * scale * 0.92) || !clear(x, y, p.r * scale * (p === LOW ? 1.5 : 1.02))) continue;
    placed.push([x, y, p.r * scale * (p === LOW ? 1.5 : 1.02)]);
    const turn = p.id === LAKE.tower || p.id === LAKE.lock || p.id === LAKE.boilers ? (rnd() - 0.5) * 0.8 : theme === 'gassen' ? Math.round(rnd()) * (Math.PI / 2) + (rnd() - 0.5) * 0.24 : rnd() * Math.PI * 2;
    place(out, p.id, Math.floor(rnd() * 8), x, -0.34 - rnd() * (p === LOW ? 0.1 : 0.5), y, turn, scale, 0.86 + rnd() * 0.14);
    if (i % 24 === 0) yield;
  }
  // blocks inside the room carry a house, a reef or a boiler of their own
  for (let y = 1; y < h - 2; y++) for (let x = 1; x < w - 2; x++) {
    if (!s.terrace[y * w + x]) continue;
    let ok = true;
    for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) {
      const i = (y + dy) * w + x + dx;
      if (!s.terrace[i] && !s.wall[i]) ok = false;
    }
    const px = x + 0.5;
    const py = y + 0.5;
    if (!ok || !clear(px, py, 1.9)) continue;
    const base = WALL_HEIGHT[theme][CLS[Math.min(3, shade(l, x, y))] as WallClass];
    const gap = gapNorth(px, py, 2);
    if (gap < base * 0.7 + 1.8) continue;
    placed.push([px, py, 1.9]);
    if (theme === 'gassen') place(out, LAKE.house, x + y, px, base - 0.45, py, 0, 0.82, 1, true, STUMP);
    else if (theme === 'gaerten') place(out, LAKE.reef, x + y, px, base - 0.2, py, x, 0.8, 1, true, STUMP);
    else if (theme === 'kanal') place(out, LAKE.boilers, x + y, px, base - 0.3, py, 0, 0.62, 1, true, STUMP);
    else place(out, theme === 'thron' ? 'vr_statue_coral' : 'vr_bronze_statue', x + y, px, base - 0.06, py, 0, 1.05, 1, true, STUMP);
    yield;
  }
}

export function* buildMasonry(out: ChunkedMesh, l: RoomLayout, s: Site, theme: VrTheme, arena: VrArena, detail: number): Steps {
  const H = massHeight(l, s, theme);
  const runs = bayRuns(wallRuns(l, s));
  yield* ramparts(out, l, s, theme, H, runs);
  yield* bays(out, l, s, theme, runs);
  yield* growth(out, l, s, theme, H);
  yield* quays(out, l, s);
  decks(out, l, s);
  rails(out, l, s);
  yield* town(out, l, s, theme, arena, detail);
}

let done = false;
export function registerMasonry(): void {
  if (done) return;
  done = true;
  registerPropVisual(DECK, { variants: 6, castShadow: false, height: 0.4, parts: (v) => (v < 4 ? deck(v) : deckSide(v - 4)) });
  registerPropVisual(RAFT, { castShadow: false, height: 1.2, parts: raft });
  registerPropVisual(SLAB, { castShadow: false, height: 0.2, parts: slab });
  registerPropVisual(RAIL, { castShadow: false, height: 0.1, parts: () => [{ shape: 'rbox', bone: B, segs: 0, size: [0.1, 0.12, 1.02], pos: [0, 0, 0], round: 0.3, color: VR.bronzeLight, mat: 'metal' }, stone([0.3, 0.1, 0.2], [0, -0.08, 0.2], 3, { color: VR.bronzeDark, mat: 'metal' })] });
}
