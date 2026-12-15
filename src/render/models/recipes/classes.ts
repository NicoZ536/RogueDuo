/**
 * Player class recipes (art direction: unmistakable top-down silhouettes).
 *   vernichter  — broad, horned pauldrons, huge two-handed weapon, ember glow
 *   arkanistin  — slender, high collar, long robe, orbiting runes, violet glow
 */
import { CLASS_WEAPONS } from '../../../shared/ids';
import { radial } from '../compose';
import { registerModelRecipe } from '../registry';
import type { ModelRecipe, PartDef } from '../types';
import { weaponSets } from '../weapons';

// ── Vernichter ─────────────────────────────────────────────────────────────────────────────────────────────

const vernichter: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { shoulderW: 0.33, shoulderY: 1.4, hipW: 0.13, chestY: 1.18, neckY: 1.46, headY: 1.53, upperArm: 0.29, foreArm: 0.27 },
  palette: { base: 0x3a3340, secondary: 0x7a1f26, metal: 0x8d8a84, skin: 0xb98a63, accent: 0xff5a26, dark: 0x1c181f, bone: 0xd8ccb0 },
  glow: 1.5,
  height: 1.95,
  shadowRadius: 0.62,
  anim: { walkSpeed: 1.7, runSpeed: 4.6 },
  chains: [
    { name: 'cape', bone: 'chest', pos: [0, 0.2, -0.2], dir: [0, -1, -0.22], segments: 3, segLen: 0.27, stiffness: 40, damping: 7, drag: 1.2, sway: 2.5 },
    { name: 'tabard', bone: 'hips', pos: [0, 0, 0.15], dir: [0, -1, 0.06], segments: 2, segLen: 0.2, stiffness: 55, damping: 8, drag: 0.7, sway: 1.5 },
  ],
  parts: [
    // pelvis, belt, tassets
    { shape: 'box', bone: 'hips', size: [0.36, 0.2, 0.26], pos: [0, 0, 0], color: 'dark', bevel: 0.15 },
    { shape: 'box', bone: 'hips', size: [0.4, 0.07, 0.3], pos: [0, 0.1, 0], color: 'metal', bevel: 0.2 },
    { shape: 'crystal', bone: 'hips', r: 0.05, h: 0.1, pos: [0, 0.1, 0.16], color: 'accent', emissive: 1 },
    { shape: 'box', bone: 'thigh_L', size: [0.2, 0.26, 0.08], pos: [0.05, -0.1, 0.08], rot: [8, 30, 6], color: 'metal', taper: 0.8, mirror: true },
    { shape: 'ribbon', bone: '', chain: 'tabard', width: 0.2, width2: 0.16, color: 'secondary', jag: 0.5 },
    // torso: waist, broad plated chest
    { shape: 'box', bone: 'spine', size: [0.34, 0.24, 0.24], pos: [0, 0.06, 0], color: 'base', taper: 1.12 },
    { shape: 'box', bone: 'chest', size: [0.5, 0.36, 0.34], pos: [0, 0.08, 0.01], color: 'base', taper: [1.22, 1.05], bevel: 0.14 },
    { shape: 'box', bone: 'chest', size: [0.34, 0.2, 0.08], pos: [0, 0.1, 0.17], rot: [-8, 0, 0], color: 'metal', taper: 0.75, bevel: 0.2 },
    { shape: 'box', bone: 'chest', size: [0.05, 0.16, 0.03], pos: [0, 0.1, 0.215], rot: [-8, 0, 0], color: 'accent', emissive: 1 },
    // fur mantle across the shoulders + cape
    { shape: 'box', bone: 'chest', size: [0.66, 0.14, 0.36], pos: [0, 0.27, -0.03], color: 'secondary', shade: 0.75, bevel: 0.3 },
    { shape: 'ribbon', bone: '', chain: 'cape', width: 0.56, width2: 0.44, color: 'secondary', jag: 0.6 },
    // neck + horned helm
    { shape: 'cyl', bone: 'neck', r: 0.075, h: 0.1, pos: [0, 0.03, 0], color: 'skin', sides: 6 },
    { shape: 'box', bone: 'head', size: [0.25, 0.27, 0.27], pos: [0, 0.12, 0.01], color: 'metal', shade: 0.72, taper: 0.86, bevel: 0.2 },
    { shape: 'box', bone: 'head', size: [0.2, 0.1, 0.06], pos: [0, 0.03, 0.14], color: 'skin', shade: 0.8 },
    { shape: 'box', bone: 'head', size: [0.19, 0.035, 0.03], pos: [0, 0.13, 0.145], color: 'accent', emissive: 1 },
    { shape: 'box', bone: 'head', size: [0.05, 0.2, 0.05], pos: [0, 0.2, 0.12], rot: [-18, 0, 0], color: 'metal' },
    { shape: 'horn', bone: 'head', r: 0.06, len: 0.4, curve: 80, pos: [0.11, 0.2, 0], rot: [-20, 90, -62], color: 'bone', sides: 5, segs: 5, mirror: true },
    // pauldrons with horns
    { shape: 'box', bone: 'upperarm_L', size: [0.32, 0.2, 0.36], pos: [0.05, 0.06, 0], rot: [0, 0, -16], color: 'metal', taper: 0.72, bevel: 0.16, mirror: true },
    { shape: 'box', bone: 'upperarm_L', size: [0.26, 0.08, 0.3], pos: [0.1, -0.06, 0], rot: [0, 0, -24], color: 'base', bevel: 0.16, mirror: true },
    { shape: 'horn', bone: 'upperarm_L', r: 0.065, len: 0.36, curve: 55, pos: [0.12, 0.14, 0], rot: [0, 90, -34], color: 'bone', sides: 5, segs: 4, mirror: true },
    { shape: 'cone', bone: 'upperarm_L', r: 0.045, h: 0.16, pos: [0.04, 0.15, 0.12], rot: [20, 0, -10], color: 'bone', sides: 4, mirror: true },
    // arms
    { shape: 'box', bone: 'upperarm_L', size: [0.15, 0.3, 0.16], pos: [0, -0.14, 0], color: 'skin', taper: 1.1, mirror: true },
    { shape: 'box', bone: 'forearm_L', size: [0.17, 0.26, 0.18], pos: [0, -0.13, 0], color: 'metal', shade: 0.85, taper: 1.25, bevel: 0.16, mirror: true },
    { shape: 'box', bone: 'forearm_L', size: [0.04, 0.16, 0.03], pos: [0.085, -0.13, 0], color: 'accent', emissive: 1, mirror: true },
    { shape: 'box', bone: 'hand_L', size: [0.14, 0.13, 0.14], pos: [0, -0.05, 0], color: 'dark', bevel: 0.2, mirror: true },
    // legs
    { shape: 'box', bone: 'thigh_L', size: [0.19, 0.42, 0.21], pos: [0, -0.2, 0], color: 'base', taper: 1.12, mirror: true },
    { shape: 'box', bone: 'shin_L', size: [0.18, 0.34, 0.2], pos: [0, -0.17, 0], color: 'metal', shade: 0.8, taper: 1.2, bevel: 0.14, mirror: true },
    { shape: 'cone', bone: 'shin_L', r: 0.06, h: 0.14, pos: [0, 0, 0.1], rot: [35, 0, 0], color: 'metal', sides: 4, mirror: true },
    { shape: 'box', bone: 'foot_L', size: [0.18, 0.11, 0.32], pos: [0, -0.02, 0.06], color: 'dark', taper: [0.9, 0.8], mirror: true },
  ],
  weapons: weaponSets(CLASS_WEAPONS.vernichter),
  portrait: { yaw: 24, center: 0.56, zoom: 1.05 },
};

// ── Arkanistin ─────────────────────────────────────────────────────────────────────────────────────────────

const runePlate: PartDef = { shape: 'extrude', bone: 'orbit', outline: [[0, -0.11], [0.06, 0], [0, 0.11], [-0.06, 0]], depth: 0.025, bevel: 0.02, color: 'accent', emissive: 1 };

const arkanistin: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { shoulderW: 0.19, shoulderY: 1.37, hipW: 0.09, chestY: 1.18, neckY: 1.44, headY: 1.53, upperArm: 0.26, foreArm: 0.25 },
  palette: { base: 0x2b2a5c, secondary: 0x6c3fa8, metal: 0xcaa75c, skin: 0xdcbfa4, accent: 0xa24dff, dark: 0x16142e, bone: 0xe6dcc8 },
  glow: 1.2,
  height: 1.9,
  shadowRadius: 0.5,
  anim: { walkSpeed: 1.6, runSpeed: 4.4, lean: 7 },
  chains: [
    { name: 'coat', bone: 'hips', pos: [0, 0.02, -0.14], dir: [0, -1, -0.3], segments: 3, segLen: 0.27, stiffness: 34, damping: 6, drag: 1.4, sway: 3 },
    { name: 'hair', bone: 'head', pos: [0, 0.12, -0.12], dir: [0, -1, -0.35], segments: 3, segLen: 0.15, stiffness: 46, damping: 6, drag: 1.2, sway: 3 },
    { name: 'sash', bone: 'hips', pos: [0.02, 0.04, 0.13], dir: [0, -1, 0.1], segments: 2, segLen: 0.24, stiffness: 50, damping: 7, drag: 0.8, sway: 2 },
  ],
  spinners: [
    { name: 'orbit', bone: 'chest', pos: [0, 0.1, 0], spin: 50, bob: 0.04, bobHz: 0.4 },
    { name: 'orbit2', bone: 'hips', pos: [0, 0.1, 0], spin: -34, bob: 0.03, bobHz: 0.3, tilt: [10, 0] },
  ],
  parts: [
    // long robe: skirt rigid on the hips, feet peek out below
    { shape: 'lathe', bone: 'hips', profile: [[0.33, -0.76], [0.29, -0.52], [0.2, -0.16], [0.165, 0.06]], sides: 8, color: 'base' },
    { shape: 'lathe', bone: 'hips', profile: [[0.345, -0.78], [0.34, -0.7]], sides: 8, color: 'metal', shade: 0.9 },
    { shape: 'ribbon', bone: '', chain: 'coat', width: 0.42, width2: 0.6, color: 'secondary', shade: 0.8, jag: 0.4 },
    { shape: 'ribbon', bone: '', chain: 'sash', width: 0.12, width2: 0.09, color: 'metal', shade: 0.9 },
    { shape: 'box', bone: 'hips', size: [0.35, 0.07, 0.25], pos: [0, 0.07, 0], color: 'metal', bevel: 0.25 },
    { shape: 'crystal', bone: 'hips', r: 0.04, h: 0.09, pos: [0, 0.07, 0.135], color: 'accent', emissive: 1 },
    // slim torso
    { shape: 'box', bone: 'spine', size: [0.24, 0.24, 0.17], pos: [0, 0.06, 0], color: 'base', taper: 1.12 },
    { shape: 'box', bone: 'chest', size: [0.3, 0.28, 0.2], pos: [0, 0.06, 0], color: 'base', taper: [1.15, 1.0], bevel: 0.15 },
    { shape: 'box', bone: 'chest', size: [0.1, 0.3, 0.03], pos: [0, 0.04, 0.105], color: 'secondary', taper: 1.6 },
    { shape: 'crystal', bone: 'chest', r: 0.045, h: 0.1, pos: [0, 0.16, 0.12], color: 'accent', emissive: 1 },
    // the high collar: three tall plates fanning behind the head
    { shape: 'box', bone: 'chest', size: [0.24, 0.4, 0.03], pos: [0, 0.37, -0.13], rot: [-12, 0, 0], color: 'secondary', taper: 1.25 },
    { shape: 'box', bone: 'chest', size: [0.17, 0.36, 0.03], pos: [0.17, 0.34, -0.07], rot: [-10, 52, 8], color: 'secondary', taper: 1.2, mirror: true },
    { shape: 'box', bone: 'chest', size: [0.24, 0.035, 0.035], pos: [0, 0.575, -0.172], rot: [-12, 0, 0], color: 'metal', scale: [1.25, 1, 1] },
    { shape: 'cone', bone: 'chest', r: 0.03, h: 0.12, pos: [0.25, 0.5, -0.02], color: 'accent', emissive: 1, sides: 4, mirror: true },
    // shoulders
    { shape: 'cone', bone: 'upperarm_L', r: 0.1, h: 0.16, pos: [0.02, 0.0, 0], rot: [0, 0, -30], color: 'metal', sides: 5, mirror: true },
    // head, hair, circlet
    { shape: 'cyl', bone: 'neck', r: 0.05, h: 0.1, pos: [0, 0.03, 0], color: 'skin', sides: 6 },
    { shape: 'sphere', bone: 'head', r: 0.125, detail: 1, squash: [0.92, 1.08, 1], pos: [0, 0.1, 0.01], color: 'skin' },
    { shape: 'sphere', bone: 'head', r: 0.135, detail: 1, squash: [1, 1, 1.05], pos: [0, 0.14, -0.04], color: 'dark' },
    { shape: 'box', bone: 'head', size: [0.1, 0.03, 0.02], pos: [0.045, 0.11, 0.125], rot: [0, -14, 0], color: 'accent', emissive: 1, scale: [0.6, 0.7, 1], mirror: true },
    { shape: 'torus', bone: 'head', r: 0.128, tube: 0.014, pos: [0, 0.18, 0], rot: [-12, 0, 0], color: 'metal', segs: 8, sides: 3 },
    { shape: 'crystal', bone: 'head', r: 0.03, h: 0.09, pos: [0, 0.2, 0.125], color: 'accent', emissive: 1 },
    { shape: 'ribbon', bone: '', chain: 'hair', width: 0.17, width2: 0.06, thickness: 0.05, color: 'dark' },
    // arms with flared sleeves
    { shape: 'box', bone: 'upperarm_L', size: [0.1, 0.27, 0.1], pos: [0, -0.13, 0], color: 'base', mirror: true },
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.115, -0.25], [0.1, -0.18], [0.05, 0.02]], sides: 6, color: 'base', mirror: true },
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.12, -0.26], [0.118, -0.22]], sides: 6, color: 'metal', mirror: true },
    { shape: 'box', bone: 'hand_L', size: [0.07, 0.1, 0.07], pos: [0, -0.04, 0], color: 'skin', mirror: true },
    // legs (mostly hidden) and boots
    { shape: 'box', bone: 'thigh_L', size: [0.12, 0.4, 0.13], pos: [0, -0.2, 0], color: 'dark', mirror: true },
    { shape: 'box', bone: 'shin_L', size: [0.11, 0.34, 0.12], pos: [0, -0.17, 0], color: 'dark', mirror: true },
    { shape: 'box', bone: 'foot_L', size: [0.11, 0.09, 0.24], pos: [0, -0.02, 0.05], color: 'secondary', shade: 0.6, taper: [0.9, 0.7], mirror: true },
    // orbiting runes (spinner bones)
    ...radial(runePlate, 3, 0.56, { y: 0.02 }),
    ...radial({ shape: 'crystal', bone: 'orbit2', r: 0.035, h: 0.11, color: 'accent', emissive: 1 }, 2, 0.48, { y: -0.1, startDeg: 40 }),
  ],
  weapons: weaponSets(CLASS_WEAPONS.arkanistin),
  portrait: { yaw: -22, center: 0.58, zoom: 1.0 },
};

registerModelRecipe('vernichter', vernichter);
registerModelRecipe('arkanistin', arkanistin);
