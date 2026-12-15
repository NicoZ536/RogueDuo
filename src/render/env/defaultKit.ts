/**
 * Default environment kit: playable, calm and moody without any authored kit.
 *   - ground from the tile grid (2x2 subdivided, colours blended across tile borders, baked contact darkening)
 *   - a continuous faceted rock mass for Wall / Void tiles; walls south of walkable space stay low so they never
 *     hide characters from the pitched camera
 *   - pits, liquids (gloss / emissive through the prop material)
 *   - layout props as InstancedMesh per visual + variant, layout lights + prop lights fed into the light pool
 *
 * 2 draw calls for terrain and 2 for all merged props (+2 in the shadow pass).
 */
import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import type { Material } from 'three';
import { DB } from '../../data/registry';
import { Tile } from '../../sim/api';
import type { RoomLayout } from '../../sim/api';
import type { LightSource } from '../lighting/rig';
import { getPropMaterial } from '../models/material';
import type { EnvContext, EnvironmentInstance } from './environment';
import { setDefaultEnvironmentKit } from './environment';
import { propVisuals } from './props';

export interface TilePalette {
  floor: number;
  alt: number;
  wall: number;
  wallTop: number;
  pit: number;
  water: number;
  ice: number;
  sand: number;
  lava: number;
  bridge: number;
  /** Colour the rock mass fades into away from the room. */
  far: number;
}

const BASE_TILES: TilePalette = {
  floor: 0x33303a,
  alt: 0x423c44,
  wall: 0x24222b,
  wallTop: 0x34313c,
  pit: 0x050408,
  water: 0x16303c,
  ice: 0x8fb4c8,
  sand: 0x8a7450,
  lava: 0xff5a1c,
  bridge: 0x4a3a2a,
  far: 0x08070c,
};

const tilePalettes = new Map<string, TilePalette>([
  ['fluesterwald', { ...BASE_TILES, floor: 0x37443b, alt: 0x4b4b3d, wall: 0x2b322f, wallTop: 0x36523c, pit: 0x080b0d, water: 0x164646, far: 0x050c0b }],
  ['aschelande', { ...BASE_TILES, floor: 0x35292a, alt: 0x47352f, wall: 0x1e1719, wallTop: 0x2e2425, far: 0x0a0504 }],
  ['versunkenes_reich', { ...BASE_TILES, floor: 0x29403f, alt: 0x3a4f48, wall: 0x1b2a2c, wallTop: 0x2c4a44, water: 0x12414c, far: 0x040a0d }],
  ['frostkrone', { ...BASE_TILES, floor: 0x76879c, alt: 0x8c9cb0, wall: 0x3a4658, wallTop: 0xa8bccc, far: 0x0a0e18 }],
  ['vergessene_wueste', { ...BASE_TILES, floor: 0x7c6644, alt: 0x8e7650, wall: 0x54432e, wallTop: 0x8a7350, far: 0x0e0a05 }],
  ['abgrund', { ...BASE_TILES, floor: 0x241d30, alt: 0x30263e, wall: 0x14101c, wallTop: 0x261c38, far: 0x05030a }],
  ['finsternis', { ...BASE_TILES, floor: 0x2c2628, alt: 0x3a3032, wall: 0x151214, wallTop: 0x2a2224, far: 0x040203 }],
  ['hub', { ...BASE_TILES, floor: 0x3e3836, alt: 0x4e453c, wall: 0x282428, wallTop: 0x3a3436, far: 0x0a080c }],
  ['training', { ...BASE_TILES, floor: 0x383a44, alt: 0x464a56, wall: 0x22242c, wallTop: 0x30343e, far: 0x08080c }],
]);

/** Override the tile colours the default kit uses for a scene. */
export function registerTilePalette(scene: string, palette: Partial<TilePalette>): void {
  tilePalettes.set(scene, { ...(tilePalettes.get(scene) ?? BASE_TILES), ...palette });
}

function hash2(x: number, y: number): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function isGround(t: number): boolean {
  return t === Tile.Floor || t === Tile.Water || t === Tile.Ice || t === Tile.Sand || t === Tile.Lava || t === Tile.Bridge || t === Tile.FloorAlt || t === Tile.Cracked;
}
function isMass(t: number): boolean {
  return t === Tile.Wall || t === Tile.Void;
}

const MARGIN = 5;
const PIT_DEPTH = 1.8;

interface Buf {
  pos: number[];
  nrm: number[];
  col: number[];
  fx: number[];
}

function pushTri(b: Buf, p: number[], c: number[], emissive: number, gloss: number): void {
  const ux = (p[3] as number) - (p[0] as number);
  const uy = (p[4] as number) - (p[1] as number);
  const uz = (p[5] as number) - (p[2] as number);
  const vx = (p[6] as number) - (p[0] as number);
  const vy = (p[7] as number) - (p[1] as number);
  const vz = (p[8] as number) - (p[2] as number);
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz) || 1;
  nx /= l;
  ny /= l;
  nz /= l;
  for (let i = 0; i < 9; i++) b.pos.push(p[i] as number);
  for (let i = 0; i < 3; i++) {
    b.nrm.push(nx, ny, nz);
    b.col.push(c[i * 3] as number, c[i * 3 + 1] as number, c[i * 3 + 2] as number);
    b.fx.push(emissive, gloss);
  }
}

function toGeometry(b: Buf): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(b.pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(b.nrm), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(b.col), 3));
  g.setAttribute('aFx', new BufferAttribute(new Float32Array(b.fx), 2));
  g.computeBoundingSphere();
  return g;
}

class DefaultEnvironment implements EnvironmentInstance {
  readonly group = new Group();
  private readonly tiles: Uint8Array;
  private readonly w: number;
  private readonly h: number;
  private readonly palette: TilePalette;
  private ground: Mesh | null = null;
  private walls: Mesh | null = null;
  private dirty = false;
  private readonly propMeshes: InstancedMesh[] = [];
  private readonly mergedProps: Mesh[] = [];
  private readonly lightSources: LightSource[] = [];
  private readonly material: Material = getPropMaterial();

  constructor(
    private readonly layout: RoomLayout,
    private readonly ctx: EnvContext,
  ) {
    this.w = layout.w;
    this.h = layout.h;
    this.tiles = new Uint8Array(layout.tiles); // own copy: 'tile' events mutate it
    this.palette = tilePalettes.get(layout.scene) ?? BASE_TILES;
    this.group.name = 'env.default';
    this.buildTerrain();
    this.buildProps();
    this.buildLights();
  }

  private tileAt(tx: number, ty: number): number {
    if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) return Tile.Void;
    return this.tiles[ty * this.w + tx] as number;
  }

  private buildTerrain(): void {
    const W = this.w;
    const H = this.h;
    const pal = this.palette;
    const col = new Color();
    const rgb = (hex: number): [number, number, number] => {
      col.setHex(hex);
      return [col.r, col.g, col.b];
    };
    const cFloor = rgb(pal.floor);
    const cAlt = rgb(pal.alt);
    const cWall = rgb(pal.wall);
    const cTop = rgb(pal.wallTop);
    const cPit = rgb(pal.pit);
    const cWater = rgb(pal.water);
    const cIce = rgb(pal.ice);
    const cSand = rgb(pal.sand);
    const cLava = rgb(pal.lava);
    const cBridge = rgb(pal.bridge);
    const cFar = rgb(pal.far);
    const tileColor = (t: number): [number, number, number] => {
      switch (t) {
        case Tile.FloorAlt:
          return cAlt;
        case Tile.Water:
          return cWater;
        case Tile.Ice:
          return cIce;
        case Tile.Sand:
          return cSand;
        case Tile.Lava:
          return cLava;
        case Tile.Bridge:
          return cBridge;
        case Tile.Cracked:
          return [cFloor[0] * 0.7, cFloor[1] * 0.7, cFloor[2] * 0.7];
        default:
          return cFloor;
      }
    };

    // distance (in tiles, Chebyshev, capped) from every mass tile to the nearest ground / pit tile
    const X0 = -MARGIN;
    const Y0 = -MARGIN;
    const GW = W + MARGIN * 2;
    const GH = H + MARGIN * 2;
    const dist = new Uint8Array(GW * GH).fill(255);
    const queue: number[] = [];
    for (let gy = 0; gy < GH; gy++) {
      for (let gx = 0; gx < GW; gx++) {
        if (!isMass(this.tileAt(gx + X0, gy + Y0))) {
          dist[gy * GW + gx] = 0;
          queue.push(gx, gy);
        }
      }
    }
    for (let qi = 0; qi < queue.length; qi += 2) {
      const gx = queue[qi] as number;
      const gy = queue[qi + 1] as number;
      const d = dist[gy * GW + gx] as number;
      if (d >= MARGIN) continue;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = gx + dx;
          const ny = gy + dy;
          if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
          if ((dist[ny * GW + nx] as number) > d + 1) {
            dist[ny * GW + nx] = d + 1;
            queue.push(nx, ny);
          }
        }
      }
    }
    const distAt = (tx: number, ty: number): number => {
      const gx = tx - X0;
      const gy = ty - Y0;
      if (gx < 0 || gy < 0 || gx >= GW || gy >= GH) return 255;
      return dist[gy * GW + gx] as number;
    };

    // ── ground ──────────────────────────────────────────────────────────────────────────────────────────
    const g: Buf = { pos: [], nrm: [], col: [], fx: [] };
    const latticeColor = (lx: number, ly: number, out: number[], o: number): void => {
      // lattice in half-tile units; average the colours of the ground tiles around the point
      let r = 0;
      let gg = 0;
      let b = 0;
      let n = 0;
      let nearMass = 0;
      for (let dy = -1; dy <= 0; dy++) {
        for (let dx = -1; dx <= 0; dx++) {
          const t = this.tileAt(Math.floor((lx + dx) / 2), Math.floor((ly + dy) / 2));
          if (isGround(t)) {
            const c = tileColor(t);
            r += c[0];
            gg += c[1];
            b += c[2];
            n++;
          } else nearMass++;
        }
      }
      if (n === 0) {
        out[o] = cFloor[0];
        out[o + 1] = cFloor[1];
        out[o + 2] = cFloor[2];
        return;
      }
      const wx = lx * 0.5;
      const wy = ly * 0.5;
      let k = (0.84 + 0.32 * vnoise(wx * 0.17, wy * 0.17)) * (0.93 + 0.14 * vnoise(wx * 0.9 + 9, wy * 0.9 + 4));
      if (nearMass > 0) k *= 0.5;
      else {
        // one tile away from a wall: soft contact shadow
        const tx = Math.floor(wx - 1e-4);
        const ty = Math.floor(wy - 1e-4);
        let close = false;
        for (let dy = -1; dy <= 1 && !close; dy++) for (let dx = -1; dx <= 1; dx++) if (!isGround(this.tileAt(tx + dx, ty + dy))) close = true;
        if (close) k *= 0.82;
      }
      out[o] = (r / n) * k;
      out[o + 1] = (gg / n) * k;
      out[o + 2] = (b / n) * k;
    };
    const p: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const c: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const quadC: number[] = new Array<number>(12).fill(0);
    for (let ty = 0; ty < H; ty++) {
      for (let tx = 0; tx < W; tx++) {
        const t = this.tileAt(tx, ty);
        if (!isGround(t)) continue;
        const emissive = t === Tile.Lava ? 0.9 : 0;
        const gloss = t === Tile.Water ? 0.9 : t === Tile.Ice ? 0.75 : t === Tile.Lava ? 0.3 : 0;
        for (let sy = 0; sy < 2; sy++) {
          for (let sx = 0; sx < 2; sx++) {
            const lx = tx * 2 + sx;
            const ly = ty * 2 + sy;
            latticeColor(lx, ly, quadC, 0);
            latticeColor(lx + 1, ly, quadC, 3);
            latticeColor(lx + 1, ly + 1, quadC, 6);
            latticeColor(lx, ly + 1, quadC, 9);
            const x0 = lx * 0.5;
            const z0 = ly * 0.5;
            const x1 = x0 + 0.5;
            const z1 = z0 + 0.5;
            // (x0,z0) (x0,z1) (x1,z1) — counter clockwise seen from above
            p[0] = x0; p[1] = 0; p[2] = z0; p[3] = x0; p[4] = 0; p[5] = z1; p[6] = x1; p[7] = 0; p[8] = z1;
            c[0] = quadC[0] as number; c[1] = quadC[1] as number; c[2] = quadC[2] as number;
            c[3] = quadC[9] as number; c[4] = quadC[10] as number; c[5] = quadC[11] as number;
            c[6] = quadC[6] as number; c[7] = quadC[7] as number; c[8] = quadC[8] as number;
            pushTri(g, p, c, emissive, gloss);
            p[3] = x1; p[4] = 0; p[5] = z1; p[6] = x1; p[7] = 0; p[8] = z0;
            c[3] = quadC[6] as number; c[4] = quadC[7] as number; c[5] = quadC[8] as number;
            c[6] = quadC[3] as number; c[7] = quadC[4] as number; c[8] = quadC[5] as number;
            pushTri(g, p, c, emissive, gloss);
          }
        }
      }
    }

    // ── pits ────────────────────────────────────────────────────────────────────────────────────────────
    const wl: Buf = { pos: [], nrm: [], col: [], fx: [] };
    const flat = (r: number, gg: number, b: number): void => {
      for (let i = 0; i < 3; i++) {
        c[i * 3] = r;
        c[i * 3 + 1] = gg;
        c[i * 3 + 2] = b;
      }
    };
    /** Vertical quad along the edge (ax,az)→(bx,bz); the face looks to the left of that direction. */
    const side = (ax: number, az: number, bx: number, bz: number, topA: number, topB: number, bottom: number, top: [number, number, number], bot: [number, number, number]): void => {
      // a_bottom, b_top, b_bottom
      p[0] = ax; p[1] = bottom; p[2] = az; p[3] = bx; p[4] = topB; p[5] = bz; p[6] = bx; p[7] = bottom; p[8] = bz;
      c[0] = bot[0]; c[1] = bot[1]; c[2] = bot[2]; c[3] = top[0]; c[4] = top[1]; c[5] = top[2]; c[6] = bot[0]; c[7] = bot[1]; c[8] = bot[2];
      pushTri(wl, p, c, 0, 0);
      // a_bottom, a_top, b_top
      p[3] = ax; p[4] = topA; p[5] = az; p[6] = bx; p[7] = topB; p[8] = bz;
      c[3] = top[0]; c[4] = top[1]; c[5] = top[2]; c[6] = top[0]; c[7] = top[1]; c[8] = top[2];
      pushTri(wl, p, c, 0, 0);
    };
    for (let ty = 0; ty < H; ty++) {
      for (let tx = 0; tx < W; tx++) {
        if (this.tileAt(tx, ty) !== Tile.Pit) continue;
        const x0 = tx;
        const z0 = ty;
        const x1 = tx + 1;
        const z1 = ty + 1;
        flat(cPit[0], cPit[1], cPit[2]);
        p[0] = x0; p[1] = -PIT_DEPTH; p[2] = z0; p[3] = x0; p[4] = -PIT_DEPTH; p[5] = z1; p[6] = x1; p[7] = -PIT_DEPTH; p[8] = z1;
        pushTri(wl, p, c, 0, 0);
        p[3] = x1; p[4] = -PIT_DEPTH; p[5] = z1; p[6] = x1; p[7] = -PIT_DEPTH; p[8] = z0;
        pushTri(wl, p, c, 0, 0);
        const rim: [number, number, number] = [cFloor[0] * 0.8, cFloor[1] * 0.8, cFloor[2] * 0.8];
        // faces look into the pit
        if (this.tileAt(tx, ty - 1) !== Tile.Pit) side(x1, z0, x0, z0, 0, 0, -PIT_DEPTH, rim, cPit);
        if (this.tileAt(tx, ty + 1) !== Tile.Pit) side(x0, z1, x1, z1, 0, 0, -PIT_DEPTH, rim, cPit);
        if (this.tileAt(tx - 1, ty) !== Tile.Pit) side(x0, z0, x0, z1, 0, 0, -PIT_DEPTH, rim, cPit);
        if (this.tileAt(tx + 1, ty) !== Tile.Pit) side(x1, z1, x1, z0, 0, 0, -PIT_DEPTH, rim, cPit);
      }
    }

    // ── rock mass ───────────────────────────────────────────────────────────────────────────────────────
    /** A mass tile south of walkable space would hide characters from the camera: keep it low. */
    const lowTile = (tx: number, ty: number): boolean => {
      for (let k = 1; k <= 3; k++) for (let dx = -1; dx <= 1; dx++) if (!isMass(this.tileAt(tx + dx, ty - k))) return true;
      return false;
    };
    const classHeight = (tx: number, ty: number): number => {
      const d = Math.min(MARGIN, distAt(tx, ty));
      if (lowTile(tx, ty)) return 0.42 + (d - 1) * 0.1;
      return 1.9 + (d - 1) * 0.42;
    };
    const cornerHeight = (cx: number, cy: number): number => {
      let hMin = Infinity;
      for (let dy = -1; dy <= 0; dy++) {
        for (let dx = -1; dx <= 0; dx++) {
          const tx = cx + dx;
          const ty = cy + dy;
          if (!isMass(this.tileAt(tx, ty))) continue;
          const d = distAt(tx, ty);
          if (d > MARGIN) continue;
          hMin = Math.min(hMin, classHeight(tx, ty));
        }
      }
      if (hMin === Infinity) return 0;
      return hMin * (0.72 + 0.56 * hash2(cx * 7 + 3, cy * 13 + 1));
    };
    const topColor = (cx: number, cy: number, out: number[], o: number): void => {
      // fade into the far colour with distance from the room
      let d = 0;
      let n = 0;
      for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) {
        const dd = distAt(cx + dx, cy + dy);
        if (dd !== 255 && dd > 0) {
          d += dd;
          n++;
        }
      }
      d = n > 0 ? d / n : MARGIN;
      const f = Math.min(1, Math.max(0, (d - 1) / (MARGIN - 1.5)));
      const k = 0.75 + 0.5 * vnoise(cx * 0.6 + 3, cy * 0.6 + 7);
      out[o] = (cTop[0] + (cFar[0] - cTop[0]) * f) * k;
      out[o + 1] = (cTop[1] + (cFar[1] - cTop[1]) * f) * k;
      out[o + 2] = (cTop[2] + (cFar[2] - cTop[2]) * f) * k;
    };
    for (let ty = Y0; ty < H + MARGIN; ty++) {
      for (let tx = X0; tx < W + MARGIN; tx++) {
        if (!isMass(this.tileAt(tx, ty))) continue;
        const d = distAt(tx, ty);
        if (d > MARGIN) continue;
        const h00 = cornerHeight(tx, ty);
        const h10 = cornerHeight(tx + 1, ty);
        const h11 = cornerHeight(tx + 1, ty + 1);
        const h01 = cornerHeight(tx, ty + 1);
        topColor(tx, ty, quadC, 0);
        topColor(tx + 1, ty, quadC, 3);
        topColor(tx + 1, ty + 1, quadC, 6);
        topColor(tx, ty + 1, quadC, 9);
        const x0 = tx;
        const z0 = ty;
        const x1 = tx + 1;
        const z1 = ty + 1;
        if (hash2(tx, ty) > 0.5) {
          p[0] = x0; p[1] = h00; p[2] = z0; p[3] = x0; p[4] = h01; p[5] = z1; p[6] = x1; p[7] = h11; p[8] = z1;
          c[0] = quadC[0] as number; c[1] = quadC[1] as number; c[2] = quadC[2] as number;
          c[3] = quadC[9] as number; c[4] = quadC[10] as number; c[5] = quadC[11] as number;
          c[6] = quadC[6] as number; c[7] = quadC[7] as number; c[8] = quadC[8] as number;
          pushTri(wl, p, c, 0, 0);
          p[3] = x1; p[4] = h11; p[5] = z1; p[6] = x1; p[7] = h10; p[8] = z0;
          c[3] = quadC[6] as number; c[4] = quadC[7] as number; c[5] = quadC[8] as number;
          c[6] = quadC[3] as number; c[7] = quadC[4] as number; c[8] = quadC[5] as number;
          pushTri(wl, p, c, 0, 0);
        } else {
          p[0] = x0; p[1] = h00; p[2] = z0; p[3] = x0; p[4] = h01; p[5] = z1; p[6] = x1; p[7] = h10; p[8] = z0;
          c[0] = quadC[0] as number; c[1] = quadC[1] as number; c[2] = quadC[2] as number;
          c[3] = quadC[9] as number; c[4] = quadC[10] as number; c[5] = quadC[11] as number;
          c[6] = quadC[3] as number; c[7] = quadC[4] as number; c[8] = quadC[5] as number;
          pushTri(wl, p, c, 0, 0);
          p[0] = x0; p[1] = h01; p[2] = z1; p[3] = x1; p[4] = h11; p[5] = z1; p[6] = x1; p[7] = h10; p[8] = z0;
          c[0] = quadC[9] as number; c[1] = quadC[10] as number; c[2] = quadC[11] as number;
          c[3] = quadC[6] as number; c[4] = quadC[7] as number; c[5] = quadC[8] as number;
          c[6] = quadC[3] as number; c[7] = quadC[4] as number; c[8] = quadC[5] as number;
          pushTri(wl, p, c, 0, 0);
        }
        // cliff faces towards open neighbours
        const k = 0.8 + 0.3 * hash2(tx * 3, ty * 5);
        const top: [number, number, number] = [cWall[0] * k, cWall[1] * k, cWall[2] * k];
        const bot: [number, number, number] = [cWall[0] * 0.45, cWall[1] * 0.45, cWall[2] * 0.45];
        const n = this.tileAt(tx, ty - 1);
        const s = this.tileAt(tx, ty + 1);
        const w = this.tileAt(tx - 1, ty);
        const e = this.tileAt(tx + 1, ty);
        if (!isMass(n)) side(x0, z0, x1, z0, h00, h10, n === Tile.Pit ? -PIT_DEPTH : 0, top, bot);
        if (!isMass(s)) side(x1, z1, x0, z1, h11, h01, s === Tile.Pit ? -PIT_DEPTH : 0, top, bot);
        if (!isMass(w)) side(x0, z1, x0, z0, h01, h00, w === Tile.Pit ? -PIT_DEPTH : 0, top, bot);
        if (!isMass(e)) side(x1, z0, x1, z1, h10, h11, e === Tile.Pit ? -PIT_DEPTH : 0, top, bot);
      }
    }

    if (this.ground) {
      this.ground.geometry.dispose();
      this.ground.geometry = toGeometry(g);
    } else {
      this.ground = new Mesh(toGeometry(g), this.material);
      this.ground.receiveShadow = true;
      this.ground.castShadow = false;
      this.ground.matrixAutoUpdate = false;
      this.ground.name = 'env.ground';
      this.group.add(this.ground);
    }
    if (this.walls) {
      this.walls.geometry.dispose();
      this.walls.geometry = toGeometry(wl);
    } else {
      this.walls = new Mesh(toGeometry(wl), this.material);
      this.walls.receiveShadow = true;
      this.walls.castShadow = true;
      this.walls.matrixAutoUpdate = false;
      this.walls.name = 'env.walls';
      this.group.add(this.walls);
    }
  }

  /**
   * Layout props: everything that uses the shared prop material is baked into TWO merged meshes (shadow casters /
   * non-casters) — a whole room of decoration costs 2 draw calls (+1 in the shadow pass). Props with a custom
   * material stay InstancedMesh per visual + variant.
   */
  private buildProps(): void {
    const groups = new Map<string, { id: string; variant: number; items: number[] }>();
    const props = this.layout.props;
    const detail = this.ctx.quality.envDetail;
    const merged: Buf[] = [
      { pos: [], nrm: [], col: [], fx: [] },
      { pos: [], nrm: [], col: [], fx: [] },
    ];
    const m = new Matrix4();
    const q = new Quaternion();
    const pos = new Vector3();
    const scl = new Vector3();
    const up = new Vector3(0, 1, 0);
    const v = new Vector3();
    for (let i = 0; i < props.length; i++) {
      const pr = props[i]!;
      if (pr.ent !== 0) continue; // destructible props are entities
      const def = DB.props.find(pr.def);
      const visual = def?.visual ?? pr.def;
      const sv = propVisuals.resolve(visual);
      if (sv.hidden) continue;
      // decoration density: non-colliding props thin out on lower presets
      if (def && def.radius === 0 && detail < 1 && hash2(i * 31, pr.variant) > detail) continue;
      const variant = propVisuals.variantOf(sv, pr.variant);
      const s = pr.scale > 0 ? pr.scale : 1;
      if (sv.light) this.addLight(pr.x, pr.y, sv.light.z * s, sv.light.color, sv.light.intensity, sv.light.radius, sv.light.flicker ?? 0, 0.8);
      if (sv.material) {
        const key = visual + '#' + variant;
        let grp = groups.get(key);
        if (!grp) {
          grp = { id: visual, variant, items: [] };
          groups.set(key, grp);
        }
        grp.items.push(i);
        continue;
      }
      const geo = propVisuals.geometry(visual, variant);
      const gp = geo?.getAttribute('position');
      const gn = geo?.getAttribute('normal');
      const gc = geo?.getAttribute('color');
      const gf = geo?.getAttribute('aFx');
      if (!gp || !gn || !gc) continue;
      // sim rotation (0 = +x) → three yaw
      q.setFromAxisAngle(up, Math.PI / 2 - pr.rot);
      pos.set(pr.x, 0, pr.y);
      scl.set(s, s, s);
      m.compose(pos, q, scl);
      const out = merged[(sv.castShadow ?? true) ? 0 : 1] as Buf;
      for (let k = 0; k < gp.count; k++) {
        v.fromBufferAttribute(gp, k).applyMatrix4(m);
        out.pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(gn, k).applyQuaternion(q);
        out.nrm.push(v.x, v.y, v.z);
        out.col.push(gc.getX(k), gc.getY(k), gc.getZ(k));
        out.fx.push(gf ? gf.getX(k) : 0, gf ? gf.getY(k) : 0);
      }
    }
    for (let k = 0; k < 2; k++) {
      const buf = merged[k] as Buf;
      if (buf.pos.length === 0) continue;
      const mesh = new Mesh(toGeometry(buf), this.material);
      mesh.castShadow = k === 0;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.name = k === 0 ? 'env.props' : 'env.props.flat';
      this.group.add(mesh);
      this.mergedProps.push(mesh);
    }
    for (const grp of groups.values()) {
      const geo = propVisuals.geometry(grp.id, grp.variant);
      if (!geo) continue;
      const sv = propVisuals.resolve(grp.id);
      const mesh = new InstancedMesh(geo, sv.material ?? this.material, grp.items.length);
      for (let k = 0; k < grp.items.length; k++) {
        const pr = props[grp.items[k] as number]!;
        const s = pr.scale > 0 ? pr.scale : 1;
        q.setFromAxisAngle(up, Math.PI / 2 - pr.rot);
        pos.set(pr.x, 0, pr.y);
        scl.set(s, s, s);
        m.compose(pos, q, scl);
        mesh.setMatrixAt(k, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = sv.castShadow ?? true;
      mesh.receiveShadow = sv.receiveShadow ?? true;
      mesh.matrixAutoUpdate = false;
      mesh.computeBoundingSphere();
      mesh.name = 'env.prop.' + grp.id;
      this.group.add(mesh);
      this.propMeshes.push(mesh);
    }
  }

  private addLight(x: number, y: number, z: number, color: number, intensity: number, radius: number, flicker: number, priority: number): void {
    const s = this.ctx.lights.acquireLight();
    if (!s) return;
    s.x = x;
    s.y = y;
    s.z = z;
    s.color.setHex(color);
    s.intensity = intensity;
    s.radius = radius;
    s.flicker = flicker;
    s.priority = priority;
    this.lightSources.push(s);
  }

  private buildLights(): void {
    for (const l of this.layout.lights) this.addLight(l.x, l.y, l.z, l.color, l.intensity, l.radius, l.flicker ?? 0, 1);
  }

  update(): void {
    if (this.dirty) {
      this.dirty = false;
      this.buildTerrain();
    }
  }

  setTile(index: number, tile: number): void {
    if (index < 0 || index >= this.tiles.length || this.tiles[index] === tile) return;
    this.tiles[index] = tile;
    this.dirty = true; // rebuilt once in the next update (rare event, a few ms)
  }

  handleEnv(): boolean {
    return false;
  }

  dispose(): void {
    for (const s of this.lightSources) this.ctx.lights.releaseLight(s);
    this.lightSources.length = 0;
    this.ground?.geometry.dispose();
    this.walls?.geometry.dispose();
    for (const m of this.propMeshes) m.dispose();
    this.propMeshes.length = 0;
    for (const m of this.mergedProps) m.geometry.dispose();
    this.mergedProps.length = 0;
    this.group.clear();
  }
}

setDefaultEnvironmentKit((layout, ctx) => new DefaultEnvironment(layout, ctx));
