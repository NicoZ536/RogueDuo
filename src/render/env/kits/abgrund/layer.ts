/**
 * The void layer: everything of a room that is not ground — the drop, the decks of chain over it, panes of glass and
 * cracks — in one mesh over the painted floor (one draw call). State lives per tile; a field texture of twice that
 * resolution carries it softened. While something changes (a segment that falls, a plate that cracks) only the touched
 * part is computed again.
 */
import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, DataTexture, Color, LinearFilter, Mesh, MeshBasicMaterial, RGBAFormat, ShaderMaterial, UniformsLib, UniformsUtils, UnsignedByteType, Vector4 } from 'three';
import type { IUniform } from 'three';
import { inkShared } from '../../../ink/shared';
import { acquireCells, releaseCells } from './cells';
import { LAYER_FRAG, LAYER_VERT } from './layerShader';

/** Channels of the field. */
export const AIR = 0;
export const DECK = 1;
export const CRACKS = 2;
export const GLASS = 3;
/** Share of the full range a tile moves per second. */
const SPEED = [1 / 0.5, 1 / 0.6, 1 / 0.45, 1 / 0.6] as const;
/** Corona gold, the light of the black sun. */
const GOLD = 0xd9b47c;
/** Metres the void runs on beyond the grid where the room ends in the open. */
export const BEYOND = 14;

/** How far a view ray can run under the ground before the rock has faded: metres sideways, towards the camera, away. */
const REACH = { side: 3, near: 1, far: 6 } as const;

export interface VoidLook {
  /** Depth down to which columns of crystal hang (m). */
  depth: number;
  /** Palace masonry that still sits on the crystal, 0..1. */
  masonry: number;
  /** The black sun: place under the room (sim coordinates), depth, radius. */
  sun: { x: number; y: number; depth: number; r: number };
  /** Strength of the light from below. */
  light: number;
}

// weights of the 3×3 tiles around a texel that sits a quarter tile off its centre
const SIGMA = 0.52;
const kernel = (side: number): Float32Array => {
  const k = new Float32Array(3);
  let s = 0;
  for (let i = 0; i < 3; i++) {
    const d = i - 1 - side * 0.25;
    k[i] = Math.exp((-d * d) / (2 * SIGMA * SIGMA));
    s += k[i] as number;
  }
  for (let i = 0; i < 3; i++) k[i] = (k[i] as number) / s;
  return k;
};
const KERNEL = [kernel(-1), kernel(1)] as const;

export class VoidLayer {
  readonly mesh: Mesh;
  /** Dark lid under the open drop: gives it one depth and saves the painter there (null without a drop). */
  lid: Mesh | null = null;
  private readonly now: Float32Array;
  private readonly target: Float32Array;
  private readonly bytes: Uint8Array;
  private readonly texture: DataTexture;
  private readonly covered: Uint8Array;
  private readonly pos: BufferAttribute;
  /** Per quad: 1 = a plate lies behind it as the camera looks, so its broken side can be seen (the shader marches there). */
  private readonly near: BufferAttribute;
  private readonly plate: Uint8Array;
  private readonly geo = new BufferGeometry();
  private readonly mat: ShaderMaterial;
  private readonly sun = new Vector4();
  /** Colour of the light from below, and what it is on the way to. */
  private readonly gold = new Color(GOLD);
  private readonly goldTo = new Color(GOLD);
  private light = 1;
  private quads = 0;
  private moving = false;
  /** Tiles that changed since the last upload (inclusive bounds). */
  private x0 = 1e9;
  private y0 = 1e9;
  private x1 = -1;
  private y1 = -1;

  constructor(private readonly w: number, private readonly h: number, look: VoidLook) {
    const n = w * h;
    this.now = new Float32Array(n * 4);
    this.target = new Float32Array(n * 4);
    this.bytes = new Uint8Array(n * 16);
    this.covered = new Uint8Array(n);
    this.texture = new DataTexture(this.bytes, w * 2, h * 2, RGBAFormat, UnsignedByteType);
    this.texture.minFilter = LinearFilter;
    this.texture.magFilter = LinearFilter;
    this.texture.wrapS = ClampToEdgeWrapping;
    this.texture.wrapT = ClampToEdgeWrapping;
    this.texture.name = 'ab.field';
    const quads = n + 8 + Math.ceil(w / 4) * 2 + Math.ceil(h / 4) * 4;
    this.pos = new BufferAttribute(new Float32Array(quads * 18), 3);
    this.near = new BufferAttribute(new Uint8Array(quads * 6), 1);
    this.plate = new Uint8Array(n);
    this.geo.setAttribute('position', this.pos);
    this.geo.setAttribute('aNear', this.near);
    this.geo.setDrawRange(0, 0);
    const u = UniformsUtils.merge([UniformsLib.fog]) as Record<string, IUniform>;
    for (const k of ['uInk', 'uEclipseDirW', 'uTime', 'uDetail', 'uGlowB', 'uLightMapXf', 'tInkNoise', 'tLightMap'] as const) u[k] = inkShared[k] as IUniform;
    u.tField = { value: this.texture };
    u.uRoom = { value: new Vector4(1 / w, 1 / h, w, h) };
    u.tCells = { value: acquireCells() };
    u.uVoid = { value: new Vector4(look.depth, look.masonry, look.sun.depth, look.sun.r) };
    u.uSun = { value: this.sun.set(look.sun.x, look.sun.y, look.light, 1) };
    u.uGold = { value: this.gold };
    this.light = look.light;
    this.mat = new ShaderMaterial({ vertexShader: LAYER_VERT, fragmentShader: LAYER_FRAG, uniforms: u, fog: true, transparent: true, depthWrite: false });
    this.mat.toneMapped = false;
    this.mesh = new Mesh(this.geo, this.mat);
    this.mesh.position.y = 0.02;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    this.mesh.name = 'ab.void';
  }

  /** Number of quads (tests, budgets). */
  get size(): number {
    return this.quads;
  }
  level(i: number, ch: number): number {
    return this.target[i * 4 + ch] as number;
  }
  current(i: number, ch: number): number {
    return this.now[i * 4 + ch] as number;
  }

  /** Target of a tile; `atOnce` for the first picture of a room. */
  set(i: number, ch: number, v: number, atOnce = false): void {
    if (i < 0 || i >= this.w * this.h) return;
    const k = i * 4 + ch;
    if (this.target[k] === v && (!atOnce || this.now[k] === v)) return;
    this.target[k] = v;
    // ground where the room had none so far: its broken side can now be seen from around it
    if (ch === AIR && v === 0 && this.plate[i] === 0) {
      this.plate[i] = 1;
      this.markAll();
    }
    if (v > 0) this.cover(i);
    if (atOnce) {
      this.now[k] = v;
      this.touch(i);
    }
    this.moving = true;
  }
  /** The same for every tile within a circle, fading at its rim. `open` limits it to tiles that pass. */
  disc(x: number, y: number, r: number, ch: number, v: number, atOnce = false, open?: (i: number) => boolean): void {
    for (let ty = Math.floor(y - r); ty <= y + r; ty++) for (let tx = Math.floor(x - r); tx <= x + r; tx++) {
      if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) continue;
      const d = Math.hypot(tx + 0.5 - x, ty + 0.5 - y);
      const i = ty * this.w + tx;
      if (d < r && (!open || open(i))) this.set(i, ch, v * Math.min(1, (r - d) * 1.2 + 0.3), atOnce);
    }
  }
  rect(x: number, y: number, rx: number, ry: number, ch: number, v: number, atOnce = false, open?: (i: number) => boolean): void {
    for (let ty = Math.max(0, Math.floor(y - ry)); ty < Math.min(this.h, y + ry); ty++) for (let tx = Math.max(0, Math.floor(x - rx)); tx < Math.min(this.w, x + rx); tx++) {
      const i = ty * this.w + tx;
      if (!open || open(i)) this.set(i, ch, v, atOnce);
    }
  }

  private touch(i: number): void {
    const x = i % this.w;
    const y = (i - x) / this.w;
    if (x < this.x0) this.x0 = x;
    if (y < this.y0) this.y0 = y;
    if (x > this.x1) this.x1 = x;
    if (y > this.y1) this.y1 = y;
  }

  private quad(ax: number, ay: number, bx: number, by: number): void {
    const a = this.pos.array as Float32Array;
    const o = this.quads++ * 18;
    a[o] = ax; a[o + 2] = ay;
    a[o + 3] = ax; a[o + 5] = by;
    a[o + 6] = bx; a[o + 8] = by;
    a[o + 9] = ax; a[o + 11] = ay;
    a[o + 12] = bx; a[o + 14] = by;
    a[o + 15] = bx; a[o + 17] = ay;
    this.mark(this.quads - 1);
  }
  /** Which tiles are ground; call before the first quad (tiles that turn into ground later are added by `set`). */
  ground(test: (i: number) => boolean): void {
    for (let i = 0; i < this.plate.length; i++) this.plate[i] = test(i) ? 1 : 0;
  }
  private mark(q: number): void {
    const { w, h, plate } = this;
    const a = this.pos.array as Float32Array;
    const o = q * 18;
    const x1 = Math.min(w - 1, (a[o + 6] as number) - 1 + REACH.side);
    const y1 = Math.min(h - 1, (a[o + 8] as number) - 1 + REACH.near);
    let v = 0;
    for (let y = Math.max(0, (a[o + 2] as number) - REACH.far); y <= y1 && !v; y++) for (let x = Math.max(0, (a[o] as number) - REACH.side); x <= x1; x++) if (plate[y * w + x]) {
      v = 1;
      break;
    }
    (this.near.array as Uint8Array).fill(v, q * 6, q * 6 + 6);
  }
  private markAll(): void {
    for (let q = 0; q < this.quads; q++) this.mark(q);
    this.near.needsUpdate = true;
  }
  /** Quads of the drop whose pixels follow the view ray under the ground (tests, cost). */
  get marched(): number {
    let n = 0;
    for (let q = 0; q < this.quads; q++) n += (this.near.array as Uint8Array)[q * 6] as number;
    return n;
  }
  /** The void runs on around the whole room (cut into pieces, so that only those near a plate cost more). */
  surround(): void {
    const { w, h } = this;
    const m = BEYOND;
    this.quad(-m, -m, w + m, 0);
    this.quad(-m, h, 0, h + m);
    this.quad(w, h, w + m, h + m);
    for (let x = 0; x < w; x += 4) {
      const e = Math.min(w, x + 4);
      this.quad(x, h, e, h + REACH.far);
      this.quad(x, h + REACH.far, e, h + m);
    }
    for (let y = 0; y < h; y += 4) {
      const e = Math.min(h, y + 4);
      this.quad(-m, y, -REACH.side, e);
      this.quad(-REACH.side, y, 0, e);
      this.quad(w, y, w + REACH.side, e);
      this.quad(w + REACH.side, y, w + m, e);
    }
    this.show();
  }
  /** Lid for the tiles marked in `holes` (the plate has none there), and for the margin when the drop surrounds the room. */
  addLid(holes: (i: number) => boolean, around: boolean): void {
    const { w, h } = this;
    const pos: number[] = [];
    const quad = (ax: number, ay: number, bx: number, by: number): void => void pos.push(ax, 0, ay, ax, 0, by, bx, 0, by, ax, 0, ay, bx, 0, by, bx, 0, ay);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; ) {
      if (!holes(y * w + x)) {
        x++;
        continue;
      }
      let e = x + 1;
      while (e < w && holes(y * w + e)) e++;
      quad(x, y, e, y + 1);
      x = e;
    }
    const m = BEYOND;
    if (around) {
      quad(-m, -m, w + m, 0);
      quad(-m, h, w + m, h + m);
      quad(-m, 0, 0, h);
      quad(w, 0, w + m, h);
    }
    if (pos.length === 0) return;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    this.lid = new Mesh(g, new MeshBasicMaterial({ color: 0x2c2733, fog: false }));
    this.lid.position.y = -0.004;
    this.lid.frustumCulled = false;
    this.lid.name = 'ab.lid';
  }
  private show(): void {
    this.geo.setDrawRange(0, this.quads * 6);
    this.pos.needsUpdate = true;
    this.near.needsUpdate = true;
    this.mesh.visible = true;
  }
  private cover(i: number): void {
    const { w, h, covered } = this;
    const x = i % w;
    const y = (i - x) / w;
    let grown = false;
    for (let ty = Math.max(0, y - 1); ty <= Math.min(h - 1, y + 1); ty++) for (let tx = Math.max(0, x - 1); tx <= Math.min(w - 1, x + 1); tx++) {
      const j = ty * w + tx;
      if (covered[j]) continue;
      covered[j] = 1;
      this.quad(tx, ty, tx + 1, ty + 1);
      grown = true;
    }
    if (grown) this.show();
  }

  /** Light from below: its strength (default: the room's own) and colour (default: corona gold). */
  shine(strength: number, color: number = GOLD): void {
    this.light = strength;
    this.goldTo.set(color);
  }
  /** Chains that still hold the sun, 0..6. */
  holdBy(chains: number): void {
    this.sun.w = chains / 6;
  }
  get shining(): number {
    return this.light;
  }

  update(dt: number): void {
    const k = Math.min(1, dt * 1.6);
    this.sun.z += (this.light - this.sun.z) * k;
    this.gold.lerp(this.goldTo, k);
    if (!this.moving) return;
    const { now, target } = this;
    const step = Math.min(0.1, dt);
    let busy = false;
    for (let i = 0; i < now.length; i++) {
      const to = target[i] as number;
      const v = now[i] as number;
      if (v === to) continue;
      const s = step * (SPEED[i & 3] as number);
      now[i] = Math.abs(to - v) <= s ? to : v + Math.sign(to - v) * s;
      this.touch(i >> 2);
      busy = true;
    }
    this.moving = busy;
    if (this.x1 >= 0) this.soften();
  }

  /** Write the touched part of the field. */
  private soften(): void {
    const { w, h, now, bytes } = this;
    const ax = Math.max(0, this.x0 - 1);
    const bx = Math.min(w - 1, this.x1 + 1);
    const ay = Math.max(0, this.y0 - 1);
    const by = Math.min(h - 1, this.y1 + 1);
    for (let ty = ay * 2; ty <= by * 2 + 1; ty++) {
      const y = ty >> 1;
      const ky = KERNEL[(ty & 1) as 0 | 1];
      for (let tx = ax * 2; tx <= bx * 2 + 1; tx++) {
        const x = tx >> 1;
        const kx = KERNEL[(tx & 1) as 0 | 1];
        const o = (ty * w * 2 + tx) * 4;
        for (let c = 0; c < 4; c++) {
          let s = 0;
          for (let j = 0; j < 3; j++) {
            const row = Math.min(h - 1, Math.max(0, y + j - 1)) * w;
            for (let i = 0; i < 3; i++) s += (now[(row + Math.min(w - 1, Math.max(0, x + i - 1))) * 4 + c] as number) * (kx[i] as number) * (ky[j] as number);
          }
          bytes[o + c] = s * 255;
        }
      }
    }
    this.texture.needsUpdate = true;
    this.x0 = this.y0 = 1e9;
    this.x1 = this.y1 = -1;
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
    this.texture.dispose();
    releaseCells();
    this.lid?.geometry.dispose();
    (this.lid?.material as MeshBasicMaterial | undefined)?.dispose();
  }
}
