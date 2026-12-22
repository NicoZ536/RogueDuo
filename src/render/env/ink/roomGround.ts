/**
 * The painted floor of one room: ground drawing + light cookie as textures, the plate and pit meshes, and local
 * repaints when tiles change. Everything long runs in resumable pieces (core/steps.ts) or in the ground worker.
 */
import { ClampToEdgeWrapping, Color, DataTexture, Group, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, SRGBColorSpace, UnsignedByteType } from 'three';
import type { RoomLayout } from '../../../sim/api';
import type { Steps } from '../../core/steps';
import { uploadPixelsSteps } from '../../core/upload';
import type { EnvContext } from '../environment';
import type { GroundProp, GroundStyle, PaintOptions } from '../inkGround';
import { requestGround } from './groundWorker';
import type { GroundTicket, PaintedGround } from './groundWorker';
import { buildGroundPlate, buildPits } from './terrain';
import type { PitLook } from './terrain';

/** A repainted spot is solid up to PATCH_IN metres around a changed tile centre and faded out at PATCH_OUT. */
const PATCH_IN = 1.3;
const PATCH_OUT = 2.4;
/** Resolution of the blend mask (cells per metre). */
const MASK = 8;

function sampling(t: DataTexture, name: string): DataTexture {
  t.magFilter = LinearFilter;
  t.wrapS = ClampToEdgeWrapping;
  t.wrapT = ClampToEdgeWrapping;
  t.name = name;
  return t;
}

const builtEdges = (style: GroundStyle): boolean | 'walls' => (style.plan?.smooth !== true || style.plan.squareHoles ? false : style.plan.wallEdges ? 'walls' : true);

export class RoomGround {
  readonly group = new Group();
  private meshes: { dispose(): void }[] = [];

  private constructor(
    private readonly art: PaintedGround | null,
    private readonly colorTex: DataTexture,
    readonly lightTex: DataTexture | null,
    private readonly opts: PaintOptions,
    private readonly island: boolean,
    /** Slanted edges at holes; the kit builds the masonry below them. */
    private readonly built: boolean | 'walls',
    private readonly pit?: PitLook,
  ) {}

  static *create(layout: RoomLayout, style: GroundStyle, opts: PaintOptions, ticket: GroundTicket, low: boolean, gpu: EnvContext['gpu']): Steps<RoomGround> {
    const art = yield* ticket.finish();
    let out: RoomGround;
    if (art) {
      const ct = sampling(new DataTexture(art.pixels, art.width, art.height, RGBAFormat, UnsignedByteType), 'rde.env.ground');
      ct.colorSpace = SRGBColorSpace;
      ct.minFilter = LinearMipmapLinearFilter;
      ct.generateMipmaps = true;
      ct.anisotropy = low ? 1 : 4;
      const lt = sampling(new DataTexture(art.light, art.lightW, art.lightH, RGBAFormat, UnsignedByteType), 'rde.env.cookie');
      lt.minFilter = LinearFilter;
      lt.needsUpdate = true;
      out = new RoomGround(art, ct, lt, opts, style.island === true, builtEdges(style), style.pit);
      let done = false;
      try {
        if (gpu) {
          yield* uploadPixelsSteps(gpu.renderer, ct, art.pixels, art.width, 0, 0, art.width, art.height);
          gpu.renderer.initTexture(lt);
          yield;
        } else ct.needsUpdate = true;
        done = true;
      } finally {
        if (!done) out.dispose(); // cancelled half way
      }
    } else {
      // no canvas (tests / exotic hosts): flat tone, neutral cookie
      const c = new Color(style.earth);
      const dt = new DataTexture(new Uint8Array([Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255), 255]), 1, 1, RGBAFormat, UnsignedByteType);
      dt.colorSpace = SRGBColorSpace;
      dt.needsUpdate = true;
      dt.name = 'rde.env.ground';
      out = new RoomGround(null, dt, null, opts, style.island === true, builtEdges(style), style.pit);
    }
    out.rebuildMeshes(layout);
    return out;
  }

  /** Plate (with holes at pits) and pit walls; cheap enough to follow a collapsing floor in the same frame. */
  rebuildMeshes(layout: RoomLayout): void {
    for (const d of this.meshes) d.dispose();
    this.group.clear();
    const plate = buildGroundPlate(layout, this.colorTex, this.island, this.built);
    this.group.add(plate.mesh);
    this.meshes = [...plate.disposables];
    const pits = this.built ? null : buildPits(layout, this.island, this.pit);
    if (pits) {
      this.group.add(pits.mesh);
      this.meshes.push(...pits.disposables);
    }
  }

  /**
   * Repaint the surroundings of changed tiles. The drawing elsewhere stays exactly as it was: the painter runs on a
   * window around the tiles and the result is blended in with soft edges.
   */
  *patch(layout: RoomLayout, style: GroundStyle, props: readonly GroundProp[], changed: readonly number[], gpu: EnvContext['gpu'], background: boolean): Steps {
    const { art, lightTex } = this;
    if (!art || !lightTex || changed.length === 0) return;
    const W = layout.w;
    const region = patchRegion(changed, W, layout.h);
    const ticket = requestGround(layout, style, props, { ...this.opts, region }, background);
    let spot: PaintedGround | null = null;
    try {
      spot = yield* ticket.finish();
    } finally {
      if (!spot) ticket.abandon();
    }
    if (!spot) return;
    const mask = patchMask(changed, W, region);
    const S = this.opts.ppm;
    const L = this.opts.lightPpm;
    const ox = Math.round(region.x * S);
    const oy = Math.round(region.y * S);
    yield* blendRows(art.pixels, art.width, art.height, ox, oy, spot.pixels, spot.width, 0, 0, spot.width, spot.height, mask, region.w * MASK, MASK / S);
    const lx = Math.floor(region.x * L);
    const ly = Math.floor(region.y * L);
    yield* blendRows(art.light, art.lightW, art.lightH, lx, ly, spot.light, spot.lightW, lx, ly, Math.ceil(region.w * L), Math.ceil(region.h * L), mask, region.w * MASK, MASK / L);
    lightTex.needsUpdate = true;
    const w = Math.min(spot.width, art.width - ox);
    const h = Math.min(spot.height, art.height - oy);
    if (gpu) yield* uploadPixelsSteps(gpu.renderer, this.colorTex, art.pixels, art.width, ox, oy, w, h);
    else this.colorTex.needsUpdate = true;
  }

  dispose(): void {
    for (const d of this.meshes) d.dispose();
    this.meshes = [];
    this.colorTex.dispose();
    this.lightTex?.dispose();
    this.group.clear();
  }
}

/** Window (whole metres) around changed tiles, wide enough for the soft edge. */
export function patchRegion(changed: readonly number[], w: number, h: number): { x: number; y: number; w: number; h: number } {
  let x0 = w;
  let y0 = h;
  let x1 = 0;
  let y1 = 0;
  for (const i of changed) {
    const x = i % w;
    const y = Math.floor(i / w);
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x + 1);
    y1 = Math.max(y1, y + 1);
  }
  const pad = Math.ceil(PATCH_OUT);
  x0 = Math.max(0, x0 - pad);
  y0 = Math.max(0, y0 - pad);
  return { x: x0, y: y0, w: Math.min(w, x1 + pad) - x0, h: Math.min(h, y1 + pad) - y0 };
}

/** 0..1 blend weights around the changed tiles, MASK cells per metre. */
export function patchMask(changed: readonly number[], w: number, region: { x: number; y: number; w: number; h: number }): Float32Array {
  const mw = region.w * MASK;
  const mh = region.h * MASK;
  const out = new Float32Array(mw * mh);
  const reach = Math.ceil(PATCH_OUT * MASK);
  for (const i of changed) {
    const cx = ((i % w) + 0.5 - region.x) * MASK;
    const cy = (Math.floor(i / w) + 0.5 - region.y) * MASK;
    for (let y = Math.max(0, Math.floor(cy - reach)); y < Math.min(mh, cy + reach); y++) for (let x = Math.max(0, Math.floor(cx - reach)); x < Math.min(mw, cx + reach); x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / MASK;
      const k = Math.max(0, Math.min(1, (PATCH_OUT - d) / (PATCH_OUT - PATCH_IN)));
      const o = y * mw + x;
      if (k > (out[o] as number)) out[o] = k;
    }
  }
  return out;
}

/** dst = mix(dst, src, mask) for RGBA8 windows; `cell` = mask cells per pixel. */
function* blendRows(dst: Uint8Array | Uint8ClampedArray, dstW: number, dstH: number, dx: number, dy: number, src: Uint8Array | Uint8ClampedArray, srcW: number, sx: number, sy: number, w: number, h: number, mask: Float32Array, maskW: number, cell: number): Steps {
  const maskH = mask.length / maskW;
  const cols = Math.min(w, dstW - dx, srcW - sx);
  const rows = Math.min(h, dstH - dy, src.length / 4 / srcW - sy);
  for (let y = 0; y < rows; y++) {
    const my = (y + 0.5) * cell - 0.5;
    const y0 = Math.max(0, Math.floor(my));
    const y1 = Math.min(maskH - 1, y0 + 1);
    const ty = Math.max(0, my - y0);
    for (let x = 0; x < cols; x++) {
      const mx = (x + 0.5) * cell - 0.5;
      const x0 = Math.max(0, Math.floor(mx));
      const x1 = Math.min(maskW - 1, x0 + 1);
      const tx = Math.max(0, mx - x0);
      const a = (mask[y0 * maskW + x0] as number) * (1 - tx) + (mask[y0 * maskW + x1] as number) * tx;
      const b = (mask[y1 * maskW + x0] as number) * (1 - tx) + (mask[y1 * maskW + x1] as number) * tx;
      const k = a * (1 - ty) + b * ty;
      if (k <= 0.002) continue;
      const o = ((dy + y) * dstW + dx + x) * 4;
      const i = ((sy + y) * srcW + sx + x) * 4;
      for (let c = 0; c < 4; c++) dst[o + c] = Math.round((dst[o + c] as number) * (1 - k) + (src[i + c] as number) * k);
    }
    if ((y & 7) === 7) yield;
  }
  yield;
}
