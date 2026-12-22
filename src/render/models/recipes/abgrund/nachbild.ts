/**
 * ab_nachbild — what stays on the eye after looking into a light: the hero as a flat cut-out, printed twice and not
 * quite on top of itself. Two heads, two outlines, no thickness; the second print hangs on the neck bone, so that the
 * figure can be torn in two.
 */
import type { ModelRecipe, PartDef, Proportions, Vec3Tuple } from '../../types';
import { inHand } from '../../weapons';
import { AB_PALETTE, plate, seam } from './shared';

export const PRINT: Proportions = { hipY: 0.96, hipW: 0.09, spineY: 1.08, chestY: 1.28, neckY: 1.5, headY: 1.56, shoulderW: 0.22, shoulderY: 1.45, upperArm: 0.29, foreArm: 0.28, thigh: 0.46, shin: 0.42 };
const INK = 0x4a2456;
const SHEET = 0x9c4fae;
const LATE = 0x7a3f8c;
const NECK: Vec3Tuple = [0, PRINT.neckY! - PRINT.chestY!, 0];

type P2 = readonly (readonly [number, number])[];
/** One sheet: dull magenta with a darker heart, so that it reads as a print and not as a lamp. */
const sheet = (bone: string, o: P2, z: number, color: number, k = 0.7): PartDef[] => {
  const cx = o.reduce((a, p) => a + p[0], 0) / o.length;
  const cy = o.reduce((a, p) => a + p[1], 0) / o.length;
  return [
    plate(bone, o, 0.02, [0, 0, z], color, { gloss: 0 }),
    plate(bone, o.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k] as const), 0.03, [0, 0, z], INK, { gloss: 0 }),
  ];
};
const shifted = (o: P2, dx: number, dy: number): P2 => o.map(([x, y]) => [x + dx, y + dy] as const);
/** The line of light around an outline. */
const line = (bone: string, o: P2, z: number, r = 0.012): PartDef => seam(bone, o.map(([x, y]): Vec3Tuple => [x, y, z]), r);

const BODY: P2 = [[-0.23, 0.18], [-0.1, 0.24], [0.09, 0.24], [0.23, 0.17], [0.17, -0.02], [0.12, -0.2], [0.17, -0.34], [0.26, -0.66], [0.14, -0.58], [0.07, -0.74], [0.0, -0.58], [-0.09, -0.78], [-0.13, -0.56], [-0.25, -0.62], [-0.16, -0.34], [-0.12, -0.2], [-0.18, 0]];
const HEAD: P2 = [[-0.05, -0.08], [0.05, -0.08], [0.1, 0.03], [0.1, 0.15], [0.04, 0.25], [0.02, 0.33], [-0.05, 0.25], [-0.105, 0.14], [-0.09, 0.02]];
const LIMB = (l: number, w0: number, w1: number): P2 => [[-w0, 0.05], [w0, 0.05], [w1, -l], [-w1, -l]];
const SWORD: P2 = [[-0.025, -0.12], [0.025, -0.12], [0.025, 0.06], [0.11, 0.09], [0.035, 0.13], [0.045, 0.62], [0.0, 0.95], [-0.04, 0.58], [-0.03, 0.13], [-0.11, 0.1], [-0.025, 0.06]];

/** Second print: turned by 58 degrees, so that the figure never vanishes on its edge, whatever way it looks. */
const TURN = 58;
const OFF: Vec3Tuple = [0.13, 0, -0.1];
const late = (o: P2, dy: number, k: number): PartDef[] => {
  const c = Math.cos((TURN * Math.PI) / 180);
  const s = Math.sin((TURN * Math.PI) / 180);
  const flat = shifted(o, 0, dy);
  const cx = o.reduce((a, p) => a + p[0], 0) / o.length;
  const cy = flat.reduce((a, p) => a + p[1], 0) / o.length;
  return [
    plate('neck', flat, 0.02, OFF, LATE, { gloss: 0, rot: [0, TURN, 0] }),
    plate('neck', flat.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k] as const), 0.03, OFF, INK, { gloss: 0, rot: [0, TURN, 0] }),
    seam('neck', flat.slice(1, 9).map(([x, y]): Vec3Tuple => [OFF[0] + x * c, y, OFF[2] - x * s]), 0.009),
  ];
};

export const nachbild: ModelRecipe = {
  archetype: 'humanoid',
  proportions: PRINT,
  palette: AB_PALETTE,
  scale: 1.0,
  glow: 1.5,
  height: 1.95,
  shadowRadius: 0.35,
  anim: { set: 'ab_nachbild', walkSpeed: 1.7, runSpeed: 4.6, lean: 6 },
  parts: [
    ...sheet('chest', BODY, 0, SHEET), line('chest', BODY.slice(3, 9), 0.0), line('chest', BODY.slice(13, 17).concat([BODY[0]!, BODY[1]!]), 0.0),
    ...sheet('head', HEAD, 0, SHEET, 0.66), line('head', HEAD.slice(1, 8), 0),
    // the second print: shifted sideways and back, its own head turned away
    ...late(BODY, 0.05 - NECK[1], 0.78), ...late(HEAD, 0.1, 0.7),
    // body has a little depth from above: shoulders seen on edge
    plate('chest', [[-0.24, -0.05], [0.24, -0.05], [0.2, 0.05], [-0.2, 0.05]], 0.03, [0, 0.17, 0], SHEET, { rot: [90, 0, 0], gloss: 0 }), plate('neck', [[-0.2, -0.04], [0.2, -0.04], [0.16, 0.05], [-0.16, 0.05]], 0.03, [0.17, 0.0, -0.13], LATE, { rot: [90, 0, 0], gloss: 0 }),
    ...(['L', 'R'] as const).flatMap((s): PartDef[] => [
      ...sheet('upperarm_' + s, LIMB(0.31, 0.055, 0.042), 0, SHEET, 0.6), ...sheet('forearm_' + s, LIMB(0.3, 0.05, 0.03), 0, SHEET, 0.6),
      ...sheet('thigh_' + s, LIMB(0.48, 0.08, 0.052), 0, SHEET, 0.6), ...sheet('shin_' + s, [[-0.055, 0.05], [0.055, 0.05], [0.03, -0.38], [0.02, -0.44], [-0.02, -0.44], [-0.03, -0.38]], 0, SHEET, 0.6),
      plate('foot_' + s, [[-0.04, -0.05], [0.04, -0.05], [0.03, 0.2], [-0.03, 0.2]], 0.02, [0, -0.02, 0], SHEET, { rot: [90, 0, 0], gloss: 0 }),
    ]),
    { shape: 'sphere', bone: 'head', r: 0.02, detail: 0, squash: [1.5, 0.6, 0.6], pos: [0.036, 0.07, 0.02], color: 'accent', emissive: 1, mirror: true },
  ],
  held: { grip: 'none', set: 'ab_nachbild', parts: inHand([...sheet('', SWORD, 0, SHEET, 0.62), line('', SWORD.slice(4, 9), 0), plate('', shifted(SWORD, 0.08, 0.04).map(([x, y]) => [x * 0.9, y] as const), 0.012, [0, 0, -0.07], LATE, { gloss: 0 })], 'R') },
  portrait: { yaw: 12, center: 0.72, zoom: 1.05 },
};
