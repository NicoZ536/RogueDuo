/**
 * Temple of the eclipse: masonry, statue, lantern, shrine, gate, containers. Every piece is cut stone with worn,
 * rounded edges and carries the leitmotif (black disc, burning ring) once at most.
 */
import { tine } from '../../../models/anatomy';
import { place, radial } from '../../../models/compose';
import type { PartDef } from '../../../models/types';
import { hash, ivyParts } from './growth';
import { FW } from './palette';

const B = 'root';
type P = PartDef;

/** Cut block: rounded box with a slight, seeded irregularity. */
function block(sx: number, sy: number, sz: number, x: number, y: number, z: number, seed: number, rot: [number, number, number] = [0, 0, 0], tone?: number): P {
  const t = hash(seed);
  return {
    shape: 'rbox',
    bone: B,
    segs: 0,
    size: [sx * (0.97 + hash(seed + 1) * 0.05), sy, sz * (0.96 + hash(seed + 2) * 0.07)],
    pos: [x, y, z],
    rot: [rot[0], rot[1] + (hash(seed + 3) - 0.5) * 3, rot[2]],
    round: 0.16,
    noise: [0.014, 4, seed % 50],
    color: tone ?? (t < 0.3 ? FW.stoneDark : t < 0.75 ? FW.stone : FW.stoneLight),
    shade: 0.94 + hash(seed + 4) * 0.12,
    mat: 'stone',
    smooth: 20,
  };
}
const disc = (r: number, pos: [number, number, number], rot: [number, number, number], glow = 0.9): P[] => [
  { shape: 'cyl', bone: B, r, h: r * 0.24, sides: 18, pos, rot, color: FW.disc, mat: 'stone' },
  { shape: 'torus', bone: B, r: r * 1.14, tube: r * 0.1, segs: 20, sides: 5, pos, rot, color: FW.gold, emissive: glow },
];
/** Rays of the corona as thin stone / gilt wedges around a point in the XY plane. */
function rays(n: number, r0: number, r1: number, half: number, pos: [number, number, number], color: number, extra: Partial<P> = {}): P[] {
  const out: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 360;
    const len = (i % 2 === 0 ? 1 : 0.62) * (r1 - r0);
    out.push({ shape: 'extrude', bone: B, outline: [[-half, r0], [half, r0], [0, r0 + len]], depth: 0.05, pos, rot: [0, 0, a], color, mat: 'stone', smooth: 0, ...extra } as P);
  }
  return out;
}

/** Fluted column; broken ones end in a fracture and leave a drum in the grass. */
export function columnParts(h: number, broken: boolean, v: number): P[] {
  const r = 0.4;
  const parts: P[] = [
    block(1.24, 0.24, 1.24, 0, 0.12, 0, v * 11 + 1, [0, 0, 0], FW.stoneDark),
    { shape: 'lathe', bone: B, profile: [[0.55, 0.24], [0.58, 0.32], [0.48, 0.4], [0.5, 0.47], [0.43, 0.53]], sides: 18, subdiv: 1, color: FW.stone, mat: 'stone' },
    { shape: 'lathe', bone: B, profile: [[r, 0.52], [r * 1.02, 0.52 + h * 0.35], [r * 0.94, 0.52 + h * 0.75], [r * 0.86, 0.52 + h]], sides: 28, lobes: 14, lobeDepth: -0.075, color: FW.stoneLight, shade: 0.94, mat: 'stone', smooth: 38 },
  ];
  if (!broken) {
    parts.push(
      { shape: 'lathe', bone: B, profile: [[r * 0.88, 0.52 + h], [r * 1.0, 0.6 + h], [r * 1.35, 0.76 + h]], sides: 18, subdiv: 1, color: FW.stone, mat: 'stone' },
      block(1.2, 0.2, 1.2, 0, 0.86 + h, 0, v * 11 + 5, [0, 0, 0], FW.stoneDark),
      ...ivyParts(v + 3, r * 1.02, 0.4, h * 0.8, FW.leaf, 34),
    );
  } else {
    const top = 0.52 + h;
    parts.push(
      { shape: 'sphere', bone: B, r: r * 0.9, detail: 1, squash: [1, 0.42, 1], pos: [0.02, top - 0.03, 0], rot: [16, hash(v) * 300, 9], noise: [0.07, 4, v], color: FW.stoneLight, mat: 'stone', smooth: 18 },
      { shape: 'lathe', bone: B, profile: [[r * 0.92, -0.34], [r * 0.92, 0.34]], sides: 24, lobes: 12, lobeDepth: -0.075, pos: [1.02, 0.36, 0.35 + hash(v + 2) * 0.4], rot: [90, 24 + hash(v + 3) * 70, 0], color: FW.stone, mat: 'stone', smooth: 38 },
      { shape: 'sphere', bone: B, r: 0.2, detail: 1, squash: [1.2, 0.7, 1], pos: [-0.72, 0.1, 0.6], noise: [0.05, 5, v], color: FW.stoneDark, mat: 'stone', smooth: 24 },
      { shape: 'sphere', bone: B, r: 0.13, detail: 0, squash: [1.2, 0.7, 1], pos: [-0.44, 0.06, 0.78], color: FW.stone, mat: 'stone', smooth: 24 },
      { shape: 'shell', bone: B, r: [r * 0.95, 0.14, r * 0.95], az: [0, 360], pol: [0, 95], thickness: 0, segs: [10, 3], pos: [0.03, top + 0.08, 0], rot: [14, 0, 8], noise: [0.06, 5, v], color: FW.moss, mat: 'foliage' },
      ...ivyParts(v + 9, r * 1.02, 0.3, top - 0.1, FW.leafDeep, 18),
    );
  }
  return parts;
}

/** The gate: two built piers, a double arch, the eclipse on the keystone, steps in front. gap > 0 = collapsed. */
export function archParts(gap: number, v = 0): P[] {
  const parts: P[] = [];
  const span = 1.42;
  const spring = 2.3;
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const w = 0.92 - i * 0.03;
      if (i % 2 === 0) parts.push(block(w, 0.55, 0.98, sx * (span + 0.05), 0.28 + i * 0.56, 0, i * 7 + (sx > 0 ? 40 : 3) + v));
      else parts.push(block(w * 0.52, 0.55, 0.94, sx * (span - 0.17), 0.28 + i * 0.56, 0, i * 7 + (sx > 0 ? 40 : 3) + v), block(w * 0.44, 0.55, 0.96, sx * (span + 0.29), 0.28 + i * 0.56, 0, i * 7 + (sx > 0 ? 47 : 5) + v));
    }
    parts.push(block(1.16, 0.2, 1.16, sx * (span + 0.05), 0.08, 0, 90 + sx, [0, 0, 0], FW.stoneDark), block(1.12, 0.18, 1.12, sx * (span + 0.05), spring + 0.04, 0, 96 + sx, [0, 0, 0], FW.stoneDark));
  }
  const n = 11;
  for (let i = 0; i < n; i++) {
    if (gap > 0 && i >= n - gap) continue;
    const a = ((i + 0.5) / n) * Math.PI;
    const key = i === (n - 1) / 2;
    const d = span + 0.05;
    parts.push({
      shape: 'rbox',
      bone: B,
      segs: 0,
      size: [key ? 0.6 : 0.46, key ? 0.84 : 0.66, key ? 0.98 : 0.84],
      pos: [-Math.cos(a) * d, spring + 0.12 + Math.sin(a) * d, 0],
      rot: [0, 0, 90 - (a * 180) / Math.PI],
      round: 0.14,
      taper: [1.3, 1],
      noise: [0.014, 4, i],
      color: key ? FW.stoneLight : i % 3 === 0 ? FW.stoneDark : FW.stone,
      mat: 'stone',
      smooth: 34,
    });
  }
  if (gap < 5) parts.push(...disc(0.2, [0, spring + 0.14 + span, 0.51], [90, 0, 0]));
  else parts.push(block(0.5, 0.42, 0.6, 1.9, 0.2, 0.95, 201, [8, 30, 12]), block(0.42, 0.36, 0.5, 0.95, 0.17, 1.25, 207, [-6, 70, 5]), block(0.36, 0.3, 0.4, 2.35, 0.14, 1.4, 211, [0, 10, 8]));
  parts.push(...place(ivyParts(4 + v, 0.52, 0.2, 2.3, FW.leaf, 40, 0.54), { bone: B, pos: [-(span + 0.05), 0, 0] }), ...place(ivyParts(8 + v, 0.52, 1.0, 2.5, FW.leafDeep, 26, 0.54), { bone: B, pos: [span + 0.05, 0, 0] }));
  return parts;
}

export const ruinWallParts = (v: number): P[] => {
  const parts: P[] = [];
  const top = [3, 3, 2, 1, 1];
  for (let i = 0; i < 5; i++) {
    const rows = (top[(i + v) % 5] as number) + (hash(v + i) > 0.7 ? 1 : 0);
    for (let r = 0; r < Math.min(3, rows); r++) {
      const w = 0.58 + (hash(v * 3 + i * 5 + r) - 0.5) * 0.08;
      parts.push(block(w, 0.44, 0.62, -1.28 + i * 0.62 + (r % 2) * 0.28, 0.22 + r * 0.45, (hash(v + i + r * 3) - 0.5) * 0.05, v * 31 + i * 7 + r));
    }
  }
  parts.push(
    block(0.46, 0.3, 0.4, 1.75, 0.13, 0.55, v + 70, [8, 40, 10]),
    block(0.34, 0.24, 0.32, 1.25, 0.1, 0.85, v + 71, [0, 10, -8]),
    ...place(ivyParts(v + 21, 0.7, 0.1, 1.35, FW.leaf, 30, 0.38), { bone: B, pos: [-0.8, 0, 0] }),
    { shape: 'shell', bone: B, r: [0.62, 0.16, 0.34], az: [0, 360], pol: [0, 95], thickness: 0, segs: [10, 3], pos: [0.6, 0.48 + 0.44 * (v % 2), 0], noise: [0.07, 4, v], color: FW.moss, mat: 'foliage' },
  );
  return parts;
};

/** The keeper: a tall hooded figure before a corona of stone rays, the black disc in both hands. */
export const statueParts: P[] = [
  { shape: 'cyl', bone: B, r: 0.86, r2: 0.82, h: 0.24, sides: 8, pos: [0, 0.12, 0], rot: [0, 22.5, 0], color: FW.stoneDark, mat: 'stone', smooth: 20 },
  { shape: 'cyl', bone: B, r: 0.66, r2: 0.6, h: 0.3, sides: 8, pos: [0, 0.39, 0], rot: [0, 22.5, 0], color: FW.stone, mat: 'stone', smooth: 20 },
  { shape: 'lathe', bone: B, profile: [[0.56, 0.54], [0.46, 0.9], [0.33, 1.6], [0.36, 2.02], [0.3, 2.22], [0.14, 2.34]], sides: 32, subdiv: 1, lobes: 11, lobeDepth: 0.13, lobeFade: 0.92, lobeTwist: 12, color: FW.stoneLight, shade: 0.95, mat: 'stone' },
  // shoulders, sleeves meeting at the disc
  { shape: 'loft', bone: B, path: [[-0.36, 2.06, 0, 0.13], [0, 2.18, -0.02, 0.17], [0.36, 2.06, 0, 0.13]], sides: 10, subdiv: 1, color: FW.stoneLight, mat: 'stone' },
  { shape: 'loft', bone: B, path: [[0.38, 2.06, 0, 0.14], [0.45, 1.72, 0.12, 0.13], [0.3, 1.52, 0.38, 0.15], [0.2, 1.5, 0.46, 0.06]], sides: 9, subdiv: 1, color: FW.stone, mat: 'stone', mirror: true },
  // hood
  { shape: 'shell', bone: B, r: [0.25, 0.33, 0.29], az: [38, 322], pol: [0, 128], thickness: 0.045, segs: [12, 7], pos: [0, 2.52, -0.01], color: FW.stone, mat: 'stone' },
  { shape: 'cone', bone: B, r: 0.12, h: 0.24, sides: 7, pos: [0, 2.74, -0.1], rot: [-42, 0, 0], color: FW.stone, mat: 'stone' },
  { shape: 'sphere', bone: B, r: 0.17, detail: 1, squash: [0.95, 1.2, 0.9], pos: [0, 2.46, 0.02], color: FW.disc, mat: 'stone' },
  // corona of stone behind the head
  { shape: 'torus', bone: B, r: 0.5, tube: 0.045, segs: 24, sides: 6, pos: [0, 2.56, -0.24], rot: [90, 0, 0], color: FW.stoneLight, mat: 'stone' },
  ...rays(14, 0.56, 0.92, 0.055, [0, 2.56, -0.24], FW.stoneLight),
  ...disc(0.27, [0, 1.56, 0.54], [74, 0, 0]),
  ...place(ivyParts(31, 0.52, 0.5, 1.4, FW.leaf, 16), { bone: B, pos: [0, 0, 0] }),
];

/** Path light: a stone post whose crown of claws holds a captured piece of the corona (reads from above). */
export const lanternParts: P[] = [
  { shape: 'cyl', bone: B, r: 0.4, r2: 0.35, h: 0.16, sides: 6, pos: [0, 0.08, 0], color: FW.stoneDark, mat: 'stone', smooth: 20 },
  { shape: 'lathe', bone: B, profile: [[0.25, 0.16], [0.15, 0.32], [0.13, 0.78], [0.17, 0.98], [0.3, 1.12], [0.26, 1.18], [0.08, 1.2]], sides: 12, subdiv: 1, lobes: 6, lobeDepth: -0.05, color: FW.stone, mat: 'stone' },
  ...radial({ ...tine(B, [[0, 0, 0], [0, 0.14, 0.1], [0, 0.34, 0.09], [0, 0.48, -0.04]], 0.055, { color: FW.iron, mat: 'metal', sides: 5, subdiv: 1, tip: 0.01 }), gloss: 0.5 } as P, 5, 0.17, { y: 1.12 }),
  { shape: 'sphere', bone: B, r: 0.17, detail: 2, pos: [0, 1.38, 0], color: FW.gold, emissive: 1 },
  { shape: 'torus', bone: B, r: 0.235, tube: 0.018, segs: 18, sides: 4, pos: [0, 1.34, 0], color: FW.gold, mat: 'metal', gloss: 0.8 },
];

