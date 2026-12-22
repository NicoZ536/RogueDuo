/** Shaders of the post pipeline (post.ts): bloom chain, ink contour, composite. */

export const FS_VERT = /* glsl */ `
precision highp float;
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

export const PREFILTER_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec4 uSrcUv;      // xy = uv scale of the active viewport, zw = max uv (clamp)
uniform vec2 uTexel;      // source texel size
uniform vec3 uCurve;      // threshold, knee, 1 / (4 * knee)
#ifdef OUTLINE_MASK
uniform sampler2D tDepth;
uniform vec4 uDepth;
/** 1 where the 2x2 depth block (or its left / lower neighbour) is not one plane: only there a contour can be. */
float edgeMask(vec2 uv) {
  float a = texture(tDepth, uv + uTexel * vec2(-0.5, -0.5)).r;
  float b = texture(tDepth, min(uv + uTexel * vec2( 0.5, -0.5), uSrcUv.zw)).r;
  float c = texture(tDepth, min(uv + uTexel * vec2(-0.5,  0.5), uSrcUv.zw)).r;
  float d = texture(tDepth, min(uv + uTexel * vec2( 0.5,  0.5), uSrcUv.zw)).r;
  float l = texture(tDepth, max(uv + uTexel * vec2(-1.5,  0.5), vec2(0.0))).r;
  float u = texture(tDepth, max(uv + uTexel * vec2( 0.5, -1.5), vec2(0.0))).r;
  float n = uDepth.x;
  float f = uDepth.y;
  float z = n * f / (f - min(min(a, b), min(c, d)) * (f - n));
  float k = z * z * (f - n) / (n * f);
  float bend = max(abs(a - b - c + d), max(abs(l - 2.0 * c + d), abs(u - 2.0 * b + d)));
  return step(0.003, bend * k);
}
#endif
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
#ifdef OUTLINE_MASK
  outColor = vec4(col * contrib, edgeMask(uv));
#else
  outColor = vec4(col * contrib, 1.0);
#endif
}`;

export const DOWN_FRAG = /* glsl */ `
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

export const UP_FRAG = /* glsl */ `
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
  outColor = vec4(s * (uWeight / 12.0), 0.0); // alpha of the widest level carries the edge mask
}`;

/** Needs tDepth, uSceneUv, uSceneTexel, uDepth, uEdge. */
const INK_OUTLINE = /* glsl */ `float depthTap(vec2 uv) {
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
}`;

/** The contour as a picture of its own at scene resolution (one 8-bit channel). */
export const EDGE_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tDepth;
uniform vec4 uSceneUv;
uniform vec2 uSceneTexel;
uniform vec4 uDepth;
uniform vec4 uEdge;
in vec2 vUv;
out vec4 outColor;
${INK_OUTLINE}
void main() {
  outColor = vec4(inkOutline(vUv * uSceneUv.xy), 0.0, 0.0, 1.0);
}`;

export const COMPOSITE_FRAG = /* glsl */ `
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
#ifdef OUTLINE_PASS
uniform sampler2D tEdge;
#else
uniform sampler2D tDepth;
#endif
uniform vec4 uDepth;       // near, far, outline strength, crease strength
uniform vec4 uEdge;        // silhouette threshold lo / hi (metres), line reach in pixels, unused
uniform vec3 uInkColor;
#endif
in vec2 vUv;
out vec4 outColor;

#ifdef USE_OUTLINE
#ifdef OUTLINE_PASS
/**
 * Contours drawn at scene resolution, laid over a larger picture: a small blur and a threshold turn the stairs of
 * the coarse grid into smooth lines without making them softer.
 */
float inkOutline(vec2 uv) {
  vec2 px = uSceneTexel * 0.5;
  float e = texture(tEdge, min(uv + px * vec2( 1.0, 0.4), uSceneUv.zw)).r;
  e += texture(tEdge, min(uv + px * vec2(-0.4, 1.0), uSceneUv.zw)).r;
  e += texture(tEdge, min(uv + px * vec2(-1.0, -0.4), uSceneUv.zw)).r;
  e += texture(tEdge, min(uv + px * vec2( 0.4, -1.0), uSceneUv.zw)).r;
  return smoothstep(0.03, 0.6, e * 0.25);
}
#else
${INK_OUTLINE}
#endif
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
  vec4 bloom = texture(tBloom, vUv);
  col += bloom.rgb * uBloom;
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
#ifdef OUTLINE_MASK
  // the half-res prefilter has already looked for depth steps: flat ground needs no depth reads at all
  if (bloom.a > 0.0)
#endif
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
