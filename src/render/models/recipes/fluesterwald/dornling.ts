/** fw_dornling — thorn imp (swarm): carved seed mask, thorn crown, leaf collar, long claws. */
import { arm, leg, tine, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { DEAD_LEAF, FW_PALETTE, THORN } from './shared';

export const dornling: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { hipY: 0.6, hipW: 0.1, spineY: 0.7, chestY: 0.86, neckY: 1.03, headY: 1.08, shoulderW: 0.2, shoulderY: 0.99, upperArm: 0.3, foreArm: 0.3, thigh: 0.28, shin: 0.26, headZ: 0.07 },
  palette: FW_PALETTE,
  scale: 1.18,
  glow: 1.5,
  shadowRadius: 0.44,
  anim: { walkSpeed: 1.5, runSpeed: 4.0, lean: 14, idleScale: 1.6 },
  parts: [
    torso([[0, -0.12, 0, 0.08, 0.08], [0, 0.0, 0, 0.15, 0.14], [0, 0.14, 0.01, 0.12, 0.11], [0, 0.3, 0.0, 0.175, 0.15], [0, 0.44, 0.02, 0.08, 0.08]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: 'base', mat: 'wood', sides: 7, power: 2 }),
    // sap heart between the ribs
    { shape: 'sphere', bone: 'chest', r: 0.055, detail: 1, squash: [0.8, 1.3, 0.6], pos: [0, 0.02, 0.145], color: 'accent', emissive: 1 },
    // leaf collar and skirt
    tufts('chest', [0, 0.08, 0], 0.15, 0.14, [{ y: 0.03, n: 9, len: 0.26, droop: 46, w: 0.3 }, { y: 0.08, k: 0.7, n: 7, len: 0.2, droop: 22, w: 0.32 }], { color: 'secondary', mat: 'foliage', seed: 5 }),
    tufts('hips', [0, 0.0, 0], 0.13, 0.12, [{ y: 0.02, n: 7, len: 0.24, droop: 68, w: 0.28 }], { color: DEAD_LEAF, mat: 'foliage', seed: 9 }),
    // thorns down the back
    tine('chest', [[0, 0.1, -0.12], [0, 0.2, -0.27], [0, 0.34, -0.36]], 0.045, { color: THORN, sides: 5, subdiv: 0 }),
    tine('spine', [[0, 0.02, -0.1], [0, 0.08, -0.23], [0, 0.18, -0.3]], 0.036, { color: THORN, sides: 5, subdiv: 0 }),
    // head: a seed pod wearing a carved mask
    { shape: 'loft', bone: 'head', path: [[0, 0.06, -0.24, 0.02], [0, 0.11, -0.14, 0.13, 0.12], [0, 0.12, 0.0, 0.195, 0.175], [0, 0.1, 0.1, 0.16, 0.15]], side: [1, 0, 0], sides: 8, subdiv: 0, capEnd: 'flat', color: 'base', shade: 0.9, mat: 'wood' },
    { shape: 'shell', bone: 'head', r: [0.19, 0.215, 0.13], az: [-90, 90], pol: [18, 158], thickness: 0, segs: [8, 6], pos: [0, 0.085, 0.09], rot: [-14, 0, 0], color: 'bone', shade: 0.96 },
    { shape: 'extrude', bone: 'head', outline: [[0, -0.09], [0.035, 0.03], [0, 0.11], [-0.035, 0.03]], depth: 0.05, bevel: 0.015, pos: [0, 0.05, 0.215], rot: [-14, 0, 0], color: 'bone', shade: 1.05 },
    { shape: 'sphere', bone: 'head', r: 0.062, detail: 0, squash: [1, 0.72, 0.42], pos: [0.08, 0.125, 0.198], rot: [-14, 26, 24], color: 'dark', mirror: true },
    { shape: 'sphere', bone: 'head', r: 0.036, detail: 0, squash: [1.15, 0.7, 0.5], pos: [0.081, 0.125, 0.219], rot: [-14, 26, 24], color: 'accent', emissive: 1, mirror: true },
    { shape: 'extrude', bone: 'head', outline: [[-0.075, 0.012], [-0.05, -0.02], [-0.025, 0.008], [0, -0.024], [0.025, 0.008], [0.05, -0.02], [0.075, 0.012], [0, 0.028]], depth: 0.02, pos: [0, -0.035, 0.2], rot: [-20, 0, 0], color: 'dark', smooth: 0 },
    // thorn crown swept back
    ...[-58, -30, 0, 30, 58].map((a, i): PartDef => {
      const r = (a * Math.PI) / 180;
      const l = i === 2 ? 1.25 : i % 2 === 1 ? 1.05 : 0.8;
      return tine('head', [[Math.sin(r) * 0.13, 0.22 * Math.cos(r * 0.7) + 0.03, 0.02], [Math.sin(r) * 0.22, 0.36 * Math.cos(r * 0.6) * l, -0.07], [Math.sin(r) * 0.24, 0.5 * Math.cos(r * 0.5) * l, -0.2 * l]], 0.036, { color: THORN, sides: 5, subdiv: 1 });
    }),
    { ...tufts('head', [0, 0.16, -0.06], 0.13, 0.12, [{ y: 0, n: 5, len: 0.27, droop: 20, w: 0.26 }], { color: 'secondary', mat: 'foliage', seed: 2, arc: [120, 240] }) },
    // long arms, thorn claws
    arm(0.3, 0.3, [0.05, 0.05, 0.036, 0.056, 0.042], { color: 'base', mat: 'wood', sides: 5 }),
    tine('forearm_L', [[0, 0.02, -0.02], [0.01, 0.08, -0.1], [0.02, 0.15, -0.13]], 0.034, { color: THORN, sides: 5, subdiv: 0, mirror: true }),
    { shape: 'sphere', bone: 'hand_L', r: 0.062, detail: 0, squash: [1, 1, 0.8], pos: [0, -0.02, 0], color: 'dark', mat: 'wood', mirror: true },
    ...[-0.04, 0, 0.04].map((x): PartDef => tine('hand_L', [[x, -0.05, 0.01], [x * 1.7, -0.14, 0.05], [x * 1.5, -0.24, 0.02]], 0.022, { sides: 4, subdiv: 0, mirror: true })),
    // crooked legs on root feet
    leg(0.28, 0.26, [0.062, 0.06, 0.042, 0.05, 0.036], { color: 'base', mat: 'wood', sides: 5, fwd: 0.04 }),
    ...[-30, 8, 46].map((a): PartDef => {
      const s = Math.sin((a * Math.PI) / 180);
      const c = Math.cos((a * Math.PI) / 180);
      return tine('foot_L', [[0, 0.03, -0.01], [s * 0.09, 0.02, c * 0.09], [s * 0.18, -0.03, c * 0.19]], 0.032, { color: 'dark', mat: 'wood', sides: 4, subdiv: 0, mirror: true });
    }),
  ],
  portrait: { yaw: 20, center: 0.56, zoom: 1.0 },
};
