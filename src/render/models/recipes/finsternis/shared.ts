/**
 * Material language of the realm of darkness: bone in three warm whites, void-dyed cloth that never goes fully
 * black (the ink line has to stay visible), dull old gold. One crimson light per figure, nothing else glows.
 */
import { tine } from '../../anatomy';
import { place } from '../../compose';
import type { ColorRef, Palette, PartDef, Vec3Tuple } from '../../types';

export const FM = {
  bone: 0xe2d8c0,
  boneMid: 0xbcb096,
  boneDark: 0x8c826c,
  boneOld: 0xa39470,
  void: 0x14111c,
  cloth: 0x4b4159,
  clothLight: 0x6a5e78,
  clothDark: 0x322b40,
  robe: 0x3a3148,
  gold: 0x9a7740,
  goldLight: 0xcda65c,
  goldDark: 0x5f4a2c,
  wood: 0x5a4438,
  leather: 0x4a3a36,
  verdi: 0x6d8468,
  verdiDark: 0x47584a,
  verdiLight: 0x93a582,
  bronze: 0x80653f,
  paper: 0xd8c9a2,
  crimson: 0xe02a42,
  corona: 0xffc45c,
  rag: 0x7a6d6a,
} as const;

export const FI_PALETTE: Palette = { base: FM.cloth, secondary: FM.clothLight, metal: FM.gold, skin: FM.boneMid, accent: FM.crimson, dark: FM.clothDark, bone: FM.bone };

/** Deterministic scatter. */
export function rng(seed: number): () => number {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

/** Smoothly bent bone rod through points: `r` in the middle, thicker towards both ends. */
export function rod(bone: string, pts: Vec3Tuple[], r: number, o: { color?: ColorRef; sides?: number; knob?: number; mirror?: boolean; shade?: number; subdiv?: number; bones?: string[] } = {}): PartDef {
  const n = pts.length - 1;
  const k = o.knob ?? 1.5;
  return { shape: 'loft', bone, path: pts.map((p, i) => [p[0], p[1], p[2], r * (i === 0 || i === n ? k : 1)]), sides: o.sides ?? 5, subdiv: o.subdiv ?? 0, capStart: 'flat', capEnd: 'flat', color: o.color ?? 'bone', mat: 'bone', mirror: o.mirror, shade: o.shade, ...(o.bones ? { bones: o.bones } : {}) };
}

/** Long bone with two condyles on each end, from a to b. */
export function femur(bone: string, a: Vec3Tuple, b: Vec3Tuple, r: number, o: { color?: ColorRef; mirror?: boolean; shade?: number; sides?: number } = {}): PartDef {
  const at = (t: number): Vec3Tuple => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const st = ([t, k]: [number, number]): [number, number, number, number] => { const p = at(t); return [p[0], p[1], p[2], r * k]; };
  return { shape: 'loft', bone, path: ([[0, 1.3], [0.07, 2.0], [0.2, 1.0], [0.8, 0.95], [0.93, 1.9], [1, 1.2]] as [number, number][]).map(st), sides: o.sides ?? 5, subdiv: 0, capStart: 'flat', capEnd: 'flat', color: o.color ?? 'bone', mat: 'bone', mirror: o.mirror, shade: o.shade };
}

/** A skull about `s` high, face towards +Z. `lit` = embers in the sockets. */
export function skull(bone: string, pos: Vec3Tuple, s: number, rot: Vec3Tuple = [0, 0, 0], o: { color?: ColorRef; lit?: boolean; jaw?: boolean; shade?: number; sides?: number } = {}): PartDef[] {
  const c = o.color ?? 'bone';
  const eye = (x: number): PartDef => ({ shape: 'sphere', bone: '', r: 0.14, detail: 0, squash: [1, 1.05, 0.7], pos: [x, 0.02, 0.36], ...(o.lit ? { color: 'accent', emissive: 1 } : { color: FM.void }) }) as PartDef;
  return place([
    { shape: 'loft', bone: '', path: [[0, -0.46, 0.16, 0.2, 0.18], [0, -0.2, 0.14, 0.27, 0.27], [0, 0.0, 0.04, 0.4, 0.42], [0, 0.26, -0.04, 0.42, 0.48], [0, 0.5, -0.06, 0.2, 0.26]], sides: o.sides ?? 7, subdiv: 0, capStart: 'flat', capEnd: 'flat', color: c, mat: 'bone', shade: o.shade },
    eye(-0.17), eye(0.17),
    ...(o.jaw ? [{ shape: 'rbox', bone: '', segs: 0, size: [0.36, 0.13, 0.3], pos: [0, -0.6, 0.12], rot: [14, 0, 0], round: 0.5, color: c, mat: 'bone', shade: 0.85 } as PartDef] : []),
  ], { bone, pos, rot, scale: s });
}

/** Blank bone mask without a mouth: a long shield of bone, two slits. Local size 1 = 0.36 wide, 0.5 high. */
export function mask(bone: string, pos: Vec3Tuple, s: number, rot: Vec3Tuple = [0, 0, 0], o: { slit?: number; color?: ColorRef } = {}): PartDef[] {
  const w = o.slit ?? 1;
  const slit = (m: number): PartDef => ({ shape: 'loft', bone: '', path: [[m * 0.035, 0.04, 0.115, 0.006, 0.01], [m * 0.09, 0.052, 0.098, 0.018 * w, 0.02], [m * 0.15, 0.085, 0.05, 0.006, 0.012]], sides: 4, subdiv: 0, capStart: 'none', capEnd: 'none', color: 'accent', emissive: 1 });
  return place([
    { shape: 'loft', bone: '', path: [[0, -0.27, 0.03, 0.035, 0.02], [0, -0.17, 0.045, 0.1, 0.05], [0, 0.0, 0.05, 0.165, 0.062], [0, 0.14, 0.035, 0.175, 0.062], [0, 0.25, -0.01, 0.12, 0.05]], sides: 8, subdiv: 0, power: 2.2, capStart: 'flat', capEnd: 'flat', color: o.color ?? 'bone', mat: 'bone' },
    // brow ridge and the bridge of a nose: one relief that catches the light
    { shape: 'loft', bone: '', path: [[0, 0.2, 0.078, 0.012, 0.01], [0, 0.06, 0.122, 0.017, 0.014], [0, -0.07, 0.115, 0.022, 0.014], [0, -0.1, 0.1, 0.012, 0.008]], sides: 4, subdiv: 0, capStart: 'none', color: o.color ?? 'bone', mat: 'bone', shade: 1.04 },
    slit(1), slit(-1),
  ], { bone, pos, rot, scale: s });
}

/** The blackened sun: a dark disc, a glowing rim, short rays. Lies in the XY plane, facing +Z. */
export function blackSun(bone: string, pos: Vec3Tuple, r: number, rot: Vec3Tuple = [0, 0, 0], o: { rays?: number; ray?: number; rim?: number; segs?: number; glow?: number; color?: ColorRef; rayColor?: ColorRef; rayGlow?: number } = {}): PartDef[] {
  const n = o.segs ?? 18;
  const disc: [number, number][] = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const rim = o.rim ?? r * 0.1;
  const out: PartDef[] = [
    { shape: 'extrude', bone: '', outline: disc, depth: rim * 1.2, color: FM.void, mat: 'metal', smooth: 0 },
    { shape: 'torus', bone: '', r, tube: rim, segs: n, sides: 4, rot: [90, 0, 0], color: o.color ?? 'accent', emissive: o.glow ?? 1 },
  ];
  const k = o.rays ?? 0;
  const l = o.ray ?? r * 0.5;
  for (let i = 0; i < k; i++) {
    const a = (i / k) * Math.PI * 2 + 0.2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const q = l * (i % 2 === 0 ? 1 : 0.6);
    const p = (d: number, w: number): [number, number] => [c * d - s * w, s * d + c * w];
    const b = Math.max(0.012, r * 0.13);
    out.push({ shape: 'extrude', bone: '', outline: [p(r * 1.02, -b), p(r + q, 0), p(r * 1.02, b)], depth: rim * 0.9, color: o.rayColor ?? FM.goldLight, mat: 'metal', smooth: 0, ...(o.rayGlow ? { emissive: o.rayGlow } : {}) } as PartDef);
  }
  return place(out, { bone, pos, rot });
}

/**
 * Rib arches around a chest: pairs that spring from the spine (−Z), sweep out and end short of the breastbone.
 * `y0` top, `step` spacing, `w` / `d` half width / depth at the widest pair.
 */
export function ribs(bone: string, n: number, y0: number, step: number, w: number, d: number, r: number, o: { color?: ColorRef; z?: number; gap?: number; drop?: number; sides?: number; widest?: number } = {}): PartDef[] {
  const out: PartDef[] = [];
  const z = o.z ?? 0;
  const drop = o.drop ?? 0.06;
  const mid = o.widest ?? (n - 1) * 0.45;
  for (let i = 0; i < n; i++) {
    const k = 1 - Math.abs(i - mid) / n * 0.62;
    const y = y0 - i * step;
    const W = w * k;
    const D = d * k;
    const g = (o.gap ?? 0.16) * w;
    out.push({ shape: 'loft', bone, path: [[0.0, y, z - D, r * 0.9], [W * 0.72, y + drop * 0.25, z - D * 0.72, r], [W, y - drop * 0.4, z + D * 0.05, r * 1.05], [W * 0.74, y - drop, z + D * 0.78, r], [g, y - drop * 1.15, z + D * 1.02, r * 0.6]], sides: o.sides ?? 4, subdiv: 0, capStart: 'none', capEnd: 'flat', color: o.color ?? 'bone', mat: 'bone', mirror: true, shade: 1 - (i % 2) * 0.06 });
  }
  return out;
}

/** Bone fingers of a big hand: `dir` = where they point; curled claws. */
export function claws(bone: string, at: Vec3Tuple, n: number, len: number, r: number, spread: number, o: { color?: ColorRef; mirror?: boolean; curl?: number; sides?: number } = {}): PartDef[] {
  const c = o.curl ?? 0.35;
  return Array.from({ length: n }, (_, i) => {
    const u = n > 1 ? i / (n - 1) - 0.5 : 0;
    const x = u * spread;
    const l = len * (1 - Math.abs(u) * 0.35);
    return tine(bone, [[at[0] + x * 0.5, at[1], at[2] - x * 0.1], [at[0] + x * 0.95, at[1] - l * 0.5, at[2] + l * 0.12], [at[0] + x * 1.05, at[1] - l, at[2] + l * c]], r, { color: o.color ?? 'bone', sides: o.sides ?? 4, subdiv: 0, mirror: o.mirror });
  });
}

/** One lame of a pauldron / tasset over the left limb, mirrored. */
export const lame = (bone: string, pos: Vec3Tuple, r: Vec3Tuple, rot: Vec3Tuple, color: ColorRef = 'bone', mirror = true): PartDef => ({ shape: 'shell', bone, r, az: [-20, 200], pol: [8, 84], thickness: 0.022, segs: [6, 1], pos, rot, color, mat: 'bone', mirror });
export const band = (bone: string, pos: Vec3Tuple, r: number, tube: number, rot: Vec3Tuple = [0, 0, 0], color: ColorRef = FM.gold, segs = 10): PartDef => ({ shape: 'torus', bone, r, tube, segs, sides: 3, pos, rot, color, mat: 'metal' });

/** Hood: an open shell with a deep, dark inside. */
export function hood(bone: string, r: number, o: { color?: ColorRef; peak?: number; pos?: Vec3Tuple } = {}): PartDef[] {
  const [x, y, z] = o.pos ?? [0, 0.08, -0.01];
  const c = o.color ?? 'base';
  return [
    { shape: 'shell', bone, r: [r, r * 1.28, r * 1.16], az: [38, 322], pol: [0, 142], thickness: r * 0.2, segs: [9, 4], pos: [x, y, z], color: c, mat: 'cloth' },
    { shape: 'loft', bone, path: [[x - r * 0.62, y - r * 0.95, z + r * 0.7, r * 0.14], [x - r * 0.78, y + r * 0.1, z + r * 0.82, r * 0.17], [x, y + r * (1.02 + (o.peak ?? 0.1)), z + r * 0.98, r * 0.2], [x + r * 0.78, y + r * 0.1, z + r * 0.82, r * 0.17], [x + r * 0.62, y - r * 0.95, z + r * 0.7, r * 0.14]], sides: 4, subdiv: 1, color: c, mat: 'cloth', shade: 1.16 },
    { shape: 'sphere', bone, r: r * 0.86, detail: 1, squash: [0.92, 1.12, 0.92], pos: [x, y - 0.01, z], color: FM.void },
  ];
}
