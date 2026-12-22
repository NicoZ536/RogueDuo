/** People whom the winter stopped in the middle of a step. */
import { B, bar, box, crest, fringe, hash, plate, shard, snow } from './shapes';
import { mound } from './nature';
import { FK } from './palette';
import type { P, V3 } from './shapes';

export type Pose = 'walk' | 'carry' | 'reach' | 'kneel' | 'guard' | 'shield';
export const POSES: readonly Pose[] = ['walk', 'carry', 'reach', 'kneel', 'guard', 'shield'];
/**
 * A person under a finger of ice, stopped in the middle of a step. `s` scales, `hood` = traveller, else a guard's
 * helmet. Grey-blue throughout: they are part of the winter.
 */
export function frozen(pose: Pose, seed: number, o: { base?: boolean; color?: number } = {}): P[] {
  const c = o.color ?? FK.frozen;
  const d = FK.frozenDark;
  const kneel = pose === 'kneel';
  const k = kneel ? -0.42 : 0;
  const guard = pose === 'guard' || pose === 'shield';
  const bow = pose === 'walk' || pose === 'carry' ? 0.16 : kneel ? 0.2 : 0.04;
  const limb = (pts: V3[], r0: number, r1: number, color = c): P => ({ shape: 'loft', bone: B, sides: 6, subdiv: 0, color, mat: 'cloth', gloss: 0.3, path: pts.map((p, i): [number, number, number, number] => [...p, r0 + (r1 - r0) * (i / (pts.length - 1))]) });
  const out: P[] = [
    // coat: one closed form, hem stiff with frost
    { shape: 'loft', bone: B, sides: 9, subdiv: 1, color: c, mat: 'cloth', gloss: 0.25, path: [[0, 0.42 + k * 0.9, -0.04, kneel ? 0.36 : 0.29, 0.25], [0, 0.95 + k, 0, 0.2, 0.16], [0, 1.26 + k, bow * 0.5, 0.24, 0.17], [0, 1.45 + k, bow * 0.8, 0.13, 0.11], [0, 1.5 + k, bow, 0.07]] },
    { shape: 'sphere', bone: B, r: 0.125, detail: 1, squash: [0.95, 1.15, 1.05], pos: [0, 1.62 + k, bow + 0.03], color: guard ? FK.steel : c, mat: guard ? 'metal' : 'cloth' },
    // no face: only the shadow where one was
    { shape: 'sphere', bone: B, r: 0.085, detail: 0, squash: [0.9, 1.1, 0.7], pos: [0, 1.6 + k, bow + 0.11], color: FK.black, mat: 'cloth' },
    snow([0, 1.72 + k, bow], [0.13, 0.07, 0.13], seed + 3, { detail: 0 }),
    snow([0.02, 1.43 + k, bow * 0.5 - 0.06], [0.27, 0.075, 0.13], seed + 4, { detail: 0 }),
  ];
  if (kneel) out.push(limb([[0.12, 0.42, 0.05], [0.14, 0.4, 0.42], [0.14, 0.02, 0.4]], 0.12, 0.07, d), limb([[-0.12, 0.42, 0], [-0.14, 0.1, 0.16], [-0.14, 0.05, -0.32]], 0.12, 0.07, d));
  else {
    const stride = pose === 'walk' ? 0.3 : pose === 'carry' ? 0.2 : 0.08;
    out.push(limb([[0.1, 0.55, 0], [0.12, 0.3, stride * 0.9], [0.12, 0, stride]], 0.12, 0.075, d), limb([[-0.1, 0.55, 0], [-0.12, 0.32, -stride * 0.3], [-0.12, 0, -stride]], 0.12, 0.075, d));
  }
  const y = 1.34 + k;
  const L: V3 = [0.23, y, bow * 0.5];
  const R: V3 = [-0.23, y, bow * 0.5];
  if (pose === 'walk') out.push(limb([L, [0.34, y - 0.28, -0.1], [0.34, y - 0.48, 0.12]], 0.075, 0.05), limb([R, [-0.34, y - 0.24, 0.16], [-0.26, y - 0.2, 0.42]], 0.075, 0.05), bar([-0.26, 0, 0.5], [-0.24, 1.55, 0.4], 0.025, FK.woodDark, { mat: 'wood' }));
  else if (pose === 'carry') out.push(limb([L, [0.36, y - 0.26, 0.08], [0.2, y - 0.34, 0.4]], 0.075, 0.05), limb([R, [-0.36, y - 0.26, 0.08], [-0.2, y - 0.34, 0.4]], 0.075, 0.05), box([0.62, 0.34, 0.34], [0, y - 0.22, 0.5], FK.wood, { mat: 'wood' }), snow([0, y - 0.04, 0.5], [0.3, 0.06, 0.17], seed + 8, { detail: 0 }));
  else if (pose === 'reach') out.push(limb([L, [0.36, y + 0.12, 0.22], [0.36, y + 0.42, 0.36]], 0.075, 0.045), limb([R, [-0.34, y - 0.26, 0.02], [-0.3, y - 0.5, 0.14]], 0.075, 0.05), ...fringe(0.24, 0.4, y + 0.12, 0.26, 3, 0.3, seed, 0.022));
  else if (kneel) out.push(limb([L, [0.3, y - 0.24, 0.24], [0.04, y - 0.22, 0.38]], 0.075, 0.05), limb([R, [-0.3, y - 0.24, 0.24], [-0.04, y - 0.18, 0.4]], 0.075, 0.05));
  else {
    out.push(limb([R, [-0.4, y - 0.22, 0.08], [-0.42, y - 0.1, 0.32]], 0.08, 0.055), bar([-0.44, 0, 0.36], [-0.42, 2.3, 0.3], 0.024, FK.woodDark, { mat: 'wood' }), plate([[-0.03, 0], [0.16, 0.06], [0.2, 0.34], [0.04, 0.26], [0, 0.6], [-0.05, 0.26]], 0.025, [-0.42, 2.18, 0.3], FK.steelEdge));
    if (pose === 'shield') out.push(limb([L, [0.36, y - 0.24, 0.12], [0.24, y - 0.24, 0.36]], 0.08, 0.055), plate([[-0.26, 0.3], [-0.26, -0.24], [0, -0.52], [0.26, -0.24], [0.26, 0.3], [0, 0.36]], 0.05, [0.22, y - 0.24, 0.42], FK.steel), ...crest([0.22, y - 0.24, 0.46], [0, 0, 0], 0.32, FK.silver, 0.02));
    else out.push(limb([L, [0.35, y - 0.28, 0], [0.32, y - 0.52, 0.12]], 0.08, 0.055));
    out.push(...[-1, 1].map((s): P => ({ shape: 'shell', bone: B, r: [0.15, 0.12, 0.15], az: [0, 360], pol: [0, 95], thickness: 0.015, segs: [7, 2], pos: [s * 0.25, y + 0.02, bow * 0.4], color: FK.steel, mat: 'metal' })));
  }
  if (o.base !== false) {
    // the ice came up from the ground
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + seed;
      const R0 = 0.34 + hash(seed + i) * 0.12;
      out.push(shard([Math.cos(a) * R0, -0.05, Math.sin(a) * R0], [Math.cos(a) * (R0 * 0.66), 0.3 + hash(seed + i * 5) * 0.42, Math.sin(a) * R0 * 0.66], 0.13, i % 2 ? FK.ice : FK.iceDeep));
    }
    out.push(mound(0.66, 0.56, 0.12, seed + 1));
  }
  return out;
}
/** Outline of a standing human, about 1.75 high, foot at 0 (shadows inside clear ice). */
export const SILHOUETTE: readonly [number, number][] = [
  [-0.2, 0], [-0.04, 0], [0, 0.5], [0.06, 0], [0.2, 0.02], [0.2, 0.55], [0.17, 0.86], [0.3, 0.7], [0.37, 0.76], [0.27, 1.12], [0.23, 1.38], [0.08, 1.46], [0.1, 1.6], [0.05, 1.72], [-0.05, 1.72], [-0.1, 1.6], [-0.08, 1.46], [-0.24, 1.36], [-0.3, 1.02], [-0.34, 0.66], [-0.26, 0.62], [-0.18, 0.9], [-0.2, 0.5],
];
