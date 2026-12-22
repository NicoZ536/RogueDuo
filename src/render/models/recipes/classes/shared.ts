/** Colours every hero shares: gilt trim and the black disc of the sewn eclipse. */
import type { PartDef } from '../../types';

export const GILT = 0xc99a50;
export const DISC = 0x120d1a;

/** The eclipse sewn on a cape: black disc and gilt ring on a chain bone (`tilt` follows the hang of the cloth). */
export const eclipseSeal = (bone: string, r: number, pos: [number, number, number], tilt: number): PartDef[] => [
  { shape: 'cyl', bone, r, h: 0.05, sides: 18, pos, rot: [tilt, 0, 0], color: DISC, mat: 'cloth' },
  { shape: 'torus', bone, r: r * 1.12, tube: r * 0.13, segs: 18, sides: 4, pos: [pos[0], pos[1], pos[2] - 0.01], rot: [tilt, 0, 0], color: GILT, mat: 'metal', gloss: 0.5 },
];
