/** Builds the standing part of a room from its Site: wall mass, bays, piers, bridge decks, the town in the lake. */
import { Color } from 'three';
import type { RoomLayout } from '../../../../sim/api';
import type { Steps } from '../../../core/steps';
import { InkMat } from '../../../ink/glsl';
import type { ChunkedMesh } from '../../ink/chunks';
import { propVisuals, registerPropVisual } from '../../props';
import { hash } from '../fluesterwald/growth';
import { VR } from './palette';
import type { VrArena, VrTheme } from './palette';
import { bridges, corners, shade, wallRuns } from './site';
import type { Site } from './site';
import { B, stone } from './stone';
import type { P } from './stone';
import { LAKE } from './town';
import { HEDGE_TOP, WALL_HEIGHT, WALL_VARIANTS, wallId } from './walls';
import type { WallClass } from './walls';

const CLS: readonly WallClass[] = ['low', 'low', 'mid', 'full'];
const YAW = { s: 0, e: Math.PI / 2, w: -Math.PI / 2, n: Math.PI } as const;
/** Colour of the wall crown and of the bare mass, per theme. */
const MASS: Record<VrTheme, readonly [number, number, number]> = {
  schleusen: [0xa6a294, 0x66706e, 1],
  gassen: [0x51606c, 0x626a68, 1],
  gaerten: [0xa8a18c, 0x5a665a, 0],
  kanal: [0x59665f, 0x3f4844, 2],
  thron: [0x7f8c90, 0x5a6870, 1],
};
export const MASS_FOOT = -0.9;

function place(out: ChunkedMesh, id: string, variant: number, x: number, y: number, z: number, yaw: number, scale: number, tint = 1, tall = false, stump?: number): void {
  const geo = propVisuals.geometry(id, propVisuals.variantOf(propVisuals.resolve(id), variant));
  if (geo) out.add(geo, x, y, z, yaw, scale, scale, tint, tall, stump);
}

/** What stays of high walls and of what stands on them where they would hide the fight (ink/glsl.ts, INK_CUT). */
const STUMP = 0.6;

/** Wall height above a cell (0 = no mass, terraces are filled up to their neighbours). */
export function massHeight(l: RoomLayout, s: Site, theme: VrTheme): Float32Array {
  const out = new Float32Array(s.w * s.h);
  for (let i = 0; i < out.length; i++) {
    let c = s.wall[i] as number;
    if (s.terrace[i]) c = Math.min(3, shade(l, i % s.w, Math.floor(i / s.w)));
    if (c > 0) out[i] = WALL_HEIGHT[theme][CLS[c] as WallClass];
  }
  return out;
}

function* mass(out: ChunkedMesh, l: RoomLayout, s: Site, theme: VrTheme): Steps {
  const [topC, sideC, kind] = MASS[theme];
  const H = massHeight(l, s, theme);
  const top = new Color(topC);
  const side = new Color(sideC);
  const matTop = kind === 2 ? InkMat.Metal : InkMat.Stone;
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= s.w || y >= s.h ? 0 : (H[y * s.w + x] as number));
  const col = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const put = (a: number[], b: number[], c: number[], d: number[], n: number[], base: Color, k0: number, k1: number, mat: number, stump?: number): void => {
    const nn = [...n, ...n, ...n];
    const set = (i: number, k: number): void => {
      col[i * 3] = base.r * k;
      col[i * 3 + 1] = base.g * k;
      col[i * 3 + 2] = base.b * k;
    };
    set(0, k0);
    set(1, k0);
    set(2, k1);
    out.tri([...a, ...b, ...c], nn, col, mat, 1, stump);
    set(0, k0);
    set(1, k1);
    set(2, k1);
    out.tri([...a, ...c, ...d], nn, col, mat, 1, stump);
  };
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; x++) {
      const h = at(x, y);
      if (h === 0) continue;
      const seed = x * 71 + y * 37 + l.seed;
      const t = 0.86 + hash(seed) * 0.22;
      const y0 = h - 0.04;
      const cut = h > 1 ? STUMP : undefined;
      // slabs of the crown: two per cell, drawn apart by a dark joint
      const g = 0.025;
      const m = 0.35 + hash(seed + 1) * 0.3;
      const tiled = theme === 'gassen' && h > 1;
      // (deep enough that it stays below the slabs when a high wall is pressed down to its stump)
      const bed = y0 - (cut === undefined ? 0.05 : 0.4);
      put([x, bed, y + 1], [x + 1, bed, y + 1], [x + 1, bed, y], [x, bed, y], [0, 1, 0], side, 0.5, 0.5, InkMat.Stone, cut);
      if (theme === 'gaerten' && h > 1) {
        place(out, HEDGE_TOP, Math.floor(hash(seed + 5) * 4), x + 0.5, h - 0.06, y + 0.5, hash(seed + 7) * 6.28, 1.05, t, true, STUMP);
      } else if (tiled) {
        // flat roofs of the town: rows of slates, each lifted a little over the next
        for (let r = 0; r < 3; r++) {
          const z0 = y + r / 3;
          const sx = r % 2 === 0 ? 0 : 0.25;
          for (const [a, b] of [[sx, sx + 0.48], [sx + 0.5, sx + 0.98]] as const) {
            const k = 0.74 + hash(seed + r * 5 + a * 33) * 0.44;
            put([x + a, y0 + 0.02, z0 + 0.35], [x + b, y0 + 0.02, z0 + 0.35], [x + b, y0 - 0.04, z0], [x + a, y0 - 0.04, z0], [0, 0.98, 0.17], top, k, k * 0.72, InkMat.Stone, cut);
          }
        }
      } else for (const [a, b] of [[g, m - g], [m + g, 1 - g]] as const) {
        const dy = (hash(seed + a * 40) - 0.5) * 0.05;
        put([x + a, y0 + dy, y + 1 - g], [x + b, y0 + dy, y + 1 - g], [x + b, y0 + dy, y + g], [x + a, y0 + dy, y + g], [0, 1, 0], top, t * (0.92 + hash(seed + a * 9) * 0.16), t * 0.94, matTop, cut);
      }
      // bare flanks wherever the neighbour is lower
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
        const o = at(x + dx, y + dy);
        if (o >= h - 0.01) continue;
        const foot = o > 0 ? o - 0.05 : MASS_FOOT;
        const ax = dx === 0 ? (dy > 0 ? x : x + 1) : dx > 0 ? x + 1 : x;
        const az = dx === 0 ? (dy > 0 ? y + 1 : y) : dx > 0 ? y + 1 : y;
        const bx = dx === 0 ? (dy > 0 ? x + 1 : x) : ax;
        const bz = dx === 0 ? az : dx > 0 ? y : y + 1;
        put([ax, foot, az], [bx, foot, bz], [bx, h, bz], [ax, h, az], [dx, 0, dy], side, 0.62, 1, kind === 2 ? InkMat.Metal : InkMat.Stone, cut);
      }
    }
    yield;
  }
}

function* bays(out: ChunkedMesh, l: RoomLayout, s: Site, theme: VrTheme): Steps {
  let n = l.seed % 97;
  for (const r of wallRuns(l, s)) {
    // the far side of tall walls is never seen
    if (r.face === 'n' && r.cls > 1) continue;
    const cls = CLS[r.cls] as WallClass;
    let k = 0;
    let first = true;
    while (k < r.len) {
      const left = r.len - k;
      let w = left >= 3 ? (left === 4 ? 2 : 3) : left;
      if (first && r.len > 6 && hash(n + 3) < 0.4) w = 2;
      first = false;
      const v = Math.floor(hash(n * 7 + r.x * 3 + r.y * 5) * WALL_VARIANTS);
      const c = k + w / 2;
      const id = wallId(theme, cls, w);
      const tone = 0.94 + hash(n * 3) * 0.12;
      if (r.face === 's') place(out, id, v, r.x + c, 0, r.y + 1, YAW.s, 1, tone, r.cls > 1, STUMP);
      else if (r.face === 'n') place(out, id, v, r.x + c, 0, r.y, YAW.n, 1, tone);
      else if (r.face === 'e') place(out, id, v, r.x + 1, 0, r.y + c, YAW.e, 1, tone, r.cls > 1, STUMP);
      else place(out, id, v, r.x, 0, r.y + c, YAW.w, 1, tone, r.cls > 1, STUMP);
      n++;
      k += w;
    }
    yield;
  }
  for (const [x, y, c] of corners(l, s)) {
    n++;
    place(out, wallId(theme, CLS[c] as WallClass, 0), n, x, 0, y, Math.floor(hash(n) * 4) * (Math.PI / 2), 1, 1, c > 1, STUMP);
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
  yield* mass(out, l, s, theme);
  yield* bays(out, l, s, theme);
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
