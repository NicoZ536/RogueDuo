/**
 * "Kupferstich" look — process-wide shared uniforms and tiny procedural textures of the ink shading model.
 *
 * Every lit surface (characters, props, ground) reads the same block, so one frame has ONE ink colour, ONE
 * hatch density, ONE eclipse direction and ONE baked light cookie. The renderer / light rig / environment kits
 * write the values once per frame (or per room); materials only hold references.
 */
import { Color, DataTexture, LinearFilter, RGBAFormat, RepeatWrapping, UnsignedByteType, Vector3, Vector4 } from 'three';
import type { Texture } from 'three';

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 64x64 tiling noise: R = smooth value noise (stroke swell / breaks), G = white noise (stipple), B = second
 * smooth octave (wobble), A = coarse blotches. DataTexture, so it also exists without a DOM (unit tests).
 */
function createNoiseTexture(): DataTexture {
  const n = 64;
  const rnd = mulberry(1337);
  const white = new Float32Array(n * n * 3);
  for (let i = 0; i < white.length; i++) white[i] = rnd();
  const data = new Uint8Array(n * n * 4);
  const smooth = (ch: number, cell: number, x: number, y: number): number => {
    // tiling value noise on a (n / cell) lattice
    const m = n / cell;
    const fx = x / cell;
    const fy = y / cell;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const at = (ix: number, iy: number): number => white[(((iy % m) + m) % m) * n * 3 + (((ix % m) + m) % m) * 3 + ch] as number;
    const a = at(x0, y0);
    const b = at(x0 + 1, y0);
    const c = at(x0, y0 + 1);
    const d = at(x0 + 1, y0 + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const o = (y * n + x) * 4;
      data[o] = Math.round((smooth(0, 8, x, y) * 0.65 + smooth(1, 4, x, y) * 0.35) * 255);
      data[o + 1] = Math.round((white[(y * n + x) * 3 + 2] as number) * 255);
      data[o + 2] = Math.round((smooth(1, 16, x, y) * 0.6 + smooth(2, 8, x, y) * 0.4) * 255);
      data[o + 3] = Math.round(smooth(2, 16, x, y) * 255);
    }
  }
  const tex = new DataTexture(data, n, n, RGBAFormat, UnsignedByteType);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  tex.name = 'rde.inkNoise';
  return tex;
}

/** 1x1 neutral light cookie: full eclipse light, no baked glow, dry. */
function createNeutralLightMap(): DataTexture {
  const tex = new DataTexture(new Uint8Array([255, 0, 0, 0]), 1, 1, RGBAFormat, UnsignedByteType);
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  tex.name = 'rde.lightMap.neutral';
  return tex;
}

export const inkNoiseTexture: DataTexture = createNoiseTexture();
export const neutralLightMap: DataTexture = createNeutralLightMap();

export interface InkSharedUniforms {
  /** Ink colour (linear): black with a violet cast. Hatching, fresnel contours and the composite outline use it. */
  uInk: { value: Color };
  /** rgb = corona (eclipse rim) colour, a = strength. */
  uCorona: { value: Vector4 };
  /** x = hatch period in device pixels, y = hatch strength 0..1, z = ground hatch angle (rad), w = stipple strength. */
  uHatch: { value: Vector4 };
  /** x = brightness floor of the shade wash (0..1 of the lit tone), y = extra hatch depth far from any light pool,
   *  z = brightness floor of the open ground (0 = as x; set by the environment kit). */
  uTone: { value: Vector4 };
  /** World → light-cookie uv: uv = world.xz * xy + zw. */
  uLightMapXf: { value: Vector4 };
  /** Colours of the two baked glow channels of the cookie (g, b). */
  uGlowA: { value: Color };
  uGlowB: { value: Color };
  /** World-space unit vector towards the eclipse (the key light). */
  uEclipseDirW: { value: Vector3 };
  uTime: { value: number };
  /** The two heroes: ground x / z, radius (m) of the light that travels with them, strength 0..1 (0 = absent). */
  uHero: { value: [Vector4, Vector4] };
  /** Moss that settles on old stone and bark: rgb, a = amount 0..1 (0 = none; set by the environment kit). */
  uMoss: { value: Vector4 };
  /** Limited sight (fx/signals/gloom.ts): x = darkness 0..1 (0 = off), y = metres of clear sight around the heroes. */
  uGloom: { value: Vector4 };
  /** Ring of darkness that closes over a room: centre x / z, radius (m), strength 0..1 (0 = off). */
  uGloomRing: { value: Vector4 };
  /** Shading detail: x = liquids (1 full, 0 simple), y = height of the scene picture in pixels. */
  uDetail: { value: Vector4 };
  tInkNoise: { value: Texture };
  tLightMap: { value: Texture };
  /** Legacy (pre-ink) names kept so the portrait studio / renderer wiring stays source compatible. */
  uRimColor: { value: Color };
  uRimStrength: { value: number };
}

export const inkShared: InkSharedUniforms = {
  uInk: { value: new Color(0x0d0916) },
  uCorona: { value: new Vector4(1.0, 0.78, 0.42, 1.0) },
  uHatch: { value: new Vector4(5, 0.9, 0.6, 0.6) },
  uTone: { value: new Vector4(0.6, 0.22, 0, 0) },
  uLightMapXf: { value: new Vector4(0, 0, 0.5, 0.5) },
  uGlowA: { value: new Color(0x35e8cc) },
  uGlowB: { value: new Color(0xffb45a) },
  uEclipseDirW: { value: new Vector3(-0.3, 0.8, -0.5).normalize() },
  uTime: { value: 0 },
  uHero: { value: [new Vector4(0, 0, 1, 0), new Vector4(0, 0, 1, 0)] },
  uMoss: { value: new Vector4(0.13, 0.17, 0.07, 0) },
  uGloom: { value: new Vector4(0, 10, 0, 0) },
  uGloomRing: { value: new Vector4(0, 0, 0, 0) },
  uDetail: { value: new Vector4(1, 0, 0, 0) },
  tInkNoise: { value: inkNoiseTexture },
  tLightMap: { value: neutralLightMap },
  uRimColor: { value: new Color(0x8f86ff) },
  uRimStrength: { value: 0.5 },
};

/** Point the shared cookie at a room's baked light map (null = neutral). `w`/`h` = room size in metres. */
export function setInkLightMap(tex: Texture | null, w = 1, h = 1): void {
  inkShared.tLightMap.value = tex ?? neutralLightMap;
  if (tex) inkShared.uLightMapXf.value.set(1 / Math.max(1e-3, w), 1 / Math.max(1e-3, h), 0, 0);
  else inkShared.uLightMapXf.value.set(0, 0, 0.5, 0.5);
}
