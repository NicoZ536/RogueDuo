/** Weapons of the Paladin: ivory, gilt and a captured piece of sun. */
import { arcPoints, tine } from '../../../anatomy';
import { place, radial } from '../../../compose';
import type { HeldSet } from '../../../types';
import { inHand, registerWeapon } from '../../../weapons';
import { GILT, STEEL, collars, haft, heroWeapon, spike } from './common';
import type { P } from './common';

const IVORY = 0xb3a88f;

heroWeapon('hammer', 'twohand', () => {
  // the sun hammer: a drum with two gilt faces, light burning in the ring between them
  const w: P[] = [
    haft([[-0.34, 0.028], [0.1, 0.032], [0.6, 0.034], [0.92, 0.042]], 'wood', 'dark'),
    ...collars([-0.28, 0.14, 0.5]),
    spike(-0.33, -0.46, 0.042, GILT),
    { shape: 'loft', bone: '', path: [[-0.36, 1.02, 0, 0.17, 0.17], [-0.29, 1.02, 0, 0.185, 0.185], [-0.24, 1.02, 0, 0.15, 0.15], [0.24, 1.02, 0, 0.15, 0.15], [0.29, 1.02, 0, 0.185, 0.185], [0.36, 1.02, 0, 0.17, 0.17]], side: [0, 0, 1], sides: 8, power: 2.6, capStart: 'flat', capEnd: 'flat', color: IVORY, mat: 'metal', gloss: 0.6, smooth: 26 },
    ...[-1, 1].map((s): P => ({ shape: 'loft', bone: '', path: [[s * 0.35, 1.02, 0, 0.19, 0.19], [s * 0.39, 1.02, 0, 0.18, 0.18]], side: [0, 0, 1], sides: 8, power: 2.6, capStart: 'flat', capEnd: 'flat', color: GILT, mat: 'metal', gloss: 0.8, smooth: 20 })),
    ...[-1, 1].map((s): P => ({ shape: 'torus', bone: '', r: 0.155, tube: 0.02, segs: 14, sides: 4, pos: [s * 0.1, 1.02, 0], rot: [0, 0, 90], color: 'accent', emissive: 1 })),
    { shape: 'cyl', bone: '', r: 0.158, h: 0.12, sides: 12, pos: [0, 1.02, 0], rot: [0, 0, 90], color: GILT, mat: 'metal', gloss: 0.7 },
    { shape: 'loft', bone: '', path: [[0, 0.8, 0, 0.05], [0, 0.9, 0, 0.08], [0, 1.0, 0, 0.08]], sides: 8, color: GILT, mat: 'metal', gloss: 0.7 },
    // rays above the head
    ...[-26, 0, 26].map((d): P => ({ shape: 'cone', bone: '', r: 0.03, h: d === 0 ? 0.2 : 0.15, sides: 5, pos: [Math.sin((d * Math.PI) / 180) * 0.13, 1.15, 0], rot: [0, 0, -d], color: GILT, mat: 'metal', gloss: 0.8 })),
  ];
  return inHand(w);
});

heroWeapon('schwert_schild', 'shield', () => {
  const blade: [number, number][] = [[0.05, 0.16], [0.062, 0.24], [0.05, 0.7], [0.044, 0.98], [0, 1.16], [-0.044, 0.98], [-0.05, 0.7], [-0.062, 0.24], [-0.05, 0.16]];
  const sword: P[] = [
    haft([[-0.13, 0.024], [0, 0.028], [0.14, 0.024]], 'leather', 'secondary', 6),
    { shape: 'cyl', bone: '', r: 0.045, h: 0.03, sides: 10, pos: [0, -0.16, 0], rot: [90, 0, 0], color: GILT, mat: 'metal', gloss: 0.8 },
    tine('', [[0, 0.15, 0], [0.1, 0.16, 0], [0.19, 0.21, 0]], 0.036, { color: GILT, mat: 'metal', sides: 5, subdiv: 0 }),
    tine('', [[0, 0.15, 0], [-0.1, 0.16, 0], [-0.19, 0.21, 0]], 0.036, { color: GILT, mat: 'metal', sides: 5, subdiv: 0 }),
    { shape: 'extrude', bone: '', outline: blade, depth: 0.036, bevel: 0.026, color: STEEL, mat: 'metal', gloss: 0.85, smooth: 20 },
    { shape: 'extrude', bone: '', outline: [[-0.014, 0.2], [0.014, 0.2], [0.012, 0.82], [0, 0.9], [-0.012, 0.82]], depth: 0.044, color: 'accent', emissive: 1, smooth: 0 },
  ];
  // kite shield in hand space: +Z outwards, +Y up; the fist sits behind its centre
  const half: [number, number][] = [[0, 0.4], [0.18, 0.39], [0.31, 0.32], [0.33, 0.12], [0.27, -0.16], [0.15, -0.4], [0, -0.56]];
  const kite = (k: number): [number, number][] => [...half.slice(1, -1).map(([x, y]): [number, number] => [x * k, y * k]).reverse(), [0, 0.4 * k], ...half.slice(1, -1).map(([x, y]): [number, number] => [-x * k, y * k]), [0, -0.56 * k]];
  // three flat facets make the bow of the shield: a keel down the middle
  const shield: P[] = [
    { shape: 'extrude', bone: '', outline: kite(1.08), depth: 0.05, bevel: 0.02, pos: [0, 0, -0.015], color: GILT, mat: 'metal', gloss: 0.7 },
    // inside: padded leather with the arm strap
    { shape: 'extrude', bone: '', outline: kite(0.97), depth: 0.03, pos: [0, 0, -0.042], color: 0x54402e, mat: 'leather' },
    { shape: 'extrude', bone: '', outline: [[-0.27, -0.02], [0.27, -0.02], [0.27, 0.03], [-0.27, 0.03]], depth: 0.03, pos: [0, 0.1, -0.055], color: 'dark', mat: 'leather' },
    { shape: 'extrude', bone: '', outline: kite(0.96), depth: 0.075, bevel: 0.03, color: IVORY, mat: 'metal', gloss: 0.5 },
    { shape: 'extrude', bone: '', outline: [[0, -0.46], [0.028, 0], [0, 0.32], [-0.028, 0]], depth: 0.1, bevel: 0.012, color: GILT, mat: 'metal', gloss: 0.7 },
    { shape: 'extrude', bone: '', outline: [[-0.26, 0.05], [0, 0.022], [0.26, 0.05], [0.26, 0.075], [0, 0.078], [-0.26, 0.075]], depth: 0.098, color: GILT, mat: 'metal', gloss: 0.7 },
    { shape: 'cyl', bone: '', r: 0.115, h: 0.05, sides: 16, pos: [0, 0.05, 0.05], rot: [90, 0, 0], color: GILT, mat: 'metal', gloss: 0.8 },
    { shape: 'sphere', bone: '', r: 0.082, detail: 1, squash: [1, 1, 0.5], pos: [0, 0.05, 0.075], color: 'accent', emissive: 1 },
    ...radial({ shape: 'cone', bone: '', r: 0.02, h: 0.085, sides: 4, rot: [90, 0, 0], color: GILT, mat: 'metal', gloss: 0.8 }, 10, 0.115).map((p) => place([p], { bone: '', rot: [90, 0, 0], pos: [0, 0.05, 0.05] })[0] as P),
  ];
  return [...inHand(sword, 'R', 1.12), ...place(shield, { bone: 'hand_L', pos: [0, -0.02, 0.1], rot: [0, 0, 0], scale: 1.08 })];
});

// the flail needs its own chain bones, so it registers the set by hand
registerWeapon('morgenstern', (): HeldSet => {
  const shaft: P[] = [
    haft([[-0.22, 0.026], [0.06, 0.03], [0.4, 0.034], [0.5, 0.04]], 'wood', 'dark'),
    ...collars([-0.16, 0.12, 0.38]),
    spike(-0.21, -0.32, 0.036, GILT),
    { shape: 'loft', bone: '', path: [[0, 0.46, 0, 0.05], [0, 0.53, 0, 0.056], [0, 0.58, 0, 0.024]], sides: 8, color: GILT, mat: 'metal', gloss: 0.8 },
  ];
  const link = (i: number): P => ({ shape: 'torus', bone: `flail_${i}`, r: 0.034, tube: 0.012, segs: 7, sides: 3, pos: [0, 0, 0.045], rot: i % 2 === 0 ? [0, 0, 0] : [0, 0, 90], scale: [0.8, 1, 1.35], color: STEEL, mat: 'metal', gloss: 0.7 });
  const spikes: P[] = [];
  // twelve spikes on the corners of an icosahedron
  const g = (1 + Math.sqrt(5)) / 2;
  for (const [a, b] of [[1, g], [-1, g], [1, -g], [-1, -g]] as const) {
    for (const v of [[0, a, b], [a, b, 0], [b, 0, a]] as const) {
      const l = Math.hypot(v[0], v[1], v[2]);
      const n: [number, number, number] = [v[0] / l, v[1] / l, v[2] / l];
      spikes.push(tine('flail_4', [[n[0] * 0.12, n[1] * 0.12, 0.13 + n[2] * 0.12], [n[0] * 0.27, n[1] * 0.27, 0.13 + n[2] * 0.27]], 0.036, { color: GILT, mat: 'metal', sides: 3, subdiv: 0 }));
    }
  }
  const ball: P[] = [
    { shape: 'sphere', bone: 'flail_4', r: 0.155, detail: 1, pos: [0, 0, 0.13], color: IVORY, mat: 'metal', gloss: 0.6 },
    { shape: 'torus', bone: 'flail_4', r: 0.158, tube: 0.018, segs: 14, sides: 3, pos: [0, 0, 0.13], rot: [38, 0, 24], color: 'accent', emissive: 1 },
    { shape: 'torus', bone: 'flail_4', r: 0.158, tube: 0.018, segs: 14, sides: 3, pos: [0, 0, 0.13], rot: [-48, 0, 70], color: 'accent', emissive: 1 },
    ...spikes,
  ];
  return {
    grip: 'onehand',
    set: 'hero_morgenstern',
    parts: [...inHand(shaft), link(0), link(1), link(2), link(3), ...ball],
    // in the bind pose the chain continues the shaft (hand +Z); gravity and swing do the rest
    chains: [{ name: 'flail', bone: 'hand_R', pos: [0, -0.07, 0.61], dir: [0, 0, 1], segments: 5, segLen: 0.09, rope: { gravity: 17, air: 0.5, shape: 0, weight: 0.86, flutter: 0, body: 0.34, floor: 0.2 } }],
  };
});
