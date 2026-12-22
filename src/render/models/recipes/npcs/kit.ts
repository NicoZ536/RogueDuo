/** Building blocks of the NPC figures: faces, hair, hands, robes, coats, books. Bones follow the humanoid rig. */
import { arm, boot, leg, tine, torso, tufts } from '../../anatomy';
import { place, radial } from '../../compose';
import type { ColorRef, PartDef, SurfaceKind, Vec3Tuple } from '../../types';

export type P = PartDef;
export const GILT = 0xc99a50;
export const DISC = 0x120d1a;
export const PAPER = 0xe0d3b4;
export const INKED = 0x2a2030;
export const LEATHER = 0x5a4034;
export const LINEN = 0xb9ad98;
export const IRON = 0x565563;
export const WOOD = 0x6a4c38;

export interface Face {
  skin?: ColorRef;
  /** Width multiplier of the jaw. */
  jaw?: number;
  brow?: ColorRef;
  /** 'lit' = the hollow ones: pale glowing eyes. */
  eyes?: 'ink' | 'lit' | 'shut';
  nose?: number;
  s?: number;
}
/** Head with a readable face; origin = head bone. */
export function face(o: Face = {}): P[] {
  const s = o.s ?? 1.06;
  const skin = o.skin ?? 'skin';
  const j = o.jaw ?? 1;
  const n = o.nose ?? 1;
  const v = (a: number[][]): never => a.map((q) => q.map((c) => c * s)) as never;
  const out: P[] = [
    { shape: 'cyl', bone: 'neck', r: 0.048 * j, r2: 0.05, h: 0.14, pos: [0, 0.03, 0], color: skin, mat: 'skin', shade: 0.88, sides: 9 },
    { shape: 'loft', bone: 'head', path: v([[0, -0.05, 0.042, 0.03 * j, 0.036], [0, -0.022, 0.034, 0.056 * j, 0.066], [0, 0.03, 0.024, 0.078 * (0.4 + 0.6 * j), 0.09], [0, 0.085, 0.014, 0.088, 0.1], [0, 0.135, 0, 0.085, 0.098], [0, 0.17, -0.004, 0.068, 0.08], [0, 0.189, -0.008, 0.042, 0.05], [0, 0.196, -0.01, 0.014, 0.016]]), sides: 14, color: skin, mat: 'skin' },
    { shape: 'loft', bone: 'head', path: v([[0, 0.096, 0.106, 0.009, 0.01], [0, 0.062, 0.117 + 0.012 * n, 0.013, 0.012], [0, 0.04, 0.114 + 0.014 * n, 0.017 * n, 0.012], [0, 0.028, 0.104, 0.013, 0.006]]), sides: 6, color: skin, mat: 'skin', shade: 1.04 },
    { shape: 'sphere', bone: 'head', r: 0.024 * s, detail: 1, squash: [0.5, 1.2, 0.8], pos: v([[0.088, 0.06, 0.004]])[0] as Vec3Tuple, color: skin, mat: 'skin', shade: 0.92, mirror: true },
    { shape: 'loft', bone: 'head', path: v([[-0.024, 0.0, 0.1, 0.003], [0, -0.003, 0.106, 0.005, 0.004], [0.024, 0.0, 0.1, 0.003]]), side: [0, 0, 1], sides: 4, color: 0x5a2b2c, mat: 'skin' },
    { shape: 'loft', bone: 'head', path: v([[0.014, 0.104, 0.11, 0.004], [0.036, 0.112, 0.107, 0.008, 0.006], [0.062, 0.106, 0.092, 0.004]]), side: [0, 0, 1], sides: 5, color: o.brow ?? 'dark', mat: 'fur', mirror: true },
  ];
  if (o.eyes === 'lit') out.push({ shape: 'loft', bone: 'head', path: v([[0.016, 0.078, 0.112, 0.006], [0.036, 0.081, 0.115, 0.017, 0.011], [0.058, 0.082, 0.102, 0.005]]), sides: 6, color: 'accent', emissive: 1, mirror: true }, { shape: 'loft', bone: 'head', path: v([[0.012, 0.08, 0.099, 0.014], [0.036, 0.08, 0.1, 0.026, 0.012], [0.06, 0.082, 0.088, 0.012]]), sides: 6, color: 0x2a2028, mat: 'leather', mirror: true });
  else if (o.eyes === 'shut') out.push({ shape: 'loft', bone: 'head', path: v([[0.018, 0.08, 0.105, 0.003], [0.036, 0.074, 0.107, 0.004], [0.056, 0.081, 0.095, 0.003]]), sides: 4, color: INKED, mat: 'leather', mirror: true });
  else out.push({ shape: 'loft', bone: 'head', path: v([[0.018, 0.08, 0.1, 0.004], [0.036, 0.081, 0.1035, 0.0125, 0.009], [0.055, 0.081, 0.092, 0.004]]), sides: 6, color: 0xe9e2d6, mat: 'bone', mirror: true }, { shape: 'sphere', bone: 'head', r: 0.0088 * s, detail: 1, pos: v([[0.035, 0.08, 0.1105]])[0] as Vec3Tuple, squash: [0.9, 1.15, 0.6], color: INKED, mat: 'leather', mirror: true });
  return out;
}

/** Close skull cap of hair (`y0` = hair line height at the back) with a combed ring of strands. */
export function hairCap(color: ColorRef, o: { y0?: number; s?: number; strands?: number; len?: number; droop?: number; seed?: number; arc?: [number, number]; twist?: number } = {}): P[] {
  const s = o.s ?? 1.06;
  const y = o.y0 ?? -0.03;
  return [
    { shape: 'lathe', bone: 'head', profile: [[0.082 * s, y * s], [0.104 * s, 0.05 * s], [0.11 * s, 0.12 * s], [0.098 * s, 0.19 * s], [0.055 * s, 0.232 * s], [0, 0.243 * s]], sides: 24, lobes: 12, lobeDepth: 0.06, lobeTwist: o.twist ?? 24, squash: [0.96, 1.02], pos: [0, 0.004, -0.026 * s], color, mat: 'fur' },
    ...(o.strands === 0 ? [] : [tufts('head', [0, 0.196 * s, -0.012], 0.076 * s, 0.09 * s, [{ y: 0.012, n: o.strands ?? 7, len: o.len ?? 0.11, droop: o.droop ?? 48, w: 0.3 }], { color, seed: o.seed ?? 4, arc: o.arc ?? [-70, 70], vary: 0.24 })]),
  ];
}
/** Full beard: chin mass plus rows of strands. `len` = length below the chin. */
export const beard = (color: ColorRef, len: number, seed = 3): P[] => [
  { shape: 'loft', bone: 'head', path: [[0, 0.03, 0.082, 0.07, 0.036], [0, -0.03, 0.094, 0.074, 0.046], [0, -0.05 - len * 0.5, 0.11, 0.058, 0.04], [0, -0.05 - len, 0.1, 0.014, 0.014]], sides: 10, subdiv: 1, color, mat: 'fur' },
  tufts('head', [0, -0.02, 0.05], 0.072, 0.07, [{ y: 0.05, n: 7, len: 0.09, droop: 78, w: 0.32 }, { y: 0, n: 7, len: 0.07 + len * 0.6, droop: 84, w: 0.3 }], { color, seed, arc: [-78, 78], vary: 0.3 }),
  { shape: 'loft', bone: 'head', path: [[0.0, 0.02, 0.122, 0.012, 0.01], [0.04, 0.012, 0.116, 0.013, 0.01], [0.072, -0.026, 0.09, 0.004]], sides: 5, color, mat: 'fur', shade: 1.12, mirror: true },
];

/** Relaxed hand with a thumb, on both hands (or only one side). */
export const hands = (color: ColorRef = 'skin', mat: SurfaceKind = 'skin', s = 1): P[] => [
  { shape: 'loft', bone: 'hand_L', path: [[0, 0.03, 0, 0.03 * s, 0.026 * s], [0, -0.03, 0.006, 0.042 * s, 0.028 * s], [0, -0.085, 0.014, 0.036 * s, 0.024 * s], [0, -0.13, 0.02, 0.014 * s, 0.012 * s]], sides: 8, color, mat, mirror: true },
  { shape: 'loft', bone: 'hand_L', path: [[-0.02 * s, -0.02, 0.02, 0.013 * s], [-0.034 * s, -0.055, 0.044, 0.012 * s], [-0.03 * s, -0.085, 0.052, 0.005]], sides: 5, color, mat, mirror: true },
];

/** Pleated robe from the hips to the ground (`len` metres), with a hem band. */
export function robe(len: number, r0: number, r1: number, o: { color?: ColorRef; hem?: ColorRef; lobes?: number; depth?: number; twist?: number; squash?: [number, number]; shade?: number; legs?: number } = {}): P[] {
  const l = o.lobes ?? 9;
  const q = o.squash ?? [1, 0.86];
  const d = o.depth ?? 0.12;
  return [
    { shape: 'lathe', bone: 'hips', profile: [[r1, -len], [r1 * 0.9, -len * 0.72], [(r0 + r1) * 0.44, -len * 0.36], [r0 * 1.04, -0.03], [r0 * 0.94, 0.09]], sides: l * 4, lobes: l, lobeDepth: d, lobeFade: 0.94, lobeTwist: o.twist ?? 14, squash: q, color: o.color ?? 'base', shade: o.shade, legs: o.legs ?? 0.4 },
    ...(o.hem !== undefined ? [{ shape: 'lathe', bone: 'hips', profile: [[r1 * 1.03, -len - 0.018], [r1 * 1.012, -len + 0.06]], sides: l * 4, lobes: l, lobeDepth: d, squash: q, color: o.hem, legs: o.legs ?? 0.4 } as P] : []),
  ];
}
export const belt = (r: number, y: number, color: ColorRef = LEATHER, buckle: ColorRef = 'metal', q: [number, number] = [1, 0.8]): P[] => [
  { shape: 'lathe', bone: 'hips', profile: [[r, y - 0.03], [r * 1.05, y], [r, y + 0.03]], sides: 18, squash: q, color, mat: 'leather' },
  { shape: 'rbox', bone: 'hips', segs: 0, size: [0.07, 0.066, 0.03], pos: [0, y, r * q[1] + 0.006], round: 0.4, color: buckle, mat: 'metal', gloss: 0.7 },
];
/** Trunk of the body: hips → waist → chest → collar; `w` / `d` multipliers on the chest and `belly` on the waist. */
export const trunk = (w: number, d: number, belly: number, color: ColorRef = 'base', mat?: SurfaceKind, shade?: number): P =>
  torso([[0, -0.07, 0, 0.145 * (0.5 + belly * 0.5), 0.12 * (0.5 + belly * 0.5)], [0, 0.07, 0.012 * belly, 0.128 * belly, 0.108 * belly], [0, 0.22, 0.012 * belly, 0.146 * (w * 0.6 + belly * 0.4), 0.116 * (d * 0.5 + belly * 0.5)], [0, 0.38, 0.004, 0.176 * w, 0.115 * d], [0, 0.47, -0.004, 0.13 * w, 0.092 * d], [0, 0.53, -0.004, 0.07, 0.066]], ['hips', 'spine', 'chest', 'chest', 'chest', 'chest'], { color, mat, sides: 14, power: 2.3, shade });
export const sleeves = (k: number, color: ColorRef = 'base', mat?: SurfaceKind, shade?: number): P => arm(0.29, 0.28, [0.068 * k, 0.06 * k, 0.05 * k, 0.052 * k, 0.04 * k], { color, mat, shade, sides: 9 });
/** Wide turned-back cuff. */
export const cuff = (r: number, y: number, color: ColorRef, mat?: SurfaceKind): P => ({ shape: 'lathe', bone: 'forearm_L', profile: [[r, y - 0.05], [r * 1.12, y], [r * 0.92, y + 0.05]], sides: 12, color, mat, mirror: true });
/** Trousers and boots; `robed` leaves out what a floor-length robe hides anyway. */
export const legs = (color: ColorRef = 'dark', bootColor: ColorRef = LEATHER, robed = false): P[] => [
  ...(robed ? [] : [leg(0.46, 0.42, [0.08, 0.076, 0.058, 0.06, 0.048], { color, mat: 'cloth', sides: 8 })]),
  boot(0.27, 0.052, 0.07, { color: bootColor, mat: 'leather', sides: 7 }),
  { shape: 'lathe', bone: 'shin_L', profile: [[0.056, -0.42], [0.066, -0.24], [0.076, -0.16], [0.07, -0.13]], sides: 10, color: bootColor, mat: 'leather', mirror: true },
];

/** The sewn or forged eclipse on any bone, facing +Z before `rot`. */
export const eclipse = (bone: string, r: number, pos: Vec3Tuple, rot: Vec3Tuple = [0, 0, 0], n = 10, glow = false): P[] =>
  place(
    [
      { shape: 'cyl', bone: 'x', r, h: r * 0.3, sides: 16, rot: [90, 0, 0], color: DISC, mat: 'cloth' },
      { shape: 'torus', bone: 'x', r: r * 1.12, tube: r * 0.12, segs: 18, sides: 4, rot: [90, 0, 0], color: glow ? 'accent' : GILT, emissive: glow ? 1 : undefined, mat: glow ? undefined : 'metal', gloss: 0.7 },
      ...Array.from({ length: n }, (_q, i): P => ({ shape: 'extrude', bone: 'x', outline: [[-r * 0.1, r * 1.24], [r * 0.1, r * 1.24], [0, r * (i % 2 ? 1.62 : 1.95)]], depth: r * 0.12, rot: [0, 0, (i / n) * 360], color: GILT, mat: 'metal', gloss: 0.7, smooth: 0 })),
    ],
    { bone, pos, rot },
  );

/** Closed or open book, spine along +Y / lying in the XZ plane. */
export function book(bone: string, pos: Vec3Tuple, rot: Vec3Tuple, s: number, cover: ColorRef, open: boolean): P[] {
  const p: P[] = open
    ? [
        ...[-1, 1].flatMap((k): P[] => [
          { shape: 'box', bone: 'x', size: [0.17, 0.012, 0.25], pos: [k * 0.086, 0, 0], rot: [0, 0, k * 9], color: cover, mat: 'leather' },
          { shape: 'rbox', bone: 'x', segs: 0, size: [0.15, 0.03, 0.23], round: 0.3, pos: [k * 0.08, 0.02, 0], rot: [0, 0, k * 7], color: PAPER, mat: 'cloth' },
          ...[0, 1, 2, 3].map((i): P => ({ shape: 'box', bone: 'x', size: [0.1 - (i % 2) * 0.02, 0.004, 0.012], pos: [k * 0.08, 0.037, -0.07 + i * 0.045], rot: [0, 0, k * 7], color: INKED, mat: 'cloth' })),
        ]),
      ]
    : [
        { shape: 'rbox', bone: 'x', segs: 0, size: [0.2, 0.28, 0.065], round: 0.2, color: cover, mat: 'leather' },
        { shape: 'box', bone: 'x', size: [0.19, 0.262, 0.048], pos: [0.012, 0, 0], color: PAPER, mat: 'cloth' },
        ...[-1, 1].flatMap((a) => [-1, 1].map((b): P => ({ shape: 'box', bone: 'x', size: [0.045, 0.045, 0.074], pos: [a * 0.082, b * 0.122, 0], color: GILT, mat: 'metal', gloss: 0.7 }))),
        ...eclipse('x', 0.034, [0, 0, 0.036], [0, 0, 0], 8),
      ];
  return place(p, { bone, pos, rot, scale: s });
}
export { arm, boot, leg, place, radial, tine, torso, tufts };
