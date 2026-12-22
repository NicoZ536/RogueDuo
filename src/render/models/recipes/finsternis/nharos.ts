/**
 * boss_nharos — the eclipse itself, in five shapes on one skeleton (clips/nharos.ts folds away what is not on stage):
 *   I   the maw        thigh_L (foot) → shin_L (throat) → foot_L (the black sun full of teeth)
 *   II  the wall       thigh_R (mass) → shin_R (hands) → foot_R (the great face)
 *   III the prisoner   chest → neck (body), head, arms; seven chains
 *   IV  the two        shadows of a paladin and an arcanist on the arm bones, tied by a crimson band
 *   V   the door       a black arch with a rim of corona
 * IV and V wait inside the body as seeds and are let out by armForms() (forms.ts). Model units × 5 = metres.
 */
import { tine } from '../../anatomy';
import { place } from '../../compose';
import type { ModelRecipe, PartDef, Proportions, SpinnerDef, Vec3Tuple } from '../../types';
import { lean as slimRecipe } from '../versunkenes_reich/lean';
import { FI_PALETTE, FM, claws, mask, ribs, rng, skull } from './shared';

export const NHAROS: Proportions = { hipY: 0.15, hipW: 0, spineY: 0.5, chestY: 0.95, chestZ: 0, neckY: 1.0, headY: 1.36, headZ: 0.03, shoulderW: 0.3, shoulderY: 1.26, upperArm: 0.32, foreArm: 0.32, thigh: -0.5, shin: -0.45 };
/** Scale of parts that wait for a later form. */
export const SEED = 0.04;
/** The animator starts every spinner at an angle of its own; a bone that stands still keeps it. */
const PHASE = 2.399;
const NIGHT = 0x241c32;
const NIGHT_LIGHT = 0x3a2f4e;

const spin: SpinnerDef[] = [];
const slot = (name: string, bone: string, pos: Vec3Tuple): number => spin.push({ name, bone, pos, spin: 0, bob: 0, bobHz: 0, tilt: [0, 0] }) - 1;
/** Parts drawn around the origin of a standing extra bone. */
const on = (i: number, parts: PartDef[], scale = 1): PartDef[] => place(parts, { bone: spin[i]!.name, rot: [0, (-i * PHASE * 180) / Math.PI, 0], scale });

const S = {
  ul: slot('iii_ul', 'upperarm_L', [0, 0, 0]),
  fl: slot('iii_fl', 'forearm_L', [0, 0, 0]),
  ur: slot('iii_ur', 'upperarm_R', [0, 0, 0]),
  fr: slot('iii_fr', 'forearm_R', [0, 0, 0]),
  a: slot('iv_a', 'upperarm_L', [0.06, -1.26, 0]),
  aArm: slot('iv_a_arm', 'forearm_L', [0.21, -0.5, 0.02]),
  b: slot('iv_b', 'upperarm_R', [-0.06, -1.26, 0]),
  bArm: slot('iv_b_arm', 'forearm_R', [-0.17, -0.53, 0.02]),
  band: slot('iv_band', 'spine', [0, -0.05, 0]),
  door: slot('v_door', 'hips', [0, -0.12, 0]),
};
const deg = (d: number): [number, number] => [Math.sin((d * Math.PI) / 180), Math.cos((d * Math.PI) / 180)];

/** `mirror` would hand the other half of a rib to the opposite limb, and that carries another form: write both halves out. */
const both = (parts: PartDef[]): PartDef[] => parts.flatMap((p) => (p.shape === 'loft' && p.mirror ? [{ ...p, mirror: false }, { ...p, mirror: false, path: p.path.map(([x, ...rest]) => [-x, ...rest] as typeof p.path[number]) }] : [p]));

// ── I: the maw ─────────────────────────────────────────────────────────────────────────────────────────────
function maw(): PartDef[] {
  const out: PartDef[] = [
    { shape: 'lathe', bone: 'thigh_L', profile: [[0.78, -0.13], [0.6, -0.04], [0.45, 0.16], [0.36, 0.46]], sides: 18, lobes: 9, lobeDepth: 0.2, lobeFade: 0.8, color: NIGHT_LIGHT, mat: 'cloth' },
    { shape: 'loft', bone: 'shin_L', path: [[0, -0.2, 0, 0.36, 0.34], [0, 0.1, -0.04, 0.37, 0.34], [0, 0.42, -0.03, 0.44, 0.36], [0, 0.6, 0.0, 0.3, 0.24]], sides: 9, subdiv: 0, color: NIGHT, mat: 'cloth' },
    ...both(ribs('shin_L', 3, 0.34, 0.19, 0.48, 0.42, 0.04, { gap: 0.2, drop: 0.1, sides: 4 })),
    { shape: 'loft', bone: 'shin_L', path: [[0, 0.36, 0.33, 0.02], [0.02, 0.12, 0.35, 0.05], [-0.02, -0.14, 0.33, 0.02]], sides: 4, subdiv: 1, color: 'accent', emissive: 0.8 },
  ];
  // it holds on to the world with ribs
  for (let i = 0; i < 9; i++) {
    const [s, c] = deg(i * 40 + 18);
    const l = 0.86 + (i % 3) * 0.14;
    out.push(tine('thigh_L', [[s * 0.42, 0.24, c * 0.42], [s * l * 0.82, 0.16, c * l * 0.82], [s * l * 1.08, -0.1, c * l * 1.08]], 0.055, { sides: 4, color: i % 2 ? FM.boneMid : 'bone' }));
  }
  const ring: PartDef[] = [
    { shape: 'sphere', bone: '', r: 0.55, detail: 0, squash: [1, 1, 0.5], pos: [0, 0, -0.12], color: NIGHT, mat: 'cloth' },
    { shape: 'extrude', bone: '', outline: Array.from({ length: 20 }, (_, i): [number, number] => [Math.cos((i / 20) * 6.2832) * 0.47, Math.sin((i / 20) * 6.2832) * 0.47]), depth: 0.05, pos: [0, 0, 0.1], color: FM.void, mat: 'metal', smooth: 0 },
    { shape: 'torus', bone: '', r: 0.51, tube: 0.075, segs: 26, sides: 5, pos: [0, 0, 0.08], rot: [90, 0, 0], color: FM.boneMid, mat: 'bone' },
    { shape: 'torus', bone: '', r: 0.45, tube: 0.02, segs: 26, sides: 3, pos: [0, 0, 0.15], rot: [90, 0, 0], color: FM.corona, emissive: 1 },
    { shape: 'torus', bone: '', r: 0.26, tube: 0.026, segs: 22, sides: 3, pos: [0, 0, 0.135], rot: [90, 0, 0], color: 'accent', emissive: 1 },
    { shape: 'sphere', bone: '', r: 0.1, detail: 1, squash: [1, 1, 0.4], pos: [0, 0, 0.13], color: 'accent', emissive: 0.8 },
  ];
  for (let i = 0; i < 16; i++) {
    const [s, c] = deg(i * 22.5 + 6);
    const long = i % 2 === 0;
    ring.push(tine('', [[s * 0.47, c * 0.47, 0.13], [s * 0.41, c * 0.41, 0.27], [s * (long ? 0.2 : 0.3), c * (long ? 0.2 : 0.3), long ? 0.32 : 0.27]], long ? 0.055 : 0.04, { sides: 3, subdiv: 0 }));
  }
  for (let i = 0; i < 13; i++) {
    const [s, c] = deg(i * 27.7 + 12);
    const l = [0.98, 0.72, 0.84][i % 3]!;
    ring.push(tine('', [[s * 0.5, c * 0.5, 0.04], [s * (0.5 + (l - 0.5) * 0.5), c * (0.5 + (l - 0.5) * 0.5), -0.02], [s * l, c * l, 0.1]], 0.062, { sides: 4, subdiv: 0, color: i % 2 ? FM.boneMid : 'bone' }));
  }
  return [...out, ...place(ring, { bone: 'foot_L', pos: [0, 0.12, 0.12], rot: [-34, 0, 0] })];
}

// ── II: the wall of faces ──────────────────────────────────────────────────────────────────────────────────
const arcZ = (x: number): number => 0.22 * x * x - 0.06;
const arcYaw = (x: number): number => (-Math.atan(0.44 * x) * 180) / Math.PI;
/** One of many: the lesser faces of the wall get by with half the rings of the great one. */
const small = (p: PartDef): PartDef => (p.shape === 'loft' ? { ...p, path: p.path.length === 5 ? p.path.filter((_, i) => i !== 2) : p.path.length === 4 ? p.path.filter((_, i) => i !== 1) : p.path, sides: (p.sides ?? 8) > 4 ? 6 : 3, capStart: 'none', capEnd: (p.sides ?? 8) > 4 ? 'flat' : 'none' } : p);
function wall(): PartDef[] {
  const r = rng(29);
  const out: PartDef[] = [];
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.25;
    const h = 1.02 + [0.0, 0.2, 0.36, 0.5, 0.42, 0.14, -0.1][i]!;
    out.push({ shape: 'loft', bone: 'thigh_R', path: [[x * 1.06, -0.12, arcZ(x), 0.19, 0.2], [x * 1.02, 0.3, arcZ(x) - 0.02, 0.16, 0.15], [x, h * 0.72, arcZ(x) - 0.05, 0.155, 0.12], [x * 0.98, h - 0.12, arcZ(x) - 0.08, 0.09, 0.07]], sides: 6, subdiv: 0, color: i % 2 ? NIGHT : NIGHT_LIGHT, mat: 'cloth' });
    out.push(tine('thigh_R', [[x * 0.98, h - 0.2, arcZ(x) - 0.08], [x * 0.98 + 0.03, h - 0.02, arcZ(x) - 0.1], [x * 0.94 + 0.02, h + 0.16, arcZ(x) - 0.02]], 0.05, { sides: 4, subdiv: 0 }));
  }
  const spots: [number, number, number][] = [[-0.7, 0.16, 0.48], [-0.34, 0.14, 0.46], [0.34, 0.15, 0.48], [0.72, 0.2, 0.46], [-0.66, 0.52, 0.46], [0.44, 0.48, 0.42], [0.68, 0.56, 0.4], [-0.5, 0.82, 0.42], [0.5, 0.84, 0.44], [-0.28, 1.08, 0.36], [0.3, 1.14, 0.38]];
  spots.forEach(([x, y, s], i) => out.push(...mask(y > 0.4 && y < 1 ? 'shin_R' : 'thigh_R', [x, y - (y > 0.4 && y < 1 ? 0.5 : 0), arcZ(x) + 0.13 - y * 0.05], s, [-8 + (r() - 0.5) * 20, arcYaw(x) + (r() - 0.5) * 24, (r() - 0.5) * 34], { slit: 1.5, color: i % 3 === 0 ? FM.boneMid : 'bone' }).map(small)));
  // hands between the faces: they reach out, they do not grasp
  for (const [x, y, l] of [[-0.62, 0.34, 0.3], [0.42, 0.3, 0.3], [0.62, 0.38, 0.32], [-0.58, 0.68, 0.26], [0.58, 0.72, 0.28]] as const) {
    const z = arcZ(x) + 0.08;
    out.push({ shape: 'loft', bone: 'shin_R', path: [[x, y - 0.5, z, 0.04], [x * 0.97, y - 0.46, z + l * 0.6, 0.026], [x * 0.95, y - 0.4, z + l, 0.03]], sides: 4, subdiv: 0, color: FM.boneMid, mat: 'bone' });
    out.push(...place(claws('', [0, 0, 0], 3, 0.12, 0.02, 0.1, { curl: 0.4, sides: 3 }), { bone: 'shin_R', pos: [x * 0.95, y - 0.4, z + l], rot: [-120, 0, (x * 40) | 0] }));
  }
  // the face all others lean on: hollow eyes, a mouth that never closed, the ring of the dead sun for a halo
  out.push({ shape: 'torus', bone: 'foot_R', r: 0.42, tube: 0.026, segs: 28, sides: 3, pos: [0, -0.24, 0.06], rot: [80, 0, 0], color: FM.corona, emissive: 1 });
  const face: PartDef[] = [
    { shape: 'loft', bone: '', path: [[0, -0.29, 0.05, 0.03, 0.02], [0, -0.2, 0.055, 0.08, 0.055], [0, -0.07, 0.05, 0.125, 0.07], [0, 0.03, 0.045, 0.16, 0.074], [0, 0.13, 0.04, 0.168, 0.078], [0, 0.23, 0.0, 0.13, 0.06], [0, 0.28, -0.03, 0.05, 0.03]], sides: 12, subdiv: 0, color: 'bone', mat: 'bone' },
    { shape: 'loft', bone: '', path: [[0, 0.1, 0.108, 0.012, 0.01], [0, 0.0, 0.136, 0.018, 0.016], [0, -0.045, 0.128, 0.024, 0.012]], sides: 5, subdiv: 0, capStart: 'none', color: 'bone', mat: 'bone', shade: 1.05 },
    // a mouth between two breaths
    { shape: 'loft', bone: '', path: [[-0.03, -0.132, 0.104, 0.003], [0, -0.124, 0.115, 0.013, 0.016], [0.03, -0.132, 0.104, 0.003]], side: [0, 1, 0], sides: 5, subdiv: 0, capStart: 'none', capEnd: 'none', color: FM.void },
    { shape: 'loft', bone: '', path: [[0.075, 0.0, 0.112, 0.004], [0.085, -0.07, 0.106, 0.009], [0.07, -0.15, 0.092, 0.004]], sides: 3, subdiv: 0, capStart: 'none', capEnd: 'none', color: 'accent', emissive: 1 },
  ];
  for (const m of [1, -1]) face.push(
    { shape: 'loft', bone: '', path: [[m * 0.028, 0.07, 0.112, 0.01], [m * 0.07, 0.052, 0.108, 0.034, 0.02], [m * 0.128, 0.012, 0.08, 0.008]], sides: 7, subdiv: 0, capStart: 'none', capEnd: 'none', color: FM.void },
    { shape: 'sphere', bone: '', r: 0.013, detail: 0, pos: [m * 0.07, 0.05, 0.134], color: 'accent', emissive: 1 },
  );
  out.push(...place(face, { bone: 'foot_R', pos: [0, -0.3, 0.1], rot: [-10, 0, 3], scale: 1.4 }));
  return out;
}

// ── III: the prisoner ──────────────────────────────────────────────────────────────────────────────────────
/** Taut chain of `n` links from a point along a direction. */
function links(bone: string, from: Vec3Tuple, dir: Vec3Tuple, n: number, s = 1): PartDef[] {
  const l = Math.hypot(...dir);
  const u: Vec3Tuple = [dir[0] / l, dir[1] / l, dir[2] / l];
  const yaw = (Math.atan2(u[0], u[2]) * 180) / Math.PI;
  const pitch = (Math.acos(u[1]) * 180) / Math.PI;
  const out: PartDef[] = [];
  for (let i = 0; i < n; i++) {
    const d = (i + 0.5) * 0.105 * s;
    const link: PartDef = { shape: 'torus', bone: '', r: 0.042 * s, tube: 0.013 * s, segs: 5, sides: 3, rot: [90, 0, 0], scale: [1, 1, 1.6], color: i % 3 === 1 ? 'accent' : 0x6a6272, ...(i % 3 === 1 ? { emissive: 0.9 } : { mat: 'metal' }) } as PartDef;
    out.push(...place(place([link], { bone: '', rot: [0, i % 2 ? 90 : 0, 0] }), { bone, pos: [from[0] + u[0] * d, from[1] + u[1] * d, from[2] + u[2] * d], rot: [pitch, yaw, 0] }));
  }
  return out;
}
function prisoner(): PartDef[] {
  const armParts = (i: number): PartDef[] => on(i, [
    { shape: 'loft', bone: '', path: [[0, 0.05, 0, 0.07], [0, -0.08, 0, 0.066], [0, -0.32, 0, 0.044]], sides: 7, subdiv: 0, color: NIGHT_LIGHT, mat: 'skin' },
    { shape: 'loft', bone: '', path: [[0, 0.09, 0, 0.05, 0.08], [0, 0.03, 0.05, 0.08, 0.05], [0, -0.1, 0.06, 0.05, 0.03]], sides: 5, subdiv: 0, color: 'bone', mat: 'bone' },
  ]);
  const fore = (i: number): PartDef[] => on(i, [
    { shape: 'loft', bone: '', path: [[0, 0.03, 0, 0.048], [0, -0.08, 0, 0.056], [0, -0.32, 0, 0.034]], sides: 7, subdiv: 0, color: NIGHT_LIGHT, mat: 'skin' },
    { shape: 'torus', bone: '', r: 0.056, tube: 0.02, segs: 9, sides: 4, pos: [0, -0.28, 0], color: 0x6a6272, mat: 'metal' },
    { shape: 'loft', bone: '', path: [[0.0, -0.02, 0.05, 0.006], [0.01, -0.12, 0.056, 0.012], [0, -0.24, 0.036, 0.005]], sides: 3, subdiv: 0, color: 'accent', emissive: 1 },
  ]);
  const hand = (b: string): PartDef[] => [
    { shape: 'rbox', bone: b, segs: 0, size: [0.075, 0.09, 0.05], round: 0.5, pos: [0, -0.04, 0], color: 'bone', mat: 'bone' },
    ...claws(b, [0, -0.07, 0.01], 5, 0.15, 0.018, 0.11, { curl: 0.35 }),
  ];
  const K = 'neck';
  return [
    // a body that has been hanging for a very long time: chest of ribs, a waist one could close a hand around
    { shape: 'loft', bone: K, path: [[0, -0.52, 0, 0.12, 0.1], [0, -0.36, 0.0, 0.1, 0.085], [0, -0.14, 0.01, 0.14, 0.11], [0, 0.12, 0.0, 0.22, 0.14], [0, 0.26, -0.01, 0.2, 0.11], [0, 0.35, 0.02, 0.06, 0.06]], sides: 9, subdiv: 0, color: NIGHT_LIGHT, mat: 'skin' },
    ...ribs(K, 4, 0.17, 0.1, 0.22, 0.16, 0.019, { gap: 0.18, z: 0.0 }),
    { shape: 'sphere', bone: K, r: 0.075, detail: 0, pos: [0.02, 0.02, 0.12], squash: [1, 1.2, 0.6], color: 'accent', emissive: 1 },
    { shape: 'loft', bone: K, path: [[0.02, -0.5, 0.1, 0.03, 0.03], [0.13, -0.47, 0.05, 0.06, 0.04], [0.13, -0.45, -0.07, 0.05, 0.04]], sides: 6, subdiv: 0, color: 'bone', mat: 'bone', mirror: true },
    ...[1, -1].map((s): PartDef => ({ shape: 'loft', bone: K, path: [[s * 0.08, -0.5, 0, 0.075], [s * 0.1, -0.72, 0.05, 0.055], [s * 0.08, s > 0 ? -0.93 : -0.88, -0.02, 0.036], [s * 0.08, s > 0 ? -1.0 : -0.94, 0.06, 0.02]], sides: 6, subdiv: 0, color: NIGHT_LIGHT, mat: 'skin' })),
    // shroud, torn by the eclipse he was
    { shape: 'ribbon', bone: '', chain: 'shroud', width: 0.4, width2: 0.62, cols: 7, folds: 2.5, foldDepth: 0.05, bow: 0.1, jag: 1, color: 0x55304a, mat: 'cloth' },
    { shape: 'ribbon', bone: '', chain: 'apron', width: 0.2, width2: 0.16, cols: 4, folds: 1, foldDepth: 0.02, jag: 1, color: 0x55304a, mat: 'cloth' },
    ...skull('head', [0, 0.05, 0.02], 0.24, [0, 0, 0], { lit: true, sides: 8, jaw: true }),
    // the crown of Auren, half of its rays broken
    { shape: 'torus', bone: 'head', r: 0.12, tube: 0.018, segs: 14, sides: 4, pos: [0, 0.13, 0.0], rot: [-10, 0, 0], color: FM.goldLight, mat: 'metal' },
    ...[0, 40, 80, 130, 180, 230, 275, 320].map((d, i): PartDef => {
      const [s, c] = deg(d);
      const l = [0.2, 0.09, 0.22, 0.16, 0.24, 0.07, 0.19, 0.12][i]!;
      return tine('head', [[s * 0.115, 0.13, c * 0.115], [s * (0.12 + l * 0.3), 0.13 + l * 0.6, c * (0.12 + l * 0.3)], [s * (0.12 + l * 0.42), 0.13 + l * 1.1, c * (0.12 + l * 0.42)]], 0.024, { sides: 4, subdiv: 0, color: FM.goldLight, mat: 'metal' });
    }),
    ...armParts(S.ul), ...armParts(S.ur), ...fore(S.fl), ...fore(S.fr), ...hand('hand_L'), ...hand('hand_R'),
    ...links(K, [0.2, 0.3, -0.05], [0.6, 1, -0.3], 4, 1.7), ...links(K, [-0.2, 0.3, -0.05], [-0.6, 1, -0.3], 4, 1.7), ...links(K, [0, 0.2, -0.14], [0, 0.8, -1], 4, 1.45),
  ];
}

// ── IV: the two ────────────────────────────────────────────────────────────────────────────────────────────
function figure(kind: 'paladin' | 'arkanistin'): PartDef[] {
  const eye = (x: number, y: number, z: number): PartDef => ({ shape: 'sphere', bone: '', r: 0.011, detail: 0, pos: [x, y, z], color: 'accent', emissive: 1 });
  if (kind === 'paladin') return [
    { shape: 'loft', bone: '', path: [[0, 0.24, 0, 0.075, 0.06], [0, 0.34, 0, 0.09, 0.066], [0, 0.44, 0, 0.115, 0.07], [0, 0.49, 0, 0.05, 0.045]], sides: 8, subdiv: 0, color: NIGHT_LIGHT, mat: 'metal' },
    ...[1, -1].map((s): PartDef => ({ shape: 'loft', bone: '', path: [[s * 0.05, 0.27, 0, 0.05], [s * 0.075, 0.13, s * 0.02, 0.036], [s * 0.08, 0.0, s * 0.02 - 0.01, 0.036], [s * 0.085, 0.01, s * 0.02 + 0.06, 0.026]], sides: 6, subdiv: 0, color: NIGHT, mat: 'metal' })),
    ...[1, -1].map((s): PartDef => ({ shape: 'sphere', bone: '', r: 0.062, detail: 0, squash: [1, 0.8, 1], pos: [s * 0.125, 0.45, 0], color: NIGHT_LIGHT, mat: 'metal' })),
    { shape: 'loft', bone: '', path: [[0, 0.5, 0, 0.045], [0, 0.55, 0, 0.055, 0.06], [0, 0.61, 0, 0.034, 0.04]], sides: 7, subdiv: 0, color: NIGHT_LIGHT, mat: 'metal' },
    { shape: 'loft', bone: '', path: [[0, 0.6, 0.05, 0.007, 0.014], [0, 0.67, 0, 0.009, 0.03], [0, 0.63, -0.08, 0.009, 0.034], [0, 0.52, -0.12, 0.004, 0.01]], sides: 4, subdiv: 1, color: 'accent', mat: 'cloth' },
    eye(0.02, 0.55, 0.058), eye(-0.02, 0.55, 0.058),
    { shape: 'loft', bone: '', path: [[0, 0.48, -0.06, 0.11, 0.012], [0, 0.26, -0.11, 0.14, 0.016], [0, 0.04, -0.16, 0.17, 0.018]], sides: 6, subdiv: 0, color: NIGHT, mat: 'cloth' },
    // shield arm
    { shape: 'loft', bone: '', path: [[-0.13, 0.43, 0, 0.036], [-0.17, 0.33, 0.03, 0.03], [-0.1, 0.3, 0.12, 0.028]], sides: 5, subdiv: 0, color: NIGHT_LIGHT, mat: 'metal' },
    { shape: 'extrude', bone: '', outline: [[-0.1, 0.12], [0, 0.15], [0.1, 0.12], [0.1, -0.03], [0, -0.18], [-0.1, -0.03]], depth: 0.02, pos: [-0.09, 0.3, 0.15], rot: [0, -12, 0], color: NIGHT_LIGHT, mat: 'metal', smooth: 0 },
    { shape: 'torus', bone: '', r: 0.05, tube: 0.008, segs: 12, sides: 3, pos: [-0.093, 0.31, 0.166], rot: [90, -12, 0], color: FM.corona, emissive: 1 },
  ];
  return [
    { shape: 'lathe', bone: '', profile: [[0.16, 0.0], [0.13, 0.08], [0.075, 0.27], [0.06, 0.34]], sides: 14, lobes: 7, lobeDepth: 0.14, lobeFade: 0.9, color: NIGHT, mat: 'cloth' },
    { shape: 'loft', bone: '', path: [[0, 0.3, 0, 0.058, 0.05], [0, 0.42, 0, 0.078, 0.055], [0, 0.48, 0, 0.03, 0.03]], sides: 7, subdiv: 0, color: NIGHT_LIGHT, mat: 'cloth' },
    { shape: 'sphere', bone: '', r: 0.05, detail: 0, pos: [0, 0.52, 0.0], color: NIGHT, mat: 'cloth' },
    // the hat is all one needs to recognise her
    { shape: 'lathe', bone: '', profile: [[0.0, 0.545], [0.15, 0.53], [0.16, 0.54], [0.062, 0.57], [0.045, 0.64], [0.02, 0.72], [0, 0.76]], sides: 12, rot: [-8, 0, 0], color: NIGHT_LIGHT, mat: 'cloth' },
    { shape: 'torus', bone: '', r: 0.066, tube: 0.009, segs: 12, sides: 3, pos: [0, 0.575, -0.08], rot: [-8, 0, 0], color: FM.corona, emissive: 1 },
    eye(0.018, 0.515, 0.05), eye(-0.018, 0.515, 0.05),
    { shape: 'loft', bone: '', path: [[0.09, 0.42, 0, 0.026], [0.14, 0.33, 0.05, 0.028], [0.09, 0.31, 0.14, 0.036]], sides: 5, subdiv: 0, color: NIGHT_LIGHT, mat: 'cloth' },
    { shape: 'crystal', bone: '', r: 0.03, h: 0.09, sides: 5, pos: [0.08, 0.38, 0.17], color: 'accent', emissive: 1 },
  ];
}
const hammer: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, 0.02, 0, 0.04], [0.02, -0.1, 0.03, 0.03], [0.01, -0.16, 0.11, 0.028]], sides: 6, subdiv: 0, color: NIGHT_LIGHT, mat: 'metal' },
  { shape: 'loft', bone: '', path: [[0.01, -0.36, 0.07, 0.012], [0.01, 0.22, 0.16, 0.012]], sides: 5, subdiv: 0, color: FM.wood, mat: 'wood' },
  { shape: 'rbox', bone: '', segs: 0, size: [0.11, 0.1, 0.2], pos: [0.01, 0.24, 0.165], rot: [9, 0, 0], round: 0.2, color: NIGHT_LIGHT, mat: 'metal' },
  { shape: 'box', bone: '', size: [0.116, 0.016, 0.204], pos: [0.01, 0.24, 0.165], rot: [9, 0, 0], color: 'accent', emissive: 1 },
];
const staff: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, 0.02, 0, 0.026], [-0.03, -0.09, 0.03, 0.026], [-0.03, -0.12, 0.1, 0.034]], sides: 6, subdiv: 0, color: NIGHT_LIGHT, mat: 'cloth' },
  { shape: 'loft', bone: '', path: [[-0.03, -0.41, 0.09, 0.009], [-0.03, 0.3, 0.13, 0.011]], sides: 5, subdiv: 0, color: FM.wood, mat: 'wood' },
  { shape: 'torus', bone: '', r: 0.062, tube: 0.012, segs: 13, sides: 4, pos: [-0.03, 0.37, 0.135], rot: [90, 0, 0], color: FM.goldLight, mat: 'metal' },
  { shape: 'sphere', bone: '', r: 0.032, detail: 0, pos: [-0.03, 0.37, 0.135], color: 'accent', emissive: 1 },
];
const bond: PartDef[] = [-0.03, 0.03].map((o, i): PartDef => ({ shape: 'loft', bone: '', path: [[-0.4, 0.02 + o, 0.02, 0.008, 0.02], [-0.2, -0.08 - o * 2, 0.1 + o, 0.012, 0.03], [0.0, -0.02 + o * 3, 0.13 - o, 0.014, 0.036], [0.2, -0.08 + o, 0.1 + o, 0.012, 0.03], [0.4, 0.0 - o, 0.02, 0.008, 0.02]], side: [0, 0, 1], sides: 4, subdiv: 0, color: i ? 0x8a1c30 : 'accent', emissive: i ? 0.5 : 1 }));

// ── V: the door ────────────────────────────────────────────────────────────────────────────────────────────
function doorway(): PartDef[] {
  const arch = (w: number, h: number, n = 7): [number, number][] => {
    // pointed arch, counter-clockwise from the lower right
    const pts: [number, number][] = [[-w, 0], [w, 0]];
    const sp = h - w * 1.5;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 0.98;
      pts.push([w - 2 * w * (1 - Math.cos(a)) * 1.12, sp + 2 * w * Math.sin(a) * 0.9]);
    }
    for (let i = n - 1; i >= 0; i--) {
      const a = (i / n) * 0.98;
      pts.push([-(w - 2 * w * (1 - Math.cos(a)) * 1.12), sp + 2 * w * Math.sin(a) * 0.9]);
    }
    return pts;
  };
  const rim = (k: number, z: number, r: number, color: number | string, emissive?: number, mat?: string): PartDef => ({ shape: 'loft', bone: '', path: [...arch(0.34 * k, 1.2 * (0.86 + 0.14 * k)).slice(1), [-0.34 * k, 0] as [number, number]].map(([x, y]) => [x, y, z, r]), sides: 4, subdiv: 0, color, ...(emissive ? { emissive } : {}), ...(mat ? { mat } : {}) }) as PartDef;
  const out: PartDef[] = [
    { shape: 'extrude', bone: '', outline: arch(0.34, 1.2), depth: 0.1, color: 0x07050c, mat: 'metal', smooth: 0 },
    rim(1.02, 0.04, 0.024, FM.corona, 1), rim(1.18, -0.02, 0.05, NIGHT_LIGHT, undefined, 'stone'),
    // the crack between two leaves nobody has closed yet
    { shape: 'loft', bone: '', path: [[0, 0.03, 0.055, 0.004, 0.006], [0, 0.4, 0.055, 0.012, 0.006], [0, 1.0, 0.055, 0.003, 0.006]], sides: 4, subdiv: 0, color: 0xffe2a4, emissive: 1 },
    { shape: 'rbox', bone: '', segs: 0, size: [1.0, 0.06, 0.34], pos: [0, 0.0, 0.1], round: 0.1, color: 0x4a4058, mat: 'stone' },
    { shape: 'rbox', bone: '', segs: 0, size: [1.24, 0.05, 0.54], pos: [0, -0.04, 0.16], round: 0.1, color: 0x3c334a, mat: 'stone' },
  ];
  for (let i = 0; i < 11; i++) {
    const d = -95 + i * 19;
    const [s, c] = deg(d);
    const l = i % 2 ? 0.24 : 0.42;
    const r0 = 0.46 + Math.max(0, c) * 0.24;
    out.push({ shape: 'loft', bone: '', path: [[s * r0, 0.62 + c * r0 * 0.96, -0.04, 0.026, 0.012], [s * (r0 + l), 0.62 + c * (r0 + l) * 0.96, -0.05, 0.003, 0.003]], sides: 4, subdiv: 0, capStart: 'flat', color: i % 2 ? FM.goldLight : FM.corona, ...(i % 2 ? { mat: 'metal' } : { emissive: 1 }) } as PartDef);
  }
  return out;
}

const lean = (parts: readonly PartDef[]): PartDef[] => parts.map((p) => (p.shape === 'torus' ? p : (slimRecipe({ parts: [p] } as unknown as ModelRecipe, 2).parts[0] as PartDef)));
export const nharos: ModelRecipe = {
  archetype: 'construct',
  proportions: NHAROS,
  palette: { ...FI_PALETTE, base: NIGHT, secondary: NIGHT_LIGHT },
  height: 1.9,
  scale: 1,
  glow: 1.9,
  shadowRadius: 0.95,
  anim: { set: 'fi_nharos_1', phases: ['fi_nharos_1', 'fi_nharos_2', 'fi_nharos_3', 'fi_nharos_4', 'fi_nharos_5'], walkSpeed: 0.8, runSpeed: 2.4, lean: 0, tempo: 0.7, idleScale: 0.8 },
  chains: [
    { name: 'shroud', bone: 'neck', pos: [0, 0.22, -0.13], dir: [0, -1, -0.18], segments: 5, segLen: 0.21, stiffness: 14, damping: 4, drag: 1.5, sway: 6 },
    { name: 'apron', bone: 'neck', pos: [0, -0.46, 0.09], dir: [0, -1, 0.1], segments: 3, segLen: 0.15, stiffness: 18, damping: 4, drag: 1.3, sway: 5 },
  ],
  spinners: spin,
  // five shapes in one mesh: everything on it has to earn its triangles
  parts: lean([
    ...maw(), ...wall(), ...prisoner(),
    ...on(S.a, figure('paladin'), SEED), ...on(S.aArm, hammer, SEED), ...on(S.b, figure('arkanistin'), SEED), ...on(S.bArm, staff, SEED), ...on(S.band, bond, SEED),
    ...on(S.door, doorway(), SEED),
  ]),
  portrait: { yaw: 14, center: 0.55, zoom: 0.8 },
};
