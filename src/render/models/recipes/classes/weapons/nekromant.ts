/** Weapons of the Nekromant: bone, old gilt and cold soul fire. */
import { arcPoints, tine, tufts } from '../../../anatomy';
import { place } from '../../../compose';
import { inHand } from '../../../weapons';
import { BLUED, GILT, STEEL, collars, heroWeapon, spike } from './common';
import type { P } from './common';

/** Small skull in weapon space, looking towards +Z. */
const skull = (y: number, s: number): P[] => [
  { shape: 'loft', bone: '', path: [[0, y - 0.085 * s, 0.05 * s, 0.032 * s, 0.03 * s], [0, y - 0.03 * s, 0.03 * s, 0.056 * s, 0.056 * s], [0, y + 0.035 * s, 0.0, 0.076 * s, 0.08 * s], [0, y + 0.095 * s, -0.014 * s, 0.05 * s, 0.055 * s]], side: [1, 0, 0], sides: 8, subdiv: 1, color: 'bone' },
  ...[-1, 1].map((k): P => ({ shape: 'sphere', bone: '', r: 0.021 * s, detail: 0, pos: [k * 0.032 * s, y + 0.005 * s, 0.072 * s], color: 'accent', emissive: 1 })),
];

heroWeapon('knochensense', 'polearm', () => {
  // the blade sweeps to −X: with the right hand leading it looks where the swing goes
  const spine = arcPoints(0.12, 0.3, 0.98, 82, 166, 9);
  const belly = arcPoints(0.04, 0.24, 0.88, 84, 160, 9);
  const blade: [number, number][] = [...spine, ...belly.reverse()];
  const edge: [number, number][] = [...arcPoints(0.05, 0.248, 0.9, 88, 161, 8), ...arcPoints(0.03, 0.232, 0.865, 88, 158, 8).reverse()];
  const back: [number, number][] = [...arcPoints(0.12, 0.3, 0.99, 84, 150, 8), ...arcPoints(0.115, 0.296, 0.935, 84, 146, 8).reverse()];
  const w: P[] = [
    { shape: 'loft', bone: '', path: [[0.05, -0.82, 0, 0.02], [0.0, -0.5, 0, 0.03], [-0.02, 0, 0, 0.028], [0.0, 0.5, 0, 0.03], [0.05, 0.95, 0, 0.036], [0.08, 1.26, 0, 0.03]], sides: 7, subdiv: 1, color: 'dark', mat: 'wood', shade: 1.5 },
    // vertebrae along the haft
    ...[-0.42, -0.2, 0.26, 0.42, 0.58, 0.74, 0.9].map((y, i): P => ({ shape: 'loft', bone: '', path: [[0, y - 0.05, 0, 0.034], [0, y, 0, 0.056 + (i % 2) * 0.006], [0, y + 0.05, 0, 0.034]], sides: 6, power: 2.8, color: 'bone', pos: [y > 0.5 ? 0.03 : 0, 0, 0] })),
    spike(-0.8, -0.96, 0.036, GILT),
    { shape: 'extrude', bone: '', outline: blade, depth: 0.036, bevel: 0.012, color: STEEL, mat: 'metal', gloss: 0.8, smooth: 20 },
    { shape: 'extrude', bone: '', outline: back, depth: 0.052, bevel: 0.01, color: BLUED, mat: 'metal', gloss: 0.5, smooth: 20 },
    { shape: 'extrude', bone: '', outline: edge, depth: 0.042, color: 'accent', emissive: 1, smooth: 0 },
    ...place(skull(1.22, 1.35), { bone: '', pos: [0.08, 0, 0.01] }),
    tine('', [[0.12, 1.24, 0], [0.24, 1.3, 0], [0.34, 1.24, 0]], 0.036, { sides: 5, subdiv: 0 }),
    tine('', [[0.09, 1.3, 0], [0.14, 1.44, 0], [0.1, 1.56, 0]], 0.032, { sides: 5, subdiv: 0 }),
    tufts('', [0.06, 1.06, 0], 0.04, 0.04, [{ y: 0, n: 6, len: 0.22, droop: 84, w: 0.3 }], { color: 'secondary', mat: 'cloth', seed: 3 }),
  ];
  return inHand(w);
});

heroWeapon('seelenstab', 'staff', () => {
  // rib cage on a spine: the soul burns inside
  const ribs = [20, 80, 140, 200, 260, 320].map((d, i): P => {
    const a = (d * Math.PI) / 180;
    const p = (r: number, y: number): [number, number, number] => [Math.sin(a) * r, y, Math.cos(a) * r];
    return tine('', [p(0.02, 0.66), p(0.14, 0.76), p(0.17, 0.94), p(0.11, 1.1), p(0.04, 1.17 + (i % 2) * 0.05)], 0.026, { sides: 4, subdiv: 0 });
  });
  const w: P[] = [
    { shape: 'loft', bone: '', path: [[0, -0.98, 0, 0.016], [0.014, -0.4, 0, 0.026], [-0.014, 0.2, 0, 0.026], [0, 0.7, 0, 0.04]], sides: 7, subdiv: 1, color: 'dark', mat: 'wood', shade: 1.5 },
    spike(-0.94, -1.08, 0.034, GILT),
    ...collars([-0.08, 0.1], 0.03),
    ...[0.4, 0.51, 0.62].map((y): P => ({ shape: 'loft', bone: '', path: [[0, y - 0.045, 0, 0.034], [0, y, 0, 0.06], [0, y + 0.045, 0, 0.034]], sides: 6, power: 2.8, color: 'bone' })),
    ...ribs,
    { shape: 'loft', bone: '', path: [[0, 0.76, 0, 0.03], [0.012, 0.86, 0, 0.078], [-0.01, 0.98, 0, 0.056], [0.02, 1.12, 0, 0.026], [0, 1.26, 0, 0.003]], sides: 6, subdiv: 1, color: 'accent', emissive: 1 },
    tufts('', [0, 0.36, 0], 0.03, 0.03, [{ y: 0, n: 5, len: 0.2, droop: 82, w: 0.28 }], { color: 'secondary', mat: 'cloth', seed: 5 }),
  ];
  return inHand(w);
});

heroWeapon('ritualbuch', 'book', () => {
  // grimoire bound in hide with a jaw for a clasp; pages burn at the edge — the right hand holds the ritual blade
  const page = (side: number, k: number): P => ({ shape: 'loft', bone: '', path: [[0, 0.03 + k * 0.014, 0, 0.2, 0.007], [side * 0.08, 0.066 + k * 0.03, 0, 0.2, 0.007], [side * (0.2 - k * 0.03), 0.04 + k * 0.05, 0, 0.19, 0.006]], side: [0, 0, 1], sides: 4, capStart: 'flat', capEnd: 'flat', color: 0xcbbd98, mat: 'cloth', smooth: 40 });
  const book: P[] = [
    ...[-1, 1].map((s): P => ({ shape: 'rbox', bone: '', size: [0.26, 0.04, 0.47], pos: [s * 0.135, 0, 0], rot: [0, 0, s * 8], round: 0.5, color: 0x3a2b34, mat: 'leather' })),
    ...[-1, 1].flatMap((s) => [-1, 1].map((t): P => tine('', [[s * 0.2, 0.02, t * 0.2], [s * 0.27, 0.05, t * 0.245], [s * 0.3, 0.11, t * 0.26]], 0.024, { sides: 5, subdiv: 0 }))),
    { shape: 'cyl', bone: '', r: 0.036, h: 0.48, sides: 7, pos: [0, -0.012, 0], rot: [90, 0, 0], color: 'bone' },
    ...[0, 1].flatMap((k) => [page(1, k), page(-1, k)]),
    ...[-1, 1].flatMap((s) => [0, 1, 2].map((i): P => ({ shape: 'box', bone: '', size: [0.11 - (i % 2) * 0.04, 0.008, 0.02], pos: [s * 0.1, 0.098, -0.1 + i * 0.09], color: 'accent', emissive: 1 }))),
    // three cold flames rise from the fold
    ...[-0.13, 0.0, 0.13].map((z, i): P => ({ shape: 'loft', bone: '', path: [[0, 0.1, z, 0.012], [0.01, 0.17, z, 0.038 + (i % 2) * 0.012], [-0.012, 0.25 + (i % 2) * 0.05, z, 0.02], [0.01, 0.34 + (i % 2) * 0.09, z, 0.003]], sides: 5, subdiv: 1, color: 'accent', emissive: 1 })),
  ];
  const blade: [number, number][] = [[0.026, 0.1], [0.036, 0.2], [0.02, 0.26], [0.034, 0.34], [0, 0.5], [-0.02, 0.34], [-0.034, 0.26], [-0.022, 0.18], [-0.026, 0.1]];
  const athame: P[] = [
    { shape: 'loft', bone: '', path: [[0, -0.1, 0, 0.028], [0, 0, 0, 0.022], [0, 0.09, 0, 0.026]], sides: 6, color: 'bone' },
    tine('', [[0, 0.09, 0], [0.06, 0.1, 0], [0.1, 0.06, 0]], 0.024, { sides: 5, subdiv: 0 }),
    tine('', [[0, 0.09, 0], [-0.06, 0.1, 0], [-0.1, 0.06, 0]], 0.024, { sides: 5, subdiv: 0 }),
    { shape: 'extrude', bone: '', outline: blade, depth: 0.026, bevel: 0.012, color: STEEL, mat: 'metal', gloss: 0.8, smooth: 20 },
  ];
  return [...place(book, { bone: 'hand_L', pos: [0, -0.12, 0.14], rot: [90, 0, 0] }), ...inHand(athame, 'R', 1.1)];
});
