/** Skeleton measures of the six heroes (metres). Shared by the recipes and the pose baker. */
import type { ClassId } from '../../../../shared/ids';
import type { Proportions } from '../../types';

export const HERO_BODY: Record<ClassId, Proportions> = {
  // a wedge: very wide shoulders, long arms
  vernichter: { hipY: 0.98, spineY: 1.12, chestY: 1.33, neckY: 1.6, headY: 1.68, shoulderW: 0.33, shoulderY: 1.54, upperArm: 0.33, foreArm: 0.32, hipW: 0.13, thigh: 0.46, shin: 0.44 },
  // a column: narrow, long legs under the robe
  arkanistin: { hipY: 1.0, spineY: 1.12, chestY: 1.28, neckY: 1.52, headY: 1.61, shoulderW: 0.165, shoulderY: 1.46, upperArm: 0.28, foreArm: 0.27, hipW: 0.085, thigh: 0.46, shin: 0.43 },
  // a coiled spring: low, lean, long limbs
  schatten: { hipY: 0.96, spineY: 1.08, chestY: 1.26, neckY: 1.48, headY: 1.56, shoulderW: 0.2, shoulderY: 1.42, upperArm: 0.29, foreArm: 0.28, hipW: 0.095, thigh: 0.46, shin: 0.43 },
  // wild and upright
  druidin: { hipY: 0.98, spineY: 1.1, chestY: 1.27, neckY: 1.5, headY: 1.58, shoulderW: 0.175, shoulderY: 1.44, upperArm: 0.28, foreArm: 0.27, hipW: 0.095, thigh: 0.46, shin: 0.43 },
  // a tower: broad, heavy chest, short neck
  paladin: { hipY: 1.0, spineY: 1.14, chestY: 1.34, neckY: 1.6, headY: 1.68, shoulderW: 0.29, shoulderY: 1.54, upperArm: 0.32, foreArm: 0.3, hipW: 0.12, thigh: 0.47, shin: 0.44 },
  // a hanging figure: hunched, narrow, long arms
  nekromant: { hipY: 1.0, spineY: 1.12, chestY: 1.3, neckY: 1.52, headY: 1.58, shoulderW: 0.185, shoulderY: 1.48, upperArm: 0.3, foreArm: 0.29, hipW: 0.09, thigh: 0.46, shin: 0.43 },
};
