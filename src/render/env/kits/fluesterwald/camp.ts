/**
 * Traces of people: cart, wayside charms, bridges — and the broken rim of a chasm. Small stories that a
 * player finds next to the fight.
 */
import { tine } from '../../../models/anatomy';
import { place, radial } from '../../../models/compose';
import type { PartDef } from '../../../models/types';
import { grassParts, hash, seq } from './growth';
import { FW } from './palette';

const B = 'root';
type P = PartDef;

/** Abandoned cart: broken axle, one wheel off, planks missing. */
export const cartParts: P[] = (() => {
  const wheel = (pos: [number, number, number], rot: [number, number, number]): P[] =>
    place(
      [
        { shape: 'torus', bone: B, r: 0.4, tube: 0.045, segs: 18, sides: 5, pos: [0, 0, 0], color: FW.woodDark, mat: 'wood' },
        { shape: 'cyl', bone: B, r: 0.09, h: 0.16, sides: 8, pos: [0, 0, 0], color: FW.iron, mat: 'metal' },
        ...radial({ shape: 'loft', bone: B, path: [[0, 0, 0.06, 0.028], [0, 0, 0.38, 0.022]], sides: 4, color: FW.wood, mat: 'wood' }, 7, 0, { y: 0 }),
      ],
      { bone: B, pos, rot },
    );
  const out: P[] = [
    ...wheel([0.72, 0.42, 0.3], [0, 0, 84]),
    ...wheel([-1.3, 0.07, 0.75], [6, 20, 4]),
    { shape: 'loft', bone: B, path: [[-0.3, 0.3, 1.0, 0.04], [-0.32, 0.14, 1.9, 0.035]], sides: 5, color: FW.woodDark, mat: 'wood' },
    { shape: 'loft', bone: B, path: [[0.34, 0.5, 1.0, 0.04], [0.3, 0.1, 1.85, 0.035]], sides: 5, color: FW.woodDark, mat: 'wood' },
  ];
  for (let i = 0; i < 6; i++) if (i !== 3) out.push({ shape: 'rbox', bone: B, segs: 0, size: [0.2, 0.05, 1.9 - hash(i) * 0.3], pos: [-0.55 + i * 0.21, 0.27 + i * 0.045, 0.05], rot: [0, (hash(i + 9) - 0.5) * 4, 12], round: 0.2, color: FW.wood, shade: 0.75 + hash(i + 3) * 0.4, mat: 'wood' });
  for (const s of [-1, 1]) out.push({ shape: 'rbox', bone: B, segs: 0, size: [0.05, 0.3, 1.75], pos: [s * 0.62, 0.42 + s * 0.12, 0.05], rot: [0, 0, 12], round: 0.2, color: FW.wood, shade: 0.8, mat: 'wood' });
  // sacks slid off the load
  out.push(
    { shape: 'lathe', bone: B, profile: [[0.12, 0], [0.26, 0.1], [0.24, 0.3], [0.1, 0.42], [0.14, 0.5]], sides: 10, subdiv: 1, lobes: 5, lobeDepth: 0.06, pos: [-0.86, 0, -0.35], rot: [8, 0, 14], color: 0xa08e6a, mat: 'cloth' },
    { shape: 'lathe', bone: B, profile: [[0.1, 0], [0.22, 0.09], [0.2, 0.24], [0.08, 0.34], [0.12, 0.4]], sides: 10, subdiv: 1, lobes: 5, lobeDepth: 0.06, pos: [-0.45, 0.42, -0.4], rot: [0, 0, -30], color: 0x8b7a5a, mat: 'cloth' },
    ...grassParts(320, [FW.leaf], 12, 1.1, 0.4),
  );
  return out;
})();

/** Wayside charm: a leaning pole with an antler skull, feathers and bone chimes; the eyes keep watch. */
export const charmParts = (v: number): P[] => {
  const l = (hash(v) - 0.5) * 0.36;
  const hang = (x: number, len: number, i: number): P[] => [
    { shape: 'loft', bone: B, path: [[x, 1.62, 0.02, 0.007], [x, 1.62 - len, 0.02, 0.007]], sides: 3, capStart: 'none', capEnd: 'none', color: 0xb59a6c, mat: 'cloth' },
    { shape: 'loft', bone: B, path: [[x, 1.64 - len, 0.02, 0.02], [x + 0.01, 1.52 - len, 0.02, 0.028], [x, 1.38 - len, 0.02, 0.006]], sides: 4, color: i % 2 === 0 ? FW.bone : 0x6c4a40, mat: 'bone' },
  ];
  return [
    { shape: 'loft', bone: B, path: [[0, -0.05, 0, 0.06], [l * 0.4, 1.0, 0, 0.05], [l, 2.0, 0, 0.038]], sides: 6, color: FW.woodDark, mat: 'wood' },
    { shape: 'loft', bone: B, path: [[-0.62, 1.66, 0, 0.028], [0, 1.6, 0.03, 0.036], [0.6, 1.7, 0, 0.026]], sides: 5, color: FW.woodDark, mat: 'wood' },
    { shape: 'loft', bone: B, path: [[l, 2.06, -0.04, 0.12, 0.1], [l, 1.98, 0.1, 0.1, 0.085], [l, 1.8, 0.24, 0.045, 0.04]], sides: 8, subdiv: 1, color: FW.bone, mat: 'bone' },
    { shape: 'sphere', bone: B, r: 0.034, detail: 0, pos: [l + 0.075, 2.02, 0.12], color: FW.cyan, emissive: 1 },
    { shape: 'sphere', bone: B, r: 0.034, detail: 0, pos: [l - 0.075, 2.02, 0.12], color: FW.cyan, emissive: 1 },
    { ...tine(B, [[l + 0.08, 2.12, -0.04], [l + 0.34, 2.34, -0.1], [l + 0.4, 2.66, -0.02], [l + 0.3, 2.86, 0.05]], 0.04, { color: FW.bone, mat: 'bone', sides: 5, subdiv: 1, tip: 0.008 }) },
    { ...tine(B, [[l - 0.08, 2.12, -0.04], [l - 0.3, 2.3, -0.12], [l - 0.46, 2.52, -0.05]], 0.04, { color: FW.bone, mat: 'bone', sides: 5, subdiv: 1, tip: 0.008 }) },
    ...hang(-0.52, 0.26, 0), ...hang(-0.3, 0.42, 1), ...hang(0.34, 0.34, 2), ...hang(0.52, 0.2, 3),
    ...radial({ shape: 'sphere', bone: B, r: 0.12, detail: 0, squash: [1.2, 0.7, 1], color: FW.stoneDark, mat: 'stone', smooth: 20 }, 5, 0.16, { y: 0.04 }),
  ];
};

/** A sword left standing in a cairn; a torn scarf still hangs from the guard. */
export const cairnParts = (v: number): P[] => {
  const out: P[] = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + v;
    const d = i < 5 ? 0.36 : i < 8 ? 0.2 : 0;
    out.push({ shape: 'sphere', bone: B, r: 0.19 - i * 0.008, detail: 1, squash: [1.2, 0.62, 1], pos: [Math.cos(a) * d, 0.07 + (i < 5 ? 0 : i < 8 ? 0.15 : 0.28), Math.sin(a) * d], rot: [hash(i) * 20, i * 50, 0], noise: [0.04, 4, i], color: i % 3 === 0 ? FW.stoneLight : FW.stone, shade: 0.9, mat: 'stone', smooth: 28 });
  }
  out.push(
    { shape: 'loft', bone: B, path: [[0.02, 0.2, 0, 0.055, 0.016], [0.0, 0.95, 0.03, 0.062, 0.018], [0, 1.02, 0.03, 0.03, 0.02]], sides: 4, color: 0x9a98a0, gloss: 0.7, mat: 'metal', smooth: 20 },
    { shape: 'loft', bone: B, path: [[-0.24, 1.0, 0.03, 0.02], [0, 1.05, 0.03, 0.034], [0.24, 1.02, 0.03, 0.02]], sides: 5, color: FW.gold, shade: 0.7, gloss: 0.7, mat: 'metal' },
    { shape: 'loft', bone: B, path: [[0, 1.04, 0.03, 0.026], [-0.01, 1.3, 0.04, 0.03]], sides: 5, color: 0x4a3028, mat: 'leather' },
    { shape: 'sphere', bone: B, r: 0.045, detail: 1, pos: [-0.01, 1.34, 0.04], color: FW.gold, shade: 0.7, gloss: 0.7, mat: 'metal' },
    { shape: 'extrude', bone: B, outline: [[0, 0], [0.34, -0.05], [0.5, -0.3], [0.42, -0.62], [0.3, -0.44], [0.22, -0.7], [0.08, -0.36]], depth: 0.02, pos: [0.04, 1.03, 0.07], rot: [-8, 10, 0], color: FW.blood, mat: 'cloth' },
    ...grassParts(v + 340, [FW.leaf], 9, 0.62, 0.34),
  );
  return out;
};

/** Bridge edge, one metre along X: a post, sagging rope, plank ends. */
export const bridgeRailParts = (v: number): P[] => [
  { shape: 'loft', bone: B, path: [[-0.5, -0.5, 0, 0.06], [-0.5 + (hash(v) - 0.5) * 0.06, 0.62, 0, 0.05]], sides: 6, capEnd: 'flat', color: FW.woodDark, mat: 'wood' },
  { shape: 'torus', bone: B, r: 0.06, tube: 0.02, segs: 8, sides: 4, pos: [-0.5, 0.5, 0], color: 0xb59a6c, mat: 'cloth' },
  { shape: 'loft', bone: B, path: [[-0.5, 0.5, 0, 0.022], [-0.2, 0.4, 0.01, 0.02], [0.2, 0.39, 0.01, 0.02], [0.5, 0.5, 0, 0.022]], sides: 4, capStart: 'none', capEnd: 'none', color: 0xb59a6c, mat: 'cloth' },
  { shape: 'loft', bone: B, path: [[-0.52, -0.06, 0.02, 0.07], [0.52, -0.06, 0.02, 0.07]], sides: 6, color: FW.woodDark, mat: 'wood' },
  ...[0, 1, 2, 3].map((i): P => ({ shape: 'rbox', bone: B, segs: 0, size: [0.2, 0.07, 0.26 + hash(v * 3 + i) * 0.16], pos: [-0.375 + i * 0.25, 0.015, -0.02], rot: [0, (hash(v + i) - 0.5) * 8, 0], round: 0.2, color: FW.wood, shade: 0.7 + hash(v + i * 5) * 0.45, mat: 'wood' })),
];

/** Broken rim of a chasm, about a metre along X; the drop lies on the +Z side. Hides the straight tile edge. */
export const chasmLipParts = (v: number): P[] => {
  const rnd = seq(v + 3300);
  const out: P[] = [];
  for (let i = 0; i < 3; i++) {
    const x = -0.42 + i * 0.42 + (rnd() - 0.5) * 0.16;
    const s = 0.8 + rnd() * 0.5;
    out.push({ shape: 'sphere', bone: B, r: 0.34 * s, detail: 0, squash: [1.15, 0.42, 1.05 + rnd() * 0.35], pos: [x, -0.06, -0.02 + (rnd() - 0.4) * 0.3], rot: [rnd() * 14, rnd() * 360, 0], noise: [0.09, 3, v * 3 + i], color: rnd() < 0.4 ? FW.stone : FW.stoneDark, shade: 0.8 + rnd() * 0.3, mat: 'stone', smooth: 26 });
  }
  // rock falling away into the dark, a root groping for hold
  out.push(
    { shape: 'sphere', bone: B, r: 0.5, detail: 1, squash: [1.15, 1.5, 0.6], pos: [(rnd() - 0.5) * 0.3, -0.86, 0.1], rot: [0, rnd() * 60, 0], noise: [0.16, 2, v], color: 0x4a444c, mat: 'stone', smooth: 24 },
    { shape: 'loft', bone: B, path: [[(rnd() - 0.5) * 0.6, 0.02, -0.4, 0.05], [0, 0.07, 0.05, 0.045], [0.1, -0.3, 0.36, 0.035], [0.02, -0.9, 0.34 + rnd() * 0.2, 0.008]], sides: 4, subdiv: 0, capStart: 'none', color: FW.bark, mat: 'wood' },
    ...place(grassParts(v + 360, [FW.leaf], 7, 0.45, 0.3), { bone: B, pos: [0, 0.02, -0.22] }),
  );
  return out;
};
