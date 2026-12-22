/** fk_gletscherschild — a thin man behind a piece of glacier. From above: one broad bright bar before a dark dot. */
import { arm, boot, leg, torso } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { FK_PALETTE, FM, band, drip, hoar, ice, lame, openHelm, rim, seam, skirt, slab } from './shared';

/** The slab on the left hand, authored upright, face to +Z. Only the held set carries it, so it can be hidden alone. */
function glacier(): PartDef[] {
  const b = 'hand_L';
  const x = -0.36;
  const y = 0.02;
  const z = 0.2;
  const o: [number, number][] = [[-0.62, -0.86], [-0.2, -0.98], [0.32, -0.92], [0.6, -0.78], [0.74, -0.2], [0.64, 0.34], [0.42, 0.5], [0.3, 0.86], [0.02, 0.7], [-0.16, 1.04], [-0.44, 0.78], [-0.58, 0.36], [-0.76, 0.1], [-0.68, -0.4]];
  return [
    ...slab(b, o, 0.24, [x, y, z], [-3, 0, 0], { pane: FM.ice, color: FM.frost, inset: 0.14 }),
    // facets of the front: broken plates over the pane, darker towards the foot
    { shape: 'extrude', bone: b, outline: [[-0.5, -0.7], [-0.06, -0.8], [0.06, -0.3], [-0.3, -0.12], [-0.56, -0.3]], depth: 0.1, bevel: 0.03, pos: [x, y, z + 0.115], rot: [3, -6, 0], color: FM.iceDeep, mat: 'crystal', gloss: 0.3, smooth: 0 },
    { shape: 'extrude', bone: b, outline: [[0.1, -0.78], [0.48, -0.66], [0.58, -0.18], [0.32, 0.0], [0.14, -0.28]], depth: 0.1, bevel: 0.03, pos: [x, y, z + 0.11], rot: [2, 8, 0], color: FM.iceMid, mat: 'crystal', gloss: 0.3, smooth: 0 },
    { shape: 'extrude', bone: b, outline: [[-0.52, -0.02], [-0.22, -0.02], [0.0, 0.3], [-0.12, 0.78], [-0.36, 0.62], [-0.5, 0.28]], depth: 0.1, bevel: 0.03, pos: [x, y, z + 0.11], rot: [-6, -8, 0], color: FM.ice, mat: 'crystal', gloss: 0.3, smooth: 0 },
    { shape: 'extrude', bone: b, outline: [[0.08, 0.02], [0.44, 0.1], [0.38, 0.38], [0.22, 0.62], [0.08, 0.4]], depth: 0.1, bevel: 0.03, pos: [x, y, z + 0.105], rot: [-5, 9, 0], color: FM.frost, mat: 'crystal', gloss: 0.3, smooth: 0 },
    // the crack: lightning from the top edge to the foot
    seam(b, [[x + 0.04, y + 0.62, z + 0.165], [x + 0.0, y + 0.34, z + 0.17], [x + 0.1, y + 0.06, z + 0.17], [x - 0.02, y - 0.2, z + 0.172], [x + 0.12, y - 0.5, z + 0.17], [x + 0.05, y - 0.86, z + 0.15]], 0.03),
    seam(b, [[x + 0.1, y + 0.06, z + 0.17], [x + 0.32, y + 0.04, z + 0.168], [x + 0.56, y + 0.12, z + 0.15]], 0.02), seam(b, [[x - 0.02, y - 0.2, z + 0.172], [x - 0.28, y - 0.1, z + 0.17], [x - 0.5, y - 0.16, z + 0.15]], 0.018),
    // splinters along the crown, icicles behind it, two straps on a frozen bar
    ice(b, [x - 0.36, y + 0.7, z], [x - 0.46, y + 1.12, z - 0.04], 0.09, FM.white), ice(b, [x + 0.36, y + 0.48, z], [x + 0.52, y + 0.84, z - 0.04], 0.08, FM.ice), ice(b, [x + 0.62, y + 0.1, z], [x + 0.86, y + 0.32, z - 0.03], 0.07, FM.white), ice(b, [x - 0.66, y + 0.06, z], [x - 0.9, y + 0.2, z - 0.03], 0.065, FM.ice),
    ...drip(b, [x - 0.5, y + 0.3, z - 0.13], [x + 0.5, y + 0.3, z - 0.13], 6, 0.3, 4, 0.03),
    { shape: 'loft', bone: b, path: [[x - 0.5, y + 0.04, z - 0.13, 0.03], [x + 0.5, y + 0.02, z - 0.13, 0.03]], sides: 6, color: FM.steelLight, mat: 'metal' },
    { shape: 'rbox', bone: b, size: [0.1, 0.7, 0.05], round: 0.4, segs: 0, pos: [x + 0.26, y + 0.02, z - 0.13], color: FM.leather, mat: 'leather' }, { shape: 'rbox', bone: b, size: [0.1, 0.7, 0.05], round: 0.4, segs: 0, pos: [x - 0.3, y + 0.02, z - 0.13], color: FM.leather, mat: 'leather' },
  ];
}

export const gletscherschild: ModelRecipe = {
  archetype: 'heavy',
  proportions: { hipY: 0.88, hipW: 0.13, spineY: 1.02, chestY: 1.26, chestZ: 0.03, neckY: 1.5, headY: 1.55, headZ: 0.09, shoulderW: 0.27, shoulderY: 1.42, upperArm: 0.36, foreArm: 0.34, thigh: 0.42, shin: 0.38 },
  palette: { ...FK_PALETTE },
  scale: 1,
  glow: 1.3,
  height: 1.88,
  shadowRadius: 0.66,
  anim: { set: 'fk_schild', walkSpeed: 0.9, runSpeed: 2.2, lean: 2, tempo: 0.9 },
  parts: [
    torso([[0, -0.12, 0, 0.16, 0.13], [0, 0.04, 0, 0.15, 0.125], [0, 0.2, 0.01, 0.16, 0.13], [0, 0.44, 0.03, 0.22, 0.16], [0, 0.6, 0.03, 0.11, 0.1]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: FM.clothDark, mat: 'cloth', sides: 9 }),
    { shape: 'loft', bone: 'chest', path: [[0, -0.16, 0.0, 0.165, 0.14], [0, -0.02, 0.01, 0.215, 0.175], [0, 0.14, 0.0, 0.25, 0.18], [0, 0.24, -0.02, 0.14, 0.12]], sides: 10, subdiv: 1, power: 2.4, capStart: 'none', color: FM.steel, mat: 'metal' },
    band('spine', [0, 0.0, 0], 0.165, 0.138, 0.04, FM.steelLight), band('hips', [0, 0.02, 0], 0.168, 0.142, 0.04, FM.leather, { mat: 'leather' }),
    skirt(0.02, -0.58, 0.15, 0.33, FM.cloth, { lobes: 9 }),
    ...openHelm({ s: 1.05 }),
    // fur collar stiff with frost, ice has crept over the right shoulder
    hoar('chest', [0, 0.2, -0.02], 0.17, 0.14, 16, 0.18, 28, 9, { w: 0.34 }), hoar('chest', [0, 0.23, -0.02], 0.13, 0.11, 12, 0.15, 6, 4, { w: 0.34, color: FM.white }),
    lame('upperarm_L', [0, -0.01, 0], [0.15, 0.14, 0.16], [0, 0, -16], FM.steel), lame('upperarm_L', [0.01, -0.08, 0], [0.135, 0.125, 0.145], [0, 0, -22], FM.steel, { shade: 0.88 }),
    ice('upperarm_R', [-0.04, 0.05, 0], [-0.2, 0.32, -0.06], 0.08, FM.ice), ice('upperarm_R', [0.0, 0.06, -0.06], [-0.06, 0.28, -0.2], 0.065, FM.white), ice('upperarm_R', [-0.1, 0.0, 0.03], [-0.3, 0.12, 0.04], 0.06, FM.iceMid),
    arm(0.36, 0.34, [0.075, 0.07, 0.055, 0.066, 0.05], { color: FM.clothDark, mat: 'cloth', sides: 7 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.056, -0.32], [0.072, -0.2], [0.09, -0.04]], sides: 9, subdiv: 1, color: FM.steel, mat: 'metal', mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.09, 0.12, 0.1], round: 0.55, segs: 0, pos: [0, -0.05, 0.01], color: FM.steelDark, mat: 'metal', mirror: true },
    leg(0.42, 0.38, [0.1, 0.092, 0.07, 0.078, 0.058], { color: FM.clothDark, mat: 'cloth', sides: 7 }),
    { shape: 'lathe', bone: 'shin_L', profile: [[0.064, -0.32], [0.086, -0.16], [0.08, 0.03]], sides: 9, subdiv: 1, color: FM.steel, mat: 'metal', mirror: true },
    rim('shin_L', [[0, 0.03, 0.084], [0, -0.14, 0.09], [0, -0.3, 0.068]], 0.01, { mirror: true }),
    boot(0.32, 0.075, 0.1, { color: FM.steelDark, mat: 'metal', sides: 7 }),
  ],
  held: { grip: 'none', parts: glacier() },
  portrait: { yaw: 40, center: 0.6, zoom: 1.05 },
};
