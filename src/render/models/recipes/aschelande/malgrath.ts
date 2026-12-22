/**
 * boss_malgrath — Marshal Malgrath: seven metres of drilled obsidian, straight as his orders. Right hand: the ember
 * greatsword. Left hand: the tally staff with a notch for every man he burnt. Cloak: hanging strips of ash.
 */
import { arm, boot, leg, tine, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef, Vec3Tuple } from '../../types';
import { inHand } from '../../weapons';
import { crust, grow } from './crust';
import { SEED, still } from './seed';
import { AL, AL_PALETTE, band, flames, lame, ring, seam, shard, slab, tag } from './shared';

const OBS = AL.obsidian;
const HI = AL.obsidianLight;
const TRIM = AL.brass;

const greatsword: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -0.36, 0, 0.022], [0, -0.32, 0, 0.034], [0, 0.12, 0, 0.03]], sides: 6, color: AL.leatherDark, mat: 'leather' },
  { shape: 'sphere', bone: '', r: 0.052, detail: 0, pos: [0, -0.37, 0], color: TRIM, mat: 'metal' },
  { shape: 'extrude', bone: '', outline: [[-0.27, 0.09], [-0.12, 0.13], [0, 0.1], [0.12, 0.13], [0.27, 0.09], [0.23, 0.17], [0.09, 0.21], [-0.09, 0.21], [-0.23, 0.17]], depth: 0.07, bevel: 0.015, color: AL.iron, mat: 'metal', smooth: 0 },
  // slab of volcanic glass with a chipped back; the cutting edge burns
  { shape: 'extrude', bone: '', outline: [[-0.1, 0.18], [0.07, 0.18], [0.085, 0.7], [0.075, 1.3], [-0.02, 1.62], [-0.075, 1.42], [-0.11, 1.38], [-0.1, 0.98], [-0.13, 0.94], [-0.115, 0.55]], depth: 0.055, bevel: 0.02, color: HI, mat: 'stone', gloss: 0.6, smooth: 0 },
  { shape: 'extrude', bone: '', outline: [[0.066, 0.2], [0.115, 0.24], [0.128, 0.7], [0.115, 1.32], [-0.022, 1.68], [0.062, 1.28], [0.076, 0.7]], depth: 0.046, color: 'accent', emissive: 0.75, smooth: 0 },
  seam('', [[-0.02, 0.26, 0.036], [0.01, 0.55, 0.036], [-0.03, 0.8, 0.036], [0.01, 1.12, 0.034]], 0.014),
  ...[0.34, 0.5, 0.66].map((y): PartDef => ({ shape: 'extrude', bone: '', outline: [[-0.05, 0], [0.04, 0.01], [0.04, 0.03], [-0.05, 0.022]], depth: 0.075, pos: [0, y, 0], color: TRIM, mat: 'metal', smooth: 0 })),
];
/** Tally staff: iron-shod, notched, a broken ring of tags at the head. */
const staff: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -1.3, 0, 0.012], [0, -1.14, 0, 0.036], [0, -0.4, 0, 0.034], [0.01, 0.5, 0, 0.032], [0, 1.0, 0, 0.034]], sides: 6, subdiv: 0, color: AL.leatherDark, mat: 'wood' },
  ...[-0.62, -0.52, -0.42, -0.3, -0.2, -0.1, 0.16, 0.26, 0.36, 0.46, 0.58, 0.68, 0.78].map((y, i): PartDef => ({ shape: 'rbox', bone: '', size: [0.075, 0.022, 0.04], round: 0.3, segs: 0, pos: [0, y, 0.02], rot: [0, 0, i % 5 === 4 ? 40 : 0], color: AL.ash, mat: 'bone' })),
  { shape: 'torus', bone: '', r: 0.17, tube: 0.026, segs: 12, sides: 4, arc: 300, pos: [0, 1.16, 0], rot: [90, 0, 0], color: AL.iron, mat: 'metal' },
  tine('', [[0, 0.96, 0], [0, 1.18, 0], [0, 1.46, 0]], 0.036, { color: AL.iron, mat: 'metal', sides: 5 }),
  ...[-0.12, 0.0, 0.12].map((x, i): PartDef => tag('', [x, 0.98 - Math.abs(x) * 0.3 + (i === 1 ? -0.06 : 0), 0.045], [0, 0, x * 60], 1.5)),
];
const spike = (bone: string, p: Vec3Tuple, tip: Vec3Tuple, r: number, mirror = false): PartDef => shard(bone, [p, [(p[0] + tip[0]) / 2, p[1] * 0.4 + tip[1] * 0.6, (p[2] + tip[2]) / 2], tip], r, { sides: 5, mirror });

/** Phase II: cracks that run through breastplate, collar and flanks. */
const seams: PartDef[] = [
  seam('naehte', [[0.06, 0.16, 0.31], [0.14, 0.04, 0.33], [0.1, -0.1, 0.32], [0.18, -0.24, 0.28]], 0.026),
  seam('naehte', [[-0.06, 0.18, 0.31], [-0.17, 0.08, 0.32], [-0.12, -0.04, 0.33], [-0.2, -0.18, 0.28]], 0.026),
  seam('naehte', [[0.17, 0.05, 0.32], [0.28, 0.1, 0.24]], 0.02),
  seam('naehte', [[-0.17, 0.08, 0.32], [-0.29, 0.02, 0.22]], 0.02),
  seam('naehte', [[-0.22, 0.31, 0.12], [-0.1, 0.33, 0.18], [0.02, 0.31, 0.19], [0.12, 0.34, 0.17], [0.22, 0.31, 0.12]], 0.02),
];
/** Phase III: tongues out of the collar and from the back, above the shoulders where the camera looks. */
const blaze: PartDef[] = [
  ...flames('brand', [0.25, 0.2, -0.27], 0.12, 0.66, 3, 1),
  ...flames('brand', [-0.25, 0.2, -0.27], 0.12, 0.62, 3, 4),
  ...flames('brand', [0, 0.24, -0.34], 0.16, 0.86, 3, 7),
];

export const malgrath: ModelRecipe = {
  archetype: 'heavy',
  proportions: { hipY: 1.0, hipW: 0.18, spineY: 1.16, chestY: 1.44, chestZ: 0.02, neckY: 1.78, headY: 1.84, headZ: 0.05, shoulderW: 0.42, shoulderY: 1.7, upperArm: 0.44, foreArm: 0.44, thigh: 0.48, shin: 0.45 },
  palette: { ...AL_PALETTE, base: OBS, secondary: AL.iron },
  scale: 0.98,
  glow: 1.4,
  height: 2.36,
  shadowRadius: 0.86,
  anim: { set: 'al_marschall', phases: ['al_marschall', 'al_marschall_glut', 'al_marschall_brand'], walkSpeed: 0.75, runSpeed: 1.8, lean: 1, tempo: 0.72, idleScale: 0.7 },
  chains: [
    ...([[-0.34, 0.1], [-0.17, 0.02], [0, 0], [0.17, 0.02], [0.34, 0.1]] as const).map(([x, z], i) => ({ name: 'ash_' + i, bone: 'chest', pos: [x, 0.26, -0.27 + z] as Vec3Tuple, dir: [x * 0.5, -1, -0.34] as Vec3Tuple, segments: 5, segLen: [0.29, 0.35, 0.32, 0.36, 0.27][i] as number, stiffness: 22, damping: 5.5, drag: 1.4, sway: 6 })),
    { name: 'chain', bone: 'forearm_R', pos: [-0.13, -0.12, 0], dir: [-0.2, -1, -0.1], segments: 4, segLen: 0.15, stiffness: 14, damping: 3, drag: 1.4, sway: 2, hang: 0.9 },
    { name: 'sash', bone: 'hips', pos: [0, 0.0, 0.2], dir: [0, -1, 0.08], segments: 4, segLen: 0.2, stiffness: 44, damping: 8, sway: 2 },
  ],
  // fire that waits inside the body until a later phase lets it out (forms.ts)
  spinners: [
    { name: 'naehte', bone: 'chest', pos: [0, 0, 0], spin: 0 },
    { name: 'brand', bone: 'chest', pos: [0, 0.1, 0], spin: 0 },
    { name: 'brand_l', bone: 'upperarm_L', pos: [0, 0, 0], spin: 0 },
    { name: 'brand_r', bone: 'upperarm_R', pos: [0, 0, 0], spin: 0 },
  ],
  parts: [
    ...still(0, grow(SEED, seams)),
    ...still(1, grow(SEED, blaze)),
    ...still(2, grow(SEED, flames('brand_l', [0.06, 0.14, -0.04], 0.13, 0.5, 3, 2))),
    ...still(3, grow(SEED, flames('brand_r', [-0.06, 0.14, -0.04], 0.13, 0.5, 3, 5))),
    torso([[0, -0.14, 0, 0.19, 0.17], [0, 0.04, 0, 0.21, 0.18], [0, 0.26, 0.0, 0.2, 0.17], [0, 0.54, 0.02, 0.33, 0.22], [0, 0.78, 0.02, 0.16, 0.15]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: AL.soot, mat: 'leather', sides: 9 }),
    // breastplate: a wedge of polished glass in iron, order chain across it
    { shape: 'loft', bone: 'chest', path: [[0, -0.34, 0.0, 0.215, 0.185], [0, -0.16, 0.02, 0.29, 0.235], [0, 0.08, 0.02, 0.38, 0.26], [0, 0.25, -0.01, 0.31, 0.2], [0, 0.33, -0.01, 0.17, 0.15]], sides: 10, subdiv: 0, power: 2.5, capStart: 'none', color: OBS, mat: 'stone', gloss: 0.5, smooth: 30 },
    slab('chest', [[0.02, -0.3], [0.16, -0.22], [0.27, 0.02], [0.24, 0.17], [0.03, 0.13]], 0.05, [0, 0.0, 0.262], [-4, 17, 0], HI, { mirror: true }),
    slab('chest', [[-0.025, -0.36], [0.025, -0.36], [0.045, 0.0], [0.02, 0.2], [-0.02, 0.2], [-0.045, 0]], 0.05, [0, 0.0, 0.29], [-4, 0, 0], TRIM, { mat: 'metal' }),
    slab('chest', [[-0.03, -0.1], [0.03, -0.1], [0.025, 0.0], [0.1, 0.01], [0.1, 0.09], [-0.1, 0.09], [-0.1, 0.01], [-0.025, 0]], 0.03, [0, 0.05, 0.325], [-4, 0, 0], AL.ironLight, { mat: 'metal' }),
    ...[-0.28, -0.14, 0.14, 0.28].map((x, i): PartDef => ring('chest', [x, 0.2 - Math.abs(x) * -0.1, 0.25 - Math.abs(x) * 0.22], [-20, x * 60, i % 2 ? 70 : 110], 0.05, { color: TRIM, segs: 8 })),
    // strokes of the burin on the big faces of the breastplate: they lie in full light and would stay empty
    ...[0, 1, 2, 3, 4].map((i): PartDef => slab('chest', [[0, 0], [0.004, 0.012], [0.12 - i * 0.012, 0.07], [0.118 - i * 0.012, 0.064]], 0.012, [0.075 + i * 0.014, 0.075 - i * 0.045, 0.298 - i * 0.002], [-4, 17, 0], AL.black, { mirror: true, mat: 'cloth' })),
    // faulds: five hanging plates
    ...[-68, -34, 0, 34, 68].map((a, i): PartDef => {
      const s = Math.sin(a / 57.3);
      const c = Math.cos(a / 57.3);
      return { ...slab('hips', [[-0.1, 0.05], [-0.115, -0.26], [-0.03, -0.38 - (i % 2) * 0.06], [0.1, -0.3], [0.1, 0.05]], 0.05, [s * 0.235, 0.02, c * 0.21], [-10, a, 0], i % 2 ? HI : OBS), legs: 0.5 } as PartDef;
    }),
    ...[112, 150, 210, 248].map((a): PartDef => ({ ...slab('hips', [[-0.12, 0.05], [-0.13, -0.3], [0.0, -0.4], [0.12, -0.28], [0.12, 0.05]], 0.05, [Math.sin(a / 57.3) * 0.235, 0.02, Math.cos(a / 57.3) * 0.21], [-10, a, 0], OBS), legs: 0.4 } as PartDef)),
    band('hips', [0, 0.07, 0], 0.235, 0.205, 0.05, AL.leather),
    ring('hips', [0, 0.06, 0.22], [0, 0, 0], 0.075, { color: TRIM, long: 1.2 }),
    { shape: 'ribbon', bone: '', chain: 'sash', width: 0.2, width2: 0.28, cols: 5, folds: 1.5, foldDepth: 0.03, jag: 0.8, color: AL.ashDark },
    // collar: a fence of glass behind the helm
    { shape: 'shell', bone: 'chest', r: [0.25, 0.36, 0.22], az: [58, 302], pol: [38, 88], thickness: 0.026, segs: [12, 2], pos: [0, 0.28, -0.03], rot: [-8, 0, 0], color: AL.iron, mat: 'metal' },
    ...[-66, -40, -14, 14, 40, 66].map((a, i): PartDef => { const s = Math.sin(a / 57.3); const c = -Math.cos(a / 57.3); return spike('chest', [s * 0.22, 0.44, c * 0.2 - 0.02], [s * 0.36, 0.74 + (i % 2) * 0.09, c * 0.36 - 0.05], 0.05); }),
    // helm: tall, closed, a single line of fire
    { shape: 'loft', bone: 'head', path: [[0, -0.13, 0.03, 0.1, 0.12], [0, 0.0, 0.03, 0.142, 0.165], [0, 0.16, 0.01, 0.14, 0.165], [0, 0.29, -0.01, 0.1, 0.12], [0, 0.35, -0.02, 0.04, 0.05]], sides: 10, subdiv: 0, power: 2.4, capStart: 'none', color: OBS, mat: 'metal', gloss: 0.5 },
    slab('head', [[-0.02, -0.2], [0.05, -0.12], [0.1, 0.02], [0.02, 0.03], [-0.02, 0.0]], 0.05, [0.02, 0.0, 0.18], [-2, 26, 0], AL.iron, { mat: 'metal', mirror: true }),
    slab('head', [[-0.0, 0.02], [0.12, 0.03], [0.13, 0.09], [0.03, 0.17], [0, 0.17]], 0.05, [0.0, 0.02, 0.176], [-6, 22, 0], AL.iron, { mat: 'metal', mirror: true }),
    { shape: 'extrude', bone: 'head', outline: [[-0.125, 0.012], [0, -0.006], [0.125, 0.012], [0.12, 0.045], [0, 0.026], [-0.12, 0.045]], depth: 0.05, pos: [0, 0.015, 0.166], color: 'accent', emissive: 0.75, smooth: 0 },
    { shape: 'extrude', bone: 'head', outline: [[-0.2, 0.0], [0.06, 0.02], [0.13, 0.12], [0.04, 0.24], [-0.1, 0.32], [-0.26, 0.36], [-0.2, 0.2]], depth: 0.03, bevel: 0.008, pos: [0, 0.2, 0.02], rot: [0, -90, 0], color: AL.soot, mat: 'metal', smooth: 0 },
    // pauldrons: three stacked slabs, spikes, notches of rank
    ...(['L', 'R'] as const).flatMap((k): PartDef[] => {
      const s = k === 'L' ? 1 : -1;
      const b = 'upperarm_' + k;
      return [
        // drilled glass: big floes on an iron cop, a brass rim that holds them in line
        ...crust(b, [0.03 * s, 0.03, 0], [0.25, 0.2, 0.255], { cuts: 3, n: 15, seed: k === 'L' ? 5 : 14, colors: [OBS, HI, 0x332e3c], gap: 0.016, lift: 0.03, floor: 0.0, gloss: 0.6, rough: 0.03, hollow: true, rot: [0, 0, -14 * s], hot: [{ d: [0.2 * s, 0.7, 0.8], a: 40 }] }),
        { shape: 'sphere', bone: b, r: 1, detail: 1, squash: [0.235, 0.175, 0.24], pos: [0.03 * s, 0.02, 0], rot: [0, 0, -14 * s], color: AL.black, mat: 'metal' },
        { shape: 'torus', bone: b, r: 1, tube: 0.075, segs: 16, sides: 4, scale: [0.262, 0.3, 0.268], pos: [0.03 * s, 0.015, 0], rot: [0, 0, -14 * s], color: TRIM, mat: 'metal' },
        lame(b, [0.0, 0.0, 0], [0.25, 0.17, 0.25], [0, k === 'L' ? 0 : 180, -16], AL.iron, { mirror: false, pol: [60, 100], az: [-30, 210], segs: [9, 1] }),
        lame(b, [0.0, -0.09, 0], [0.215, 0.17, 0.215], [0, k === 'L' ? 0 : 180, -20], HI, { mirror: false, pol: [44, 92], az: [-30, 210], segs: [9, 1], mat: 'stone' }),
        spike(b, [0.12 * s, 0.14, 0.05], [0.24 * s, 0.42, 0.02], 0.055),
        spike(b, [0.05 * s, 0.17, -0.08], [0.1 * s, 0.36, -0.16], 0.045),
      ];
    }),
    arm(0.44, 0.44, [0.1, 0.1, 0.078, 0.095, 0.068], { color: AL.soot, mat: 'leather', sides: 7 }),
    slab('forearm_L', [[-0.09, -0.36], [0.08, -0.38], [0.12, -0.06], [0.0, 0.05], [-0.12, -0.04]], 0.07, [0.07, 0, 0.0], [0, 90, 0], OBS, { mirror: true }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.075, -0.4], [0.1, -0.26], [0.125, -0.06]], sides: 8, color: AL.iron, mat: 'metal', mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.13, 0.15, 0.15], round: 0.45, segs: 0, pos: [0, -0.07, 0.015], color: AL.iron, mat: 'metal', mirror: true },
    leg(0.48, 0.45, [0.13, 0.125, 0.095, 0.105, 0.08], { color: AL.soot, mat: 'leather', sides: 7 }),
    slab('thigh_L', [[-0.09, -0.3], [0.09, -0.3], [0.12, -0.02], [-0.1, 0.0]], 0.06, [0.03, -0.06, 0.11], [0, 10, 0], AL.iron, { mat: 'metal', mirror: true }),
    slab('shin_L', [[-0.07, -0.4], [0.07, -0.4], [0.1, -0.06], [0.03, 0.12], [-0.03, 0.12], [-0.1, -0.06]], 0.08, [0.0, -0.01, 0.09], [2, 0, 0], OBS, { mirror: true }),
    { shape: 'lathe', bone: 'shin_L', profile: [[0.088, -0.38], [0.12, -0.16], [0.108, 0.0]], sides: 8, color: AL.iron, mat: 'metal', mirror: true },
    boot(0.38, 0.088, 0.13, { color: AL.iron, mat: 'metal', sides: 7 }),
    // cloak: a charred under-cloak, over it five strips of hanging ash, rags where they are sewn to the collar
    { shape: 'ribbon', bone: '', chain: 'ash_2', width: 0.62, width2: 1.12, cols: 12, folds: 5, foldDepth: 0.06, bow: 0.12, rows: 1, jag: 0.9, color: AL.ashDeep, mat: 'cloth' },
    ...[0, 1, 2, 3, 4].map((i): PartDef => ({ shape: 'ribbon', bone: '', chain: 'ash_' + i, width: 0.22, width2: [0.34, 0.26, 0.38, 0.28, 0.32][i], cols: 6, folds: 2, foldDepth: 0.06, rows: 1, jag: 1, color: [AL.ash, AL.ashDark, AL.ash, AL.ash, AL.ashDark][i], mat: 'cloth' })),
    tufts('chest', [0, 0.26, -0.03], 0.36, 0.25, [{ y: -0.04, n: 13, len: 0.36, droop: 72, w: 0.24 }, { y: 0.04, k: 0.86, n: 11, len: 0.26, droop: 58, w: 0.28 }], { color: AL.ash, mat: 'cloth', seed: 12, arc: [96, 264] }),
    // chain wound around the sword arm
    ...[-0.1, -0.19, -0.28].map((y, i): PartDef => ({ shape: 'torus', bone: 'forearm_R', r: 0.125 - i * 0.012, tube: 0.026, segs: 10, sides: 4, pos: [0, y, 0], rot: [12, 0, i % 2 ? 10 : -8], color: AL.ironLight, mat: 'metal' })),
    { shape: 'chain', bone: '', chain: 'chain', link: { shape: 'torus', bone: '', r: 0.05, tube: 0.016, segs: 7, sides: 3, pos: [0, -0.075, 0], rot: [90, 45, 0], scale: [1, 1, 1.5], color: AL.ironLight, mat: 'metal' } },
  ],
  held: { grip: 'none', parts: [...inHand(greatsword, 'R', 1), ...inHand(staff, 'L', 1)] },
  portrait: { yaw: 22, center: 0.72, zoom: 1.0 },
};
