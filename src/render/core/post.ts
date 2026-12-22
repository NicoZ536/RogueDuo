/**
 * Lean post-processing pipeline.
 *
 *   scene ─► HDR target (half float, viewport-scaled for dynamic resolution)
 *         ─► bloom: prefilter (soft threshold) + dual-filter down chain + additive tent up chain (4–5 levels)
 *         ─► ink contour: at full scale inside the composite, guided by an edge mask that the bloom prefilter leaves in
 *            its alpha; below full scale (low / medium, dynamic resolution) as a small pass at scene resolution
 *         ─► ONE composite pass: optional FXAA, bloom add, exposure, ACES-like tone map, lift/gamma/gain + tint +
 *            saturation/contrast grading, vignette, dither, sRGB encode ─► canvas (or a given target)
 *
 * No three/examples passes; every pass is a single full-screen triangle.
 */
import {
  AddEquation,
  Camera,
  ClampToEdgeWrapping,
  Color,
  CustomBlending,
  GLSL3,
  HalfFloatType,
  LinearFilter,
  Mesh,
  NoBlending,
  OneFactor,
  BufferGeometry,
  BufferAttribute,
  RGBAFormat,
  RedFormat,
  RawShaderMaterial,
  SRGBColorSpace,
  Scene,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  NoColorSpace,
  DepthTexture,
  NearestFilter,
  UnsignedIntType,
} from 'three';
import type { Texture, WebGLRenderer } from 'three';

import { COMPOSITE_FRAG, DOWN_FRAG, EDGE_FRAG, FS_VERT, PREFILTER_FRAG, UP_FRAG } from './postShaders';

export const MAX_BLOOM_LEVELS = 5;

/** Values the composite pass consumes every frame (owned by the lighting rig's blended profile). */
export interface GradeState {
  exposure: number;
  lift: Vector3;
  gamma: Vector3;
  gain: Vector3;
  tint: Color;
  saturation: number;
  contrast: number;
  bloomThreshold: number;
  bloomKnee: number;
  bloomIntensity: number;
  vignetteIntensity: number;
  vignetteColor: Color;
  /** Ink contour (depth edge) strength 0..1 and colour; crease lines 0..1. */
  outline: number;
  outlineCrease: number;
  inkColor: Color;
}

export function createGradeState(): GradeState {
  return {
    exposure: 1,
    lift: new Vector3(0, 0, 0),
    gamma: new Vector3(1, 1, 1),
    gain: new Vector3(1, 1, 1),
    tint: new Color(1, 1, 1),
    saturation: 1,
    contrast: 1,
    bloomThreshold: 1,
    bloomKnee: 0.5,
    bloomIntensity: 0.6,
    vignetteIntensity: 0.4,
    vignetteColor: new Color(0x05040a),
    outline: 1,
    outlineCrease: 0.5,
    inkColor: new Color(0x0d0916),
  };
}

export interface PostOptions {
  bloom: boolean;
  fxaa: boolean;
  vignette: boolean;
  grading: boolean;
  msaa: boolean;
  /** Ink contours from the depth buffer: 'full' = 9 taps (thick / thin lines + creases), 'lite' = 5 taps. */
  outline?: 'off' | 'lite' | 'full';
}

function fsMaterial(frag: string, uniforms: Record<string, { value: unknown }>, defines?: Record<string, string>): RawShaderMaterial {
  const m = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: FS_VERT,
    fragmentShader: frag,
    uniforms,
    defines: defines ?? {},
    depthTest: false,
    depthWrite: false,
    blending: NoBlending,
  });
  m.toneMapped = false;
  return m;
}

function setDefines(m: RawShaderMaterial, defines: Record<string, string>): void {
  m.defines = defines;
  m.needsUpdate = true;
}

export class PostPipeline {
  /** True when the HDR path (half float colour buffers) is available. */
  readonly hdr: boolean;
  sceneTarget: WebGLRenderTarget;
  /** Fade to colour (scene transitions); 0 = off. */
  fade = 0;
  readonly fadeColor = new Color(0x0b0a10);

  private readonly renderer: WebGLRenderer;
  private readonly fsScene = new Scene();
  private readonly fsCamera = new Camera();
  private readonly fsMesh: Mesh;
  private readonly bloomTargets: WebGLRenderTarget[] = [];
  private bloomLevels = 0;
  private readonly prefilter: RawShaderMaterial;
  private readonly down: RawShaderMaterial;
  private readonly up: RawShaderMaterial;
  /** Scene at output resolution: contours straight from the depth buffer (masked by the bloom prefilter). */
  private readonly composite: RawShaderMaterial;
  /** Scene below output resolution: contours from the edge pass. */
  private readonly compositeScaled: RawShaderMaterial;
  private readonly edge: RawShaderMaterial;
  private edgeTarget: WebGLRenderTarget | null = null;
  private readonly compositeUniforms: Record<string, { value: unknown }>;
  private opts: PostOptions = { bloom: true, fxaa: false, vignette: true, grading: true, msaa: false, outline: 'full' };
  /** Camera clip planes of the scene pass (the outline pass linearises depth with them). */
  near = 0.5;
  far = 140;
  private outW = 1;
  private outH = 1;
  private allocW = 0;
  private allocH = 0;
  private maxScale = 1;
  private scale = 1;
  private readonly vp = new Vector4();
  private readonly uSceneUv = new Vector4(1, 1, 1, 1);
  private readonly uSceneTexel = new Vector2();
  private readonly uSrcTexel = new Vector2();
  private readonly uDepth = new Vector4(0.5, 140, 1, 0.5);
  private readonly uEdge = new Vector4(0.07, 0.2, 1, 0);

  constructor(renderer: WebGLRenderer) {
    this.renderer = renderer;
    const ext = renderer.extensions;
    this.hdr = ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float');

    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.prefilter = fsMaterial(PREFILTER_FRAG, {
      tSrc: { value: null },
      uSrcUv: { value: this.uSceneUv },
      uTexel: { value: this.uSceneTexel },
      uCurve: { value: new Vector3(1, 0.5, 0.5) },
      tDepth: { value: null },
      uDepth: { value: this.uDepth },
    });
    this.down = fsMaterial(DOWN_FRAG, { tSrc: { value: null }, uTexel: { value: this.uSrcTexel } });
    this.up = fsMaterial(UP_FRAG, { tSrc: { value: null }, uTexel: { value: this.uSrcTexel }, uWeight: { value: 1 } });
    this.up.blending = CustomBlending;
    this.up.blendEquation = AddEquation;
    this.up.blendSrc = OneFactor;
    this.up.blendDst = OneFactor;
    this.up.transparent = true;
    this.compositeUniforms = {
      tScene: { value: null },
      tBloom: { value: null },
      uSceneUv: { value: this.uSceneUv },
      uSceneTexel: { value: this.uSceneTexel },
      uBloom: { value: 0.6 },
      uExposure: { value: 1 },
      uLift: { value: new Vector3() },
      uGamma: { value: new Vector3(1, 1, 1) },
      uGain: { value: new Vector3(1, 1, 1) },
      uTint: { value: new Color(1, 1, 1) },
      uSaturation: { value: 1 },
      uContrast: { value: 1 },
      uVignette: { value: new Vector4(0.4, 0.55, 1.45, 1) },
      uVignetteColor: { value: new Color(0x05040a) },
      uFade: { value: 0 },
      uFadeColor: { value: this.fadeColor },
      uTime: { value: 0 },
      tDepth: { value: null },
      tEdge: { value: null },
      uDepth: { value: this.uDepth },
      uEdge: { value: this.uEdge },
      uInkColor: { value: new Color(0x0d0916) },
    };
    this.composite = fsMaterial(COMPOSITE_FRAG, this.compositeUniforms);
    this.compositeScaled = fsMaterial(COMPOSITE_FRAG, this.compositeUniforms);
    this.edge = fsMaterial(EDGE_FRAG, { tDepth: { value: null }, uSceneUv: { value: this.uSceneUv }, uSceneTexel: { value: this.uSceneTexel }, uDepth: { value: this.uDepth }, uEdge: { value: this.uEdge } });
    this.fsMesh = new Mesh(geo, this.composite);
    this.fsMesh.frustumCulled = false;
    this.fsScene.add(this.fsMesh);
    this.fsScene.matrixWorldAutoUpdate = false;
    this.sceneTarget = this.createSceneTarget(4, 4, false);
    this.applyDefines();
  }

  private createSceneTarget(w: number, h: number, msaa: boolean): WebGLRenderTarget {
    const rt = new WebGLRenderTarget(w, h, {
      type: this.hdr ? HalfFloatType : UnsignedByteType,
      format: RGBAFormat,
      colorSpace: this.hdr ? NoColorSpace : SRGBColorSpace,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      wrapS: ClampToEdgeWrapping,
      wrapT: ClampToEdgeWrapping,
      depthBuffer: true,
      stencilBuffer: false,
      generateMipmaps: false,
      samples: msaa ? 4 : 0,
    });
    rt.texture.name = 'rde.scene';
    // the ink contour pass reads the scene depth
    const depth = new DepthTexture(w, h, UnsignedIntType);
    depth.minFilter = NearestFilter;
    depth.magFilter = NearestFilter;
    depth.name = 'rde.sceneDepth';
    rt.depthTexture = depth;
    return rt;
  }

  private createColorTarget(w: number, h: number): WebGLRenderTarget {
    return new WebGLRenderTarget(w, h, {
      type: this.hdr ? HalfFloatType : UnsignedByteType,
      format: RGBAFormat,
      colorSpace: this.hdr ? NoColorSpace : SRGBColorSpace,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
    });
  }

  private applyDefines(): void {
    const base: Record<string, string> = {};
    if (this.opts.fxaa) base.USE_FXAA = '';
    if (this.opts.bloom) base.USE_BLOOM = '';
    if (this.opts.vignette) base.USE_VIGNETTE = '';
    if (this.opts.grading) base.USE_GRADING = '';
    const outline = this.opts.outline ?? 'full';
    const full: Record<string, string> = outline === 'full' ? { OUTLINE_FULL: '' } : {};
    const mask: Record<string, string> = this.opts.bloom && outline !== 'off' ? { OUTLINE_MASK: '' } : {};
    const line: Record<string, string> = outline === 'off' ? {} : { USE_OUTLINE: '' };
    setDefines(this.composite, { ...base, ...line, ...full, ...mask });
    setDefines(this.compositeScaled, outline === 'off' ? base : { ...base, ...line, OUTLINE_PASS: '' });
    setDefines(this.edge, full);
    setDefines(this.prefilter, mask);
  }

  /** True when the change selects other programs (the caller may want to compile them before the next frame). */
  setOptions(o: PostOptions): boolean {
    const prev = this.opts;
    const changed = o.msaa !== prev.msaa || o.bloom !== prev.bloom || o.fxaa !== prev.fxaa || o.vignette !== prev.vignette || o.grading !== prev.grading || (o.outline ?? 'full') !== (prev.outline ?? 'full');
    if (!changed) return false;
    this.opts = { ...o };
    this.applyDefines();
    if (o.msaa !== prev.msaa || o.bloom !== prev.bloom) {
      this.allocW = 0; // force reallocation
      this.setSize(this.outW, this.outH, this.maxScale);
    }
    return true;
  }

  /** Contours come from the separate pass as soon as the scene is smaller than the picture. */
  private get edgePass(): boolean {
    return this.scale < 0.97 && (this.opts.outline ?? 'full') !== 'off';
  }

  private edgePicture(): WebGLRenderTarget {
    let rt = this.edgeTarget;
    if (!rt) {
      rt = new WebGLRenderTarget(this.allocW, this.allocH, { type: UnsignedByteType, format: RedFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
      rt.texture.name = 'rde.edge';
      this.edgeTarget = rt;
    } else if (rt.width !== this.allocW || rt.height !== this.allocH) rt.setSize(this.allocW, this.allocH);
    rt.viewport.set(0, 0, this.vp.z, this.vp.w);
    rt.scissor.set(0, 0, this.vp.z, this.vp.w);
    rt.scissorTest = true;
    return rt;
  }

  /** Output (canvas backing store) size in device pixels and the largest scene scale that may be requested. */
  setSize(outW: number, outH: number, maxScale: number): void {
    this.outW = Math.max(1, Math.floor(outW));
    this.outH = Math.max(1, Math.floor(outH));
    this.maxScale = maxScale;
    const w = Math.max(2, Math.ceil(this.outW * maxScale));
    const h = Math.max(2, Math.ceil(this.outH * maxScale));
    if (w !== this.allocW || h !== this.allocH) {
      this.allocW = w;
      this.allocH = h;
      const wantMsaa = this.opts.msaa;
      if ((this.sceneTarget.samples > 0) !== wantMsaa) {
        this.sceneTarget.dispose();
        this.sceneTarget = this.createSceneTarget(w, h, wantMsaa);
      } else {
        this.sceneTarget.setSize(w, h);
      }
      // bloom chain is sized from the allocation, independent of the dynamic scale
      let bw = Math.max(2, w >> 1);
      let bh = Math.max(2, h >> 1);
      let levels = 0;
      const wanted = this.opts.bloom ? MAX_BLOOM_LEVELS : 0;
      for (let i = 0; i < wanted; i++) {
        if (i > 0 && (bw < 12 || bh < 12)) break;
        let rt = this.bloomTargets[i];
        if (!rt) {
          rt = this.createColorTarget(bw, bh);
          rt.texture.name = 'rde.bloom' + i;
          this.bloomTargets[i] = rt;
        } else {
          rt.setSize(bw, bh);
        }
        levels++;
        bw = Math.max(2, bw >> 1);
        bh = Math.max(2, bh >> 1);
      }
      for (let i = levels; i < this.bloomTargets.length; i++) this.bloomTargets[i]?.dispose();
      this.bloomTargets.length = levels;
      this.bloomLevels = levels;
    }
    this.setScale(this.scale);
  }

  /** Dynamic resolution: choose the active viewport inside the allocated scene target. */
  setScale(scale: number): void {
    this.scale = Math.min(this.maxScale, Math.max(0.1, scale));
    const vw = Math.max(2, Math.min(this.allocW, Math.round(this.outW * this.scale)));
    const vh = Math.max(2, Math.min(this.allocH, Math.round(this.outH * this.scale)));
    this.vp.set(0, 0, vw, vh);
    this.sceneTarget.viewport.set(0, 0, vw, vh);
    this.sceneTarget.scissor.set(0, 0, vw, vh);
    this.sceneTarget.scissorTest = true;
    this.uSceneUv.set(vw / this.allocW, vh / this.allocH, (vw - 0.5) / this.allocW, (vh - 0.5) / this.allocH);
    this.uSceneTexel.set(1 / this.allocW, 1 / this.allocH);
  }

  get sceneWidth(): number {
    return this.vp.z;
  }
  get sceneHeight(): number {
    return this.vp.w;
  }
  get currentScale(): number {
    return this.scale;
  }

  private pass(material: RawShaderMaterial, target: WebGLRenderTarget | null): void {
    this.fsMesh.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.fsScene, this.fsCamera);
  }

  /**
   * Run bloom + composite. `target` null = canvas. `source` defaults to the pipeline's scene target; portraits pass
   * their own HDR target (sourceUv = full texture).
   */
  render(grade: GradeState, time: number, target: WebGLRenderTarget | null = null, source?: Texture, keepAlpha = false): void {
    const r = this.renderer;
    const useOwn = source === undefined;
    const src = useOwn ? this.sceneTarget.texture : source;
    const u = this.compositeUniforms;
    const bloomOn = this.opts.bloom && this.bloomLevels > 0 && useOwn;
    const depth = useOwn ? this.sceneTarget.depthTexture : null;
    this.uDepth.set(this.near, this.far, grade.outline, grade.outlineCrease);
    // the line keeps roughly the same on-screen weight when dynamic resolution lowers the scene scale
    this.uEdge.z = Math.max(1, Math.min(2, (this.outH * this.scale) / 620));
    const edgePass = useOwn && this.edgePass;
    if (edgePass) {
      this.edge.uniforms.tDepth!.value = depth;
      this.pass(this.edge, this.edgePicture());
      u.tEdge!.value = this.edgeTarget!.texture;
    }

    if (bloomOn) {
      const levels = this.bloomLevels;
      const curve = this.prefilter.uniforms.uCurve!.value as Vector3;
      const knee = Math.max(1e-3, grade.bloomKnee);
      curve.set(grade.bloomThreshold, knee, 0.25 / knee);
      this.prefilter.uniforms.tSrc!.value = src;
      this.prefilter.uniforms.tDepth!.value = depth;
      this.pass(this.prefilter, this.bloomTargets[0]!);
      for (let i = 1; i < levels; i++) {
        const from = this.bloomTargets[i - 1]!;
        this.down.uniforms.tSrc!.value = from.texture;
        this.uSrcTexel.set(1 / from.width, 1 / from.height);
        this.pass(this.down, this.bloomTargets[i]!);
      }
      const prevAutoClear = r.autoClear;
      r.autoClear = false;
      for (let i = levels - 2; i >= 0; i--) {
        const from = this.bloomTargets[i + 1]!;
        this.up.uniforms.tSrc!.value = from.texture;
        this.uSrcTexel.set(0.5 / from.width, 0.5 / from.height);
        this.pass(this.up, this.bloomTargets[i]!);
      }
      r.autoClear = prevAutoClear;
      u.tBloom!.value = this.bloomTargets[0]!.texture;
      u.uBloom!.value = grade.bloomIntensity / levels;
    } else {
      u.tBloom!.value = null;
      u.uBloom!.value = 0;
    }

    u.tScene!.value = src;
    u.uExposure!.value = grade.exposure;
    (u.uLift!.value as Vector3).copy(grade.lift);
    (u.uGamma!.value as Vector3).set(1 / Math.max(0.2, grade.gamma.x), 1 / Math.max(0.2, grade.gamma.y), 1 / Math.max(0.2, grade.gamma.z));
    (u.uGain!.value as Vector3).copy(grade.gain);
    (u.uTint!.value as Color).copy(grade.tint);
    u.uSaturation!.value = grade.saturation;
    u.uContrast!.value = grade.contrast;
    const vig = u.uVignette!.value as Vector4;
    vig.x = grade.vignetteIntensity;
    vig.w = target ? target.width / Math.max(1, target.height) : this.outW / this.outH;
    (u.uVignetteColor!.value as Color).copy(grade.vignetteColor);
    u.uFade!.value = useOwn ? this.fade : 0; // portraits do not take part in room transitions
    u.uTime!.value = time % 64;
    u.tDepth!.value = depth;
    (u.uInkColor!.value as Color).copy(grade.inkColor);

    let mat = edgePass ? this.compositeScaled : this.composite;
    if (!useOwn) mat = this.portraitComposite(keepAlpha);
    if (!useOwn) {
      this.savedUv.copy(this.uSceneUv);
      this.savedTexel.copy(this.uSceneTexel);
      const img = src.image as { width: number; height: number };
      this.uSceneUv.set(1, 1, 1, 1);
      this.uSceneTexel.set(1 / img.width, 1 / img.height);
    }
    this.pass(mat, target);
    if (!useOwn) {
      this.uSceneUv.copy(this.savedUv);
      this.uSceneTexel.copy(this.savedTexel);
    }
  }

  /** Compile the current pass programs without blocking (loading screen). */
  async compile(): Promise<void> {
    const mats = [this.compositeScaled, this.edge, ...(this.opts.bloom ? [this.prefilter, this.down, this.up] : [])];
    if (this.maxScale >= 0.97) mats.push(this.composite);
    const group = new Scene();
    for (const m of mats) group.add(new Mesh(this.fsMesh.geometry, m));
    await this.renderer.compileAsync(group, this.fsCamera);
  }

  /** Nothing but the fade colour (room transitions): one clear, no passes. */
  clearToFade(): void {
    const r = this.renderer;
    r.getClearColor(this.savedClear);
    const alpha = r.getClearAlpha();
    r.setRenderTarget(null);
    r.setClearColor(this.fadeSrgb.copy(this.fadeColor).convertLinearToSRGB(), 1);
    r.clear(true, false, false);
    r.setClearColor(this.savedClear, alpha);
  }
  private readonly savedClear = new Color();
  private readonly fadeSrgb = new Color();

  private readonly savedUv = new Vector4();
  private readonly savedTexel = new Vector2();
  private portraitMat: RawShaderMaterial | null = null;
  private portraitComposite(keepAlpha: boolean): RawShaderMaterial {
    if (!this.portraitMat) {
      const defines: Record<string, string> = { USE_GRADING: '', USE_FXAA: '' };
      if (keepAlpha) defines.KEEP_ALPHA = '';
      this.portraitMat = fsMaterial(COMPOSITE_FRAG, this.compositeUniforms, defines);
    }
    return this.portraitMat;
  }

  /** Number of full-screen passes the current configuration issues per frame. */
  get passCount(): number {
    return 1 + (this.edgePass ? 1 : 0) + (this.opts.bloom && this.bloomLevels > 0 ? 1 + (this.bloomLevels - 1) * 2 : 0);
  }

  dispose(): void {
    this.sceneTarget.dispose();
    for (const t of this.bloomTargets) t.dispose();
    this.bloomTargets.length = 0;
    this.prefilter.dispose();
    this.down.dispose();
    this.up.dispose();
    this.composite.dispose();
    this.compositeScaled.dispose();
    this.edge.dispose();
    this.edgeTarget?.dispose();
    this.portraitMat?.dispose();
    this.fsMesh.geometry.dispose();
  }
}
