/** Grown shapes of the Frostkrone: broken rock and the snow that lies on it. Nothing here has a straight edge. */
import { B, CLEAN, SNOW, hash } from './shapes';
import { FK } from './palette';
import type { P, V3 } from './shapes';

/** Irregular convex outline (half extents 1), corners never evenly spread; clockwise seen from above. */
const outline = (seed: number, n: number, ragged: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + (hash(seed + i * 3) - 0.5) * 0.62) / n) * Math.PI * 2;
    // between circle and square
    const k = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const r = (0.45 + 0.55 * Math.min(1.25, k)) * (1 - hash(seed * 3 + i * 7) * ragged);
    out.push([Math.sin(a) * r, Math.cos(a) * r]);
  }
  return out;
};
/** Rings of one outline, joined to a closed body with flat faces; rings carry [y, scale, dx, dz, tilt x, tilt z]. */
type Ring = readonly [number, number, number, number, number, number];
const body = (o: readonly [number, number][], size: V3, rings: readonly Ring[], seed: number, jitter: number, tone: (ring: number, i: number) => number): { tris: number[]; tint: number[] } => {
  const n = o.length;
  const tris: number[] = [];
  const tint: number[] = [];
  const at = (j: number, i: number): V3 => {
    const [y, k, dx, dz, tx, tz] = rings[j] as Ring;
    const [ox, oz] = o[i % n] as [number, number];
    const w = 1 + (hash(seed + (i % n) * 11 + j * 29) - 0.5) * jitter;
    const x = ox * k * w;
    const z = oz * k * w;
    return [dx + (x * size[0]) / 2, y + tx * x + tz * z, dz + (z * size[2]) / 2];
  };
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) {
    const t = tone(j, i);
    tris.push(...at(j, i), ...at(j, i + 1), ...at(j + 1, i + 1), ...at(j, i), ...at(j + 1, i + 1), ...at(j + 1, i));
    tint.push(t, t);
  }
  const last = rings.length - 1;
  const top = rings[last] as Ring;
  const mid: V3 = [top[2], top[0], top[3]];
  for (let i = 0; i < n; i++) {
    tris.push(...at(last, i), ...at(last, i + 1), ...mid);
    tint.push(tone(last, i));
  }
  return { tris, tint };
};

/** Snow on something flat: a soft irregular cushion that bulges a little over its support. `pos` = middle of its underside. */
export const cap = (size: V3, pos: V3, seed: number, rot?: V3): P => {
  const o = outline(seed * 7 + 2, size[0] * size[2] > 0.5 ? 11 : 8, 0.2);
  const h = size[1];
  const g = body(o, size, [[-h * 0.12, 0.93, 0, 0, 0, 0], [h * 0.35, 1.03, 0, 0, 0, 0], [h * 0.78, 0.86, 0, 0, 0, 0], [h, 0.5, 0, 0, 0, 0]], seed, 0.07, (j) => (j === 0 ? 0.84 : j === 1 ? 0.95 : 1.02));
  return { shape: 'tris', bone: B, tris: g.tris, tint: g.tint, pos, rot, smooth: 62, color: FK.snow, mat: SNOW, gloss: 0 };
};

/**
 * Snow that lies on the ground: no edge, a crest that wanders, one steep side in shade. `lee` 0 = even heap (around the
 * foot of things), 1 = drift with a crest. The rim keeps the tone of trodden snow, so it melts into the ground.
 */
export function mound(rx: number, rz: number, h: number, seed: number, o: { pos?: V3; lee?: number; color?: number } = {}): P {
  const lee = o.lee ?? 0;
  const nr = lee > 0 ? 7 : 3;
  const na = lee > 0 ? 26 : 14;
  const c = o.pos ?? [0, 0, 0];
  const k1 = hash(seed) * 6.28;
  const k2 = hash(seed + 1) * 6.28;
  const tones: number[] = [];
  const at = (i: number, j: number): V3 => {
    const a = (i / na) * Math.PI * 2;
    const r = j / nr;
    const wob = 1 + 0.15 * Math.sin(a * 2 + k1) + 0.11 * Math.sin(a * 3 + k2) + 0.06 * Math.sin(a * 5 + k1 * 2);
    const x = Math.cos(a) * r * wob;
    const z = Math.sin(a) * r * wob;
    let y = 1 - r ** 1.7;
    let t = 0.9 + 0.12 * (1 - r);
    if (lee > 0) {
      const crest = 0.14 + 0.16 * Math.sin(x * 2.6 + k1);
      const back = z < crest;
      const fall = back ? Math.max(0, 1 - (crest - z) / 1.5) ** 1.3 : Math.max(0, 1 - (z - crest) / 0.5) ** 1.1;
      y = fall * (1 - r * r) * 1.3;
      t = back ? 0.86 + 0.2 * Math.min(1, y * 1.3) : 0.8 + 0.08 * (1 - y);
    }
    tones[j * 64 + (i % na)] = t;
    return [c[0] + x * rx, c[1] + h * y - 0.01, c[2] + z * rz];
  };
  const tris: number[] = [];
  const tint: number[] = [];
  const tone = (i: number, j: number): number => tones[j * 64 + (i % na)] as number;
  for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) {
    if (j > 0) {
      tris.push(...at(i, j), ...at(i + 1, j), ...at(i + 1, j + 1));
      tint.push((tone(i, j) + tone(i + 1, j) + tone(i + 1, j + 1)) / 3);
    }
    tris.push(...at(i, j), ...at(i + 1, j + 1), ...at(i, j + 1));
    tint.push((tone(i, j) + tone(i + 1, j + 1) + tone(i, j + 1)) / 3);
  }
  return { shape: 'tris', bone: B, tris, tint, color: o.color ?? FK.drift, mat: SNOW, gloss: 0, smooth: 50 };
}

/** Broken stone: large flat faces under a slanting top, `pos` = its middle, `size` = half extents. */
export const rock = (pos: V3, size: V3, seed: number, color: number = FK.rock, o: { rot?: V3; clean?: boolean } = {}): P => {
  const h = size[1];
  const t = (hash(seed + 21) - 0.5) * h * 0.7;
  const u = (hash(seed + 23) - 0.2) * -h * 0.7;
  const g = body(outline(seed * 5 + 1, 6 + (seed % 2), 0.32), [size[0] * 2, 0, size[2] * 2], [
    [-h, 1.02, 0, 0, 0, 0], [h * 0.18, 0.98, 0, 0, t * 0.5, u * 0.5], [h * 0.86, 0.6 + hash(seed + 9) * 0.14, size[0] * (hash(seed + 5) - 0.5) * 0.3, size[2] * (hash(seed + 6) - 0.6) * 0.3, t, u],
  ], seed, 0.16, (j, i) => (j === 2 ? 1.12 : 0.88 + hash(seed + i * 5 + j * 3) * 0.24));
  return { shape: 'tris', bone: B, tris: g.tris, tint: g.tint, pos, rot: o.rot ?? [0, hash(seed) * 360, 0], smooth: 0, color, mat: 'stone', gloss: o.clean ? CLEAN : undefined };
};

/** Weathered tower of layered rock: every layer juts out differently and carries its snow. */
export function strata(w: number, d: number, h: number, seed: number, layers: number): P[] {
  const out: P[] = [];
  let y = -0.25;
  let x = 0;
  let z = 0;
  for (let i = 0; i < layers; i++) {
    const u = i / layers;
    const lh = ((h + 0.25) / layers) * (0.75 + hash(seed + i * 3) * 0.5);
    const k = (1 - u * 0.45) * (0.84 + hash(seed + i * 5) * 0.32);
    const sx = w * k;
    const sz = d * k;
    const tx = (hash(seed + i) - 0.5) * 0.22 * lh;
    const tz = (hash(seed + i * 2) - 0.7) * 0.3 * lh;
    const o = outline(seed + i * 13, 8, 0.34);
    const g = body(o, [sx, 0, sz], [[0, 0.94, 0, 0, 0, 0], [lh * 0.42, 1.04, 0, 0, tx * 0.5, tz * 0.5], [lh * 0.95, 0.88, 0, 0, tx, tz]], seed + i, 0.13, (j, q) => (j === 0 ? 0.78 : 0.94) + hash(seed + q * 5 + j * 3 + i) * 0.22);
    out.push({ shape: 'tris', bone: B, tris: g.tris, tint: g.tint, pos: [x, y, z], smooth: 0, color: hash(seed + i * 7) < 0.35 ? FK.rockDark : hash(seed + i * 7) < 0.75 ? FK.rock : FK.rockLight, mat: 'stone', gloss: CLEAN });
    // the snow follows the ledge it lies on
    const c = body(o, [sx, 0, sz], [[lh * 0.86, 0.86, 0, -sz * 0.03, tx, tz], [lh * 0.95 + 0.07, 0.84, 0, -sz * 0.04, tx, tz], [lh * 0.95 + (i === layers - 1 ? 0.2 : 0.12), 0.6, 0, -sz * 0.05, tx * 0.7, tz * 0.7]], seed + i, 0.13, (j) => (j === 0 ? 0.86 : j === 1 ? 0.97 : 1.03));
    out.push({ shape: 'tris', bone: B, tris: c.tris, tint: c.tint, pos: [x, y, z], smooth: 48, color: FK.snow, mat: SNOW, gloss: 0 });
    y += lh * 0.93;
    x += (hash(seed + i * 13) - 0.5) * w * 0.3;
    z += (hash(seed + i * 17) - 0.65) * d * 0.24;
  }
  return out;
}
