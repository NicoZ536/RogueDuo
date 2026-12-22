/** fi_gebeinriese — giant of remains: a mountain leaning to its right, where the arm is a club of skulls that drags on the ground. */
import { boot, leg, tine, torso } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { FI_PALETTE, FM, band, claws, femur, ribs, rng, skull } from './shared';

export const GIANT: Proportions = { hipY: 0.76, hipZ: -0.02, hipW: 0.21, spineY: 0.94, chestY: 1.2, chestZ: 0.05, neckY: 1.44, headY: 1.44, headZ: 0.27, shoulderW: 0.48, shoulderY: 1.4, upperArm: 0.42, foreArm: 0.42, thigh: 0.35, shin: 0.32 };

/** The club: skulls grown over a forearm, thickest at the fist. Hangs down −Y from the elbow. */
function club(): PartDef[] {
  const r = rng(11);
  const out: PartDef[] = [
    { shape: 'loft', bone: 'forearm_R', path: [[0, 0.06, 0, 0.12], [0, -0.16, 0.0, 0.15], [0, -0.42, 0.02, 0.2]], sides: 7, subdiv: 0, color: FM.boneDark, mat: 'bone' },
    { shape: 'loft', bone: 'hand_R', path: [[0, 0.1, 0.0, 0.2], [0, -0.12, 0.03, 0.25], [0, -0.34, 0.04, 0.2], [0, -0.44, 0.04, 0.1]], sides: 8, subdiv: 0, color: FM.boneDark, mat: 'bone' },
  ];
  const put = (bone: string, a: number, y: number, rad: number, s: number, lit: boolean): void => {
    const deg = (a * 180) / Math.PI;
    out.push(...skull(bone, [Math.sin(a) * rad, y, 0.03 + Math.cos(a) * rad], s, [(r() - 0.5) * 36, deg, (r() - 0.5) * 50], { lit, sides: 5, color: r() < 0.35 ? FM.boneMid : 'bone' }));
  };
  for (let i = 0; i < 5; i++) put('hand_R', i * 1.257 + 0.3, -0.24 + (i % 2) * 0.05, 0.22, 0.25, i % 3 !== 2);
  for (let i = 0; i < 4; i++) put('hand_R', i * 1.571 + 0.9, 0.0 + (i % 2) * 0.06, 0.2, 0.25, i % 3 === 0);
  put('hand_R', 0.2, -0.42, 0.07, 0.25, true);
  for (let i = 0; i < 1; i++) put('forearm_R', i * 2.6 + 0.6, -0.14 - (i % 2) * 0.1, 0.12, 0.19, i === 0);
  for (const [a, y] of [[0.9, -0.3], [2.9, -0.2], [4.6, -0.36], [5.8, -0.05]] as const) {
    const s = Math.sin(a);
    const c = Math.cos(a);
    out.push(tine('hand_R', [[s * 0.2, y, c * 0.2], [s * 0.34, y - 0.02, c * 0.34], [s * 0.45, y + 0.06, c * 0.45]], 0.036, { sides: 4, subdiv: 0 }));
  }
  return out;
}

const hump: PartDef[] = [
  // back: a rampart of long bones and skulls, open joints glow between them
  { shape: 'sphere', bone: 'chest', r: 0.36, detail: 1, squash: [1.2, 0.92, 0.72], pos: [-0.04, 0.13, -0.12], color: FM.boneDark, mat: 'bone' },
  ...skull('chest', [-0.26, 0.36, -0.12], 0.27, [-34, -40, 14], { lit: true, sides: 6 }),
  ...skull('chest', [0.02, 0.44, -0.18], 0.25, [-40, 6, -8], { sides: 6 }),
  ...skull('chest', [0.24, 0.32, -0.16], 0.22, [-36, 44, 0], { lit: true, sides: 6, color: FM.boneMid }),
  ...skull('chest', [-0.06, 0.22, -0.36], 0.24, [-10, 184, 0], { sides: 6, color: FM.boneMid }),
  femur('chest', [-0.44, 0.06, -0.24], [0.3, 0.32, -0.32], 0.036),
  femur('chest', [0.38, 0.0, -0.22], [-0.2, 0.42, -0.34], 0.034, { color: FM.boneMid }),
  tine('chest', [[-0.3, 0.38, -0.2], [-0.42, 0.62, -0.28], [-0.4, 0.82, -0.38]], 0.05, { sides: 5 }),
  tine('chest', [[-0.08, 0.46, -0.24], [-0.1, 0.66, -0.36], [-0.04, 0.8, -0.5]], 0.042, { sides: 5 }),
  tine('chest', [[0.18, 0.38, -0.24], [0.26, 0.52, -0.36], [0.32, 0.62, -0.5]], 0.036, { sides: 5 }),
  { shape: 'sphere', bone: 'spine', r: 0.1, detail: 0, pos: [0.04, 0.02, -0.18], color: 'accent', emissive: 0.8 },
];

export const gebeinriese: ModelRecipe = {
  archetype: 'heavy',
  proportions: GIANT,
  palette: FI_PALETTE,
  height: 1.95,
  scale: 0.98,
  glow: 1.7,
  shadowRadius: 0.82,
  anim: { set: 'fi_riese', walkSpeed: 0.8, runSpeed: 2.6, lean: 4, tempo: 0.8 },
  chains: [{ name: 'rag', bone: 'hips', pos: [0.02, 0.0, 0.2], dir: [0, -1, 0.05], segments: 2, segLen: 0.24, stiffness: 40, damping: 7, drag: 0.8, sway: 2, hang: 0.7 }, { name: 'ragb', bone: 'hips', pos: [0, 0.0, -0.2], dir: [0, -1, -0.05], segments: 2, segLen: 0.26, stiffness: 40, damping: 7, drag: 0.8, sway: 2, hang: 0.7 }],
  parts: [
    torso([[0, -0.12, -0.02, 0.24, 0.2], [0, 0.1, 0.0, 0.2, 0.18], [0, 0.34, 0.02, 0.32, 0.25], [0, 0.58, 0.05, 0.42, 0.28], [0, 0.72, 0.1, 0.22, 0.18]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: FM.boneOld, mat: 'bone', sides: 8 }),
    ...ribs('chest', 3, 0.1, 0.13, 0.42, 0.31, 0.045, { z: 0.02, gap: 0.3, sides: 5 }),
    { shape: 'sphere', bone: 'chest', r: 0.13, detail: 1, pos: [0, -0.05, 0.2], squash: [0.9, 1.3, 0.5], color: 'accent', emissive: 0.7 },
    // pelvis of three that were once one each
    { shape: 'loft', bone: 'hips', path: [[0.02, 0.06, 0.18, 0.06, 0.05], [0.2, 0.02, 0.12, 0.11, 0.06], [0.27, 0.0, -0.05, 0.1, 0.07], [0.1, 0.06, -0.2, 0.08, 0.06]], sides: 6, subdiv: 0, color: 'bone', mat: 'bone', mirror: true },
    band('hips', [0, 0.1, 0], 0.24, 0.034, [0, 0, 0], FM.goldDark, 12),
    { shape: 'ribbon', bone: '', chain: 'rag', width: 0.3, width2: 0.26, cols: 4, folds: 1, foldDepth: 0.03, jag: 0.9, color: 'secondary' },
    { shape: 'ribbon', bone: '', chain: 'ragb', width: 0.34, width2: 0.3, cols: 4, folds: 1, foldDepth: 0.03, jag: 0.9, color: 'base' },
    ...hump,
    // small head sunk between the shoulders, a jaw too big for it
    ...skull('head', [0, 0.03, 0.03], 0.32, [10, 0, 0], { lit: true }),
    { shape: 'loft', bone: 'head', path: [[0.13, -0.02, 0.02, 0.035], [0.12, -0.17, 0.08, 0.045], [0, -0.19, 0.2, 0.05], [-0.12, -0.17, 0.08, 0.045], [-0.13, -0.02, 0.02, 0.035]], sides: 5, subdiv: 1, color: 'bone', mat: 'bone' },
    tine('head', [[0.13, 0.12, -0.02], [0.24, 0.22, -0.02], [0.27, 0.34, 0.06]], 0.04, { mirror: true, sides: 4, subdiv: 0 }),
    // left arm: three thigh bones that agreed to be a forearm
    { shape: 'loft', bone: 'upperarm_L', path: [[0.02, 0.1, 0, 0.13], [0.03, -0.02, 0, 0.17], [0, -0.22, 0, 0.115], [0, -0.42, 0, 0.09]], sides: 7, subdiv: 0, color: FM.boneOld, mat: 'bone' },
    ...skull('upperarm_L', [0.1, 0.1, 0.03], 0.27, [-12, 40, 0], { lit: true, sides: 6 }),
    femur('forearm_L', [0.05, 0.05, 0.02], [0.03, -0.4, 0.02], 0.045),
    femur('forearm_L', [-0.05, 0.04, 0.02], [-0.03, -0.42, 0.03], 0.042, { color: FM.boneMid }),
    femur('forearm_L', [0, 0.04, -0.06], [0, -0.4, -0.04], 0.042, { color: FM.boneMid }),
    { shape: 'rbox', bone: 'hand_L', segs: 0, size: [0.2, 0.17, 0.16], round: 0.5, pos: [0, -0.05, 0.02], color: 'bone', mat: 'bone' },
    ...claws('hand_L', [0, -0.1, 0.03], 4, 0.24, 0.045, 0.24, { curl: 0.45, sides: 4 }),
    { shape: 'sphere', bone: 'forearm_L', r: 0.085, detail: 0, pos: [0, 0.03, 0.0], color: 'accent', emissive: 0.75 },
    { shape: 'loft', bone: 'upperarm_R', path: [[-0.02, 0.1, 0, 0.16], [-0.04, -0.04, 0, 0.2], [0, -0.24, 0, 0.15], [0, -0.44, 0, 0.13]], sides: 7, subdiv: 0, color: FM.boneOld, mat: 'bone' },
    ...club(),
    leg(0.35, 0.32, [0.17, 0.15, 0.1, 0.13, 0.1], { color: FM.boneOld, mat: 'bone', sides: 7, fwd: 0.03 }),
    { shape: 'sphere', bone: 'shin_L', r: 0.095, detail: 0, pos: [0, 0.01, 0.07], color: 'accent', emissive: 0.7, mirror: true },
    { shape: 'loft', bone: 'shin_L', path: [[0, 0.08, 0.12, 0.05, 0.03], [0, -0.04, 0.12, 0.085, 0.045], [0, -0.24, 0.07, 0.08, 0.04]], sides: 4, subdiv: 0, color: 'bone', mat: 'bone', mirror: true },
    boot(0.36, 0.12, 0.13, { color: FM.boneMid, mat: 'bone', sides: 6 }),
    ...claws('foot_L', [0, 0.02, 0.2], 3, 0.02, 0.045, 0.2, { mirror: true, curl: 7, sides: 4 }),
  ],
  portrait: { yaw: -26, center: 0.72, zoom: 1.0 },
};
