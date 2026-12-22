/**
 * fi_mb_seelenrichter — the Judge of Souls: he floats above his own archive. Stacks of registers carry him like a
 * pulpit, a collar of ribs stands around a wig of bone curls; the scales reach far out on one side, the quill on the other.
 */
import { arm, tine, tufts } from '../../anatomy';
import { place } from '../../compose';
import type { ChainDef, ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { FI_PALETTE, FM, band, blackSun, claws, mask, rng } from './shared';

export const JUDGE: Proportions = { hipY: 1.72, chestY: 2.1, neckY: 2.52, headY: 2.6, shoulderW: 0.36, shoulderY: 2.42, upperArm: 0.56, foreArm: 0.56, tailSeg: 0.52 };

/** A lying register: leather boards with gold bands, a block of pages, a clasp. */
function book(w: number, h: number, d: number, color: number, seed: number): PartDef[] {
  const out: PartDef[] = [
    { shape: 'rbox', bone: '', segs: 0, size: [w * 0.94, h * 0.72, d * 0.94], round: 0.08, color: FM.paper, mat: 'cloth' },
    { shape: 'rbox', bone: '', segs: 0, size: [w, h * 0.17, d], pos: [0, h * 0.42, 0], round: 0.3, color, mat: 'leather' },
    { shape: 'rbox', bone: '', segs: 0, size: [w, h * 0.17, d], pos: [0, -h * 0.42, 0], round: 0.3, color, mat: 'leather', shade: 0.86 },
    { shape: 'rbox', bone: '', segs: 0, size: [w * 0.98, h * 0.98, 0.05], pos: [0, 0, -d * 0.48], round: 0.4, color, mat: 'leather' },
  ];
  for (const x of [-0.3, 0.3]) out.push({ shape: 'box', bone: '', size: [w * 0.1, h * 1.04, 0.03], pos: [x * w, 0, d * 0.5], color: seed % 2 ? FM.goldLight : FM.gold, mat: 'metal' });
  return out;
}
const LEATHERS = [0x5c2c38, 0x4a3a56, 0x5a4438, 0x3f4a44] as const;

function stacks(): PartDef[] {
  const r = rng(7);
  const out: PartDef[] = [];
  const put = (bone: string, x: number, y: number, z: number, w: number, h: number, d: number, yaw: number, i: number): void => {
    out.push(...place(book(w, h, d, LEATHERS[i % 4]!, i), { bone, pos: [x, y, z], rot: [(r() - 0.5) * 6, yaw, (r() - 0.5) * 7] }));
  };
  // lower stack: broad, it nearly touches the ground
  put('tail_2', 0, -0.36, 0.02, 1.36, 0.2, 1.02, 8, 0);
  put('tail_2', 0.05, -0.14, 0, 1.16, 0.18, 0.92, -14, 1);
  put('tail_2', -0.04, 0.06, 0.04, 1.22, 0.17, 0.9, 5, 2);
  put('tail_1', 0.04, -0.24, 0.05, 1.0, 0.18, 0.84, -9, 3);
  put('tail_1', -0.03, -0.04, 0.05, 1.08, 0.17, 0.78, 12, 0);
  put('tail_1', 0.02, 0.15, 0.04, 0.9, 0.16, 0.72, -5, 1);
  // two that wander off to the side
  put('tail_1', 0.72, 0.02, -0.12, 0.5, 0.15, 0.42, 34, 2);
  put('tail_2', -0.86, 0.12, 0.1, 0.5, 0.14, 0.44, -28, 3);
  // front of the pulpit: the sun that judges
  out.push(...blackSun('tail_1', [0, -0.04, 0.52], 0.24, [-6, 0, 0], { rays: 12, ray: 0.14, rim: 0.028, segs: 16 }));
  // loose pages under him
  for (let i = 0; i < 5; i++) out.push({ shape: 'rbox', bone: i % 2 ? 'tail_1' : 'tail_2', segs: 0, size: [0.24, 0.014, 0.32], round: 0.1, pos: [Math.cos(i * 1.4) * 0.8, 0.2 - i * 0.05, Math.sin(i * 1.4) * 0.55], rot: [(r() - 0.5) * 60, i * 50, (r() - 0.5) * 60], color: FM.paper, mat: 'cloth' });
  return out;
}

const pan = (name: string, x: number): ChainDef => ({ name, bone: 'hand_L', pos: [x, 0.06, 0.04], dir: [0, -1, 0], segments: 3, segLen: 0.2, stiffness: 14, damping: 3.2, drag: 0.7, sway: 3, hang: 1 });
/** Scales: the fist holds the pillar, the beam lies across; pans hang on chains of their own. */
function scales(): PartDef[] {
  const out: PartDef[] = [
    { shape: 'lathe', bone: 'hand_L', profile: [[0.05, -0.34], [0.03, -0.24], [0.028, 0.05], [0.055, 0.1], [0.03, 0.16], [0.045, 0.24], [0, 0.32]], sides: 6, pos: [0, -0.06, 0.04], color: FM.goldLight, mat: 'metal' },
    { shape: 'loft', bone: 'hand_L', path: [[-0.6, 0.06, 0.04, 0.016], [-0.34, 0.14, 0.04, 0.03], [0, 0.05, 0.04, 0.045], [0.34, 0.14, 0.04, 0.03], [0.6, 0.06, 0.04, 0.016]], sides: 5, subdiv: 1, color: FM.goldLight, mat: 'metal' },
  ];
  for (const n of ['pan_a', 'pan_b']) {
    for (const k of [0, 1, 2]) {
      const a = (k / 3) * Math.PI * 2 + 0.5;
      const rod3 = (i: number, r0: number, r1: number): PartDef => ({ shape: 'loft', bone: `${n}_${i}`, path: [[Math.sin(a) * r0, 0.0, Math.cos(a) * r0, 0.009], [Math.sin(a) * r1, -0.2, Math.cos(a) * r1, 0.009]], sides: 3, subdiv: 0, capStart: 'none', capEnd: 'none', color: FM.gold, mat: 'metal' });
      out.push(rod3(0, 0.01, 0.08), rod3(1, 0.08, 0.15), rod3(2, 0.15, 0.22));
    }
    out.push({ shape: 'lathe', bone: `${n}_2`, profile: [[0, -0.31], [0.13, -0.28], [0.24, -0.19], [0.25, -0.17], [0.12, -0.24], [0, -0.26]], sides: 12, color: FM.goldLight, mat: 'metal' });
  }
  // one side weighs a small light, the other nothing
  out.push({ shape: 'crystal', bone: 'pan_a_2', r: 0.07, h: 0.24, sides: 5, pos: [0, -0.12, 0], color: FM.corona, emissive: 1 });
  return out;
}

/** Quill as long as a man: a shaft of bone, a vane with a torn edge, a nib that is always wet. */
export const quill: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -0.42, 0, 0.004], [0, -0.3, 0, 0.026], [0, 0.0, 0.0, 0.03], [0, 0.5, -0.03, 0.022], [0, 1.0, -0.12, 0.008]], sides: 5, subdiv: 0, color: 'bone', mat: 'bone' },
  { shape: 'cone', bone: '', r: 0.034, h: 0.2, sides: 5, pos: [0, -0.4, 0], rot: [180, 0, 0], color: 'accent', emissive: 1 },
  { shape: 'extrude', bone: '', outline: [[0.02, 0.12], [0.13, 0.2], [0.11, 0.3], [0.17, 0.38], [0.15, 0.5], [0.18, 0.62], [0.13, 0.78], [0.13, 0.9], [0.03, 1.1], [-0.05, 0.96], [-0.09, 0.84], [-0.08, 0.7], [-0.13, 0.6], [-0.1, 0.46], [-0.12, 0.34], [-0.07, 0.24], [-0.02, 0.12]], depth: 0.014, rot: [-7, 0, 0], color: FM.clothLight, mat: 'cloth', smooth: 0 },
];

const curls: PartDef[] = [];
for (let i = 0; i < 5; i++) curls.push({ shape: 'cyl', bone: 'head', r: 0.056 - i * 0.003, h: 0.13, sides: 7, pos: [0.165 + Math.sin(i) * 0.008, 0.1 - i * 0.1, -0.005 + i * 0.01], rot: [90, 0, 14], color: i % 2 ? FM.boneMid : 'bone', mat: 'bone', mirror: true });

export const seelenrichter: ModelRecipe = {
  archetype: 'floater',
  proportions: JUDGE,
  palette: { ...FI_PALETTE, base: 0x3d3148, secondary: 0x6b2c3a },
  height: 3.25,
  scale: 1.03,
  glow: 1.7,
  shadowRadius: 1.0,
  anim: { set: 'fi_richter', hover: 0.1, bob: 0.06, walkSpeed: 0.8, runSpeed: 3, lean: 3, tempo: 0.8 },
  chains: [
    pan('pan_a', 0.6), pan('pan_b', -0.6),
    { name: 'robe_b', bone: 'chest', pos: [0, 0.1, -0.24], dir: [0, -1, -0.24], segments: 4, segLen: 0.42, stiffness: 18, damping: 4.5, drag: 1.3, sway: 4 },
    { name: 'sash', bone: 'chest', pos: [0.02, -0.1, 0.24], dir: [0, -1, 0.1], segments: 3, segLen: 0.3, stiffness: 30, damping: 6, drag: 0.8, sway: 2, hang: 0.5 },
  ],
  parts: [
    ...stacks(),
    // robe: falls over the topmost book like a tablecloth
    { shape: 'lathe', bone: 'hips', profile: [[0.56, -0.62], [0.5, -0.5], [0.34, -0.2], [0.23, 0.1], [0.2, 0.3]], sides: 22, lobes: 11, lobeDepth: 0.14, lobeFade: 0.9, color: 'base', mat: 'cloth' },
    { shape: 'loft', bone: 'chest', path: [[0, -0.2, 0, 0.2, 0.16], [0, 0.06, 0.01, 0.24, 0.18], [0, 0.26, 0, 0.3, 0.19], [0, 0.4, 0, 0.19, 0.14], [0, 0.48, 0, 0.09, 0.09]], sides: 10, subdiv: 1, color: 'base', mat: 'cloth' },
    { shape: 'ribbon', bone: '', chain: 'robe_b', width: 0.6, width2: 1.0, cols: 7, folds: 3, foldDepth: 0.07, bow: 0.12, jag: 0.5, color: 'base', shade: 0.86 },
    { shape: 'ribbon', bone: '', chain: 'sash', width: 0.22, width2: 0.26, cols: 3, folds: 0.8, foldDepth: 0.02, color: 'secondary' },
    { shape: 'loft', bone: 'chest', path: [[0.13, 0.36, 0.12, 0.05, 0.02], [0.1, 0.12, 0.2, 0.055, 0.02], [0.07, -0.16, 0.2, 0.05, 0.02]], sides: 4, subdiv: 0, color: FM.goldLight, mat: 'metal', mirror: true },
    band('hips', [0, 0.26, 0], 0.215, 0.03, [0, 0, 0], FM.goldLight, 14),
    // mantle over broad shoulders, trimmed with a fringe of finger bones
    { shape: 'shell', bone: 'chest', r: [0.56, 0.38, 0.38], az: [36, 324], pol: [22, 92], thickness: 0.03, segs: [12, 2], pos: [0, 0.1, -0.01], color: 'secondary', mat: 'cloth' },
    tufts('chest', [0, 0.1, -0.01], 0.55, 0.37, [{ y: 0, n: 22, len: 0.17, droop: 78, w: 0.2 }], { color: 'bone', mat: 'bone', seed: 3, vary: 0.35 }),
    // collar: ribs that grew up around the head like the back of a throne
    ...[-84, -62, -40, -20, 0, 20, 40, 62, 84].map((d, i): PartDef => {
      const a = (d * Math.PI) / 180;
      const l = 0.74 - Math.abs(d) * 0.0042 + (i % 2) * 0.05;
      const s = Math.sin(a);
      const c = Math.cos(a);
      const p = (k: number, z: number, r: number): [number, number, number, number, number] => [s * (0.16 + l * k), 0.4 + c * l * k, z, r, r * 0.6];
      return { shape: 'loft', bone: 'chest', path: [p(0, -0.12, 0.04), p(0.45, -0.26, 0.05), p(0.85, -0.25, 0.036), p(1.08, -0.15, 0.01)], sides: 5, subdiv: 0, color: i % 2 ? FM.boneMid : 'bone', mat: 'bone' };
    }),
    // the face: long mask, wig of bone curls, a flat cap with the eclipse
    { shape: 'loft', bone: 'head', path: [[0, -0.16, -0.04, 0.09, 0.09], [0, 0.02, -0.03, 0.15, 0.15], [0, 0.18, -0.04, 0.14, 0.15], [0, 0.26, -0.05, 0.08, 0.1]], sides: 8, subdiv: 0, color: FM.boneMid, mat: 'bone' },
    ...mask('head', [0, 0.02, 0.09], 1.12, [6, 0, 0], { slit: 1.2, color: 0xefe6d2 }),
    ...curls,
    ...[0, 1, 2].map((i): PartDef => ({ shape: 'cyl', bone: 'head', r: 0.05, h: 0.3 - i * 0.03, sides: 7, pos: [0, 0.17 - i * 0.11, -0.16 - i * 0.02], rot: [0, 0, 90], color: i % 2 ? 'bone' : FM.boneMid, mat: 'bone' })),
    { shape: 'extrude', bone: 'head', outline: [[-0.27, -0.27], [0.27, -0.27], [0.27, 0.27], [-0.27, 0.27]], depth: 0.045, pos: [0, 0.31, -0.03], rot: [-82, 45, 0], color: FM.clothDark, mat: 'cloth', smooth: 0 },
    { shape: 'torus', bone: 'head', r: 0.15, tube: 0.02, segs: 14, sides: 3, pos: [0, 0.345, -0.03], rot: [8, 0, 0], color: 'accent', emissive: 1 },
    tine('head', [[0, 0.33, -0.03], [0, 0.42, -0.05], [0, 0.5, -0.05]], 0.04, { color: FM.goldLight, mat: 'metal', sides: 5, subdiv: 0 }),
    // arms: thin, endless, in bells of cloth
    arm(0.56, 0.56, [0.12, 0.1, 0.066, 0.07, 0.045], { color: 'base', sides: 7 }),
    { shape: 'loft', bone: 'forearm_L', path: [[0, 0.05, 0, 0.09, 0.1], [0, -0.24, -0.06, 0.13, 0.17], [0, -0.45, -0.15, 0.13, 0.27]], sides: 8, subdiv: 0, capEnd: 'none', color: 'base', mat: 'cloth', mirror: true },
    { shape: 'loft', bone: 'forearm_L', path: [[0, -0.43, -0.145, 0.138, 0.278], [0, -0.49, -0.16, 0.138, 0.285]], sides: 8, subdiv: 0, capStart: 'none', capEnd: 'none', color: FM.goldLight, mat: 'metal', mirror: true },
    { shape: 'rbox', bone: 'hand_L', segs: 0, size: [0.12, 0.15, 0.1], round: 0.5, pos: [0, -0.06, 0.02], color: 'bone', mat: 'bone', mirror: true },
    ...claws('hand_L', [0, -0.08, 0.03], 4, 0.17, 0.028, 0.13, { mirror: true, curl: 0.8 }),
    ...scales(),
    ...inHand(quill, 'R', 1.05),
  ],
  portrait: { yaw: 18, center: 0.84, zoom: 1.5 },
};
