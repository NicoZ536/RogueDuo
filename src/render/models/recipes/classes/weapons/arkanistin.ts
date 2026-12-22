/** Weapons of the Arkanistin: gilt eclipse, crystal, floating script. */
import { tine } from '../../../anatomy';
import { place, radial } from '../../../compose';
import { inHand } from '../../../weapons';
import { heroWeapon } from './common';
import type { P } from './common';

/** A small eclipse as a focus: black orb inside a gilt, open crescent (weapon space, centre at `y`). */
const eclipseFocus = (y: number, r: number): P[] => [
  { shape: 'sphere', bone: '', r: r * 0.56, detail: 2, pos: [0, y, 0], color: 0x120d1c, mat: 'crystal', gloss: 0.9 },
  { shape: 'torus', bone: '', r: r * 0.68, tube: r * 0.075, segs: 20, sides: 5, pos: [0, y, 0], rot: [90, 0, 0], color: 'accent', emissive: 1 },
  { shape: 'loft', bone: '', path: [[r * 0.62, y + r * 0.92, 0, 0.006], [r * 1.02, y + r * 0.35, 0, r * 0.13, r * 0.1], [r * 0.9, y - r * 0.5, 0, r * 0.19, r * 0.13], [0, y - r * 1.05, 0, r * 0.22, r * 0.15], [-r * 0.9, y - r * 0.5, 0, r * 0.19, r * 0.13], [-r * 1.02, y + r * 0.35, 0, r * 0.13, r * 0.1], [-r * 0.62, y + r * 0.92, 0, 0.006]], side: [0, 0, 1], sides: 6, subdiv: 2, color: 'metal', gloss: 0.8 },
];

heroWeapon('zauberstab', 'onehand', () => {
  const w: P[] = [
    { shape: 'loft', bone: '', path: [[0, -0.12, 0, 0.026], [0.012, 0.08, 0, 0.022], [-0.01, 0.26, 0, 0.018], [0, 0.42, 0, 0.02]], sides: 6, subdiv: 1, color: 'dark', mat: 'wood' },
    { shape: 'lathe', bone: '', profile: [[0.022, -0.05], [0.04, 0], [0.022, 0.05]], sides: 8, pos: [0, 0.06, 0], color: 'metal', gloss: 0.8 },
    ...radial({ ...tine('', [[0, 0, 0], [0, 0.07, 0.06], [0, 0.16, 0.05]], 0.018, { color: 'metal', mat: 'metal', sides: 5, subdiv: 0 }) } as P, 3, 0.012, { y: 0.4 }),
    { shape: 'crystal', bone: '', r: 0.062, h: 0.26, pos: [0, 0.58, 0], color: 'accent', emissive: 1, sides: 5, mid: 0.36 },
  ];
  return inHand(w, 'R', 1.15);
});

heroWeapon('magierstab', 'staff', () => {
  const w: P[] = [
    { shape: 'loft', bone: '', path: [[0, -0.95, 0, 0.018], [0.015, -0.4, 0, 0.027], [-0.012, 0.2, 0, 0.025], [0, 0.74, 0, 0.034]], sides: 7, subdiv: 1, color: 'dark', mat: 'wood' },
    { ...tine('', [[0, -0.92, 0], [0, -1.0, 0], [0, -1.08, 0]], 0.034, { color: 'metal', mat: 'metal', sides: 6, subdiv: 0 }) },
    ...[0.02, 0.5, 0.72].map((y): P => ({ shape: 'lathe', bone: '', profile: [[0.03, -0.035], [0.05, 0], [0.03, 0.035]], sides: 9, pos: [0, y, 0], color: 'metal', gloss: 0.8 })),
    ...eclipseFocus(1.0, 0.22),
  ];
  return inHand(w);
});

heroWeapon('runenbuch', 'book', () => {
  // an open tome floating over the left palm; leaves lift off the page, the right hand stays free for gestures
  const leafOf = (side: number, k: number): P => ({
    shape: 'loft',
    bone: '',
    path: [[0, 0.025 + k * 0.012, 0, 0.19, 0.006], [side * 0.07, 0.06 + k * 0.03, 0, 0.19, 0.006], [side * (0.17 - k * 0.02), 0.045 + k * 0.05, 0, 0.185, 0.005], [side * (0.25 - k * 0.05), 0.02 + k * 0.085, 0, 0.18, 0.004]],
    side: [0, 0, 1],
    sides: 4,
    subdiv: 0,
    capStart: 'flat',
    capEnd: 'flat',
    color: 'bone',
    mat: 'cloth',
    smooth: 40,
  });
  const cover: P[] = [
    { shape: 'rbox', bone: '', size: [0.27, 0.03, 0.43], pos: [0.14, 0.0, 0], rot: [0, 0, 7], round: 0.5, color: 'secondary', mat: 'leather' },
    { shape: 'rbox', bone: '', size: [0.27, 0.03, 0.43], pos: [-0.14, 0.0, 0], rot: [0, 0, -7], round: 0.5, color: 'secondary', mat: 'leather' },
    { shape: 'cyl', bone: '', r: 0.032, h: 0.44, sides: 7, pos: [0, -0.012, 0], rot: [90, 0, 0], color: 'metal', gloss: 0.7 },
    ...[-1, 1].flatMap((s) => [-1, 1].map((t): P => ({ shape: 'crystal', bone: '', r: 0.03, h: 0.05, pos: [s * 0.265, 0.03, t * 0.205], color: 'metal', gloss: 0.8 }))),
    ...[0, 1, 2].flatMap((k) => [leafOf(1, k), leafOf(-1, k)]),
    // glowing script and a circle rising off the page
    ...[-1, 1].flatMap((s) => [0, 1, 2].map((i): P => ({ shape: 'box', bone: '', size: [0.13 - i * 0.02, 0.008, 0.022], pos: [s * 0.12, 0.096 + (s > 0 ? 0 : 0.004), -0.1 + i * 0.085], color: 'accent', emissive: 1 }))),
    { shape: 'torus', bone: '', r: 0.13, tube: 0.01, segs: 20, sides: 4, pos: [0, 0.3, 0], color: 'accent', emissive: 1 },
    { shape: 'crystal', bone: '', r: 0.04, h: 0.13, pos: [0, 0.3, 0], color: 'accent', emissive: 1 },
  ];
  // with the 'book' grip the left forearm is roughly horizontal: hand +Z is "up"
  const book = place(cover, { bone: 'hand_L', pos: [0, -0.12, 0.14], rot: [90, 0, 0] });
  const spark = place([{ shape: 'crystal', bone: '', r: 0.035, h: 0.1, color: 'accent', emissive: 1 }], { bone: 'hand_R', pos: [0, -0.15, 0.06] });
  return [...book, ...spark];
});
