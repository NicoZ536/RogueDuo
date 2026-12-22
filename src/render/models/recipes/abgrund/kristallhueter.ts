/**
 * ab_kristallhueter — the front is a finished thing, one polished slab from forehead to belly that throws everything
 * back; the back is a quarry with the light lying open in it. Fists like boulders, held low.
 */
import type { ModelRecipe, PartDef, Proportions, Vec3Tuple } from '../../types';
import { AB_PALETTE, AM, bent, crystal, edge, seam, shard } from './shared';

export const KEEPER: Proportions = { hipY: 0.72, hipW: 0.24, spineY: 0.86, chestY: 1.12, chestZ: 0, neckY: 1.44, headY: 1.46, headZ: 0.16, shoulderW: 0.58, shoulderY: 1.42, upperArm: 0.52, foreArm: 0.56, thigh: 0.36, shin: 0.3 };

/** Outline of the mirror (chest space), chest to forehead: six cuts, wider on his left. */
const RIM: readonly [number, number][] = [[-0.12, -0.52], [0.2, -0.5], [0.46, -0.08], [0.44, 0.3], [0.17, 0.62], [-0.14, 0.58], [-0.42, 0.26], [-0.44, -0.12]];
const bow = (x: number, y: number): number => 0.4 - x * x * 0.34 - y * 0.3 - (y - 0.05) ** 2 * 0.16;
/** Slab with a bevel: the smooth face, a lighter cut around it. */
function mirror(): PartDef[] {
  const face: number[] = [];
  const cut: number[] = [];
  const tint: number[] = [];
  const c: Vec3Tuple = [0.02, 0.06, bow(0.02, 0.06) + 0.012];
  RIM.forEach((a, i) => {
    const b = RIM[(i + 1) % RIM.length]!;
    const p = (v: readonly [number, number], k: number, z: number): Vec3Tuple => [c[0] + (v[0] - c[0]) * k, c[1] + (v[1] - c[1]) * k, bow(v[0] * k, v[1] * k) + z];
    face.push(...c, ...p(a, 0.86, 0), ...p(b, 0.86, 0));
    cut.push(...p(a, 0.86, 0), ...p(a, 1, -0.07), ...p(b, 1, -0.07), ...p(a, 0.86, 0), ...p(b, 1, -0.07), ...p(b, 0.86, 0));
    const t = 0.86 + ((i * 5) % 8) * 0.045;
    tint.push(t, t * 1.04);
  });
  return [
    { shape: 'tris', bone: 'chest', tris: face, color: 0x8f83ab, mat: 'crystal', gloss: 1, smooth: 80 },
    { shape: 'tris', bone: 'chest', tris: cut, tint, color: AM.edge, mat: 'crystal', gloss: 0.5, smooth: 0 },
    // what a mirror shows of a sky that is not there: two slanted, pale streaks
    ...([[-0.2, 0.2, 0.13, 0.46, 0.022], [-0.24, 0.05, 0.02, 0.36, 0.011]] as const).map(([x0, y0, x1, y1, r]): PartDef => edge('chest', [[x0, y0, bow(x0, y0) + 0.012], [(x0 + x1) / 2, (y0 + y1) / 2, bow((x0 + x1) / 2, (y0 + y1) / 2) + 0.018], [x1, y1, bow(x1, y1) + 0.012]], r, 0xd8d0ea)),
    seam('chest', RIM.concat([RIM[0]!]).map(([x, y]): Vec3Tuple => [x * 1.015, y * 1.015, bow(x, y) - 0.05]), 0.017),
  ];
}

const fist = (s: 1 | -1, seed: number): PartDef[] => {
  const b = s > 0 ? 'hand_L' : 'hand_R';
  return [
    crystal(b, [[0, 0.12, 0, 0.13, 0.13], [s * 0.02, -0.04, 0.02, 0.2, 0.21], [s * 0.02, -0.19, 0.04, 0.16, 0.18], [s * 0.01, -0.27, 0.05, 0.08, 0.1]], seed, { sides: 6, color: AM.crystal }),
    ...[-1, 0, 1].map((k) => shard(b, [k * 0.09, -0.06, 0.14], [k * 0.12, -0.2, 0.34], 0.062, seed + k + 3, { color: k ? AM.crystalLight : AM.crystalDark })),
  ];
};

export const kristallhueter: ModelRecipe = {
  archetype: 'heavy',
  proportions: KEEPER,
  palette: { ...AB_PALETTE, base: AM.crystal },
  scale: 1.0,
  glow: 1.6,
  height: 1.98,
  shadowRadius: 0.8,
  anim: { set: 'ab_hueter', walkSpeed: 1.1, runSpeed: 2.8, lean: 2, tempo: 0.95 },
  parts: [
    // trunk: a boulder that was split off the cliff
    crystal('chest', [[0, -0.46, 0, 0.25, 0.22], [0.02, -0.22, 0.0, 0.42, 0.3], [0, 0.14, -0.02, 0.53, 0.33], [0, 0.36, -0.03, 0.4, 0.27], [0.02, 0.48, 0.0, 0.2, 0.16]], 7, { sides: 8, color: AM.crystal }),
    crystal('hips', [[0, -0.16, 0, 0.18, 0.15], [0, 0.02, 0, 0.3, 0.22], [0, 0.2, 0, 0.26, 0.2]], 9, { sides: 7, color: AM.crystalDark }),
    ...mirror(),
    // the back: crags around an open heart
    { shape: 'sphere', bone: 'chest', r: 0.17, detail: 1, squash: [1, 1.2, 0.7], pos: [-0.02, 0.1, -0.31], color: 'accent', emissive: 1, smooth: 0 },
    ...([[0.2, 0.3, -0.18, 0.42, 0.78, -0.42, 0.13], [-0.18, 0.36, -0.18, -0.28, 0.9, -0.36, 0.14], [0.02, 0.42, -0.2, 0.06, 0.74, -0.48, 0.09], [0.34, 0.04, -0.2, 0.62, 0.34, -0.5, 0.12], [-0.34, 0.06, -0.2, -0.58, 0.44, -0.46, 0.12], [0.2, -0.16, -0.22, 0.36, -0.1, -0.58, 0.1], [-0.2, -0.16, -0.22, -0.32, 0.02, -0.6, 0.11]] as const).map(([a, b, c, d, e, f, r], i) => shard('chest', [a, b, c], [d, e, f], r, 100 + i, { sides: 5, color: [AM.crystal, AM.crystalLight, AM.crystalDark][i % 3] })),
    // no head: a brow that leans over the slab, one lit slot under it
    crystal('head', [[0, 0.02, -0.12, 0.14, 0.12], [0, 0.14, -0.04, 0.17, 0.13], [0.02, 0.29, -0.06, 0.08, 0.08], [0.03, 0.44, -0.12, 0]], 21, { sides: 6, color: AM.crystalLight }),
    seam('head', [[-0.1, 0.2, 0.06], [0, 0.19, 0.1], [0.1, 0.2, 0.06]], 0.022),
    // arms down to the ground
    crystal('upperarm_L', [[0.04, 0.16, 0, 0.17, 0.18], [0.06, -0.04, 0, 0.2, 0.2], [0.03, -0.34, 0, 0.13, 0.14], [0, -0.52, 0, 0.12, 0.12]], 31, { sides: 6, color: AM.crystal, mirror: true }),
    shard('upperarm_L', [0.1, 0.12, -0.02], [0.34, 0.42, -0.08], 0.11, 33, { color: AM.crystalLight, mirror: true }), shard('upperarm_L', [0.14, 0.02, 0.06], [0.4, 0.14, 0.08], 0.08, 35, { color: AM.crystalDark, mirror: true }),
    crystal('forearm_L', [[0, 0.06, 0, 0.11, 0.12], [0.03, -0.12, 0, 0.17, 0.18], [0.02, -0.4, 0.01, 0.15, 0.16], [0, -0.54, 0.02, 0.12, 0.13]], 37, { sides: 6, color: AM.crystalLight, mirror: true }),
    bent('forearm_L', [0.1, -0.1, -0.08], [0.17, -0.02, -0.2], [0.18, 0.2, -0.3], 0.07, 39, { color: AM.crystal, mirror: true }),
    seam('forearm_L', [[0.12, -0.08, 0.13], [0.15, -0.22, 0.13], [0.11, -0.36, 0.15]], 0.014, 0.9, { mirror: true }),
    ...fist(1, 41), ...fist(-1, 47),
    // legs: two stumps, the left one shorter
    crystal('thigh_L', [[0, 0.06, 0, 0.17, 0.17], [0.03, -0.18, 0.02, 0.17, 0.17], [0.01, -0.36, 0.02, 0.12, 0.12]], 51, { sides: 6, color: AM.crystalDark, mirror: true }),
    crystal('shin_L', [[0, 0.06, 0.02, 0.13, 0.14], [0.01, -0.14, 0.0, 0.15, 0.15], [0.01, -0.35, 0.02, 0.19, 0.21]], 53, { sides: 6, color: AM.crystal, mirror: true }),
    shard('shin_L', [0.02, 0.02, 0.08], [0.05, 0.2, 0.2], 0.07, 55, { color: AM.crystalLight, mirror: true }),
  ],
  portrait: { yaw: 26, center: 0.6, zoom: 1.1 },
};
