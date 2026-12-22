/** fi_totenrufer — crier of the dead: bent double under a tricorn and a coat, a bell of bone, a list that never ends. */
import { arm, boot, leg, torso } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { FI_PALETTE, FM, band, claws, femur, mask, rod } from './shared';

export const CRIER: Proportions = { hipY: 0.94, hipZ: -0.04, hipW: 0.11, spineY: 1.06, chestY: 1.24, chestZ: 0.06, neckY: 1.42, headY: 1.44, headZ: 0.19, shoulderW: 0.25, shoulderY: 1.37, upperArm: 0.33, foreArm: 0.34, thigh: 0.45, shin: 0.41 };

/** Bell of bone, mouth down, 0.34 m high; its handle runs along +Y. */
export const bell: PartDef[] = [
  rod('', [[0, -0.12, 0], [0, 0.1, 0]], 0.026, {}),
  { shape: 'lathe', bone: '', profile: [[0.19, 0.42], [0.165, 0.38], [0.12, 0.28], [0.105, 0.18], [0.06, 0.11], [0, 0.09]], sides: 10, color: 'bone', mat: 'bone' },
  { shape: 'torus', bone: '', r: 0.178, tube: 0.026, segs: 12, sides: 4, pos: [0, 0.42, 0], color: FM.boneMid, mat: 'bone' },
  { shape: 'sphere', bone: '', r: 0.155, detail: 1, squash: [1, 0.3, 1], pos: [0, 0.4, 0], color: FM.void },
  { shape: 'sphere', bone: '', r: 0.05, detail: 0, pos: [0, 0.47, 0.02], color: 'accent', emissive: 0.9 },
  band('', [0, 0.23, 0], 0.118, 0.016, [0, 0, 0], FM.goldLight, 10),
];

export const totenrufer: ModelRecipe = {
  archetype: 'humanoid',
  proportions: CRIER,
  palette: { ...FI_PALETTE, base: 0x4c3f52, secondary: 0x70586a },
  height: 1.8,
  scale: 1,
  glow: 1.4,
  shadowRadius: 0.55,
  anim: { set: 'fi_rufer', walkSpeed: 0.9, runSpeed: 2.8, lean: 3 },
  chains: [
    { name: 'list', bone: 'hand_L', pos: [0.02, -0.12, 0.05], dir: [0, -1, 0.04], segments: 5, segLen: 0.27, stiffness: 12, damping: 4, drag: 1.4, sway: 6, hang: 1 },
    { name: 'coat', bone: 'chest', pos: [0, 0.02, -0.21], dir: [0, -1, -0.1], segments: 4, segLen: 0.28, stiffness: 30, damping: 6, drag: 1, sway: 3, hang: 0.6 },
    { name: 'plume', bone: 'head', pos: [0.12, 0.2, -0.1], dir: [0.3, 0.1, -1], segments: 3, segLen: 0.17, stiffness: 18, damping: 4, drag: 1.4, sway: 9 },
  ],
  parts: [
    torso([[0, -0.1, -0.04, 0.15, 0.13], [0, 0.1, -0.03, 0.155, 0.14], [0, 0.28, 0.0, 0.2, 0.17], [0, 0.42, 0.03, 0.18, 0.15], [0, 0.49, 0.1, 0.08, 0.08]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: 'base', mat: 'cloth', sides: 9 }),
    // hump under the coat
    { shape: 'sphere', bone: 'chest', r: 0.2, detail: 1, squash: [1.05, 0.8, 0.8], pos: [0.02, 0.1, -0.12], color: 'base', mat: 'cloth' },
    // the skirts of the coat, thrown open at the front, gold galloon along every edge
    ...[1, -1].map((s): PartDef => ({ shape: 'loft', bone: 'hips', path: [[s * 0.11, 0.1, 0.06, 0.09, 0.12], [s * 0.17, -0.2, 0.05, 0.12, 0.17], [s * 0.24, -0.62, 0.04, 0.15, 0.24]], sides: 7, subdiv: 0, legs: 0.8, capEnd: 'none', color: 'base', mat: 'cloth' })),
    ...[1, -1].map((s): PartDef => ({ shape: 'loft', bone: 'hips', path: [[s * 0.05, 0.08, 0.17, 0.02, 0.014], [s * 0.1, -0.22, 0.205, 0.026, 0.014], [s * 0.15, -0.62, 0.26, 0.032, 0.014]], sides: 4, subdiv: 0, legs: 0.8, color: FM.goldLight, mat: 'metal' })),
    { shape: 'ribbon', bone: '', chain: 'coat', width: 0.42, width2: 0.56, cols: 6, folds: 2, foldDepth: 0.05, bow: 0.1, jag: 0.35, color: 'base', shade: 0.88 },
    // wide collar, two rows of buttons
    { shape: 'shell', bone: 'chest', r: [0.27, 0.2, 0.24], az: [40, 320], pol: [30, 92], thickness: 0.022, segs: [8, 1], pos: [0, 0.03, 0.03], color: 'secondary', mat: 'cloth' },
    ...[0, 1, 2].map((i): PartDef => ({ shape: 'sphere', bone: i < 2 ? 'chest' : 'spine', r: 0.022, detail: 0, pos: [0.075, (i < 2 ? 0.02 - i * 0.12 : -0.06), 0.18 - i * 0.015], color: FM.goldLight, mat: 'metal', mirror: true })),
    // tricorn: the shape one sees from above, worn low over a bone mask
    { shape: 'loft', bone: 'head', path: [[0, -0.08, 0.0, 0.08, 0.085], [0, 0.06, 0.0, 0.115, 0.12], [0, 0.18, -0.02, 0.1, 0.11]], sides: 7, subdiv: 0, color: FM.clothDark, mat: 'cloth' },
    ...mask('head', [0, -0.01, 0.075], 0.86, [8, 0, 0]),
    { shape: 'lathe', bone: 'head', profile: [[0.12, 0.13], [0.125, 0.24], [0.1, 0.28], [0, 0.29]], sides: 8, color: 0x3a3040, mat: 'cloth' },
    ...[0, 120, 240].map((d): PartDef => {
      const a = (d * Math.PI) / 180;
      const p = (deg: number, r: number, y: number, w: number): [number, number, number, number] => [Math.sin(a + (deg * Math.PI) / 180) * r, y, Math.cos(a + (deg * Math.PI) / 180) * r, w];
      return { shape: 'loft', bone: 'head', path: [p(2, 0.3, 0.16, 0.022), p(32, 0.215, 0.23, 0.05), p(60, 0.185, 0.27, 0.062), p(88, 0.215, 0.23, 0.05), p(118, 0.3, 0.16, 0.022)], sides: 5, subdiv: 0, color: 0x3a3040, mat: 'cloth' };
    }),
    ...[0, 120, 240].map((d): PartDef => {
      const a = (d * Math.PI) / 180;
      const p = (deg: number, r: number, y: number): [number, number, number, number] => [Math.sin(a + (deg * Math.PI) / 180) * r, y, Math.cos(a + (deg * Math.PI) / 180) * r, 0.015];
      return { shape: 'loft', bone: 'head', path: [p(0, 0.315, 0.175), p(32, 0.225, 0.285), p(60, 0.19, 0.335), p(88, 0.225, 0.285), p(120, 0.315, 0.175)], sides: 4, subdiv: 0, color: FM.goldLight, mat: 'metal' };
    }),
    { shape: 'ribbon', bone: '', chain: 'plume', width: 0.1, width2: 0.16, cols: 3, folds: 0.7, foldDepth: 0.03, jag: 0.8, color: FM.boneMid, mat: 'fur' },
    arm(0.33, 0.34, [0.08, 0.075, 0.05, 0.058, 0.045], { color: 'base', sides: 6 }),
    { shape: 'loft', bone: 'forearm_L', path: [[0, -0.18, 0, 0.066, 0.07], [0, -0.31, 0, 0.09, 0.095]], sides: 7, subdiv: 0, capEnd: 'flat', color: 'secondary', mat: 'cloth', mirror: true },
    band('forearm_L', [0, -0.3, 0], 0.092, 0.014, [0, 0, 0], FM.goldLight, 8),
    band('forearm_R', [0, -0.3, 0], 0.092, 0.014, [0, 0, 0], FM.goldLight, 8),
    ...claws('hand_L', [0, 0.03, 0], 4, 0.15, 0.022, 0.09, { curl: 0.5 }),
    { shape: 'rbox', bone: 'hand_R', segs: 0, size: [0.09, 0.11, 0.09], round: 0.5, pos: [0, -0.05, 0.02], color: 'bone', mat: 'bone' },
    leg(0.45, 0.41, [0.09, 0.08, 0.052, 0.06, 0.04], { color: FM.clothDark, sides: 6, fwd: 0.02 }),
    boot(0.27, 0.075, 0.12, { color: FM.leather, mat: 'leather', sides: 6 }),
    ...inHand(bell, 'R', 1),
    // the list of the called: paper, ruled with crimson
    { shape: 'ribbon', bone: '', chain: 'list', width: 0.26, width2: 0.3, cols: 2, folds: 0.4, foldDepth: 0.02, color: FM.paper, mat: 'cloth' },
    ...[0, 1, 2, 3].map((i): PartDef => ({ shape: 'rbox', bone: `list_${i + 1}`, segs: 0, size: [0.17 - (i % 2) * 0.05, 0.025, 0.012], round: 0.2, pos: [0.0, -0.08, 0.026], color: 'accent', emissive: 0.75 })),
    ...place3(),
  ],
  portrait: { yaw: -22, center: 0.8, zoom: 1.05 },
};
/** Roller of the scroll in the left hand. */
function place3(): PartDef[] {
  return [femur('hand_L', [-0.14, -0.12, 0.05], [0.18, -0.12, 0.05], 0.024, { color: FM.boneMid })];
}
