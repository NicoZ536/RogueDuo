/**
 * Lean post-processing pipeline.
 *
 *   scene ─► HDR target (half float, viewport-scaled for dynamic resolution)
 *         ─► bloom: prefilter (soft threshold) + dual-filter down chain + additive tent up chain (4–5 levels)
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

export const MAX_BLOOM_LEVELS = 5;

const FS_VERT = /* glsl */ `
precision highp float;
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const PREFILTER_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec4 uSrcUv;      // xy = uv scale of the active viewport, zw = max uv (clamp)
uniform vec2 uTexel;      // source texel size
uniform vec3 uCurve;      // threshold, knee, 1 / (4 * knee)
in vec2 vUv;
out vec4 outColor;
vec3 pick(vec2 uv) {
  return min(texture(tSrc, min(uv, uSrcUv.zw)).rgb, vec3(24.0));
}
void main() {
  vec2 uv = vUv * uSrcUv.xy;
  vec3 a = pick(uv + uTexel * vec2(-1.0, -1.0));
  vec3 b = pick(uv + uTexel * vec2( 1.0, -1.0));
  vec3 c = pick(uv + uTexel * vec2(-1.0,  1.0));
  vec3 d = pick(uv + uTexel * vec2( 1.0,  1.0));
  // luma-weighted average tames single-pixel fireflies
  float wa = 1.0 / (1.0 + max(a.r, max(a.g, a.b)));
  float wb = 1.0 / (1.0 + max(b.r, max(b.g, b.b)));
  float wc = 1.0 / (1.0 + max(c.r, max(c.g, c.b)));
  float wd = 1.0 / (1.0 + max(d.r, max(d.g, d.b)));
  vec3 col = (a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd);
  float br = max(col.r, max(col.g, col.b));
  float soft = clamp(br - uCurve.x + uCurve.y, 0.0, 2.0 * uCurve.y);
  soft = soft * soft * uCurve.z;
  float contrib = max(soft, br - uCurve.x) / max(br, 1e-4);
  outColor = vec4(col * contrib, 1.0);
}`;

const DOWN_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uTexel;
in vec2 vUv;
out vec4 outColor;
void main() {
  vec3 s = texture(tSrc, vUv).rgb * 4.0;
  s += texture(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  s += texture(tSrc, vUv + uTexel * vec2( 1.0, -1.0)).rgb;
  s += texture(tSrc, vUv + uTexel * vec2(-1.0,  1.0)).rgb;
  s += texture(tSrc, vUv + uTexel * vec2( 1.0,  1.0)).rgb;
  outColor = vec4(s * 0.125, 1.0);
}`;

const UP_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uWeight;
in vec2 vUv;
out vec4 outColor;
void main() {
  vec3 s = texture(tSrc, vUv + uTexel * vec2(-2.0, 0.0)).rgb;
  s += texture(tSrc, vUv + uTexel * vec2( 2.0, 0.0)).rgb;
  s += texture(tSrc, vUv + uTexel * vec2(0.0, -2.0)).rgb;
  s += texture(tSrc, vUv + uTexel * vec2(0.0,  2.0)).rgb;
  s += texture(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb * 2.0;
  s += texture(tSrc, vUv + uTexel * vec2( 1.0, -1.0)).rgb * 2.0;
  s += texture(tSrc, vUv + uTexel * vec2(-1.0,  1.0)).rgb * 2.0;
  s += texture(tSrc, vUv + uTexel * vec2( 1.0,  1.0)).rgb * 2.0;
  outColor = vec4(s * (uWeight / 12.0), 1.0);
}`;

const COMPOSITE_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform vec4 uSceneUv;     // xy = uv scale, zw = max uv
uniform vec2 uSceneTexel;
uniform float uBloom;
uniform float uExposure;
uniform vec3 uLift;
uniform vec3 uGamma;       // inverse gamma (1 / gamma)
uniform vec3 uGain;
uniform vec3 uTint;
uniform float uSaturation;
uniform float uContrast;
uniform vec4 uVignette;    // intensity, inner radius, outer radius, aspect
uniform vec3 uVignetteColor;
uniform float uFade;       // 0 = normal, 1 = fully faded to uFadeColor
uniform vec3 uFadeColor;
uniform float uTime;
#ifdef USE_OUTLINE
uniform sampler2D tDepth;
uniform vec4 uDepth;       // near, far, outline strength, crease strength
uniform vec4 uEdge;        // silhouette threshold lo / hi (metres), line reach in pixels, unused
uniform vec3 uInkColor;
#endif
in vec2 vUv;
out vec4 outColor;

#ifdef USE_OUTLINE
float depthTap(vec2 uv) {
  return texture(tDepth, clamp(uv, vec2(0.0), uSceneUv.zw)).r;
}
/**
 * Ink contour from the depth buffer. Second differences per axis (zero on any plane, so the pitched ground never
 * inks itself); only the FAR side of a depth step is inked, so lines sit outside the silhouette and never eat the
 * gold rim. Big steps (figure against distant ground) draw a heavier line than small ones (overlapping limbs):
 * line weight follows depth, like a burin pressed harder.
 */
float inkOutline(vec2 uv) {
  vec2 px = uSceneTexel * uEdge.z;
  float dc = depthTap(uv);
  if (dc >= 0.99999) return 0.0;
  float n = uDepth.x;
  float f = uDepth.y;
  float zc = n * f / (f - dc * (f - n));
  float k = zc * zc * (f - n) / (n * f);
  float dl = depthTap(uv - vec2(px.x, 0.0));
  float dr = depthTap(uv + vec2(px.x, 0.0));
  float dd = depthTap(uv - vec2(0.0, px.y));
  float du = depthTap(uv + vec2(0.0, px.y));
  float sx = (2.0 * dc - dl - dr) * k;
  float sy = (2.0 * dc - dd - du) * k;
  float stepAxis = max(sx, sy);
  float ink = smoothstep(uEdge.x, uEdge.y, stepAxis);
#ifdef OUTLINE_FULL
  float d1 = depthTap(uv + vec2(-px.x, -px.y));
  float d2 = depthTap(uv + vec2( px.x,  px.y));
  float d3 = depthTap(uv + vec2(-px.x,  px.y));
  float d4 = depthTap(uv + vec2( px.x, -px.y));
  float stepDiag = max(2.0 * dc - d1 - d2, 2.0 * dc - d3 - d4) * k;
  ink = max(ink, smoothstep(uEdge.x, uEdge.y, stepDiag) * mix(0.38, 1.0, smoothstep(0.5, 1.6, stepDiag)));
  // creases: small second differences of either sign (convex edges of masonry, the fold where a wall meets the ground)
  float lap = abs(sx + sy);
  ink = max(ink, smoothstep(0.014, 0.034, lap) * (1.0 - smoothstep(0.06, 0.11, lap)) * uDepth.w);
#endif
  return ink;
}
#endif

vec4 sceneTap(vec2 uv) {
  return texture(tScene, clamp(uv, vec2(0.0), uSceneUv.zw));
}
float fxaaLuma(vec3 c) {
  float l = dot(c, vec3(0.299, 0.587, 0.114)) * uExposure;
  return l / (1.0 + l);
}
#ifdef USE_FXAA
vec4 sceneColor(vec2 uv) {
  vec2 px = uSceneTexel;
  vec4 m4 = sceneTap(uv);
  vec3 nw = sceneTap(uv + vec2(-1.0, -1.0) * px).rgb;
  vec3 ne = sceneTap(uv + vec2( 1.0, -1.0) * px).rgb;
  vec3 sw = sceneTap(uv + vec2(-1.0,  1.0) * px).rgb;
  vec3 se = sceneTap(uv + vec2( 1.0,  1.0) * px).rgb;
  float lNW = fxaaLuma(nw), lNE = fxaaLuma(ne), lSW = fxaaLuma(sw), lSE = fxaaLuma(se), lM = fxaaLuma(m4.rgb);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
  float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  if (lMax - lMin < max(0.02, lMax * 0.09)) return m4;
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
  float dirReduce = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
  float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
  dir = clamp(dir * rcp, vec2(-8.0), vec2(8.0)) * px;
  vec4 a = 0.5 * (sceneTap(uv + dir * (1.0 / 3.0 - 0.5)) + sceneTap(uv + dir * (2.0 / 3.0 - 0.5)));
  vec4 b = a * 0.5 + 0.25 * (sceneTap(uv - dir * 0.5) + sceneTap(uv + dir * 0.5));
  float lB = fxaaLuma(b.rgb);
  return (lB < lMin || lB > lMax) ? a : b;
}
#else
vec4 sceneColor(vec2 uv) { return sceneTap(uv); }
#endif

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}
void main() {
  vec4 scene = sceneColor(vUv * uSceneUv.xy);
  vec3 col = scene.rgb;
#ifdef USE_BLOOM
  col += texture(tBloom, vUv).rgb * uBloom;
#endif
  col *= uExposure;
  col = aces(col);
#ifdef USE_GRADING
  col *= uTint;
  col = uGain * col + uLift * (1.0 - col);
  col = pow(max(col, vec3(0.0)), uGamma);
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, uSaturation);
  col = (col - 0.5) * uContrast + 0.5;
#endif
#ifdef USE_OUTLINE
  col = mix(col, uInkColor, inkOutline(vUv * uSceneUv.xy) * uDepth.z);
#endif
#ifdef USE_VIGNETTE
  vec2 d = (vUv - 0.5) * vec2(uVignette.w, 1.0);
  float v = smoothstep(uVignette.y, uVignette.z, length(d) * 2.0);
  col = mix(col, uVignetteColor, v * uVignette.x);
#endif
  col = mix(col, uFadeColor, uFade);
  col = clamp(col, 0.0, 1.0);
  // sRGB OETF
  col = mix(col * 12.92, 1.055 * pow(col, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), col));
  float n = ign(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5;
  col += n / 255.0;
#ifdef KEEP_ALPHA
  outColor = vec4(col, scene.a);
#else
  outColor = vec4(col, 1.0);
#endif
}`;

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
  private composite: RawShaderMaterial;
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
      uDepth: { value: new Vector4(0.5, 140, 1, 0.5) },
      uEdge: { value: new Vector4(0.07, 0.2, 1, 0) },
      uInkColor: { value: new Color(0x0d0916) },
    };
    this.composite = fsMaterial(COMPOSITE_FRAG, this.compositeUniforms);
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
    const d: Record<string, string> = {};
    if (this.opts.fxaa) d.USE_FXAA = '';
    if (this.opts.bloom) d.USE_BLOOM = '';
    if (this.opts.vignette) d.USE_VIGNETTE = '';
    if (this.opts.grading) d.USE_GRADING = '';
    const outline = this.opts.outline ?? 'full';
    if (outline !== 'off') d.USE_OUTLINE = '';
    if (outline === 'full') d.OUTLINE_FULL = '';
    this.composite.defines = d;
    this.composite.needsUpdate = true;
  }

  setOptions(o: PostOptions): void {
    const msaaChanged = o.msaa !== this.opts.msaa;
    const bloomChanged = o.bloom !== this.opts.bloom;
    this.opts = { ...o };
    this.applyDefines();
    if (msaaChanged || bloomChanged) {
      this.allocW = 0; // force reallocation
      this.setSize(this.outW, this.outH, this.maxScale);
    }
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
    const bloomOn = this.opts.bloom && this.bloomLevels > 0 && useOwn && grade.bloomIntensity > 0.001;

    if (bloomOn) {
      const levels = this.bloomLevels;
      const curve = this.prefilter.uniforms.uCurve!.value as Vector3;
      const knee = Math.max(1e-3, grade.bloomKnee);
      curve.set(grade.bloomThreshold, knee, 0.25 / knee);
      this.prefilter.uniforms.tSrc!.value = src;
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
    u.tDepth!.value = useOwn ? this.sceneTarget.depthTexture : null;
    (u.uDepth!.value as Vector4).set(this.near, this.far, grade.outline, grade.outlineCrease);
    // the line keeps roughly the same on-screen weight when dynamic resolution lowers the scene scale
    (u.uEdge!.value as Vector4).z = Math.max(1, Math.min(2, this.outH * this.scale / 620));
    (u.uInkColor!.value as Color).copy(grade.inkColor);

    let mat = this.composite;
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
    const mats = [this.composite, ...(this.opts.bloom ? [this.prefilter, this.down, this.up] : [])];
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
    return 1 + (this.opts.bloom && this.bloomLevels > 0 ? 1 + (this.bloomLevels - 1) * 2 : 0);
  }

  dispose(): void {
    this.sceneTarget.dispose();
    for (const t of this.bloomTargets) t.dispose();
    this.bloomTargets.length = 0;
    this.prefilter.dispose();
    this.down.dispose();
    this.up.dispose();
    this.composite.dispose();
    this.portraitMat?.dispose();
    this.fsMesh.geometry.dispose();
  }
}
