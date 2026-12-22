/**
 * Shader of the instanced ground decals (telegraphs, zones, runes, sword strokes, bursts, cracks). One quad per
 * decal, one draw call per batch; DecalShape selects the drawing inside the fragment shader.
 *
 * param1 per shape: Ring = inner radius (0..1) · Cone / Slash = half angle (rad) · Rect = aspect (set by the batch).
 */
export const DecalShape = { Blob: 0, Circle: 1, Ring: 2, Cone: 3, Rect: 4, Rune: 5, Corona: 6, Slash: 7, Splat: 8, Crack: 9 } as const;

export const DECAL_VERT = /* glsl */ `
attribute vec4 aXform;   // x, z, rotation (radians, around Y), y offset
attribute vec4 aSize;    // half width (local x), half length (local z), shape, param1
attribute vec4 aColor;   // rgb (HDR), alpha
attribute vec4 aParams;  // fill 0..1, cover 0..1, edge width (uv units), seed
varying vec2 vUv;
varying vec2 vM;         // local position in metres
varying vec2 vGround;    // world position in metres (hatching is anchored in the world)
varying vec4 vColor;
flat varying vec4 vShape;     // shape, param1, fill, cover
flat varying vec3 vEdge;      // edge width, seed, size in metres
#include <fog_pars_vertex>
void main() {
  vUv = position.xz;      // -1..1
  float c = cos(aXform.z);
  float s = sin(aXform.z);
  vec2 l = position.xz * aSize.xy;
  vec3 world = vec3(aXform.x + l.x * c + l.y * s, aXform.w, aXform.y - l.x * s + l.y * c);
  vM = l;
  vGround = world.xz;
  vColor = aColor;
  vShape = vec4(aSize.z, aSize.w, aParams.x, aParams.y);
  vEdge = vec3(aParams.z, aParams.w, min(aSize.x, aSize.y));
  vec4 mvPosition = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

/**
 * Drawn, not blurred: every shape is an inked plate — a crisp double contour, engraved hatching as fill, the
 * progress front as a solid wash. `a` = light laid on (additive part), `cov` = how much the ground underneath is
 * covered by ink (premultiplied output), so danger zones hold their colour on bright stone as well as in the dark.
 */
export const DECAL_FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying vec2 vM;
varying vec2 vGround;
varying vec4 vColor;
flat varying vec4 vShape;
flat varying vec3 vEdge;
#include <fog_pars_fragment>
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float noise1(float x, float seed) {
  float i = floor(x);
  float f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(hash1(i + seed * 17.0), hash1(i + 1.0 + seed * 17.0), f);
}
/** Anti-aliased line of half width w at distance d (both in the unit of d). */
float lineAt(float d, float w) {
  float aa = fwidth(d) + 1e-5;
  return clamp((w - abs(d)) / aa + 0.5, 0.0, 1.0);
}
float inside(float d) { return clamp(-d / (fwidth(d) + 1e-5) + 0.5, 0.0, 1.0); }
/** Engraved hatch on the ground, tone 0..1. */
float hatch(float tone) {
  float u = (vGround.x * 0.82 + vGround.y * 0.57) * 4.6;
  float d = abs(fract(u) - 0.5) - 0.5 * tone;
  float fw = fwidth(u) + 1e-4;
  return mix(clamp(-d / fw + 0.5, 0.0, 1.0), tone, smoothstep(0.35, 0.8, fw));
}
void main() {
  float shape = vShape.x;
  float r = length(vUv);
  float a = 0.0;
  float cov = 0.0;
  float ew = max(vEdge.x, 0.01);
  float R = vEdge.z;
  float hot = 0.0;                 // pushes the colour towards white gold
  if (shape < 0.5) {
    // soft blob (shadows, light pools)
    a = 1.0 - smoothstep(0.25, 1.0, r);
    a *= a;
    cov = a;
  } else if (shape < 4.5) {
    // signed distance to the outline in metres, progress 0..1 across the shape
    float d;
    float prog;
    float ticks = 0.0;
    if (shape < 2.5) {
      float inner = shape < 1.5 ? 0.0 : vShape.y;
      d = max(r - 1.0, inner > 0.0 ? inner - r : -1.0) * R;
      prog = (r - inner) / max(1.0 - inner, 1e-3);
      // a dial of short burin cuts just inside the edge
      float ang = atan(vUv.x, vUv.y);
      float n = floor(R * 14.0);
      ticks = lineAt((fract(ang / 6.28318 * n) - 0.5) * 6.28318 * r * R / n, 0.014) * step(-0.26, (r - 1.0) * R) * step((r - 1.0) * R, -0.12);
    } else if (shape < 3.5) {
      float ang = abs(atan(vUv.x, vUv.y));
      d = max((r - 1.0) * R, (ang - vShape.y) * r * R);
      prog = r;
    } else {
      vec2 q = abs(vM) - vec2(abs(vM.x) > 1e4 ? 1.0 : 0.0);
      vec2 hs = vec2(vUv.x == 0.0 ? 1.0 : vM.x / vUv.x, vUv.y == 0.0 ? 1.0 : vM.y / vUv.y);
      vec2 e = q - abs(hs);
      d = max(e.x, e.y);
      prog = vUv.y * 0.5 + 0.5;
    }
    float w = ew * max(R, 0.6);
    float in0 = inside(d);
    float outline = lineAt(d + w * 0.5, w * 0.5);
    float second = lineAt(d + w * 1.9, w * 0.16);
    float fill = vShape.z > 0.0 ? inside((prog - vShape.z) * R) * in0 : 0.0;
    float front = vShape.z > 0.02 ? smoothstep(vShape.z - 0.16, vShape.z, prog) * fill : 0.0;
    float tone = hatch(0.16 + 0.16 * smoothstep(-1.2, 0.0, d)) * in0;
    a = outline * 1.25 + second * 0.55 + ticks * 0.7 + tone * 0.2 + fill * (0.2 + hatch(0.45) * 0.12) + front * 0.4;
    hot = outline * 0.26 + front * 0.1;
    cov = max(in0 * (0.42 + 0.3 * fill), max(outline, second)) ;
  } else if (shape < 5.5) {
    // rune circle: ring, corona ticks, turning dashes and cut glyph strokes
    float ang = atan(vUv.x, vUv.y);
    float d = (r - 0.93) * R;
    float t = ang + uTime * 0.5 + vEdge.y;
    float n = max(8.0, floor(R * 9.0));
    float cell = floor(t / 6.28318 * n);
    float f = (fract(t / 6.28318 * n) - 0.5);
    float ring1 = lineAt(d, 0.022);
    float ring2 = lineAt(d + 0.13, 0.009);
    float ray = inside(abs(f) * 6.28318 * R / n - 0.05 * (1.0 - clamp(d / 0.16, 0.0, 1.0))) * step(0.0, d) * step(d, 0.16);
    float glyphBand = step(d, -0.18) * step(-0.36, d);
    float g1 = lineAt((f + (hash1(cell) - 0.5) * 0.3) * 6.28318 * r * R / n, 0.016) * step(hash1(cell + 3.0), 0.8);
    float g2 = lineAt(d + 0.27 + (hash1(cell + 7.0) - 0.5) * 0.1 + f * (hash1(cell + 11.0) - 0.5) * 0.4, 0.012) * step(abs(f), 0.3);
    float ring3 = lineAt(d + 0.4, 0.012) * step(0.0, sin(t * 6.0 - uTime));
    a = (ring1 + ring2 * 0.7 + ray * 0.8 + glyphBand * max(g1, g2) * 0.8 + ring3 * 0.5 + 0.05 * step(d, 0.0)) * (0.4 + 0.6 * vShape.z);
    cov = clamp(ring1 + ring2 + ray + glyphBand * max(g1, g2), 0.0, 1.0) * 0.6;
  } else if (shape < 6.5) {
    // hero corona: a thin ring with uneven rays, open towards param1 (facing)
    float ang = atan(vUv.x, vUv.y);
    float d = (r - 0.74) * R;
    float n = 24.0;
    float t = ang / 6.28318 * n + uTime * 0.25;
    float len = 0.05 + 0.13 * hash1(floor(t) - 24.0 * floor(floor(t) / 24.0) + vEdge.y);
    float ray = inside(abs(fract(t) - 0.5) * 6.28318 * R * 0.74 / n - 0.035 * (1.0 - clamp(d / len, 0.0, 1.0))) * step(0.02, d) * step(d, len);
    float weight = 0.55 + 0.45 * cos(ang);
    float ring = lineAt(d, 0.014 + 0.016 * weight);
    a = ring * 1.1 + ray * 0.75;
    cov = max(ring, ray) * 0.8;
    hot = ring * 0.2;
  } else if (shape < 7.5) {
    // sword stroke: a crescent swept by the fill, dry-brush streaks towards the tail
    float ang = atan(vUv.x, vUv.y);
    float half_ = vShape.y;
    float u = (ang + half_) / (2.0 * half_);              // 0 tail .. 1 tip
    float head = vShape.z * 1.25;
    float tail = max(0.0, vShape.z * 1.9 - 0.95);
    float k = clamp((u - tail) / max(head - tail, 1e-3), 0.0, 1.0);
    float body = step(0.0, u) * step(u, 1.0) * step(u, head) * step(tail, u);
    float tips = smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.86, 1.0, u)); // both ends of the stroke run out into a point
    float th = 0.34 * pow(k, 0.75) * (1.0 - smoothstep(0.96, 1.0, k)) * tips;
    float dOut = r - 0.985;
    float dIn = (1.0 - th) - r;
    float m = body * inside(dOut) * inside(dIn);
    float streak = noise1(r * 34.0, vEdge.y) ;
    float dry = smoothstep(0.75 - k * 0.95, 1.0 - k * 0.7, streak);
    float lip = body * lineAt(r - 0.965, 0.024 * tips) * k * step(0.02, tips);
    a = m * dry * (0.35 + 0.65 * k) + lip * 1.4;
    hot = lip * 0.7 + m * smoothstep(0.7, 1.0, k) * 0.35;
    cov = m * dry * 0.55;
  } else if (shape < 8.5) {
    // burst: an ink splash with torn rays; fill 0..1 opens its hollow centre
    float ang = atan(vUv.x, vUv.y);
    float n1 = noise1((ang / 6.28318 + 0.5) * 15.0, vEdge.y);
    float n2 = noise1((ang / 6.28318 + 0.5) * 41.0, vEdge.y + 3.0);
    float spike = 0.5 + 0.38 * pow(n1, 1.6) + 0.14 * n2;
    float hole = vShape.z * (0.75 + 0.25 * n2);
    float d = (r - spike) * R;
    float dh = (hole * spike - r) * R;
    float m = inside(d) * (hole > 0.01 ? inside(dh) : 1.0);
    float rim = m * smoothstep(-0.2 * R, 0.0, d);
    a = m * (0.7 + 0.5 * rim);
    hot = m * (1.0 - smoothstep(0.1, 0.55, r)) * 0.6;
    cov = m;
  } else {
    // cracks: jagged glowing fissures running out from the centre
    float best = 9.0;
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      float a0 = fi * 0.8976 + (hash1(fi + vEdge.y) - 0.5) * 0.6;
      vec2 dir = vec2(sin(a0), cos(a0));
      float along = dot(vUv, dir);
      float side = dot(vUv, vec2(dir.y, -dir.x));
      float reach = 0.55 + 0.42 * hash1(fi + 5.0 + vEdge.y);
      float j = (noise1(along * 9.0, fi + vEdge.y) - 0.5) * 0.2 * smoothstep(0.0, 0.3, along);
      float w = 0.05 * (1.0 - along / reach);
      if (along > 0.0 && along < reach) best = min(best, abs(side - j) - w);
    }
    float m = inside(best * R);
    float halo = (1.0 - smoothstep(0.0, 0.13, best)) * (1.0 - r);
    a = m * vShape.z * 1.3 + halo * 0.3 * vShape.z;
    hot = m * vShape.z * 0.4;
    cov = max(m, inside((best - 0.02) * R)) * (0.95);
  }
  #ifdef PREMULT
    float al = vColor.a;
    vec3 c = mix(vColor.rgb, vec3(max(max(vColor.r, vColor.g), vColor.b)) * vec3(1.0, 0.86, 0.6), clamp(hot, 0.0, 1.0));
    gl_FragColor = vec4(c * (a * al), clamp(cov * al * vShape.w, 0.0, 1.0));
  #else
    gl_FragColor = vec4(vColor.rgb, a * vColor.a);
  #endif
  #include <fog_fragment>
}`;
