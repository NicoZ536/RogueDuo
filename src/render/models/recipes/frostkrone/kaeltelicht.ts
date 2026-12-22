/** fk_kaeltelicht — a lantern without a bearer: square steel, six struts, a faceted cold crystal. Never round, never golden. */
import type { ModelRecipe, PartDef } from '../../types';
import { FK_PALETTE, FM, drip, ice, seam } from './shared';

/** The crystal hangs on an arm bone in the axis of the cage, so that clips can spin it on its own. */
const CORE = 'upperarm_L';
const H = 0.36;
const R = 0.25;
const corner = (i: number, r: number): [number, number] => [Math.sin((i * Math.PI) / 3) * r, Math.cos((i * Math.PI) / 3) * r];
/** Hexagonal frame with thickness at height y. */
const hoop = (y: number, r: number, t: number, color: number = FM.steel): PartDef[] => Array.from({ length: 6 }, (_, i): PartDef => {
  const [ax, az] = corner(i, r);
  const [bx, bz] = corner(i + 1, r);
  return { shape: 'loft', bone: 'chest', path: [[ax, y, az, t, t * 1.25], [bx, y, bz, t, t * 1.25]], side: [0, 1, 0], sides: 4, subdiv: 0, smooth: 0, color, mat: 'metal' };
});

export const kaeltelicht: ModelRecipe = {
  archetype: 'floater',
  proportions: { hipY: 0.92, chestY: 1.0, neckY: 1.3, headY: 1.42, shoulderW: 0, shoulderY: 1.04, upperArm: 0.1, foreArm: 0.1, tailSeg: 0.2 },
  palette: { ...FK_PALETTE },
  scale: 1,
  glow: 1.6,
  height: 1.56,
  shadowRadius: 0.42,
  anim: { set: 'fk_licht', walkSpeed: 1.0, runSpeed: 2.8, hover: 0.12, bob: 0.07, lean: 14 },
  spinners: [{ name: 'splitter', bone: 'chest', pos: [0, 0.04, 0], spin: -22 }],
  parts: [
    // crystal: long octahedron with a second one grown through it
    { shape: 'crystal', bone: CORE, r: 0.18, h: 0.62, sides: 6, mid: 0.5, pos: [0, -0.05, 0], color: 0x1c6cb0, emissive: 0.3, mat: 'crystal', gloss: 0.5 },
    { shape: 'crystal', bone: CORE, r: 0.09, h: 0.4, sides: 5, pos: [0.07, -0.05, 0.02], rot: [0, 0, -34], color: 0x2f8acb, emissive: 0.3, mat: 'crystal', gloss: 0.5 },
    // edges that burn
    ...[0, 60, 120, 180, 240, 300].map((a): PartDef => seam(CORE, [[0, 0.26, 0], [Math.sin(a / 57.3) * 0.18, -0.05, Math.cos(a / 57.3) * 0.18], [0, -0.36, 0]], 0.013)),
    // cage: hexagon, never a circle; the struts bulge outwards and end in points
    ...hoop(-H * 0.66, R, 0.024), ...hoop(H * 0.72, R * 0.94, 0.024), 
    ...Array.from({ length: 6 }, (_, i): PartDef => {
      const [x, z] = corner(i, 1);
      return { shape: 'loft', bone: 'chest', path: [[x * 0.1, -H * 1.35, z * 0.1, 0.006], [x * R * 0.86, -H * 0.95, z * R * 0.86, 0.018], [x * R * 1.1, -H * 0.4, z * R * 1.1, 0.021], [x * R * 1.12, H * 0.3, z * R * 1.12, 0.021], [x * R * 0.94, H * 0.8, z * R * 0.94, 0.022], [x * 0.06, H * 1.3, z * 0.06, 0.018]], sides: 4, subdiv: 0, smooth: 0, color: i % 2 ? FM.steel : FM.steelLight, shade: i % 2 ? 1 : 0.86, mat: 'metal' };
    }),
    // no roof: the light has to be seen from above; only a small cap where the struts meet
    { shape: 'lathe', bone: 'chest', profile: [[0.085, 0.0], [0.075, 0.05], [0.02, 0.1]], sides: 6, pos: [0, H * 1.2, 0], color: FM.steelDark, mat: 'metal', smooth: 0 },
    { shape: 'lathe', bone: 'chest', profile: [[0.0, -0.09], [0.075, -0.03], [0.085, 0.02], [0.03, 0.05]], sides: 6, pos: [0, -H * 1.02, 0], color: FM.steelDark, mat: 'metal', smooth: 0 },
    // carrying ring, two broken links: whoever held it is gone
    { shape: 'torus', bone: 'neck', r: 0.09, tube: 0.018, segs: 6, sides: 4, pos: [0, 0.16, 0], rot: [90, 0, 0], color: FM.steelLight, mat: 'metal' },
    { shape: 'torus', bone: 'head', r: 0.045, tube: 0.013, segs: 6, sides: 4, pos: [0.02, 0.12, 0], rot: [90, 70, 0], scale: [1, 1, 1.5], color: FM.steel, mat: 'metal' }, { shape: 'torus', bone: 'head', r: 0.045, tube: 0.013, segs: 6, sides: 4, arc: 250, pos: [0.05, 0.22, 0], rot: [90, 10, 20], scale: [1, 1, 1.5], color: FM.steel, mat: 'metal' },
    // rime grown on the weather side, icicles below, splinters that circle it
    ice('chest', [R * 0.9, 0.12, -0.06], [R * 1.9, 0.26, -0.2], 0.05, FM.white), ice('chest', [-R * 0.9, -0.02, -0.08], [-R * 1.7, 0.08, -0.3], 0.045, FM.ice), ice('chest', [R * 0.4, 0.28, -0.18], [R * 0.9, 0.46, -0.42], 0.042, FM.frost), ice('chest', [-R * 0.5, 0.26, -0.14], [-R * 1.1, 0.42, -0.34], 0.045, FM.white),
    ...drip('chest', [-R * 0.8, -H * 0.72, 0.12], [R * 0.8, -H * 0.72, 0.12], 5, 0.2, 3, 0.018), ...drip('chest', [-R * 0.7, -H * 0.72, -0.14], [R * 0.7, -H * 0.72, -0.14], 4, 0.16, 8, 0.016),
    ...[0, 130, 235].map((a, i): PartDef => ice('splitter', [Math.sin(a / 57.3) * 0.44, -0.08 + i * 0.07, Math.cos(a / 57.3) * 0.44], [Math.sin(a / 57.3 + 0.3) * 0.5, 0.06 + i * 0.07, Math.cos(a / 57.3 + 0.3) * 0.5], 0.03, i % 2 ? FM.white : FM.ice, { sides: 4 })),
  ],
  portrait: { yaw: 20, center: 0.68, zoom: 1.3 },
};
