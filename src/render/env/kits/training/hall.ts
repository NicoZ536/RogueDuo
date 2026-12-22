/** Wall bays of the drill hall. Fronts (+Z) look into the hall; origin = middle of the wall mass; one bay = 3.05 m. */
import { at, B, beam, block, flame, hanging, pair, RK, rope, skull, sun, voussoirs, wall, arms } from '../shared/build';
import type { P } from '../shared/build';

export const HALL_VARIANTS = 4;
const pier = (x: number, seed: number): P[] => [block(0.62, 0.3, 0.62, x, 0, 0.44, seed, { tone: RK.stoneDark, clean: true }), ...[0, 1, 2, 3, 4].map((i) => block(0.48, 0.48, 0.48, x, 0.3 + i * 0.48, 0.42, seed + 1 + i, { clean: true })), block(0.66, 0.2, 0.66, x, 2.7, 0.44, seed + 7, { tone: RK.stoneLight, clean: true })];

/** 0 lamp niche, 1 guild banner, 2 shields and blades, 3 barred arch with the dark behind. */
export const hallBay = (v: number): P[] => {
  const s = 4000 + v * 61;
  const out: P[] = [...pier(-1.5, s), ...wall(-1.26, 1.52, 0.1, 0, v === 3 ? [2, 2] : [6, 6], { thick: 0.5, course: 0.46, bond: 0.92, seed: s + 10, clean: true }), block(3.05, 0.2, 0.74, 0.02, 2.88, 0.32, s + 40, { tone: RK.stoneDark, clean: true })];
  if (v === 0) out.push({ shape: 'extrude', bone: B, outline: [[-0.3, 0], [0.3, 0], [0.3, 0.6], [0, 0.96], [-0.3, 0.6]], depth: 0.06, pos: [0.08, 1.0, 0.35], color: 0x2a1c22, mat: 'stone', smooth: 0 }, ...at(flame(0, 0, 0, 0.42, 3), [0.08, 1.12, 0.42]), block(0.74, 0.12, 0.3, 0.08, 0.92, 0.42, s + 41, { clean: true, tone: RK.stoneLight }));
  if (v === 1) out.push(...hanging(1.0, 1.7, RK.ochre, [0.08, 2.62, 0.44], { seed: 3, torn: 0.2 }));
  if (v === 2) out.push(...arms('shield', [0.08, 1.7, 0.42], [0, 0, 0], 1.15), ...arms('sword', [0.62, 1.1, 0.38], [0, 0, 32], 1.1), ...arms('spear', [-0.46, 0.9, 0.38], [0, 0, -28], 0.75), beam([-0.9, 1.05, 0.4], [1.1, 1.05, 0.4], 0.04, 4, { color: RK.iron, mat: 'metal' }));
  if (v === 3) {
    out.push({ shape: 'box', bone: B, size: [2.6, 2.0, 0.1], pos: [0.08, 1.9, -0.3], color: 0x191322, mat: 'stone' }, ...voussoirs(0.08, 1.7, 0.16, 0.98, 9, { a0: 0, a1: 180, size: [0.32, 0.34, 0.44], key: true, seed: s + 60, clean: true }), block(0.4, 0.8, 0.44, -0.92, 0.92, 0.16, s + 70, { clean: true }), block(0.4, 0.8, 0.44, 1.08, 0.92, 0.16, s + 71, { clean: true }));
    for (let i = -3; i <= 3; i++) out.push(beam([0.08 + i * 0.24, 0.9, 0.12], [0.08 + i * 0.24, 1.7 + Math.sqrt(Math.max(0, 0.72 - (i * 0.24) ** 2)), 0.12], 0.024, i, { color: RK.iron, mat: 'metal', round: true }));
    out.push(...at([{ shape: 'crystal', bone: B, r: 0.07, h: 0.2, sides: 6, color: RK.gold, emissive: 1 }], [0.44, 1.5, -0.1]));
  }
  return out;
};
/** The north gate: horned skull over a closed double door with the eclipse. */
export const hallGate = (_v: number): P[] => [
  ...pier(-1.5, 4300),
  ...wall(-1.3, -0.98, 0.1, 0, [5, 5], { thick: 0.6, course: 0.46, bond: 0.4, seed: 4310, clean: true }),
  ...wall(0.98, 1.52, 0.1, 0, [5, 5], { thick: 0.6, course: 0.46, bond: 0.5, seed: 4320, clean: true }),
  ...voussoirs(0, 2.1, 0.16, 1.04, 9, { a0: 0, a1: 180, size: [0.36, 0.38, 0.6], key: true, seed: 4330, clean: true }),
  ...pair({ shape: 'box', bone: B, size: [0.9, 2.9, 0.12], pos: [0.46, 1.5, 0.02], color: RK.wood, mat: 'wood' } as P),
  ...[0.6, 1.5, 2.4].map((y): P => ({ shape: 'box', bone: B, size: [1.84, 0.1, 0.16], pos: [0, y, 0.03], color: RK.iron, mat: 'metal', gloss: 0.4 })),
  ...sun(0.42, [0, 1.95, 0.13], [90, 0, 0], RK.gilt, 0),
  ...skull([0, 3.4, 0.5], [18, 0, 0], 1.25, 1.2),
];
/** Weapon rack with practice blades. */
export const sandRake = (_v: number): P[] => [
  beam([-0.8, 0, 0], [-0.8, 1.05, -0.18], 0.05, 1),
  beam([0.8, 0, 0], [0.8, 1.05, -0.18], 0.05, 2),
  beam([-0.92, 0.96, -0.15], [0.92, 0.96, -0.15], 0.04, 3),
  beam([-0.92, 0.3, 0.0], [0.92, 0.3, 0.0], 0.04, 4),
  ...(['sword', 'axe', 'spear', 'sword', 'hammer'] as const).flatMap((k, i) => arms(k, [-0.62 + i * 0.31, 0.1, 0.12], [-13, 0, (i % 2 ? 1 : -1) * 3], k === 'spear' ? 0.85 : 1)),
  rope([-0.8, 0.8, -0.12], [0.8, 0.8, -0.12], 0.08, 0.014),
];
