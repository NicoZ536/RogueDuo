/**
 * boss_sandverschlinger — one skeleton, three bodies (the clip sets of clips/devourer.ts collapse what is not shown):
 *
 *   thigh_L …   the worm of phase I: neck of sandstone rings, a mouth that is a whirl of slabs, a light in the throat
 *   spine …     the archivist of phases II and III: torso of scroll cases and gold tablets on a stream of sand, arms
 *               twice as long as he is tall, a broken pair of reading glasses
 *   thigh_R     the maw in the floor that carries him in phase III
 */
import { tine, tufts } from '../../anatomy';
import { place, radial } from '../../compose';
import type { ModelRecipe, PartDef, Proportions, Vec3Tuple } from '../../types';
import { ring, rng, scroll, sheet, VW_PALETTE, WM } from './shared';

export const DEVOURER: Proportions = { hipY: 0.5, hipW: 0, hipZ: 0, spineY: 0.62, chestY: 1.06, chestZ: 0.04, neckY: 1.46, headY: 1.52, headZ: 0.2, shoulderW: 0.6, shoulderY: 1.4, upperArm: 0.98, foreArm: 1.04, thigh: -0.46, shin: -0.48 };

// ── worm ───────────────────────────────────────────────────────────────────────────────────────────────────

/** Ring of broken slabs around a body segment; axis +Y of the bone before `rot`. Outside, rims and ends only. */
const slabs = (bone: string, pos: Vec3Tuple, rot: Vec3Tuple, r: number, h: number, n: number, seed: number): PartDef[] => {
  const q = rng(seed);
  const out: PartDef[] = [];
  for (let i = 0; i < n; i++) {
    const mid = ((i + (q() - 0.5) * 0.12) / n) * Math.PI * 2;
    const half = (Math.PI / n) * 0.96;
    const k = 0.94 + q() * 0.16;
    const lift = (q() - 0.5) * h * 0.3;
    const skew = (q() - 0.5) * h * 0.4;
    // columns of three points: lower rim, upper rim, behind the upper rim (the dark tube shows through below)
    const col = [-1, -0.36, 0.36, 1].map((u): Vec3Tuple[] => {
      const a = mid + u * half;
      const p = (rad: number, y: number): Vec3Tuple => [Math.sin(a) * rad, y + lift + u * skew, Math.cos(a) * rad];
      return [p(r * k * 1.04, -h * 0.8), p(r * k * 0.98, h * 0.72), p(r * k * 0.74, h * 0.9)];
    });
    const t: number[] = [];
    for (let c = 0; c < 3; c++) for (let j = 0; j < 2; j++) {
      const [a, b, d, e] = [col[c]![j]!, col[c + 1]![j]!, col[c + 1]![j + 1]!, col[c]![j + 1]!];
      t.push(...a, ...b, ...d, ...a, ...d, ...e);
    }
    for (const [c, s] of [[col[0]!, 1], [col[3]!, -1]] as const) {
      if (s > 0) t.push(...c[0]!, ...c[1]!, ...c[2]!);
      else t.push(...c[0]!, ...c[2]!, ...c[1]!);
    }
    out.push({ shape: 'tris', bone, tris: t, color: [WM.stone, WM.stoneDark, WM.stoneLight][Math.floor(q() * 3)] as number, shade: 0.9 + q() * 0.2, mat: 'stone', smooth: 24 });
  }
  return place(out, { bone, pos, rot });
};
/** Slabs in a circle, points outwards (a crown) or inwards (teeth): one wheel of the whirl. */
const wheel = (bone: string, y: number, r: number, len: number, n: number, twist: number, color: number, lift: number, inward: boolean): PartDef[] => radial(
  { shape: 'extrude', bone, outline: [[-0.42 * r * (6 / n), 0], [0.42 * r * (6 / n), 0], [0.24 * r * (6 / n) + twist, len * 0.66], [twist * 1.6, len], [-0.2 * r * (6 / n) + twist, len * 0.6]], depth: 0.07, rot: [-90 - lift, inward ? 0 : 180, 0], color, mat: 'stone', smooth: 0 } as PartDef, n, r, { y });

const worm = (): PartDef[] => [
  // neck: one dark tube, rings of slabs around it
  { shape: 'loft', bone: 'thigh_L', path: [[0, -0.5, -0.1, 0.42], [0, -0.1, -0.04, 0.38], [0, 0.46, 0.0, 0.31], [0, 0.78, 0.02, 0.3], [0, 1.02, 0.08, 0.35]], bones: ['thigh_L', 'thigh_L', 'shin_L', 'shin_L', 'foot_L'], sides: 8, subdiv: 0, color: WM.stoneDeep, mat: 'stone' },
  ...slabs('thigh_L', [0, -0.34, -0.06], [0, 0, 0], 0.52, 0.16, 7, 3), ...slabs('thigh_L', [0, -0.12, -0.03], [7, 14, 4], 0.47, 0.15, 6, 5), ...slabs('thigh_L', [0, 0.09, -0.01], [-6, 30, -4], 0.43, 0.15, 6, 7), ...slabs('thigh_L', [0, 0.29, 0], [5, 50, 3], 0.39, 0.15, 6, 8),
  ...slabs('shin_L', [0, 0.03, 0], [-4, 8, 5], 0.385, 0.14, 5, 9), ...slabs('shin_L', [0, 0.22, 0.02], [8, 34, -4], 0.375, 0.14, 6, 11), ...slabs('shin_L', [0, 0.4, 0.04], [14, 10, 3], 0.39, 0.13, 6, 13),
  // dorsal blades down the neck, words of light between the slabs
  ...[-0.1, 0.12, 0.32].map((y, i) => tine('thigh_L', [[0, y, -0.34], [0, y + 0.1, -0.6 + i * 0.03], [0, y + 0.02, -0.82 + i * 0.05]], 0.1, { color: WM.stoneLight, mat: 'stone', sides: 5, subdiv: 0 })),
  ...[0.08, 0.28].map((y) => tine('shin_L', [[0, y, -0.3], [0, y + 0.1, -0.5], [0, y + 0.04, -0.68]], 0.085, { color: WM.stoneLight, mat: 'stone', sides: 5, subdiv: 0 })),
  ring('thigh_L', [0, -0.01, -0.02], 0.4, 0.03, [6, 0, 3], WM.gold, 18), ring('shin_L', [0, 0.12, 0.01], 0.35, 0.03, [5, 0, -4], WM.gold, 18),
  // the mouth looks forward: rim, two counter-turning wheels, throat of light
  { shape: 'lathe', bone: 'foot_L', profile: [[0.34, -0.3], [0.5, -0.06], [0.58, 0.12], [0.55, 0.22], [0.44, 0.2], [0.3, 0.0]], sides: 13, color: WM.stoneDark, mat: 'stone', smooth: 24, rot: [78, 0, 0], pos: [0, 0.2, 0.44] },
  { shape: 'loft', bone: 'foot_L', path: [[0, 0.02, -0.12, 0.3], [0, 0.12, 0.08, 0.4], [0, 0.16, 0.26, 0.42], [0, 0.18, 0.36, 0.36]], side: [1, 0, 0], sides: 11, subdiv: 0, capEnd: 'none', color: WM.stoneDark, mat: 'stone' },
  { shape: 'cyl', bone: 'foot_L', r: 0.33, h: 0.05, sides: 14, pos: [0, 0.2, 0.44], rot: [78, 0, 0], color: 'accent', emissive: 1 },
  ...[0, 1, 2].map((i): PartDef => ({ shape: 'loft', bone: 'mawB', path: [0, 1, 2, 3, 4].map((k) => { const a = i * 2.09 + k * 0.62; const q = 0.05 + k * 0.066; return [Math.sin(a) * q, 0.035, Math.cos(a) * q, 0.006 + k * 0.008] as [number, number, number, number]; }), sides: 3, subdiv: 0, color: WM.inkDark, mat: 'stone' })),
  { shape: 'torus', bone: 'foot_L', r: 0.31, tube: 0.05, segs: 15, sides: 3, pos: [0, 0.21, 0.5], rot: [78, 0, 0], color: WM.inkDark, mat: 'stone' },
  ...wheel('mawA', 0.24, 0.56, 0.33, 9, 0.1, WM.stoneLight, 18, false), ...wheel('mawB', 0.14, 0.45, 0.27, 7, -0.07, WM.bone, -14, true),
  ...radial(tine('mawA', [[0, 0.16, 0], [0, 0.34, 0.1], [0, 0.56, 0.06]], 0.085, { color: WM.stone, mat: 'stone', sides: 3, subdiv: 0 }), 7, 0.54, { startDeg: 20 }),
  // trunk: chain of rings that follows
  ...[0, 1, 2, 3, 4, 5].flatMap((i): PartDef[] => {
    const r = [0.48, 0.46, 0.42, 0.36, 0.27, 0.16][i] as number;
    const b = 'trunk_' + i;
    return [
      { shape: 'loft', bone: b, path: [[0, 0, 0.12, r * 0.8], [0, 0, -0.2, r * 0.84], [0, 0, -0.5, r * 0.72]], side: [1, 0, 0], sides: 7, subdiv: 0, color: WM.stoneDeep, mat: 'stone' } as PartDef,
      ...slabs(b, [0, 0, -0.1], [90, 0, 0], r, 0.15, 5, 20 + i), ...(i < 4 ? slabs(b, [0, 0, -0.34], [90, 36, 0], r * 0.95, 0.15, 5, 30 + i) : []),
      tine(b, [[0, r * 0.8, -0.1], [0, r * 1.32, -0.3], [0, r * 1.4, -0.56]], r * 0.3, { color: WM.stoneLight, mat: 'stone', sides: 5, subdiv: 0 }),
    ];
  }),
];

// ── archivist ──────────────────────────────────────────────────────────────────────────────────────────────

const torsoParts = (): PartDef[] => {
  const q = rng(41);
  const out: PartDef[] = [
    // stream of sand instead of legs: spiralling folds that spread on the floor
    { shape: 'lathe', bone: 'spine', profile: [[1.02, -0.64], [0.78, -0.56], [0.54, -0.36], [0.42, 0.0], [0.36, 0.3]], sides: 24, subdiv: 0, lobes: 8, lobeDepth: 0.12, lobeTwist: 70, lobeFade: 0.3, color: WM.stoneLight, mat: 'stone', smooth: 50 },
    // currents in it: ropes of darker sand that wind up into the chest
    ...[0, 1, 2].map((i): PartDef => ({ shape: 'loft', bone: 'spine', path: [0, 1, 2, 3, 4, 5].map((k) => { const t = k / 5; const a = i * 2.094 + t * 2.3; const r = 0.98 * (1 - t) ** 1.7 + 0.4; return [Math.sin(a) * r * 0.99, -0.62 + t * 0.86, Math.cos(a) * r * 0.99, 0.075 - t * 0.05, 0.04] as [number, number, number, number, number]; }), sides: 3, subdiv: 1, color: i % 2 === 0 ? WM.stoneDark : WM.stone, mat: 'stone' })),
    // core
    { shape: 'loft', bone: 'spine', path: [[0, 0.1, 0, 0.32, 0.25], [0, 0.36, 0.02, 0.36, 0.27], [0, 0.62, 0.04, 0.48, 0.3], [0, 0.8, 0.03, 0.4, 0.26], [0, 0.9, 0.05, 0.16, 0.16]], bones: ['spine', 'spine', 'chest', 'chest', 'chest'], sides: 8, subdiv: 0, power: 2.6, color: WM.inkDark, mat: 'wood' },
  ];
  // chest of scroll cases: standing cylinders in two rows, like the pipes of an organ
  for (let i = 0; i < 9; i++) {
    const a = (-74 + i * 18.5) * (Math.PI / 180);
    const h = 0.52 - Math.abs(i - 4) * 0.045 + q() * 0.06;
    const r = 0.066 + q() * 0.018;
    const x = Math.sin(a) * 0.45;
    const z = Math.cos(a) * 0.29 + 0.04;
    out.push({ shape: 'cyl', bone: 'chest', r, h, sides: 6, pos: [x, 0.08 + q() * 0.05, z], rot: [(q() - 0.5) * 6 - 4, 0, -a * 9], color: [WM.stoneDark, WM.stone, WM.leather][Math.floor(q() * 3)] as number, mat: 'wood' });
    if (i % 2 === 0) out.push({ shape: 'cyl', bone: 'chest', r: r * 1.14, h: 0.05, sides: 6, pos: [x, 0.08 + h * 0.46, z], rot: [-4, 0, -a * 9], color: WM.gold, mat: 'metal' });
  }
  // back: a whole bookcase, bent
  for (let k = 0; k < 4; k++) out.push({ shape: 'loft', bone: 'chest', path: [[-0.46, -0.24 + k * 0.17, -0.14, 0.03, 0.12], [0, -0.22 + k * 0.17, -0.34, 0.03, 0.13], [0.46, -0.24 + k * 0.17, -0.14, 0.03, 0.12]], side: [0, 1, 0], sides: 4, power: 4, subdiv: 0, color: WM.ink, mat: 'wood' });
  for (let i = 0; i < 9; i++) {
    const a = (180 - 64 + i * 16) * (Math.PI / 180);
    out.push({ shape: 'box', bone: 'chest', size: [0.07 + q() * 0.04, 0.13, 0.12], pos: [Math.sin(a) * 0.42, -0.14 + Math.floor(q() * 3) * 0.17, Math.cos(a) * 0.32], rot: [0, (a * 180) / Math.PI, (q() - 0.5) * 24], color: [WM.cloth, WM.paperDark, WM.slate][Math.floor(q() * 3)] as number, mat: 'leather' });
  }
  // gold tablets for a breastplate: one is missing, the light of what he forgot behind it
  out.push(
    ...[[-0.2, 0.2, 9], [0.19, 0.24, -7], [-0.15, -0.1, -5]].map(([x, y, r]): PartDef => ({ shape: 'rbox', bone: 'chest', segs: 0, size: [0.27, 0.27, 0.05], round: 0.3, pos: [x as number, y as number, 0.385], rot: [-6, (x as number) * 46, r as number], color: WM.gold, mat: 'metal', gloss: 0.9, smooth: 20 })),
    ...[[-0.2, 0.2, 9], [0.19, 0.24, -7]].flatMap(([x, y, r]): PartDef[] => [-0.06, 0, 0.06].map((d): PartDef => ({ shape: 'box', bone: 'chest', size: [0.17, 0.018, 0.02], pos: [x as number, (y as number) + d, 0.418], rot: [-6, (x as number) * 46, r as number], color: WM.brassDark, mat: 'metal' }))),
    { shape: 'extrude', bone: 'chest', outline: [[-0.11, -0.1], [0.1, -0.12], [0.13, 0.05], [0.02, 0.12], [-0.12, 0.08]], depth: 0.04, pos: [0.16, -0.08, 0.375], rot: [-6, 8, 6], color: 'accent', emissive: 0.8, smooth: 0 },
  );
  return out;
};
const headParts = (): PartDef[] => [
  { shape: 'loft', bone: 'neck', path: [[0, -0.12, -0.06, 0.16], [0, 0.02, 0.06, 0.13], [0, 0.08, 0.16, 0.12]], sides: 9, color: WM.stoneDeep, mat: 'stone' },
  // old man's skull made of sand: heavy brow, hollow cheeks, no mouth
  { shape: 'loft', bone: 'head', path: [[0, -0.2, 0.08, 0.075, 0.08], [0, -0.1, 0.09, 0.14, 0.14], [0, 0.02, 0.05, 0.185, 0.2], [0, 0.16, 0.02, 0.215, 0.235], [0, 0.27, -0.03, 0.19, 0.21], [0, 0.325, -0.05, 0.13, 0.15], [0, 0.343, -0.055, 0.05, 0.06]], sides: 12, subdiv: 0, color: WM.stoneLight, mat: 'stone', noise: [0.012, 6, 3] },
  { shape: 'loft', bone: 'head', path: [[-0.2, 0.12, 0.13, 0.02], [-0.09, 0.155, 0.24, 0.042], [0, 0.135, 0.26, 0.032], [0.09, 0.155, 0.24, 0.042], [0.2, 0.12, 0.13, 0.02]], sides: 6, subdiv: 0, color: WM.stone, mat: 'stone' },
  { shape: 'loft', bone: 'head', path: [[0, 0.13, 0.25, 0.024], [0, 0.03, 0.31, 0.036], [0, -0.02, 0.28, 0.026]], sides: 6, color: WM.stoneLight, mat: 'stone' },
  // the glasses: round, too large, turquoise; the left one has a crack and a chip
  ...[1, -1].flatMap((s): PartDef[] => [
    { shape: 'torus', bone: 'head', r: 0.112, tube: 0.023, segs: 13, sides: 3, pos: [s * 0.122, 0.055, 0.285], rot: [84, 0, s * -12], color: WM.gold, mat: 'metal', arc: s > 0 ? 312 : 360 },
    { shape: 'cyl', bone: 'head', r: 0.104, h: 0.022, sides: 13, pos: [s * 0.122, 0.055, 0.28], rot: [84, 0, s * -12], color: 'accent', emissive: 1 },
    { shape: 'loft', bone: 'head', path: [[s * 0.225, 0.065, 0.24, 0.014], [s * 0.24, 0.07, 0.06, 0.012], [s * 0.22, 0.03, -0.06, 0.012]], sides: 4, subdiv: 0, color: WM.gold, mat: 'metal' },
  ]),
  { shape: 'loft', bone: 'head', path: [[-0.02, 0.07, 0.3, 0.016], [0, 0.09, 0.31, 0.016], [0.02, 0.07, 0.3, 0.016]], sides: 4, subdiv: 0, color: WM.gold, mat: 'metal' },
  ...[[[0.06, 0.13], [0.11, 0.06], [0.16, 0.08], [0.2, 0.0]], [[0.11, 0.06], [0.1, -0.03]]].map((p): PartDef => ({ shape: 'loft', bone: 'head', path: p.map(([x, y]) => [x as number, y as number, 0.304 - (x as number) * 0.08, 0.007] as [number, number, number, number]), sides: 3, subdiv: 0, color: WM.void, mat: 'leather' })),
  // beard and hair of paper strips
  tufts('head', [0, -0.1, 0.12], 0.13, 0.12, [{ y: 0, n: 13, len: 0.5, droop: 74, w: 0.13 }, { y: -0.05, k: 0.7, n: 9, len: 0.62, droop: 80, w: 0.12 }], { color: WM.paper, mat: 'cloth', seed: 5, arc: [-88, 88], vary: 0.3 }),
  tufts('head', [0, 0.2, -0.05], 0.18, 0.18, [{ y: 0, n: 12, len: 0.42, droop: 58, w: 0.13 }, { y: 0.09, k: 0.7, n: 8, len: 0.36, droop: 42, w: 0.13 }], { color: WM.paperDark, mat: 'cloth', seed: 7, arc: [72, 288], vary: 0.3 }),
];
const armParts = (): PartDef[] => [
  // shoulder: a stack of shelf boards
  ...[0, 1, 2].map((i): PartDef => ({ shape: 'box', bone: 'upperarm_L', size: [0.42 - i * 0.05, 0.06, 0.44 - i * 0.04], pos: [-0.02 + i * 0.035, 0.13 - i * 0.09, 0], rot: [0, i * 13 - 8, -12 - i * 6], color: i === 1 ? WM.stoneDark : WM.ink, mat: 'wood', mirror: true })),
  ...scroll('upperarm_L', 0.46, 0.055, [0.02, 0.2, 0.06], [0, 60, 8], WM.paper), ...scroll('upperarm_R', 0.4, 0.06, [-0.02, 0.2, -0.04], [0, 110, -8], WM.paperDark),
  // long bones of dark timber wrapped in sand, cuffs of brass
  { shape: 'loft', bone: 'upperarm_L', path: [[0, 0.04, 0, 0.13], [0, -0.3, 0, 0.1], [0, -0.7, 0.01, 0.075], [0, -0.98, 0, 0.09], [0, -1.24, 0, 0.12], [0, -1.6, 0.01, 0.085], [0, -1.98, 0, 0.07]], bones: ['upperarm_L', 'upperarm_L', 'upperarm_L', 'forearm_L', 'forearm_L', 'forearm_L', 'forearm_L'], sides: 7, subdiv: 0, noise: [0.012, 5, 7], color: WM.stoneDark, mat: 'stone', mirror: true },
  ...[-0.24, -0.62].map((y): PartDef => ({ shape: 'torus', bone: 'upperarm_L', r: 0.105 + y * 0.03, tube: 0.026, segs: 7, sides: 3, pos: [0, y, 0], color: WM.gold, mat: 'metal', mirror: true })),
  { shape: 'loft', bone: 'forearm_L', path: [[0, 0.13, 0, 0.05], [0, 0.06, 0, 0.125], [0, -0.06, 0, 0.125], [0, -0.13, 0, 0.05]], sides: 6, subdiv: 0, color: WM.stoneLight, mat: 'stone', mirror: true },
  // bundle of cases strapped to the forearm
  ...[0, 72, 144, 216, 288].map((a, i): PartDef => ({ shape: 'cyl', bone: 'forearm_L', r: 0.046, h: 0.44 + (i % 2) * 0.09, sides: 5, pos: [Math.sin((a * Math.PI) / 180) * 0.115, -0.34, Math.cos((a * Math.PI) / 180) * 0.115], color: i % 2 === 0 ? WM.leather : WM.stone, mat: 'wood', mirror: true })),
  ...[-0.2, -0.48].map((y): PartDef => ({ shape: 'torus', bone: 'forearm_L', r: 0.158, tube: 0.02, segs: 8, sides: 3, pos: [0, y, 0], color: WM.brassLight, mat: 'metal', mirror: true })),
  { shape: 'torus', bone: 'forearm_L', r: 0.085, tube: 0.03, segs: 7, sides: 3, pos: [0, -0.94, 0], color: WM.gold, mat: 'metal', mirror: true },
  // hand: palm of a tablet, five thin fingers that once turned pages
  { shape: 'loft', bone: 'hand_L', path: [[0, 0.04, 0, 0.08, 0.06], [0, -0.1, 0.02, 0.15, 0.06], [0, -0.22, 0.03, 0.15, 0.05]], side: [1, 0, 0], sides: 6, subdiv: 0, color: WM.stoneLight, mat: 'stone', mirror: true },
  ...[-0.12, -0.04, 0.045, 0.125].map((x, i): PartDef => ({ shape: 'loft', bone: 'hand_L', path: [[x, -0.2, 0.03, 0.036], [x * 1.25, -0.36, 0.09, 0.03], [x * 1.4, -0.5 + Math.abs(i - 1.5) * 0.03, 0.06, 0.024], [x * 1.45, -0.62 + Math.abs(i - 1.5) * 0.04, -0.03, 0.008]], sides: 3, subdiv: 0, color: WM.stoneLight, mat: 'bone', mirror: true })),
  { shape: 'loft', bone: 'hand_L', path: [[-0.12, -0.06, 0.04, 0.04], [-0.24, -0.16, 0.1, 0.032], [-0.27, -0.3, 0.11, 0.01]], sides: 5, subdiv: 0, color: WM.stoneLight, mat: 'bone', mirror: true },
];

// ── the maw in the floor ───────────────────────────────────────────────────────────────────────────────────

const crater = (): PartDef[] => [
  { shape: 'lathe', bone: 'thigh_R', profile: [[1.26, -0.5], [1.12, -0.36], [0.96, -0.38], [0.74, -0.5]], sides: 20, subdiv: 0, lobes: 10, lobeDepth: 0.05, color: WM.stoneDark, mat: 'stone', smooth: 30 },
  ...radial(tine('thigh_R', [[0, -0.46, 0.06], [0, -0.14, 0.12], [0, 0.12, -0.02], [0, 0.22, -0.24]], 0.14, { color: WM.stoneLight, mat: 'stone', sides: 4, subdiv: 0 }), 11, 1.02),
  ...radial(tine('thigh_R', [[0, -0.46, 0.04], [0, -0.2, 0.06], [0, -0.04, -0.12]], 0.1, { color: WM.stone, mat: 'stone', sides: 4, subdiv: 0 }), 7, 0.8, { startDeg: 18 }),
  { shape: 'torus', bone: 'thigh_R', r: 0.88, tube: 0.035, segs: 16, sides: 3, pos: [0, -0.42, 0], color: 'accent', emissive: 0.8 },
];

export const sandverschlinger: ModelRecipe = {
  archetype: 'heavy',
  proportions: DEVOURER,
  palette: { ...VW_PALETTE, base: WM.stone, secondary: WM.paper, dark: WM.stoneDeep },
  scale: 0.98,
  glow: 1.7,
  // camera framing: the maw rears above the shoulders of the archivist
  height: 2.3,
  shadowRadius: 0.95,
  anim: { set: 'vw_sv_archiv', phases: ['vw_sv_wurm', 'vw_sv_archiv', 'vw_sv_strudel'], walkSpeed: 0.8, runSpeed: 2, lean: 0, tempo: 1, idleScale: 0.5 },
  spinners: [
    { name: 'mawA', bone: 'foot_L', pos: [0, 0.2, 0.42], spin: 46, tilt: [78, 0] },
    { name: 'mawB', bone: 'foot_L', pos: [0, 0.2, 0.42], spin: -62, tilt: [78, 0] },
  ],
  chains: [
    { name: 'trunk', bone: 'thigh_L', pos: [0, -0.16, -0.36], dir: [0, 0, -1], segments: 6, segLen: 0.46, stiffness: 20, damping: 5, drag: 1.2, sway: 9 },
    { name: 'strip', bone: 'chest', pos: [-0.3, 0.3, -0.26], dir: [-0.3, -1, -0.5], segments: 5, segLen: 0.22, stiffness: 18, damping: 4.6, drag: 1.4, sway: 7, hang: 0.5 },
    { name: 'strip2', bone: 'chest', pos: [0.26, 0.1, -0.3], dir: [0.3, -1, -0.5], segments: 5, segLen: 0.2, stiffness: 18, damping: 4.6, drag: 1.4, sway: 8, hang: 0.5 },
  ],
  parts: [
    ...worm(), ...torsoParts(), ...headParts(), ...armParts(), ...crater(),
    ring('chest', [0, 0.36, 0.05], 0.27, 0.045, [10, 0, 0], WM.brass, 14),
    { shape: 'ribbon', bone: '', chain: 'strip', width: 0.2, width2: 0.26, cols: 4, folds: 0.6, foldDepth: 0.03, jag: 0.4, color: WM.paper },
    { shape: 'ribbon', bone: '', chain: 'strip2', width: 0.16, width2: 0.2, cols: 4, folds: 0.6, foldDepth: 0.03, jag: 0.4, color: WM.paperDark },
    sheet('chest', (u, v) => [-0.5 + u * 0.2, 0.34 - v * 0.44, 0.3 + v * 0.08 + Math.sin(v * 5 + u) * 0.03], 2, 4, WM.paper),
  ],
  portrait: { yaw: 14, center: 0.76, zoom: 0.8 },
};
