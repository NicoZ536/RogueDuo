/**
 * Nekromant — a hanging figure: deep cowl with a bone mask, a fan of ribs standing around the shoulders, a coat that ends
 * in rags, vertebrae down the back, three soul lights on their slow round. Tall, hunched, no visible feet when he glides.
 */
import { CLASS_WEAPONS } from '../../../../shared/ids';
import { arm, boot, leg, tine, torso, tufts } from '../../anatomy';
import { radial } from '../../compose';
import { registerModelRecipe } from '../../registry';
import type { ModelRecipe, PartDef } from '../../types';
import { weaponSets } from '../../weapons';
import './anim/nekromant';
import { HERO_BODY } from './proportions';
import { GILT, eclipseSeal, eyes, fist, hood } from './shared';
import './weapons/nekromant';

const COAT = 0x2c3b43;
const LINING = 0x3f6f6c;

/** One rib of the collar at angle `deg` (0 = front) with length factor `k`. */
const rib = (deg: number, k: number): PartDef => {
  const a = (deg * Math.PI) / 180;
  const s = Math.sin(a);
  const c = Math.cos(a);
  const at = (r: number, y: number): [number, number, number] => [s * r * 1.12, y, c * r * 0.86 - 0.03];
  return tine('chest', [at(0.17, 0.1), at(0.27, 0.14 + 0.03 * k), at(0.34, 0.24 + 0.12 * k), at(0.33, 0.33 + 0.24 * k), at(0.27, 0.38 + 0.32 * k)], 0.03 * (0.75 + 0.25 * k), { sides: 4, subdiv: 0 });
};

const nekromant: ModelRecipe = {
  archetype: 'humanoid',
  proportions: HERO_BODY.nekromant,
  palette: { base: COAT, secondary: LINING, metal: 0x8d8a78, skin: 0xa9b2a6, accent: 0x56f0dc, dark: 0x1b2028, bone: 0xddd0b0 },
  glow: 1.9,
  height: 2.0,
  shadowRadius: 0.54,
  anim: { walkSpeed: 1.6, runSpeed: 4.4, lean: 9 },
  chains: [
    { name: 'coat', bone: 'chest', pos: [0, 0.12, -0.15], dir: [0, -1, -0.26], segments: 5, segLen: 0.25, stiffness: 28, damping: 5.2, drag: 1.5, sway: 4, hang: 0.6 },
    { name: 'stole', bone: 'hips', pos: [0, 0.05, 0.13], dir: [0, -1, 0.14], segments: 3, segLen: 0.25, stiffness: 44, damping: 7, drag: 0.8, sway: 2.5, hang: 0.5 },
    { name: 'lamp', bone: 'hips', pos: [-0.17, 0.0, 0.06], dir: [-0.12, -1, 0.05], segments: 2, segLen: 0.11, stiffness: 40, damping: 3.2, drag: 1.2, sway: 5, hang: 0.9 },
  ],
  spinners: [{ name: 'orbit', bone: 'chest', pos: [0, 0.06, 0], spin: -58, bob: 0.07, bobHz: 0.36, tilt: [9, -6] }],
  parts: [
    // ── coat: narrow at the waist, wide ragged skirt, split in front ──────────────────────────────────────
    { shape: 'lathe', bone: 'hips', profile: [[0.36, -0.84], [0.32, -0.6], [0.23, -0.3], [0.165, -0.02], [0.145, 0.1]], sides: 14, lobes: 7, lobeDepth: 0.14, lobeFade: 0.9, lobeTwist: -18, color: 'base', legs: 0.65 },
    { ...tufts('hips', [0, 0, 0], 0.35, 0.35, [{ y: -0.78, n: 15, len: 0.2, droop: 82, w: 0.36 }], { color: COAT, mat: 'cloth', seed: 7, vary: 0.35 }), legs: 0.65 },
    { shape: 'ribbon', bone: '', chain: 'stole', width: 0.17, width2: 0.2, cols: 4, folds: 1, foldDepth: 0.015, jag: 0.8, color: 'secondary', dye: true },
    torso(
      [
        [0, -0.06, 0, 0.15, 0.12],
        [0, 0.08, 0, 0.125, 0.1],
        [0, 0.24, 0.004, 0.155, 0.118],
        [0, 0.4, -0.012, 0.178, 0.13],
        [0, 0.5, -0.02, 0.1, 0.09],
      ],
      ['hips', 'spine', 'chest', 'chest', 'chest'],
      { color: 'base', power: 2.2, sides: 11 },
    ),
    // rib plate over the breast
    ...[0.06, -0.01, -0.08].map((y, i): PartDef => ({ shape: 'loft', bone: 'chest', path: [[0.012, y - 0.012, 0.138 - i * 0.006, 0.013], [0.08, y + 0.012, 0.125 - i * 0.006, 0.015], [0.142 - i * 0.008, y + 0.035, 0.055, 0.012]], sides: 5, color: 'bone', mirror: true })),
    { shape: 'loft', bone: 'chest', path: [[0, 0.09, 0.135, 0.016], [0, -0.02, 0.146, 0.018], [0, -0.13, 0.12, 0.012]], sides: 5, color: 'bone' },
    { shape: 'lathe', bone: 'hips', profile: [[0.158, -0.03], [0.172, 0.01], [0.142, 0.06]], sides: 14, squash: [1, 0.82], pos: [0, 0.05, 0], color: 'dark', mat: 'leather', shade: 1.5 },
    { shape: 'loft', bone: 'hips', path: [[0, 0.0, 0.14, 0.03, 0.02], [0, 0.05, 0.155, 0.05, 0.03], [0, 0.1, 0.14, 0.042, 0.026]], side: [1, 0, 0], sides: 7, color: 'bone' },
    // ── cape of rags with vertebrae and the seal ──────────────────────────────────────────────────────────
    { shape: 'ribbon', bone: '', chain: 'coat', width: 0.42, width2: 0.92, cols: 11, folds: 3, foldDepth: 0.06, bow: 0.12, rows: 1, jag: 1.1, color: 'base', shade: 1.12 },
    ...[0, 1, 2, 3].map((i): PartDef => ({ shape: 'loft', bone: i < 2 ? 'coat_0' : 'coat_1', path: [[0, 0.03, -0.03, 0.02, 0.018], [0, 0, -0.06, 0.05 - i * 0.004, 0.026], [0, -0.035, -0.045, 0.024, 0.02]], side: [1, 0, 0], sides: 6, pos: [0, -0.02 - (i % 2) * 0.12, -(i % 2) * 0.03 - 0.02], color: 'bone' })),
    ...eclipseSeal('coat_2', 0.115, [0, -0.08, -0.1], -75),
    // ── collar of ribs: high behind, low in front ─────────────────────────────────────────────────────────
    ...[58, 88, 118, 148].map((d, i) => rib(d, 0.35 + i * 0.28)),
    ...[-58, -88, -118, -148].map((d, i) => rib(d, 0.35 + i * 0.28)),
    rib(180, 1.35),
    { shape: 'lathe', bone: 'chest', profile: [[0.225, 0.04], [0.232, 0.1], [0.17, 0.18], [0.1, 0.22]], sides: 16, lobes: 8, lobeDepth: 0.09, squash: [1, 0.8], pos: [0, 0, -0.02], color: 'secondary', dye: true, shade: 0.85 },
    tufts('chest', [0, 0, -0.02], 0.225, 0.18, [{ y: 0.065, n: 13, len: 0.17, droop: 70, w: 0.36 }], { color: LINING, mat: 'cloth', seed: 13 }),
    // skull on the left shoulder
    { shape: 'loft', bone: 'chest', path: [[0.215, 0.21, 0.075, 0.03, 0.026], [0.215, 0.235, 0.05, 0.05, 0.05], [0.215, 0.255, -0.01, 0.062, 0.06], [0.215, 0.24, -0.06, 0.036, 0.036]], sides: 8, color: 'bone' },
    { shape: 'loft', bone: 'chest', path: [[0.192, 0.24, 0.084, 0.011], [0.192, 0.242, 0.1, 0.012]], sides: 5, color: 'accent', emissive: 1 },
    { shape: 'loft', bone: 'chest', path: [[0.238, 0.24, 0.084, 0.011], [0.238, 0.242, 0.1, 0.012]], sides: 5, color: 'accent', emissive: 1 },
    // ── cowl and mask ─────────────────────────────────────────────────────────────────────────────────────
    ...hood(1.08, [0.12, -0.3], { color: 'base', shade: 1.05 }, { color: 'secondary' }),
    { shape: 'loft', bone: 'head', path: [[0, -0.1, 0.13, 0.026, 0.02], [0, -0.03, 0.165, 0.046, 0.024], [0, 0.05, 0.172, 0.07, 0.026], [0, 0.12, 0.158, 0.05, 0.022]], side: [1, 0, 0], sides: 8, subdiv: 1, color: 'bone' },
    { shape: 'loft', bone: 'head', path: [[0.012, 0.03, 0.192, 0.012, 0.01], [0.034, 0.036, 0.194, 0.02, 0.01], [0.056, 0.05, 0.182, 0.01, 0.008]], sides: 5, color: 0x14101a, mat: 'leather', mirror: true },
    eyes(0.038, 0.2, 0.034, 0.011),
    tine('head', [[0.06, 0.17, 0.1], [0.11, 0.27, 0.09], [0.12, 0.38, 0.03]], 0.02, { mirror: true, sides: 5, subdiv: 0 }),
    // ── arms: wide torn sleeves, bony hands ───────────────────────────────────────────────────────────────
    arm(0.3, 0.29, [0.062, 0.058, 0.044, 0.046, 0.032], { color: 'base', sides: 6 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.135, -0.27], [0.1, -0.16], [0.056, 0.0]], sides: 14, lobes: 5, lobeDepth: 0.16, lobeFade: 1, color: 'base', shade: 1.18, mirror: true },
    tufts('forearm_L', [0, 0, 0], 0.13, 0.13, [{ y: -0.25, n: 8, len: 0.11, droop: 78, w: 0.42 }], { color: LINING, mat: 'cloth', seed: 17 }),
    tufts('forearm_R', [0, 0, 0], 0.13, 0.13, [{ y: -0.25, n: 8, len: 0.11, droop: 78, w: 0.42 }], { color: LINING, mat: 'cloth', seed: 18 }),
    fist(0.04, { color: 'bone', mat: 'bone' }),
    leg(0.46, 0.43, [0.075, 0.075, 0.054, 0.058, 0.042], { color: 'dark', mat: 'leather', sides: 5 }),
    boot(0.27, 0.05, 0.066, { color: 'dark', mat: 'leather', sides: 5 }),
    // ── soul lamp at the belt ─────────────────────────────────────────────────────────────────────────────
    { shape: 'cyl', bone: 'lamp_0', r: 0.01, h: 0.12, sides: 4, pos: [0, -0.05, 0], color: GILT, mat: 'metal' },
    ...radial({ shape: 'loft', bone: 'lamp_1', path: [[0, 0.02, 0, 0.008], [0, -0.04, 0.045, 0.009], [0, -0.13, 0.04, 0.008], [0, -0.17, 0, 0.008]], sides: 4, color: GILT, mat: 'metal', gloss: 0.6 }, 4, 0.002),
    { shape: 'crystal', bone: 'lamp_1', r: 0.032, h: 0.11, pos: [0, -0.08, 0], color: 'accent', emissive: 1 },
    // ── soul lights (spinner): flames with a tail ─────────────────────────────────────────────────────────
    ...[0, 120, 240].flatMap((deg, i): PartDef[] => {
      const a = (deg * Math.PI) / 180;
      const p = (d: number, r: number, y: number): [number, number, number] => [Math.sin(a + d) * r, y, Math.cos(a + d) * r];
      const y = [0.16, 0.0, 0.3][i] as number;
      return [
        { shape: 'loft', bone: 'orbit', path: [[...p(-0.04, 0.6, y), 0.01], [...p(0.04, 0.6, y), 0.05], [...p(0.16, 0.6, y + 0.015), 0.036], [...p(0.42, 0.58, y + 0.05), 0.004]] as [number, number, number, number][], sides: 6, subdiv: 1, color: 'accent', emissive: 1 },
      ];
    }),
  ],
  weapons: weaponSets(CLASS_WEAPONS.nekromant),
  portrait: { yaw: -20, center: 0.6, zoom: 1.02 },
};

registerModelRecipe('nekromant', nekromant);
