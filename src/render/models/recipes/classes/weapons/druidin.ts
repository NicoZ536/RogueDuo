/** Weapons of the Druidin: grown, not forged — root, horn, thorn and a seed of light. */
import { arcPoints, tine, tufts } from '../../../anatomy';
import { inHand } from '../../../weapons';
import { GILT, STEEL, collars, heroWeapon } from './common';
import type { P } from './common';

const WOOD = 0x6a4c34;
const LEAF = 0x4f6230;
const leaves = (c: [number, number, number], r: number, n: number, len: number, droop: number, seed: number, color = LEAF): P => tufts('', c, r, r, [{ y: 0, n, len, droop, w: 0.34 }], { color, mat: 'foliage', seed, vary: 0.45 });

heroWeapon('naturstab', 'staff', () => {
  // a living branch: the crown closes around a seed of light like a hand
  const finger = (deg: number, k: number): P => {
    const a = (deg * Math.PI) / 180;
    const p = (r: number, y: number, tw: number): [number, number, number] => [Math.sin(a + tw) * r, y, Math.cos(a + tw) * r];
    return tine('', [p(0.02, 0.66, 0), p(0.13, 0.8, 0.25), p(0.17 * k, 0.98, 0.6), p(0.1 * k, 1.14, 1.0), p(0.02, 1.2 * (0.9 + 0.1 * k), 1.3)], 0.034, { color: WOOD, mat: 'bark', sides: 5 });
  };
  const w: P[] = [
    { shape: 'loft', bone: '', path: [[0, -0.98, 0, 0.014], [0.022, -0.6, 0.01, 0.026], [-0.02, -0.2, 0, 0.027], [0.016, 0.2, -0.01, 0.03], [-0.012, 0.5, 0, 0.034], [0, 0.7, 0, 0.046]], sides: 7, subdiv: 1, color: WOOD, mat: 'bark' },
    { shape: 'loft', bone: '', path: [[0.035, -0.4, 0.0, 0.01], [-0.02, -0.22, 0.036, 0.013], [-0.03, -0.02, -0.02, 0.014], [0.038, 0.18, -0.02, 0.014], [0.0, 0.38, 0.044, 0.014], [-0.045, 0.56, 0, 0.012], [0.02, 0.7, -0.04, 0.008]], sides: 5, subdiv: 1, color: LEAF, mat: 'bark' },
    finger(20, 1),
    finger(110, 1.1),
    finger(200, 0.95),
    finger(290, 1.05),
    { shape: 'crystal', bone: '', r: 0.075, h: 0.2, pos: [0, 0.96, 0], color: 'accent', emissive: 1, sides: 6, mid: 0.42 },
    leaves([0, 0.68, 0], 0.03, 7, 0.17, 30, 3),
    leaves([0.0, 0.3, 0], 0.03, 4, 0.13, 40, 5, 0x94682c),
    leaves([0, 1.12, 0], 0.09, 5, 0.12, -20, 8),
    tine('', [[0, 0.52, 0], [0.12, 0.58, 0.02], [0.2, 0.68, 0]], 0.02, { color: WOOD, mat: 'bark', sides: 5, subdiv: 0 }),
    leaves([0.2, 0.68, 0], 0.01, 4, 0.12, 10, 9),
  ];
  return inHand(w);
});

heroWeapon('sichel', 'onehand', () => {
  // moon sickle: antler grip, a blade like three quarters of a ring, dew-bright inner edge
  const c: [number, number] = [0.3, 0.5];
  const outer = arcPoints(c[0], c[1], 0.36, 205, -20, 13);
  const inner = arcPoints(c[0] + 0.045, c[1] - 0.03, 0.275, 215, 0, 13).reverse();
  const blade: [number, number][] = [...outer, ...inner].reverse();
  const edge: [number, number][] = [...arcPoints(c[0] + 0.04, c[1] - 0.026, 0.3, 212, 0, 12), ...arcPoints(c[0] + 0.045, c[1] - 0.03, 0.268, 212, 4, 12).reverse()].reverse();
  const w: P[] = [
    { shape: 'loft', bone: '', path: [[0.02, -0.2, 0, 0.03], [0, -0.08, 0, 0.026], [0, 0.1, 0, 0.026], [-0.02, 0.3, 0, 0.034], [0.0, 0.42, 0, 0.026]], sides: 7, subdiv: 1, color: 'bone' },
    tine('', [[0.02, -0.19, 0], [0.06, -0.26, 0], [0.13, -0.29, 0]], 0.028, { sides: 5, subdiv: 0 }),
    ...collars([0.18, 0.27], 0.032),
    { shape: 'extrude', bone: '', outline: blade, depth: 0.03, bevel: 0.01, color: STEEL, mat: 'metal', gloss: 0.8, smooth: 20 },
    { shape: 'extrude', bone: '', outline: edge, depth: 0.036, color: 'accent', emissive: 1, smooth: 0 },
    leaves([0, 0.32, 0], 0.035, 6, 0.15, 40, 13),
    { shape: 'loft', bone: '', path: [[0.0, -0.02, 0.028, 0.008], [0.03, 0.06, 0, 0.01], [0, 0.14, -0.034, 0.01], [-0.044, 0.24, 0, 0.009]], sides: 4, subdiv: 1, color: LEAF, mat: 'bark' },
  ];
  return inHand(w, 'R', 1.12);
});

heroWeapon('dornenzepter', 'onehand', () => {
  // black thorn wood, the head is a rose of blades around a burning bud
  const thorn = (y: number, deg: number, len: number): P => {
    const a = (deg * Math.PI) / 180;
    const s = Math.sin(a);
    const c = Math.cos(a);
    return tine('', [[s * 0.02, y, c * 0.02], [s * (0.02 + len * 0.6), y + len * 0.25, c * (0.02 + len * 0.6)], [s * (0.02 + len), y + len * 0.7, c * (0.02 + len)]], 0.02, { color: 0x8c5a48, mat: 'bark', sides: 4, subdiv: 0 });
  };
  const petals = (n: number, r: number, len: number, droop: number, seed: number, color: number): P => tufts('', [0, 0.7, 0], r, r, [{ y: 0, n, len, droop, w: 0.52 }], { color, mat: 'foliage', seed, vary: 0.3 });
  const w: P[] = [
    { shape: 'loft', bone: '', path: [[0, -0.24, 0, 0.022], [0.012, -0.05, 0, 0.03], [-0.012, 0.2, 0, 0.03], [0.01, 0.42, 0, 0.034], [0, 0.66, 0, 0.05]], sides: 7, subdiv: 1, color: 0x4a332c, mat: 'bark' },
    { shape: 'loft', bone: '', path: [[0.03, 0.08, 0, 0.012], [0, 0.18, 0.045, 0.014], [-0.048, 0.28, 0, 0.014], [0, 0.38, -0.048, 0.014], [0.052, 0.48, 0, 0.014], [0, 0.6, 0.06, 0.012]], sides: 5, subdiv: 1, color: LEAF, mat: 'bark' },
    thorn(0.16, 40, 0.1),
    thorn(0.26, 200, 0.11),
    thorn(0.36, 310, 0.11),
    thorn(0.46, 120, 0.12),
    thorn(0.56, 20, 0.12),
    thorn(0.56, 230, 0.12),
    petals(8, 0.05, 0.16, 26, 3, 0x6d1f33),
    petals(6, 0.035, 0.13, -34, 5, 0x8e2d44),
    petals(5, 0.06, 0.17, 62, 7, LEAF),
    { shape: 'crystal', bone: '', r: 0.055, h: 0.18, pos: [0, 0.8, 0], color: 'accent', emissive: 1, sides: 6 },
    { shape: 'sphere', bone: '', r: 0.036, detail: 0, pos: [0, -0.26, 0], color: GILT, mat: 'metal', gloss: 0.7 },
  ];
  return inHand(w, 'R', 1.14);
});
