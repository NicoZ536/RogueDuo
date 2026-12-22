/**
 * Flüsterwald creatures — "Kupferstich" look. Material language: dark bark, dead leaves, moss, a bone-white mask on
 * everything that hunts, soul-cyan light from inside. The mask is the readable spot from above.
 *   fw_dornling    thorn imp (humanoid, swarm): carved seed mask, thorn crown, leaf collar, long claws
 *   fw_moderwolf   rot wolf (quadruped): lofted lean body, mane of dead leaves, skull mask, glowing ribs
 *   fw_nebelhexe   mist witch (floater): crooked hat, moss veil, layered tatters that dissolve, lantern crook
 *   boss_waldhueter  the Warden of the Root: towering treant-stag, antler crown, a caught sun for a heart
 */
import { arm, leg, tine, torso, tufts } from '../../anatomy';
import { place, radial } from '../../compose';
import { registerModelRecipe } from '../../registry';
import type { ModelRecipe, Palette, PartDef } from '../../types';

export const FW_PALETTE: Palette = { base: 0x54433a, secondary: 0x6f7d4c, metal: 0x77705e, skin: 0x8b7450, accent: 0x2fe6cc, dark: 0x2b2326, bone: 0xe2d8bc };
const THORN = 0x3a2c30;
const DEAD_LEAF = 0x9a6a3c;

// ── fw_dornling ────────────────────────────────────────────────────────────────────────────────────────────

const dornling: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { hipY: 0.6, hipW: 0.1, spineY: 0.7, chestY: 0.86, neckY: 1.03, headY: 1.08, shoulderW: 0.2, shoulderY: 0.99, upperArm: 0.3, foreArm: 0.3, thigh: 0.28, shin: 0.26, headZ: 0.07 },
  palette: FW_PALETTE,
  scale: 0.86,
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

// ── fw_moderwolf ───────────────────────────────────────────────────────────────────────────────────────────

const wolfRib = (z: number, i: number): PartDef => ({
  shape: 'loft',
  bone: 'chest',
  path: [[0.13, 0.15, z - 0.02, 0.012, 0.02], [0.205 - i * 0.012, 0.03, z, 0.013, 0.022], [0.165 - i * 0.012, -0.13, z + 0.03, 0.008, 0.014]],
  side: [0, 0, 1],
  sides: 5,
  subdiv: 1,
  color: 'accent',
  emissive: 1,
  mirror: true,
});

const moderwolf: ModelRecipe = {
  archetype: 'quadruped',
  proportions: { bodyY: 0.84, bodyLen: 0.98, legW: 0.16, upperLeg: 0.38, lowerLeg: 0.34, neckLen: 0.34, headRise: 0.12, tailSeg: 0.26 },
  palette: { ...FW_PALETTE, base: 0x45404c, secondary: 0x70493a, skin: 0x5d4b46 },
  scale: 1.1,
  glow: 1.5,
  shadowRadius: 0.66,
  anim: { walkSpeed: 1.9, runSpeed: 5.4, lean: 8 },
  parts: [
    // one continuous body: deep chest, tucked waist, muscled haunches (stations relative to the body bone)
    {
      shape: 'loft',
      bone: 'body',
      path: [[0, 0.0, -0.66, 0.08, 0.09], [0, 0.02, -0.52, 0.165, 0.19], [0, 0.03, -0.34, 0.15, 0.17], [0, 0.05, -0.12, 0.115, 0.125], [0, 0.02, 0.12, 0.165, 0.2], [0, 0.02, 0.34, 0.185, 0.235], [0, 0.07, 0.5, 0.13, 0.17]],
      bones: ['hips', 'hips', 'hips', 'body', 'chest', 'chest', 'chest'],
      side: [1, 0, 0],
      sides: 12,
      subdiv: 1,
      color: 'base',
      mat: 'fur',
    },
    ...[-0.12, 0.0, 0.12].map(wolfRib),
    // mane and hackles of dead leaves, thorns along the spine
    { ...tufts('chest', [0, 0.14, 0.06], 0.15, 0.24, [{ y: -0.03, k: 1.08, n: 22, len: 0.25, droop: 48, w: 0.2 }, { y: 0.03, k: 0.9, n: 19, len: 0.25, droop: 28, w: 0.2 }, { y: 0.08, k: 0.6, n: 13, len: 0.24, droop: 8, w: 0.2 }], { color: 'secondary', mat: 'fur', seed: 4 }) },
    { ...tufts('hips', [0, 0.14, 0.06], 0.1, 0.2, [{ y: 0, n: 16, len: 0.2, droop: 34, w: 0.2 }], { color: 'secondary', mat: 'fur', seed: 6, shade: 0.8 }) },
    ...([['chest', 0.2, 0.08, 0.36], ['chest', 0.2, -0.14, 0.34], ['body', 0.15, -0.14, 0.28], ['hips', 0.17, 0.06, 0.26], ['hips', 0.14, -0.1, 0.2]] as const).map(([b, y, z, l]): PartDef => tine(b, [[0, y - 0.05, z], [0, y + l * 0.55, z - l * 0.32], [0, y + l * 0.8, z - l * 0.95]], 0.042, { color: THORN, sides: 4 })),
    // neck
    { shape: 'loft', bone: 'neck', path: [[0, -0.06, -0.14, 0.13, 0.17], [0, 0.0, 0.08, 0.1, 0.13], [0, 0.03, 0.26, 0.085, 0.1]], bones: ['chest', 'neck', 'head'], side: [1, 0, 0], sides: 9, subdiv: 1, color: 'base', mat: 'fur' },
    { ...tufts('neck', [0, 0.02, 0.05], 0.1, 0.12, [{ y: 0.03, n: 15, len: 0.2, droop: 40, w: 0.22 }], { color: 'secondary', mat: 'fur', seed: 12, shade: 1.1 }) },
    // head: dark skull, bone mask with a long snout, lantern eyes, torn ears
    { shape: 'loft', bone: 'head', path: [[0, 0.0, -0.1, 0.07, 0.07], [0, 0.03, 0.0, 0.115, 0.105], [0, 0.01, 0.12, 0.095, 0.085], [0, -0.012, 0.24, 0.062, 0.055], [0, -0.015, 0.33, 0.044, 0.04]], side: [1, 0, 0], sides: 9, subdiv: 1, color: 'dark', mat: 'fur' },
    { shape: 'loft', bone: 'head', path: [[0, 0.12, -0.08, 0.05, 0.02], [0, 0.125, 0.02, 0.125, 0.035], [0, 0.08, 0.12, 0.088, 0.036], [0, 0.036, 0.25, 0.058, 0.03], [0, 0.014, 0.35, 0.042, 0.024]], side: [1, 0, 0], sides: 8, subdiv: 1, power: 2.4, color: 'bone' },
    { shape: 'sphere', bone: 'head', r: 0.046, detail: 0, squash: [0.8, 0.8, 1.1], pos: [0.096, 0.085, 0.075], color: 'dark', mirror: true },
    { shape: 'sphere', bone: 'head', r: 0.033, detail: 0, pos: [0.108, 0.094, 0.09], color: 'accent', emissive: 1, mirror: true },
    { shape: 'loft', bone: 'head', path: [[0.08, 0.08, -0.05, 0.055, 0.028], [0.14, 0.22, -0.1, 0.045, 0.018], [0.17, 0.38, -0.18, 0.004]], sides: 6, subdiv: 1, color: 'base', mat: 'fur', mirror: true },
    { shape: 'sphere', bone: 'head', r: 0.03, detail: 0, pos: [0, 0.008, 0.365], color: 'dark' },
    ...[0.28, 0.2].map((z): PartDef => ({ shape: 'cone', bone: 'head', r: 0.014, h: 0.07, sides: 5, pos: [0.034, -0.03, z], rot: [180, 0, 0], color: 'bone', mirror: true })),
    { shape: 'loft', bone: 'jaw', path: [[0, -0.02, -0.06, 0.055, 0.03], [0, -0.035, 0.1, 0.05, 0.026], [0, -0.025, 0.24, 0.03, 0.018]], side: [1, 0, 0], sides: 7, subdiv: 1, color: 'bone', shade: 0.86 },
    // legs: lofts that bend at the joints, big paws, claws
    ...(['F', 'B'] as const).flatMap((k): PartDef[] => {
      const back = k === 'B';
      const b = `leg_${k}L_`;
      return [
        { shape: 'loft', bone: b + '0', path: [[0, 0.1, back ? -0.02 : 0, back ? 0.1 : 0.085, back ? 0.15 : 0.12], [0, -0.12, back ? 0.0 : -0.01, 0.078, back ? 0.11 : 0.085], [0, -0.34, back ? -0.07 : -0.03, 0.045, 0.052], [0, -0.42, back ? -0.08 : -0.03, 0.042, 0.046], [0, -0.7, back ? -0.03 : 0.015, 0.032, 0.036]], bones: [b + '0', b + '0', b + '0', b + '1', b + '1'], sides: 6, subdiv: 0, color: 'base', mat: 'fur', mirror: true },
        { shape: 'loft', bone: b + '2', path: [[0, 0.03, -0.04, 0.045, 0.045], [0, -0.015, 0.05, 0.068, 0.042], [0, -0.04, 0.14, 0.05, 0.026]], side: [1, 0, 0], sides: 5, color: 'dark', mat: 'fur', mirror: true },
        ...[-0.03, 0.03].map((x): PartDef => tine(b + '2', [[x, -0.03, 0.12], [x * 1.2, -0.03, 0.18], [x * 1.25, -0.06, 0.225]], 0.016, { sides: 4, subdiv: 0, mirror: true })),
      ];
    }),
    // tail: a brush of dead leaves
    { shape: 'loft', bone: 'tail_0', path: [[0, 0, 0.06, 0.05], [0, -0.02, -0.14, 0.05], [0, -0.06, -0.4, 0.04], [0, -0.13, -0.66, 0.01]], bones: ['tail_0', 'tail_0', 'tail_1', 'tail_2'], side: [1, 0, 0], sides: 6, color: 'base', mat: 'fur' },
    ...([0, 1, 2] as const).map((i): PartDef => tufts('tail_' + i, [0, 0.0, -0.08], 0.05, 0.05, [{ y: 0, n: 11, len: 0.22 - i * 0.02, droop: 20, w: 0.2 }], { color: 'secondary', mat: 'fur', seed: 20 + i, arc: [90, 270], shade: 1 - i * 0.08 })),
  ],
  portrait: { yaw: 38, center: 0.5, zoom: 1.0 },
};

// ── fw_nebelhexe ───────────────────────────────────────────────────────────────────────────────────────────

const crook: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -0.8, 0, 0.018], [0.02, -0.3, 0, 0.026], [-0.015, 0.3, 0, 0.026], [0, 0.8, 0, 0.03], [0, 1.04, 0.1, 0.028], [0, 1.1, 0.27, 0.024], [0, 0.98, 0.38, 0.018], [0, 0.88, 0.33, 0.006]], sides: 7, subdiv: 1, color: 'dark', mat: 'wood' },
  // caged fog light
  { shape: 'cyl', bone: '', r: 0.007, h: 0.12, sides: 4, pos: [0, 0.88, 0.34], color: 'metal' },
  { shape: 'sphere', bone: '', r: 0.085, detail: 2, pos: [0, 0.72, 0.34], color: 'accent', emissive: 1 },
  ...radial({ ...tine('', [[0, 0.11, 0.02], [0, 0.02, 0.11], [0, -0.1, 0.05]], 0.012, { color: 'metal', mat: 'metal', sides: 4, subdiv: 1, tip: 0.008 }) } as PartDef, 5, 0, { y: 0 }).map((p): PartDef => ({ ...p, pos: [(p.pos?.[0] ?? 0), 0.72 + (p.pos?.[1] ?? 0), 0.34 + (p.pos?.[2] ?? 0)] })),
];

const nebelhexe: ModelRecipe = {
  archetype: 'floater',
  proportions: { hipY: 1.0, chestY: 1.28, neckY: 1.5, headY: 1.56, shoulderW: 0.17, shoulderY: 1.43, upperArm: 0.32, foreArm: 0.32, tailSeg: 0.3 },
  palette: { base: 0x2f4a50, secondary: 0x54496a, metal: 0x8d8468, skin: 0xa9b39a, accent: 0x2fe6cc, dark: 0x1a2028, bone: 0xe2d8bc },
  glow: 1.6,
  height: 2.2,
  shadowRadius: 0.52,
  anim: { hover: 0.2, bob: 0.07, walkSpeed: 1.2, runSpeed: 3.4, lean: 8 },
  chains: [
    { name: 'veil', bone: 'head', pos: [0, 0.06, -0.12], dir: [0, -1, -0.42], segments: 4, segLen: 0.24, stiffness: 26, damping: 5, drag: 1.6, sway: 5 },
    { name: 'sleeve_L', bone: 'forearm_L', pos: [0, -0.12, -0.03], dir: [0, -1, -0.15], segments: 3, segLen: 0.2, stiffness: 30, damping: 5, drag: 1.4, sway: 5 },
    { name: 'sleeve_R', bone: 'forearm_R', pos: [0, -0.12, -0.03], dir: [0, -1, -0.15], segments: 3, segLen: 0.2, stiffness: 30, damping: 5, drag: 1.4, sway: 5 },
  ],
  parts: [
    // robe: pleated bell, then tatters on the tail chain that thin out into nothing
    { shape: 'lathe', bone: 'hips', profile: [[0.31, -0.34], [0.25, -0.12], [0.15, 0.1], [0.13, 0.2]], sides: 28, subdiv: 1, lobes: 9, lobeDepth: 0.13, lobeFade: 0.9, lobeTwist: 20, color: 'base' },
    tufts('tail_0', [0, 0.02, 0], 0.27, 0.27, [{ y: -0.12, n: 13, len: 0.46, droop: 80, w: 0.17 }], { color: 'base', mat: 'cloth', seed: 3, shade: 0.9, vary: 0.25 }),
    tufts('tail_1', [0, 0.05, 0], 0.2, 0.2, [{ y: -0.02, n: 10, len: 0.44, droop: 84, w: 0.16 }], { color: 'base', mat: 'cloth', seed: 7, shade: 0.75, vary: 0.25 }),
    tufts('tail_2', [0, 0.1, 0], 0.11, 0.11, [{ y: 0, n: 7, len: 0.42, droop: 86, w: 0.14 }], { color: 'dark', mat: 'cloth', seed: 11, vary: 0.25 }),
    { shape: 'sphere', bone: 'tail_0', r: 0.12, detail: 1, squash: [1, 1.5, 1], pos: [0, -0.26, 0], color: 'accent', emissive: 0.7 },
    // narrow, stooped torso; belt of roots; feathered mantle
    { shape: 'loft', bone: 'chest', path: [[0, -0.26, 0, 0.11, 0.09], [0, -0.05, 0.0, 0.145, 0.11], [0, 0.12, 0.01, 0.16, 0.11], [0, 0.2, 0.03, 0.08, 0.075]], sides: 10, subdiv: 1, color: 'base' },
    { shape: 'torus', bone: 'hips', r: 0.135, tube: 0.022, segs: 14, sides: 5, pos: [0, 0.09, 0], color: 'metal', mat: 'wood' },
    tufts('chest', [0, 0.1, 0], 0.16, 0.13, [{ y: 0, n: 11, len: 0.36, droop: 52, w: 0.24 }, { y: 0.06, k: 0.8, n: 10, len: 0.3, droop: 34, w: 0.26 }], { color: 'secondary', mat: 'cloth', seed: 2, vary: 0.3 }),
    // face: void under the brim, bone mask with a long chin, two lights
    { shape: 'sphere', bone: 'head', r: 0.115, detail: 1, pos: [0, 0.05, 0], color: 'dark' },
    { shape: 'loft', bone: 'head', path: [[0, 0.13, 0.085, 0.07, 0.03], [0, 0.05, 0.115, 0.075, 0.035], [0, -0.05, 0.115, 0.042, 0.03], [0, -0.17, 0.09, 0.008, 0.008]], side: [1, 0, 0], sides: 8, subdiv: 1, color: 'bone' },
    { shape: 'loft', bone: 'head', path: [[0.018, 0.05, 0.146, 0.006, 0.005], [0.042, 0.062, 0.14, 0.018, 0.012], [0.068, 0.078, 0.12, 0.005, 0.004]], sides: 6, subdiv: 1, color: 'accent', emissive: 1, mirror: true },
    { shape: 'loft', bone: 'head', path: [[0, 0.06, 0.14, 0.012], [0, 0.0, 0.19, 0.014], [0, -0.05, 0.2, 0.004]], sides: 6, color: 'bone', shade: 0.92 },
    // hat: a wide, drooping, torn brim and a crooked cone wound with a cord
    { shape: 'lathe', bone: 'head', profile: [[0.36, -0.035], [0.28, 0.035], [0.15, 0.085], [0.12, 0.12]], sides: 30, subdiv: 1, lobes: 5, lobeDepth: 0.13, lobeFade: 0.8, pos: [0, 0.115, -0.085], rot: [-26, 0, 4], color: 'secondary', shade: 0.92 },
    { shape: 'loft', bone: 'head', path: [[0, 0.17, -0.06, 0.16, 0.155], [0.01, 0.34, -0.12, 0.115, 0.11], [0.05, 0.5, -0.22, 0.075, 0.07], [0.02, 0.58, -0.37, 0.045, 0.045], [-0.06, 0.54, -0.5, 0.004]], sides: 11, subdiv: 2, color: 'secondary' },
    { shape: 'torus', bone: 'head', r: 0.158, tube: 0.02, segs: 16, sides: 5, pos: [0.0, 0.215, -0.075], rot: [-16, 0, 3], color: 'metal', mat: 'wood' },
    { shape: 'crystal', bone: 'head', r: 0.035, h: 0.09, pos: [0, 0.2, 0.09], rot: [-16, 0, 0], color: 'accent', emissive: 1 },
    tine('head', [[0.13, 0.2, -0.05], [0.26, 0.3, -0.04], [0.32, 0.45, -0.08]], 0.026, { mirror: true, sides: 5 }),
    tine('head', [[0.24, 0.285, -0.04], [0.34, 0.31, 0.03], [0.42, 0.39, 0.04]], 0.016, { mirror: true, sides: 4, subdiv: 0 }),
    { shape: 'ribbon', bone: '', chain: 'veil', width: 0.34, width2: 0.2, cols: 8, folds: 2.5, foldDepth: 0.03, bow: 0.06, color: 'skin', shade: 0.62, mat: 'foliage', jag: 0.8 },
    // arms: long, thin, trailing sleeves, twig fingers
    arm(0.32, 0.32, [0.045, 0.05, 0.034, 0.036, 0.026], { color: 'base', sides: 7 }),
    { shape: 'ribbon', bone: '', chain: 'sleeve_L', width: 0.18, width2: 0.06, cols: 5, folds: 1.5, foldDepth: 0.02, color: 'base', shade: 0.9, jag: 0.7, mirror: true },
    ...[-0.026, 0, 0.026].map((x): PartDef => tine('hand_L', [[x * 0.5, 0.02, 0], [x * 1.6, -0.1, 0.03], [x * 2.0, -0.21, 0.01]], 0.015, { color: 'skin', mat: 'skin', sides: 4, subdiv: 0, mirror: true })),
  ],
  held: { grip: 'staff', parts: place(crook, { bone: 'hand_R', pos: [0, -0.07, 0.03], rot: [90, 0, 0] }) },
  portrait: { yaw: -24, center: 0.6, zoom: 1.08 },
};

// ── boss_waldhueter ────────────────────────────────────────────────────────────────────────────────────────

const BARK = 0x574d4a;
const BARK_LIGHT = 0x75685d;

/** One antler: a sweeping beam with tines; mirrored. */
const antler: PartDef[] = [
  tine('head', [[0.13, 0.2, -0.06], [0.42, 0.4, -0.2], [0.78, 0.62, -0.18], [1.02, 0.98, 0.0], [1.0, 1.38, 0.2]], 0.092, { mirror: true, sides: 8, subdiv: 2, color: 'bone' }),
  tine('head', [[0.3, 0.33, -0.15], [0.36, 0.56, 0.02], [0.3, 0.78, 0.2]], 0.052, { mirror: true, sides: 6, color: 'bone' }),
  tine('head', [[0.56, 0.49, -0.2], [0.62, 0.82, -0.22], [0.54, 1.12, -0.12]], 0.056, { mirror: true, sides: 6, color: 'bone' }),
  tine('head', [[0.82, 0.66, -0.16], [1.12, 0.74, -0.3], [1.38, 0.96, -0.32]], 0.05, { mirror: true, sides: 6, color: 'bone' }),
  tine('head', [[0.98, 0.92, -0.03], [1.24, 1.08, 0.08], [1.36, 1.34, 0.2]], 0.042, { mirror: true, sides: 6, color: 'bone' }),
];
/** A rib of living wood curving from the spine around the heart. */
const rib = (y: number, w: number): PartDef => ({
  shape: 'loft',
  bone: 'chest',
  path: [[0.06, y + 0.07, -0.2, 0.05], [w, y + 0.05, -0.06, 0.055], [w * 0.98, y, 0.22, 0.046], [w * 0.36, y - 0.06, 0.4, 0.024]],
  sides: 6,
  subdiv: 1,
  color: BARK_LIGHT,
  mat: 'wood',
  mirror: true,
});

const waldhueter: ModelRecipe = {
  archetype: 'heavy',
  proportions: { hipY: 1.06, hipW: 0.27, spineY: 1.28, chestY: 1.66, chestZ: 0.06, neckY: 2.0, headY: 2.12, headZ: 0.2, shoulderW: 0.6, shoulderY: 1.98, upperArm: 0.62, foreArm: 0.68, thigh: 0.52, shin: 0.46 },
  palette: { base: BARK, secondary: 0x66754a, metal: 0x77705e, skin: BARK_LIGHT, accent: 0xffa32e, dark: 0x2c2328, bone: 0xe6dcc0 },
  scale: 2.15,
  glow: 1.8,
  height: 3.0,
  shadowRadius: 1.05,
  anim: { tempo: 0.7, walkSpeed: 1.0, runSpeed: 2.6, idleScale: 1.3, lean: 3 },
  chains: [
    { name: 'mantle', bone: 'chest', pos: [0, 0.3, -0.34], dir: [0, -1, -0.34], segments: 4, segLen: 0.34, stiffness: 44, damping: 8, drag: 0.9, sway: 2 },
    { name: 'beard', bone: 'head', pos: [0, -0.1, 0.16], dir: [0, -1, 0.05], segments: 3, segLen: 0.17, stiffness: 40, damping: 6, drag: 1, sway: 3 },
  ],
  parts: [
    // trunk of a body, open at the chest: the ribs are branches around a caught sun
    torso([[0, -0.22, 0, 0.24, 0.2], [0, 0.0, 0, 0.33, 0.27], [0, 0.22, -0.03, 0.27, 0.22], [0, 0.42, -0.1, 0.3, 0.17]], ['hips', 'hips', 'spine', 'chest'], { color: 'base', mat: 'bark', sides: 12, power: 2.2, subdiv: 1 }),
    { shape: 'loft', bone: 'chest', path: [[0, -0.24, -0.16, 0.26, 0.15], [0, 0.02, -0.2, 0.4, 0.17], [0, 0.26, -0.16, 0.52, 0.22], [0, 0.42, -0.06, 0.34, 0.24]], sides: 13, subdiv: 1, power: 2.2, noise: [0.03, 5, 3], color: 'base', mat: 'bark' },
    { shape: 'sphere', bone: 'chest', r: 0.2, detail: 2, pos: [0, -0.05, 0.2], color: 'accent', emissive: 1 },
    { shape: 'torus', bone: 'chest', r: 0.29, tube: 0.016, segs: 28, sides: 4, pos: [0, -0.05, 0.22], rot: [62, 0, 0], color: 'accent', emissive: 1 },
    rib(-0.16, 0.33),
    rib(0.0, 0.39),
    rib(0.16, 0.42),
    { shape: 'loft', bone: 'chest', path: [[-0.62, 0.32, 0, 0.15, 0.16], [-0.3, 0.4, 0.05, 0.2, 0.2], [0, 0.38, 0.06, 0.2, 0.2], [0.3, 0.4, 0.05, 0.2, 0.2], [0.62, 0.32, 0, 0.15, 0.16]], side: [0, 0, 1], sides: 10, subdiv: 1, noise: [0.03, 5, 8], color: 'base', mat: 'bark' },
    // shoulders: stumps with moss and a mantle of leaves
    { shape: 'loft', bone: 'upperarm_L', path: [[-0.06, 0.02, 0, 0.18], [0.1, 0.1, 0, 0.24], [0.24, 0.26, -0.02, 0.17], [0.3, 0.4, -0.04, 0.12]], sides: 10, subdiv: 1, noise: [0.03, 6, 2], capEnd: 'flat', color: 'base', mat: 'bark', mirror: true },
    tufts('chest', [0, 0.36, -0.05], 0.56, 0.34, [{ y: -0.02, k: 1.04, n: 36, len: 0.32, droop: 62, w: 0.24 }, { y: 0.06, k: 0.92, n: 34, len: 0.3, droop: 44, w: 0.25 }, { y: 0.13, k: 0.74, n: 28, len: 0.28, droop: 26, w: 0.26 }, { y: 0.18, k: 0.5, n: 18, len: 0.26, droop: 12, w: 0.27 }], { color: 'secondary', mat: 'foliage', seed: 6, arc: [48, 312] }),
    { shape: 'ribbon', bone: '', chain: 'mantle', width: 0.95, width2: 1.35, cols: 14, folds: 4, foldDepth: 0.07, bow: 0.18, rows: 2, jag: 0.8, color: 'secondary', shade: 0.78, mat: 'foliage' },
    ...([0, 1, 2] as const).map((i): PartDef => tufts('mantle_' + i, [0, -0.1, -0.02], 0.46 + i * 0.07, 0.14, [{ y: 0, n: 15, len: 0.3, droop: 66, w: 0.24 }], { color: i % 2 === 0 ? 0x86653e : 'secondary', mat: 'foliage', seed: 31 + i, arc: [106, 254] })),
    // neck and stag skull
    { shape: 'loft', bone: 'neck', path: [[0, -0.1, -0.2, 0.2, 0.2], [0, 0.04, 0.0, 0.16, 0.18], [0, 0.12, 0.16, 0.12, 0.14]], sides: 10, subdiv: 1, color: 'base', mat: 'bark' },
    { shape: 'loft', bone: 'head', path: [[0, 0.1, -0.16, 0.1, 0.1], [0, 0.14, -0.02, 0.165, 0.14], [0, 0.08, 0.14, 0.13, 0.12], [0, -0.04, 0.32, 0.078, 0.085], [0, -0.15, 0.5, 0.062, 0.06], [0, -0.19, 0.57, 0.03, 0.03]], side: [1, 0, 0], sides: 12, subdiv: 1, power: 2.2, color: 'bone' },
    { shape: 'loft', bone: 'head', path: [[0, 0.2, 0.0, 0.035, 0.03], [0, 0.13, 0.17, 0.03, 0.03], [0, 0.0, 0.36, 0.024, 0.024], [0, -0.1, 0.52, 0.02, 0.02]], side: [1, 0, 0], sides: 6, subdiv: 1, color: 'bone', shade: 1.08 },
    { shape: 'sphere', bone: 'head', r: 0.075, detail: 1, squash: [0.6, 0.85, 1.1], pos: [0.122, 0.09, 0.1], rot: [20, 0, 0], color: 'dark', mirror: true },
    { shape: 'sphere', bone: 'head', r: 0.04, detail: 0, pos: [0.142, 0.095, 0.115], color: 'accent', emissive: 1, mirror: true },
    { shape: 'loft', bone: 'head', path: [[0.03, -0.12, 0.53, 0.012, 0.03], [0.044, -0.14, 0.5, 0.014, 0.034]], sides: 6, color: 'dark', mirror: true },
    { shape: 'loft', bone: 'head', path: [[0, -0.04, 0.0, 0.08, 0.05], [0, -0.14, 0.2, 0.062, 0.04], [0, -0.25, 0.42, 0.04, 0.028]], side: [1, 0, 0], sides: 8, subdiv: 1, color: 'bone', shade: 0.85 },
    ...antler,
    // flowers and hanging moss in the crown
    ...([[0.42, 0.42, -0.18], [0.8, 0.66, -0.14], [1.03, 1.05, 0.05], [0.58, 0.86, -0.2]] as const).map((p): PartDef => ({ shape: 'sphere', bone: 'head', r: 0.045, detail: 0, pos: [p[0], p[1] + 0.06, p[2]], color: 'accent', emissive: 1, mirror: true })),
    ...([[0.5, 0.42, -0.2, 0.3], [0.86, 0.66, -0.14, 0.36], [1.2, 0.84, -0.3, 0.28]] as const).map((p, i): PartDef => ({ ...tufts('head', [p[0], p[1], p[2]], 0.05, 0.05, [{ y: 0, n: 5, len: p[3], droop: 82, w: 0.16 }], { color: 'secondary', mat: 'foliage', seed: 50 + i }), mirror: true })),
    { shape: 'ribbon', bone: '', chain: 'beard', width: 0.2, width2: 0.08, cols: 5, folds: 1.5, foldDepth: 0.03, thickness: 0.05, jag: 0.8, color: 'secondary', mat: 'foliage' },
    // arms: twisted trunks, elbow thorns, great root hands
    arm(0.62, 0.68, [0.17, 0.165, 0.115, 0.19, 0.15], { color: 'base', mat: 'bark', sides: 9 }),
    { shape: 'loft', bone: 'forearm_L', path: [[0.1, 0.05, 0.06, 0.03], [0.17, -0.16, 0.05, 0.045], [0.06, -0.36, 0.15, 0.045], [-0.1, -0.52, 0.12, 0.035], [-0.13, -0.66, 0.02, 0.015]], sides: 6, subdiv: 1, color: 'skin', mat: 'bark', mirror: true },
    tine('forearm_L', [[0.02, 0.06, -0.1], [0.05, 0.2, -0.26], [0.06, 0.4, -0.34]], 0.07, { color: BARK_LIGHT, mat: 'wood', mirror: true }),
    tine('forearm_L', [[0.14, -0.2, -0.06], [0.28, -0.12, -0.16], [0.36, 0.04, -0.22]], 0.05, { color: BARK_LIGHT, mat: 'wood', mirror: true }),
    { shape: 'sphere', bone: 'hand_L', r: 0.19, detail: 1, squash: [1, 0.85, 0.9], pos: [0, -0.06, 0.02], noise: [0.03, 7, 4], color: 'base', mat: 'bark', mirror: true },
    ...([[-0.12, 0.08], [-0.04, 0.14], [0.05, 0.14], [0.13, 0.07]] as const).map(([x, z]): PartDef => tine('hand_L', [[x, -0.14, z], [x * 1.5, -0.32, z + 0.09], [x * 1.55, -0.5, z + 0.02]], 0.06, { color: BARK_LIGHT, mat: 'wood', sides: 6, mirror: true })),
    // legs: digitigrade trunks that end in roots
    leg(0.52, 0.46, [0.2, 0.19, 0.135, 0.15, 0.13], { color: 'base', mat: 'bark', sides: 9, fwd: 0.07 }),
    { ...tufts('hips', [0, 0.0, 0], 0.33, 0.27, [{ y: 0.04, n: 17, len: 0.42, droop: 72, w: 0.25 }, { y: 0.12, k: 0.96, n: 14, len: 0.32, droop: 56, w: 0.27 }], { color: 'secondary', mat: 'foliage', seed: 14 }) },
    ...[-64, -22, 18, 60, 150].map((a): PartDef => {
      const s = Math.sin((a * Math.PI) / 180);
      const c = Math.cos((a * Math.PI) / 180);
      return tine('foot_L', [[0, 0.1, 0], [s * 0.17, 0.05, c * 0.17], [s * 0.34, -0.04, c * 0.36]], 0.085, { color: 'base', mat: 'bark', sides: 6, subdiv: 1, mirror: true });
    }),
  ],
  portrait: { yaw: 22, center: 0.62, zoom: 1.15 },
};

registerModelRecipe('fw_dornling', dornling);
registerModelRecipe('fw_moderwolf', moderwolf);
registerModelRecipe('fw_nebelhexe', nebelhexe);
registerModelRecipe('boss_waldhueter', waldhueter);
