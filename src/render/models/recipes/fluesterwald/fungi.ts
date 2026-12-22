/**
 * fw_sporenschuetze — walking toadstool that bends its own cap back like a catapult and flings the spore ball in it.
 * fw_irrlicht — will-o'-wisp: a turquoise flame that wears the mask of whoever it led astray last.
 */
import { arm, leg, tine, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { FW_PALETTE } from './shared';

const FLESH = 0x9c8f78;
const CAP = 0x5b414c;

/** Point on the tilted cap (azimuth, 0..1 from the top to the rim). */
const capAt = (az: number, u: number): [number, number, number] => {
  const a = (az * Math.PI) / 180;
  const r = 0.55 * Math.sin(Math.min(1, u * 1.02) * 1.5708);
  return [Math.sin(a) * r, 0.42 - 0.5 * (1 - Math.cos(u * 1.5)), Math.cos(a) * r];
};

export const sporenschuetze: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { hipY: 0.52, hipW: 0.12, spineY: 0.66, chestY: 0.9, neckY: 1.12, headY: 1.2, headZ: 0.04, shoulderW: 0.2, shoulderY: 1.02, upperArm: 0.28, foreArm: 0.3, thigh: 0.24, shin: 0.21 },
  palette: { ...FW_PALETTE, base: CAP, secondary: 0xb3a586, skin: FLESH, accent: 0xb4e04a, dark: 0x3a2a34 },
  scale: 1.0,
  glow: 1.5,
  height: 1.75,
  shadowRadius: 0.5,
  anim: { walkSpeed: 1.2, runSpeed: 3.0, idleScale: 1.6, lean: 6 },
  parts: [
    // a stalk of a body: swollen foot, narrow neck, torn ring
    torso([[0, -0.2, 0, 0.19, 0.18], [0, 0.0, 0, 0.225, 0.21], [0, 0.18, 0.0, 0.18, 0.17], [0, 0.4, 0.02, 0.14, 0.135], [0, 0.62, 0.05, 0.115, 0.11]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: 'skin', mat: 'skin', sides: 9, subdiv: 0 }),
    { shape: 'lathe', bone: 'chest', profile: [[0.3, -0.13], [0.24, -0.03], [0.15, 0.03], [0.12, 0.06]], sides: 18, subdiv: 0, lobes: 9, lobeDepth: 0.16, lobeFade: 0.7, pos: [0, 0.06, 0.02], rot: [6, 0, 5], color: 'secondary', shade: 0.92, mat: 'skin' },
    tufts('hips', [0, 0.0, 0], 0.2, 0.19, [{ y: -0.02, n: 11, len: 0.26, droop: 74, w: 0.24 }], { color: 0x5f6a44, mat: 'foliage', seed: 4 }),
    // cap: bent back, the gills show; pale warts
    { shape: 'lathe', bone: 'head', profile: [[0.09, 0.02], [0.3, -0.03], [0.5, -0.12]], sides: 36, subdiv: 0, lobes: 18, lobeDepth: 0.09, lobeFade: 0.2, pos: [0, 0.06, -0.06], rot: [-38, 0, 5], color: 'secondary', shade: 0.6, mat: 'skin' },
    { shape: 'lathe', bone: 'head', profile: [[0.49, -0.17], [0.57, -0.16], [0.52, 0.03], [0.36, 0.2], [0.23, 0.36], [0.15, 0.44], [0.07, 0.36]], sides: 21, subdiv: 1, lobes: 7, lobeDepth: 0.1, lobeFade: 0.65, pos: [0, 0.06, -0.06], rot: [-38, 0, 5], color: 'base', mat: 'skin' },
    ...([[24, 0.66, 0.06], [-46, 0.55, 0.075], [82, 0.7, 0.05], [-96, 0.78, 0.06], [150, 0.7, 0.07], [-8, 0.86, 0.04]] as const).map(([a, u, r]): PartDef => {
      const p = capAt(a, u);
      const t = (-38 * Math.PI) / 180;
      return { shape: 'sphere', bone: 'head', r, detail: 0, squash: [1.3, 0.4, 1], pos: [p[0] * 0.95, 0.06 + p[1] * Math.cos(t) - p[2] * Math.sin(t) + 0.005, -0.06 + p[1] * Math.sin(t) + p[2] * Math.cos(t)], rot: [(a > 90 || a < -90 ? -24 - u * 45 : -24 + u * 50) * Math.abs(Math.cos((a * Math.PI) / 180)), 0, -Math.sin((a * Math.PI) / 180) * u * 50], color: 'secondary', mat: 'skin' };
    }),
    // the loaded sling: three fingers of flesh around a ripe spore ball
    { shape: 'sphere', bone: 'head', r: 0.13, detail: 1, pos: [0, 0.42, -0.36], color: 'accent', emissive: 0.9 },
    ...[0, 120, 240].map((d): PartDef => {
      const s = Math.sin((d * Math.PI) / 180);
      const c = Math.cos((d * Math.PI) / 180);
      return tine('head', [[s * 0.1, 0.31 + c * 0.05, -0.29 + c * 0.08], [s * 0.21, 0.44 + c * 0.1, -0.36 + c * 0.17], [s * 0.13, 0.6 + c * 0.04, -0.44 + c * 0.1]], 0.045, { color: 'base', mat: 'skin', sides: 4, subdiv: 0, tip: 0.012 });
    }),
    // threads of slime hang from the rim
    ...[-72, -34, 30, 66, 104, -112].map((d, i): PartDef => {
      const x = Math.sin((d * Math.PI) / 180) * 0.5;
      const z = Math.cos((d * Math.PI) / 180) * 0.4;
      const y = -0.05 + Math.cos((d * Math.PI) / 180) * 0.24;
      return tine('head', [[x, y, z - 0.03], [x * 1.02, y - 0.08 - (i % 3) * 0.03, z - 0.02], [x * 1.0, y - 0.2 - (i % 3) * 0.06, z - 0.02]], 0.022, { color: 'base', mat: 'skin', sides: 4, subdiv: 0 });
    }),
    // face under the brim
    { shape: 'shell', bone: 'head', r: [0.135, 0.17, 0.1], az: [-92, 92], pol: [16, 160], thickness: 0, segs: [8, 6], pos: [0, -0.06, 0.07], rot: [-10, 0, 0], color: 'bone' },
    { shape: 'sphere', bone: 'head', r: 0.045, detail: 0, squash: [1, 0.8, 0.4], pos: [0.055, -0.035, 0.152], rot: [-10, 22, 20], color: 'dark', mirror: true },
    { shape: 'sphere', bone: 'head', r: 0.026, detail: 0, pos: [0.056, -0.034, 0.165], color: 'accent', emissive: 1, mirror: true },
    { shape: 'sphere', bone: 'head', r: 0.032, detail: 0, squash: [1, 1.4, 0.4], pos: [0, -0.125, 0.15], color: 'dark' },
    // young ones on the hip and the shoulder
    ...([['chest', 0.17, 0.12, -0.09, 0.12], ['chest', 0.23, 0.0, -0.05, 0.085], ['hips', -0.2, 0.08, -0.1, 0.11]] as const).flatMap(([b, x, y, z, r]): PartDef[] => [
      { shape: 'cyl', bone: b, r: r * 0.3, r2: r * 0.22, h: 0.12, sides: 5, pos: [x, y, z], rot: [-8, 0, x > 0 ? -28 : 28], color: 'skin', mat: 'skin' },
      { shape: 'shell', bone: b, r: [r, r * 0.8, r], az: [0, 360], pol: [0, 98], thickness: 0, segs: [9, 3], pos: [x * 1.2, y + 0.05, z], rot: [-8, 0, x > 0 ? -28 : 28], color: 'base', mat: 'skin' },
    ]),
    // thin root arms and legs
    arm(0.28, 0.3, [0.055, 0.05, 0.036, 0.052, 0.036], { color: 0x7a6a58, mat: 'wood', sides: 5 }),
    ...[-0.035, 0, 0.035].map((x): PartDef => tine('hand_L', [[x * 0.6, 0.02, 0], [x * 1.6, -0.09, 0.05], [x * 1.4, -0.19, 0.03]], 0.026, { color: 0x7a6a58, mat: 'wood', sides: 4, subdiv: 0, mirror: true })),
    leg(0.24, 0.21, [0.085, 0.08, 0.06, 0.07, 0.055], { color: 0x7a6a58, mat: 'wood', sides: 6, fwd: 0.03 }),
    ...[-40, 10, 60, 170].map((a): PartDef => {
      const s = Math.sin((a * Math.PI) / 180);
      const c = Math.cos((a * Math.PI) / 180);
      return tine('foot_L', [[0, 0.05, 0], [s * 0.1, 0.02, c * 0.1], [s * 0.2, -0.04, c * 0.21]], 0.045, { color: 0x6a5b4c, mat: 'wood', sides: 4, subdiv: 0, mirror: true });
    }),
  ],
  portrait: { yaw: 24, center: 0.6, zoom: 1.0 },
};

/** A lick of flame: a flat, bent tongue. */
const lick = (bone: string, p: [number, number, number][], w: number, e: number): PartDef => ({
  shape: 'loft',
  bone,
  path: p.map(([x, y, z], i): [number, number, number, number, number] => [x, y, z, i === p.length - 1 ? 0.004 : w * (1 - i * 0.18), i === p.length - 1 ? 0.004 : w * 0.45]),
  sides: 6,
  subdiv: 1,
  color: 'accent',
  emissive: e,
});

export const irrlicht: ModelRecipe = {
  archetype: 'floater',
  proportions: { hipY: 0.98, chestY: 1.12, neckY: 1.2, headY: 1.22, shoulderW: 0.1, shoulderY: 1.12, tailSeg: 0.2 },
  palette: { ...FW_PALETTE, accent: 0x38e8d4, dark: 0x173038 },
  scale: 1.15,
  glow: 1.25,
  height: 1.8,
  shadowRadius: 0.3,
  anim: { hover: 0.1, bob: 0.12, walkSpeed: 1.6, runSpeed: 4.2, lean: 16, idleScale: 1.8 },
  spinners: [{ name: 'orbit', bone: 'hips', pos: [0, 0.16, 0], spin: 110, bob: 0.05, bobHz: 0.7, tilt: [14, 8] }],
  parts: [
    // flame: a dim shell of drawn light, tongues swept back, a pale heart
    { shape: 'loft', bone: 'head', path: [[0, -0.3, -0.02, 0.05], [0, -0.17, -0.02, 0.19, 0.17], [0, 0.02, -0.04, 0.245, 0.22], [0, 0.2, -0.1, 0.18, 0.16], [0.02, 0.36, -0.19, 0.09, 0.08], [0.05, 0.54, -0.27, 0.006]], sides: 10, subdiv: 1, color: 0x1f8f92, emissive: 0.42 },
    lick('head', [[0.12, 0.05, -0.06], [0.24, 0.24, -0.14], [0.2, 0.46, -0.24]], 0.085, 0.7),
    lick('head', [[-0.13, 0.04, -0.06], [-0.25, 0.2, -0.12], [-0.27, 0.38, -0.22]], 0.08, 0.7),
    lick('head', [[0.03, 0.16, 0.05], [-0.03, 0.36, 0.0], [0.05, 0.58, -0.1]], 0.085, 0.85),
    lick('head', [[-0.05, 0.1, -0.16], [-0.08, 0.3, -0.27], [-0.02, 0.48, -0.42]], 0.08, 0.55),
    // stolen mask, a size too small
    { shape: 'shell', bone: 'head', r: [0.17, 0.205, 0.115], az: [-94, 94], pol: [12, 164], thickness: 0, segs: [9, 7], pos: [0, -0.02, 0.12], rot: [-16, 0, 6], color: 'bone' },
    { shape: 'extrude', bone: 'head', outline: [[0, -0.1], [0.03, 0.03], [0, 0.1], [-0.03, 0.03]], depth: 0.05, bevel: 0.012, pos: [0.005, -0.06, 0.225], rot: [-16, 0, 6], color: 'bone', shade: 1.05 },
    { shape: 'sphere', bone: 'head', r: 0.055, detail: 0, squash: [1, 1.15, 0.4], pos: [0.077, 0.02, 0.218], rot: [-16, 24, 14], color: 'dark', mirror: true },
    { shape: 'sphere', bone: 'head', r: 0.03, detail: 0, pos: [0.078, 0.022, 0.236], color: 'accent', emissive: 1, mirror: true },
    tine('head', [[0.1, 0.12, 0.1], [0.2, 0.24, 0.06], [0.22, 0.38, 0.02]], 0.02, { sides: 4, mirror: true, subdiv: 0 }),
    tine('head', [[0.17, 0.2, 0.07], [0.28, 0.25, 0.09], [0.33, 0.34, 0.08]], 0.013, { sides: 4, mirror: true, subdiv: 0 }),
    // tail of sparks
    tufts('tail_0', [0, 0.14, 0], 0.13, 0.13, [{ y: -0.02, n: 7, len: 0.36, droop: 78, w: 0.22 }], { color: 'accent', mat: 'crystal', seed: 3, shade: 0.8 }),
    { shape: 'loft', bone: 'tail_0', path: [[0, 0.1, 0, 0.1], [0.03, -0.06, -0.03, 0.075], [-0.03, -0.26, -0.07, 0.045], [0.02, -0.48, -0.12, 0.005]], bones: ['tail_0', 'tail_0', 'tail_1', 'tail_2'], sides: 6, subdiv: 1, color: 'accent', emissive: 0.6 },
    // what it led into the bog: a ring, a leaf, a tooth
    { shape: 'torus', bone: 'orbit', r: 0.055, tube: 0.013, segs: 9, sides: 4, pos: [0.42, 0.02, 0], rot: [60, 0, 0], color: 0xd9b25e, mat: 'metal' },
    { shape: 'crystal', bone: 'orbit', r: 0.03, h: 0.12, pos: [-0.24, 0.06, 0.34], rot: [20, 0, 30], color: 'bone' },
    { shape: 'crystal', bone: 'orbit', r: 0.036, h: 0.1, pos: [-0.22, -0.04, -0.36], rot: [50, 0, 0], color: 'accent', emissive: 0.9 },
  ],
  portrait: { yaw: 18, center: 0.7, zoom: 0.9 },
};
