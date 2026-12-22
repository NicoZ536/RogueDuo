/**
 * Cooled crust: an ellipsoid broken into floes (spherical Voronoi cells). Every floe is a bevelled plate with chipped
 * edges, its own tilt, height and tone; between them the molten core shows. This is the body language of everything in
 * the Aschelande that was poured instead of born (slag beast, magma colossus, pauldrons of the marshal).
 */
import type { ColorRef, PartDef, SurfaceKind, Vec3Tuple } from '../../types';
import { AL } from './shared';

export interface CrustOpts {
  /** Number of floes on the whole ellipsoid (only those that survive the culling cost triangles). */
  n: number;
  seed: number;
  /** Tones of the plates; each floe picks one (first = most common). */
  colors: readonly ColorRef[];
  /** Width of the cracks and height of the plates in metres. */
  gap?: number;
  lift?: number;
  /** Floes whose centre looks further down than this are left out (default −0.55, −1 = keep all). */
  floor?: number;
  /** Ellipsoids of neighbouring masses in the same space: floes inside them would never be seen. */
  hidden?: readonly { c: Vec3Tuple; r: Vec3Tuple }[];
  /** Extra culling: return false to drop the floe with this direction (e.g. to open a furnace mouth). */
  keep?: (d: Vec3Tuple) => boolean;
  /** Where the cracks burn: directions with the half angle of the spot in degrees. Cracks open wider towards its middle. */
  hot?: readonly { d: Vec3Tuple; a: number }[];
  /** Colour and strength of the fire (default: accent of the figure; props name a colour). */
  fire?: { color: ColorRef; emissive: number };
  /** Unevenness of the ground form (fraction of the radius). */
  rough?: number;
  gloss?: number;
  mat?: SurfaceKind;
  /** Leave out the black kernel (limbs with something burning inside). */
  hollow?: boolean;
  mirror?: boolean;
  rot?: Vec3Tuple;
  /** Strokes of the burin across every larger floe (one tapered triangle each): lit faces of big bodies keep their engraving. */
  cuts?: number;
}

const dot = (a: readonly number[], b: readonly number[]): number => (a[0] as number) * (b[0] as number) + (a[1] as number) * (b[1] as number) + (a[2] as number) * (b[2] as number);
const unit = (a: Vec3Tuple): Vec3Tuple => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function stream(seed: number): () => number {
  let s = (Math.imul(seed + 17, 2654435761) ^ 0x5bd1e995) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Plates of a crust as parts of `bone` (one part per tone), centred at `pos` with radii `r`. */
export function crust(bone: string, pos: Vec3Tuple, r: Vec3Tuple, o: CrustOpts): PartDef[] {
  const rnd = stream(o.seed);
  const gap = o.gap ?? 0.02;
  const lift = o.lift ?? 0.035;
  const mean = (r[0] + r[1] + r[2]) / 3;
  const rough = o.rough ?? 0.07;
  const phase = rnd() * 9;
  // unevenly spread seeds: a jittered spiral with holes, so that big floes lie next to splinters
  const seeds: Vec3Tuple[] = [];
  const total = Math.round(o.n * 1.3);
  for (let i = 0; i < total; i++) {
    const y = 1 - (2 * (i + 0.5)) / total;
    const q = Math.sqrt(1 - y * y);
    const a = i * 2.39996 + phase;
    const j = 1.15 / Math.sqrt(total);
    const d = unit([Math.cos(a) * q + (rnd() - 0.5) * j * 2, y + (rnd() - 0.5) * j * 2, Math.sin(a) * q + (rnd() - 0.5) * j * 2]);
    if (rnd() > 0.23) seeds.push(d);
  }
  const bump = (d: Vec3Tuple): number => 1 + rough * (Math.sin(d[0] * 5.1 + phase) * Math.sin(d[1] * 4.3 - phase * 2) + 0.6 * Math.sin(d[2] * 7.7 + phase * 3));
  const at = (d: Vec3Tuple, k: number, up: number): Vec3Tuple => {
    const b = bump(d) * k;
    const n = unit([d[0] / r[0], d[1] / r[1], d[2] / r[2]]);
    return [d[0] * r[0] * b + n[0] * up, d[1] * r[1] * b + n[1] * up, d[2] * r[2] * b + n[2] * up];
  };
  /** 0 = cold, 1 = middle of a hot spot. */
  const heat = (d: Vec3Tuple): number => {
    let k = 0;
    for (const h of o.hot ?? []) k = Math.max(k, 1 - (Math.acos(Math.max(-1, Math.min(1, dot(unit(h.d), d)))) * 57.3) / h.a);
    return k;
  };
  const fire: number[] = [];
  const cuts: number[] = [];
  const soups: { tris: number[]; tint: number[] }[] = o.colors.map(() => ({ tris: [], tint: [] }));
  seeds.forEach((s, si) => {
    const tone = rnd() < 0.5 ? 0 : Math.floor(rnd() * o.colors.length);
    const height = lift * (0.45 + rnd() * 1.1);
    const tilt: [number, number] = [(rnd() - 0.5) * 0.36, (rnd() - 0.5) * 0.36];
    const shade = 0.88 + rnd() * 0.26;
    if (s[1] < (o.floor ?? -0.55)) return;
    if (o.keep && !o.keep(s)) return;
    const c0 = at(s, 1, 0);
    for (const h of o.hidden ?? []) if (Math.hypot((c0[0] + pos[0] - h.c[0]) / h.r[0], (c0[1] + pos[1] - h.c[1]) / h.r[1], (c0[2] + pos[2] - h.c[2]) / h.r[2]) < 0.93) return;
    // cell in the tangent plane of its seed: clip a square by the bisectors of the neighbours
    const t1 = unit(cross(Math.abs(s[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], s));
    const t2 = cross(s, t1);
    const open = gap * (1 + 1.6 * Math.max(0, heat(s)));
    let poly: [number, number][] = [[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]];
    for (let q = 0; q < seeds.length && poly.length > 2; q++) {
      const w = seeds[q] as Vec3Tuple;
      if (q === si || dot(w, s) < 0) continue;
      const m: Vec3Tuple = [s[0] - w[0], s[1] - w[1], s[2] - w[2]];
      const k0 = dot(m, s) - (open / 2 / mean) * Math.hypot(m[0], m[1], m[2]);
      const ka = dot(m, t1);
      const kb = dot(m, t2);
      const next: [number, number][] = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i] as [number, number];
        const b = poly[(i + 1) % poly.length] as [number, number];
        const va = k0 + ka * a[0] + kb * a[1];
        const vb = k0 + ka * b[0] + kb * b[1];
        if (va >= 0) next.push(a);
        if (va >= 0 !== vb >= 0) next.push([a[0] + ((b[0] - a[0]) * va) / (va - vb), a[1] + ((b[1] - a[1]) * va) / (va - vb)]);
      }
      poly = next;
    }
    if (poly.length < 3) return;
    // weld slivers, chip one long edge
    const rim: [number, number][] = [];
    for (const p of poly) {
      const l = rim[rim.length - 1];
      if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.05) rim.push(p);
    }
    if (rim.length > 3 && Math.hypot((rim[0] as number[])[0]! - (rim[rim.length - 1] as number[])[0]!, (rim[0] as number[])[1]! - (rim[rim.length - 1] as number[])[1]!) < 0.05) rim.pop();
    if (rim.length < 3) return;
    let cx = 0;
    let cy = 0;
    for (const p of rim) {
      cx += p[0] / rim.length;
      cy += p[1] / rim.length;
    }
    let long = 0;
    let li = 0;
    rim.forEach((p, i) => {
      const b = rim[(i + 1) % rim.length] as [number, number];
      const l = Math.hypot(b[0] - p[0], b[1] - p[1]);
      if (l > long) {
        long = l;
        li = i;
      }
    });
    if (long > 0.26) {
      const a = rim[li] as [number, number];
      const b = rim[(li + 1) % rim.length] as [number, number];
      const f = 0.35 + rnd() * 0.3;
      const deep = 0.12 + rnd() * 0.16;
      const mx = a[0] + (b[0] - a[0]) * f;
      const my = a[1] + (b[1] - a[1]) * f;
      rim.splice(li + 1, 0, [mx + (cx - mx) * deep, my + (cy - my) * deep]);
    }
    const dir = (a: number, b: number): Vec3Tuple => unit([s[0] + t1[0] * a + t2[0] * b, s[1] + t1[1] * a + t2[1] * b, s[2] + t1[2] * a + t2[2] * b]);
    const soup = soups[tone] as { tris: number[]; tint: number[] };
    const tri = (a: Vec3Tuple, b: Vec3Tuple, c: Vec3Tuple, f: number): void => {
      soup.tris.push(...a, ...b, ...c);
      soup.tint.push(f);
    };
    const low: Vec3Tuple[] = [];
    const top: Vec3Tuple[] = [];
    const ins = 0.87;
    for (const [a, b] of rim) {
      low.push(at(dir(a, b), 0.93, 0));
      const ta = cx + (a - cx) * ins;
      const tb = cy + (b - cy) * ins;
      top.push(at(dir(ta, tb), 1, height + (tilt[0] * (a - cx) + tilt[1] * (b - cy)) * mean));
    }
    // floor of the cracks: burns from the edge of the floe to the middle of the gap
    const out = 1 + (open * 1.1) / mean / Math.max(0.1, long);
    for (let i = 0; i < rim.length; i++) {
      const j = (i + 1) % rim.length;
      const a = rim[i] as [number, number];
      const b = rim[j] as [number, number];
      if (heat(dir((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) <= 0) continue;
      const oa = at(dir(cx + (a[0] - cx) * out, cy + (a[1] - cy) * out), 0.95, 0);
      const ob = at(dir(cx + (b[0] - cx) * out, cy + (b[1] - cy) * out), 0.95, 0);
      fire.push(...(low[i] as Vec3Tuple), ...oa, ...ob, ...(low[i] as Vec3Tuple), ...ob, ...(low[j] as Vec3Tuple));
    }
    const mid = at(dir(cx, cy), 1, height + 0.012);
    for (let i = 0; i < rim.length; i++) {
      const j = (i + 1) % rim.length;
      const a = low[i] as Vec3Tuple;
      const b = low[j] as Vec3Tuple;
      const c = top[j] as Vec3Tuple;
      const d = top[i] as Vec3Tuple;
      tri(a, b, c, shade * 0.72);
      tri(a, c, d, shade * 0.72);
      tri(d, c, mid, shade);
    }
    if (o.cuts && long * mean > 0.13) for (let q = 0; q < o.cuts; q++) {
      // parallel lines, slanted the same way on every floe: where does this one enter and leave the plate?
      const off = (q - (o.cuts - 1) / 2) * (0.055 / mean) + 0.02;
      const ux = 0.77;
      const uy = 0.64;
      let from = 0;
      let to = 0;
      for (let i = 0; i < rim.length; i++) {
        const a = rim[i] as [number, number];
        const b = rim[(i + 1) % rim.length] as [number, number];
        const da = (a[1] - cy) * ux - (a[0] - cx) * uy - off;
        const db = (b[1] - cy) * ux - (b[0] - cx) * uy - off;
        if (da >= 0 === db >= 0) continue;
        const f = da / (da - db);
        const l = (a[0] + (b[0] - a[0]) * f - cx) * ux + (a[1] + (b[1] - a[1]) * f - cy) * uy;
        from = Math.min(from, l);
        to = Math.max(to, l);
      }
      const spot = (l: number, side: number): Vec3Tuple => at(dir(cx + ux * l - uy * (off + side), cy + uy * l + ux * (off + side)), 1, height + 0.02);
      const w = 0.0075 / mean;
      cuts.push(...spot(from * 0.72, -w), ...spot(to * (0.3 + 0.12 * q), 0), ...spot(from * 0.72, w));
    }
  });
  const plates = soups.flatMap((q, i): PartDef[] => (q.tris.length === 0 ? [] : [{ shape: 'tris', bone, tris: q.tris, tint: q.tint, pos, rot: o.rot, color: o.colors[i], mat: o.mat ?? 'stone', gloss: o.gloss ?? 0.16, smooth: 22, mirror: o.mirror }]));
  // soot black kernel: closes the view between cold floes
  if (!o.hollow) plates.push({ shape: 'sphere', bone, r: 1, detail: 1, squash: [r[0] * 0.9, r[1] * 0.9, r[2] * 0.9], pos, rot: o.rot, color: AL.black, mat: 'stone', mirror: o.mirror });
  if (cuts.length > 0) plates.push({ shape: 'tris', bone, tris: cuts, pos, rot: o.rot, color: AL.black, mat: 'cloth', smooth: 0, mirror: o.mirror });
  if (fire.length > 0) plates.push({ shape: 'tris', bone, tris: fire, pos, rot: o.rot, color: o.fire?.color ?? 'accent', emissive: o.fire?.emissive ?? 0.85, smooth: 0, mirror: o.mirror });
  return plates;
}

/** The same parts, `k` times as large around the origin of their bone. */
export const grow = (k: number, parts: PartDef[]): PartDef[] => parts.map((p) => {
  const q = p.scale ?? 1;
  return { ...p, scale: typeof q === 'number' ? q * k : [q[0] * k, q[1] * k, q[2] * k], pos: p.pos && [p.pos[0] * k, p.pos[1] * k, p.pos[2] * k] } as PartDef;
});
