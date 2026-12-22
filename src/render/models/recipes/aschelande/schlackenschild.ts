/** al_schlackenschild — a man who has become the back of his shield: a door of caked slag with fire in its cracks. */
import { arm, boot, leg, torso } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { crust } from './crust';
import { AL, AL_PALETTE, band, chunk, greatHelm, lame, ring, shard } from './shared';
import { plateSkirt } from './glutsoldat';

const SLAG = 0x504a4d;
const SLAG_DARK = 0x3b373c;
const TONES = [SLAG, SLAG_DARK, AL.obsidian] as const;
/** Tower shield on the left hand, authored upright with its face towards +Z; only the front burns. */
function slagShield(): PartDef[] {
  const b = 'hand_L';
  const y = 0.1;
  const z = 0.16;
  const x = -0.3;
  return [
    // iron door behind the slag, straps and bar on its back
    { shape: 'extrude', bone: b, outline: [[-0.52, -0.92], [-0.1, -1.0], [0.44, -0.94], [0.56, -0.5], [0.54, 0.3], [0.44, 0.74], [0.12, 0.86], [-0.34, 0.8], [-0.56, 0.5], [-0.58, -0.4]], depth: 0.07, bevel: 0.02, pos: [x, y, z], color: AL.iron, mat: 'metal', smooth: 0 },
    { shape: 'rbox', bone: b, size: [0.92, 0.09, 0.05], round: 0.4, segs: 0, pos: [x, y + 0.34, z - 0.06], color: AL.leather, mat: 'leather' },
    { shape: 'rbox', bone: b, size: [0.92, 0.09, 0.05], round: 0.4, segs: 0, pos: [x, y - 0.3, z - 0.06], color: AL.leather, mat: 'leather' },
    // slag that baked onto it: floes of uneven thickness, the fire still in the cracks between them
    ...crust(b, [x, y - 0.06, z + 0.05], [0.64, 0.98, 0.2], { n: 50, seed: 8, colors: TONES, gap: 0.04, lift: 0.05, floor: -1, hollow: true, gloss: 0.15, keep: (d) => d[2] > 0.12, hot: [{ d: [0.12, -0.1, 1], a: 74 }] }),
    // two spikes of glass where a boss would sit, a scorched iron bar across the top
    shard(b, [[x - 0.05, y + 0.14, z + 0.2], [x - 0.06, y + 0.18, z + 0.4], [x - 0.02, y + 0.26, z + 0.54]], 0.085),
    shard(b, [[x + 0.24, y - 0.34, z + 0.18], [x + 0.27, y - 0.33, z + 0.34], [x + 0.32, y - 0.28, z + 0.44]], 0.065),
    { shape: 'rbox', bone: b, size: [0.98, 0.1, 0.1], round: 0.3, segs: 0, pos: [x + 0.01, y + 0.72, z + 0.08], rot: [0, 0, -4], color: AL.ironLight, mat: 'metal' },
    ring(b, [x + 0.52, y + 0.78, z], [0, 0, 20], 0.07),
  ];
}

export const schlackenschild: ModelRecipe = {
  archetype: 'heavy',
  proportions: { hipY: 0.84, hipW: 0.19, spineY: 1.0, chestY: 1.26, chestZ: 0.04, neckY: 1.52, headY: 1.56, headZ: 0.1, shoulderW: 0.42, shoulderY: 1.44, upperArm: 0.38, foreArm: 0.36, thigh: 0.39, shin: 0.36 },
  palette: { ...AL_PALETTE, metal: AL.slag },
  scale: 1.0,
  glow: 1.45,
  height: 1.8,
  shadowRadius: 0.72,
  anim: { set: 'al_schild', walkSpeed: 0.9, runSpeed: 2.2, lean: 2, tempo: 0.9 },
  parts: [
    torso([[0, -0.14, 0, 0.22, 0.19], [0, 0.04, 0, 0.27, 0.22], [0, 0.2, 0.0, 0.26, 0.21], [0, 0.44, 0.04, 0.38, 0.25], [0, 0.64, 0.04, 0.22, 0.18]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: AL.leatherDark, mat: 'leather', sides: 9 }),
    { shape: 'loft', bone: 'chest', path: [[0, -0.26, 0.0, 0.27, 0.23], [0, -0.06, 0.01, 0.35, 0.28], [0, 0.12, 0.0, 0.4, 0.27], [0, 0.26, -0.02, 0.24, 0.19]], sides: 11, subdiv: 0, power: 2.6, capStart: 'none', color: AL.iron, mat: 'metal' },
    band('chest', [0, -0.12, 0.005], 0.345, 0.275, 0.035, AL.leather),
    ...plateSkirt(0.27, 0.42, AL.iron, 8),
    ...greatHelm({ s: 1.06, color: AL.iron }),
    // slag has crept over the right shoulder and the back
    ...crust('upperarm_R', [-0.05, 0.02, 0], [0.21, 0.17, 0.21], { n: 14, seed: 3, colors: TONES, gap: 0.018, lift: 0.03, floor: -0.4, hollow: true }),
    ...crust('chest', [0, 0.1, -0.17], [0.3, 0.26, 0.15], { n: 22, seed: 19, colors: TONES, gap: 0.02, lift: 0.03, floor: -0.5, hollow: true, keep: (d) => d[2] < 0.1 }),
    lame('upperarm_L', [0, -0.01, 0], [0.19, 0.17, 0.2], [0, 0, -18], AL.iron, { mirror: false }),
    lame('upperarm_L', [0.01, -0.1, 0], [0.165, 0.14, 0.17], [0, 0, -24], AL.ironLight, { mirror: false }),
    arm(0.38, 0.36, [0.11, 0.105, 0.08, 0.1, 0.075], { color: AL.leatherDark, mat: 'leather', sides: 7 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.085, -0.32], [0.1, -0.2], [0.125, -0.08]], sides: 9, color: AL.iron, mat: 'metal', mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.13, 0.15, 0.14], round: 0.5, segs: 0, pos: [0, -0.06, 0.015], color: AL.iron, mat: 'metal', mirror: true },
    leg(0.39, 0.36, [0.13, 0.13, 0.098, 0.11, 0.085], { color: AL.leatherDark, mat: 'leather', sides: 7 }),
    { shape: 'lathe', bone: 'shin_L', profile: [[0.09, -0.3], [0.125, -0.14], [0.115, 0.02]], sides: 9, color: AL.iron, mat: 'metal', mirror: true },
    boot(0.34, 0.09, 0.12, { color: AL.soot, mat: 'metal', sides: 7 }),
  ],
  held: { grip: 'none', parts: slagShield() },
  portrait: { yaw: 40, center: 0.6, zoom: 1.05 },
};
