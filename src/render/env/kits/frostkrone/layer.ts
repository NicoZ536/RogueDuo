/**
 * The frost layer: chasms, sheets of ice, cracks and rime of a room in one mesh over the painted ground (one draw
 * call). State lives per tile; a field texture of twice that resolution carries it softened, so every edge is a
 * curve. While something changes (ice that breaks, a floor that freezes) only the touched part is computed again.
 */
import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, DataTexture, LinearFilter, Mesh, MeshBasicMaterial, RGBAFormat, ShaderMaterial, UniformsLib, UniformsUtils, UnsignedByteType, Vector4 } from 'three';
import type { IUniform } from 'three';
import { inkShared } from '../../../ink/shared';
import { LAYER_FRAG, LAYER_VERT } from './layerShader';

/** Channels of the field. */
export const CHASM = 0;
export const ICE = 1;
export const CRACKS = 2;
export const RIME = 3;
/** Share of the full range a tile moves per second. */
const SPEED = [1 / 0.45, 1 / 0.8, 1 / 0.5, 1 / 0.9] as const;
/** Metres the chasm runs on beyond the grid where the room ends in the open. */
export const BEYOND = 14;

export interface Chasm {
  depth: number;
  glacier: boolean;
  /** 0..1 mist that hides the ground, and its brightness. */
  mist: number;
  mistLight: number;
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

export class FrostLayer {
  readonly mesh: Mesh;
  /** Dark lid under the open drop: gives it one depth and saves the painter there (null without a drop). */
  lid: Mesh | null = null;
  private readonly now: Float32Array;
  private readonly target: Float32Array;
  private readonly bytes: Uint8Array;
  private readonly texture: DataTexture;
  private readonly covered: Uint8Array;
  private readonly pos: BufferAttribute;
  private readonly geo = new BufferGeometry();
  private readonly mat: ShaderMaterial;
  private quads = 0;
  private moving = false;
  /** Tiles that changed since the last upload (inclusive bounds). */
  private x0 = 1e9;
  private y0 = 1e9;
  private x1 = -1;
  private y1 = -1;

  constructor(private readonly w: number, private readonly h: number, chasm: Chasm) {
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
    this.texture.name = 'fk.field';
    this.pos = new BufferAttribute(new Float32Array((n + 8) * 18), 3);
    this.geo.setAttribute('position', this.pos);
    this.geo.setDrawRange(0, 0);
    const u = UniformsUtils.merge([UniformsLib.fog]) as Record<string, IUniform>;
    for (const k of ['uInk', 'uEclipseDirW', 'uTime', 'uDetail', 'uGlowB', 'uLightMapXf', 'tInkNoise', 'tLightMap'] as const) u[k] = inkShared[k] as IUniform;
    u.tField = { value: this.texture };
    u.uRoom = { value: new Vector4(1 / w, 1 / h, w, h) };
    u.uDepth = { value: new Vector4(chasm.depth, chasm.glacier ? 1 : 0, chasm.mist, chasm.mistLight) };
    this.mat = new ShaderMaterial({ vertexShader: LAYER_VERT, fragmentShader: LAYER_FRAG, uniforms: u, fog: true, transparent: true, depthWrite: false });
    this.mat.toneMapped = false;
    this.mesh = new Mesh(this.geo, this.mat);
    this.mesh.position.y = 0.02;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    this.mesh.name = 'fk.frost';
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
  }
  /** The chasm runs on around the whole room (plateaus in the open). */
  surround(): void {
    const { w, h } = this;
    const m = BEYOND;
    this.quad(-m, -m, w + m, 0);
    this.quad(-m, h, w + m, h + m);
    this.quad(-m, 0, 0, h);
    this.quad(w, 0, w + m, h);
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
    this.lid = new Mesh(g, new MeshBasicMaterial({ color: 0x05070c, fog: false }));
    this.lid.position.y = -0.004;
    this.lid.frustumCulled = false;
    this.lid.name = 'fk.lid';
  }
  private show(): void {
    this.geo.setDrawRange(0, this.quads * 6);
    this.pos.needsUpdate = true;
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

  update(dt: number): void {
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
    this.lid?.geometry.dispose();
    (this.lid?.material as MeshBasicMaterial | undefined)?.dispose();
  }
}
