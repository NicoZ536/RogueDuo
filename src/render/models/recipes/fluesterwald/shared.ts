/**
 * Material language of the Flüsterwald creatures: dark bark, dead leaves, moss, a bone-white mask on everything that
 * hunts, one light from inside. The mask is the readable spot from above.
 */
import { place } from '../../compose';
import type { Palette, PartDef, Vec3Tuple } from '../../types';

export const FW_PALETTE: Palette = { base: 0x54433a, secondary: 0x6f7d4c, metal: 0x77705e, skin: 0x8b7450, accent: 0x2fe6cc, dark: 0x2b2326, bone: 0xe2d8bc };
export const THORN = 0x3a2c30;
export const DEAD_LEAF = 0x9a6a3c;
export const HEARTWOOD = 0xa88e68;

/** A small carved seed mask with two lit eyes, facing +Z; for dornlings that have not hatched yet. */
export function seedMask(at: { bone: string; pos: Vec3Tuple; rot: Vec3Tuple; scale?: number }): PartDef[] {
  return place(
    [
      { shape: 'shell', bone: '', r: [0.15, 0.18, 0.1], az: [-92, 92], pol: [14, 162], thickness: 0, segs: [6, 5], color: 'bone', shade: 0.74 },
      { shape: 'extrude', bone: '', outline: [[0.02, 0.03], [0.09, 0.0], [0.1, 0.05], [0.05, 0.085]], depth: 0.02, pos: [0, 0, 0.088], rot: [0, 18, 0], color: 'dark', smooth: 0 },
      { shape: 'extrude', bone: '', outline: [[-0.02, 0.03], [-0.05, 0.085], [-0.1, 0.05], [-0.09, 0.0]], depth: 0.02, pos: [0, 0, 0.088], rot: [0, -18, 0], color: 'dark', smooth: 0 },
      { shape: 'crystal', bone: '', r: 0.024, h: 0.055, pos: [0.06, 0.045, 0.1], color: 'accent', emissive: 1 },
      { shape: 'crystal', bone: '', r: 0.024, h: 0.055, pos: [-0.06, 0.045, 0.1], color: 'accent', emissive: 1 },
    ],
    at,
  );
}
