/**
 * Flüsterwald enemies — material language: bark, moss, bioluminescent turquoise.
 *   fw_dornling   small thorn imp (humanoid, swarm): big seed-pod head, thorn crown, long clawed arms
 *   fw_moderwolf  rot wolf (quadruped): lean bark-and-bone body, moss mane, glowing ribs
 *   fw_nebelhexe  mist witch (floater): bent hat, tattered trailing robe, lantern staff
 */
import { leafOutline, place, radial } from '../compose';
import { registerModelRecipe } from '../registry';
import type { ModelRecipe, Palette, PartDef } from '../types';

export const FW_PALETTE: Palette = { base: 0x4a3a2a, secondary: 0x4c6b34, metal: 0x77705e, skin: 0x8b7450, accent: 0x35e8cc, dark: 0x1e1812, bone: 0xcfc4a2 };

// ── fw_dornling ────────────────────────────────────────────────────────────────────────────────────────────

const dornling: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { hipY: 0.6, hipW: 0.1, spineY: 0.7, chestY: 0.84, neckY: 1.02, headY: 1.08, shoulderW: 0.21, shoulderY: 0.98, upperArm: 0.27, foreArm: 0.27, thigh: 0.27, shin: 0.25, headZ: 0.05 },
  palette: FW_PALETTE,
  scale: 0.8,
  glow: 1.4,
  shadowRadius: 0.42,
  anim: { walkSpeed: 1.5, runSpeed: 4.0, lean: 12, idleScale: 1.6 },
  parts: [
    // knotted body
    { shape: 'sphere', bone: 'hips', r: 0.17, squash: [1, 0.8, 0.9], pos: [0, 0.02, 0], color: 'base' },
    { shape: 'sphere', bone: 'chest', r: 0.2, squash: [1.05, 0.95, 0.9], pos: [0, 0.03, 0], color: 'base', shade: 1.1 },
    { shape: 'box', bone: 'spine', size: [0.2, 0.16, 0.17], pos: [0, 0.04, 0], color: 'dark' },
    // glowing sap heart
    { shape: 'crystal', bone: 'chest', r: 0.06, h: 0.14, pos: [0, 0.02, 0.17], color: 'accent', emissive: 1 },
    // back thorns
    { shape: 'horn', bone: 'chest', r: 0.05, len: 0.3, curve: 40, pos: [0, 0.12, -0.12], rot: [-70, 0, 0], color: 'dark', sides: 4 },
    { shape: 'horn', bone: 'chest', r: 0.04, len: 0.22, curve: 40, pos: [0.1, 0.06, -0.12], rot: [-75, 30, 0], color: 'dark', sides: 4, mirror: true },
    { shape: 'horn', bone: 'hips', r: 0.035, len: 0.18, curve: 30, pos: [0, 0.06, -0.12], rot: [-95, 0, 0], color: 'dark', sides: 4 },
    // big seed-pod head with a thorn crown and two lantern eyes
    { shape: 'sphere', bone: 'head', r: 0.2, detail: 1, squash: [1, 0.86, 1.02], pos: [0, 0.1, 0.02], color: 'skin' },
    { shape: 'cone', bone: 'head', r: 0.17, h: 0.3, pos: [0, 0.18, -0.02], rot: [-24, 0, 0], color: 'secondary', sides: 6 },
    ...radial({ shape: 'horn', bone: 'head', r: 0.035, len: 0.22, curve: 35, color: 'dark', sides: 4 }, 5, 0.14, { y: 0.2, startDeg: 110, arcDeg: 140, tiltDeg: -58 }),
    { shape: 'sphere', bone: 'head', r: 0.05, squash: [1, 1.2, 0.6], pos: [0.085, 0.1, 0.185], color: 'accent', emissive: 1, mirror: true },
    { shape: 'box', bone: 'head', size: [0.16, 0.035, 0.05], pos: [0, 0, 0.18], color: 'dark' },
    { shape: 'extrude', bone: 'head', outline: leafOutline(0.07, 0.24), depth: 0.015, pos: [0.19, 0.08, 0], rot: [0, 0, -70], color: 'secondary', mirror: true },
    // long thin arms with three claws
    { shape: 'cyl', bone: 'upperarm_L', r: 0.04, r2: 0.05, h: 0.28, pos: [0, -0.13, 0], color: 'base', sides: 5, mirror: true },
    { shape: 'cone', bone: 'upperarm_L', r: 0.045, h: 0.16, pos: [0.02, 0.02, -0.02], rot: [-30, 0, -40], color: 'dark', sides: 4, mirror: true },
    { shape: 'cyl', bone: 'forearm_L', r: 0.05, r2: 0.035, h: 0.28, pos: [0, -0.13, 0], color: 'skin', sides: 5, mirror: true },
    { shape: 'box', bone: 'hand_L', size: [0.1, 0.08, 0.09], pos: [0, -0.03, 0], color: 'dark', mirror: true },
    { shape: 'horn', bone: 'hand_L', r: 0.025, len: 0.2, curve: 50, pos: [0, -0.06, 0.02], rot: [150, 0, 0], color: 'bone', sides: 4, mirror: true },
    { shape: 'horn', bone: 'hand_L', r: 0.022, len: 0.18, curve: 50, pos: [0.04, -0.06, 0.01], rot: [150, 0, -20], color: 'bone', sides: 4, mirror: true },
    { shape: 'horn', bone: 'hand_L', r: 0.022, len: 0.18, curve: 50, pos: [-0.04, -0.06, 0.01], rot: [150, 0, 20], color: 'bone', sides: 4, mirror: true },
    // spindly legs, root feet
    { shape: 'cyl', bone: 'thigh_L', r: 0.045, r2: 0.06, h: 0.28, pos: [0, -0.13, 0], color: 'base', sides: 5, mirror: true },
    { shape: 'cyl', bone: 'shin_L', r: 0.05, r2: 0.04, h: 0.26, pos: [0, -0.12, 0], color: 'skin', sides: 5, mirror: true },
    { shape: 'box', bone: 'foot_L', size: [0.12, 0.07, 0.24], pos: [0, -0.02, 0.05], color: 'dark', taper: [0.8, 0.7], mirror: true },
  ],
  portrait: { yaw: 20, center: 0.56, zoom: 1.0 },
};

// ── fw_moderwolf ───────────────────────────────────────────────────────────────────────────────────────────

const wolfRib: PartDef = { shape: 'box', bone: 'chest', size: [0.015, 0.2, 0.045], color: 'accent', emissive: 1 };

const moderwolf: ModelRecipe = {
  archetype: 'quadruped',
  proportions: { bodyY: 0.76, bodyLen: 0.9, legW: 0.17, upperLeg: 0.34, lowerLeg: 0.3, neckLen: 0.3, headRise: 0.16, tailSeg: 0.24 },
  palette: { ...FW_PALETTE, base: 0x3d3229, skin: 0x5b4a38 },
  scale: 1.1,
  glow: 1.4,
  shadowRadius: 0.62,
  anim: { walkSpeed: 1.9, runSpeed: 5.4, lean: 8 },
  parts: [
    // barrel chest, tucked waist, hind quarters
    { shape: 'box', bone: 'chest', size: [0.4, 0.44, 0.52], pos: [0, 0, -0.02], color: 'base', taper: [0.78, 0.9], bevel: 0.26 },
    { shape: 'box', bone: 'body', size: [0.28, 0.3, 0.44], pos: [0, 0.0, -0.1], color: 'dark', bevel: 0.2 },
    { shape: 'box', bone: 'hips', size: [0.32, 0.34, 0.36], pos: [0, 0.02, 0.02], color: 'base', taper: [0.78, 0.9], bevel: 0.26 },
    { shape: 'sphere', bone: 'hips', r: 0.15, squash: [1, 0.5, 1.2], pos: [0, 0.18, 0.04], color: 'secondary', shade: 0.85 },
    // glowing ribs on both flanks
    ...[-0.14, -0.04, 0.06].map((z, i): PartDef => ({ ...wolfRib, pos: [0.195 - i * 0.004, -0.02, z], rot: [14, 0, 6], mirror: true })),
    // moss mane and spine thorns
    { shape: 'sphere', bone: 'chest', r: 0.24, detail: 1, squash: [0.8, 0.5, 1.1], pos: [0, 0.22, 0.0], color: 'secondary' },
    { shape: 'horn', bone: 'chest', r: 0.05, len: 0.3, curve: 40, pos: [0, 0.28, 0.12], rot: [-40, 0, 0], color: 'dark', sides: 4 },
    { shape: 'horn', bone: 'chest', r: 0.045, len: 0.26, curve: 40, pos: [0, 0.28, -0.08], rot: [-50, 0, 0], color: 'dark', sides: 4 },
    { shape: 'horn', bone: 'body', r: 0.04, len: 0.22, curve: 40, pos: [0, 0.16, -0.16], rot: [-55, 0, 0], color: 'dark', sides: 4 },
    { shape: 'horn', bone: 'hips', r: 0.035, len: 0.18, curve: 40, pos: [0, 0.2, 0.0], rot: [-60, 0, 0], color: 'dark', sides: 4 },
    // neck + ruff
    { shape: 'box', bone: 'neck', size: [0.24, 0.26, 0.34], pos: [0, 0.02, 0.06], rot: [-28, 0, 0], color: 'base', taper: 0.8 },
    { shape: 'box', bone: 'neck', size: [0.3, 0.2, 0.16], pos: [0, 0.04, -0.04], rot: [-28, 0, 0], color: 'secondary', bevel: 0.25 },
    // wolf skull: cranium, long tapering snout, bone plate from brow to nose, lantern eyes, tall ears
    { shape: 'box', bone: 'head', size: [0.22, 0.19, 0.22], pos: [0, 0.03, -0.01], color: 'base', bevel: 0.22 },
    { shape: 'box', bone: 'head', size: [0.15, 0.3, 0.12], pos: [0, 0.0, 0.23], rot: [90, 0, 0], color: 'skin', taper: [0.55, 0.7] },
    { shape: 'box', bone: 'head', size: [0.08, 0.025, 0.28], pos: [0, 0.07, 0.2], rot: [10, 0, 0], color: 'bone' },
    { shape: 'box', bone: 'head', size: [0.2, 0.05, 0.1], pos: [0, 0.12, 0.05], rot: [14, 0, 0], color: 'bone', bevel: 0.2 },
    { shape: 'sphere', bone: 'head', r: 0.04, pos: [0.1, 0.05, 0.1], color: 'accent', emissive: 1, mirror: true },
    { shape: 'cone', bone: 'head', r: 0.055, h: 0.26, pos: [0.08, 0.09, -0.08], rot: [-24, 0, -18], color: 'dark', sides: 4, mirror: true },
    { shape: 'box', bone: 'head', size: [0.06, 0.045, 0.05], pos: [0, 0.03, 0.39], color: 'dark' },
    { shape: 'cone', bone: 'head', r: 0.018, h: 0.07, pos: [0.04, -0.05, 0.32], rot: [180, 0, 0], color: 'bone', sides: 4, mirror: true },
    // jaw with fangs
    { shape: 'box', bone: 'jaw', size: [0.13, 0.05, 0.26], pos: [0, -0.02, 0.1], color: 'dark', taper: [0.9, 1] },
    { shape: 'cone', bone: 'jaw', r: 0.018, h: 0.07, pos: [0.045, 0.0, 0.2], color: 'bone', sides: 4, mirror: true },
    // legs: strong upper, thin lower, splayed paws with claws
    { shape: 'box', bone: 'leg_FL_0', size: [0.13, 0.36, 0.18], pos: [0, -0.16, 0], color: 'base', taper: 1.3, mirror: true },
    { shape: 'box', bone: 'leg_FL_1', size: [0.085, 0.3, 0.1], pos: [0, -0.15, 0.01], color: 'skin', mirror: true },
    { shape: 'box', bone: 'leg_FL_2', size: [0.13, 0.08, 0.2], pos: [0, -0.02, 0.04], color: 'dark', taper: [0.85, 0.8], mirror: true },
    { shape: 'cone', bone: 'leg_FL_2', r: 0.02, h: 0.09, pos: [0.035, -0.035, 0.13], rot: [100, 0, 0], color: 'bone', sides: 3, mirror: true },
    { shape: 'cone', bone: 'leg_FL_2', r: 0.02, h: 0.09, pos: [-0.035, -0.035, 0.13], rot: [100, 0, 0], color: 'bone', sides: 3, mirror: true },
    { shape: 'box', bone: 'leg_BL_0', size: [0.14, 0.38, 0.24], pos: [0, -0.16, -0.02], rot: [-10, 0, 0], color: 'base', taper: 1.35, mirror: true },
    { shape: 'box', bone: 'leg_BL_1', size: [0.08, 0.32, 0.1], pos: [0, -0.15, 0.03], rot: [10, 0, 0], color: 'skin', mirror: true },
    { shape: 'box', bone: 'leg_BL_2', size: [0.12, 0.08, 0.2], pos: [0, -0.02, 0.04], color: 'dark', taper: [0.85, 0.8], mirror: true },
    // ragged tail: segments shrink towards a glowing wisp
    { shape: 'chain', bone: '', chain: 'tail', shrink: 0.82, link: { shape: 'box', bone: '', size: [0.12, 0.12, 0.26], pos: [0, -0.01, -0.11], color: 'secondary', shade: 0.8, taper: [1, 1], bevel: 0.2 } },
    { shape: 'crystal', bone: 'tail_2', r: 0.05, h: 0.16, pos: [0, 0, -0.22], rot: [-90, 0, 0], color: 'accent', emissive: 1 },
  ],
  portrait: { yaw: 38, center: 0.5, zoom: 1.0 },
};

// ── fw_nebelhexe ───────────────────────────────────────────────────────────────────────────────────────────

const staff: PartDef[] = [
  { shape: 'cyl', bone: '', r: 0.022, r2: 0.03, h: 1.5, pos: [0, 0.0, 0], color: 'dark', sides: 5 },
  { shape: 'horn', bone: '', r: 0.03, len: 0.46, curve: 150, pos: [0, 0.74, 0], rot: [0, 0, 0], color: 'dark', sides: 4, segs: 6, tip: 0.5 },
  // hanging lantern of fog light
  { shape: 'cyl', bone: '', r: 0.008, h: 0.14, pos: [0, 0.83, 0.3], color: 'metal', sides: 3 },
  { shape: 'crystal', bone: '', r: 0.085, h: 0.2, pos: [0, 0.68, 0.3], color: 'accent', emissive: 1, sides: 5, mid: 0.5 },
  { shape: 'cone', bone: '', r: 0.07, h: 0.07, pos: [0, 0.77, 0.3], color: 'metal', sides: 5 },
];

const nebelhexe: ModelRecipe = {
  archetype: 'floater',
  proportions: { hipY: 0.95, chestY: 1.22, neckY: 1.43, headY: 1.48, shoulderW: 0.2, shoulderY: 1.36, upperArm: 0.3, foreArm: 0.3, tailSeg: 0.28 },
  palette: { base: 0x2c3a3a, secondary: 0x45604a, metal: 0x6f6a58, skin: 0x9aa58c, accent: 0x35e8cc, dark: 0x121a1b, bone: 0xcfc4a2 },
  glow: 1.5,
  height: 2.05,
  shadowRadius: 0.5,
  anim: { hover: 0.22, bob: 0.07, walkSpeed: 1.2, runSpeed: 3.4, lean: 8 },
  chains: [
    { name: 'veil', bone: 'head', pos: [0, 0.1, -0.14], dir: [0, -1, -0.4], segments: 3, segLen: 0.22, stiffness: 26, damping: 5, drag: 1.6, sway: 5 },
    { name: 'sleeve_L', bone: 'forearm_L', pos: [0, -0.2, -0.03], dir: [0, -1, -0.15], segments: 2, segLen: 0.2, stiffness: 30, damping: 5, drag: 1.4, sway: 5 },
    { name: 'sleeve_R', bone: 'forearm_R', pos: [0, -0.2, -0.03], dir: [0, -1, -0.15], segments: 2, segLen: 0.2, stiffness: 30, damping: 5, drag: 1.4, sway: 5 },
  ],
  parts: [
    // robe: bell at the hips, three tattered tiers trailing on the tail chain
    { shape: 'lathe', bone: 'hips', profile: [[0.27, -0.2], [0.23, -0.06], [0.17, 0.16]], sides: 7, color: 'base' },
    { shape: 'chain', bone: '', chain: 'tail', shrink: 0.8, link: { shape: 'lathe', bone: '', profile: [[0.2, -0.3], [0.3, -0.2], [0.26, 0.02]], sides: 7, color: 'base', shade: 0.85 } },
    { shape: 'cone', bone: 'tail_2', r: 0.11, h: 0.3, pos: [0, -0.2, 0], rot: [180, 0, 0], color: 'dark', sides: 5 },
    // faint glow inside the robe
    { shape: 'sphere', bone: 'tail_0', r: 0.1, pos: [0, -0.2, 0], color: 'accent', emissive: 0.6 },
    // hunched torso, leaf mantle
    { shape: 'box', bone: 'chest', size: [0.3, 0.3, 0.22], pos: [0, 0.03, 0], color: 'base', taper: 1.15, bevel: 0.2 },
    ...radial({ shape: 'extrude', bone: 'chest', outline: leafOutline(0.1, 0.34), depth: 0.02, color: 'secondary', rot: [0, 0, 0] }, 7, 0.13, { y: 0.17, tiltDeg: 118 }),
    // a pale mask with lantern eyes under a bent hat that sits far back
    { shape: 'sphere', bone: 'head', r: 0.12, pos: [0, 0.08, 0.0], color: 'dark' },
    { shape: 'box', bone: 'head', size: [0.14, 0.17, 0.05], pos: [0, 0.06, 0.1], rot: [-8, 0, 0], color: 'bone', shade: 0.85, taper: [1.25, 1], bevel: 0.2 },
    { shape: 'sphere', bone: 'head', r: 0.03, squash: [1.2, 0.7, 0.6], pos: [0.04, 0.09, 0.132], color: 'accent', emissive: 1, mirror: true },
    { shape: 'lathe', bone: 'head', profile: [[0.31, 0.02], [0.27, 0.07], [0.13, 0.11]], sides: 8, pos: [0, 0.13, -0.07], rot: [-24, 0, 0], color: 'secondary', shade: 0.7 },
    { shape: 'horn', bone: 'head', r: 0.13, len: 0.62, curve: -100, pos: [0, 0.22, -0.11], rot: [-24, 0, 0], color: 'secondary', shade: 0.7, sides: 6, segs: 6 },
    { shape: 'ribbon', bone: '', chain: 'veil', width: 0.3, width2: 0.16, color: 'base', shade: 0.7, jag: 0.5 },
    // twig antlers through the hat
    { shape: 'horn', bone: 'head', r: 0.022, len: 0.3, curve: 40, pos: [0.14, 0.2, 0.02], rot: [0, 90, -40], color: 'bone', sides: 4, mirror: true },
    // long thin arms, ragged sleeves, claw hands
    { shape: 'cyl', bone: 'upperarm_L', r: 0.04, r2: 0.055, h: 0.3, pos: [0, -0.15, 0], color: 'base', sides: 5, mirror: true },
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.1, -0.24], [0.04, 0.02]], sides: 5, color: 'base', mirror: true },
    { shape: 'ribbon', bone: '', chain: 'sleeve_L', width: 0.16, width2: 0.05, color: 'base', shade: 0.75, mirror: true },
    { shape: 'box', bone: 'hand_L', size: [0.06, 0.08, 0.06], pos: [0, -0.03, 0], color: 'skin', mirror: true },
    { shape: 'horn', bone: 'hand_L', r: 0.016, len: 0.16, curve: 40, pos: [0, -0.06, 0.02], rot: [160, 0, 0], color: 'skin', sides: 3, mirror: true },
    { shape: 'horn', bone: 'hand_L', r: 0.016, len: 0.15, curve: 40, pos: [0.03, -0.06, 0.0], rot: [160, 0, -24], color: 'skin', sides: 3, mirror: true },
    { shape: 'horn', bone: 'hand_L', r: 0.016, len: 0.15, curve: 40, pos: [-0.03, -0.06, 0.0], rot: [160, 0, 24], color: 'skin', sides: 3, mirror: true },
  ],
  held: { grip: 'staff', parts: place(staff, { bone: 'hand_R', pos: [0, -0.07, 0.03], rot: [90, 0, 0] }) },
  portrait: { yaw: -24, center: 0.6, zoom: 1.08 },
};

registerModelRecipe('fw_dornling', dornling);
registerModelRecipe('fw_moderwolf', moderwolf);
registerModelRecipe('fw_nebelhexe', nebelhexe);
