/** fk_reifklinge — a guard of the pass who went on standing: narrow dark harness, empty helmet, one long white blade. */
import { arm, boot, leg, torso } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { inHand } from '../../weapons';
import { FK_PALETTE, FM, band, drip, hoar, lame, openHelm, rim, skirt, tassets } from './shared';

/** Hand-and-a-half sword in weapon space; hoarfrost has grown the edge outwards into teeth. */
export const rimeSword = (len: number): PartDef[] => [
  { shape: 'loft', bone: '', path: [[0, -0.2, 0, 0.026], [0, -0.17, 0, 0.034], [0, -0.14, 0, 0.018], [0, 0.07, 0, 0.022]], sides: 5, color: FM.leather, mat: 'leather' },
  { shape: 'loft', bone: '', path: [[0.17, 0.12, 0, 0.012], [0.08, 0.085, 0, 0.02], [0, 0.08, 0, 0.026], [-0.08, 0.085, 0, 0.02], [-0.17, 0.12, 0, 0.012]], sides: 5, subdiv: 1, color: FM.steelLight, mat: 'metal' },
  { shape: 'extrude', bone: '', outline: [[-0.034, 0.1], [0.034, 0.1], [0.026, len * 0.86], [0, len], [-0.026, len * 0.86]], depth: 0.034, bevel: 0.012, color: FM.steelLight, mat: 'metal', smooth: 0 },
  { shape: 'extrude', bone: '', outline: [[0.02, 0.2], [0.062, 0.24], [0.05, 0.36], [0.076, 0.42], [0.05, 0.56], [0.072, 0.64], [0.044, len * 0.82], [0.052, len * 0.88], [0.0, len * 1.04], [0.016, len * 0.82]], depth: 0.02, color: 'accent', emissive: 0.62, smooth: 0 },
  { shape: 'extrude', bone: '', outline: [[-0.02, 0.26], [-0.016, len * 0.8], [0.0, len * 1.02], [-0.05, len * 0.84], [-0.042, len * 0.66], [-0.068, len * 0.56], [-0.044, len * 0.44], [-0.058, 0.32]], depth: 0.018, color: FM.white, mat: 'crystal', gloss: 0, smooth: 0 },
];

export const reifklinge: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { hipY: 0.95, hipW: 0.1, spineY: 1.07, chestY: 1.25, neckY: 1.49, headY: 1.56, headZ: 0.02, shoulderW: 0.215, shoulderY: 1.43, upperArm: 0.3, foreArm: 0.28, thigh: 0.46, shin: 0.42 },
  palette: { ...FK_PALETTE },
  scale: 1,
  glow: 1.35,
  height: 1.86,
  shadowRadius: 0.48,
  anim: { set: 'fk_klinge', walkSpeed: 1.2, runSpeed: 3.4, lean: 4, idleScale: 0.4 },
  chains: [{ name: 'cape', bone: 'chest', pos: [0.02, 0.14, -0.13], dir: [0.1, -1, -0.2], segments: 4, segLen: 0.22, stiffness: 60, damping: 9, drag: 0.8, sway: 2, hang: 0.85 }],
  parts: [
    // waist like a needle: mail under plate
    torso([[0, -0.1, 0, 0.13, 0.11], [0, 0.05, 0, 0.115, 0.095], [0, 0.18, 0.005, 0.125, 0.1], [0, 0.42, 0, 0.18, 0.125], [0, 0.56, 0, 0.08, 0.08]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: FM.indigoDark, mat: 'cloth', sides: 9 }),
    { shape: 'loft', bone: 'chest', path: [[0, -0.12, 0.012, 0.125, 0.108], [0, -0.02, 0.02, 0.172, 0.148], [0, 0.12, 0.012, 0.198, 0.15], [0, 0.22, 0, 0.12, 0.1]], sides: 11, subdiv: 1, power: 2.3, capStart: 'none', color: FM.steel, mat: 'metal' },
    // ridge of the breast plate, frost on its edge
    rim('chest', [[0, 0.2, 0.115], [0, 0.08, 0.172], [0, -0.03, 0.17], [0, -0.13, 0.118]], 0.011),
    band('spine', [0, 0.02, 0.004], 0.128, 0.108, 0.026, FM.steelLight), band('hips', [0, 0.03, 0], 0.132, 0.112, 0.03, FM.leather, { mat: 'leather' }),
    skirt(0.02, -0.52, 0.12, 0.27, FM.indigo, { lobes: 8 }),
    ...tassets(0.0, 0.165, 0.27, 7),
    ...openHelm({ comb: 0.03 }),
    // pauldrons: three narrow lames, needles of frost blown back
    lame('upperarm_L', [-0.01, 0.0, 0], [0.12, 0.12, 0.135], [0, 0, -14]), lame('upperarm_L', [0.0, -0.06, 0], [0.11, 0.11, 0.125], [0, 0, -20], FM.steel, { shade: 0.9 }), lame('upperarm_L', [0.005, -0.115, 0], [0.1, 0.1, 0.112], [0, 0, -24], FM.steel, { shade: 0.82 }),
    hoar('upperarm_L', [0.02, 0.07, -0.02], 0.08, 0.09, 9, 0.13, 4, 3, { arc: [70, 260] }), hoar('upperarm_R', [-0.02, 0.07, -0.02], 0.08, 0.09, 9, 0.13, 4, 7, { arc: [100, 290] }),
    arm(0.3, 0.28, [0.062, 0.058, 0.046, 0.056, 0.04], { color: FM.indigoDark, mat: 'cloth', sides: 7 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.046, -0.27], [0.056, -0.18], [0.07, -0.06], [0.082, -0.02]], sides: 8, subdiv: 1, color: FM.steel, mat: 'metal', mirror: true },
    lame('forearm_L', [0, 0.0, -0.01], [0.07, 0.075, 0.075], [-90, 0, 0], FM.steelLight, { az: [0, 360], pol: [0, 60], segs: [6, 1] }),
    { shape: 'rbox', bone: 'hand_L', size: [0.07, 0.1, 0.08], round: 0.6, segs: 0, pos: [0, -0.045, 0.01], color: FM.steelDark, mat: 'metal', mirror: true },
    leg(0.46, 0.42, [0.085, 0.078, 0.056, 0.064, 0.046], { color: FM.indigoDark, mat: 'cloth', sides: 7 }),
    { shape: 'lathe', bone: 'shin_L', profile: [[0.052, -0.36], [0.068, -0.2], [0.076, -0.06], [0.062, 0.02]], sides: 8, subdiv: 1, pos: [0, 0, 0.004], color: FM.steel, mat: 'metal', mirror: true },
    lame('shin_L', [0, 0.02, 0.02], [0.07, 0.08, 0.075], [60, 0, 0], FM.steelLight, { az: [0, 360], pol: [0, 66], segs: [6, 1] }),
    boot(0.3, 0.058, 0.09, { color: FM.steelDark, mat: 'metal', sides: 7 }),
    { shape: 'ribbon', bone: '', chain: 'cape', width: 0.26, width2: 0.44, cols: 8, folds: 3, foldDepth: 0.05, bow: 0.05, rows: 1, jag: 1, color: FM.indigo, mat: 'cloth' },
    ...drip('forearm_L', [0.05, -0.08, -0.05], [0.05, -0.24, -0.04], 3, 0.09, 2, 0.012),
  ],
  held: { grip: 'none', parts: inHand(rimeSword(1.12), 'R', 1) },
  portrait: { yaw: 26, center: 0.68, zoom: 1.0 },
};
