/**
 * vr_mb_gezeitenwaechter — the lock itself got up. Its body is the sluice wheel, still turning; a bell for a head with
 * one eye of sunglass; two arms to strike and two that never let go of their valves; a squat tripod; on its back the
 * pressure of the whole canal. 6.3 m in the arena.
 */
import { arm, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions, Vec3Tuple } from '../../types';
import { barnacles, coral, pipe, ring, VM, VR_PALETTE, wheel } from './shared';

export const KEEPER: Proportions = { hipY: 1.0, hipW: 0.42, spineY: 1.12, chestY: 1.5, chestZ: 0.0, neckY: 2.12, headY: 2.2, headZ: 0.12, shoulderW: 0.72, shoulderY: 1.98, upperArm: 0.62, foreArm: 0.64, thigh: 0.44, shin: 0.42 };

const piston = (bone: string, a: Vec3Tuple, b: Vec3Tuple, r: number, mirror = false): PartDef[] => {
  const m: Vec3Tuple = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  return [
    { shape: 'loft', bone, path: [[...a, r], [...m, r]], sides: 6, subdiv: 0, capStart: 'none', capEnd: 'flat', color: VM.bronzeDark, mat: 'metal', mirror },
    { shape: 'loft', bone, path: [[...m, r * 0.55], [...b, r * 0.55]], sides: 5, subdiv: 0, capStart: 'none', capEnd: 'flat', color: VM.bronzeLight, mat: 'metal', gloss: 0.7, mirror },
  ];
};
/** Pressure valve standing on the back: pipe stub, bonnet, handwheel. */
const valve = (at: Vec3Tuple, rot: Vec3Tuple, s: number): PartDef[] => [
  { shape: 'lathe', bone: 'chest', profile: [[0.07 * s, 0], [0.075 * s, 0.11 * s], [0.125 * s, 0.17 * s], [0.03 * s, 0.25 * s], [0.03 * s, 0.36 * s]], sides: 5, pos: at, rot, color: VM.rust, mat: 'metal' },
  { shape: 'torus', bone: 'chest', r: 0.13 * s, tube: 0.026 * s, segs: 8, sides: 3, pos: off(at, rot, 0.36 * s), rot, color: VM.verdiLight, mat: 'metal' },
  { shape: 'box', bone: 'chest', size: [0.24 * s, 0.022 * s, 0.03 * s], pos: off(at, rot, 0.36 * s), rot, color: VM.verdiLight, mat: 'metal' },
];
function off(p: Vec3Tuple, rot: Vec3Tuple, d: number): Vec3Tuple {
  const x = (rot[0] * Math.PI) / 180;
  const z = (rot[2] * Math.PI) / 180;
  // +Y rotated by X, then by Z
  const y1 = Math.cos(x);
  const z1 = Math.sin(x);
  return [p[0] - Math.sin(z) * y1 * d, p[1] + Math.cos(z) * y1 * d, p[2] + z1 * d];
}

/** One leg of the tripod: riveted knee, splayed foot. */
const foot = (bone: string, x: number, z: number, mirror: boolean): PartDef[] => [
  { shape: 'lathe', bone, profile: [[0.26, -0.13], [0.24, -0.06], [0.11, 0.08]], sides: 9, pos: [x, 0, z], color: VM.verdiDark, mat: 'metal', mirror },
  ...[0, 120, 240].map((a): PartDef => ({ shape: 'extrude', bone, outline: [[-0.07, 0], [0.07, 0], [0.05, 0.17], [-0.05, 0.17]], depth: 0.06, bevel: 0, pos: [x + Math.sin(a / 57.3) * 0.17, -0.09, z + Math.cos(a / 57.3) * 0.17], rot: [90, 0, -a + 180], color: VM.bronze, mat: 'metal', mirror })),
];

export const gezeitenwaechter: ModelRecipe = {
  archetype: 'construct',
  proportions: KEEPER,
  palette: { ...VR_PALETTE, accent: VM.sunglass },
  scale: 1.0,
  glow: 1.55,
  height: 2.9,
  shadowRadius: 1.15,
  anim: { set: 'vr_waechter', walkSpeed: 0.7, runSpeed: 2.2, lean: 2, tempo: 0.8, idleScale: 0.8 },
  chains: [
    // the lower pair of arms rides on springs: it lags behind everything the body does
    { name: 'low_L', bone: 'spine', pos: [0.5, 0.16, 0.12], dir: [0.62, -0.28, 0.5], segments: 2, segLen: 0.42, stiffness: 95, damping: 9, drag: 0.7, sway: 2.5 },
    { name: 'low_R', bone: 'spine', pos: [-0.5, 0.1, 0.12], dir: [-0.66, -0.34, 0.46], segments: 2, segLen: 0.42, stiffness: 95, damping: 9, drag: 0.7, sway: 2.5 },
    { name: 'kette', bone: 'chest', pos: [0.42, 0.42, -0.42], dir: [0.1, -1, -0.12], segments: 6, segLen: 0.17, stiffness: 14, damping: 3, drag: 1.2, sway: 2, hang: 0.9 },
    { name: 'weed', bone: 'chest', pos: [-0.36, 0.42, 0.24], dir: [-0.1, -1, 0.1], segments: 4, segLen: 0.24, stiffness: 22, damping: 5, drag: 1.2, sway: 4, hang: 0.7 },
  ],
  spinners: [
    { name: 'wheel', bone: 'chest', pos: [0, -0.06, 0.46], spin: 14, tilt: [72, 0] },
    { name: 'gear', bone: 'chest', pos: [0.46, -0.5, 0.3], spin: -31, tilt: [90, 0] },
    { name: 'ventil_L', bone: 'low_L_1', pos: [0.28, -0.16, 0.24], spin: 40, tilt: [50, -40] },
    { name: 'ventil_R', bone: 'low_R_1', pos: [-0.28, -0.18, 0.22], spin: -34, tilt: [50, 40] },
  ],
  parts: [
    // boiler behind the wheel
    { shape: 'loft', bone: 'chest', path: [[0, -0.62, -0.06, 0.3, 0.24], [0, -0.4, -0.1, 0.42, 0.33], [0, 0.0, -0.12, 0.5, 0.38], [0, 0.36, -0.1, 0.46, 0.34], [0, 0.62, -0.02, 0.24, 0.2]], sides: 12, subdiv: 1, power: 2.3, color: VM.bronze, mat: 'metal', gloss: 0.3 },
    ...[-0.34, 0.02, 0.36].map((y, i): PartDef => ({ shape: 'torus', bone: 'chest', r: [0.46, 0.515, 0.48][i]!, tube: 0.034, segs: 13, sides: 3, scale: [1, 1, 0.76], pos: [0, y, -0.11], color: VM.verdiDark, mat: 'metal' })),
    // yoke that carries the wheel: two cheeks and an arch
    { shape: 'loft', bone: 'chest', path: [[0.62, -0.42, 0.1, 0.09, 0.13], [0.74, -0.05, 0.1, 0.1, 0.14], [0.7, 0.36, 0.06, 0.13, 0.16], [0.42, 0.62, 0.02, 0.13, 0.17], [0, 0.7, 0.02, 0.15, 0.19], [-0.42, 0.62, 0.02, 0.13, 0.17], [-0.7, 0.36, 0.06, 0.13, 0.16], [-0.74, -0.05, 0.1, 0.1, 0.14], [-0.62, -0.42, 0.1, 0.09, 0.13]], sides: 6, subdiv: 1, power: 3.4, color: 'base', mat: 'metal', gloss: 0.35 },
    ...[0.36, 0.62].map((x, i): PartDef => ({ shape: 'cyl', bone: 'chest', r: 0.045, h: 0.05, sides: 6, pos: [x, i === 0 ? 0.66 : 0.44, 0.18], rot: [90, 0, 0], color: VM.bronzeLight, mat: 'metal', mirror: true })),
    // the sluice wheel: his torso
    ...wheel('wheel', 0.72, { spokes: 7, tube: 0.07, hub: 0.17, color: VM.verdiLight, knobs: true, segs: 22 }),
    { shape: 'torus', bone: 'wheel', r: 0.36, tube: 0.034, segs: 16, sides: 3, color: VM.bronze, mat: 'metal' },
    { shape: 'lathe', bone: 'wheel', profile: [[0.15, 0.06], [0.13, 0.14], [0.05, 0.18], [0.0, 0.18]], sides: 8, color: VM.bronzeLight, mat: 'metal' },
    ...wheel('gear', 0.2, { spokes: 4, tube: 0.034, hub: 0.07, color: VM.rust, segs: 12 }),
    // head: a bronze bell, one great eye in it
    { shape: 'lathe', bone: 'head', profile: [[0.42, -0.16], [0.38, -0.08], [0.3, 0.06], [0.272, 0.3], [0.24, 0.43], [0.15, 0.52], [0.04, 0.55]], sides: 15, subdiv: 0, color: 'base', mat: 'metal', gloss: 0.4 },
    { shape: 'lathe', bone: 'head', profile: [[0.4, -0.15], [0.28, 0.0], [0.2, 0.05], [0, 0.06]].reverse() as [number, number][], sides: 14, color: VM.void, mat: 'metal' },
    ring('head', [0, -0.15, 0], 0.41, 0.034, [0, 0, 0], VM.bronzeLight, 18),
    ring('head', [0, 0.06, 0], 0.325, 0.02, [0, 0, 0], VM.bronzeLight, 16),
    ring('head', [0, 0.4, 0], 0.268, 0.02, [0, 0, 0], VM.bronzeLight, 18),
    { shape: 'loft', bone: 'head', path: [[-0.09, 0.53, 0, 0.035], [-0.1, 0.65, 0, 0.034], [0, 0.71, 0, 0.034], [0.1, 0.65, 0, 0.034], [0.09, 0.53, 0, 0.035]], sides: 5, subdiv: 1, color: VM.bronzeLight, mat: 'metal' },
    ring('head', [0, 0.2, 0.29], 0.15, 0.04, [82, 0, 0], VM.bronze, 16),
    { shape: 'sphere', bone: 'head', r: 0.135, detail: 1, squash: [1, 1, 0.6], pos: [0, 0.2, 0.31], color: 'accent', emissive: 1 },
    { shape: 'extrude', bone: 'head', outline: [[-0.018, -0.12], [0.018, -0.12], [0.024, 0], [0.018, 0.12], [-0.018, 0.12], [-0.024, 0]], depth: 0.03, pos: [0, 0.2, 0.394], color: VM.void, smooth: 0 },
    // heavy lid, a third shut
    { shape: 'shell', bone: 'head', r: [0.17, 0.17, 0.14], az: [-90, 90], pol: [0, 52], thickness: 0.02, segs: [6, 2], pos: [0, 0.21, 0.27], rot: [-8, 0, 0], color: VM.verdiDark, mat: 'metal' },
    { shape: 'loft', bone: 'head', path: [[0.02, 0.02, 0, 0.02], [0.03, -0.18, 0.02, 0.028], [0.03, -0.24, 0.02, 0.06], [0.03, -0.31, 0.02, 0.03]], sides: 7, subdiv: 0, color: VM.bronzeDark, mat: 'metal' },
    // collar pipes from the boiler to the bell
    pipe('chest', [[0.2, 0.5, -0.24], [0.3, 0.86, -0.22], [0.2, 0.98, -0.12], [0.12, 0.92, 0.0]], 0.05, VM.rust, 6),
    pipe('chest', [[-0.22, 0.46, -0.24], [-0.36, 0.76, -0.26], [-0.28, 0.92, -0.14], [-0.14, 0.9, -0.02]], 0.044, VM.verdiDark, 5),
    // back: valves and organ pipes under pressure
    ...valve([0.0, 0.1, -0.44], [-84, 0, 0], 1.3), ...valve([0.26, 0.36, -0.36], [-60, 0, -14], 1.0), ...valve([-0.28, 0.3, -0.36], [-66, 0, 16], 1.0), ...valve([0.24, -0.24, -0.38], [-92, 0, -8], 0.95),
    { ...pipe('chest', [[0.34, -0.5, -0.24], [0.42, -0.2, -0.42], [0.38, 0.3, -0.44], [0.4, 0.92, -0.38]], 0.06, VM.bronzeDark, 5), subdiv: 0 } as PartDef,
    { ...pipe('chest', [[-0.32, -0.5, -0.24], [-0.42, -0.1, -0.42], [-0.44, 0.3, -0.42], [-0.46, 0.68, -0.36]], 0.055, VM.rust, 5), subdiv: 0 } as PartDef,
    { ...pipe('chest', [[-0.18, -0.54, -0.24], [-0.24, 0.0, -0.46], [-0.2, 0.5, -0.4], [-0.2, 0.84, -0.36]], 0.046, VM.bronzeDark, 5), subdiv: 0 } as PartDef,
    ...([[0.4, 0.92, -0.38, 0.06], [-0.46, 0.68, -0.36, 0.055], [-0.2, 0.84, -0.36, 0.046]] as const).map(([x, y, z, r]): PartDef => ({ shape: 'lathe', bone: 'chest', profile: [[r, -0.02], [r * 1.7, 0.06], [r * 1.6, 0.08], [r * 0.6, 0.05]], sides: 8, pos: [x, y, z], color: VM.verdiLight, mat: 'metal' })),
    // upper arms: hydraulic, ending in a sluice hammer on the right and a claw of three on the left
    { shape: 'lathe', bone: 'upperarm_L', profile: [[0.12, -0.16], [0.25, -0.07], [0.25, 0.1], [0.1, 0.18]], sides: 11, subdiv: 0, rot: [0, 0, -18], color: 'base', mat: 'metal', gloss: 0.35, mirror: true },
    ring('upperarm_L', [0, 0.02, 0], 0.27, 0.03, [0, 0, -18], VM.bronzeLight, 16), ring('upperarm_R', [0, 0.02, 0], 0.27, 0.03, [0, 0, 18], VM.bronzeLight, 16),
    { ...arm(0.62, 0.5, [0.13, 0.12, 0.1, 0.15, 0.12], { color: VM.bronze, mat: 'metal', sides: 6 }), capStart: 'none' } as PartDef,
    ...piston('upperarm_L', [0.1, -0.1, 0.1], [0.09, -0.58, 0.1], 0.05, true),
    { shape: 'cyl', bone: 'forearm_L', r: 0.13, h: 0.3, sides: 10, pos: [0, 0, 0], rot: [0, 0, 90], color: VM.verdiDark, mat: 'metal', mirror: true },
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.11, -0.5], [0.18, -0.42], [0.19, -0.2], [0.13, -0.12]], sides: 10, color: 'base', mat: 'metal', mirror: true },
    // hammer: a wedge gate on the wrist
    { shape: 'loft', bone: 'hand_R', path: [[0, 0.12, 0, 0.16, 0.14], [0, 0.0, 0.02, 0.27, 0.2], [0, -0.26, 0.03, 0.3, 0.22], [0, -0.38, 0.03, 0.24, 0.19]], sides: 8, subdiv: 0, capStart: 'flat', capEnd: 'flat', power: 5, color: VM.verdiDark, mat: 'metal' },
    ...[-0.04, -0.2].map((y): PartDef => ({ shape: 'loft', bone: 'hand_R', path: [[-0.29, y, 0.03, 0.03, 0.235], [0.29, y, 0.03, 0.03, 0.235]], side: [0, 1, 0], sides: 6, subdiv: 0, power: 5, color: VM.bronzeLight, mat: 'metal' })),
    ...[-30, 90, 210].flatMap((a): PartDef[] => {
      const s = Math.sin(a / 57.3);
      const c = Math.cos(a / 57.3);
      return [{ shape: 'loft', bone: 'hand_L', path: [[s * 0.08, 0.04, c * 0.08, 0.07], [s * 0.23, -0.12, c * 0.23, 0.065], [s * 0.21, -0.3, c * 0.21, 0.05], [s * 0.07, -0.44, c * 0.07, 0.02]], sides: 5, subdiv: 0, capStart: 'none', color: a === 90 ? VM.rust : VM.verdiLight, mat: 'metal' }];
    }),
    // lower arms with their valve wheels
    ...(['L', 'R'] as const).flatMap((k): PartDef[] => {
      const s = k === 'L' ? 1 : -1;
      return [
        { shape: 'loft', bone: `low_${k}_0`, path: [[-s * 0.1, 0.02, -0.06, 0.1], [s * 0.14, -0.05, 0.12, 0.085], [s * 0.31, -0.14, 0.25, 0.1], [s * 0.47, -0.2, 0.36, 0.075]], bones: [`low_${k}_0`, `low_${k}_0`, `low_${k}_1`, `low_${k}_1`], sides: 7, subdiv: 0, color: VM.bronzeDark, mat: 'metal' },
        ring(`low_${k}_1`, [0, 0, 0], 0.105, 0.03, [30, 0, -s * 60], VM.verdiLight, 10),
        ...wheel(`ventil_${k}`, 0.25, { spokes: 5, tube: 0.034, hub: 0.06, color: k === 'L' ? VM.rust : VM.verdi, segs: 14 }),
      ];
    }),
    { shape: 'chain', bone: '', chain: 'kette', link: { shape: 'torus', bone: '', r: 0.066, tube: 0.022, segs: 7, sides: 3, pos: [0, -0.07, 0], rot: [90, 45, 0], color: VM.bronze, mat: 'metal' } },
    { shape: 'ribbon', bone: '', chain: 'weed', width: 0.26, width2: 0.1, cols: 6, folds: 2, foldDepth: 0.05, jag: 1, color: VM.kelp, mat: 'foliage' },
    tufts('chest', [-0.4, 0.62, 0.02], 0.16, 0.18, [{ y: 0, n: 9, len: 0.36, droop: 62, w: 0.2 }], { color: VM.kelpDark, mat: 'foliage', seed: 4 }),
    ...coral('chest', [-0.6, 0.48, -0.06], 0.42, [-0.4, -0.3], 6, { r: 0.05, twigs: 3 }),
    ...barnacles('head', [0, 0.1, 0], [0.32, 0.36, 0.32], 6, 7, [120, 300], [-20, 60], 0.05),
    ...barnacles('chest', [0, 0.1, 0.0], [0.72, 0.62, 0.16], 5, 9, [60, 100], [-20, 60], 0.055),
    // pelvis and tripod
    { shape: 'loft', bone: 'hips', path: [[0, -0.16, 0, 0.3, 0.26], [0, 0.0, 0, 0.42, 0.34], [0, 0.14, 0, 0.36, 0.3]], sides: 10, subdiv: 0, power: 3, color: VM.verdiDark, mat: 'metal' },
    ring('hips', [0, 0.02, 0], 0.42, 0.045, [0, 0, 0], VM.bronzeLight, 18),
    { shape: 'loft', bone: 'thigh_L', path: [[0, 0.06, 0.04, 0.16, 0.16], [0.1, -0.16, 0.12, 0.15, 0.15], [0.12, -0.42, 0.14, 0.13, 0.13], [0.08, -0.6, 0.08, 0.17, 0.17], [0.07, -0.82, 0.07, 0.11, 0.11]], bones: ['thigh_L', 'thigh_L', 'shin_L', 'shin_L', 'shin_L'], sides: 8, subdiv: 0, capStart: 'flat', capEnd: 'none', power: 2.6, color: 'base', mat: 'metal', mirror: true },
    { shape: 'lathe', bone: 'shin_L', profile: [[0.19, -0.05], [0.19, 0.05]], sides: 9, pos: [0.12, 0.02, 0.14], rot: [0, 0, 90], color: VM.bronzeLight, mat: 'metal', mirror: true },
    ...piston('thigh_L', [0.02, 0.0, 0.2], [0.1, -0.4, 0.26], 0.05, true),
    ...foot('foot_L', 0.07, 0.07, true),
    // third leg, behind: a fixed strut that is dragged along
    { shape: 'loft', bone: 'hips', path: [[0, 0.02, -0.26, 0.15, 0.15], [0, -0.2, -0.52, 0.14, 0.14], [0, -0.5, -0.66, 0.15, 0.15], [0, -0.86, -0.72, 0.1, 0.1]], sides: 8, subdiv: 0, power: 2.6, color: 'base', mat: 'metal' },
    ...foot('hips', 0, -0.72, false).map((p): PartDef => ({ ...p, pos: [p.pos![0], p.pos![1] - 0.87, p.pos![2]] })),
  ],
  portrait: { yaw: -18, center: 0.66, zoom: 1.0 },
};
