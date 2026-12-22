/** Doppelgänger of the Schatten and the guardian of light called by the Paladin. */
import { arm, boot, leg, tine, torso } from '../../../anatomy';
import { place, radial } from '../../../compose';
import { getModelRecipe, registerModelRecipe } from '../../../registry';
import type { ModelRecipe, PartDef } from '../../../types';
import '../schatten';
import { GILT } from '../shared';
import { GUARDIAN } from './moves';

// ── Doppelgänger: the same figure, cut out of night — flat violet body, burning outlines of scarf and eyes ────
{
  const src = getModelRecipe('schatten') as ModelRecipe;
  const drop = (p: PartDef): boolean => p.color === GILT || p.shape === 'torus' || (p.shape === 'extrude' && p.bone === 'thigh_R');
  registerModelRecipe('summon_doppelgaenger', {
    ...src,
    palette: { base: 0x45307a, secondary: 0xb060ff, metal: 0x5c469a, skin: 0x45307a, accent: 0xd9a0ff, dark: 0x2c2054, bone: 0x8f78d0 },
    glow: 1.5,
    parts: src.parts.filter((p) => !drop(p)).map((p): PartDef => ({ ...p, mat: p.emissive ? p.mat : 'cloth', dye: undefined, color: typeof p.color === 'number' ? 'dark' : p.color, ...(p.shape === 'ribbon' && p.color === 'secondary' ? { color: 'accent', emissive: 0.8 } : {}) })),
    weapons: undefined,
    held: src.weapons?.dolche,
  });
}

// ── Lichtwächter: empty armour, the light stands inside ───────────────────────────────────────────────────
const IVORY = 0xa89c7c;
const waechter: ModelRecipe = {
  archetype: 'humanoid',
  proportions: GUARDIAN,
  palette: { base: IVORY, secondary: 0xfff0b8, metal: 0xc99a50, skin: IVORY, accent: 0xffdc6a, dark: 0x4a4034, bone: 0xe9dfc6 },
  glow: 1.7,
  height: 2.1,
  shadowRadius: 0.62,
  anim: { walkSpeed: 1.6, runSpeed: 4.4, lean: 5, set: 'summon_lichtwaechter' },
  spinners: [{ name: 'halo', bone: 'chest', pos: [0, 0.42, -0.2], spin: -20, bob: 0.015, bobHz: 0.3, tilt: [64, 0] }],
  chains: [
    { name: 'wingL', bone: 'chest', pos: [0.12, 0.2, -0.16], dir: [0.42, -1, -0.5], segments: 3, segLen: 0.3, stiffness: 40, damping: 6, drag: 1.2, sway: 3, hang: 0.5 },
    { name: 'wingR', bone: 'chest', pos: [-0.12, 0.2, -0.16], dir: [-0.42, -1, -0.5], segments: 3, segLen: 0.3, stiffness: 40, damping: 6, drag: 1.2, sway: 3, hang: 0.5 },
  ],
  parts: [
    // body of light seen through the gaps of the plate
    torso([[0, -0.08, 0, 0.13, 0.1], [0, 0.14, 0, 0.12, 0.09], [0, 0.36, 0.01, 0.18, 0.13], [0, 0.56, 0, 0.12, 0.1]], ['hips', 'spine', 'chest', 'chest'], { color: 'secondary', sides: 8 }),
    { shape: 'loft', bone: 'spine', path: [[0, -0.06, 0.02, 0.11, 0.09], [0, 0.06, 0.02, 0.1, 0.085], [0, 0.16, 0.02, 0.12, 0.1]], sides: 8, color: 'accent', emissive: 1 },
    { shape: 'loft', bone: 'chest', path: [[0, -0.1, 0.02, 0.2, 0.16], [0, 0.06, 0.03, 0.27, 0.2], [0, 0.2, 0.01, 0.24, 0.17], [0, 0.27, 0, 0.14, 0.12]], sides: 10, power: 2.5, color: 'base', mat: 'metal', gloss: 0.5 },
    { shape: 'extrude', bone: 'chest', outline: [[0, -0.12], [0.045, 0.03], [0.15, 0.08], [0.045, 0.1], [0, 0.2], [-0.045, 0.1], [-0.15, 0.08], [-0.045, 0.03]], depth: 0.05, pos: [0, 0.03, 0.222], rot: [-4, 0, 0], color: 'accent', emissive: 1 },
    { shape: 'lathe', bone: 'hips', profile: [[0.27, -0.34], [0.21, -0.12], [0.165, 0.07]], sides: 10, squash: [1, 0.82], color: 'base', mat: 'metal', gloss: 0.4, legs: 0.7 },
    { shape: 'lathe', bone: 'hips', profile: [[0.278, -0.36], [0.27, -0.31]], sides: 10, squash: [1, 0.82], color: GILT, mat: 'metal', gloss: 0.7, legs: 0.7 },
    // shoulders like bells
    { shape: 'lathe', bone: 'chest', profile: [[0.18, -0.06], [0.165, 0.03], [0.09, 0.09], [0, 0.105]], sides: 10, pos: [0.34, 0.2, 0], rot: [0, 0, -20], color: 'base', mat: 'metal', gloss: 0.5, mirror: true },
    { shape: 'lathe', bone: 'chest', profile: [[0.17, -0.085], [0.206, -0.066], [0.17, -0.03]], sides: 10, pos: [0.34, 0.2, 0], rot: [0, 0, -20], color: GILT, mat: 'metal', gloss: 0.7, mirror: true },
    tine('chest', [[0.38, 0.32, 0], [0.44, 0.46, 0], [0.42, 0.62, 0.02]], 0.04, { color: GILT, mat: 'metal', mirror: true, sides: 5, subdiv: 0 }),
    // helm without a face: a slit of light, tall crest
    { shape: 'loft', bone: 'head', path: [[0, -0.1, 0.02, 0.09, 0.1], [0, 0.03, 0.015, 0.125, 0.14], [0, 0.16, 0, 0.11, 0.125], [0, 0.28, -0.02, 0.02, 0.03]], sides: 8, power: 2.3, color: 'base', mat: 'metal', gloss: 0.6 },
    { shape: 'extrude', bone: 'head', outline: [[0, -0.1], [0.018, 0.03], [0.075, 0.05], [0.018, 0.07], [0, 0.17], [-0.018, 0.07], [-0.075, 0.05], [-0.018, 0.03]], depth: 0.05, pos: [0, 0.01, 0.146], color: 'accent', emissive: 1 },
    tine('head', [[0, 0.22, 0.02], [0, 0.42, -0.04], [0, 0.54, -0.18]], 0.045, { color: GILT, mat: 'metal', sides: 5 }),
    { shape: 'torus', bone: 'halo', r: 0.34, tube: 0.018, segs: 22, sides: 4, color: 'accent', emissive: 1 },
    ...radial({ shape: 'cone', bone: 'halo', r: 0.026, h: 0.14, sides: 3, rot: [90, 0, 0], color: GILT, mat: 'metal', gloss: 0.8 }, 8, 0.36),
    // folded wings: long blades of pale light on spring chains
    ...(['L', 'R'] as const).flatMap((s): PartDef[] => [
      { shape: 'ribbon', bone: '', chain: 'wing' + s, width: 0.26, width2: 0.1, thickness: 0.02, cols: 5, folds: 1.5, foldDepth: 0.04, jag: 1.4, color: 'secondary' },
      ...[0, 1, 2].map((i): PartDef => tine(`wing${s}_${i}`, [[0, 0.02, -0.03], [s === 'L' ? 0.12 : -0.12, -0.18, -0.1], [s === 'L' ? 0.2 : -0.2, -0.42, -0.16]], 0.05, { color: 'secondary', mat: 'cloth', sides: 4, subdiv: 0 })),
    ]),
    arm(0.32, 0.31, [0.06, 0.055, 0.045, 0.05, 0.04], { color: 'secondary', sides: 5 }),
    { shape: 'loft', bone: 'forearm_L', path: [[0, 0.03, -0.02, 0.06], [0, -0.06, 0, 0.09], [0, -0.26, 0, 0.066]], sides: 7, color: 'base', mat: 'metal', gloss: 0.5, mirror: true },
    { shape: 'loft', bone: 'hand_L', path: [[0, 0.02, 0, 0.04], [0, -0.06, 0.02, 0.064], [0, -0.12, 0.026, 0.04]], sides: 6, color: GILT, mat: 'metal', mirror: true },
    leg(0.47, 0.45, [0.09, 0.085, 0.06, 0.066, 0.05], { color: 'secondary', sides: 5 }),
    { shape: 'loft', bone: 'shin_L', path: [[0, 0.1, 0.03, 0.05, 0.06], [0, 0.0, 0.03, 0.09, 0.095], [0, -0.2, 0.01, 0.092, 0.1], [0, -0.4, 0, 0.066, 0.07]], sides: 7, capStart: 'flat', capEnd: 'flat', color: 'base', mat: 'metal', gloss: 0.5, mirror: true },
    boot(0.32, 0.07, 0.085, { color: GILT, mat: 'metal', sides: 5 }),
    // spear of light and a tall shield
    ...place(
      [
        { shape: 'loft', bone: '', path: [[0, -0.9, 0, 0.018], [0, 0, 0, 0.026], [0, 0.9, 0, 0.024]], sides: 6, color: GILT, mat: 'metal', gloss: 0.6 },
        { shape: 'extrude', bone: '', outline: [[0, 0.82], [0.09, 0.98], [0.03, 1.06], [0, 1.44], [-0.03, 1.06], [-0.09, 0.98]], depth: 0.04, bevel: 0.015, color: 'accent', emissive: 1 },
      ],
      { bone: 'hand_R', pos: [0, -0.07, 0.03], rot: [90, 0, 0] },
    ),
    ...place(
      [
        { shape: 'extrude', bone: '', outline: [[0, -0.66], [0.22, -0.42], [0.3, 0.1], [0.24, 0.42], [0, 0.54], [-0.24, 0.42], [-0.3, 0.1], [-0.22, -0.42]], depth: 0.05, bevel: 0.02, pos: [0, 0, -0.015], color: GILT, mat: 'metal', gloss: 0.7 },
        { shape: 'extrude', bone: '', outline: [[0, -0.57], [0.18, -0.38], [0.25, 0.09], [0.2, 0.36], [0, 0.46], [-0.2, 0.36], [-0.25, 0.09], [-0.18, -0.38]], depth: 0.07, bevel: 0.03, color: 'base', mat: 'metal', gloss: 0.5 },
        { shape: 'extrude', bone: '', outline: [[0, -0.4], [0.03, 0.02], [0.17, 0.06], [0.03, 0.1], [0, 0.32], [-0.03, 0.1], [-0.17, 0.06], [-0.03, 0.02]], depth: 0.1, color: 'accent', emissive: 1 },
      ],
      { bone: 'hand_L', pos: [0, -0.02, 0.1] },
    ),
  ],
  portrait: { yaw: 22, center: 0.56, zoom: 1.0 },
};
registerModelRecipe('summon_lichtwaechter', waechter);
