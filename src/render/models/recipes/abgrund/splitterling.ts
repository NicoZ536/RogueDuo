/**
 * ab_splitterling — an arrowhead that learned to walk: two halves of one broken shard with the light between them, six
 * needles for legs, a spike thrown back over the body. The halves hang on the wing case hinges, so that it can break.
 */
import type { ModelRecipe, PartDef, Vec3Tuple } from '../../types';
import { AB_PALETTE, AM, bent, crystal, eye, seam, shard } from './shared';

/** Hinge of a half in model space. */
const HX = 0.04;
const HY = 0.58;
const HZ = 0.05;
const on = (x: number, y: number, z: number): Vec3Tuple => [x - HX, y - HY, z - HZ];

const LEGS: readonly [number, number, number][] = [[0.24, 0.17, 0.3], [0.0, 0.01, 0.03], [-0.22, -0.14, -0.34]];

export const splitterling: ModelRecipe = {
  archetype: 'insectoid',
  proportions: { bodyY: 0.38, legReach: 0.36, bodyW: 0.13 },
  palette: AB_PALETTE,
  scale: 1.12,
  glow: 1.9,
  height: 0.95,
  shadowRadius: 0.5,
  anim: { set: 'ab_splitterling', walkSpeed: 1.6, runSpeed: 5.4, lean: 5 },
  parts: [
    // the two halves: long, flat on the inside, ragged where they parted
    crystal('elytron_L', [[...on(0.045, 0.37, 0.72), 0], [...on(0.1, 0.42, 0.4), 0.085, 0.1], [...on(0.15, 0.47, 0.04), 0.125, 0.14], [...on(0.13, 0.52, -0.3), 0.08, 0.1], [...on(0.09, 0.6, -0.56), 0]] as never, 5, { sides: 5, color: AM.crystal, mirror: true, front: [0, 1, 0] }),
    // plates that overlap the back like a broken shield
    shard('elytron_L', on(0.12, 0.52, 0.32), on(0.3, 0.66, -0.12), 0.1, 11, { flat: 0.4, color: AM.crystalLight, mirror: true, front: [0, 1, 0] }),
    shard('elytron_L', on(0.14, 0.54, 0.05), on(0.27, 0.78, -0.42), 0.09, 17, { flat: 0.45, color: AM.crystal, mirror: true, front: [0, 1, 0] }),
    // light in the crack
    { shape: 'loft', bone: 'body', path: [[0, 0.02, 0.46, 0.01], [0, 0.08, 0.2, 0.042, 0.06], [0, 0.13, -0.08, 0.05, 0.075], [0, 0.16, -0.32, 0.012]], sides: 5, subdiv: 0, color: 'accent', emissive: 1, smooth: 0 },
    // the spike: the arrow that shows from above where it is going to jump
    crystal('abdomen', [[0, 0.02, 0.08, 0.06, 0.05], [0.01, 0.16, -0.12, 0.1, 0.075], [0.0, 0.4, -0.42, 0.055, 0.045], [-0.02, 0.62, -0.6, 0]], 23, { sides: 5, color: AM.crystalLight }),
    shard('abdomen', [0.08, 0.04, 0.0], [0.24, 0.26, -0.46], 0.05, 31, { color: AM.crystalDark }),
    shard('abdomen', [-0.08, 0.04, 0.0], [-0.19, 0.18, -0.36], 0.045, 37, { color: AM.crystal }),
    // head: a wedge with two cutting edges
    crystal('head', [[0, 0.02, -0.06, 0.07, 0.06], [0, 0.03, 0.1, 0.085, 0.06], [0, -0.05, 0.34, 0]], 41, { sides: 5, color: AM.crystalDark, front: [0, 1, 0] }),
    bent('mandible_L', [-0.01, 0.03, -0.08], [0.09, 0.02, 0.06], [0.0, -0.05, 0.26], 0.036, 43, { color: AM.crystalLight, mirror: true }),
    eye('head', 0.05, 0.075, 0.13, 0.06, 0.02),
    // needles
    ...LEGS.flatMap(([, , dz], i): PartDef[] => [
      crystal(`leg_L${i}_0`, [[-0.02, -0.02, 0, 0.03], [0.17, 0.12, dz * 0.28, 0.044], [0.36, 0.22, LEGS[i]![1], 0.026]], 50 + i, { sides: 4, color: AM.crystalDark, mirror: true }),
      crystal(`leg_L${i}_1`, [[-0.02, 0.04, 0, 0.034], [0.07, -0.14, dz * 0.16, 0.038], [0.17, -0.57, dz * 0.5, 0]], 60 + i, { sides: 4, color: i === 0 ? AM.crystalLight : AM.crystal, mirror: true }),
    ]),
    seam('elytron_L', [on(0.2, 0.6, 0.18), on(0.235, 0.62, 0.0), on(0.21, 0.64, -0.16)], 0.012, 0.9, { mirror: true }),
  ],
  portrait: { yaw: 34, center: 0.5, zoom: 1.15 },
};
