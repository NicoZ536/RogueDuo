/**
 * ab_spaltriss — a wound in the air held open by two lips of crystal. ab_resonanzkristall — the tuned crystals of the
 * choir hall, the only thing down here whose light is a soul's and not the void's.
 */
import type { ModelRecipe, PartDef, Vec3Tuple } from '../../types';
import { AB_PALETTE, AM, crystal, edge, ring, rng, seam, shard } from './shared';

const R = 0.8;
/** lobe_0 / lobe_1 are the hinges of the two lips. */
const LX = R * 0.75;
const LY = R * 0.55;
const LZ = R * 0.55;
const H = 2.3;
/** Half width of the almond at height y. */
const lens = (y: number): number => 0.5 * Math.sin(Math.PI * Math.min(1, Math.max(0, y / H)) ** 0.86) ** 0.8;

const lip = (s: 1 | -1): PartDef[] => {
  const bone = s > 0 ? 'lobe_0' : 'lobe_1';
  const q = rng(s > 0 ? 7 : 19);
  const at = (y: number, out: number, z = 0): Vec3Tuple => [s * (lens(y) + out) - s * LX, y - LY, z - LZ];
  const out: PartDef[] = [];
  const st = [0.02, 0.36, 0.82, 1.3, 1.78, 2.28];
  // the lip itself: overlapping splinters that lean outwards
  for (let i = 0; i < st.length - 1; i++) {
    const a = st[i]!;
    const b = st[i + 1]!;
    out.push(crystal(bone, [[...at(a, 0.06, 0.02), 0.05, 0.09], [...at((a + b) / 2, 0.1, 0), 0.105 - i * 0.006, 0.16], [...at(b, 0.06, 0), 0.04, 0.07]], 500 + i + (s > 0 ? 0 : 20), { sides: 5, color: i % 2 ? AM.crystalLight : AM.crystal }));
    const l = 0.24 + q() * 0.3;
    if (i > 0 || s > 0) out.push(shard(bone, at((a + b) / 2 - 0.08, 0.12, (q() - 0.5) * 0.12), at((a + b) / 2 + (i < 2 ? 0.05 : 0.3), 0.18 + l, (q() - 0.5) * 0.3), 0.075 + q() * 0.03, 540 + i + (s > 0 ? 0 : 20), { color: i % 2 ? AM.crystal : AM.crystalLight }));
  }
  // lit inner edge
  out.push(seam(bone, [0.08, 0.3, 0.7, 1.15, 1.6, 2.0, 2.24].map((y) => at(y, 0.012, 0.1)), 0.03));
  return out;
};

/** The surface between the lips: dark in the middle, light at its border, on the core bone. */
function surface(): PartDef[] {
  const cy = R * 1.05;
  const ys = Array.from({ length: 10 }, (_, i) => 0.05 + (i / 9) * (H - 0.1));
  const dark: number[] = [];
  const lit: number[] = [];
  const strip = (out: number[], k0: number, k1: number, z0: number, z1: number): void => {
    for (let i = 0; i < ys.length - 1; i++) for (const s of [1, -1]) {
      const [a, b] = [ys[i]!, ys[i + 1]!];
      const p = (y: number, k: number, z: number): Vec3Tuple => [s * lens(y) * k, y - cy, z];
      const quad = [p(a, k0, z0), p(a, k1, z1), p(b, k1, z1), p(b, k0, z0)];
      if (s < 0) quad.reverse();
      out.push(...quad[0]!, ...quad[1]!, ...quad[2]!, ...quad[0]!, ...quad[2]!, ...quad[3]!);
    }
  };
  strip(dark, 0, 0.7, -0.05, 0.0);
  strip(lit, 0.7, 1, 0.0, 0.05);
  const back = (t: number[]): number[] => { const o: number[] = []; for (let i = 0; i < t.length; i += 9) o.push(...t.slice(i, i + 3), ...t.slice(i + 6, i + 9), ...t.slice(i + 3, i + 6)); return o; };
  return [
    { shape: 'tris', bone: 'core', tris: [...dark, ...back(dark)], color: 0x241030, mat: 'crystal', gloss: 0, smooth: 60 },
    { shape: 'tris', bone: 'core', tris: [...lit, ...back(lit)], color: 'accent', emissive: 0.42, mat: 'crystal', smooth: 60 },
    // threads that do not let the wound close
    ...([[-0.36, 0.55, 0.3, 0.72], [-0.44, 1.06, 0.42, 0.92], [-0.4, 1.4, 0.36, 1.62], [-0.2, 1.86, 0.24, 1.78]] as const).map(([x0, y0, x1, y1]): PartDef => seam('core', [[x0, y0 - cy, 0.05], [(x0 + x1) / 2, (y0 + y1) / 2 - cy + 0.05, 0.07], [x1, y1 - cy, 0.05]], 0.012, 0.8)),
  ];
}

export const spaltriss: ModelRecipe = {
  archetype: 'blob',
  proportions: { radius: R },
  palette: AB_PALETTE,
  scale: 1.0,
  glow: 1.7,
  height: 2.35,
  shadowRadius: 0.7,
  anim: { set: 'ab_riss', walkSpeed: 1, runSpeed: 2, lean: 0 },
  parts: [
    ...surface(), ...lip(1), ...lip(-1),
    // where it touches the floor the plates stand up
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = i * 0.9 + 0.3; const c = Math.cos(a); const s = Math.sin(a); return shard('root', [s * 0.26, -0.05, c * 0.2], [s * (0.62 + (i % 3) * 0.08), 0.22 + (i % 2) * 0.24, c * 0.52], 0.1, 570 + i, { color: i % 3 ? AM.crystalDark : AM.crystal }); }),
    seam('root', [[-0.7, 0.02, 0.34], [-0.2, 0.03, 0.12], [0.1, 0.03, 0.2], [0.62, 0.02, 0.4]], 0.022), seam('root', [[0.02, 0.03, 0.1], [0.12, 0.03, -0.3], [-0.06, 0.02, -0.66]], 0.02),
  ],
  portrait: { yaw: 14, center: 0.52, zoom: 1.05 },
};

export const resonanzkristall: ModelRecipe = {
  archetype: 'blob',
  proportions: { radius: 0.7 },
  palette: { ...AB_PALETTE, accent: AM.cyan },
  scale: 1.0,
  glow: 1.8,
  height: 2.5,
  shadowRadius: 0.75,
  anim: { set: 'ab_resonanz', walkSpeed: 1, runSpeed: 2, lean: 0 },
  spinners: [{ name: 'halo', bone: 'core', pos: [0, 0.75, 0], spin: 38, bob: 0.05, bobHz: 0.5, tilt: [9, 6] }],
  parts: [
    // setting of the choir: three steel claws in a stone foot
    crystal('root', [[0, -0.05, 0, 0.62], [0, 0.1, 0, 0.58], [0, 0.2, 0, 0.44]], 601, { sides: 8, color: AM.stone, mat: 'stone', jitter: 0.05, vary: 0.2 }),
    ring('root', [0, 0.21, 0], 0.4, 0.04, [0, 0, 0], AM.gold, 16, 4),
    ...[0, 1, 2].map((i): PartDef => { const a = (i * 120 + 30) * Math.PI / 180; const s = Math.sin(a); const c = Math.cos(a); return { shape: 'loft', bone: 'root', path: [[s * 0.44, 0.12, c * 0.44, 0.06], [s * 0.5, 0.4, c * 0.5, 0.05], [s * 0.36, 0.72, c * 0.36, 0.035], [s * 0.26, 0.82, c * 0.26, 0.01]], sides: 4, color: AM.steelLight, mat: 'metal' }; }),
    // the crystal: clear, pale, lit from inside
    crystal('body', [[0, -0.36, 0, 0.12], [0.0, 0.1, 0, 0.33, 0.3], [0.02, 0.8, 0, 0.29, 0.26], [0.04, 1.5, -0.02, 0.17, 0.15], [0.05, 1.98, -0.03, 0]], 611, { sides: 6, color: 0x7fa9b4, vary: 0.55 }),
    seam('body', [[0.16, 0.0, 0.25], [0.05, 0.4, 0.31], [0.12, 0.8, 0.27], [0.06, 1.3, 0.18]], 0.032), seam('body', [[-0.2, 0.2, 0.2], [-0.12, 0.62, 0.26], [-0.16, 0.96, 0.2]], 0.024), seam('body', [[0.1, 0.1, -0.28], [-0.05, 0.6, -0.29], [0.06, 1.2, -0.18]], 0.03),
    shard('body', [0.18, -0.3, 0.1], [0.46, 0.5, 0.26], 0.11, 617, { color: 0x6b93a4 }), shard('body', [-0.18, -0.3, 0.02], [-0.44, 0.32, 0.1], 0.1, 619, { color: 0x86a9b6 }), shard('body', [0.02, -0.3, -0.18], [0.1, 0.42, -0.5], 0.1, 623, { color: 0x6b93a4 }),
    edge('body', [[0.05, 1.9, -0.02], [-0.12, 1.45, 0.1], [-0.24, 0.8, 0.14], [-0.27, 0.15, 0.14]], 0.014, 0xd8ecf0),
    ring('halo', [0, 0, 0], 0.5, 0.012, [0, 0, 0], 0x9fc6cc, 22), ...[0, 1, 2, 3].map((i) => { const a = i * 1.57; return shard('halo', [Math.sin(a) * 0.5, -0.08, Math.cos(a) * 0.5], [Math.sin(a) * 0.52, 0.12, Math.cos(a) * 0.52], 0.035, 630 + i, { color: 0x9fc6cc }); }),
  ],
  portrait: { yaw: 20, center: 0.5, zoom: 1.0 },
};
