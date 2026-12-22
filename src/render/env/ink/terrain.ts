/**
 * Ground plate, pits and the bank: where the tile grid says "wall", the ground rises in a rocky, overgrown ledge. The bank follows a blurred field of the grid on a half-metre lattice, so the outline of a room is an
 * irregular curve instead of a staircase of squares. South of walkable ground it stays below knee height.
 */
import { BufferAttribute, BufferGeometry, Color, Mesh, ShapeUtils, Vector2 } from 'three';
import type { Texture } from 'three';
import { drainSteps } from '../../core/steps';
import type { Steps } from '../../core/steps';
import { Tile } from '../../../sim/api';
import type { RoomLayout } from '../../../sim/api';
import { InkMat } from '../../ink/glsl';
import { createGroundMaterial, getPropMaterial } from '../../models/material';
import { contains, outlines, windingOf } from '../ground/contour';
import type { Outline } from '../ground/contour';
import { TileField, isFloor, isMass } from '../ground/field';
import type { ChunkedMesh } from './chunks';

export const MARGIN = 8;
const PIT_DEPTH = 1.8;

interface Built {
  mesh: Mesh;
  disposables: { dispose(): void }[];
}

function noise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const h = (a: number, b: number): number => {
    let k = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
    k = Math.imul(k ^ (k >>> 13), 1274126177);
    return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
  };
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = h(xi, yi) + (h(xi + 1, yi) - h(xi, yi)) * sx;
  const b = h(xi, yi + 1) + (h(xi + 1, yi + 1) - h(xi, yi + 1)) * sx;
  return a + (b - a) * sy;
}

/** Tiles whose masonry / trees would hide figures from the pitched camera (walkable ground lies just north). */
export function lowTiles(layout: RoomLayout, reach = 4): Uint8Array {
  const { w, h, tiles } = layout;
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? Tile.Void : (tiles[y * w + x] as number));
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    for (let k = 1; k <= reach && !out[y * w + x]; k++) for (let dx = -1; dx <= 1; dx++) if (isFloor(at(x + dx, y - k))) out[y * w + x] = 1;
  }
  return out;
}

/**
 * Outlines of everything that is not a hole: the plate of a floor with built edges (ground/contour.ts). `walls`: the
 * edges below masonry are slanted as well (for kits whose walls stand on the same outline).
 */
export function plateOutlines(layout: RoomLayout, walls = false): Outline[] {
  const { w, h, tiles } = layout;
  return outlines(w, h, (i) => tiles[i] !== Tile.Pit, (inner, outer) => outer >= 0 && (walls || isFloor(tiles[inner] as number)));
}

/** Corners (x, y) of the triangles that fill outlines, three by three, looking up. */
export function* triangles(rims: readonly Outline[]): Generator<[number, number]> {
  const pts = (p: Outline): Vector2[] => Array.from({ length: p.length / 2 }, (_, i) => new Vector2(p[i * 2], p[i * 2 + 1]));
  const outer = rims.filter((p) => windingOf(p) > 0).sort((a, b) => windingOf(a) - windingOf(b));
  const holes = outer.map((): Outline[] => []);
  for (const p of rims) if (windingOf(p) < 0) {
    // the smallest piece of ground around it
    const k = outer.findIndex((o) => contains(o, ((p[0] as number) + (p[2] as number)) / 2, ((p[1] as number) + (p[3] as number)) / 2));
    if (k >= 0) (holes[k] as Outline[]).push(p);
  }
  for (const [k, o] of outer.entries()) {
    const own = (holes[k] as Outline[]).map(pts);
    const all = [pts(o), ...own].flat();
    for (const t of ShapeUtils.triangulateShape(pts(o), own)) {
      const [a, b, c] = t.map((i) => all[i] as Vector2) as [Vector2, Vector2, Vector2];
      // every triangle looks up
      const up = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0;
      for (const v of up ? [a, b, c] : [a, c, b]) yield [v.x, v.y];
    }
  }
}

/** `island`: the plate ends with the tile grid (no margin) — the kit draws what lies beyond. `built`: slanted edges at holes ('walls': also below masonry). */
export function buildGroundPlate(layout: RoomLayout, map: Texture, island = false, built: boolean | 'walls' = false): Built {
  const { w: W, h: H, tiles } = layout;
  const pos: number[] = [];
  const quad = (x0: number, z0: number, x1: number, z1: number): void => {
    pos.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x0, 0, z0, x1, 0, z1, x1, 0, z0);
  };
  if (built) for (const [x, z] of triangles(plateOutlines(layout, built === 'walls'))) pos.push(x, 0, z);
  else for (let ty = 0; ty < H; ty++) {
    // run-length merge along x (holes only at pits)
    let start = -1;
    for (let tx = 0; tx <= W; tx++) {
      const solid = tx < W && tiles[ty * W + tx] !== Tile.Pit;
      if (solid && start < 0) start = tx;
      if (!solid && start >= 0) {
        quad(start, ty, tx, ty + 1);
        start = -1;
      }
    }
  }
  if (!island) {
    quad(-MARGIN, -MARGIN, W + MARGIN, 0);
    quad(-MARGIN, H, W + MARGIN, H + MARGIN);
    quad(-MARGIN, 0, 0, H);
    quad(W, 0, W + MARGIN, H);
  }
  const n = pos.length / 3;
  const g = new BufferGeometry();
  const nrm = new Float32Array(n * 3);
  const fx = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    nrm[i * 3 + 1] = 1;
    fx[i * 4 + 2] = InkMat.Stone;
    fx[i * 4 + 3] = 1;
  }
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(nrm, 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  g.setAttribute('aFx', new BufferAttribute(fx, 4));
  g.computeBoundingSphere();
  const mat = createGroundMaterial({ map, w: W, h: H });
  const mesh = new Mesh(g, mat);
  mesh.receiveShadow = true;
  // last of the opaque surfaces: the expensive floor is only shaded where nothing stands on it
  mesh.renderOrder = 10;
  mesh.matrixAutoUpdate = false;
  mesh.name = 'env.ground';
  return { mesh, disposables: [g, mat] };
}

/** Colours (CSS) and depth (m) of a shaft whose bottom one can see. */
export interface PitLook {
  lip: string;
  floor: string;
  depth: number;
}

/** `island`: pits at the border of the grid are open towards the outside. `look`: a shaft with a visible bottom instead of a black hole. */
export function buildPits(layout: RoomLayout, island = false, look?: PitLook): Built | null {
  const { w: W, h: H, tiles } = layout;
  const pit = (x: number, y: number): boolean => (x >= 0 && y >= 0 && x < W && y < H ? tiles[y * W + x] === Tile.Pit : island);
  const pos: number[] = [];
  const nrm: number[] = [];
  const col: number[] = [];
  const fx: number[] = [];
  const linear = (hex: string): number[] => new Color(hex).toArray();
  const dark = look ? linear(look.floor) : [0.012, 0.01, 0.02];
  const lip = look ? linear(look.lip) : [0.16, 0.15, 0.14];
  const deep = look?.depth ?? PIT_DEPTH;
  const tri = (p: number[], n: number[], cs: number[][]): void => {
    pos.push(...p);
    for (const c of cs) {
      nrm.push(...n);
      col.push(...c);
      fx.push(0, 0, InkMat.Stone, look ? 0.95 : 0.5);
    }
  };
  const side = (ax: number, az: number, bx: number, bz: number, n: number[]): void => {
    // courses of masonry: every one steps a tone down and stands a hand's breadth further out than the one above
    const rows = look ? 3 : 1;
    for (let r = 0; r < rows; r++) {
      const [y1, y0] = [(-deep * r) / rows, (-deep * (r + 1)) / rows];
      const mix = (k: number): number[] => lip.map((v, i) => v + ((dark[i] as number) - v) * k);
      const top = rows === 1 ? lip : mix(r / rows + (r > 0 ? 0.1 : 0));
      const foot = rows === 1 ? dark : mix((r + 0.55) / rows);
      const [ox, oz] = [(n[0] as number) * 0.05 * r, (n[2] as number) * 0.05 * r];
      tri([ax + ox, y0, az + oz, bx + ox, y1, bz + oz, bx + ox, y0, bz + oz], n, [foot, top, foot]);
      tri([ax + ox, y0, az + oz, ax + ox, y1, az + oz, bx + ox, y1, bz + oz], n, [foot, top, top]);
    }
  };
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    if (!pit(tx, ty)) continue;
    tri([tx, -deep, ty, tx, -deep, ty + 1, tx + 1, -deep, ty + 1], [0, 1, 0], [dark, dark, dark]);
    tri([tx, -deep, ty, tx + 1, -deep, ty + 1, tx + 1, -deep, ty], [0, 1, 0], [dark, dark, dark]);
    if (!pit(tx, ty - 1)) side(tx + 1, ty, tx, ty, [0, 0, 1]);
    if (!pit(tx, ty + 1)) side(tx, ty + 1, tx + 1, ty + 1, [0, 0, -1]);
    if (!pit(tx - 1, ty)) side(tx, ty, tx, ty + 1, [1, 0, 0]);
    if (!pit(tx + 1, ty)) side(tx + 1, ty + 1, tx + 1, ty, [-1, 0, 0]);
  }
  if (pos.length === 0) return null;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.setAttribute('aFx', new BufferAttribute(new Float32Array(fx), 4));
  g.computeBoundingSphere();
  const mesh = new Mesh(g, getPropMaterial());
  mesh.matrixAutoUpdate = false;
  mesh.name = 'env.pits';
  return { mesh, disposables: [g] };
}

/** Southernmost walkable row of every column and its two neighbours, as a position in metres (-99 = no floor). */
function southEnds(layout: RoomLayout): Float32Array {
  const { w, h, tiles } = layout;
  const raw = new Float32Array(w).fill(-99);
  for (let x = 0; x < w; x++) for (let y = h - 1; y >= 0; y--) if (isFloor(tiles[y * w + x] as number)) {
    raw[x] = y + 1;
    break;
  }
  return raw.map((v, x) => Math.max(v, raw[Math.max(0, x - 1)] as number, raw[Math.min(w - 1, x + 1)] as number));
}

/** Height of the bank at a world point (0 on walkable ground). Shared with the planting. */
export class Bank {
  private readonly wall: TileField;
  private readonly deep: TileField;
  private readonly low: TileField;
  /** South end of the walkable ground per column (metres, -99 = none): what lies beyond is the foreground of the picture. */
  private readonly south: Float32Array;

  /**
   * `flat`: architecture stands on the wall mass instead of a natural ledge — the ground stays level.
   * `rise`: how far the mass climbs behind its edge (1 = up to three metres).
   */
  constructor(layout: RoomLayout, private readonly flat = false, private readonly rise = 1) {
    this.south = southEnds(layout);
    this.wall = new TileField(layout.tiles, layout.w, layout.h, isMass, 1);
    this.deep = new TileField(layout.tiles, layout.w, layout.h, isMass, 5);
    this.low = new TileField(lowTiles(layout), layout.w, layout.h, (t) => t === 1, 2, 0);
  }
  /** 0 on open ground … 1 deep in the forest. */
  inside(x: number, y: number): number {
    return this.wall.at(x, y);
  }
  /** 0 at the edge of the open ground … 1 a few metres into the mass. */
  depth(x: number, y: number): number {
    return Math.max(0, Math.min(1, (this.deep.at(x, y) - 0.45) * 2.2));
  }
  /** 1 where nothing may rise: close behind walkable ground, seen from the camera, and in the whole foreground. */
  lowness(x: number, y: number): number {
    return Math.max(Math.min(1, this.low.at(x, y) * 1.6), this.foreground(x, y));
  }
  /**
   * 1 on the mass between the southern end of the open ground and the camera, as far as the picture reaches: a hero can
   * never stand behind (south of) it, so whatever rose there would only stand in front of the lens.
   */
  foreground(x: number, y: number): number {
    const n = this.south.length;
    const at = (i: number): number => {
      const d = y - (this.south[Math.max(0, Math.min(n - 1, i))] as number);
      return Math.max(0, Math.min(1, d * 0.5)) * Math.max(0, Math.min(1, (13 - d) * 0.5));
    };
    const f = x - 0.5;
    const i = Math.floor(f);
    return at(i) + (at(i + 1) - at(i)) * (f - i);
  }
  height(x: number, y: number): number {
    if (this.flat) return 0;
    const e = this.wall.at(x, y) + (noise(x * 0.9 + 7, y * 0.9 + 3) - 0.5) * 0.22;
    if (e <= 0.44) return 0;
    const n = noise(x * 0.55 + 31, y * 0.55 + 17);
    // a broken rock step, then mossy ground climbing away into the dark
    const step = Math.min(1, (e - 0.44) / 0.16);
    const s = step * step * (3 - 2 * step);
    const deep = Math.max(0, this.deep.at(x, y) - 0.5) * 2;
    const high = (0.5 + n * 0.55) * s + deep * (1.1 + n * 1.2) * this.rise + (noise(x * 1.7, y * 1.7) - 0.5) * 0.3 * s;
    const flat = (0.1 + n * 0.2) * s;
    const k = this.lowness(x, y);
    return Math.max(0, high + (flat - high) * k);
  }
}

/** Colours of the bank: walkable-looking top and broken rock faces; `soft` = the top is overgrown (sways, stipples). */
export interface BankStyle {
  top: number;
  topDark: number;
  rock: number;
  rockDark: number;
  soft: boolean;
  /** No ledge at all: the kit builds walls on the wall mass itself. */
  flat?: boolean;
  /** How far the mass climbs behind its edge (default 1 = up to three metres; low = more of the wood stays in the picture). */
  rise?: number;
}

export function buildBank(chunks: ChunkedMesh, layout: RoomLayout, style: BankStyle): void {
  drainSteps(buildBankSteps(chunks, layout, style));
}

/** The same in resumable pieces (part of a lattice row at a time). */
export function* buildBankSteps(chunks: ChunkedMesh, layout: RoomLayout, style: BankStyle): Steps {
  if (style.flat) return;
  const { w: W, h: H } = layout;
  const bank = new Bank(layout, false, style.rise);
  const S = 0.5;
  const nx = Math.round((W + MARGIN * 2) / S) + 1;
  const ny = Math.round((H + MARGIN * 2) / S) + 1;
  const height = new Float32Array(nx * ny);
  const px = (i: number): number => -MARGIN + i * S;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) height[j * nx + i] = bank.height(px(i), px(j));
    yield;
  }
  const hAt = (i: number, j: number): number => height[Math.max(0, Math.min(ny - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))] as number;
  const normal = (i: number, j: number): [number, number, number] => {
    const dx = (hAt(i + 1, j) - hAt(i - 1, j)) / (2 * S);
    const dz = (hAt(i, j + 1) - hAt(i, j - 1)) / (2 * S);
    const l = Math.hypot(dx, 1, dz);
    return [-dx / l, 1 / l, -dz / l];
  };
  // a low bank has no height to tell its depth, so its colour does
  const calmTop = style.rise === undefined ? 0 : Math.max(0, 1 - style.rise);
  const moss = new Color(style.top);
  const mossDark = new Color(style.topDark);
  const rock = new Color(style.rock);
  const rockDark = new Color(style.rockDark);
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if ((i & 31) === 31) yield;
    const h00 = hAt(i, j);
    const h10 = hAt(i + 1, j);
    const h11 = hAt(i + 1, j + 1);
    const h01 = hAt(i, j + 1);
    if (h00 + h10 + h11 + h01 <= 0.001) continue;
    const corner = (a: number, b: number, h: number): { p: number[]; n: [number, number, number] } => ({ p: [px(a), h > 0 ? h : -0.02, px(b)], n: normal(a, b) });
    const A = corner(i, j, h00);
    const B = corner(i, j + 1, h01);
    const C = corner(i + 1, j + 1, h11);
    const D = corner(i + 1, j, h10);
    const tris = Math.abs(h00 - h11) < Math.abs(h10 - h01) ? [[A, B, C], [A, C, D]] : [[A, B, D], [B, C, D]];
    for (const t of tris) {
      const up = ((t[0] as typeof A).n[1] + (t[1] as typeof A).n[1] + (t[2] as typeof A).n[1]) / 3;
      const steep = up < 0.72;
      const c: number[] = [];
      for (const v of t as (typeof A)[]) {
        const n = noise((v.p[0] as number) * 1.3 + 5, (v.p[2] as number) * 1.3);
        const a = steep ? rock : moss;
        const b = steep ? rockDark : mossDark;
        // the wood gets darker with every step away from the open ground
        const away = calmTop * Math.max(0, bank.depth(v.p[0] as number, v.p[2] as number));
        const k = Math.min(1, n * 0.7 * (1 - away) + Math.min(0.6, (v.p[1] as number) * 0.22) + away);
        const dim = 1 - 0.3 * away;
        c.push((a.r + (b.r - a.r) * k) * dim, (a.g + (b.g - a.g) * k) * dim, (a.b + (b.b - a.b) * k) * dim);
      }
      chunks.tri([...(t[0] as typeof A).p, ...(t[1] as typeof A).p, ...(t[2] as typeof A).p], [...(t[0] as typeof A).n, ...(t[1] as typeof A).n, ...(t[2] as typeof A).n], c, steep || !style.soft ? InkMat.Stone : InkMat.Foliage, steep ? 0.85 : 1);
    }
  }
}
