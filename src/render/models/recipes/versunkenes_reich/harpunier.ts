/** vr_harpunier — lean whaler in oilskins; the great rope drum on his back is the first thing one sees of him. */
import { arm, boot, leg, tine, torso } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { eye, pipe, ring, VM, VR_PALETTE, wheel } from './shared';

const OIL = 0x9a7f4e;
/** Harpoon crossbow in weapon space: stock along +Y, bow in X, top side towards −Z (up when aimed). */
const crossbow: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -0.4, 0.06, 0.035, 0.07], [0, -0.14, 0.02, 0.034, 0.05], [0, 0.1, 0.0, 0.036, 0.048], [0, 0.46, 0.0, 0.03, 0.036]], side: [1, 0, 0], sides: 6, subdiv: 0, power: 3, color: VM.bronze, mat: 'wood' },
  { shape: 'loft', bone: '', path: [[-0.52, 0.2, -0.02, 0.01, 0.012], [-0.34, 0.35, -0.02, 0.018, 0.026], [0, 0.43, -0.02, 0.028, 0.04], [0.34, 0.35, -0.02, 0.018, 0.026], [0.52, 0.2, -0.02, 0.01, 0.012]], side: [0, 1, 0], sides: 5, subdiv: 1, color: VM.verdiLight, mat: 'metal' },
  ...[1, -1].map((s): PartDef => ({ shape: 'loft', bone: '', path: [[s * 0.51, 0.2, -0.02, 0.007], [0, 0.02, -0.05, 0.007]], sides: 3, subdiv: 0, color: VM.shell })),
  { shape: 'loft', bone: '', path: [[0, -0.02, -0.055, 0.014], [0, 0.76, -0.055, 0.014]], sides: 5, subdiv: 0, color: VM.bronzeDark, mat: 'wood' },
  { shape: 'extrude', bone: '', outline: [[0, 1.0], [-0.075, 0.76], [-0.02, 0.8], [0.02, 0.8], [0.075, 0.76]], depth: 0.03, bevel: 0.01, pos: [0, 0, -0.055], color: 'accent', emissive: 0.95, smooth: 0 },
  ring('', [0, 0.72, -0.055], 0.026, 0.012, [0, 0, 0], VM.verdiLight, 7),
  { shape: 'loft', bone: '', path: [[0, 0.3, 0.05, 0.02], [0, 0.26, 0.17, 0.02], [0, 0.2, 0.2, 0.016]], sides: 5, subdiv: 0, color: VM.bronze, mat: 'wood' },
];

export const WHALER: Proportions = { hipY: 0.95, hipW: 0.1, spineY: 1.06, chestY: 1.24, neckY: 1.45, headY: 1.51, headZ: 0.05, shoulderW: 0.21, shoulderY: 1.39, upperArm: 0.31, foreArm: 0.3, thigh: 0.46, shin: 0.41 };

export const harpunier: ModelRecipe = {
  archetype: 'humanoid',
  proportions: WHALER,
  palette: { ...VR_PALETTE, base: OIL, secondary: VM.bronze, metal: VM.verdiLight },
  scale: 1.06,
  glow: 1.7,
  height: 1.95,
  shadowRadius: 0.55,
  anim: { set: 'vr_harpunier', walkSpeed: 1.5, runSpeed: 3.8, lean: 6 },
  chains: [
    { name: 'coat', bone: 'hips', pos: [0, 0.0, -0.13], dir: [0, -1, -0.2], segments: 3, segLen: 0.2, stiffness: 38, damping: 7, drag: 1.1, sway: 3, hang: 0.7 },
    { name: 'end', bone: 'chest', pos: [0.36, -0.26, -0.3], dir: [0.1, -1, -0.1], segments: 4, segLen: 0.13, stiffness: 16, damping: 3.5, drag: 1.4, sway: 4, hang: 0.8 },
  ],
  parts: [
    torso([[0, -0.16, 0, 0.135, 0.125], [0, 0.0, 0, 0.14, 0.125], [0, 0.16, 0.0, 0.125, 0.115], [0, 0.34, 0, 0.17, 0.135], [0, 0.5, 0.02, 0.085, 0.085]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: 'base', mat: 'leather', sides: 9 }),
    // long oilskin: open in front, stiff with salt
    { shape: 'lathe', bone: 'hips', profile: [[0.25, -0.46], [0.22, -0.24], [0.16, 0.0], [0.145, 0.09]], sides: 18, subdiv: 0, lobes: 6, lobeDepth: 0.09, lobeFade: 0.8, squash: [1, 0.92], color: 'base', mat: 'leather', gloss: 0.5 },
    { shape: 'ribbon', bone: '', chain: 'coat', width: 0.28, width2: 0.44, cols: 7, folds: 2, foldDepth: 0.035, bow: 0.06, jag: 0.5, color: 'base', mat: 'leather', shade: 0.86 },
    { shape: 'loft', bone: 'hips', path: [[0.02, 0.1, 0.14, 0.02, 0.012], [0.03, -0.14, 0.19, 0.022, 0.012], [0.05, -0.44, 0.24, 0.026, 0.012]], sides: 5, subdiv: 0, color: VM.bronzeDark, mat: 'leather' },
    ...[0.16, 0.02, -0.12].map((y, i): PartDef => ({ shape: 'cyl', bone: i === 0 ? 'spine' : 'hips', r: 0.022, h: 0.02, sides: 6, pos: [-0.05, i === 0 ? 0.1 : y, 0.138 + i * 0.012], rot: [90, 0, 0], color: VM.bronzeLight, mat: 'metal' })),
    { shape: 'shell', bone: 'chest', r: [0.24, 0.2, 0.19], az: [-180, 180], pol: [28, 84], thickness: 0.02, segs: [12, 1], flare: 0.12, pos: [0, 0.02, 0], color: 'base', mat: 'leather', gloss: 0.5, shade: 1.06 },
    ring('hips', [0, 0.08, 0], 0.145, 0.024, [0, 0, 0], VM.bronzeDark, 12),
    // the drum: two rust-dark flanges, rope wound thick between them, crank on the right
    ...place90(),
    // straps over the chest
    pipe('chest', [[0.15, 0.16, -0.1], [0.12, 0.13, 0.1], [0.06, -0.08, 0.155], [-0.08, -0.26, 0.13]], 0.022, VM.bronzeDark, 4),
    pipe('chest', [[-0.15, 0.16, -0.1], [-0.13, 0.13, 0.1], [-0.12, -0.08, 0.13]], 0.02, VM.bronzeDark, 4),
    // rope from the drum over the shoulder to the weapon arm
    { shape: 'loft', bone: 'chest', path: [[-0.18, 0.28, -0.34, 0.02], [-0.24, 0.26, -0.1, 0.02], [-0.25, 0.14, 0.06, 0.02], [-0.22, 0.02, 0.1, 0.02]], sides: 5, subdiv: 1, color: VM.shellMid, mat: 'cloth' },
    { shape: 'chain', bone: '', chain: 'end', link: { shape: 'loft', bone: '', path: [[0, 0.02, 0, 0.018], [0.01, -0.07, 0, 0.022], [0, -0.14, 0, 0.018]], sides: 5, subdiv: 0, color: VM.shellMid, mat: 'cloth' } },
    // face: hollow, a beard of weed, two lights under the brim
    { shape: 'loft', bone: 'head', path: [[0, -0.08, 0.02, 0.06, 0.07], [0, 0.0, 0.02, 0.085, 0.1], [0, 0.1, 0.0, 0.095, 0.11], [0, 0.16, 0, 0.07, 0.08]], sides: 8, subdiv: 0, color: 'skin', mat: 'skin', shade: 0.7 },
    { shape: 'loft', bone: 'head', path: [[0, 0.07, 0.075, 0.075, 0.035], [0, 0.03, 0.09, 0.07, 0.03]], side: [1, 0, 0], sides: 7, subdiv: 0, color: VM.void },
    eye('head', 0.038, 0.05, 0.118, 0.045),
    tine('head', [[0, -0.02, 0.09], [0.01, -0.12, 0.13], [0.0, -0.26, 0.1]], 0.06, { color: VM.kelpDark, mat: 'foliage', sides: 6 }),
    tine('head', [[0.04, -0.03, 0.08], [0.06, -0.12, 0.1], [0.07, -0.2, 0.07]], 0.036, { color: VM.kelp, mat: 'foliage', sides: 5, mirror: true }),
    // sou'wester: narrow in front, a long tail behind
    { shape: 'loft', bone: 'head', path: [[0, 0.1, -0.02, 0.125, 0.14], [0, 0.18, -0.03, 0.115, 0.13], [0, 0.255, -0.04, 0.07, 0.085]], sides: 9, subdiv: 1, color: 'base', mat: 'leather', gloss: 0.6, shade: 1.16 },
    { shape: 'tris', bone: 'head', tris: brim(), color: 'base', mat: 'leather', gloss: 0.6, shade: 1.16 },
    ring('head', [0, 0.12, -0.025], 0.13, 0.014, [-4, 0, 0], VM.bronzeDark, 12),
    arm(0.31, 0.3, [0.07, 0.072, 0.056, 0.07, 0.06], { color: 'base', mat: 'leather', sides: 6 }),
    ring('forearm_L', [0, -0.25, 0], 0.062, 0.018, [0, 0, 0], VM.bronzeDark, 9),
    ring('forearm_R', [0, -0.25, 0], 0.062, 0.018, [0, 0, 0], VM.bronzeDark, 9),
    { shape: 'rbox', bone: 'hand_L', size: [0.08, 0.11, 0.09], round: 0.7, segs: 0, pos: [0, -0.04, 0.012], color: 'skin', mat: 'skin', mirror: true },
    leg(0.46, 0.41, [0.095, 0.092, 0.068, 0.088, 0.075], { color: VM.petrolDark, mat: 'cloth', sides: 6, fwd: 0.02 }),
    { shape: 'lathe', bone: 'shin_L', profile: [[0.068, -0.38], [0.082, -0.2], [0.1, -0.02], [0.112, 0.02]], sides: 9, color: VM.bronzeDark, mat: 'leather', gloss: 0.4, mirror: true },
    boot(0.33, 0.08, 0.12, { color: VM.bronzeDark, mat: 'leather', sides: 6 }),
  ],
  held: { grip: 'crossbow', set: 'vr_harpunier', parts: inHand(crossbow, 'R', 1) },
  portrait: { yaw: 30, center: 0.66, zoom: 1.05 },
};

function place90(): PartDef[] {
  const z = -0.32;
  const y = 0.02;
  const flange = (dz: number): PartDef[] => [
    { shape: 'cyl', bone: 'chest', r: 0.41, r2: 0.41, h: 0.035, sides: 15, pos: [0, y, z + dz], rot: [90, 0, 0], color: VM.bronze, mat: 'wood', shade: 0.9 },
    ring('chest', [0, y, z + dz], 0.41, 0.028, [90, 0, 0], VM.verdi, 16),
  ];
  return [
    ...flange(0.12), ...flange(-0.12),
    ...[0, 1, 2].map((i): PartDef => ({ shape: 'torus', bone: 'chest', r: 0.315 + (i === 1 ? 0.02 : 0), tube: 0.044, segs: 15, sides: 4, pos: [0, y, z - 0.07 + i * 0.07], rot: [90, 0, 0], color: i === 1 ? VM.shellMid : VM.shellDark, mat: 'cloth' })),
    ...wheel('chest', 0.27, { spokes: 5, tube: 0.026, color: VM.verdi, hub: 0.075, segs: 14 }).map((p): PartDef => tip(p, y, z - 0.15)),
    pipe('chest', [[-0.0, y, z - 0.17], [-0.16, y + 0.14, z - 0.18], [-0.16, y + 0.14, z - 0.28]], 0.022, VM.bronzeLight, 5),
  ];
}
/** Lay a part authored in the XZ plane upright against the back. */
function tip(p: PartDef, y: number, z: number): PartDef {
  const q = p.pos ?? [0, 0, 0];
  return { ...p, pos: [q[0], y - q[2], z + q[1]], rot: [90, 0, 0] };
}
/** Brim of the sou'wester: a hand wide in front, a shovel behind, sagging. */
function brim(): number[] {
  const n = 18;
  const out: number[] = [];
  const p = (i: number, k: number, y: number): [number, number, number] => {
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const back = Math.max(0, -c);
    const w = 0.115 + k * (0.11 + back * 0.2);
    return [s * (w + 0.01), 0.12 + y - k * (0.05 + back * 0.13 - Math.max(0, c) * 0.03), c * (w + 0.02) - 0.02];
  };
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [p(i, 0, 0.014), p(i + 1, 0, 0.014), p(i + 1, 1, 0.01), p(i, 1, 0.01)];
    const [e, f, g, h] = [p(i, 0, -0.014), p(i + 1, 0, -0.014), p(i + 1, 1, -0.01), p(i, 1, -0.01)];
    out.push(...a, ...d, ...c, ...a, ...c, ...b, ...e, ...g, ...h, ...e, ...f, ...g, ...d, ...h, ...g, ...d, ...g, ...c);
  }
  return out;
}
