/** Weapons of the Vernichter: great slabs of worn steel with ember veins. */
import { arcPoints, tine } from '../../../anatomy';
import { inHand } from '../../../weapons';
import { BLUED, GILT, STEEL, flip, heroWeapon } from './common';
import type { P } from './common';

heroWeapon('grossschwert', 'twohand', () => {
  // a slab of a sword: hooked ricasso, waisted blade that broadens towards a clipped point
  const right: [number, number][] = [[0.055, 0], [0.06, 0.1], [0.17, 0.17], [0.115, 0.27], [0.1, 0.5], [0.115, 0.95], [0.15, 1.2], [0.1, 1.38], [0, 1.58]];
  const outline: [number, number][] = [...right, ...right.slice(0, -1).reverse().map(([x, y]): [number, number] => [-x, y])];
  const w: P[] = [
    { shape: 'loft', bone: '', path: [[0, -0.22, 0, 0.034], [0, -0.05, 0, 0.03], [0, 0.12, 0, 0.034], [0, 0.26, 0, 0.032]], sides: 7, color: 'dark', mat: 'leather' },
    { shape: 'torus', bone: '', r: 0.035, tube: 0.012, segs: 8, sides: 4, pos: [0, 0.03, 0], color: GILT, mat: 'metal', gloss: 0.7 },
    { shape: 'sphere', bone: '', r: 0.065, detail: 1, squash: [1, 0.8, 1], pos: [0, -0.26, 0], color: GILT, mat: 'metal', gloss: 0.8 },
    // guard: two downswept horns
    { ...tine('', [[0, 0.27, 0], [0.14, 0.3, 0], [0.27, 0.27, 0], [0.33, 0.17, 0]], 0.06, { color: GILT, mat: 'metal', sides: 6 }) },
    { ...tine('', [[0, 0.27, 0], [-0.14, 0.3, 0], [-0.27, 0.27, 0], [-0.33, 0.17, 0]], 0.06, { color: GILT, mat: 'metal', sides: 6 }) },
    { shape: 'extrude', bone: '', outline, depth: 0.062, bevel: 0.05, pos: [0, 0.3, 0], color: STEEL, mat: 'metal', gloss: 0.8, smooth: 20 },
    { shape: 'extrude', bone: '', outline: [[-0.045, 0.12], [0.045, 0.12], [0.036, 1.05], [0, 1.2], [-0.036, 1.05]], depth: 0.075, pos: [0, 0.3, 0], color: BLUED, mat: 'metal', gloss: 0.4, smooth: 20 },
    ...[0.24, 0.45, 0.66, 0.87].map((y, i): P => ({ shape: 'extrude', bone: '', outline: i % 2 === 0 ? [[-0.018, 0], [0.018, 0.04], [0.018, 0.13], [-0.018, 0.09]] : [[0.018, 0], [0.018, 0.09], [-0.018, 0.13], [-0.018, 0.04]], depth: 0.088, pos: [0, 0.3 + y, 0], color: 'accent', emissive: 1, smooth: 0 })),
    { shape: 'crystal', bone: '', r: 0.05, h: 0.12, pos: [0, 0.28, 0.045], color: 'accent', emissive: 1 },
  ];
  return inHand(w);
});

heroWeapon('kriegshammer', 'twohand', () => {
  const w: P[] = [
    { shape: 'loft', bone: '', path: [[0, -0.3, 0, 0.03], [0, 0.1, 0, 0.033], [0, 0.7, 0, 0.036], [0, 1.0, 0, 0.045]], sides: 7, color: 'dark', mat: 'wood' },
    ...[-0.24, 0.16, 0.5].map((y): P => ({ shape: 'lathe', bone: '', profile: [[0.038, -0.035], [0.052, 0], [0.038, 0.035]], sides: 9, pos: [0, y, 0], color: GILT, mat: 'metal', gloss: 0.7 })),
    { ...tine('', [[0, -0.3, 0], [0, -0.38, 0], [0, -0.46, 0]], 0.045, { color: STEEL, mat: 'metal', sides: 6, subdiv: 0 }) },
    // head: striking face on one side, a hooked beak on the other, an ember furnace in the middle
    { shape: 'loft', bone: '', path: [[-0.12, 1.1, 0, 0.15, 0.15], [0.06, 1.1, 0, 0.135, 0.135], [0.18, 1.1, 0, 0.16, 0.16], [0.3, 1.1, 0, 0.205, 0.205], [0.37, 1.1, 0, 0.2, 0.2]], side: [0, 0, 1], sides: 10, power: 5, capStart: 'flat', capEnd: 'flat', color: BLUED, mat: 'metal', gloss: 0.5, smooth: 24 },
    { shape: 'loft', bone: '', path: [[0.345, 1.1, 0, 0.225, 0.225], [0.415, 1.1, 0, 0.215, 0.215]], side: [0, 0, 1], sides: 10, power: 5, capStart: 'flat', capEnd: 'flat', color: STEEL, mat: 'metal', gloss: 0.8, smooth: 20 },
    { shape: 'loft', bone: '', path: [[-0.1, 1.12, 0, 0.13, 0.12], [-0.24, 1.13, 0, 0.1, 0.085], [-0.38, 1.08, 0, 0.055, 0.05], [-0.47, 0.98, 0, 0.006]], side: [0, 0, 1], sides: 7, subdiv: 1, capStart: 'flat', color: STEEL, mat: 'metal', gloss: 0.8 },
    { shape: 'extrude', bone: '', outline: [[-0.07, -0.05], [0.07, -0.05], [0.05, 0.05], [-0.05, 0.05]], depth: 0.33, pos: [0.03, 1.1, 0], color: 'accent', emissive: 1, smooth: 0 },
    { shape: 'lathe', bone: '', profile: [[0.07, 0.86], [0.09, 0.94], [0.07, 1.0]], sides: 9, color: GILT, mat: 'metal', gloss: 0.7 },
    { ...tine('', [[0.02, 1.22, 0], [0.02, 1.34, 0], [0.02, 1.48, 0]], 0.06, { color: STEEL, mat: 'metal', sides: 6, subdiv: 0 }) },
  ];
  return inHand(w);
});

heroWeapon('doppelaxt', 'twohand', () => {
  // two great crescents with hooked horns, cut out towards the shaft
  const outer = arcPoints(0.04, 0, 0.42, -62, 62, 7);
  const inner: [number, number][] = [[0.06, 0.13], [0.03, 0.05], [0.03, -0.05], [0.06, -0.13]];
  const blade: [number, number][] = [...outer, [0.15, 0.2], ...inner, [0.15, -0.2]];
  const edge: [number, number][] = [...arcPoints(0.04, 0, 0.445, -64, 64, 7), ...arcPoints(0.04, 0, 0.375, -62, 62, 7).reverse()];
  const w: P[] = [
    { shape: 'loft', bone: '', path: [[0, -0.32, 0, 0.032], [0, 0.2, 0, 0.034], [0, 0.8, 0, 0.034], [0, 1.24, 0, 0.03]], sides: 7, color: 'dark', mat: 'wood' },
    ...[-0.26, 0.12, 0.46].map((y): P => ({ shape: 'lathe', bone: '', profile: [[0.038, -0.035], [0.052, 0], [0.038, 0.035]], sides: 9, pos: [0, y, 0], color: GILT, mat: 'metal', gloss: 0.7 })),
    { shape: 'extrude', bone: '', outline: blade, depth: 0.05, bevel: 0.02, pos: [0, 1.0, 0], color: BLUED, mat: 'metal', gloss: 0.5, smooth: 20 },
    { shape: 'extrude', bone: '', outline: flip(blade), depth: 0.05, bevel: 0.02, pos: [0, 1.0, 0], color: BLUED, mat: 'metal', gloss: 0.5, smooth: 20 },
    { shape: 'extrude', bone: '', outline: edge, depth: 0.034, bevel: 0.012, pos: [0, 1.0, 0], color: STEEL, mat: 'metal', gloss: 0.9, smooth: 20 },
    { shape: 'extrude', bone: '', outline: flip(edge), depth: 0.034, bevel: 0.012, pos: [0, 1.0, 0], color: STEEL, mat: 'metal', gloss: 0.9, smooth: 20 },
    { shape: 'loft', bone: '', path: [[0, 0.82, 0, 0.05], [0, 1.0, 0, 0.078], [0, 1.18, 0, 0.05]], sides: 8, subdiv: 1, color: GILT, mat: 'metal', gloss: 0.7 },
    { ...tine('', [[0, 1.2, 0], [0, 1.34, 0], [0, 1.5, 0]], 0.05, { color: STEEL, mat: 'metal', sides: 6, subdiv: 0 }) },
    { shape: 'crystal', bone: '', r: 0.055, h: 0.15, pos: [0, 1.0, 0.07], color: 'accent', emissive: 1 },
    { shape: 'crystal', bone: '', r: 0.055, h: 0.15, pos: [0, 1.0, -0.07], color: 'accent', emissive: 1 },
    ...[-1, 1].map((s): P => ({ shape: 'extrude', bone: '', outline: arcPoints(0.04 * s, 0, 0.29, s > 0 ? -34 : 146, s > 0 ? 34 : 214, 3).concat(arcPoints(0.04 * s, 0, 0.255, s > 0 ? 34 : 214, s > 0 ? -34 : 146, 3)), depth: 0.062, pos: [0, 1.0, 0], color: 'accent', emissive: 1, smooth: 0 })),
  ];
  return inHand(w);
});

