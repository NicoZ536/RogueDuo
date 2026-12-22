/**
 * Shader of the instanced ground decals (telegraphs, zones, runes, sword strokes, bursts, cracks). One quad per
 * decal, one draw call per batch; DecalShape selects the drawing inside the fragment shader.
 *
 * param1 per shape: Ring = inner radius (0..1) · Cone / Slash = half angle (rad) · Rect = aspect (set by the batch) ·
 * Pool = how strongly it boils (0 still .. 1) · Vortex = turns per second (sign = direction) · Rays = inner radius.
 * Arrow: a broad arrow along the direction, fill = how far its body has filled · Stream = open strokes that run along the
 * direction (param1 = metres per second; a large quad covers a whole floor) · Dial = clock face, param1 = turns of its hand
 * per second · Murk = a pool of darkness, hatched · Gauge = ring that fills with `fill`, param1 = inner radius ·
 * Bracket = arc of a circle open to the rest, param1 = half angle.
 * fill per shape: Splat / Crack / Slash = progress · Shock / Rays / Scorch = age 0..1 (lines break up and dry out).
 */
export const DecalShape = { Blob: 0, Circle: 1, Ring: 2, Cone: 3, Rect: 4, Rune: 5, Corona: 6, Slash: 7, Splat: 8, Crack: 9, Shock: 10, Pool: 11, Vortex: 12, Scorch: 13, Sun: 14, Rays: 15, Arrow: 16, Stream: 17, Dial: 18, Murk: 19, Gauge: 20, Bracket: 21 } as const;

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
/** Value noise around a circle: x in 0..n, seamless. */
float ringNoise(float x, float n, float seed) {
  float i = floor(x);
  float f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(hash1(mod(i, n) + seed * 17.0), hash1(mod(i + 1.0, n) + seed * 17.0), f);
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
    float rim = lineAt(d + 0.016, 0.017);                  // the burin's ink contour: keeps the edge on bright stone
    float outline = lineAt(d + 0.03 + w * 0.5, w * 0.5);
    float second = lineAt(d + 0.03 + w * 1.9, w * 0.16);
    float fill = vShape.z > 0.0 ? inside((prog - vShape.z) * R) * in0 : 0.0;
    float front = vShape.z > 0.02 ? smoothstep(vShape.z - 0.16, vShape.z, prog) * fill : 0.0;
    float tone = hatch(0.16 + 0.16 * smoothstep(-1.2, 0.0, d)) * in0;
    a = outline * 0.98 + second * 0.5 + ticks * 0.6 + tone * 0.2 + fill * (0.2 + hatch(0.45) * 0.12) + front * 0.4;
    a *= 1.0 - rim;
    hot = outline * 0.1 + front * 0.1;
    cov = max(in0 * (0.42 + 0.3 * fill), max(max(outline, second), rim)) ;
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
    float n1 = ringNoise((ang / 6.28318 + 0.5) * 15.0, 15.0, vEdge.y);
    float n2 = ringNoise((ang / 6.28318 + 0.5) * 41.0, 41.0, vEdge.y + 3.0);
    float spike = 0.5 + 0.38 * pow(n1, 1.6) + 0.14 * n2;
    float hole = vShape.z * (0.75 + 0.25 * n2);
    float d = (r - spike) * R;
    float dh = (hole * spike - r) * R;
    float m = inside(d) * (hole > 0.01 ? inside(dh) : 1.0);
    float rim = m * smoothstep(-0.2 * R, 0.0, d);
    a = m * (0.7 + 0.5 * rim);
    hot = m * (1.0 - smoothstep(0.1, 0.55, r)) * 0.6;
    cov = m;
  } else if (shape > 9.5) {
    float ang = atan(vUv.x, vUv.y) / 6.28318 + 0.5;       // 0..1 around
    float age = vShape.z;
    if (shape < 10.5) {
      // shock front: whip strokes of a pen, each swelling and running out, chased by short radial cuts
      float w0 = (0.075 * (1.0 - age) + 0.012);
      float sA = 0.0;
      float lipA = 0.0;
      for (int L = 0; L < 2; L++) {
        float fl = float(L);
        float n = L == 0 ? 5.0 : 8.0;
        float t = ang * n + hash1(vEdge.y + fl * 5.0);
        float cell = mod(floor(t), n);
        float f = fract(t);
        float h1 = hash1(cell + fl * 31.0 + vEdge.y);
        float span = 0.62 + 0.5 * h1;
        float g = f / span;
        float rad = 0.96 - 0.07 * fl - 0.09 * (1.0 - g) * h1 - 0.03 * hash1(cell + 9.0 + fl);
        float w = w0 * (1.0 - 0.45 * fl) * step(g, 1.0) * pow(max(0.0, sin(3.14159 * min(1.0, g))), 0.8) * (0.45 + 0.8 * h1) * step(age * 0.9, hash1(cell + 3.0 + fl) + 0.25);
        float d = (r - rad) * R;
        sA = max(sA, inside(abs(d) - w * max(1.0, R * 0.55)));
        lipA = max(lipA, inside(abs(d - w * 0.4) - w * 0.3 * max(1.0, R * 0.55)));
      }
      float n = floor(R * 15.0) + 8.0;
      float cell = floor(ang * n);
      float reach = 0.88 - (0.06 + 0.36 * hash1(cell + vEdge.y)) * (1.0 - age * 0.6);
      float cut = inside(abs(fract(ang * n) - 0.5) * 6.28318 * r * R / n - 0.016 * smoothstep(reach, 0.88, r)) * step(reach, r) * step(r, 0.88) * step(hash1(cell + 5.0), 0.6 - age * 0.5);
      a = sA * 0.7 + lipA * 0.8 + cut * 0.55;
      hot = lipA * 0.45;
      cov = max(sA, cut) * 0.85;
    } else if (shape < 11.5) {
      // puddle of something: drawn shore, a thin light line inside, engraved ripples that travel
      float boil = vShape.y;
      float edge = 0.93 - 0.13 * ringNoise(ang * 9.0, 9.0, vEdge.y) - 0.05 * ringNoise(ang * 23.0 , 23.0, vEdge.y + 2.0) + 0.012 * sin(uTime * 2.0 + ang * 25.0);
      float d = (r - edge) * R;
      float in0 = inside(d);
      float shore = lineAt(d + 0.02, 0.032);
      float inner = lineAt(d + 0.12, 0.014);
      float wob = noise1(vGround.x * 1.7 + vEdge.y, 3.0) * 0.5 + noise1(vGround.y * 1.3, 5.0) * 0.5;
      float rip = (r * R - uTime * (0.12 + boil * 0.3)) * 2.4 + wob * (1.2 + boil * 1.6);
      float broken = step(0.42 + 0.2 * boil, noise1(ang * 19.0 + floor(rip) * 3.7, vEdge.y + floor(rip)));
      float line = lineAt((fract(rip) - 0.5) / 2.4, 0.016) * broken * step(d, -0.2);
      a = in0 * 0.17 + shore * 0.35 + inner * 0.9 + line * 0.7 + smoothstep(-0.5, 0.0, d) * in0 * 0.16;
      hot = inner * 0.35 + line * 0.2;
      cov = max(in0 * 0.72, shore);
      a *= 1.0 - shore * 0.7;
    } else if (shape < 12.5) {
      // maelstrom: spiral cuts winding into a dark eye
      float tw = ang * 6.28318 + log(max(r, 0.03)) * 2.6 + uTime * vShape.y * 6.28318;
      float n = 7.0;
      float cell = floor(tw / 6.28318 * n);
      float f = (fract(tw / 6.28318 * n) - 0.5) * 6.28318 * r * R / n;
      float id = hash1(mod(cell, n) + vEdge.y);
      float w = 0.055 * smoothstep(0.0, 0.5, r) * (1.0 - smoothstep(0.72 + 0.22 * id, 0.98, r)) * (0.45 + id);
      float l = inside(abs(f) - w);
      float l2 = inside(abs(f - 0.16 * r * R * (0.5 + id)) - w * 0.4);
      float eye = 1.0 - smoothstep(0.0, 0.5, r);
      float rim = lineAt((r - 0.965) * R, 0.014) * step(0.35, ringNoise(ang * 31.0, 31.0, vEdge.y));
      a = l * (0.55 + 0.6 * (1.0 - r)) + l2 * 0.5 + rim * 0.8;
      hot = l * (1.0 - r) * 0.5;
      cov = max(max(l, l2) * 0.8, max(eye * 0.85, step(r, 0.97) * 0.3));
    } else if (shape < 13.5) {
      // burn mark: short burin cuts radiating from the blast, bare in the middle
      float n = floor(R * 20.0) + 12.0;
      float cell = floor(ang * n);
      float h1 = hash1(cell + vEdge.y);
      float h2 = hash1(cell + 7.0 + vEdge.y);
      float r0 = 0.2 + 0.25 * h1;
      float r1 = 0.62 + 0.36 * h2 * h2;
      float w = 0.03 * smoothstep(r0, r0 + 0.12, r) * (1.0 - smoothstep(r1 - 0.3, r1, r));
      float l = inside(abs(fract(ang * n) - 0.5) * 6.28318 * r * R / n - w) * step(age, h1 * 0.6 + 0.4);
      float blot = inside((r - 0.42 - 0.16 * ringNoise(ang * 13.0, 13.0, vEdge.y + 4.0)) * R);
      float glow = l * smoothstep(0.75, 0.25, r) * max(0.0, 1.0 - age * 2.2);
      a = glow * 1.1;
      hot = glow * 0.3;
      cov = max(l * 0.8, blot * 0.62 * (1.0 - age * 0.5));
    } else if (shape < 14.5) {
      // the eclipse as a sign on the ground: black disc, burning ring, drawn streamers; fill = how far it has opened
      float open = max(vShape.z, 0.02);
      float disc = 0.4 * open;
      float d = (r - disc) * R;
      float n = 36.0;
      float t = ang * n;
      float cell = floor(t);
      float long_ = mod(cell, 3.0) < 0.5 ? 1.0 : 0.45 + 0.3 * hash1(cell + vEdge.y);
      float len = (0.96 - disc) * long_ * (0.93 + 0.07 * sin(uTime * 5.0 + cell * 2.1));
      float k = (r - disc) / max(len, 1e-3);
      float w = 6.28318 * disc * R / n * 0.42 * max(0.0, 1.0 - k);
      float ray = inside(abs(fract(t) - 0.5) * 6.28318 * r * R / n - w) * step(0.0, d) * step(k, 1.0);
      float ring = lineAt(d - 0.03, 0.045);
      float outer = lineAt((r - 0.97) * R, 0.012) * step(0.3, fract(ang * 12.0));
      a = ray * (1.0 - 0.45 * k) * 0.95 + ring * 1.4 + outer * 0.7;
      hot = ring * 0.6 + ray * (1.0 - k) * 0.4;
      cov = max(max(inside(d), ray * 0.8), max(ring, outer * 0.7));
    } else if (shape > 15.5) {
      if (shape < 16.5) {
        // a signpost cut into the floor: head, shaft and two chevrons that run ahead; fill walks from tail to tip
        vec2 hs = vec2(abs(vUv.x) < 1e-4 ? R : vM.x / vUv.x, abs(vUv.y) < 1e-4 ? R : vM.y / vUv.y);
        float L = max(hs.y, 0.1);
        float W = max(hs.x, 0.1);
        float px = abs(vM.x);
        float py = vM.y;
        float headL = min(L * 0.8, W * 1.15);
        float neck = L - 0.12 - headL;
        float dHead = max(neck - py, (px - (L - 0.12 - py) * (W - 0.1) / headL) * 0.75);
        float tailEnd = - L + 0.1;
        float notch = tailEnd + (W * 0.4 - px) * 0.9;           // swallow tail
        float dShaft = max(max(px - W * 0.4, py - neck - 0.02), notch - py);
        float d = min(dHead, dShaft);
        float in0 = inside(d);
        float rim = lineAt(d, 0.045);
        float lip = lineAt(d + 0.09, 0.03);
        float prog = (py + L) / (2.0 * L);
        float full = in0 * inside((prog - vShape.z) * L * 2.0);
        float front = full * smoothstep(vShape.z - 0.16, vShape.z, prog);
        float run = inside(abs(fract((py - px * -0.9) / 0.9 - uTime * 1.2) - 0.5) * 0.9 - 0.13) * in0;
        a = (lip * 0.95 + full * 0.5 + front * 0.45 + run * 0.35 + in0 * 0.12) * (1.0 - rim);
        hot = front * 0.25 + lip * 0.1;
        cov = max(in0 * 0.7, rim);
      } else if (shape < 17.5) {
        // drift: burin strokes that all run one way, swelling and breaking; whoever stands in them reads the direction
        float lane = vM.x * 1.05 + 0.35 * noise1(vM.y * 0.21, vEdge.y);
        float id = floor(lane);
        float h1 = hash1(id * 0.37 + vEdge.y);
        float h2 = hash1(id * 0.73 + 4.0 + vEdge.y);
        float run = (vM.y - uTime * vShape.y * (0.75 + 0.5 * h1)) / (4.6 + 3.0 * h2) + h1 * 7.0;
        float k = fract(run) / (0.36 + 0.3 * h2);               // 0 tail .. 1 head
        float on = step(k, 1.0) * step(hash1(floor(run) * 0.31 + h1 * 9.0), 0.72);
        float w = 0.045 * pow(k, 0.7) * (1.0 - smoothstep(0.94, 1.0, k)) * (0.7 + 0.8 * h1);
        float side = abs(fract(lane) - 0.5) / 1.05;
        float l = inside(side - w) * on;
        float ink = inside(side - w - 0.035) * on * step(0.05, k);
        // a small barb at the head of every second stroke
        float hd = (1.0 - k) * (0.36 + 0.3 * h2) * (4.6 + 3.0 * h2);
        float barb = inside(abs(side - hd * 0.62) - 0.03) * step(hd, 0.42) * on * step(0.45, h1);
        float edge = smoothstep(1.0, 0.8, abs(vUv.x)) * smoothstep(1.0, 0.8, abs(vUv.y));
        a = max(l * (0.35 + 0.75 * k), barb) * edge;
        hot = l * smoothstep(0.7, 1.0, k) * 0.3;
        cov = max(ink * 0.6, max(l, barb) * 0.8) * edge;
      } else if (shape < 18.5) {
        // clock face: hour cuts on the rim, the hand and its fading trail tell how fast time runs in here
        float d = (r - 0.95) * R;
        float th = ang;
        float rimA = lineAt(d, 0.05);
        float ink = lineAt(d, 0.1);
        float thin = lineAt(d + 0.17, 0.014);
        float n = 12.0;
        float t = fract(th * n + 0.5) - 0.5;
        float hour = inside(abs(t) * 6.28318 * r * R / n - 0.035) * step(-0.62, d) * step(d, -0.22);
        float m = fract(th * 60.0 + 0.5) - 0.5;
        float minute = inside(abs(m) * 6.28318 * r * R / 60.0 - 0.014) * step(-0.34, d) * step(d, -0.22);
        float turn = fract(uTime * vShape.y);
        float behind = fract(turn - th);                        // 0 at the hand, grows against its way
        float handW = abs(sin((th - turn) * 6.28318)) * r * R;
        float hand = inside(handW - 0.05 * (1.1 - r)) * step(cos((th - turn) * 6.28318), 1.0) * step(0.0, cos((th - turn) * 6.28318)) * step(r, 0.72) * step(0.06, r);
        float sweep = step(behind, 0.32) * (1.0 - behind / 0.32) * step(r, 0.72);
        float wind = lineAt((fract(r * R * 0.9 + th * 3.0 * sign(vShape.y) - uTime * vShape.y * 2.0) - 0.5) / 0.9, 0.02) * step(0.5, ringNoise(ang * 17.0, 17.0, vEdge.y)) * step(r, 0.88);
        a = rimA * 1.15 + thin * 0.6 + hour * 0.95 + minute * 0.5 + hand * 1.1 + sweep * 0.3 + wind * 0.32 + step(d, 0.0) * 0.08;
        hot = rimA * 0.25 + hand * 0.5;
        cov = max(max(ink, hour), max(hand, step(d, 0.0) * (0.24 + 0.2 * sweep)));
      } else if (shape < 19.5) {
        // darkness that lies on the floor like spilt ink: solid in the middle, torn into hatching at the shore
        float edge = 0.9 - 0.16 * ringNoise(ang * 11.0, 11.0, vEdge.y) + 0.02 * sin(uTime * 0.9 + ang * 19.0);
        float d = (r - edge) * R;
        float deep = smoothstep(0.0, -1.3, d);
        float u = (vGround.x * 0.62 - vGround.y * 0.78) * 5.2;
        float wv = abs(fract(u + 0.5 * noise1(vGround.x * 0.7 + vGround.y, 3.0)) - 0.5);
        float lines = clamp((0.5 * deep + 0.1 - wv) / (fwidth(u) + 1e-4) + 0.5, 0.0, 1.0) * step(d, 0.0);
        float curl = lineAt(d + 0.24 + 0.1 * sin(ang * 31.0 + uTime * 0.6), 0.02) * step(0.4, ringNoise(ang * 27.0, 27.0, vEdge.y + 1.0));
        a = curl * 0.8;
        cov = max(max(lines * 0.85, deep * 0.72), curl);
      } else if (shape < 20.5) {
        // a gauge: ink bed, the filled part burns, a tick marks where it stands
        float inner = vShape.y;
        float mid = (inner + 0.97) * 0.5;
        float hw = (0.97 - inner) * 0.5;
        float d = (abs(r - mid) - hw) * R;
        float th = fract(atan(vUv.x, -vUv.y) / 6.28318 + 0.5);  // starts at the far side, runs clockwise on screen
        float in0 = inside(d);
        float done = step(th, vShape.z);
        float tick = inside(abs(th - vShape.z) * 6.28318 * r * R - 0.035) * inside(d - 0.05);
        float seg = inside(0.02 - abs(fract(th * 12.0 + 0.5) - 0.5) * 6.28318 * r * R / 12.0);
        a = in0 * done * seg * 0.95 + lineAt(d, 0.014) * 0.4 + tick * 1.1;
        hot = in0 * done * 0.15 + tick * 0.5;
        cov = max(inside(d - 0.05) * 0.82, tick);
      } else {
        // bracket: an arc on one side of a figure with teeth that point inwards - strike here
        float side = atan(vUv.x, vUv.y);
        float half_ = vShape.y;
        float k = abs(side) / half_;
        float w = 0.045 * (1.0 - 0.8 * k * k) + 0.006;
        float d = max(abs(r - 0.92) - w, (abs(side) - half_) * r);
        float seg = side / half_ * 1.5;
        float tooth = (abs(fract(seg + 0.5) - 0.5) / 1.5 * half_ * r) - (r - 0.56) * 0.42;
        d = min(d, max(max(tooth, r - 0.86), max(0.56 - r, k - 0.98)));
        float m = inside(d * R);
        a = m * 1.05;
        hot = m * 0.3;
        cov = inside((d - 0.03) * R);
      }
    } else {
      // speed lines: wedges of light thrown out from the centre, the engraver's sign for a blow
      float n = 26.0;
      float cell = floor(ang * n);
      float h1 = hash1(cell + vEdge.y);
      float h2 = hash1(cell + 11.0 + vEdge.y);
      float r0 = mix(max(vShape.y, 0.12), 0.9, age) * (0.8 + 0.4 * h1);
      float r1 = 0.62 + 0.38 * h2;
      float k = clamp((r - r0) / max(r1 - r0, 1e-3), 0.0, 1.0);
      float w = 6.28318 * R / n * 0.16 * (0.3 + h1) * sin(3.14159 * pow(k, 0.6)) * (1.0 - age * 0.5);
      float l = inside(abs(fract(ang * n) - 0.5) * 6.28318 * r * R / n - w) * step(r0, r) * step(r, r1) * step(h2 * h1, 0.6);
      a = l * 1.2;
      hot = l * 0.5;
      cov = l * 0.75;
    }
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
