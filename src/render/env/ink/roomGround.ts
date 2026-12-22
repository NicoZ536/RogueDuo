/**
 * The painted floor of one room: ground drawing + light cookie as textures, the plate and pit meshes, and local
 * repaints when tiles change. Everything long runs in resumable pieces (core/steps.ts).
 */
import { CanvasTexture, ClampToEdgeWrapping, Color, DataTexture, Group, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, SRGBColorSpace, UnsignedByteType } from 'three';
import type { Texture } from 'three';
import type { RoomLayout } from '../../../sim/api';
import type { Steps } from '../../core/steps';
import { uploadCanvasSteps } from '../../core/upload';
import { blob, createCanvas } from '../ground/strokes';
import type { Ctx } from '../ground/strokes';
import type { EnvContext } from '../environment';
import { paintGroundSteps } from '../inkGround';
import type { GroundProp, GroundStyle, PaintOptions } from '../inkGround';
import { buildGroundPlate, buildPits } from './terrain';

/** A repainted spot is solid up to PATCH_IN metres around a changed tile centre and faded out at PATCH_OUT. */
const PATCH_IN = 1.3;
const PATCH_OUT = 2.4;

export class RoomGround {
  readonly group = new Group();
  readonly lightTex: DataTexture | null;
  private meshes: { dispose(): void }[] = [];

  private constructor(
    private readonly colorTex: Texture,
    lightTex: DataTexture | null,
    private readonly ctx2d: Ctx | null,
    private readonly opts: PaintOptions,
  ) {
    this.lightTex = lightTex;
  }

  static *create(layout: RoomLayout, style: GroundStyle, props: readonly GroundProp[], opts: PaintOptions, low: boolean, gpu: EnvContext['gpu']): Steps<RoomGround> {
    const art = yield* paintGroundSteps(layout, style, props, opts);
    let out: RoomGround;
    if (art) {
      const ct = new CanvasTexture(art.color as HTMLCanvasElement);
      ct.version = 0; // uploaded in bands below, or on first use when there is no GPU access
      ct.colorSpace = SRGBColorSpace;
      ct.wrapS = ClampToEdgeWrapping;
      ct.wrapT = ClampToEdgeWrapping;
      ct.minFilter = LinearMipmapLinearFilter;
      ct.magFilter = LinearFilter;
      ct.generateMipmaps = true;
      ct.anisotropy = low ? 1 : 4;
      ct.flipY = false;
      ct.name = 'rde.env.ground';
      const lt = new DataTexture(art.light, art.lightW, art.lightH, RGBAFormat, UnsignedByteType);
      lt.minFilter = LinearFilter;
      lt.magFilter = LinearFilter;
      lt.wrapS = ClampToEdgeWrapping;
      lt.wrapT = ClampToEdgeWrapping;
      lt.needsUpdate = true;
      lt.name = 'rde.env.cookie';
      const ctx2d = art.color.getContext('2d', { willReadFrequently: true }) as Ctx;
      out = new RoomGround(ct, lt, ctx2d, opts);
      let done = false;
      try {
        if (gpu) {
          yield* uploadCanvasSteps(gpu.renderer, ct, ctx2d, 0, 0, art.color.width, art.color.height);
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
      out = new RoomGround(dt, null, null, opts);
    }
    out.rebuildMeshes(layout);
    return out;
  }

  /** Plate (with holes at pits) and pit walls; cheap enough to follow a collapsing floor in the same frame. */
  rebuildMeshes(layout: RoomLayout): void {
    for (const d of this.meshes) d.dispose();
    this.group.clear();
    const plate = buildGroundPlate(layout, this.colorTex);
    this.group.add(plate.mesh);
    this.meshes = [...plate.disposables];
    const pits = buildPits(layout);
    if (pits) {
      this.group.add(pits.mesh);
      this.meshes.push(...pits.disposables);
    }
  }

  /**
   * Repaint the surroundings of changed tiles. The drawing elsewhere stays exactly as it was: the painter runs on a
   * window around the tiles and the result is blended in with soft edges.
   */
  *patch(layout: RoomLayout, style: GroundStyle, props: readonly GroundProp[], changed: readonly number[], gpu: EnvContext['gpu']): Steps {
    const main = this.ctx2d;
    const lightTex = this.lightTex;
    if (!main || !lightTex || changed.length === 0) return;
    const W = layout.w;
    let x0 = W;
    let y0 = layout.h;
    let x1 = 0;
    let y1 = 0;
    for (const i of changed) {
      const x = i % W;
      const y = Math.floor(i / W);
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x + 1);
      y1 = Math.max(y1, y + 1);
    }
    const pad = Math.ceil(PATCH_OUT);
    x0 = Math.max(0, x0 - pad);
    y0 = Math.max(0, y0 - pad);
    x1 = Math.min(W, x1 + pad);
    y1 = Math.min(layout.h, y1 + pad);
    const region = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    const art = yield* paintGroundSteps(layout, style, props, { ...this.opts, region });
    if (!art) return;
    // soft mask around the changed tiles, small and scaled up
    const M = 8;
    const mask = createCanvas(region.w * M, region.h * M);
    const mctx = mask ? (mask.getContext('2d') as Ctx | null) : null;
    const patch = art.color.getContext('2d') as Ctx | null;
    if (!mask || !mctx || !patch) return;
    for (const i of changed) {
      const cx = (i % W) + 0.5 - x0;
      const cy = Math.floor(i / W) + 0.5 - y0;
      for (let k = 0; k < 3; k++) blob(mctx, cx * M, cy * M, PATCH_OUT * M, '#fff', 1);
    }
    patch.globalCompositeOperation = 'destination-in';
    patch.drawImage(mask as CanvasImageSource, 0, 0, art.color.width, art.color.height);
    const S = this.opts.ppm;
    main.drawImage(art.color as CanvasImageSource, x0 * S, y0 * S);
    main.getImageData(0, 0, 1, 1);
    yield;
    const light = lightTex.image.data as Uint8Array;
    const L = this.opts.lightPpm;
    const lx1 = Math.min(art.lightW, Math.ceil(x1 * L));
    const ly1 = Math.min(art.lightH, Math.ceil(y1 * L));
    for (let ly = Math.floor(y0 * L); ly < ly1; ly++) {
      for (let lx = Math.floor(x0 * L); lx < lx1; lx++) {
        const mx = (lx + 0.5) / L;
        const my = (ly + 0.5) / L;
        let d2 = Infinity;
        for (const i of changed) d2 = Math.min(d2, (mx - (i % W) - 0.5) ** 2 + (my - Math.floor(i / W) - 0.5) ** 2);
        const k = Math.max(0, Math.min(1, (PATCH_OUT - Math.sqrt(d2)) / (PATCH_OUT - PATCH_IN)));
        if (k <= 0) continue;
        const o = (ly * art.lightW + lx) * 4;
        for (let c = 0; c < 4; c++) light[o + c] = Math.round((light[o + c] as number) * (1 - k) + (art.light[o + c] as number) * k);
      }
      if ((ly & 3) === 3) yield;
    }
    lightTex.needsUpdate = true;
    if (gpu) yield* uploadCanvasSteps(gpu.renderer, this.colorTex, main, Math.round(x0 * S), Math.round(y0 * S), art.color.width, art.color.height);
    else this.colorTex.needsUpdate = true;
  }

  dispose(): void {
    for (const d of this.meshes) d.dispose();
    this.meshes = [];
    this.colorTex.dispose();
    this.lightTex?.dispose();
    this.group.clear();
    // hand the pixels back right away: phones cap the total canvas memory and collect late
    if (this.ctx2d) {
      this.ctx2d.canvas.width = 0;
      this.ctx2d.canvas.height = 0;
    }
  }
}
