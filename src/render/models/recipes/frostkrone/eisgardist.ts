/** fk_mb_eisgardist — warden: the captain of the watch. Broad dark harness, a sheet of ice over the visor, halberd and tower shield. */
import { arm, boot, leg, torso } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { inHand } from '../../weapons';
import { FK_PALETTE, FM, band, drip, hoar, ice, lame, rim, skirt, tassets, type P3 } from './shared';

/** Halberd in weapon space: 2.1 long at model scale, gripped below the middle; axe blade and beak are clear ice. */
const halberd = (): PartDef[] => [
  { shape: 'loft', bone: '', path: [[0, -0.84, 0, 0.008], [0, -0.78, 0, 0.026], [0, 0.0, 0, 0.026], [0, 1.02, 0, 0.024]], sides: 7, color: FM.leather, mat: 'wood' },
  ...[-0.74, -0.12, 0.14, 0.78].map((y): PartDef => ({ shape: 'cyl', bone: '', r: 0.034, h: 0.045, sides: 8, pos: [0, y, 0], color: FM.steelLight, mat: 'metal' })),
  { shape: 'extrude', bone: '', outline: [[-0.03, 0.8], [0.03, 0.8], [0.026, 1.14], [-0.026, 1.14]], depth: 0.05, color: FM.steel, mat: 'metal', smooth: 0 },
  // blade: steel socket, edge of glowing ice, broken like a floe
  { shape: 'extrude', bone: '', outline: [[0.03, 0.84], [0.13, 0.82], [0.24, 0.72], [0.27, 0.9], [0.26, 1.06], [0.17, 1.16], [0.03, 1.08]], depth: 0.045, bevel: 0.014, color: FM.steelLight, mat: 'metal', smooth: 0 },
  { shape: 'extrude', bone: '', outline: [[0.19, 0.74], [0.27, 0.6], [0.36, 0.74], [0.39, 0.9], [0.355, 1.08], [0.24, 1.28], [0.2, 1.13], [0.255, 1.04], [0.26, 0.9]], depth: 0.034, bevel: 0.012, color: 'accent', emissive: 0.7, smooth: 0 },
  ice('', [-0.02, 0.98, 0], [-0.3, 0.88, 0], 0.045, FM.white, { sides: 4 }), ice('', [-0.02, 1.06, 0], [-0.2, 1.08, 0], 0.03, FM.ice, { sides: 4 }),
  { shape: 'loft', bone: '', path: [[0, 1.1, 0, 0.026, 0.018], [0, 1.24, 0, 0.042, 0.016], [0, 1.62, 0, 0.003]], sides: 4, subdiv: 0, smooth: 0, color: 'accent', emissive: 0.6 },
];
/** Tower shield on the left forearm, authored upright, face to +Z. */
function tower(): PartDef[] {
  const b = 'hand_L';
  const x = -0.02;
  const y = 0.08;
  const z = 0.17;
  const o: [number, number][] = [[-0.36, -0.64], [0, -0.76], [0.36, -0.64], [0.39, 0.0], [0.37, 0.52], [0.2, 0.6], [0.0, 0.7], [-0.2, 0.6], [-0.37, 0.52], [-0.39, 0.0]];
  const k = (s: number): [number, number][] => o.map(([a, c]): [number, number] => [a * s, c * s]);
  const crest = (pts: [number, number][]): PartDef => ({ shape: 'extrude', bone: b, outline: pts.map(([a, c]): [number, number] => [a * 0.5, c * 0.5]), depth: 0.03, bevel: 0.008, pos: [x, y - 0.02, z + 0.068], color: FM.white, mat: 'metal', smooth: 0 });
  return [
    { shape: 'extrude', bone: b, outline: o, depth: 0.075, bevel: 0.022, pos: [x, y, z], color: FM.steelLight, mat: 'metal', smooth: 0 },
    { shape: 'extrude', bone: b, outline: k(0.87), depth: 0.1, bevel: 0.01, pos: [x, y, z + 0.003], color: FM.steel, mat: 'metal', smooth: 0 },
    // crown over peak
    crest([[-0.5, -0.5], [-0.06, -0.5], [-0.12, -0.18], [0.02, -0.06], [-0.03, 0.14], [-0.2, -0.12]]), crest([[0.04, -0.5], [0.5, -0.5], [0.24, -0.06], [0.02, 0.14], [0.08, -0.08], [-0.03, -0.2]]), crest([[-0.34, 0.26], [0.34, 0.26], [0.42, 0.62], [0.2, 0.42], [0.0, 0.72], [-0.2, 0.42], [-0.42, 0.62]]),
    ...([[-0.33, 0.44], [0.33, 0.44], [-0.35, 0], [0.35, 0], [-0.32, -0.54], [0.32, -0.54]] as [number, number][]).map(([a, c]): PartDef => ({ shape: 'sphere', bone: b, r: 0.026, detail: 0, pos: [x + a, y + c, z + 0.045], color: FM.frost, mat: 'metal' })),
    // ice has run down the face and hangs from its foot
    ice(b, [x + 0.3, y + 0.56, z + 0.03], [x + 0.26, y + 0.02, z + 0.09], 0.08, FM.ice, { flat: 0.4, sides: 5 }), ice(b, [x + 0.16, y + 0.62, z + 0.03], [x + 0.15, y + 0.3, z + 0.09], 0.06, FM.white, { flat: 0.4 }), ice(b, [x - 0.33, y + 0.5, z + 0.03], [x - 0.34, y + 0.16, z + 0.08], 0.055, FM.white, { flat: 0.4 }),
    ice(b, [x + 0.2, y + 0.58, z], [x + 0.3, y + 0.86, z - 0.03], 0.055, FM.white), ice(b, [x - 0.24, y + 0.58, z], [x - 0.34, y + 0.8, z - 0.03], 0.05, FM.ice),
    ...drip(b, [x - 0.3, y - 0.64, z], [x + 0.3, y - 0.64, z], 6, 0.18, 4, 0.02),
  ];
}
const greave = (y: number): P3[] => [[0, y, 0.1], [0, y - 0.16, 0.105], [0, y - 0.32, 0.08]];

export const eisgardist: ModelRecipe = {
  archetype: 'heavy',
  proportions: { hipY: 0.98, hipW: 0.15, spineY: 1.13, chestY: 1.38, chestZ: 0.03, neckY: 1.66, headY: 1.71, headZ: 0.07, shoulderW: 0.35, shoulderY: 1.57, upperArm: 0.36, foreArm: 0.34, thigh: 0.47, shin: 0.43 },
  palette: { ...FK_PALETTE },
  scale: 1.62,
  glow: 1.35,
  height: 2.1,
  shadowRadius: 0.66,
  anim: { set: 'fk_gardist', walkSpeed: 0.8, runSpeed: 1.9, lean: 2, tempo: 0.85, idleScale: 0.5 },
  chains: [{ name: 'cape', bone: 'chest', pos: [0, 0.16, -0.2], dir: [0, -1, -0.16], segments: 5, segLen: 0.25, stiffness: 70, damping: 10, drag: 0.7, sway: 1.5, hang: 0.85 }],
  parts: [
    torso([[0, -0.12, 0, 0.2, 0.16], [0, 0.04, 0, 0.19, 0.15], [0, 0.2, 0.01, 0.2, 0.16], [0, 0.46, 0.03, 0.29, 0.19], [0, 0.66, 0.03, 0.13, 0.12]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: FM.clothDark, mat: 'cloth', sides: 10 }),
    // breast plate with a keel, faulds of three lames
    { shape: 'loft', bone: 'chest', path: [[0, -0.18, 0.005, 0.2, 0.165], [0, -0.04, 0.02, 0.27, 0.225], [0, 0.12, 0.01, 0.33, 0.225], [0, 0.24, -0.02, 0.26, 0.17], [0, 0.3, -0.02, 0.15, 0.12]], sides: 12, subdiv: 1, power: 2.4, capStart: 'none', color: FM.steel, mat: 'metal' },
    { shape: 'extrude', bone: 'chest', outline: [[-0.03, -0.17], [0.03, -0.17], [0.045, 0.06], [0.14, 0.17], [0.1, 0.2], [0, 0.14], [-0.1, 0.2], [-0.14, 0.17], [-0.045, 0.06]], depth: 0.05, bevel: 0.015, pos: [0, 0.02, 0.232], rot: [4, 0, 0], color: FM.steelLight, mat: 'metal', smooth: 0 },
    band('spine', [0, 0.05, 0.01], 0.206, 0.172, 0.036, FM.steel), band('spine', [0, -0.02, 0.008], 0.212, 0.176, 0.036, FM.steelLight), band('hips', [0, 0.06, 0], 0.216, 0.18, 0.04, FM.steel),
    skirt(0.02, -0.72, 0.19, 0.4, FM.cloth, { lobes: 11 }),
    ...tassets(0.02, 0.25, 0.36, 8), ...tassets(-0.02, 0.23, 0.5, 6, FM.steelDark),
    // helm: closed, square, the visor lost under one smooth pane of ice
    { shape: 'loft', bone: 'head', path: [[0, -0.12, 0.0, 0.12, 0.13], [0, 0.0, 0.01, 0.148, 0.165], [0, 0.14, 0.0, 0.146, 0.162], [0, 0.23, -0.01, 0.115, 0.13], [0, 0.262, -0.01, 0.05, 0.06]], sides: 10, subdiv: 1, power: 2.5, capStart: 'none', color: FM.steel, mat: 'metal' },
    { shape: 'extrude', bone: 'head', outline: [[-0.115, 0.012], [0.115, 0.012], [0.105, 0.05], [-0.105, 0.05]], depth: 0.05, pos: [0, 0.03, 0.15], color: FM.black, mat: 'cloth', smooth: 0 },
    { shape: 'shell', bone: 'head', r: [0.165, 0.2, 0.19], az: [-62, 62], pol: [52, 128], thickness: 0.016, segs: [8, 4], pos: [0, 0.04, 0.0], color: FM.ice, mat: 'crystal', gloss: 0.9 },
    { shape: 'extrude', bone: 'head', outline: [[-0.09, -0.012], [0.09, -0.012], [0.082, 0.014], [-0.082, 0.014]], depth: 0.012, pos: [0, 0.068, 0.187], color: FM.iceDark, mat: 'crystal', gloss: 0, smooth: 0 },
    { shape: 'extrude', bone: 'head', outline: [[-0.2, 0.0], [0.17, 0.0], [0.13, 0.07], [-0.02, 0.1], [-0.17, 0.15], [-0.26, 0.08]], depth: 0.026, bevel: 0.008, pos: [0, 0.22, -0.01], rot: [0, -90, 0], color: FM.steelLight, mat: 'metal', smooth: 0 },
    hoar('head', [0, 0.27, -0.08], 0.05, 0.13, 12, 0.2, -18, 5, { arc: [84, 276], w: 0.24, color: FM.white }),
    ...drip('head', [-0.12, -0.06, 0.16], [0.12, -0.06, 0.16], 5, 0.13, 6, 0.016),
    // gorget, fur collar turned to ice
    { shape: 'lathe', bone: 'neck', profile: [[0.21, -0.08], [0.175, 0.0], [0.17, 0.07]], sides: 12, subdiv: 1, squash: [1, 0.92], color: FM.steelLight, mat: 'metal' },
    hoar('chest', [0, 0.25, -0.03], 0.27, 0.19, 20, 0.24, 24, 9, { w: 0.32, arc: [40, 320] }), hoar('chest', [0, 0.28, -0.03], 0.2, 0.15, 16, 0.2, 4, 4, { w: 0.32, arc: [50, 310], color: FM.white }),
    // pauldrons: four lames, glacier teeth on the weather side
    ...[0, 1, 2, 3].map((i): PartDef => lame('upperarm_L', [0.02 + i * 0.008, 0.02 - i * 0.07, 0], [0.2 - i * 0.013, 0.17 - i * 0.012, 0.21 - i * 0.012], [0, 0, -10 - i * 6], i % 2 ? FM.steel : FM.steelLight, { shade: 1 - i * 0.05 })),
    ice('upperarm_L', [0.08, 0.14, -0.03], [0.22, 0.44, -0.12], 0.08, FM.white), ice('upperarm_L', [0.14, 0.09, 0.05], [0.36, 0.28, 0.02], 0.065, FM.ice), ice('upperarm_L', [0.0, 0.16, -0.08], [0.04, 0.38, -0.24], 0.06, FM.ice),
    ice('upperarm_R', [-0.08, 0.14, -0.03], [-0.2, 0.38, -0.14], 0.075, FM.ice), ice('upperarm_R', [-0.15, 0.08, 0.02], [-0.36, 0.2, -0.05], 0.06, FM.white),
    arm(0.36, 0.34, [0.1, 0.095, 0.075, 0.09, 0.066], { color: FM.clothDark, mat: 'cloth', sides: 7 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.075, -0.32], [0.09, -0.2], [0.118, -0.05], [0.13, 0.0]], sides: 9, subdiv: 1, color: FM.steel, mat: 'metal', mirror: true },
    lame('forearm_L', [0, 0.0, -0.01], [0.115, 0.12, 0.12], [-90, 0, 0], FM.steelLight, { az: [0, 360], pol: [0, 62], segs: [7, 1] }),
    { shape: 'rbox', bone: 'hand_L', size: [0.12, 0.14, 0.13], round: 0.55, segs: 0, pos: [0, -0.055, 0.015], color: FM.steelDark, mat: 'metal', mirror: true },
    leg(0.47, 0.43, [0.13, 0.12, 0.088, 0.1, 0.075], { color: FM.clothDark, mat: 'cloth', sides: 7 }),
    { shape: 'lathe', bone: 'shin_L', profile: [[0.082, -0.37], [0.108, -0.2], [0.112, -0.04], [0.095, 0.05]], sides: 9, subdiv: 1, color: FM.steel, mat: 'metal', mirror: true },
    lame('shin_L', [0, 0.03, 0.03], [0.105, 0.12, 0.11], [60, 0, 0], FM.steelLight, { az: [0, 360], pol: [0, 68], segs: [7, 1] }),
    rim('shin_L', greave(-0.03), 0.012, { mirror: true }),
    boot(0.38, 0.092, 0.13, { color: FM.steelDark, mat: 'metal', sides: 7 }),
    { shape: 'ribbon', bone: '', chain: 'cape', width: 0.5, width2: 0.92, cols: 10, folds: 4, foldDepth: 0.07, bow: 0.1, rows: 1, jag: 1, color: FM.cloth, mat: 'cloth' },
  ],
  held: { grip: 'none', parts: [...inHand(halberd(), 'R', 1), ...tower()] },
  portrait: { yaw: 26, center: 0.74, zoom: 1.0 },
};
