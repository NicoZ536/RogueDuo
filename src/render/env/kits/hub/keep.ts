/** Curtain wall, towers and rubble of Hohenwacht. Fronts (+Z) look into the ward; origin = ground line of the wall. */
import { place } from '../../../models/compose';
import { hash, ivyParts } from '../fluesterwald/growth';
import { at, B, beam, block, brazier, hanging, RK, rubble, wall } from '../shared/build';
import type { P } from '../shared/build';

export const RAMPART_VARIANTS = 5;
/** 0 plain, 1 arrow slit with lamp light, 2 banner, 3 + 4 breached. Length 2.42 m along x. */
export const rampart = (v: number): P[] => {
  const seed = 1000 + v * 53;
  const tops = v === 3 ? [5, 4, 2, 3] : v === 4 ? [2, 3, 5, 4] : [5, 5];
  const out: P[] = [block(2.5, 0.4, 1.06, 0, -0.5, 0, seed, { tone: RK.stoneDark }), ...wall(-1.22, 1.22, 0, -0.12, tops, { thick: 0.86, course: 0.46, bond: 0.84, seed, gaps: v === 1 ? [[-0.2, 0.2, 4, 2]] : undefined })];
  if (v < 3) {
    out.push(block(2.44, 0.14, 1.06, 0, 2.16, 0.02, seed + 5, { tone: RK.stoneDark }));
    for (const x of [-0.82, 0.02, 0.84]) if (hash(seed + x * 10) > 0.12) out.push(block(0.5, 0.52, 0.4, x, 2.3, 0.3, seed + Math.round(x * 20)));
    if (v === 1) out.push({ shape: 'box', bone: B, size: [0.34, 0.9, 0.1], pos: [0, 1.24, -0.1], color: 0x1a1220, mat: 'stone' }, { shape: 'box', bone: B, size: [0.1, 0.74, 0.06], pos: [0, 1.24, 0.3], color: RK.gold, emissive: 1 });
    if (v === 2) out.push(...hanging(0.84, 1.5, RK.red, [0.1, 2.12, 0.56], { seed: v, torn: 0.3 }));
    if (v === 0) out.push(...place(ivyParts(seed, 0.8, 0.0, 2.1, RK.leaf, 30, 0.5), { bone: B, pos: [-0.5, 0, 0] }));
  } else out.push(...at(rubble(6, 0.1, 0.8, seed), [v === 3 ? 0.5 : -0.5, 0, 0.7]), ...place(ivyParts(seed, 0.7, 0.1, 1.5, RK.leafDark, 22, 0.5), { bone: B, pos: [v === 3 ? -0.7 : 0.7, 0, 0] }));
  return out;
};

/** Round tower: 0 roofed with a lit window, 1 roofed with a beacon, 2 burst open. */
export const tower = (v: number): P[] => {
  const broken = v === 2;
  const r = 1.35;
  const h = broken ? 3.0 : 4.3;
  const out: P[] = [
    { shape: 'lathe', bone: B, profile: [[r * 1.16, -0.6], [r * 1.12, 0.2], [r, 0.6], [r * 0.96, h * 0.6], [r * 0.95, h]], sides: 26, color: RK.stone, shade: 0.9, mat: 'stone', smooth: 40 },
  ];
  // face stones: staggered courses standing proud of the drum
  for (let c = 0; c < Math.floor(h / 0.46); c++) {
    for (let i = 0; i < 9; i++) {
      const s = 1300 + v * 91 + c * 13 + i;
      if (hash(s) < 0.42) continue;
      const a = ((i + (c % 2) * 0.5) / 9) * 230 - 115;
      out.push(...place([block(0.78, 0.43, 0.2, 0, 0.5 + c * 0.46, r * (0.9 + (c === 0 ? 0.08 : 0)), s)], { bone: B, rot: [0, a, 0] }));
    }
  }
  if (broken) {
    for (let i = 0; i < 9; i++) if (hash(i + 77) > 0.35) out.push(...place([block(0.8, 0.3 + hash(i) * 0.7, 0.42, 0, h - 0.05, r * 0.8, 1500 + i)], { bone: B, rot: [0, i * 40, 0] }));
    out.push({ shape: 'cyl', bone: B, r: r * 0.7, h: 0.05, sides: 18, pos: [0, h + 0.0, 0], color: 0x241d2c, mat: 'stone' }, beam([-0.6, h - 0.1, 0.2], [0.7, h + 0.9, -0.3], 0.09, 4), ...rubble(7, 1.3, 1.9, 1520, -70, 70), ...ivyParts(1530, r * 1.05, 0.4, 2.8, RK.leaf, 44));
    return out;
  }
  out.push({ shape: 'lathe', bone: B, profile: [[r * 0.96, h - 0.1], [r * 1.16, h + 0.16], [r * 1.18, h + 0.3]], sides: 26, color: RK.stoneDark, mat: 'stone', smooth: 30 });
  if (v === 1) {
    for (let i = 0; i < 8; i++) out.push(...place([block(0.5, 0.5, 0.3, 0, h + 0.28, r * 1.02, 1600 + i)], { bone: B, rot: [0, i * 45 + 12, 0] }));
    out.push(...brazier(0, 0, 0.5, 1.5, h + 0.26));
  } else {
    // conical slate roof in three skirts
    for (let k = 0; k < 4; k++) out.push({ shape: 'lathe', bone: B, profile: [[r * (1.34 - k * 0.33), h + 0.24 + k * 0.62], [r * (0.96 - k * 0.31), h + 0.98 + k * 0.62]], sides: 30, lobes: 15, lobeDepth: 0.035, color: k % 2 ? RK.slateDark : RK.slate, mat: 'stone', gloss: 0.055, smooth: 20 });
    out.push({ shape: 'crystal', bone: B, r: 0.09, h: 0.5, sides: 6, pos: [0, h + 2.9, 0], color: RK.gilt, mat: 'metal', gloss: 0.8 }, { shape: 'torus', bone: B, r: 0.17, tube: 0.025, segs: 14, sides: 4, pos: [0, h + 3.2, 0], rot: [90, 0, 0], color: RK.gilt, mat: 'metal', gloss: 0.8 });
    out.push(...at([{ shape: 'extrude', bone: B, outline: [[-0.19, 0], [0.19, 0], [0.19, 0.5], [0, 0.74], [-0.19, 0.5]], depth: 0.1, color: RK.gold, emissive: 1, smooth: 0 }, { shape: 'box', bone: B, size: [0.05, 0.72, 0.13], pos: [0, 0.34, 0], color: RK.iron, mat: 'metal' }, { shape: 'box', bone: B, size: [0.4, 0.05, 0.13], pos: [0, 0.32, 0], color: RK.iron, mat: 'metal' }], [0.1, 2.7, r * 1.0]));
  }
  out.push(...ivyParts(1540 + v, r * 1.04, 0.2, 2.6, RK.leaf, 40));
  return out;
};

export const rubblePile = (v: number): P[] => [
  ...rubble(8, 0.05, 0.75, 1700 + v * 31),
  { shape: 'sphere', bone: B, r: 0.6, detail: 1, squash: [1.2, 0.35, 0.9], pos: [0, 0, 0], noise: [0.08, 3, v], color: RK.stoneDark, mat: 'stone', smooth: 30 },
  ...(v % 2 ? [beam([-0.7, 0.1, 0.1], [0.6, 0.5, -0.2], 0.075, v)] : []),
];
