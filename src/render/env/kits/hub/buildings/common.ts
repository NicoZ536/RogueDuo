/** Pieces the seven workshops have in common: footprint, building site, gable, sign. Origin = building spot, front +Z. */
import { hash } from '../../fluesterwald/growth';
import { at, B, beam, block, boards, crateBox, pair, RK, rope, rubble, sun } from '../../shared/build';
import type { P } from '../../shared/build';

/** Paved footprint: worn slabs with one step to the front. `w` x `d` metres, centre z. */
export function footing(w: number, d: number, z: number, seed: number, neat = 0): P[] {
  const out: P[] = [];
  const nx = Math.round(w / 0.86);
  const nz = Math.round(d / 0.8);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const s = seed + j * 17 + i * 3;
    const edge = i === 0 || j === 0 || i === nx - 1 || j === nz - 1;
    if (edge && hash(s + 5) > 0.72 + neat * 0.28) continue;
    const bw = w / nx;
    const bd = d / nz;
    out.push(block(bw * 0.97, 0.16, bd * 0.96, -w / 2 + (i + 0.5) * bw, -0.05 - (1 - neat) * hash(s) * 0.035, z - d / 2 + (j + 0.5) * bd, s, { clean: neat > 0.5, round: 0.1 }));
  }
  return out;
}

/** Level 0: marked out and waiting — string line, stone pile, planks, a sign with the guild mark. */
export function site(seed: number, color: number): P[] {
  const c: [number, number][] = [[-1.7, -1.4], [1.65, -1.5], [1.75, 0.85], [-1.75, 0.8]];
  const out: P[] = [];
  c.forEach(([x, z], i) => {
    const n = c[(i + 1) % 4] as [number, number];
    out.push(beam([x, -0.05, z], [x + (hash(seed + i) - 0.5) * 0.12, 0.52, z], 0.034, seed + i, { round: true }), rope([x, 0.42, z], [n[0], 0.42, n[1]], 0.07, 0.01));
  });
  out.push(...at(rubble(7, 0.05, 0.55, seed + 3), [1.0, 0.02, -0.7]), ...boards(4, 0.2, 0.05, 1.7, [-0.9, 0.12, -0.95], [0, 74, 0], seed));
  out.push(beam([-1.15, 0, 0.95], [-1.12, 1.15, 0.92], 0.045, seed + 8), ...boards(3, 0.17, 0.04, 0.62, [-1.12, 0.98, 0.98], [90, 0, 86], seed + 9, RK.wood), { shape: 'cyl', bone: B, r: 0.12, h: 0.02, sides: 14, pos: [-1.12, 0.98, 1.02], rot: [90, 0, 0], color, mat: 'cloth' }, ...sun(0.07, [-1.12, 0.98, 1.035], [90, 0, 0], RK.gilt, 0));
  return out;
}

/** Framed gable end in the XY plane at z: tie beam, rafters, collar; half width w, eaves y0, ridge y1. */
export function gable(w: number, y0: number, y1: number, z: number, seed: number, r = 0.07): P[] {
  return [
    beam([-w - 0.08, y0, z], [w + 0.08, y0, z], r, seed),
    beam([-w - 0.12, y0 - 0.06, z], [0, y1, z], r, seed + 1),
    beam([w + 0.12, y0 - 0.06, z], [0, y1, z], r, seed + 2),
    beam([0, y0, z], [0, y1 - 0.06, z], r * 0.8, seed + 3),
  ];
}

/** Gilt guild sign hanging from an arm: the caller supplies the emblem parts (about 0.5 m across, facing +Z). */
export function sign(x: number, y: number, z: number, emblem: readonly P[], side = 1): P[] {
  return [
    beam([x, y, z], [x + side * 0.72, y + 0.05, z], 0.03, 5, { color: RK.iron, mat: 'metal', round: true }),
    beam([x, y - 0.4, z], [x + side * 0.5, y + 0.02, z], 0.018, 6, { color: RK.iron, mat: 'metal', round: true }),
    ...at([{ shape: 'torus', bone: B, r: 0.3, tube: 0.026, segs: 20, sides: 5, rot: [90, 0, 0], color: RK.gilt, mat: 'metal', gloss: 0.8 }, { shape: 'cyl', bone: B, r: 0.29, h: 0.03, sides: 18, rot: [90, 0, 0], color: RK.disc, mat: 'wood' }, ...emblem], [x + side * 0.46, y - 0.38, z]),
  ];
}

/** Wooden stair flight along +X or a ladder leaning towards −Z. */
export const ladder = (x: number, z: number, h: number, lean: number): P[] => {
  const out: P[] = [];
  for (const s of [-0.17, 0.17]) out.push(beam([x + s, 0, z], [x + s, h, z - lean], 0.03, s * 10, { round: true }));
  const n = Math.floor(h / 0.3);
  for (let i = 1; i < n; i++) out.push(beam([x - 0.17, (i / n) * h, z - (i / n) * lean], [x + 0.17, (i / n) * h, z - (i / n) * lean], 0.018, i, { round: true }));
  return out;
};

/** Scaffold on one side: shows that the next level is being built. */
export const scaffold = (x: number, z: number, h: number, w = 1.0): P[] => [
  ...[-1, 1].flatMap((s) => [beam([x + (s * w) / 2, 0, z - 0.28], [x + (s * w) / 2, h + 0.4, z - 0.28], 0.034, s + 3, { round: true }), beam([x + (s * w) / 2, 0, z + 0.28], [x + (s * w) / 2, h + 0.25, z + 0.28], 0.034, s + 6, { round: true })]),
  beam([x - w / 2, 0.2, z + 0.28], [x + w / 2, h, z + 0.28], 0.024, 9, { round: true }),
  ...boards(2, 0.26, 0.045, w * 1.24, [x, h, z], [0, 90, 0], 4),
  ...ladder(x + w * 0.3, z + 0.62, h, 0.3),
  ...crateBox(x - w * 0.22, z, 0.3, 20, h + 0.03),
];
export { pair };
