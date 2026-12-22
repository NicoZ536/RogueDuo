/** Parts on bones that only stand still (recipe.spinners with spin 0), used for the later phases of a boss (forms.ts). */
import type { PartDef, Vec3Tuple } from '../../types';

/** Scale of parts that wait inside a body until a later phase lets them out. */
export const SEED = 0.04;

/** The animator starts every spinner at an angle of its own (2.399 rad apart); a bone that stands still keeps it. */
const PHASE = 2.399;

/** Turn the parts of the recipe's spinner number `index` back, so that they sit the way they were drawn. Parts must not bring a rotation. */
export function still(index: number, parts: PartDef[]): PartDef[] {
  const a = -index * PHASE;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return parts.map((p) => {
    if (p.rot) throw new Error('still(): part already has a rotation');
    const q = p.pos ?? [0, 0, 0];
    return { ...p, rot: [0, (a * 180) / Math.PI, 0], pos: [q[0] * c + q[2] * s, q[1], q[2] * c - q[0] * s] as Vec3Tuple } as PartDef;
  });
}
