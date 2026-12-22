/** fi_klageglocke — a church bell that tore loose: verdigris and gold, a burning crack from rim to crown, a thigh bone for a tongue. */
import type { ModelRecipe, PartDef, Proportions, Vec3Tuple } from '../../types';
import { FI_PALETTE, FM, blackSun, femur } from './shared';

export const BELL: Proportions = { hipY: 0.86, chestY: 0.92, neckY: 1.4, headY: 1.46, shoulderW: 0.3, shoulderY: 1.2, upperArm: 0.2, foreArm: 0.2, tailSeg: 0.2 };

/** Outer wall of the bell (radius, height above the chest bone). */
const WALL: [number, number][] = [[0.62, -0.42], [0.56, -0.34], [0.47, -0.2], [0.4, 0.02], [0.36, 0.24], [0.3, 0.38], [0.16, 0.46], [0, 0.47]];
const at = (y: number, deg: number, out = 1): Vec3Tuple => {
  let r = 0.62;
  for (let i = 0; i + 1 < WALL.length; i++) {
    const [r0, y0] = WALL[i]!;
    const [r1, y1] = WALL[i + 1]!;
    if (y >= y0 && y <= y1) r = r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  const a = (deg * Math.PI) / 180;
  return [Math.sin(a) * r * out, y, Math.cos(a) * r * out];
};
const crackPath = (pts: [number, number, number][], off: number, w: number): PartDef => ({
  shape: 'loft', bone: 'chest', path: pts.map(([y, deg, k]) => { const p = at(y, deg, off); return [p[0], p[1], p[2], 0.036 * k * w, 0.024]; }), side: [1, 0, 0], sides: 4, subdiv: 0, color: w > 1 ? FM.void : 'accent', ...(w > 1 ? { mat: 'metal' } : { emissive: 1 }),
}) as PartDef;
const MAIN: [number, number, number][] = [[-0.42, 14, 1.9], [-0.33, 17, 1.5], [-0.22, 9, 1.3], [-0.1, 16, 1.1], [0.04, 7, 0.95], [0.16, 13, 0.8], [0.28, 4, 0.6], [0.38, 8, 0.3]];
const SIDE: [number, number, number][] = [[-0.1, 16, 1], [-0.06, 27, 0.8], [0.02, 36, 0.6], [0.04, 46, 0.2]];

export const klageglocke: ModelRecipe = {
  archetype: 'floater',
  proportions: BELL,
  palette: { ...FI_PALETTE, base: FM.verdi, secondary: FM.bronze, metal: FM.bronze },
  height: 1.6,
  scale: 0.92,
  glow: 2,
  shadowRadius: 0.6,
  anim: { set: 'fi_glocke', hover: 0.52, bob: 0.07, walkSpeed: 0.8, runSpeed: 2.0, lean: 7, tempo: 0.8 },
  chains: [
    { name: 'rope', bone: 'head', pos: [0.02, 0.22, -0.02], dir: [0.35, 0.5, -0.6], segments: 5, segLen: 0.15, stiffness: 10, damping: 3.5, drag: 1.5, sway: 10, hang: 0.9 },
    { name: 'veil', bone: 'chest', pos: [0, -0.3, -0.42], dir: [0, -1, -0.35], segments: 4, segLen: 0.22, stiffness: 14, damping: 4, drag: 1.6, sway: 7 },
  ],
  parts: [
    { shape: 'lathe', bone: 'chest', profile: WALL, sides: 18, color: 'base', mat: 'metal', smooth: 40 },
    // hollow inside
    { shape: 'lathe', bone: 'chest', profile: [[0, 0.1], [0.3, 0.05], [0.44, -0.2], [0.57, -0.42]], sides: 16, color: FM.void, mat: 'metal' },
    { shape: 'torus', bone: 'chest', r: 0.6, tube: 0.05, segs: 20, sides: 5, pos: [0, -0.41, 0], color: FM.goldLight, mat: 'metal' },
    { shape: 'torus', bone: 'chest', r: 0.485, tube: 0.022, segs: 18, sides: 3, pos: [0, -0.22, 0], color: FM.bronze, mat: 'metal' },
    { shape: 'torus', bone: 'chest', r: 0.375, tube: 0.026, segs: 16, sides: 3, pos: [0, 0.18, 0], color: FM.goldLight, mat: 'metal' },
    { shape: 'torus', bone: 'chest', r: 0.35, tube: 0.018, segs: 16, sides: 3, pos: [0, 0.27, 0], color: FM.bronze, mat: 'metal' },
    // relief: the sun of Auren, and mourners of bronze all around
    ...blackSun('chest', [-0.27, -0.02, 0.32], 0.1, [10, -40, 0], { rays: 10, ray: 0.06, rim: 0.014, segs: 12, glow: 0, color: FM.goldLight }),
    ...[62, 100, 140, 180, 220, 258, 296].map((d): PartDef => {
      const a = at(-0.16, d, 1.02);
      const b = at(0.03, d, 1.03);
      const c = at(0.12, d, 1.04);
      return { shape: 'loft', bone: 'chest', path: [[a[0], a[1], a[2], 0.06, 0.025], [b[0], b[1], b[2], 0.035, 0.03], [c[0], c[1], c[2], 0.036, 0.036]], sides: 5, subdiv: 0, color: FM.verdiLight, mat: 'metal', shade: 0.9 };
    }),
    // streaks of verdigris over the bronze lip
    ...[36, 76, 128, 166, 205, 246, 284, 330].map((d, i): PartDef => {
      const a = at(-0.36, d, 1.03);
      const b = at(-0.24 + (i % 3) * 0.03, d + 3, 1.02);
      return { shape: 'loft', bone: 'chest', path: [[a[0], a[1], a[2], 0.05, 0.012], [b[0], b[1], b[2], 0.016, 0.01]], sides: 4, subdiv: 0, color: FM.verdiLight, mat: 'metal' };
    }),
    crackPath(MAIN, 1.0, 2.1), crackPath(SIDE, 1.0, 1.9), crackPath(MAIN, 1.03, 0.95), crackPath(SIDE, 1.03, 0.9),
    // a shard of the lip hangs loose beside the crack
    { shape: 'extrude', bone: 'chest', outline: [[-0.09, -0.08], [0.08, -0.1], [0.05, 0.1], [-0.05, 0.05]], depth: 0.05, pos: [0.3, -0.5, 0.56], rot: [-10, 28, 24], color: FM.goldLight, mat: 'metal', smooth: 0 },
    // yoke and loops of the crown
    ...[0, 60, 120].map((d): PartDef => ({ shape: 'torus', bone: 'head', r: 0.1, tube: 0.028, segs: 10, sides: 4, pos: [0, 0.04, 0], rot: [90, d, 0], color: FM.bronze, mat: 'metal' })),
    { shape: 'loft', bone: 'head', path: [[-0.4, 0.15, 0.0, 0.045, 0.06], [-0.12, 0.17, 0, 0.07, 0.08], [0.16, 0.17, 0, 0.07, 0.08], [0.3, 0.19, 0.02, 0.04, 0.05]], sides: 5, subdiv: 0, color: FM.wood, mat: 'wood' },
    ...[-0.24, 0.16].map((x): PartDef => ({ shape: 'torus', bone: 'head', r: 0.082, tube: 0.018, segs: 8, sides: 3, pos: [x, 0.165, 0], rot: [0, 0, 90], color: FM.goldDark, mat: 'metal' })),
    { shape: 'chain', bone: '', chain: 'rope', link: { shape: 'loft', bone: '', path: [[0, 0.02, 0, 0.034], [0, -0.17, 0, 0.03]], sides: 5, subdiv: 0, color: FM.rag, mat: 'cloth' } } as unknown as PartDef,
    { shape: 'ribbon', bone: '', chain: 'veil', width: 0.6, width2: 0.36, cols: 6, folds: 2, foldDepth: 0.06, bow: -0.16, jag: 1, color: FM.clothDark, mat: 'cloth' },
    // the tongue
    femur('tail_0', [0, 0.02, 0.02], [0, -0.5, 0.02], 0.055, { sides: 6 }),
    { shape: 'torus', bone: 'tail_0', r: 0.05, tube: 0.016, segs: 8, sides: 3, pos: [0, 0.06, 0.02], rot: [90, 0, 0], color: FM.goldDark, mat: 'metal' },
    { shape: 'sphere', bone: 'chest', r: 0.2, detail: 0, squash: [1, 0.4, 1], pos: [0, 0.0, 0], color: 'accent', emissive: 0.6 },
  ],
  portrait: { yaw: 10, center: 0.6, zoom: 1 },
};
