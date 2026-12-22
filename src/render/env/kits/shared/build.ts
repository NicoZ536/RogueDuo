/**
 * Building blocks of the refuge kit: masonry, timber, roofs, cloth, light and household goods as plain PartDefs.
 * Everything is authored around the origin (+Y up, +Z = front, towards the camera) and seeded, so no two stones or
 * boards are alike and nothing is perfectly upright. Used by kits/shared, kits/hub and kits/training.
 */
import { tine } from '../../../models/anatomy';
import { place } from '../../../models/compose';
import type { PartDef, SurfaceKind } from '../../../models/types';
import { hash } from '../fluesterwald/growth';

export type P = PartDef;
export type V3 = [number, number, number];
export const B = 'root';

/** Muted plate tints of the refuge; gold and cyan are the only luminous tones, ember belongs to real fires. */
export const RK = {
  stone: 0x9a9388,
  stoneDark: 0x6f6a72,
  stoneLight: 0xc0b7a2,
  mortar: 0x54505a,
  wood: 0x86694b,
  woodDark: 0x553f31,
  woodLight: 0xa98a62,
  slate: 0x5a5a72,
  slateDark: 0x464459,
  straw: 0xb89a5c,
  canvas: 0xb7a88c,
  canvasDark: 0x857663,
  rope: 0xa98f64,
  iron: 0x4c4b57,
  steel: 0xa4a8b4,
  gilt: 0xc99a50,
  copper: 0xb0704a,
  bone: 0xe0d5b8,
  paper: 0xddcfa9,
  disc: 0x120d1a,
  gold: 0xffc864,
  corona: 0xffd58a,
  cyan: 0x44e6cf,
  ember: 0xff6a2c,
  violet: 0x9b6cff,
  red: 0x7f423c,
  blue: 0x43517e,
  green: 0x4f6b52,
  plum: 0x5f4069,
  ochre: 0xa27c3d,
  leaf: 0x66764c,
  leafDark: 0x45604f,
  hay: 0xa98d52,
} as const;

/** Part plus its reflection across the local YZ plane (unlike `mirror`, this survives being placed off-centre). */
export function pair(p: P): P[] {
  const m = { ...p } as P;
  if (p.pos) m.pos = [-p.pos[0], p.pos[1], p.pos[2]];
  if (p.rot) m.rot = [p.rot[0], -p.rot[1], -p.rot[2]];
  if (m.shape === 'loft') m.path = m.path.map((s) => [-s[0], ...s.slice(1)] as typeof s);
  return [p, m];
}

// ── stone ──────────────────────────────────────────────────────────────────────────────────────────────────

interface BlockOpt {
  rot?: V3;
  tone?: number;
  round?: number;
  /** Clean cut stone: no moss (new masonry). */
  clean?: boolean;
  taper?: number | [number, number];
}

/** One cut stone (44 triangles) with a seeded irregularity; `y` is the bottom. */
export function block(sx: number, sy: number, sz: number, x: number, y: number, z: number, seed: number, o: BlockOpt = {}): P {
  const t = hash(seed * 7 + 3);
  const r = o.rot ?? [0, 0, 0];
  return {
    shape: 'rbox',
    bone: B,
    segs: 0,
    size: [sx * (0.965 + hash(seed + 1) * 0.05), sy * (0.97 + hash(seed + 9) * 0.03), sz * (0.95 + hash(seed + 2) * 0.08)],
    pos: [x, y + sy / 2, z],
    rot: [r[0], r[1] + (hash(seed + 3) - 0.5) * 3, r[2] + (hash(seed + 6) - 0.5) * 1.2],
    round: o.round ?? 0.16,
    taper: o.taper,
    noise: [0.012, 4, seed % 50],
    color: o.tone ?? (t < 0.3 ? RK.stoneDark : t < 0.74 ? RK.stone : RK.stoneLight),
    shade: 0.92 + hash(seed + 4) * 0.15,
    mat: 'stone',
    gloss: o.clean ? 0.055 : undefined,
    smooth: 20,
  };
}

/**
 * Straight masonry from x0 to x1 (centre line z, bottom y0). `tops` gives the number of courses along the run
 * (interpolated), so walls can step down into a ruin; `gap` leaves openings [from, to, courses]; `bond` = stone length.
 */
export function wall(x0: number, x1: number, z: number, y0: number, tops: readonly number[], o: { thick?: number; course?: number; bond?: number; seed?: number; tone?: number; clean?: boolean; gaps?: readonly [number, number, number, number?][] } = {}): P[] {
  const course = o.course ?? 0.36;
  const bond = o.bond ?? 0.62;
  const thick = o.thick ?? 0.46;
  const seed = o.seed ?? 1;
  const out: P[] = [];
  const len = x1 - x0;
  const max = Math.max(...tops);
  for (let c = 0; c < max; c++) {
    let x = x0;
    let i = 0;
    while (x < x1 - 0.04) {
      let w = bond * (0.78 + hash(seed + c * 17 + i * 5) * 0.5);
      if (i === 0 && c % 2 === 1) w *= 0.55;
      if (x1 - x - w < bond * 0.4) w = x1 - x;
      const mid = x + w / 2;
      const u = len > 0 ? Math.min(0.999, Math.max(0, (mid - x0) / len)) * (tops.length - 1) : 0;
      const k = Math.floor(u);
      const top = (tops[k] as number) + ((tops[Math.min(tops.length - 1, k + 1)] as number) - (tops[k] as number)) * (u - k);
      const open = o.gaps?.some((g) => mid > g[0] && mid < g[1] && c < g[2] && c >= (g[3] ?? 0));
      if (c + 0.5 < top + (hash(seed + i * 3 + c) - 0.5) * 0.3 && !open) out.push(block(w - 0.02, course - 0.012, thick, mid, y0 + c * course, z + (hash(seed + c + i * 7) - 0.5) * 0.04, seed + c * 31 + i * 7, { tone: o.tone, clean: o.clean }));
      x += w;
      i++;
    }
  }
  return out;
}

/** Round pier of drums with a plinth and a cap. */
export function column(h: number, r: number, x: number, z: number, y0 = 0, broken = false, clean = false): P[] {
  const g = clean ? 0.055 : undefined;
  const out: P[] = [
    { shape: 'cyl', bone: B, r: r * 1.5, r2: r * 1.4, h: 0.16, sides: 8, pos: [x, y0 + 0.08, z], color: RK.stoneDark, mat: 'stone', gloss: g, smooth: 20 },
    { shape: 'lathe', bone: B, profile: [[r * 1.3, 0.16], [r * 1.22, 0.26], [r * 1.02, 0.34], [r * 0.98, h * 0.5], [r * 0.86, h]], sides: 20, lobes: 10, lobeDepth: -0.07, pos: [x, y0, z], color: RK.stoneLight, shade: 0.95, mat: 'stone', gloss: g, smooth: 38 },
  ];
  if (broken) out.push({ shape: 'sphere', bone: B, r: r * 0.88, detail: 1, squash: [1, 0.45, 1], pos: [x, y0 + h - 0.02, z], rot: [15, 40, 8], noise: [0.06, 4, x * 3], color: RK.stoneLight, mat: 'stone', smooth: 18 });
  else
    out.push(
      { shape: 'lathe', bone: B, profile: [[r * 0.9, h], [r * 1.02, h + 0.06], [r * 1.42, h + 0.2]], sides: 14, pos: [x, y0, z], color: RK.stone, mat: 'stone', gloss: g },
      { shape: 'rbox', bone: B, segs: 0, size: [r * 3, 0.14, r * 3], pos: [x, y0 + h + 0.27, z], round: 0.2, color: RK.stoneDark, mat: 'stone', gloss: g, smooth: 20 },
    );
  return out;
}

/** Arch of voussoirs in the XY plane (centre x, spring height y): n stones, optional gap [from, to] in stones. */
export function voussoirs(cx: number, y: number, z: number, r: number, n: number, o: { a0?: number; a1?: number; size?: V3; key?: boolean; gap?: readonly [number, number]; seed?: number; clean?: boolean } = {}): P[] {
  const a0 = o.a0 ?? 0;
  const a1 = o.a1 ?? 180;
  const s = o.size ?? [0.4, 0.46, 0.5];
  const out: P[] = [];
  for (let i = 0; i < n; i++) {
    if (o.gap && i >= o.gap[0] && i < o.gap[1]) continue;
    const a = a0 + ((i + 0.5) / n) * (a1 - a0);
    const rad = (a * Math.PI) / 180;
    const key = o.key === true && i === (n - 1) / 2;
    const seed = (o.seed ?? 0) + i * 3;
    out.push({ shape: 'rbox', bone: B, segs: 0, size: [s[1] * (key ? 1.35 : 1), s[0], s[2] * (key ? 1.16 : 1)], pos: [cx + Math.cos(rad) * r, y + Math.sin(rad) * r, z], rot: [0, 0, a], round: 0.16, noise: [0.012, 4, seed], color: key ? RK.stoneLight : hash(seed) < 0.35 ? RK.stoneDark : hash(seed) < 0.8 ? RK.stone : RK.stoneLight, mat: 'stone', gloss: o.clean ? 0.055 : undefined, smooth: 24 });
  }
  return out;
}

/** Fallen stones scattered in a sector. */
export function rubble(n: number, r0: number, r1: number, seed: number, a0 = 0, a1 = 360): P[] {
  const out: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((a0 + (a1 - a0) * hash(seed + i * 5)) * Math.PI) / 180;
    const d = r0 + (r1 - r0) * hash(seed + i * 11 + 2);
    const s = 0.16 + hash(seed + i * 13 + 4) * 0.26;
    out.push(block(s * 1.4, s, s * 1.1, Math.sin(a) * d, -0.05, Math.cos(a) * d, seed + i * 17, { rot: [(hash(seed + i) - 0.5) * 24, hash(seed + i * 3) * 180, (hash(seed + i * 7) - 0.5) * 22] }));
  }
  return out;
}

// ── eclipse leitmotif ──────────────────────────────────────────────────────────────────────────────────────

/** Black disc with a burning rim. The disc faces +Y before `rot` (use [90,0,0] for the front). */
export function sun(r: number, pos: V3, rot: V3 = [90, 0, 0], color: number = RK.corona, glow = 1): P[] {
  return [
    { shape: 'cyl', bone: B, r, h: Math.max(0.03, r * 0.2), sides: 20, pos, rot, color: RK.disc, mat: 'metal', gloss: 0.4 },
    { shape: 'torus', bone: B, r: r * 1.12, tube: Math.max(0.012, r * 0.09), segs: 22, sides: 5, pos, rot, color, emissive: glow },
    ...(r < 0.1 ? [] : place(rays(12, r * 1.24, r * 1.66, r * 0.1, [0, 0, 0], { color: glow ? color : undefined, emissive: glow || undefined, depth: Math.max(0.02, r * 0.1) }), { bone: B, pos, rot: [rot[0] - 90, rot[1], rot[2]] })),
  ];
}
/** Corona rays as gilt wedges in the XY plane around `pos`. */
export function rays(n: number, r0: number, r1: number, half: number, pos: V3, o: { color?: number; emissive?: number; depth?: number; a0?: number; arc?: number } = {}): P[] {
  const out: P[] = [];
  const arc = o.arc ?? 360;
  for (let i = 0; i < n; i++) {
    const a = (o.a0 ?? 0) + (arc >= 360 ? (i / n) * arc : (i / (n - 1)) * arc);
    const len = (i % 2 === 0 ? 1 : 0.6) * (r1 - r0);
    out.push({ shape: 'extrude', bone: B, outline: [[-half, r0], [half, r0], [0, r0 + len]], depth: o.depth ?? 0.05, pos, rot: [0, 0, a], color: o.color ?? RK.gilt, emissive: o.emissive, mat: o.emissive ? undefined : 'metal', gloss: 0.7, smooth: 0 });
  }
  return out;
}

const GLYPHS: [number, number][][] = [
  [[-0.035, -0.11], [-0.01, -0.11], [-0.01, -0.02], [0.05, 0.05], [0.03, 0.07], [-0.01, 0.025], [-0.01, 0.11], [-0.035, 0.11]],
  [[0, -0.12], [0.06, -0.02], [0.02, -0.02], [0.02, 0.12], [-0.02, 0.12], [-0.02, -0.02], [-0.06, -0.02]],
  [[-0.05, -0.1], [-0.02, -0.1], [0.05, 0.0], [-0.02, 0.1], [-0.05, 0.1], [0.012, 0.0]],
  [[-0.05, -0.11], [0.05, -0.05], [0.05, -0.02], [-0.02, -0.055], [-0.02, 0.055], [0.05, 0.02], [0.05, 0.05], [-0.05, 0.11]],
];
/** Cut rune in the XY plane. */
export function glyph(i: number, pos: V3, rot: V3, scale: number, color: number, emissive = 1): P {
  return { shape: 'extrude', bone: B, outline: GLYPHS[i % GLYPHS.length] as [number, number][], depth: 0.05, pos, rot, scale, color, emissive: emissive > 0 ? emissive : undefined, mat: emissive > 0 ? undefined : 'stone', smooth: 0 };
}

// ── timber ─────────────────────────────────────────────────────────────────────────────────────────────────

/** Hewn beam between two points (square section, slightly bent). */
export function beam(a: V3, b: V3, r: number, seed = 0, o: { color?: number; mat?: SurfaceKind; round?: boolean; r1?: number } = {}): P {
  const m: V3 = [(a[0] + b[0]) / 2 + (hash(seed + 5) - 0.5) * r * 0.7, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + (hash(seed + 6) - 0.5) * r * 0.7];
  return { shape: 'loft', bone: B, path: [[a[0], a[1], a[2], r], [m[0], m[1], m[2], r * 1.03], [b[0], b[1], b[2], o.r1 ?? r * 0.94]], sides: o.round ? 6 : 8, power: o.round ? 2 : 5, capStart: 'flat', capEnd: 'flat', color: o.color ?? RK.woodDark, shade: 0.9 + hash(seed) * 0.22, mat: o.mat ?? 'wood', smooth: 30 };
}

/** Row of boards: n boards of size [w, t, l] side by side along x, centred. */
export function boards(n: number, w: number, t: number, l: number, pos: V3, rot: V3 = [0, 0, 0], seed = 0, color: number = RK.wood): P[] {
  const local: P[] = [];
  for (let i = 0; i < n; i++) {
    local.push({ shape: 'box', bone: B, size: [w * 0.93, t, l * (0.95 + hash(seed + i * 3) * 0.08)], pos: [(i - (n - 1) / 2) * w, (hash(seed + i) - 0.5) * t * 0.4, (hash(seed + i * 5) - 0.5) * l * 0.04], color, shade: 0.8 + hash(seed + i * 7) * 0.36, mat: 'wood' });
  }
  return place(local, { bone: B, pos, rot });
}

/**
 * Roof slope of overlapping shingle courses. Local frame: ridge at the origin, falling towards +Z by `drop` over
 * `run`, width along x. `holes` = seeded share of missing shingles.
 */
export function roof(width: number, run: number, drop: number, pos: V3, yaw: number, o: { rows?: number; color?: number; seed?: number; holes?: number; w?: number; mat?: SurfaceKind; under?: number } = {}): P[] {
  const rows = o.rows ?? 5;
  const seed = o.seed ?? 0;
  const len = Math.hypot(run, drop);
  const pitch = (Math.atan2(drop, run) * 180) / Math.PI;
  const w = o.w ?? 0.3;
  const n = Math.max(1, Math.round(width / w));
  const local: P[] = [{ shape: 'box', bone: B, size: [width * 0.97, 0.05, len * 0.98], pos: [0, -drop / 2 - 0.05, run / 2], rot: [pitch, 0, 0], color: o.under ?? RK.woodDark, shade: 0.8, mat: 'wood' }];
  for (let r = 0; r < rows; r++) {
    const u = (r + 0.5) / rows;
    for (let i = 0; i < n; i++) {
      const s = seed + r * 41 + i * 7;
      if (hash(s + 2) < (o.holes ?? 0)) continue;
      const cw = width / n;
      const x = -width / 2 + (i + 0.5 + (r % 2 ? 0.22 : -0.22) * (i > 0 && i < n - 1 ? 1 : 0.4)) * cw;
      local.push({
        shape: 'box',
        bone: B,
        size: [cw * 0.97, 0.05, (len / rows) * 1.34],
        pos: [x, -drop * u + 0.025 + hash(s) * 0.012, run * u],
        rot: [pitch - 5 + (hash(s + 1) - 0.5) * 3, (hash(s + 4) - 0.5) * 5, (hash(s + 3) - 0.5) * 3],
        color: o.color ?? RK.slate,
        shade: 0.8 + hash(s + 5) * 0.42,
        mat: o.mat ?? 'stone',
        gloss: 0.055,
      });
    }
  }
  return place(local, { bone: B, pos, rot: [0, yaw, 0] });
}

// ── cloth ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Two-sided sheet from a surface function f(u, v) → point; shaded with smooth normals, stripes via `band`. */
export function sheet(f: (u: number, v: number) => V3, nu: number, nv: number, color: number, o: { mat?: SurfaceKind; band?: (u: number, v: number) => number; shade?: number } = {}): P {
  const tris: number[] = [];
  const tint: number[] = [];
  const at = (i: number, j: number): V3 => f(i / nu, j / nv);
  const quad = (a: V3, b: V3, c: V3, d: V3, t: number): void => {
    tris.push(...a, ...b, ...c, ...a, ...c, ...d, ...c, ...b, ...a, ...d, ...c, ...a);
    tint.push(t, t, t * 0.72, t * 0.72);
  };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), o.band ? o.band((i + 0.5) / nu, (j + 0.5) / nv) : 1);
  return { shape: 'tris', bone: B, tris, tint, color, shade: o.shade, mat: o.mat ?? 'cloth', smooth: 50 };
}

/** Awning: hangs from (x ± w/2, y0, z0) down to y1 at z1, sagging, scalloped front edge, striped. */
export function awning(x: number, w: number, y0: number, z0: number, y1: number, z1: number, color: number, seed = 0, stripes = 0.24): P[] {
  const cols = 10;
  const surf = (u: number, v: number): V3 => {
    const sag = Math.sin(v * Math.PI) * 0.1 + Math.sin(u * Math.PI) * v * 0.06;
    return [x + (u - 0.5) * w * (1 + v * 0.05), y0 + (y1 - y0) * v - sag + Math.sin(u * 19 + seed) * 0.012 * v, z0 + (z1 - z0) * v];
  };
  const top = sheet(surf, cols, 4, color, { band: (u) => (Math.floor(u * cols) % 2 === 0 ? 1.1 : 1.1 - stripes * 1.6) });
  const front = sheet(
    (u, v) => {
      const p = surf(u, 1);
      const k = Math.round(u * cols * 2) % 2;
      return [p[0], p[1] - v * (k ? 0.24 : 0.12), p[2] + v * 0.03];
    },
    cols * 2,
    1,
    color,
    { band: (u) => (Math.floor(u * cols) % 2 === 0 ? 1.0 : 1.0 - stripes * 1.6) },
  );
  return [top, front];
}

/** Hanging banner with a sewn eclipse; origin = middle of the top edge, hangs along −Y in the XY plane. */
export function hanging(w: number, h: number, color: number, pos: V3, o: { yaw?: number; seed?: number; emblem?: boolean; torn?: number; gilt?: boolean } = {}): P[] {
  const s = o.seed ?? 0;
  const torn = o.torn ?? 0.25;
  const fold = (u: number, v: number): number => (Math.sin(u * 9 + s) * 0.045 + Math.sin(u * 4 + s * 2 + v * 2) * 0.05) * (0.25 + v);
  const hem = (u: number): number => 1 - torn * (0.5 + 0.5 * Math.sin(u * 23 + s * 3)) * (0.4 + 0.6 * hash(Math.floor(u * 8) + s)) + (0.5 - Math.abs(u - 0.5)) * 0.16;
  const local: P[] = [
    sheet((u, v) => [(u - 0.5) * w * (1 - v * 0.05), -v * h * hem(u), fold(u, v)], 10, 4, color, { band: (u) => (u < 0.1 || u > 0.9 ? 0.72 : 1) }),
    { shape: 'loft', bone: B, path: [[-w * 0.58, 0.02, 0, 0.028], [w * 0.58, 0.02, 0, 0.028]], sides: 5, capStart: 'flat', capEnd: 'flat', color: RK.woodDark, mat: 'wood' },
  ];
  if (o.emblem !== false) {
    const y = -h * 0.42;
    const z = fold(0.5, 0.42) + 0.035;
    local.push(
      { shape: 'cyl', bone: B, r: w * 0.19, h: 0.024, sides: 16, pos: [0, y, z], rot: [90, 0, 0], color: RK.disc, mat: 'cloth' },
      { shape: 'torus', bone: B, r: w * 0.225, tube: w * 0.024, segs: 18, sides: 4, pos: [0, y, z], rot: [90, 0, 0], color: RK.gilt, mat: 'metal', gloss: 0.6 },
      ...rays(8, w * 0.27, w * 0.36, w * 0.02, [0, y, z], { depth: 0.02 }),
    );
  }
  return place(local, { bone: B, pos, rot: [0, o.yaw ?? 0, 0] });
}

// ── light ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Engraved flame: twisted tongues, ember outside, corona gold inside. */
export function flame(x: number, y: number, z: number, h: number, seed = 0, color: number = 0xd64812, core: number = 0xffae3c): P[] {
  // tongues as curling blades: a broad outer sheaf, a pale heart in front. 'foliage' lets them lean in the wind.
  const out: P[] = [];
  const tongue = (dx: number, dz: number, hh: number, r: number, bend: number, c: number): P => ({
    shape: 'loft',
    bone: B,
    path: [[dx, 0, dz, r * 0.55, r * 0.45], [dx * 1.25 - bend * 0.3, hh * 0.24, dz, r, r * 0.72], [dx * 0.9 + bend * 0.35, hh * 0.55, dz, r * 0.62, r * 0.5], [dx * 0.6 - bend * 0.25, hh * 0.82, dz * 0.7, r * 0.26, r * 0.22], [dx * 0.5 + bend * 0.45, hh, dz * 0.6, 0.004]],
    side: [1, 0, 0],
    sides: 6,
    subdiv: 1,
    capStart: 'none',
    color: c,
    emissive: 1,
    mat: 'foliage',
  });
  const s = hash(seed) > 0.5 ? 1 : -1;
  out.push(tongue(0, 0, h, h * 0.2, s * h * 0.12, color), tongue(-h * 0.17 * s, h * 0.03, h * 0.62, h * 0.12, -s * h * 0.1, color), tongue(h * 0.18 * s, h * 0.02, h * (0.42 + hash(seed + 1) * 0.16), h * 0.11, s * h * 0.09, color));
  out.push(tongue(0, h * 0.14, h * 0.58, h * 0.11, -s * h * 0.07, core));
  return place(out, { bone: B, pos: [x, y, z], rot: [0, (hash(seed + 2) - 0.5) * 40, 0] });
}
/** A candle with a small gold flame. */
export function candle(x: number, y: number, z: number, h: number, lit = true): P[] {
  const out: P[] = [{ shape: 'cyl', bone: B, r: 0.034, r2: 0.028, h, sides: 6, pos: [x, y + h / 2, z], color: RK.bone, mat: 'skin' }];
  if (lit) out.push({ shape: 'crystal', bone: B, r: 0.028, h: 0.12, sides: 5, mid: 0.3, pos: [x, y + h + 0.06, z], color: RK.gold, emissive: 1 });
  return out;
}
/** Iron lantern hanging from `pos` (top of the ring). */
export function lamp(pos: V3, s = 1, color: number = RK.gold): P[] {
  return place(
    [
      { shape: 'torus', bone: B, r: 0.05, tube: 0.012, segs: 8, sides: 4, pos: [0, -0.05, 0], rot: [90, 0, 0], color: RK.iron, mat: 'metal' },
      { shape: 'lathe', bone: B, profile: [[0.14, -0.2], [0.05, -0.1], [0.02, -0.08]], sides: 6, color: RK.iron, mat: 'metal', smooth: 0 },
      { shape: 'crystal', bone: B, r: 0.095, h: 0.24, sides: 6, mid: 0.5, pos: [0, -0.32, 0], color, emissive: 1 },
      ...[0, 1, 2].map((i): P => ({ shape: 'box', bone: B, size: [0.018, 0.24, 0.018], pos: [Math.sin(i * 2.094) * 0.11, -0.32, Math.cos(i * 2.094) * 0.11], color: RK.iron, mat: 'metal' })),
      { shape: 'cyl', bone: B, r: 0.13, r2: 0.11, h: 0.05, sides: 6, pos: [0, -0.46, 0], color: RK.iron, mat: 'metal', smooth: 0 },
    ],
    { bone: B, pos, scale: s },
  );
}
/** Standing fire bowl on three curved legs. */
export function brazier(x: number, z: number, h: number, s = 1, y0 = 0, lit = true): P[] {
  const local: P[] = [
    ...[0, 1, 2].map((i): P => ({ ...tine(B, [[0.07, h - 0.05, 0], [0.12, h * 0.6, 0], [0.24, h * 0.2, 0], [0.3, 0, 0]], 0.03, { color: RK.iron, mat: 'metal', sides: 5, subdiv: 0, tip: 0.02 }), rot: [0, i * 120 + 30, 0] })),
    { shape: 'lathe', bone: B, profile: [[0.05, h - 0.12], [0.2, h - 0.04], [0.28, h + 0.1], [0.3, h + 0.12], [0.24, h + 0.1], [0.02, h + 0.05]], sides: 12, color: RK.iron, mat: 'metal', gloss: 0.5 },
    { shape: 'torus', bone: B, r: 0.29, tube: 0.018, segs: 14, sides: 4, pos: [0, h + 0.12, 0], color: RK.gilt, mat: 'metal', gloss: 0.7 },
    { shape: 'sphere', bone: B, r: 0.2, detail: 1, squash: [1, 0.35, 1], pos: [0, h + 0.09, 0], noise: [0.03, 9, 2], color: lit ? 0xb8431c : 0x3a3438, emissive: lit ? 1 : undefined, mat: lit ? undefined : 'stone' },
  ];
  if (lit) local.push(...flame(0, h + 0.08, 0, 0.46, x * 7));
  return place(local, { bone: B, pos: [x, y0, z], scale: s });
}

// ── household ──────────────────────────────────────────────────────────────────────────────────────────────

export function barrel(x: number, z: number, h = 0.78, y0 = 0, tilt = 0): P[] {
  const r = h * 0.4;
  return place(
    [
      { shape: 'lathe', bone: B, profile: [[r * 0.82, 0], [r, h * 0.5], [r * 0.84, h]], sides: 14, subdiv: 1, lobes: 14, lobeDepth: 0.03, color: RK.wood, mat: 'wood', smooth: 20 },
      { shape: 'cyl', bone: B, r: r * 0.76, h: 0.03, sides: 12, pos: [0, h - 0.03, 0], color: RK.woodDark, mat: 'wood' },
      ...[0.16, 0.8].map((k): P => ({ shape: 'torus', bone: B, r: r * 0.93, tube: 0.022, segs: 14, sides: 4, pos: [0, h * k, 0], color: RK.iron, mat: 'metal', gloss: 0.5 })),
    ],
    { bone: B, pos: [x, y0, z], rot: [tilt, 0, 0] },
  );
}
export function crateBox(x: number, z: number, s: number, yaw: number, y0 = 0, lid = true): P[] {
  const local: P[] = [{ shape: 'box', bone: B, size: [s * 0.94, s * 0.86, s * 0.94], pos: [0, s * 0.45, 0], color: 0x33271f, mat: 'wood' }];
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i < 2; i++) local.push(...place([{ shape: 'box', bone: B, size: [s, s * 0.36, 0.045], pos: [0, s * (0.24 + i * 0.42), s * 0.48], color: RK.wood, shade: 0.82 + hash(k * 3 + i + s * 10) * 0.32, mat: 'wood' }], { bone: B, rot: [0, k * 90, 0] }));
    local.push(...place([{ shape: 'box', bone: B, size: [s * 0.13, s * 0.94, s * 0.13], pos: [s * 0.47, s * 0.47, s * 0.47], color: RK.woodDark, mat: 'wood' }], { bone: B, rot: [0, k * 90, 0] }));
  }
  if (lid) local.push(...boards(3, s * 0.34, 0.045, s * 1.02, [0, s * 0.92, 0], [0, 0, 0], Math.round(s * 9)));
  return place(local, { bone: B, pos: [x, y0, z], rot: [0, yaw, 0] });
}
export const sack = (x: number, z: number, s: number, yaw = 0, color: number = RK.canvas, y0 = 0): P[] =>
  place(
    [
      { shape: 'lathe', bone: B, profile: [[0.2, 0], [0.27, 0.1], [0.24, 0.3], [0.1, 0.44], [0.07, 0.48], [0.12, 0.56]], sides: 11, subdiv: 1, lobes: 5, lobeDepth: 0.09, noise: [0.03, 6, 3], color, mat: 'cloth' },
      { shape: 'torus', bone: B, r: 0.08, tube: 0.018, segs: 8, sides: 4, pos: [0, 0.47, 0], color: RK.rope, mat: 'cloth' },
    ],
    { bone: B, pos: [x, y0, z], rot: [4, yaw, 6], scale: s },
  );
/** Row of books standing on a shelf along x. */
export function books(x0: number, x1: number, y: number, z: number, h: number, seed: number, depth = 0.22): P[] {
  const tones = [RK.red, RK.blue, RK.green, RK.ochre, RK.plum, 0x6b4a36, 0x4b4654];
  const out: P[] = [];
  let x = x0;
  for (let i = 0; x < x1 - 0.05 && i < 40; i++) {
    const w = 0.055 + hash(seed + i * 3) * 0.06;
    if (hash(seed + i * 9) > 0.12) {
      const bh = h * (0.72 + hash(seed + i * 5) * 0.28);
      const lean = hash(seed + i * 7) > 0.86 ? 11 : 0;
      out.push({ shape: 'box', bone: B, size: [w * 0.94, bh, depth * (0.8 + hash(seed + i) * 0.2)], pos: [x + w / 2, y + bh / 2, z], rot: [0, 0, lean], color: tones[Math.floor(hash(seed + i * 11) * tones.length)] as number, shade: 0.85 + hash(seed + i * 13) * 0.35, mat: 'leather' });
    }
    x += w;
  }
  return out;
}
/** Open book lying at `pos`. */
export const openBook = (pos: V3, rot: V3, s = 1, glow = false): P[] =>
  place(
    [
      { shape: 'rbox', bone: B, size: [0.44, 0.03, 0.32], round: 0.4, segs: 0, color: RK.red, mat: 'leather' },
      ...[-1, 1].map((k): P => ({ shape: 'loft', bone: B, path: [[0, 0.03, 0, 0.145, 0.012], [k * 0.06, 0.055, 0, 0.145, 0.014], [k * 0.2, 0.028, 0, 0.14, 0.01]], side: [0, 0, 1], sides: 4, capStart: 'flat', capEnd: 'flat', color: RK.paper, mat: 'cloth', smooth: 40 })),
      ...[-1, 1].flatMap((k) => [0, 1, 2].map((i): P => ({ shape: 'box', bone: B, size: [0.12 - i * 0.02, 0.006, 0.014], pos: [k * 0.115, 0.064, -0.07 + i * 0.06], rot: [0, 0, k * -9], color: glow ? RK.gold : 0x4a3a3c, emissive: glow ? 1 : undefined, mat: glow ? undefined : 'cloth' }))),
    ],
    { bone: B, pos, rot, scale: s },
  );
/** Flask: round, tall or conical, with coloured (optionally glowing) contents. */
export function flask(x: number, y: number, z: number, s: number, kind: number, color: number, glow = 0): P[] {
  const profile: [number, number][] = kind === 0 ? [[0.05, 0], [0.12, 0.07], [0.1, 0.17], [0.035, 0.22], [0.032, 0.31]] : kind === 1 ? [[0.07, 0], [0.075, 0.2], [0.03, 0.26], [0.03, 0.34]] : [[0.13, 0], [0.12, 0.04], [0.035, 0.22], [0.035, 0.3]];
  return place(
    [
      { shape: 'lathe', bone: B, profile, sides: 9, color, emissive: glow > 0 ? glow : undefined, mat: glow > 0 ? undefined : 'crystal', gloss: 0.9 },
      { shape: 'cyl', bone: B, r: 0.036, h: 0.05, sides: 6, pos: [0, 0.33, 0], color: RK.woodLight, mat: 'wood' },
    ],
    { bone: B, pos: [x, y, z], scale: s },
  );
}
/** Rope or chain sagging between two points. */
export function rope(a: V3, b: V3, sag: number, r = 0.02, color: number = RK.rope, mat: SurfaceKind = 'cloth'): P {
  const n = 5;
  const path: [number, number, number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    path.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag, a[2] + (b[2] - a[2]) * u, r]);
  }
  return { shape: 'loft', bone: B, path, sides: 4, capStart: 'none', capEnd: 'none', color, mat };
}
/** Links of a chain along a polyline from a to b (sagging). */
export function chain(a: V3, b: V3, sag: number, links: number, r = 0.05, color: number = RK.iron): P[] {
  const out: P[] = [];
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  const yaw = (Math.atan2(dx, dz) * 180) / Math.PI;
  for (let i = 0; i < links; i++) {
    const u = (i + 0.5) / links;
    const y = a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag;
    const slope = (b[1] - a[1] - Math.cos(u * Math.PI) * Math.PI * sag) / Math.max(0.01, Math.hypot(dx, dz));
    out.push(...place([{ shape: 'torus', bone: B, r, tube: r * 0.26, segs: 8, sides: 4, scale: [0.7, 1, 1.25], rot: [0, 0, i % 2 ? 90 : 0], color, mat: 'metal', gloss: 0.5 }], { bone: B, pos: [a[0] + dx * u, y, a[2] + dz * u], rot: [(-Math.atan(slope) * 180) / Math.PI, yaw, 0] }));
  }
  return out;
}
/** Bundle of drying herbs hanging from `pos`. */
export const herbs = (pos: V3, seed: number): P[] => {
  const c = [RK.leaf, 0x7f8a54, 0x8a6a6e, RK.leafDark][seed % 4] as number;
  return place(
    [
      { shape: 'lathe', bone: B, profile: [[0.0, -0.36], [0.11, -0.26], [0.075, -0.1], [0.02, -0.02]], sides: 8, lobes: 4, lobeDepth: 0.35, lobeTwist: 40, color: c, mat: 'foliage', noise: [0.03, 9, seed] },
      { shape: 'cyl', bone: B, r: 0.028, h: 0.04, sides: 5, pos: [0, -0.05, 0], color: RK.rope, mat: 'cloth' },
    ],
    { bone: B, pos, rot: [0, seed * 50, (hash(seed) - 0.5) * 14], scale: 0.9 + hash(seed + 3) * 0.3 },
  );
};
/** Horned beast skull facing +Z. */
export const skull = (pos: V3, rot: V3, s: number, horn = 1): P[] =>
  place(
    [
      { shape: 'loft', bone: B, path: [[0, 0.02, -0.14, 0.1, 0.09], [0, 0.05, 0, 0.16, 0.13], [0, -0.03, 0.16, 0.12, 0.1], [0, -0.13, 0.34, 0.07, 0.07], [0, -0.17, 0.42, 0.04, 0.03]], side: [1, 0, 0], sides: 10, subdiv: 1, power: 2.2, color: RK.bone, mat: 'bone' },
      ...pair({ shape: 'sphere', bone: B, r: 0.05, detail: 0, pos: [0.1, 0.02, 0.13], color: RK.disc, mat: 'stone' } as P),
      ...pair({ ...tine(B, [[0.1, 0.1, -0.05], [0.3, 0.2, -0.1], [0.46, 0.4 * horn, -0.02], [0.42, 0.62 * horn, 0.1]], 0.06, { color: 0x6b5a4a, mat: 'bone', sides: 6, subdiv: 1 }) } as P),
    ],
    { bone: B, pos, rot, scale: s },
  );
/** Sword / axe / spear / shield as wall trophies or rack goods; grip at the origin, blade up. */
export function arms(kind: 'sword' | 'axe' | 'spear' | 'shield' | 'hammer', pos: V3, rot: V3, s = 1, trim: number = RK.gilt): P[] {
  const parts: P[] =
    kind === 'sword'
      ? [
          { shape: 'extrude', bone: B, outline: [[-0.045, 0.1], [0.045, 0.1], [0.04, 0.78], [0, 0.95], [-0.04, 0.78]], depth: 0.03, bevel: 0.01, color: RK.steel, mat: 'metal', gloss: 0.8, smooth: 20 },
          { shape: 'box', bone: B, size: [0.26, 0.045, 0.05], pos: [0, 0.09, 0], color: trim, mat: 'metal', gloss: 0.7 },
          { shape: 'cyl', bone: B, r: 0.022, h: 0.2, sides: 6, pos: [0, -0.02, 0], color: 0x3d2c26, mat: 'leather' },
          { shape: 'sphere', bone: B, r: 0.04, detail: 0, pos: [0, -0.13, 0], color: trim, mat: 'metal', gloss: 0.7 },
        ]
      : kind === 'axe' || kind === 'hammer'
        ? [
            { shape: 'cyl', bone: B, r: 0.024, h: 1.0, sides: 6, pos: [0, 0.4, 0], color: RK.wood, mat: 'wood' },
            kind === 'axe'
              ? { shape: 'extrude', bone: B, outline: [[0.0, 0.72], [0.16, 0.6], [0.24, 0.72], [0.24, 0.86], [0.16, 0.96], [0, 0.84]], depth: 0.035, bevel: 0.012, color: RK.steel, mat: 'metal', gloss: 0.8, smooth: 20 }
              : { shape: 'rbox', bone: B, segs: 0, size: [0.34, 0.16, 0.16], pos: [0, 0.86, 0], round: 0.2, color: RK.steel, mat: 'metal', gloss: 0.6 },
          ]
        : kind === 'spear'
          ? [
              { shape: 'cyl', bone: B, r: 0.02, h: 1.7, sides: 6, pos: [0, 0.75, 0], color: RK.wood, mat: 'wood' },
              { shape: 'crystal', bone: B, r: 0.05, h: 0.32, sides: 4, mid: 0.3, pos: [0, 1.72, 0], scale: [1, 1, 0.4], color: RK.steel, mat: 'metal', gloss: 0.8 },
            ]
          : [
              { shape: 'shell', bone: B, r: [0.36, 0.14, 0.36], az: [0, 360], pol: [0, 90], thickness: 0, segs: [16, 4], rot: [90, 0, 0], color: RK.red, mat: 'wood' },
              { shape: 'torus', bone: B, r: 0.355, tube: 0.028, segs: 18, sides: 4, rot: [90, 0, 0], color: trim, mat: 'metal', gloss: 0.6 },
              { shape: 'sphere', bone: B, r: 0.085, detail: 1, pos: [0, 0, 0.13], squash: [1, 1, 0.7], color: trim, mat: 'metal', gloss: 0.7 },
            ];
  return place(parts, { bone: B, pos, rot, scale: s });
}
/** A sleeping or sitting cat: small life for warm corners. */
export const cat = (pos: V3, yaw: number, color: number, asleep: boolean): P[] =>
  place(
    asleep
      ? [
          { shape: 'sphere', bone: B, r: 0.19, detail: 1, squash: [1.15, 0.62, 0.95], pos: [0, 0.11, 0], color, mat: 'fur' },
          { shape: 'sphere', bone: B, r: 0.09, detail: 1, squash: [1, 0.85, 1], pos: [0.15, 0.1, 0.1], color, shade: 1.12, mat: 'fur' },
          { shape: 'cone', bone: B, r: 0.03, h: 0.06, sides: 4, pos: [0.12, 0.16, 0.08], color, mat: 'fur' },
          { shape: 'cone', bone: B, r: 0.03, h: 0.06, sides: 4, pos: [0.2, 0.16, 0.08], color, mat: 'fur' },
          { ...tine(B, [[-0.18, 0.06, 0.02], [-0.14, 0.05, 0.17], [0.03, 0.05, 0.2]], 0.035, { color, mat: 'fur', sides: 5, subdiv: 1, tip: 0.015 }) },
        ]
      : [
          { shape: 'loft', bone: B, path: [[0, 0.02, -0.06, 0.13], [0, 0.18, -0.03, 0.115], [0, 0.34, 0.04, 0.07]], sides: 8, subdiv: 1, color, mat: 'fur' },
          { shape: 'sphere', bone: B, r: 0.088, detail: 1, pos: [0, 0.42, 0.07], color, shade: 1.1, mat: 'fur' },
          ...pair({ shape: 'cone', bone: B, r: 0.032, h: 0.075, sides: 4, pos: [0.05, 0.47, 0.06], color, mat: 'fur' } as P),
          ...pair({ shape: 'sphere', bone: B, r: 0.014, detail: 0, pos: [0.034, 0.43, 0.15], color: RK.gold, emissive: 1 } as P),
          { ...tine(B, [[0, 0.03, -0.17], [0.16, 0.03, -0.2], [0.24, 0.05, -0.05]], 0.035, { color, mat: 'fur', sides: 5, subdiv: 1, tip: 0.015 }) },
        ],
    { bone: B, pos, rot: [0, yaw, 0] },
  );
/** Raven perching (facing +Z). */
export const raven = (pos: V3, yaw: number, s = 1): P[] =>
  place(
    [
      { shape: 'loft', bone: B, path: [[0, 0.16, 0.12, 0.05], [0, 0.12, 0.02, 0.085, 0.08], [0, 0.05, -0.12, 0.05, 0.04], [0, 0.01, -0.28, 0.035, 0.012]], side: [1, 0, 0], sides: 8, subdiv: 1, color: 0x2b2836, mat: 'fur', gloss: 0.3 },
      { shape: 'sphere', bone: B, r: 0.06, detail: 1, pos: [0, 0.22, 0.14], color: 0x2b2836, mat: 'fur' },
      { shape: 'cone', bone: B, r: 0.022, h: 0.1, sides: 5, pos: [0, 0.215, 0.18], rot: [96, 0, 0], color: 0x4a4652, mat: 'bone' },
      ...pair({ shape: 'sphere', bone: B, r: 0.01, detail: 0, pos: [0.04, 0.235, 0.18], color: RK.gold, emissive: 1 } as P),
    ],
    { bone: B, pos, rot: [0, yaw, 0], scale: s },
  );
/** Turn / shift a whole group. */
export const at = (parts: readonly P[], pos: V3, yaw = 0, scale = 1): P[] => place(parts, { bone: B, pos, rot: [0, yaw, 0], scale });
