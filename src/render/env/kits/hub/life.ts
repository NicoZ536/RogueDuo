/** Household of the refuge: small, warm, asymmetric still lifes along the walls. Fronts (+Z) look into the ward. */
import { radial } from '../../../models/compose';
import { campfire } from '../shared/goods';
import { crownParts, hash } from '../fluesterwald/growth';
import { at, B, barrel, beam, block, boards, cat, crateBox, flask, flame, lamp, openBook, pair, raven, RK, roof, rope, sack, sheet, wall } from '../shared/build';
import type { P } from '../shared/build';

/** Split logs under a small lean-to, an axe in the block. */
export const woodpile = (v: number): P[] => {
  const out: P[] = [];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - (r % 2); i++) {
    if (r === 3 && hash(i + v) < 0.4) continue;
    out.push({ shape: 'loft', bone: B, path: [[-0.84 + i * 0.25 + (r % 2) * 0.12, 0.13 + r * 0.21, -0.36, 0.118], [-0.84 + i * 0.25 + (r % 2) * 0.12, 0.13 + r * 0.21, 0.28 + hash(r * 9 + i) * 0.08, 0.112]], sides: 7, capStart: 'flat', capEnd: 'flat', color: hash(r * 5 + i + v) > 0.5 ? RK.wood : RK.woodLight, shade: 0.8 + hash(r + i * 3) * 0.3, mat: 'bark' });
  }
  out.push(beam([-1.02, 0, 0.2], [-0.98, 1.16, 0.16], 0.05, 1), beam([0.76, 0, 0.2], [0.72, 1.12, 0.16], 0.05, 2));
  out.push({ shape: 'loft', bone: B, path: [[1.16, 0, 0.42, 0.21], [1.16, 0.4, 0.42, 0.19]], sides: 10, capEnd: 'flat', color: RK.wood, mat: 'bark' }, { shape: 'cyl', bone: B, r: 0.18, h: 0.02, sides: 12, pos: [1.16, 0.41, 0.42], color: 0xb08f66, mat: 'wood' });
  out.push(...at([{ shape: 'cyl', bone: B, r: 0.02, h: 0.7, sides: 5, pos: [0, 0.3, 0], color: RK.woodLight, mat: 'wood' }, { shape: 'extrude', bone: B, outline: [[-0.02, -0.02], [0.16, -0.08], [0.17, 0.1], [-0.02, 0.05]], depth: 0.03, color: RK.steel, mat: 'metal', gloss: 0.7 }], [1.1, 0.46, 0.42], 30).map((p) => ({ ...p })));
  return out;
};
/** Barrels, sacks and crates under a tarpaulin. */
export const stores = (v: number): P[] => [
  ...barrel(-0.5, -0.1, 0.84),
  ...(v === 1 ? barrel(-0.05, 0.34, 0.66, 0, 0) : sack(0.02, 0.36, 0.95, 40)),
  ...crateBox(0.42, -0.12, 0.62, 12),
  ...(v !== 2 ? crateBox(0.4, -0.16, 0.42, -20, 0.64) : at(cat([0, 0, 0], 20, 0x6a5a52, true), [0.42, 0.63, -0.1])),
  ...sack(0.84, 0.36, 0.72, 100, RK.canvasDark),
  ...(v === 1 ? flask(-0.5, 0.84, -0.05, 1, 0, 0x6f8a4e) : lamp([-0.5, 1.3, -0.1], 0.9)),
];
/** Washing line between two crooked poles. */
export const laundry = (v: number): P[] => {
  const a: [number, number, number] = [-1.5, 1.86, 0];
  const b: [number, number, number] = [1.5, 1.78, 0.1];
  const out: P[] = [beam([-1.56, 0, 0.04], a, 0.045, 1, { round: true }), beam([1.58, 0, 0.06], b, 0.045, 2, { round: true }), rope(a, b, 0.2, 0.013)];
  const c = [RK.canvas, RK.blue, 0xcabfa6, RK.red, RK.canvas];
  for (let i = 0; i < 5; i++) {
    const u = 0.14 + i * 0.18;
    const x = a[0] + 3 * u;
    const y = 1.84 - Math.sin(u * Math.PI) * 0.2 - 0.02;
    const w = 0.24 + hash(i + v * 7) * 0.16;
    const h = 0.5 + hash(i * 3 + v) * 0.4;
    out.push(sheet((p, q) => [x + (p - 0.5) * w * (1 + q * 0.1), y - q * h, 0.05 + Math.sin(p * 6 + i) * 0.05 * q + q * q * 0.12], 5, 3, c[(i + v) % 5] as number));
  }
  out.push({ shape: 'lathe', bone: B, profile: [[0.24, 0], [0.3, 0.24], [0.27, 0.25], [0.2, 0.1]], sides: 14, pos: [0.4, 0, 0.42], color: RK.wood, mat: 'wood' }, { shape: 'sphere', bone: B, r: 0.21, detail: 1, squash: [1, 0.5, 1], pos: [0.4, 0.22, 0.42], noise: [0.04, 7, 2], color: RK.canvas, mat: 'cloth' });
  return out;
};
/** Raised bed of kitchen herbs with a scarecrow lantern. */
export const herbBed = (v: number): P[] => [
  ...boards(1, 0.24, 0.07, 1.9, [0, 0.12, 0.42], [0, 90, 90], 1),
  ...boards(1, 0.24, 0.07, 1.9, [0, 0.12, -0.42], [0, 90, 90], 2),
  ...boards(1, 0.24, 0.07, 0.84, [-0.95, 0.12, 0], [0, 0, 90], 3),
  ...boards(1, 0.24, 0.07, 0.84, [0.95, 0.12, 0], [0, 0, 90], 4),
  { shape: 'box', bone: B, size: [1.84, 0.18, 0.8], pos: [0, 0.1, 0], color: 0x3f3337, mat: 'stone', gloss: 0.055 },
  ...[0, 1, 2, 3, 4].flatMap((i) => crownParts({ seed: i * 7 + v, c: [-0.72 + i * 0.36, 0.26, (hash(i + v) - 0.5) * 0.3], r: [0.18, 0.15 + hash(i) * 0.08, 0.18], leaves: 9, size: 0.2 }, [0x7c8a52, 0x5f7a5a, 0x8a7a8e][(i + v) % 3] as number, 0x39463a)),
  ...lamp([1.02, 0.94, 0.5], 0.8),
  beam([1.02, 0, 0.5], [1.02, 1.0, 0.44], 0.03, 5, { round: true }),
];
/** Bench under the wall: an open book, a mug, a blanket. */
export const bench = (v: number): P[] => [
  ...boards(3, 0.15, 0.06, 1.7, [0, 0.44, 0], [0, 90, 0], v + 1),
  block(0.26, 0.42, 0.38, -0.62, 0, 0, 1801),
  block(0.26, 0.42, 0.38, 0.6, 0, 0, 1802),
  ...openBook([-0.34, 0.48, 0.02], [0, 20, 0], 0.8),
  sheet((p, q) => [0.2 + p * 0.5, q < 0.45 ? 0.49 : 0.49 - (q - 0.45) * 0.7, q < 0.45 ? -0.2 + q * 1.05 : 0.27 + Math.sin(p * 8) * 0.03], 5, 6, v ? RK.blue : RK.ochre, { band: (_p, q) => (Math.floor(q * 6) % 2 ? 0.8 : 1.05) }),
  { shape: 'cyl', bone: B, r: 0.05, r2: 0.056, h: 0.11, sides: 8, pos: [0.0, 0.53, 0.08], color: RK.iron, mat: 'metal', gloss: 0.5 },
  ...(v ? cat([0.46, 0.5, 0.0], -20, 0x4e4a54, false) : lamp([-0.72, 0.94, 0.02], 0.8)),
];
/** Draw-well with a shingled hood. */
export const well = (_v: number): P[] => {
  const out: P[] = [];
  for (let c = 0; c < 2; c++) for (let i = 0; i < 9; i++) {
    const a = ((i + c * 0.5) / 9) * 360;
    out.push(...at([block(0.5, 0.32, 0.24, 0, c * 0.32, 0.66, 1900 + c * 11 + i)], [0, 0, 0], a));
  }
  out.push({ shape: 'cyl', bone: B, r: 0.56, h: 0.04, sides: 16, pos: [0, 0.3, 0], color: 0x1d2a3c, mat: 'crystal', gloss: 0.9 });
  out.push(beam([-0.78, 0, 0], [-0.74, 1.86, 0], 0.06, 1), beam([0.78, 0, 0], [0.74, 1.86, 0], 0.06, 2), beam([-0.86, 1.46, 0], [0.96, 1.46, 0], 0.06, 3, { round: true }));
  for (const s of [-1, 1]) out.push(...at(boards(6, 0.32, 0.045, 0.78, [0, 0, 0.36], [32, 0, 0], 7 + s, RK.slate), [0, 2.12, 0], s > 0 ? 0 : 180));
  out.push(rope([0.1, 1.42, 0], [0.12, 0.92, 0.02], 0, 0.014), { shape: 'lathe', bone: B, profile: [[0.1, 0], [0.14, 0.22], [0.12, 0.22], [0.08, 0.04]], sides: 10, pos: [0.12, 0.64, 0.02], color: RK.wood, mat: 'wood' });
  return out;
};
/** Two-wheeled barrow heaped with hay. */
export const hayCart = (_v: number): P[] => [
  ...boards(4, 0.24, 0.06, 1.3, [0, 0.56, 0], [0, 0, 0], 4),
  ...pair({ shape: 'torus', bone: B, r: 0.38, tube: 0.04, segs: 16, sides: 5, pos: [0.6, 0.39, -0.1], rot: [0, 0, 90], color: RK.woodDark, mat: 'wood' } as P),
  ...[0, 45, 90, 135].flatMap((a) => pair({ shape: 'box', bone: B, size: [0.03, 0.74, 0.04], pos: [0.6, 0.39, -0.1], rot: [a, 0, 0], color: RK.wood, mat: 'wood' } as P)),
  beam([-0.4, 0.56, 0.6], [-0.44, 0.3, 1.5], 0.035, 1, { round: true }),
  beam([0.4, 0.56, 0.6], [0.44, 0.3, 1.5], 0.035, 2, { round: true }),
  { shape: 'sphere', bone: B, r: 0.58, detail: 2, squash: [1, 0.72, 1.15], pos: [0, 0.76, -0.05], noise: [0.07, 5, 3], color: RK.hay, mat: 'fur' },
  ...radial({ shape: 'box', bone: B, size: [0.02, 0.36, 0.02], rot: [60, 0, 0], color: RK.straw, mat: 'cloth' }, 11, 0.5, { y: 0.78 }),
  ...at([{ shape: 'cyl', bone: B, r: 0.018, h: 1.4, sides: 5, pos: [0, 0.6, 0], color: RK.woodLight, mat: 'wood' }, ...[-0.1, 0, 0.1].map((x): P => ({ shape: 'cyl', bone: B, r: 0.01, h: 0.3, sides: 4, pos: [x, -0.2, 0], color: RK.iron, mat: 'metal' })), { shape: 'box', bone: B, size: [0.24, 0.02, 0.02], pos: [0, -0.06, 0], color: RK.iron, mat: 'metal' }], [0.2, 1.24, -0.2], 0),
];
/** Somebody small lives here: a wooden horse, a ball, chalk rings. */
export const toddlerToys = (_v: number): P[] => [
  { shape: 'loft', bone: B, path: [[0, 0.22, -0.16, 0.06], [0, 0.23, 0.12, 0.065], [0, 0.38, 0.2, 0.04], [0, 0.4, 0.32, 0.028]], side: [1, 0, 0], sides: 7, color: RK.woodLight, mat: 'wood' },
  ...pair({ shape: 'loft', bone: B, path: [[0.08, 0.02, -0.26, 0.014], [0.08, 0.0, 0, 0.016], [0.08, 0.05, 0.3, 0.014]], sides: 5, color: RK.red, mat: 'wood' } as P),
  ...[-0.12, 0.1].flatMap((z) => pair({ shape: 'cyl', bone: B, r: 0.018, h: 0.2, sides: 5, pos: [0.06, 0.12, z], color: RK.woodLight, mat: 'wood' } as P)),
  { shape: 'sphere', bone: B, r: 0.1, detail: 1, pos: [0.42, 0.1, 0.12], color: RK.blue, mat: 'cloth' },
  { shape: 'torus', bone: B, r: 0.103, tube: 0.012, segs: 12, sides: 3, pos: [0.42, 0.1, 0.12], rot: [30, 0, 40], color: RK.gilt, mat: 'cloth' },
];
export const ravens = (v: number): P[] => [...raven([-0.5, 2.84, 0.3], 20 + v * 50, 1.1), ...(v ? raven([0.1, 2.3, 0.36], -40, 1) : [])];
export const catByFire = (v: number): P[] => cat([0, 0, 0], v ? 30 : -20, v ? 0x8a6440 : 0x5a5058, v === 0);

/** The fire of the refuge: a wide stone ring, a blaze as tall as a child, stew on the tripod. */
export const hearthFire = (_v: number): P[] => [
  ...campfire(1.5, false, false).filter((p) => p.shape !== 'sphere' || p.mat === 'stone'),
  ...flame(0, 0.16, 0, 1.5, 3),
  ...at(flame(0, 0, 0, 1.0, 7), [0.3, 0.12, 0.16], 30),
  ...at(flame(0, 0, 0, 0.86, 9), [-0.32, 0.12, 0.1], -24),
  ...at(flame(0, 0, 0, 0.6, 4), [0.02, 0.12, 0.36], 0),
  ...Array.from({ length: 9 }, (_q, i): P => ({ shape: 'crystal', bone: B, r: 0.02, h: 0.055, sides: 4, pos: [(hash(i + 20) - 0.5) * 0.9, 1.0 + hash(i + 30) * 1.1, (hash(i + 40) - 0.5) * 0.6], color: RK.gold, emissive: 1, mat: 'foliage' })),
];
/** Cottage of salvaged stone and timber under the curtain wall: lit window, crooked door, smoke hole. Front +Z. */
export const hovel = (v: number): P[] => {
  const w = 1.15 + (v % 2) * 0.2;
  const h = 1.35 + (v % 3) * 0.12;
  const s = 5000 + v * 77;
  const col = [0x5c4638, RK.slate, 0x55493c, 0x4d5a4a][v % 4] as number;
  const front = 0.72;
  const out: P[] = [
    ...wall(-w, w, front, -0.2, [2, 2], { seed: s, thick: 0.34, bond: 0.56 }),
    { shape: 'box', bone: B, size: [w * 2 - 0.06, h - 0.4, 0.2], pos: [0, 0.4 + h / 2 - 0.2, front], color: 0xb3a68f, shade: 0.92, mat: 'cloth' },
    { shape: 'box', bone: B, size: [0.2, h + 0.3, 1.7], pos: [-w + 0.08, h / 2 - 0.1, -0.1], color: 0xa39782, shade: 0.8, mat: 'cloth' },
    { shape: 'box', bone: B, size: [0.2, h + 0.3, 1.7], pos: [w - 0.08, h / 2 - 0.1, -0.1], color: 0xa39782, shade: 0.8, mat: 'cloth' },
    beam([-w, 0.36, front + 0.1], [-w + 0.02, h + 0.02, front + 0.1], 0.06, s),
    beam([w, 0.36, front + 0.1], [w - 0.02, h + 0.02, front + 0.1], 0.06, s + 1),
    beam([-w - 0.1, h, front + 0.1], [w + 0.1, h, front + 0.1], 0.07, s + 2),
    beam([-w, 0.44, front + 0.1], [-w * 0.4, h, front + 0.1], 0.045, s + 3),
    beam([w, 0.44, front + 0.1], [w * 0.42, h, front + 0.1], 0.045, s + 4),
  ];
  const door = v % 2 ? -0.45 : 0.42;
  out.push(...boards(3, 0.19, 0.06, 1.12, [door, 0.42, front + 0.16], [90, 0, 0], s + 5, RK.woodDark), { shape: 'box', bone: B, size: [0.05, 0.05, 0.05], pos: [door + 0.2, 0.42, front + 0.22], color: RK.gilt, mat: 'metal' });
  const wx = -door;
  out.push({ shape: 'box', bone: B, size: [0.4, 0.42, 0.04], pos: [wx, h * 0.62, front + 0.11], color: RK.gold, emissive: 1 }, { shape: 'box', bone: B, size: [0.04, 0.44, 0.07], pos: [wx, h * 0.62, front + 0.12], color: RK.woodDark, mat: 'wood' }, { shape: 'box', bone: B, size: [0.42, 0.04, 0.07], pos: [wx, h * 0.62, front + 0.12], color: RK.woodDark, mat: 'wood' }, { shape: 'box', bone: B, size: [0.52, 0.06, 0.14], pos: [wx, h * 0.62 - 0.25, front + 0.14], color: RK.wood, mat: 'wood' });
  // steep lean-to or ridge roof, sagging
  if (v % 2) {
    out.push(...at(roof(w * 2 + 0.4, 1.2, 0.78, [0, h + 0.86, -0.1], 0, { seed: s + 20, rows: 4, color: col, w: 0.34, mat: v === 1 ? 'stone' : 'wood', holes: 0.04 }), [0, 0, 0]), ...roof(w * 2 + 0.4, 1.0, 0.8, [0, h + 0.86, -0.1], 180, { seed: s + 60, rows: 3, color: col, w: 0.4, mat: v === 1 ? 'stone' : 'wood' }), beam([-w - 0.24, h + 0.88, -0.1], [w + 0.24, h + 0.84, -0.1], 0.06, s + 6));
  } else {
    // gable towards the ward
    const r = h + w * 0.92;
    for (const q of [-1, 1]) out.push(...roof(1.9, w + 0.28, r - h + 0.2, [0, r + 0.06, -0.05], q * 90, { seed: s + 20 + q, rows: 4, color: col, w: 0.36, mat: v === 0 ? 'wood' : 'stone', holes: 0.05 }));
    out.push({ shape: 'extrude', bone: B, outline: [[-w + 0.06, h], [w - 0.06, h], [0, r - 0.04]], depth: 0.16, pos: [0, 0, front], color: 0xb3a68f, shade: 0.86, mat: 'cloth', smooth: 0 }, beam([-w - 0.2, h - 0.1, front + 0.14], [0, r + 0.06, front + 0.14], 0.055, s + 7), beam([w + 0.2, h - 0.1, front + 0.14], [0, r + 0.06, front + 0.14], 0.055, s + 8), beam([0, h, front + 0.12], [0, r - 0.05, front + 0.12], 0.045, s + 9));
  }
  // chimney with a glowing throat
  const cx = v % 2 ? w * 0.5 : -w * 0.55;
  out.push(block(0.4, 0.9, 0.4, cx, h + 0.3, -0.5, s + 30, { clean: true }), block(0.5, 0.12, 0.5, cx, h + 1.2, -0.5, s + 31, { tone: RK.stoneDark, clean: true }), { shape: 'box', bone: B, size: [0.2, 0.02, 0.2], pos: [cx, h + 1.33, -0.5], color: 0xb8431c, emissive: 1 });
  // doorstep, a pot of herbs, sometimes washing on the eave
  out.push(block(0.7, 0.14, 0.4, door, -0.06, front + 0.4, s + 32, { clean: true }), ...at(crownParts({ seed: v + 3, c: [0, 0.34, 0], r: [0.16, 0.14, 0.16], leaves: 8, size: 0.18 }, 0x7c8a52, 0x39463a), [wx, 0, front + 0.34]), { shape: 'lathe', bone: B, profile: [[0.1, 0], [0.14, 0.2], [0.12, 0.2]], sides: 9, pos: [wx, 0, front + 0.34], color: 0xa3603f, mat: 'stone', gloss: 0.055 });
  return out;
};
