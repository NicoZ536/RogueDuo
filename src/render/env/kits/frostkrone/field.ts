/** Things that stand in the snow: drifts, rocks, pines, people who did not arrive, what they left behind. */
import { FK } from './palette';
import { B, CLEAN, SNOW, bar, box, cut, fringe, hash, icicle, plate, shard, snow } from './shapes';
import { POSES, frozen } from './figures';
import { cap, mound, rock, strata } from './nature';
import type { P, V3 } from './shapes';

/** Snow the wind has laid down: a long back, a crest, a hollow side; crumbs that slid off it. */
export const drift = (v: number): P[] => [mound(1.5, 0.95, 0.36 + hash(v) * 0.1, v * 5 + 1, { lee: 1 }), ...(v % 2 ? [mound(0.5, 0.3, 0.12, v + 9, { pos: [1.15 * (v % 4 < 2 ? 1 : -1), 0, 0.72] })] : [])];

/** Rock of the pass: layered, split, white on every step. */
export const frostRock = (v: number): P[] => {
  const s = v % 2 ? 1 : -1;
  const h = 1.15 + hash(v) * 0.6;
  const out: P[] = [
    ...strata(1.7, 1.25, h, v * 7 + 1, 3),
    ...strata(0.95, 0.8, 0.5 + hash(v + 2) * 0.3, v * 7 + 4, 1).map((p): P => ({ ...p, pos: [(p.pos?.[0] ?? 0) + 0.95 * s, p.pos?.[1] ?? 0, (p.pos?.[2] ?? 0) + 0.32] }) as P),
    rock([-0.95 * s, 0.1, 0.36], [0.32, 0.3, 0.28], v + 6, FK.rockLight, { clean: true }), rock([-0.6 * s, 0.04, 0.72], [0.18, 0.16, 0.16], v + 7, FK.rock, { clean: true }),
    mound(1.5, 1.1, 0.2, v + 12, { pos: [-0.2 * s, 0, -0.1] }),
  ];
  if (v % 3 === 0) out.push(...fringe(0.05, 0.6, h * 0.55, 0.6, 3, 0.4, v, 0.045));
  return out;
};
export const stones = (v: number): P[] => [0, 1, 2, 3].map((i): P => rock([(hash(v + i * 3) - 0.5) * 1.2, 0.04, (hash(v + i * 7) - 0.5) * 0.8], [0.13 + hash(v + i) * 0.2, 0.1 + hash(v + i * 5) * 0.13, 0.12 + hash(v + i * 2) * 0.15], v * 3 + i, i % 2 ? FK.rockDark : FK.rock));

/** Turn every triangle around: the branches below are listed clockwise. */
const outward = (t: readonly number[]): number[] => {
  const out: number[] = [];
  for (let i = 0; i < t.length; i += 9) out.push(...t.slice(i, i + 3), ...t.slice(i + 6, i + 9), ...t.slice(i + 3, i + 6));
  return out;
};
/** Pine that froze upright: whorls of drooping wedges, dark below, white above, no needle moves. */
export const pine = (v: number): P[] => {
  const h = 4.3 + hash(v) * 0.6;
  const lean = (hash(v + 3) - 0.5) * 0.5;
  const out: P[] = [
    { shape: 'loft', bone: B, sides: 6, subdiv: 0, path: [[0, -0.1, 0, 0.22], [lean * 0.4, h * 0.5, 0, 0.13], [lean, h, 0, 0.03]], color: FK.woodDark, mat: 'bark' },
    mound(0.95, 0.85, 0.2, v + 2),
  ];
  const tiers = 7;
  const tris: number[] = [];
  const tint: number[] = [];
  const white: number[] = [];
  for (let t = 0; t < tiers; t++) {
    const u = t / (tiers - 1);
    const y = 1.05 + u * (h - 1.6);
    const R = (1.05 - u * 0.84) * (0.9 + hash(v * 3 + t) * 0.2);
    const n = t < 4 ? 6 : 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + t * 0.62 + v;
      const c = Math.cos(a);
      const q = Math.sin(a);
      const len = R * (0.78 + hash(v * 7 + t * 5 + i) * 0.34);
      const w = 0.2 + len * 0.27;
      const drop = 0.34 + len * 0.42;
      const cx = lean * (y / h);
      const P0 = (r: number, yy: number, side: number): V3 => [cx + c * r - q * side, yy, q * r + c * side];
      const root = P0(0.04, y + 0.34, 0);
      const l = P0(len * 0.55, y - drop * 0.3, w);
      const r = P0(len * 0.55, y - drop * 0.3, -w);
      const tip = P0(len, y - drop, 0);
      const ridge = P0(len * 0.52, y + 0.12 - drop * 0.12, 0);
      const under = P0(len * 0.35, y - drop * 0.55, 0);
      // dark wedge below, a cap of rime on its ridge
      tris.push(...root, ...ridge, ...l, ...ridge, ...tip, ...l, ...root, ...r, ...ridge, ...ridge, ...r, ...tip, ...l, ...tip, ...under, ...tip, ...r, ...under, ...under, ...r, ...root, ...l, ...under, ...root);
      tint.push(1.05, 1.0, 0.86, 0.82, 0.6, 0.6, 0.55, 0.55);
      const up = (p: V3, d = 0.05): V3 => [p[0], p[1] + d, p[2]];
      const mid = (p: V3, z: V3, k: number): V3 => [p[0] + (z[0] - p[0]) * k, p[1] + (z[1] - p[1]) * k, p[2] + (z[2] - p[2]) * k];
      const wl = up(mid(ridge, l, 0.7), 0.035);
      const wr = up(mid(ridge, r, 0.55), 0.035);
      const wt = up(mid(ridge, tip, 0.82), 0.04);
      white.push(...up(root), ...up(ridge), ...wl, ...up(ridge), ...wt, ...wl, ...up(root), ...wr, ...up(ridge), ...up(ridge), ...wr, ...wt);
      if (t < 4 && (i + t) % 3 === 0) out.push(icicle([tip[0], tip[1] + 0.05, tip[2]], 0.3 + hash(v + i) * 0.2, 0.035));
    }
  }
  out.push(
    { shape: 'tris', bone: B, tris: outward(tris), tint, color: 0x4a6672, mat: 'stone', gloss: CLEAN, smooth: 0 },
    { shape: 'tris', bone: B, tris: outward(white), color: FK.snow, mat: SNOW, gloss: 0, smooth: 30 },
    shard([lean, h - 0.25, 0], [lean * 1.15, h + 0.4, 0], 0.08, FK.iceLight),
  );
  return out;
};

export const frozenFigure = (v: number): P[] => frozen(POSES[v % 6] as (typeof POSES)[number], v * 7 + 1);
/** Files of people beyond the room, seen from far: only shape, no detail. */
export const processionFar = (v: number): P[] => [0, 1, 2].flatMap((i): P[] => {
  const x = -0.95 + i * 0.95 + (hash(v + i) - 0.5) * 0.3;
  const z = (hash(v * 3 + i) - 0.5) * 0.5;
  const h = 1.45 + hash(v * 5 + i) * 0.3;
  return [
    { shape: 'loft', bone: B, sides: 6, subdiv: 0, path: [[x, -0.05, z, 0.3, 0.26], [x, h * 0.72, z, 0.2, 0.16], [x, h * 0.86, z, 0.07]], color: FK.frozenDark, mat: 'cloth' },
    { shape: 'sphere', bone: B, r: 0.13, detail: 0, pos: [x, h * 0.94, z + 0.03], color: FK.frozenDark, mat: 'cloth' },
    snow([x, h * 0.79, z], [0.24, 0.08, 0.16], v + i, { detail: 0 }),
  ];
});

/** Freight sled that broke its runner; two crates still belong to somebody. */
export const sled = (v: number): P[] => {
  const w = { mat: 'wood' as const };
  const s = v % 2 ? 1 : -1;
  const runner = (z: number, y: number): P => ({ shape: 'loft', bone: B, sides: 5, subdiv: 1, power: 4, path: [[-1.2, y + 0.06, z, 0.05, 0.06], [0.5, y + 0.08, z, 0.05, 0.06], [1.05, y + 0.2, z, 0.05, 0.05], [1.32, y + 0.62, z, 0.04, 0.04]], color: FK.woodDark, mat: 'wood' });
  return [
    runner(0.42 * s, 0),
    { ...runner(-0.42 * s, -0.12), rot: [0, 6 * s, -7] } as P,
    ...[-0.95, -0.5, -0.05, 0.4].map((x, i): P => box([0.34, 0.06, 1.05], [x, 0.34 + (hash(v + i) - 0.5) * 0.05, 0], i % 2 ? FK.wood : 0x6a5a4e, { ...w, rot: [7 * s, (hash(v * 3 + i) - 0.5) * 9, 0] })),
    box([0.3, 0.05, 0.7], [0.92, 0.16, 0.5 * s], FK.wood, { ...w, rot: [0, 40, 12] }),
    ...[-0.8, 0.2].flatMap((x) => [-0.42, 0.42].map((z): P => bar([x, 0.08, z], [x, 0.36, z], 0.035, FK.woodDark, w))),
    box([0.66, 0.52, 0.56], [-0.58, 0.64, -0.14 * s], 0x6b5a4d, { ...w, rot: [6 * s, 8, 0] }),
    ...[-0.24, 0.24].map((x): P => box([0.06, 0.55, 0.59], [-0.58 + x, 0.64, -0.14 * s], FK.steel, { rot: [6 * s, 8, 0] })),
    box([0.5, 0.42, 0.46], [0.62, 0.22, -0.86 * s], 0x6b5a4d, { ...w, rot: [14, 32 * s, 9] }),
    bar([-1.1, 0.4, 0.3 * s], [-1.75, 0.03, 0.62 * s], 0.03, FK.woodDark, w),
    cap([0.6, 0.13, 0.5], [-0.58, 0.88, -0.14 * s], v + 1, [6 * s, 8, 0]), cap([0.5, 0.1, 0.62], [0.14, 0.36, 0.12 * s], v + 2, [7 * s, 0, 0]), cap([0.44, 0.1, 0.38], [0.62, 0.41, -0.86 * s], v + 3, [14, 32 * s, 9]),
    mound(1.5, 0.6, 0.3, v + 4, { pos: [-0.3, 0, -0.55 * s] }), mound(0.8, 0.5, 0.2, v + 5, { pos: [0.9, 0, 0.45 * s] }),
    ...fringe(-0.95, 0.35, 0.3, 0.54, 5, 0.26, v, 0.026),
  ];
};

/** Rib arches and vertebrae of a wyrm, half sunk. */
export const wyrmBones = (v: number): P[] => {
  const out: P[] = [];
  const s = v % 2 ? 1 : -1;
  for (let i = 0; i < 5; i++) {
    const x = -1.5 + i * 0.72;
    const k = 1 - Math.abs(i - 1.6) * 0.16;
    const H = 2.5 * k;
    for (const d of [-1, 1]) {
      const broken = (i === 3 && d === s) || (i === 0 && d === -s);
      const pts: [number, number, number, number, number?][] = [[x, 0.42 * k, 0, 0.13, 0.16], [x + 0.05, H * 0.5, d * 0.95 * k, 0.12, 0.08], [x + 0.12, H * 0.92, d * 1.0 * k, 0.1, 0.06], [x + 0.2, H * 1.08, d * 0.42 * k, 0.02]];
      out.push({ shape: 'loft', bone: B, sides: 5, subdiv: 2, path: broken ? pts.slice(0, 2).concat([[x + 0.08, H * 0.6, d * 1.0 * k, 0.09, 0.05]]) : pts, capEnd: broken ? 'flat' : 'round', color: i % 2 ? FK.bone : 0xb4b8b0, mat: 'bone' });
      if (!broken && i % 2 === 0) out.push(...[0.35, 0.6].map((u): P => icicle([x + 0.1, H * (0.6 + u * 0.4), d * 0.98 * k], 0.34, 0.03)));
    }
    out.push({ shape: 'rbox', bone: B, segs: 1, size: [0.5, 0.36, 0.42], round: 0.5, pos: [x, 0.3, 0], rot: [0, 0, (hash(v + i) - 0.5) * 14], color: FK.bone, mat: 'bone' }, shard([x, 0.4, 0], [x - 0.14, 0.9 * k, 0], 0.09, 0xb4b8b0, { mat: 'bone' }));
    out.push(snow([x, 0.5, 0.02], [0.2, 0.06, 0.18], v + i, { detail: 0 }));
  }
  out.push(mound(2.5, 1.05, 0.34, v + 3, { pos: [-0.2, 0, 0] }), mound(0.9, 0.6, 0.24, v + 8, { pos: [1.5, 0, 0.6 * s] }));
  return out;
};

export const bedroll = (v: number): P[] => [
  { shape: 'rbox', bone: B, segs: 1, size: [1.75, 0.13, 0.72], round: 0.7, pos: [0, 0.06, 0], noise: [0.03, 2.4, v], color: FK.felt, mat: 'cloth' },
  // turned back, as if somebody were only fetching wood
  { shape: 'rbox', bone: B, segs: 1, size: [0.9, 0.07, 0.68], round: 0.7, pos: [0.42, 0.165, 0.05], rot: [0, 7, 2], noise: [0.025, 3, v + 2], color: 0x969ca1, mat: 'cloth' },
  { shape: 'loft', bone: B, sides: 7, subdiv: 1, path: [[-0.06, 0.18, -0.34, 0.06], [-0.05, 0.19, 0, 0.075], [-0.02, 0.18, 0.38, 0.06]], color: FK.felt, mat: 'cloth' },
  { shape: 'loft', bone: B, sides: 8, subdiv: 1, path: [[-0.78, 0.17, -0.28, 0.09], [-0.78, 0.18, 0, 0.12], [-0.78, 0.17, 0.28, 0.09]], color: 0x8e8478, mat: 'cloth' },
  snow([0.75, 0.12, -0.24], [0.34, 0.08, 0.2], v + 1, { detail: 0 }), snow([0, 0, 0.44], [0.9, 0.06, 0.15], v + 4, { detail: 0 }), snow([0.9, 0.02, 0.1], [0.24, 0.08, 0.36], v + 5, { detail: 0 }),
];
export const campfireOut = (v: number): P[] => [
  ...Array.from({ length: 9 }, (_, i): P => rock([Math.cos(i * 0.698 + v) * 0.45, 0.06, Math.sin(i * 0.698 + v) * 0.45], [0.13 + hash(v + i) * 0.05, 0.12, 0.11], v + i, i % 2 ? FK.rock : FK.rockLight)),
  ...[0, 1, 2, 3].map((i): P => bar([Math.cos(i * 1.6 + v) * 0.3, 0.06, Math.sin(i * 1.6 + v) * 0.3], [Math.cos(i * 1.6 + v + 2.7) * 0.12, 0.2, Math.sin(i * 1.6 + v + 2.7) * 0.12], 0.05, FK.coal, { mat: 'wood', r1: 0.03 })),
  { shape: 'cyl', bone: B, r: 0.36, h: 0.05, sides: 9, pos: [0, 0.02, 0], color: 0x3a3c45, mat: 'stone', gloss: CLEAN },
  snow([-0.08, 0.07, 0.04], [0.26, 0.08, 0.22], v + 2, { detail: 0 }), snow([0.3, 0.1, -0.26], [0.2, 0.09, 0.15], v + 3, { detail: 0 }),
];

/** Lantern on a staff, carried in the procession and set into the snow. */
export const lanternStaff = (lit: boolean) => (v: number): P[] => {
  const s = v % 2 ? 1 : -1;
  const x = 0.24 * s;
  return [
    bar([-0.04 * s, -0.05, 0], [0, 1.78, 0], 0.032, FK.woodDark, { mat: 'wood', r1: 0.024 }),
    { shape: 'loft', bone: B, sides: 5, subdiv: 2, path: [[0, 1.66, 0, 0.022], [0.06 * s, 1.84, 0, 0.022], [x, 1.8, 0, 0.018], [x, 1.7, 0, 0.012]], color: FK.steel, mat: 'metal' },
    { shape: 'lathe', bone: B, sides: 4, smooth: 0, profile: [[0.03, 1.72], [0.15, 1.62], [0.13, 1.59]], pos: [x, 0, 0], color: FK.steelDark, mat: 'metal' },
    { shape: 'lathe', bone: B, sides: 4, smooth: 0, profile: [[0.09, 1.25], [0.12, 1.59]], pos: [x, 0, 0], color: lit ? FK.fire : 0x7f97a6, emissive: lit ? 1 : undefined, mat: 'crystal', gloss: 0.4 },
    { shape: 'lathe', bone: B, sides: 4, smooth: 0, profile: [[0.03, 1.18], [0.12, 1.22], [0.11, 1.27]], pos: [x, 0, 0], color: FK.steelDark, mat: 'metal' },
    ...[0, 1, 2, 3].map((i): P => bar([x + Math.sin(i * 1.571) * 0.095, 1.24, Math.cos(i * 1.571) * 0.095], [x + Math.sin(i * 1.571) * 0.125, 1.6, Math.cos(i * 1.571) * 0.125], 0.013, FK.steelDark, { sides: 4 })),
    snow([x, 1.68, 0], [0.13, 0.05, 0.12], v + 1, { detail: 0 }), mound(0.36, 0.32, 0.12, v + 2),
    ...(lit ? [] : [icicle([x - 0.05, 1.2, 0.05], 0.24, 0.02), icicle([x + 0.05, 1.2, -0.03], 0.15, 0.016)]),
  ];
};

/** Empty bier: dark wood, steel feet, one folded cloth. */
export const bier = (v: number): P[] => [
  ...[-0.92, 0.92].flatMap((x) => [-0.3, 0.3].map((z): P => bar([x, 0, z], [x * 0.96, 0.62, z], 0.05, FK.steel, { sides: 6 }))),
  ...[-0.34, 0.34].map((z): P => box([2.5, 0.09, 0.08], [0, 0.62, z], FK.woodDark, { mat: 'wood' })),
  ...Array.from({ length: 7 }, (_, i): P => box([0.24, 0.045, 0.7], [-0.87 + i * 0.29, 0.66, 0], i % 2 ? FK.wood : 0x6a5a4e, { mat: 'wood', rot: [0, (hash(v + i) - 0.5) * 4, 0] })),
  ...[-0.55, 0.55].map((x): P => box([0.07, 0.03, 0.76], [x, 0.69, 0], FK.steelLight)),
  ...[0, 1, 2].map((i): P => ({ shape: 'rbox', bone: B, segs: 0, size: [0.46 - i * 0.03, 0.05, 0.4 - i * 0.03], round: 0.4, pos: [-0.62, 0.71 + i * 0.045, 0.02], rot: [0, 6 + i * 3, 0], color: i === 1 ? 0xb9c4cc : 0xd2dbe0, mat: 'cloth' })),
  snow([0.72, 0.69, -0.1], [0.34, 0.05, 0.24], v + 1, { detail: 0 }),
  ...fringe(-0.9, 0.9, 0.58, 0.38, 6, 0.22, v, 0.022),
];

/** Three halberds in a rack, one sheet of ice over all of them. */
export const weaponRack = (v: number): P[] => {
  const head: [number, number][] = [[-0.03, 0], [0.24, 0.05], [0.3, 0.42], [0.05, 0.32], [0, 0.78], [-0.05, 0.32], [-0.2, 0.36], [-0.12, 0.16]];
  return [
    ...[-0.85, 0.85].map((x): P => bar([x, 0, 0.05], [x, 1.42, -0.12], 0.06, FK.woodDark, { mat: 'wood', sides: 6 })),
    ...[0.42, 1.32].map((y): P => box([1.9, 0.11, 0.12], [0, y, y > 1 ? -0.1 : 0.0], FK.wood, { mat: 'wood' })),
    ...[-0.52, 0, 0.52].flatMap((x, i): P[] => [bar([x, 0.03, 0.18], [x + (i - 1) * 0.05, 2.05, -0.12], 0.028, FK.steelDark), plate(head, 0.03, [x + (i - 1) * 0.05, 1.98, -0.12], FK.steelEdge, { rot: [-7, i % 2 ? 180 : 0, 0] })]),
    // the ice ran down over it and stayed
    shard([-0.66, -0.05, 0.22], [-0.5, 1.5, 0.05], 0.2, FK.ice, { sides: 6 }), shard([-0.12, -0.05, 0.26], [0.1, 1.15, 0.1], 0.24, FK.iceDeep, { sides: 6 }), shard([0.5, -0.05, 0.24], [0.62, 1.7, 0.0], 0.19, FK.iceLight, { sides: 6 }), shard([0.9, -0.05, 0.14], [0.98, 0.7, 0.1], 0.16, FK.ice),
    ...fringe(-0.85, 0.85, 1.26, -0.02, 7, 0.5, v, 0.04),
    cap([1.8, 0.09, 0.17], [0, 1.37, -0.1], v + 1), mound(1.25, 0.55, 0.16, v + 2, { pos: [0, 0, 0.1] }),
  ];
};

/** Cairn with a frayed pennant for the plateau. */
export const cairn = (v: number): P[] => [
  ...[0, 1, 2, 3, 4].map((i): P => cut([0.72 - i * 0.12, 0.24, 0.6 - i * 0.1], [(hash(v + i) - 0.5) * 0.12, i * 0.22, (hash(v * 3 + i) - 0.5) * 0.1], v + i, { color: i % 2 ? FK.rock : FK.rockLight, rot: [0, i * 37, 0], round: 0.4 })),
  snow([0, 1.12, 0], [0.2, 0.07, 0.18], v + 1, { detail: 0 }), mound(0.8, 0.7, 0.15, v + 2),
];
