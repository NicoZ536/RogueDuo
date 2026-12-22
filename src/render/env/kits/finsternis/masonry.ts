/** Builds the standing part of a room from its Site: wall mass, bays, cliffs, walkways, and Auren beyond the walls. */
import { Color } from 'three';
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import type { Steps } from '../../../core/steps';
import { InkMat } from '../../../ink/glsl';
import type { ChunkedMesh } from '../../ink/chunks';
import { plateOutlines } from '../../ink/terrain';
import { propVisuals, registerPropVisual } from '../../props';
import { depthOf } from './liquid';
import { FI } from './palette';
import type { FiArena, FiTheme } from './palette';
import { B, bone, box, candle, hash, head, plank, rib, st } from './pieces';
import type { P } from './pieces';
import { bonePile } from './propsBone';
import { corners, plateTiles, shade, wallRuns } from './site';
import type { Site } from './site';
import { FAR } from './town';
import { WALL_HEIGHT, WALL_VARIANTS, wallId } from './walls';
import type { WallClass } from './walls';

const CLS: readonly WallClass[] = ['low', 'low', 'mid', 'full'];
const YAW = { s: 0, e: Math.PI / 2, w: -Math.PI / 2, n: Math.PI } as const;
/** What stays of high walls where they would hide the fight (ink/glsl.ts, INK_CUT). */
const STUMP = 0.6;
const FOOT = -1.2;
/** [crown, flank, flank material, crown pattern]. */
const MASS: Record<FiTheme, readonly [number, number, number, 'slate' | 'slab' | 'plank' | 'rubble']> = {
  gassen: [FI.slate, FI.plasterDark, InkMat.Stone, 'slate'],
  richthof: [FI.wood, FI.woodDark, InkMat.Wood, 'plank'],
  knochenfeld: [FI.boneMid, FI.boneDark, InkMat.Bone, 'rubble'],
  sonnenhof: [FI.stone, FI.stoneDark, InkMat.Stone, 'slab'],
  schwelle: [FI.marble, FI.marbleDark, InkMat.Stone, 'slab'],
};

export function place(out: ChunkedMesh, id: string, variant: number, x: number, y: number, z: number, yaw: number, scale: number, tint = 1, tall = false, stump?: number): void {
  const geo = propVisuals.geometry(id, propVisuals.variantOf(propVisuals.resolve(id), variant));
  if (geo) out.add(geo, x, y, z, yaw, scale, scale, tint, tall, stump);
}

type Quad = (a: number[], b: number[], c: number[], d: number[], n: number[], base: Color, k0: number, k1: number, mat: number, stump?: number) => void;
/** Flat quad a b c d (counter-clockwise from its front), a b in tone k0, c d in tone k1. */
function quads(out: ChunkedMesh): Quad {
  const col = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const set = (i: number, c: Color, k: number): void => {
    col[i * 3] = c.r * k;
    col[i * 3 + 1] = c.g * k;
    col[i * 3 + 2] = c.b * k;
  };
  return (a, b, c, d, n, base, k0, k1, mat, stump) => {
    const nn = [...n, ...n, ...n];
    set(0, base, k0);
    set(1, base, k0);
    set(2, base, k1);
    out.tri([...a, ...b, ...c], nn, col, mat, 1, stump);
    set(1, base, k1);
    out.tri([...a, ...c, ...d], nn, col, mat, 1, stump);
  };
}

function* mass(out: ChunkedMesh, l: RoomLayout, s: Site, theme: FiTheme): Steps {
  const [topC, sideC, mat, kind] = MASS[theme];
  const top = new Color(topC);
  const side = new Color(sideC);
  const put = quads(out);
  const H = new Float32Array(s.w * s.h);
  for (let i = 0; i < H.length; i++) {
    let c = s.wall[i] as number;
    if (s.terrace[i]) c = s.block[i] ? 1 : Math.min(3, shade(l, i % s.w, Math.floor(i / s.w)));
    if (c > 0) H[i] = WALL_HEIGHT[theme][CLS[c] as WallClass];
  }
  for (let i = H.length - 1 - s.w; i >= 0; i--) if ((H[i] as number) > 0 && (H[i + s.w] as number) > 0) H[i] = Math.min(H[i] as number, H[i + s.w] as number);
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= s.w || y >= s.h ? 0 : (H[y * s.w + x] as number));
  const lay = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, k: number, m: number, cut?: number): void => put([x0, y1, z1], [x1, y1, z1], [x1, y0, z0], [x0, y0, z0], [0, 1, 0], top, k, k * 0.86, m, cut);
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; x++) {
      const h = at(x, y);
      if (h === 0) continue;
      const q = x * 71 + y * 37 + l.seed;
      const cut = h > 1 ? STUMP : undefined;
      const y0 = h - 0.05;
      const bed = y0 - 0.22;
      put([x, bed, y + 1], [x + 1, bed, y + 1], [x + 1, bed, y], [x, bed, y], [0, 1, 0], side, 0.4, 0.4, mat, cut);
      if (kind === 'slate' && h > 1) {
        for (let r = 0; r < 3; r++) {
          const z0 = y + r / 3;
          const sx = r % 2 === 0 ? 0 : 0.25;
          for (const o of [sx, sx + 0.5]) {
            const k = 0.72 + hash(q + r * 5 + o * 33) * 0.5;
            lay(x + o, z0, x + Math.min(1, o + 0.48), z0 + 0.35, y0 - 0.05, y0 + 0.03, k, InkMat.Stone, cut);
          }
        }
      } else if (kind === 'plank' && h > 1) for (let r = 0; r < 3; r++) lay(x + 0.01, y + r / 3 + 0.02, x + 0.99, y + (r + 1) / 3 - 0.01, y0, y0 + (hash(q + r) - 0.5) * 0.02, 0.76 + hash(q + r * 3) * 0.34, InkMat.Wood, cut);
      else if (kind === 'rubble') {
        // packed lime, not paving: one closed crust with a few worn stones in it
        lay(x, y, x + 1, y + 1, y0 - 0.06, y0 - 0.06, 0.56 + hash(q) * 0.1, InkMat.Bone, cut);
        for (let r = 0; r < 2; r++) {
          const cx = x + 0.22 + hash(q + r * 11) * 0.56;
          const cz = y + 0.2 + r * 0.44 + hash(q + r * 3) * 0.14;
          const e = 0.09 + hash(q + r * 5) * 0.12;
          const k = 0.78 + hash(q + r * 9) * 0.34;
          const o = hash(q + r * 7) * 0.1;
          put([cx - e, y0 - 0.02, cz + o], [cx + o, y0 + 0.02, cz + e], [cx + e, y0, cz - o], [cx - o, y0 + 0.03, cz - e], [0, 1, 0], top, k, k * 0.86, InkMat.Bone, cut);
        }
      } else {
        const g = 0.025;
        const m = 0.35 + hash(q + 1) * 0.3;
        for (const [a, b] of [[g, m - g], [m + g, 1 - g]] as const) lay(x + a, y + g, x + b, y + 1 - g, y0, y0 + (hash(q + a * 40) - 0.5) * 0.04, 0.84 + hash(q + a * 9) * 0.24, InkMat.Stone, cut);
      }
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
        const o = at(x + dx, y + dy);
        if (o >= h - 0.01) continue;
        const foot = o > 0 ? o - 0.05 : FOOT;
        const ax = dx === 0 ? (dy > 0 ? x : x + 1) : dx > 0 ? x + 1 : x;
        const az = dx === 0 ? (dy > 0 ? y + 1 : y) : dx > 0 ? y + 1 : y;
        const bx = dx === 0 ? (dy > 0 ? x + 1 : x) : ax;
        const bz = dx === 0 ? az : dx > 0 ? y : y + 1;
        put([ax, foot, az], [bx, foot, bz], [bx, h - 0.05, bz], [ax, h - 0.05, az], [dx, 0, dy], side, 0.5, 0.95, mat, cut);
      }
    }
    yield;
  }
}

function* bays(out: ChunkedMesh, l: RoomLayout, s: Site, theme: FiTheme): Steps {
  let n = l.seed % 97;
  for (const r of wallRuns(l, s)) {
    if (r.face === 'n' && r.cls > 1) continue;
    const cls = CLS[r.cls] as WallClass;
    let k = 0;
    while (k < r.len) {
      const left = r.len - k;
      const w = left >= 3 ? (left === 4 ? 2 : 3) : left;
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
  // piers only every few metres: a stepped wall in between keeps its plain corners
  const kept: number[] = [];
  for (const [x, y, c] of corners(l, s)) {
    n++;
    let near = false;
    for (let i = 0; i < kept.length && !near; i += 2) near = Math.hypot(x - (kept[i] as number), y - (kept[i + 1] as number)) < 2.4;
    if (near) continue;
    kept.push(x, y);
    place(out, wallId(theme, CLS[c] as WallClass, 0), n % 2, x, 0, y, 0, 1, 1, c > 1, STUMP);
  }
}

/** Broken edge of the floor: courses of stone that thin out and lose themselves in the dark. */
function* cliffs(out: ChunkedMesh, l: RoomLayout, s: Site, theme: FiTheme, arena: FiArena): Steps {
  const depth = depthOf(theme, arena);
  const isle = theme === 'schwelle' || arena === 'nharos';
  const lip = new Color(theme === 'knochenfeld' ? FI.boneMid : isle ? FI.stone : FI.stoneLight);
  const rock = new Color(theme === 'knochenfeld' ? FI.boneDark : isle ? FI.marble : FI.stoneDark);
  const deep = new Color(FI.void);
  const put = quads(out);
  const tiles = plateTiles(l, s);
  const sea = (x: number, y: number): boolean => {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    return cx >= 0 && cy >= 0 && cx < s.w && cy < s.h && tiles[cy * s.w + cx] === Tile.Pit;
  };
  // height, how far it leans out (+) or in (-), colour, tone below / above
  const rows: readonly (readonly [number, number, number, number, Color, number, number])[] = [
    [0.0, -0.22, 0.03, 0.03, lip, 0.86, 1.05], [-0.22, -0.62, -0.03, -0.08, rock, 0.8, 1.05], [-0.62, -1.15, -0.05, -0.2, rock, 0.5, 0.85], [-1.15, -depth, -0.2, isle ? -0.9 : -0.3, rock, 0.0, 0.42],
  ];
  let n = l.seed % 89;
  for (const p of plateOutlines({ ...l, tiles })) {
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
      // what looks north is never seen
      const hidden = ny < -0.5;
      rows.forEach(([y1, y0, o1, o0, c, k0, k1], r) => {
        if (hidden && r > 0) return;
        const m = Math.max(1, Math.round(len / (0.7 + r * 0.25)));
        for (let k = 0; k < m; k++) {
          const t0 = k / m;
          const t1 = (k + 1) / m;
          const at = (t: number, y: number, o: number): number[] => [ax + (bx - ax) * t + nx * o, y, ay + (by - ay) * t + ny * o];
          const q = 0.84 + hash(n++) * 0.28;
          const step = r === 0 ? 0 : (hash(n + 3) - 0.5) * 0.12;
          // seen from the hole the outline runs from right to left
          put(at(t1, y0, o0 + step), at(t0, y0, o0 + step), at(t0, y1, o1 + step), at(t1, y1, o1 + step), [nx, 0.2, ny], r === 3 ? deep : c, r === 3 ? 1 : k0 * q, r === 3 ? 1.6 : k1 * q, theme === 'knochenfeld' ? InkMat.Bone : InkMat.Stone);
          if (r === 3) put(at(t1, y1 - 0.5, o1 - 0.1), at(t0, y1 - 0.5, o1 - 0.1), at(t0, y1, o1 + step), at(t1, y1, o1 + step), [nx, 0.2, ny], c, 0.24 * q, k1 * q, InkMat.Stone);
        }
      });
    }
    yield;
  }
}

/** Black mirrors in the court: a coping of cut stone with a gold thread. The sun in the water is drawn by liquid.ts. */
function pools(out: ChunkedMesh, l: RoomLayout): void {
  const tiles = new Uint8Array(l.tiles.length);
  for (let i = 0; i < tiles.length; i++) tiles[i] = l.tiles[i] === Tile.Water ? Tile.Floor : Tile.Pit;
  const put = quads(out);
  const stone = new Color(FI.stoneLight);
  const dark = new Color(FI.marble);
  const gold = new Color(FI.gold);
  let n = l.seed % 71;
  for (const p of plateOutlines({ ...l, tiles })) {
    for (let i = 0; i < p.length; i += 2) {
      const [ax, ay, bx, by] = [p[i] as number, p[i + 1] as number, p[(i + 2) % p.length] as number, p[(i + 3) % p.length] as number];
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 0.02) continue;
      // points out of the water
      const nx = (by - ay) / len;
      const ny = -(bx - ax) / len;
      const m = Math.max(1, Math.round(len / 0.9));
      for (let k = 0; k < m; k++) {
        const at = (t: number, y: number, o: number): number[] => [ax + (bx - ax) * t + nx * o, y, ay + (by - ay) * t + ny * o];
        const t0 = (k + 0.015) / m;
        const t1 = (k + 0.985) / m;
        const q = 0.88 + hash(n++) * 0.2;
        put(at(t1, 0.16, 0.34), at(t0, 0.16, 0.34), at(t0, 0.17, -0.06), at(t1, 0.17, -0.06), [0, 1, 0], stone, q, q * 0.94, InkMat.Stone);
        put(at(t1, 0.176, 0.1), at(t0, 0.176, 0.1), at(t0, 0.176, 0.04), at(t1, 0.176, 0.04), [0, 1, 0], gold, 1, 1, InkMat.Metal);
        put(at(t0, 0.0, 0.36), at(t1, 0.0, 0.36), at(t1, 0.16, 0.34), at(t0, 0.16, 0.34), [nx, 0, ny], stone, 0.55, 0.9, InkMat.Stone);
        put(at(t1, 0.0, -0.06), at(t0, 0.0, -0.06), at(t0, 0.17, -0.06), at(t1, 0.17, -0.06), [-nx, 0, -ny], dark, 0.6, 1.1, InkMat.Stone);
      }
    }
  }
}

// ── walkways ───────────────────────────────────────────────────────────────────────────────────────────────

export const WAY = { ribs: 'fiw_way_ribs', light: 'fiw_way_light', side: 'fiw_way_side', inlay: 'fiw_inlay', heap: 'fiw_heap', bones: 'fiw_bones', files: 'fiw_files' } as const;
/** One metre of rib walkway, walked along z: a spine with laid bones and boards. */
const ribWay = (v: number): P[] => [
  ...[-0.38, -0.13, 0.13, 0.38].map((z, i) => (i === v % 4 ? plank([1.02, 0.08, 0.22], [0, 0.0, z], v + i, [0, (hash(v + i) - 0.5) * 6, 0], FI.woodLight) : bone([-0.52, 0.0, z], [0.52, 0.0, z + (hash(v * 3 + i) - 0.5) * 0.08], 0.085, i % 2 === 0))),
  st([0.24, 0.24, 1.02], [0, -0.16, 0], v, { color: FI.boneMid, mat: 'bone', round: 0.4 }),
  ...[-0.38, 0.38].map((x) => box([0.09, 0.1, 1.0], [x, -0.1, 0], FI.boneDark, 'bone')),
];
/** Side of the walkway: a rib that rises from below and holds a rope. */
const waySide = (v: number): P[] => [{ ...rib(1, 0.0, 0.9, 0.12, 0.07, 0, { tip: -0.16, seed: v }) }, { shape: 'loft', bone: B, path: [[-0.02, 0.62, -0.5, 0.02], [0.03, 0.52, 0, 0.02], [-0.02, 0.62, 0.5, 0.02]], sides: 4, subdiv: 1, color: FI.wood, mat: 'cloth' }];
/** What lies about everywhere in this land: a skull with two long bones, a torn rib cage. Stands in for the shared bones. */
const scatter = (v: number): P[] => v % 2 === 0
  ? [...head([-0.16, 0.1, 0.1], 0.36, 30 + v * 40, v + 3, { pitch: -20 }), bone([0.02, 0.04, 0.3], [0.52, 0.05, 0.02], 0.034), bone([0.12, 0.07, -0.02], [0.36, 0.06, 0.42], 0.032, true)]
  : [
    { shape: 'loft', bone: B, path: [[-0.4, 0.05, 0, 0.035], [0.4, 0.05, 0.06, 0.028]], sides: 4, subdiv: 0, color: FI.boneMid, mat: 'bone' },
    ...[-0.28, -0.12, 0.04, 0.2].map((x, i): P => ({ shape: 'loft', bone: B, path: [[x, 0.06, 0, 0.024], [x + 0.03, 0.2 - i * 0.02, 0.12, 0.022], [x + 0.06, 0.1, 0.32 - i * 0.03, 0.012]], sides: 4, subdiv: 0, color: i % 2 ? FI.boneMid : FI.bone, mat: 'bone' })),
    ...(v === 1 ? head([0.5, 0.1, 0.14], 0.33, -30, 8, { pitch: -30 }) : [bone([0.3, 0.04, 0.24], [0.6, 0.05, -0.12], 0.03)]),
  ];
/** Verdicts nobody has filed yet: a leaning stack, an open volume, sometimes the candle of the clerk. */
const files = (v: number): P[] => {
  const cover = [FI.cloth, FI.clothDark, 0x4a5140, 0x5a4a34, 0x3e4456];
  const out: P[] = [];
  let y = 0;
  for (let i = 0; i < 3 + (v % 3); i++) {
    const h = 0.07 + hash(v * 7 + i) * 0.05;
    const rot: [number, number, number] = [0, (hash(v * 5 + i * 3) - 0.5) * 44, 0];
    out.push(box([0.42, h, 0.32], [-0.18, y + h / 2, 0], cover[(v + i * 2) % 5] as number, 'leather', rot), box([0.4, h * 0.66, 0.325], [-0.165, y + h / 2, 0.008], 0xc6b995, 'cloth', rot));
    y += h;
  }
  if (v % 2 === 0) out.push(box([0.24, 0.05, 0.34], [0.2, 0.05, 0.04], 0xcfc3a2, 'cloth', [0, 12, 7]), box([0.24, 0.05, 0.34], [0.43, 0.05, -0.01], 0xc6b995, 'cloth', [0, 12, -7]), box([0.52, 0.03, 0.38], [0.315, 0.015, 0.015], FI.clothDark, 'leather', [0, 12, 0]));
  else out.push(...candle(0.28, 0.06, 0.2, v), ...candle(0.4, -0.08, 0.12, v + 1));
  return out;
};
/** The black sun let into the middle of a seal, radius 1. */
const inlay = (): P[] => {
  const out: P[] = [
    { shape: 'extrude', bone: B, outline: Array.from({ length: 40 }, (_, i): [number, number] => [Math.cos((i / 40) * Math.PI * 2), Math.sin((i / 40) * Math.PI * 2)]), depth: 0.012, rot: [-90, 0, 0], color: FI.void, mat: 'crystal', smooth: 0 },
    { shape: 'torus', bone: B, r: 1.02, tube: 0.05, segs: 40, sides: 4, color: FI.goldLight, mat: 'metal' },
  ];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const len = i % 2 === 0 ? 1.42 : 1.22;
    out.push({ shape: 'loft', bone: B, path: [[Math.cos(a) * 1.05, 0.006, Math.sin(a) * 1.05, 0.075, 0.008], [Math.cos(a) * len, 0.006, Math.sin(a) * len, 0.006, 0.006]], sides: 4, subdiv: 0, color: i % 2 === 0 ? FI.goldLight : FI.gold, mat: 'metal' });
  }
  return out;
};
export function inlays(out: ChunkedMesh, seals: readonly { x: number; y: number; r: number }[]): void {
  for (const q of seals) place(out, WAY.inlay, 0, q.x, 0.004, q.y, 0.13, q.r * 0.275);
}
/** Bridge of the last way: slabs of dead marble that hang in light. */
const lightWay = (v: number): P[] => [
  st([0.94, 0.12, 0.44], [(hash(v) - 0.5) * 0.06, -0.03, -0.25], v, { color: FI.stone, rot: [0, (hash(v) - 0.5) * 6, 0] }), st([0.94, 0.12, 0.44], [(hash(v + 5) - 0.5) * 0.06, -0.05, 0.25], v + 2, { color: FI.stoneLight, rot: [0, (hash(v + 3) - 0.5) * 6, 0] }),
  { shape: 'box', bone: B, size: [1.0, 0.03, 1.0], pos: [0, -0.1, 0], color: FI.corona, emissive: 0.8 },
];

function ways(out: ChunkedMesh, l: RoomLayout, s: Site, theme: FiTheme): void {
  const { w, h } = s;
  const is = (x: number, y: number, t: number): boolean => x >= 0 && y >= 0 && x < w && y < h && l.tiles[y * w + x] === t;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!is(x, y, Tile.Bridge)) continue;
    // one walks towards the ground and along the longer side
    let ex = 0;
    let ey = 0;
    for (let k = 1; k < 5; k++) {
      for (const d of [-k, k]) {
        if (is(x + d, y, Tile.Pit)) ey++;
        if (is(x, y + d, Tile.Pit)) ex++;
      }
    }
    const alongX = ex > ey;
    const id = theme === 'schwelle' ? WAY.light : WAY.ribs;
    place(out, id, x * 3 + y, x + 0.5, 0, y + 0.5, alongX ? Math.PI / 2 : 0, 1, 0.94 + hash(x + y * 9) * 0.12);
    if (theme === 'schwelle') continue;
    for (const k of [-1, 1]) if (alongX ? is(x, y + k, Tile.Pit) : is(x + k, y, Tile.Pit)) place(out, WAY.side, x + y, x + 0.5 + (alongX ? 0 : k * 0.5), 0, y + 0.5 + (alongX ? k * 0.5 : 0), alongX ? (k > 0 ? -Math.PI / 2 : Math.PI / 2) : k > 0 ? 0 : Math.PI, 1);
  }
}

// ── Auren beyond the walls ─────────────────────────────────────────────────────────────────────────────────

interface Pick { id: string; h: number; r: number; w: number; low?: boolean }
const T = (id: string, h: number, r: number, w: number, low = false): Pick => ({ id, h, r, w, low });
const TOWN: Record<FiTheme, readonly Pick[]> = {
  gassen: [T(FAR.house, 5.0, 2.7, 12), T(FAR.tower, 9.5, 2, 1), T(FAR.queue, 1.2, 2.9, 3), T(FAR.low, 0.4, 1.4, 4, true)],
  richthof: [T(FAR.shelves, 5.4, 2.5, 8), T(FAR.columns, 6, 2.6, 3), T(FAR.queue, 1.2, 2.9, 2), T(FAR.low, 0.4, 1.4, 3, true)],
  knochenfeld: [T(FAR.ribs, 4.8, 3.0, 4), T(FAR.mound, 2.4, 2.2, 8), T(FAR.low, 0.4, 1.4, 4, true)],
  sonnenhof: [T(FAR.dome, 6, 2.7, 3), T(FAR.tower, 9.5, 2, 2), T(FAR.columns, 6, 2.6, 5), T(FAR.queue, 1.2, 2.9, 1), T(FAR.low, 0.4, 1.4, 4, true)],
  schwelle: [T(FAR.isle, 0.6, 1.7, 6), T(FAR.low, 0.4, 1.4, 3, true)],
};
const REACH = 12;

function* town(out: ChunkedMesh, l: RoomLayout, s: Site, theme: FiTheme, arena: FiArena, detail: number): Steps {
  const { w, h } = s;
  const nothing = theme === 'schwelle' || arena === 'nharos';
  const blocked = (i: number): boolean => !s.lake[i] && !(nothing && l.tiles[i] === Tile.Pit);
  const free = (x: number, y: number, r: number): boolean => {
    for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
      if (dx * dx + dy * dy > r * r) continue;
      const cx = Math.floor(x + dx);
      const cy = Math.floor(y + dy);
      if (cx >= 0 && cy >= 0 && cx < w && cy < h && blocked(cy * w + cx)) return false;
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
        if (!blocked(i) || s.wall[i] || s.terrace[i]) continue;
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
  const set = TOWN[arena === 'nharos' ? 'schwelle' : theme];
  let total = 0;
  for (const p of set) total += p.w;
  const small = set[set.length - 1] as Pick;
  const tries = Math.round((nothing ? 240 : 800) * Math.max(0.5, detail));
  const base = nothing ? -1.5 : -1.1;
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
    // between the camera and the room nothing rises above the edge of the floor, however far away it is
    if (gap < 24) p = small;
    if (gap < 1.6 + p.r * 0.4) continue;
    const scale = 0.88 + rnd() * 0.24;
    // the old town stands wall to wall, everything else keeps its distance
    const r = p.r * scale * (p.id === FAR.house ? 0.86 : p.low ? 1.7 : nothing ? 2.1 : 1);
    if (!free(x, y, p.r * scale * 0.92) || !clear(x, y, r)) continue;
    placed.push([x, y, r]);
    const square = p.id === FAR.house || p.id === FAR.shelves || p.id === FAR.columns;
    const yaw = p.id === FAR.queue ? (rnd() - 0.5) * 0.5 : square ? (rnd() < 0.72 ? 0 : Math.PI / 2) + (rnd() - 0.5) * 0.12 : p.id === FAR.ribs ? (rnd() - 0.5) * 1.2 : rnd() * Math.PI * 2;
    place(out, p.id, Math.floor(rnd() * 8), x, base - (nothing ? rnd() * 1.2 : rnd() * 0.3), y, yaw, scale, nothing ? 0.8 : 0.8 + rnd() * 0.14, !p.low, STUMP);
    if (i % 24 === 0) yield;
  }
  // closed blocks inside the room carry something of their own
  if (nothing) return;
  for (let y = 1; y < h - 2; y++) for (let x = 1; x < w - 2; x++) {
    if (!s.terrace[y * w + x]) continue;
    let ok = true;
    for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) if (!s.terrace[(y + dy) * w + x + dx] && !s.wall[(y + dy) * w + x + dx]) ok = false;
    const px = x + 0.5;
    const py = y + 0.5;
    const top = WALL_HEIGHT[theme][CLS[s.block[y * w + x] ? 1 : Math.min(3, shade(l, x, y))] as WallClass];
    if (!ok || !clear(px, py, 1.8) || (!s.block[y * w + x] && gapNorth(px, py, 2) < 12)) continue;
    placed.push([px, py, 1.8]);
    if (theme === 'gassen') place(out, FAR.house, x + y, px, top - 3.0, py, 0, 0.84, 1, true, STUMP);
    else if (theme === 'knochenfeld') place(out, 'fi_bone_pile', x + y, px, top - 0.3, py, x, 1.2, 1, true, STUMP);
    else place(out, theme === 'richthof' ? 'fi_statue_headless' : 'fi_statue_sun', x + y, px, top - 0.06, py, 0, 1, 1, true, STUMP);
    yield;
  }
}

/** Low blocks in the middle of a room are used: files, candles and bones lie on them. */
function clutter(out: ChunkedMesh, l: RoomLayout, s: Site, theme: FiTheme): void {
  const top = WALL_HEIGHT[theme].low - 0.05;
  for (let i = 0; i < s.block.length; i++) {
    if (!s.block[i]) continue;
    const k = hash(i * 2.3 + l.seed * 0.7);
    const x = (i % s.w) + 0.5 + (hash(i + 1) - 0.5) * 0.3;
    const y = Math.floor(i / s.w) + 0.5 + (hash(i + 2) - 0.5) * 0.3;
    if (theme === 'richthof' && k < 0.62) place(out, WAY.files, Math.floor(k * 90), x, top, y, (hash(i + 3) - 0.5) * 1.4 + (k < 0.3 ? Math.PI / 2 : 0), 1);
    else if (theme === 'knochenfeld' && k < 0.2) place(out, WAY.heap, Math.floor(k * 90), x, top - 0.16, y, k * 40, 0.7);
    else if (k > 0.86) place(out, 'fi_candle_field', Math.floor(k * 90), x, top, y, k * 30, 0.55);
    else if (theme !== 'richthof' && k > 0.74) place(out, WAY.bones, Math.floor(k * 90), x, top, y, k * 30, 0.9);
  }
}

/** Bone pits are not empty: what was thrown in fills them. */
function heaps(out: ChunkedMesh, l: RoomLayout, s: Site): void {
  for (let y = 1; y < s.h - 1; y++) for (let x = 1; x < s.w - 1; x++) {
    const i = y * s.w + x;
    if (l.tiles[i] !== Tile.Pit) continue;
    const k = hash(i * 1.7 + l.seed);
    if (k < 0.5) place(out, WAY.heap, Math.floor(k * 90), x + 0.3 + k * 0.6, -1.6 + k * 0.6, y + 0.5, k * 40, 1.25 + k * 0.7, 0.62 + k * 0.2);
  }
}

export function* buildMasonry(out: ChunkedMesh, l: RoomLayout, s: Site, theme: FiTheme, arena: FiArena, detail: number): Steps {
  yield* mass(out, l, s, theme);
  yield* bays(out, l, s, theme);
  yield* cliffs(out, l, s, theme, arena);
  pools(out, l);
  ways(out, l, s, theme);
  clutter(out, l, s, theme);
  if (theme === 'knochenfeld') heaps(out, l, s);
  yield* town(out, l, s, theme, arena, detail);
}

let done = false;
export function registerWays(): void {
  if (done) return;
  done = true;
  registerPropVisual(WAY.ribs, { variants: 4, castShadow: false, height: 0.1, parts: ribWay });
  registerPropVisual(WAY.side, { variants: 2, castShadow: false, height: 0.9, parts: waySide });
  registerPropVisual(WAY.inlay, { castShadow: false, height: 0.1, parts: inlay });
  registerPropVisual(WAY.heap, { variants: 3, castShadow: false, height: 0.7, parts: (v) => bonePile(v + 3, true) });
  registerPropVisual(WAY.bones, { variants: 4, castShadow: false, height: 0.3, parts: scatter });
  registerPropVisual(WAY.files, { variants: 6, castShadow: false, height: 0.5, parts: files });
  registerPropVisual(WAY.light, { variants: 4, castShadow: false, height: 0.1, parts: lightWay });
}
