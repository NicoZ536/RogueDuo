/**
 * Portrait studio: renders a model with an idle animation into 2D canvases (menus, bestiary) through ONE shared
 * offscreen render target on the game's WebGL context — no second context, no extra canvases on the GPU.
 *
 * Pipeline per portrait frame: studio scene (three-point light profile 'portrait') → MSAA HDR target → the
 * renderer's composite shader (tone map + grade, alpha kept) → RGBA8 target → readPixels → putImageData.
 * Animated portraits redraw at ~30 Hz; static ones render once.
 */
import { Color, HalfFloatType, LinearFilter, NoColorSpace, PerspectiveCamera, RGBAFormat, Scene, UnsignedByteType, Vector4, WebGLRenderTarget } from 'three';
import type { WebGLRenderer } from 'three';
import { DB } from '../../data/registry';
import type { WeaponFamilyId } from '../../shared/ids';
import type { PortraitOptions } from '../api';
import { createAnimInput } from '../anim/animator';
import type { PostPipeline } from '../core/post';
import { neutralLightMap } from '../ink/shared';
import { getLightProfile } from '../lighting/profile';
import { LightRig } from '../lighting/rig';
import { ModelInstance } from '../models/instance';
import { sharedCharacterUniforms } from '../models/material';
import { getModel } from '../models/registry';
import type { ModelHint } from '../models/registry';

const MAX_SIZE = 512;
const DEG = Math.PI / 180;

interface Portrait {
  instance: ModelInstance;
  target: HTMLCanvasElement;
  ctx2d: CanvasRenderingContext2D | null;
  image: ImageData | null;
  px: number;
  /** CSS size (hatch spacing is authored in CSS pixels). */
  size: number;
  animated: boolean;
  yaw: number;
  tint: Color | null;
  accum: number;
  rendered: boolean;
  disposed: boolean;
}

export class PortraitStudio {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(26, 1, 0.1, 60);
  private readonly lights: LightRig;
  private hdr: WebGLRenderTarget | null = null;
  private ldr: WebGLRenderTarget | null = null;
  private pixels: Uint8Array = new Uint8Array(0);
  private size = 0;
  private readonly input = createAnimInput();
  private readonly savedRim = new Color();
  private readonly savedXf = new Vector4();
  private readonly clear = new Color();
  private time = 0;
  private readonly portraits = new Set<Portrait>();

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly post: PostPipeline,
  ) {
    this.lights = new LightRig(this.scene, null);
    this.lights.setProfile(getLightProfile('portrait'));
    this.lights.key.castShadow = false;
    this.scene.fog = null;
  }

  private ensureTargets(px: number): void {
    if (px <= this.size && this.hdr && this.ldr) return;
    this.size = Math.min(MAX_SIZE, Math.max(px, 64));
    this.hdr?.dispose();
    this.ldr?.dispose();
    this.hdr = new WebGLRenderTarget(this.size, this.size, {
      type: this.post.hdr ? HalfFloatType : UnsignedByteType,
      format: RGBAFormat,
      colorSpace: NoColorSpace,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      depthBuffer: true,
      samples: 4,
    });
    this.ldr = new WebGLRenderTarget(this.size, this.size, { type: UnsignedByteType, format: RGBAFormat, colorSpace: NoColorSpace, depthBuffer: false });
    this.pixels = new Uint8Array(this.size * this.size * 4);
  }

  create(kind: 'class' | 'enemy' | 'npc' | 'summon', id: string, target: HTMLCanvasElement, opts: PortraitOptions): { update(dt: number): void; dispose(): void } {
    let modelId = id;
    const hint: ModelHint = { kind };
    if (kind === 'class') {
      const d = DB.classes.find(id);
      modelId = d?.model ?? id;
      hint.color = d?.color;
    } else if (kind === 'enemy') {
      const d = DB.enemies.find(id);
      modelId = d?.model ?? id;
      hint.category = d?.category;
      hint.flying = d?.flying;
    } else if (kind === 'summon') modelId = DB.summons.find(id)?.model ?? id;
    else {
      const d = DB.npcs.find(id);
      modelId = d?.model ?? id;
      hint.color = d?.color;
    }
    const template = getModel(modelId, (opts.weapon as WeaponFamilyId | undefined) ?? null, hint);
    const instance = new ModelInstance(template);
    instance.mesh.castShadow = false;
    instance.animator.reset(1);
    const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
    const px = Math.min(MAX_SIZE, Math.max(32, Math.round(opts.size * dpr)));
    target.width = px;
    target.height = px;
    const p: Portrait = {
      instance,
      target,
      ctx2d: target.getContext('2d'),
      image: null,
      px,
      size: opts.size,
      animated: !!opts.animated,
      yaw: (opts.yaw ?? template.recipe.portrait?.yaw ?? 20) * DEG,
      tint: opts.tint && /^#[0-9a-f]{6}$/i.test(opts.tint) ? new Color(opts.tint) : null,
      accum: 1,
      rendered: false,
      disposed: false,
    };
    this.portraits.add(p);
    this.draw(p, 0);
    return {
      update: (dt: number) => {
        if (p.disposed) return;
        if (!p.animated && p.rendered) return;
        p.accum += dt;
        if (p.accum < 1 / 30) return;
        const step = p.accum;
        p.accum = 0;
        this.draw(p, step);
      },
      dispose: () => {
        if (p.disposed) return;
        p.disposed = true;
        this.portraits.delete(p);
        instance.dispose();
      },
    };
  }

  private draw(p: Portrait, dt: number): void {
    const r = this.renderer;
    if (r.getContext().isContextLost()) return;
    this.ensureTargets(p.px);
    const hdr = this.hdr as WebGLRenderTarget;
    const ldr = this.ldr as WebGLRenderTarget;
    const inst = p.instance;
    const tpl = inst.template;
    this.time += dt;

    // pose
    inst.animate(dt, this.input);
    if (p.tint) inst.setAccent(p.tint, tpl.glow);
    inst.setTransform(0, 0, 0, p.yaw, tpl.scale);
    inst.mesh.visible = true;

    // frame the model: slightly from above, like the game sees it but closer
    const h = Math.max(0.4, tpl.height);
    // held weapons inflate the bind-pose radius: frame by the height, widened only for long / broad creatures
    const wide = Math.max(h, Math.min(tpl.radius, h * 0.75) * 1.7);
    const centre = h * (tpl.recipe.portrait?.center ?? 0.55);
    const dist = ((wide * 0.58) / Math.tan((this.camera.fov * DEG) / 2)) * (tpl.recipe.portrait?.zoom ?? 1);
    const pitch = 14 * DEG;
    this.camera.position.set(0, centre + Math.sin(pitch) * dist, Math.cos(pitch) * dist);
    this.camera.lookAt(0, centre, 0);
    this.camera.updateMatrixWorld(true);

    // studio light + rim uniforms (shared with the game scene: saved and restored)
    this.lights.update(dt, 0, 0);
    const rim = sharedCharacterUniforms.uRimColor.value;
    const rimStrength = sharedCharacterUniforms.uRimStrength.value;
    this.savedRim.copy(rim);
    rim.copy(this.lights.state.charRimColor);
    sharedCharacterUniforms.uRimStrength.value = this.lights.state.charRimStrength;

    // no room light, no hero pools, no moss in the studio; its own ink state (the renderer re-applies the game's)
    const ink = sharedCharacterUniforms;
    const prevMap = ink.tLightMap.value;
    this.savedXf.copy(ink.uLightMapXf.value);
    const hero0 = ink.uHero.value[0].w;
    const hero1 = ink.uHero.value[1].w;
    ink.tLightMap.value = neutralLightMap;
    ink.uLightMapXf.value.set(0, 0, 0.5, 0.5);
    ink.uHero.value[0].w = 0;
    ink.uHero.value[1].w = 0;
    this.lights.applyInk(ink, p.px / Math.max(1, p.size));

    const prevTarget = r.getRenderTarget();
    const prevAutoClear = r.autoClear;
    const prevAlpha = r.getClearAlpha();
    r.getClearColor(this.clear);
    const prevShadows = r.shadowMap.enabled;
    r.shadowMap.enabled = false;
    r.autoClear = true;
    r.setClearColor(0x000000, 0);

    this.scene.add(inst.mesh);
    r.setRenderTarget(hdr);
    hdr.viewport.set(0, 0, p.px, p.px);
    hdr.scissor.set(0, 0, p.px, p.px);
    hdr.scissorTest = true;
    r.render(this.scene, this.camera);
    this.scene.remove(inst.mesh);

    ldr.viewport.set(0, 0, this.size, this.size);
    this.post.render(this.lights.state.grade, this.time, ldr, hdr.texture, true);

    // the portrait occupies the lower-left px × px block of the shared targets
    const scale = p.px / this.size;
    const srcPx = Math.max(1, Math.round(this.size * scale));
    r.readRenderTargetPixels(ldr, 0, 0, srcPx, srcPx, this.pixels);

    r.setRenderTarget(prevTarget);
    r.setClearColor(this.clear, prevAlpha);
    r.autoClear = prevAutoClear;
    r.shadowMap.enabled = prevShadows;
    rim.copy(this.savedRim);
    ink.tLightMap.value = prevMap;
    ink.uLightMapXf.value.copy(this.savedXf);
    ink.uHero.value[0].w = hero0;
    ink.uHero.value[1].w = hero1;
    sharedCharacterUniforms.uRimStrength.value = rimStrength;

    const ctx = p.ctx2d;
    if (!ctx) return;
    if (!p.image || p.image.width !== srcPx) p.image = ctx.createImageData(srcPx, srcPx);
    const data = p.image.data;
    const row = srcPx * 4;
    // WebGL rows are bottom-up
    for (let y = 0; y < srcPx; y++) {
      const src = (srcPx - 1 - y) * row;
      data.set(this.pixels.subarray(src, src + row), y * row);
    }
    ctx.putImageData(p.image, 0, 0);
    p.rendered = true;
  }

  dispose(): void {
    for (const p of this.portraits) {
      p.disposed = true;
      p.instance.dispose();
    }
    this.portraits.clear();
    this.hdr?.dispose();
    this.ldr?.dispose();
    this.lights.dispose();
  }
}
