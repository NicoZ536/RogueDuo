/**
 * Props of the forgotten desert (docs/regions/vergessene_wueste.md, "Props"). Ids are the PropDef visuals. This was a
 * city of libraries: everything here once carried writing, and every place where a word should be is empty. Stone is
 * wind-polished sandstone in soft strata, machinery is dull brass, and turquoise means that something still counts.
 */
import { tine, tufts } from '../../../models/anatomy';
import { radial } from '../../../models/compose';
import type { Vec3Tuple } from '../../../models/types';
import type { GroundInfo } from '../../ink/inkEnvironment';
import { registerPropVisual } from '../../props';
import type { StaticVisualDef } from '../../props';
import { at, beam, pair, sheet } from '../shared/build';
import { B, archRing, hash, seq, stone } from '../versunkenes_reich/stone';
import type { P } from '../versunkenes_reich/stone';
import { VW } from './palette';
import { atRot, blank, drift, gear, scroll, volumes } from './pieces';

const TEAL = VW.teal;

// ── stone ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Drum of a wind-worn column: softly fluted, waisted by the sand near its foot. */
const shaft = (h: number, r: number, y0: number): P => ({ shape: 'lathe', bone: B, profile: [[r * 1.02, y0], [r * 0.93, y0 + h * 0.1], [r * 0.86, y0 + h * 0.2], [r * 0.95, y0 + h * 0.34], [r * 0.98, y0 + h * 0.6], [r * 0.88, y0 + h]], sides: 26, lobes: 13, lobeDepth: -0.07, lobeFade: 0.2, color: VW.stoneLight, mat: 'stone', smooth: 40 });

function pillar(v: number): P[] {
  const r = 0.62;
  const out: P[] = [
    stone([r * 2.9, 0.26, r * 2.9], [0, 0.1, 0], v + 1, { color: VW.stoneDark, round: 0.25 }),
    { shape: 'lathe', bone: B, profile: [[r * 1.34, 0.22], [r * 1.4, 0.32], [r * 1.2, 0.42], [r * 1.05, 0.5]], sides: 20, color: VW.stoneMid, mat: 'stone' },
    shaft(3.0, r, 0.48),
    // strata: two bands of darker rock run through every column of the city
    { shape: 'lathe', bone: B, profile: [[r * 0.985, 1.9], [r * 1.005, 1.94], [r * 1.0, 2.08], [r * 0.98, 2.12]], sides: 26, lobes: 13, lobeDepth: -0.06, color: VW.band, mat: 'stone', smooth: 40 },
    // capital: open book, spread to four sides
    { shape: 'lathe', bone: B, profile: [[r * 0.9, 3.42], [r * 1.04, 3.48], [r * 0.92, 3.54], [r * 0.98, 3.66], [r * 1.5, 3.98]], sides: 8, color: VW.stoneMid, mat: 'stone', smooth: 20 },
    // the capital is a rolled scroll: two volutes, the sheet between them, worn rings on top
    ...[1, -1].flatMap((k): P[] => [
      { shape: 'lathe', bone: B, profile: [[0.02, -r * 1.28], [0.15, -r * 1.3], [0.25, -r * 1.2], [0.21, -r * 0.7], [0.2, 0], [0.21, r * 0.7], [0.25, r * 1.2], [0.15, r * 1.3], [0.02, r * 1.28]], sides: 10, pos: [k * r * 1.16, 3.98, 0], rot: [90, 0, 0], color: VW.stoneLight, mat: 'stone', smooth: 30 },
      { shape: 'torus', bone: B, r: 0.15, tube: 0.022, segs: 12, sides: 3, pos: [k * r * 1.16, 3.98, r * 1.29], rot: [90, 0, 0], color: VW.stoneDark, mat: 'stone' },
    ]),
    stone([r * 2.1, 0.24, r * 2.3], [0, 4.0, 0], v + 4, { color: VW.stoneMid, round: 0.3 }),
    { shape: 'lathe', bone: B, profile: [[r * 0.98, 4.1], [r * 0.96, 4.2], [r * 0.74, 4.22], [r * 0.72, 4.15], [r * 0.4, 4.14], [r * 0.38, 4.2], [0.001, 4.2]], sides: 18, color: VW.stone, mat: 'stone', smooth: 20 },
    // what is left of the architrave: a splintered stump, sand in its lee
    { shape: 'sphere', bone: B, r: r * 0.62, detail: 1, squash: [1.1, 0.7, 0.72], pos: [v === 2 ? -0.22 : 0.2, 4.28, -0.18], rot: [10, 34 + v * 50, 8], noise: [0.12, 3.4, v + 6], color: VW.stoneDark, mat: 'stone', smooth: 12 },
    { ...drift(0, 0, 0.5, 0.4, 0.16, v + 8), pos: [-0.05, 4.18, 0.26] } as P,
    drift(0.5, 0.45, 0.95, 0.75, 0.3, v + 3),
  ];
  if (v === 1) out.push({ shape: 'torus', bone: B, r: r * 1.0, tube: 0.05, segs: 20, sides: 4, pos: [0, 2.9, 0], color: VW.brass, mat: 'metal' });
  return out;
}

function pillarBroken(v: number): P[] {
  const r = 0.62;
  const drum = (x: number, z: number, yaw: number, len: number, s: number): P => ({ shape: 'lathe', bone: B, profile: [[r * 0.16, -len / 2], [r * 0.92, -len / 2], [r * 0.97, 0], [r * 0.92, len / 2], [r * 0.16, len / 2 + 0.02]], sides: 22, lobes: 11, lobeDepth: -0.08, pos: [x, r * 0.62, z], rot: [90, yaw, s * 9], color: VW.stoneLight, shade: 0.94, mat: 'stone', smooth: 34 });
  return [
    stone([r * 2.9, 0.26, r * 2.9], [0, 0.08, 0], v + 1, { color: VW.stoneDark, round: 0.25, rot: [2, 0, -3] }),
    { shape: 'lathe', bone: B, profile: [[r * 1.34, 0.2], [r * 1.2, 0.36], [r * 1.02, 0.48], [r * 0.88, 0.76], [r * 0.93, 1.04], [r * 0.84, 1.14]], sides: 22, lobes: 11, lobeDepth: -0.08, lobeFade: 0, color: VW.stoneLight, mat: 'stone', smooth: 34 },
    { shape: 'sphere', bone: B, r: r * 0.86, detail: 1, squash: [1, 0.32, 1], pos: [0, 1.12, 0], rot: [18, 40 + v * 50, 14], noise: [0.09, 3.6, v + 2], color: VW.sandLight, mat: 'stone', smooth: 14 },
    drum(v === 1 ? -1.28 : 1.3, 0.3, 28 + v * 40, 0.9, 1),
    stone([0.42, 0.3, 0.36], [v === 1 ? 0.8 : -0.86, 0.1, 0.72], v + 9, { color: VW.stone, rot: [12, 40, 14] }),
    drift(v === 1 ? -0.9 : 0.9, -0.1, 1.3, 0.7, 0.34, v + 5),
    drift(-0.1, 0.66, 0.9, 0.5, 0.26, v + 7),
  ];
}

function obelisk(v: number): P[] {
  const w = 0.72;
  const lean: Vec3Tuple = [v === 1 ? 3 : -2, 14 + v * 24, v === 2 ? -6 : 3];
  const out: P[] = [
    stone([1.9, 0.34, 1.9], [0, 0.1, 0], v + 2, { color: VW.stoneDark, round: 0.2 }),
    stone([1.44, 0.3, 1.44], [0, 0.4, 0], v + 3, { color: VW.stoneMid, round: 0.2 }),
    { shape: 'rbox', bone: B, segs: 0, size: [w * 1.36, 3.5, w * 1.36], round: 0.09, taper: 0.7, pos: [0, 2.24, 0], color: VW.stoneLight, mat: 'stone', smooth: 20 },
    // polished band and gold cap
    { shape: 'rbox', bone: B, segs: 0, size: [w * 1.12, 0.12, w * 1.12], round: 0.3, pos: [0, 3.36, 0], color: VW.band, mat: 'stone', smooth: 20 },
    { shape: 'box', bone: B, size: [w * 0.98, 0.72, w * 0.98], taper: 0.03, pos: [0, 4.34, 0], color: v === 1 ? VW.stoneMid : VW.gold, mat: v === 1 ? 'stone' : 'metal' },
    // frames for a text on every face, empty
    ...[0, 90, 180, 270].flatMap((a) => atRot([...blank(0.54, 1.9, [0, 1.9, w * 0.6], [-3, 0, 0], VW.stone)], [0, 0, 0], [0, a, 0])),
  ];
  return [...atRot(out, [0, 0, 0], lean), drift(0.4, 0.7, 1.4, 0.8, 0.42, v + 3), drift(-0.8, -0.1, 0.8, 0.7, 0.3, v + 8)];
}

function signpost(v: number): P[] {
  const board = (y: number, a: number, l: number, s: number): P => ({ shape: 'extrude', bone: B, outline: [[-0.16, -0.13], [l, -0.13], [l + 0.17, 0], [l, 0.13], [-0.16, 0.13]], depth: 0.05, pos: [0, y, 0.0], rot: [0, a, s], color: VW.linen, shade: 0.94, mat: 'wood', smooth: 0 });
  return [
    { shape: 'loft', bone: B, path: [[0.05, -0.1, 0, 0.1], [0.02, 0.9, 0.02, 0.075], [-0.05, 2.15, 0, 0.06]], sides: 6, color: VW.wood, mat: 'wood' },
    { shape: 'cone', bone: B, r: 0.1, h: 0.14, sides: 6, pos: [-0.05, 2.13, 0], color: VW.brass, mat: 'metal' },
    board(1.9, -26 + v * 14, 0.66, 5), board(1.56, 168 - v * 20, 0.58, -6), board(1.2, 28 + v * 22, 0.5, 12 - v * 9),
    stone([0.4, 0.26, 0.34], [0.14, 0.06, 0.16], v + 3, { color: VW.stone, rot: [6, 20, 8] }), stone([0.3, 0.2, 0.28], [-0.18, 0.05, 0.1], v + 5, { color: VW.stoneDark, rot: [0, 50, -8] }),
    { shape: 'loft', bone: B, path: [[0.04, 1.02, 0.08, 0.022], [0.12, 0.7, 0.16, 0.05, 0.02], [0.06, 0.3, 0.2, 0.06, 0.02]], sides: 4, color: VW.cloth, mat: 'cloth' },
    drift(0.1, 0.1, 0.6, 0.5, 0.2, v + 2),
  ];
}

/** Loose crescent of sand, two metres long: windward ramp, a short slip face, both horns running out into the floor. */
function ridge(v: number): P[] {
  const n = 12;
  const t: number[] = [];
  const L = 0.8 + (v % 4) * 0.22;
  const row = (i: number): [number, number, number][] => {
    const u = (i / n - 0.5) * 2;
    const k = (1 - u * u) ** 1.4;
    const bow = u * u * 0.5 + Math.sin(u * 4 + v * 2) * 0.05;
    const h = 0.17 * k;
    return [[bow - 0.62 * k - 0.04, -0.012, u * L], [bow - 0.34 * k, h * 0.42, u * L], [bow - 0.08 * k, h * 0.96, u * L], [bow, h, u * L], [bow + 0.17 * k, h * 0.2, u * L], [bow + 0.26 * k + 0.02, -0.012, u * L]];
  };
  for (let i = 0; i < n; i++) {
    const a = row(i);
    const b = row(i + 1);
    for (let k = 0; k < 5; k++) t.push(...(a[k] as number[]), ...(b[k] as number[]), ...(b[k + 1] as number[]), ...(a[k] as number[]), ...(b[k + 1] as number[]), ...(a[k + 1] as number[]));
  }
  return [{ shape: 'tris', bone: B, tris: t, color: VW.sand, mat: 'stone', smooth: 70, rot: [0, 24 + v * 9, 0] }];
}

function roofBuried(v: number): P[] {
  const slab: P[] = [
    { shape: 'rbox', bone: B, segs: 0, size: [3.7, 0.9, 3.5], round: 0.06, pos: [0, -0.1, 0], color: VW.stone, mat: 'stone', smooth: 20 },
    // roof terrace: laid tiles, a parapet with merlons, a hatch that stands open
    ...Array.from({ length: 12 }, (_, i): P => stone([1.02, 0.08, 0.98], [-1.2 + (i % 3) * 1.12, 0.38, -1.36 + Math.floor(i / 3) * 0.98], v * 7 + i, { color: i % 4 === 1 ? VW.stoneMid : VW.stoneLight, round: 0.2 })),
    ...pair(stone([0.34, 0.5, 3.7], [1.84, 0.56, 0], v + 40, { color: VW.stoneMid, round: 0.12 })),
    stone([3.9, 0.5, 0.34], [0, 0.56, -1.76], v + 41, { color: VW.stoneMid, round: 0.12 }),
    ...[-1.3, -0.45, 0.4, 1.25].map((x, i): P => stone([0.5, 0.34, 0.42], [x, 0.94, -1.76], v + 50 + i, { color: VW.stoneLight, round: 0.16 })),
    ...[-0.8, 0.2, 1.2].map((z, i): P => stone([0.42, 0.34, 0.5], [-1.84, 0.94, z], v + 60 + i, { color: VW.stoneLight, round: 0.16 })),
    { shape: 'box', bone: B, size: [0.9, 0.12, 0.9], pos: [0.5, 0.43, 0.3], color: VW.woodDark, mat: 'wood' },
    { shape: 'box', bone: B, size: [0.7, 0.02, 0.7], pos: [0.5, 0.5, 0.3], color: VW.black, mat: 'cloth' },
    { shape: 'box', bone: B, size: [0.86, 0.07, 0.9], pos: [1.05, 0.8, 0.3], rot: [0, 0, 74], color: VW.wood, mat: 'wood' },
  ];
  return [...atRot(slab, [0, 0.16, 0], [v === 1 ? 6 : -5, v * 30, v === 2 ? 8 : -9]), drift(-0.9, 1.3, 2.4, 1.2, 0.72, v + 3), drift(1.5, 0.9, 1.3, 1.6, 0.6, v + 6), drift(1.2, -1.4, 1.2, 0.9, 0.5, v + 9)];
}

/** Dome on a drum, gold ribs, one shell of it fallen in. */
export function dome(r: number, y: number, seed: number, gold = true): P[] {
  return [
    { shape: 'lathe', bone: B, profile: [[r * 1.02, y], [r * 1.12, y + r * 0.22], [r * 1.04, y + r * 0.6], [r * 0.74, y + r * 1.02], [r * 0.34, y + r * 1.3], [r * 0.06, y + r * 1.56]], sides: 16, subdiv: 1, lobes: 8, lobeDepth: 0.05, color: gold ? VW.gold : VW.stoneLight, mat: gold ? 'metal' : 'stone', smooth: 44 },
    ...radial({ shape: 'loft', bone: B, path: [[0, y + r * 0.02, r * 1.05, 0.05], [0, y + r * 0.24, r * 1.16, 0.05], [0, y + r * 0.62, r * 1.08, 0.045], [0, y + r * 1.04, r * 0.76, 0.04], [0, y + r * 1.32, r * 0.34, 0.035]], sides: 4, subdiv: 1, color: gold ? VW.brassDark : VW.stoneMid, mat: gold ? 'metal' : 'stone' }, 8, 0, { startDeg: seed * 11 }),
    { shape: 'lathe', bone: B, profile: [[0.1, y + r * 1.5], [0.05, y + r * 1.62], [0.12, y + r * 1.72], [0.03, y + r * 1.86], [0, y + r * 2.1]], sides: 7, color: VW.brassLight, mat: 'metal' },
  ];
}
function towerTop(v: number): P[] {
  const r = 1.22;
  const out: P[] = [
    { shape: 'lathe', bone: B, profile: [[r * 1.16, -0.4], [r * 1.12, 1.5], [r * 1.2, 1.58], [r * 1.22, 1.74], [r * 1.02, 1.8]], sides: 16, color: VW.stone, mat: 'stone', smooth: 30 },
    { shape: 'lathe', bone: B, profile: [[r * 1.02, 3.0], [r * 1.22, 3.1], [r * 1.24, 3.26], [r * 1.04, 3.32]], sides: 16, color: VW.stoneMid, mat: 'stone', smooth: 30 },
    { shape: 'cyl', bone: B, r: r * 0.7, h: 1.5, sides: 10, pos: [0, 2.4, 0], color: VW.black, mat: 'cloth' },
    // lantern storey: eight piers with arches between them
    ...radial(stone([0.3, 1.3, 0.3], [0, 0, 0], v + 1, { color: VW.stoneLight, round: 0.16 }), 8, r * 0.98, { y: 2.42, startDeg: 22 }),
    ...[0, 45, 90, 135, 180, 225, 270, 315].map((a): P => ({ ...archRing(0, 2.62, r * 0.9, 0.27, 0.14, 0.14, 3, v + a, VW.stoneMid), rot: [0, a, 0] }) as P),
    ...dome(r * 1.02, 3.3, v, v !== 1),
    ...Array.from({ length: 9 }, (_, i): P => stone([0.5, 0.26, 0.2], [Math.sin(i * 0.7 + v) * r * 1.12, 0.4 + (i % 3) * 0.36, Math.cos(i * 0.7 + v) * r * 1.12], v * 5 + i, { rot: [0, ((i * 0.7 + v) * 180) / Math.PI, 0], color: i % 2 === 0 ? VW.stoneLight : VW.stoneMid })),
  ];
  return [...atRot(out, [0, 0, 0], [v === 0 ? 5 : -4, v * 20, v === 2 ? -9 : 7]), drift(0.5, 1.2, 2.1, 1.1, 0.7, v + 2), drift(-1.5, 0.2, 1.1, 1.2, 0.5, v + 5)];
}

// ── library ────────────────────────────────────────────────────────────────────────────────────────────────

/** The top board of a shelf: lying stacks, a leaning row, a drift of sand; different on every variant. */
function shelfTop(v: number, y: number, w: number): P[] {
  const r = seq(v * 23 + 9);
  const cols = [VW.cloth, 0x6a4a34, VW.clothBlue, VW.paperDark, VW.woodLight];
  const e = (v % 2 === 0 ? -1 : 1) * w * 0.27;
  const out: P[] = [0, 1, 2].map((i): P => {
    const x = e + (r() - 0.5) * 0.5;
    const z = (r() - 0.5) * 0.2;
    const c = Math.cos(r() * 1.4 - 0.7);
    const q = Math.sqrt(1 - c * c) * (i === 1 ? -1 : 1);
    return sheet((a, b) => { const [p, o] = [(a - 0.5) * 0.34, (b - 0.5) * 0.42]; return [x + p * c - o * q, y + 0.012 + i * 0.012 + Math.max(0, a - 0.6) * 0.16, z + p * q + o * c]; }, 3, 1, i === 1 ? VW.paperDark : VW.paper, { shade: 0.98 });
  });
  for (const [x, n] of [[(v % 2 === 0 ? 1 : -1) * w * 0.3, 4], [(v % 2 === 0 ? 1 : -1) * w * 0.08, 2 + (v % 3)]] as const) for (let i = 0; i < n; i++) {
    const c = cols[Math.floor(r() * cols.length)] as number;
    const yaw = (r() - 0.5) * 46;
    const at: Vec3Tuple = [x + (r() - 0.5) * 0.05, y + 0.045 + i * 0.09, (r() - 0.5) * 0.12];
    out.push({ shape: 'box', bone: B, size: [0.4, 0.085, 0.3], pos: at, rot: [0, yaw, 0], color: c, mat: 'leather' }, { shape: 'box', bone: B, size: [0.37, 0.06, 0.305], pos: [at[0] + 0.02, at[1], at[2] + 0.004], rot: [0, yaw, 0], color: VW.paper, mat: 'cloth' });
    if (i === n - 1) out.push({ shape: 'box', bone: B, size: [0.05, 0.09, 0.305], pos: at, rot: [0, yaw, 0], color: VW.gold, mat: 'metal' });
  }
  out.push(...scroll(0.5, 0.07, [(v % 2 === 0 ? -1 : 1) * w * 0.1, y + 0.07, -0.12], [0, 24 + r() * 60, 0], v + 4));
  return out;
}

/** Shelf 2.4 × 0.8 × 3.2 m; empty but for a few volumes. The front looks to +Z, the back is closed. */
export function shelf(v: number, h = 3.2, w = 2.4, fill = 0.34): P[] {
  const d = 0.72;
  const out: P[] = [
    { shape: 'box', bone: B, size: [w - 0.1, h - 0.1, 0.06], pos: [0, h / 2, 0], color: VW.black, mat: 'wood' },
    ...pair({ shape: 'rbox', bone: B, segs: 0, size: [0.13, h, d], round: 0.18, pos: [w / 2 - 0.06, h / 2, 0], color: VW.wood, mat: 'wood', smooth: 20 }),
    { shape: 'rbox', bone: B, segs: 0, size: [0.09, h - 0.2, d - 0.06], round: 0.18, pos: [v % 2 === 0 ? 0.24 : -0.3, h / 2, 0], color: VW.wood, shade: 0.9, mat: 'wood', smooth: 20 },
    // plinth and cornice with a brass edge
    { shape: 'rbox', bone: B, segs: 0, size: [w + 0.1, 0.24, d + 0.12], round: 0.2, pos: [0, 0.12, 0], color: VW.woodDark, mat: 'wood', smooth: 20 },
    { shape: 'rbox', bone: B, segs: 0, size: [w + 0.2, 0.16, d + 0.2], round: 0.25, pos: [0, h, 0], color: VW.woodLight, mat: 'wood', smooth: 20 },
    // seen from above it is all top: a sunken panel, what nobody put back, sand in the corner
    { shape: 'box', bone: B, size: [w - 0.1, 0.02, d - 0.08], pos: [0, h + 0.082, 0], color: VW.woodDark, mat: 'wood' },
    ...shelfTop(v, h + 0.09, w),
    ...[1, -1].map((s): P => ({ shape: 'box', bone: B, size: [w + 0.12, 0.05, 0.03], pos: [0, h - 0.12, s * (d / 2 + 0.03)], color: VW.brassLight, mat: 'metal' })),
  ];
  const rows = Math.round((h - 0.3) / 0.56);
  for (let i = 0; i <= rows; i++) {
    const y = 0.26 + ((h - 0.36) * i) / rows;
    if (i > 0 && i < rows) out.push({ shape: 'box', bone: B, size: [w - 0.14, 0.055, d], pos: [0, y, 0], rot: [0, 0, hash(v * 13 + i) < 0.18 ? (hash(v + i) - 0.5) * 9 : 0], color: VW.woodLight, shade: 0.86 + hash(v * 3 + i) * 0.24, mat: 'wood' });
    if (i === rows) continue;
    for (const s of [1, -1]) if (hash(v * 31 + i * 7 + s) < fill * 1.9) {
      const a = -w / 2 + 0.16 + hash(v * 7 + i + s) * w * 0.5;
      out.push(...volumes(a, Math.min(w / 2 - 0.14, a + 0.25 + hash(v + i * 5) * 0.6), y + 0.03, s * 0.17, 0.42, v * 41 + i * 9 + s, 0.8, 0.24));
    }
  }
  return out;
}

/** The same shelf on a brass carriage with four wheels and a signal lamp. */
function shelfRail(v: number): P[] {
  const wheel = (x: number, z: number): P[] => atRot([
    { shape: 'torus', bone: B, r: 0.17, tube: 0.05, segs: 12, sides: 4, color: VW.brassLight, mat: 'metal' },
    { shape: 'cyl', bone: B, r: 0.14, h: 0.06, sides: 10, color: VW.brassDark, mat: 'metal' },
  ], [x, 0.17, z], [90, 0, 0]);
  return [
    ...atRot(shelf(v + 3, 2.86, 2.4, 0.46), [0, 0.36, 0], [0, 0, 0]),
    { shape: 'rbox', bone: B, segs: 0, size: [2.66, 0.2, 0.98], round: 0.25, pos: [0, 0.32, 0], color: VW.brass, mat: 'metal', smooth: 20 },
    ...wheel(0.92, 0.5), ...wheel(-0.92, 0.5), ...wheel(0.92, -0.5), ...wheel(-0.92, -0.5),
    ...pair({ shape: 'loft', bone: B, path: [[1.36, 0.3, 0.3, 0.04], [1.5, 0.3, 0.3, 0.05], [1.5, 0.3, -0.3, 0.05], [1.36, 0.3, -0.3, 0.04]], sides: 5, subdiv: 0, color: VW.brassDark, mat: 'metal' }),
    // signal lamp on both short sides, on a bent arm
    ...[1, -1].flatMap((s): P[] => [
      { shape: 'loft', bone: B, path: [[s * 1.3, 0.4, 0.42, 0.035], [s * 1.46, 0.9, 0.46, 0.03], [s * 1.42, 1.24, 0.46, 0.03]], sides: 5, color: VW.brass, mat: 'metal' },
      { shape: 'sphere', bone: B, r: 0.12, detail: 1, pos: [s * 1.42, 1.36, 0.46], color: TEAL, emissive: 0.9 },
      { shape: 'lathe', bone: B, profile: [[0.16, 1.44], [0.08, 1.52], [0, 1.6]], sides: 7, pos: [s * 1.42, 0, 0.46], color: VW.brassLight, mat: 'metal' },
    ]),
    // drive gear on the carriage
    ...gear(0.3, 10, 0.07, [0.1, 0.42, 0.54], [90, 0, 0], { spokes: 4 }),
  ];
}

function scrollHeap(v: number): P[] {
  const r = seq(v * 17 + 3);
  const out: P[] = [{ shape: 'sphere', bone: B, r: 1, detail: 1, squash: [0.6, 0.3, 0.52], pos: [0, 0.02, 0], noise: [0.1, 3, v], color: VW.paperDark, mat: 'cloth', smooth: 20 }];
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4 + v;
    const d = 0.56 * Math.sqrt((i + 0.4) / 13);
    out.push(...scroll(0.42 + r() * 0.28, 0.055 + r() * 0.03, [Math.cos(a) * d, 0.42 - d * 0.58 + r() * 0.04, Math.sin(a) * d], [(r() - 0.5) * 30, r() * 180, (r() - 0.5) * 36], v * 31 + i, i === 11 ? 0.7 : 0));
  }
  for (let i = 0; i < 4; i++) {
    const a = r() * 6.28;
    const x = Math.cos(a) * 0.74;
    const z = Math.sin(a) * 0.66;
    out.push(sheet((u, w) => [x + (u - 0.5) * 0.3, 0.03 + Math.sin(u * 4 + i) * 0.03 + w * 0.02, z + (w - 0.5) * 0.36], 3, 2, VW.paper, { shade: 1.04 }));
  }
  out.push(...atRot([{ shape: 'box', bone: B, size: [0.46, 0.09, 0.34], pos: [0, 0, 0], color: VW.cloth, mat: 'leather' }, { shape: 'box', bone: B, size: [0.43, 0.06, 0.36], pos: [0.01, 0, 0.01], color: VW.paper, mat: 'cloth' }], [-0.32, 0.34, 0.24], [8, 34, -12]));
  return out;
}

function urnBody(h: number, r: number, color: number, seed: number): P[] {
  return [
    { shape: 'lathe', bone: B, profile: [[r * 0.5, 0], [r * 0.56, h * 0.06], [r * 0.82, h * 0.26], [r, h * 0.5], [r * 0.9, h * 0.7], [r * 0.52, h * 0.84], [r * 0.6, h * 0.9]], sides: 12, color, shade: 0.94 + hash(seed) * 0.12, mat: 'stone' },
    { shape: 'torus', bone: B, r: r * 0.985, tube: r * 0.05, segs: 12, sides: 3, pos: [0, h * 0.44, 0], color: VW.band, mat: 'stone' },
    { shape: 'torus', bone: B, r: r * 0.97, tube: r * 0.05, segs: 12, sides: 3, pos: [0, h * 0.6, 0], color: VW.band, mat: 'stone' },
  ];
}
function urn(v: number): P[] {
  const r = [0.36, 0.32, 0.39][v % 3] as number;
  return [
    ...urnBody(0.82, r, VW.stone, v),
    { shape: 'lathe', bone: B, profile: [[r * 0.68, 0.74], [r * 0.72, 0.79], [r * 0.4, 0.88], [r * 0.1, 0.92], [r * 0.18, 0.98], [0, 1.02]], sides: 9, color: VW.gold, mat: 'metal' },
    ...pair({ shape: 'loft', bone: B, path: [[r * 0.6, 0.72, 0, 0.03], [r * 1.12, 0.72, 0, 0.035], [r * 1.14, 0.54, 0, 0.035], [r * 0.95, 0.46, 0, 0.03]], sides: 5, color: VW.stoneMid, mat: 'stone' }),
    // tag with nothing on it
    { shape: 'loft', bone: B, path: [[0.05, 0.66, r * 0.92, 0.01], [0.03, 0.5, r * 1.06, 0.012]], sides: 3, color: VW.cloth, mat: 'cloth' },
    { shape: 'box', bone: B, size: [0.14, 0.18, 0.02], pos: [0.03, 0.42, r * 1.08], rot: [4, 0, -8], color: VW.paper, mat: 'cloth' },
  ];
}
function broodUrn(v: number): P[] {
  const r = 0.46;
  return [
    ...urnBody(1.06, r, VW.stoneDark, v),
    { shape: 'torus', bone: B, r: r * 0.6, tube: 0.07, segs: 12, sides: 5, pos: [0, 0.96, 0], color: VW.stoneMid, mat: 'stone' },
    { shape: 'cyl', bone: B, r: r * 0.52, h: 0.04, sides: 10, pos: [0, 0.95, 0], color: TEAL, emissive: 0.75 },
    // cracks lit from inside
    ...[[0.2, 0.3], [-0.6, 0.5], [1.5, 0.26], [2.6, 0.4], [-1.7, 0.3]].map(([a, y], i): P => ({ shape: 'loft', bone: B, path: [0, 1, 2, 3].map((k) => { const q = (a as number) + (k % 2 === 0 ? 0.08 : -0.1); const yy = (y as number) + k * 0.12; const rr = r * (0.99 - Math.abs(yy - 0.52) * 0.42); return [Math.sin(q) * rr, yy, Math.cos(q) * rr, k === 0 || k === 3 ? 0.008 : 0.026, 0.02] as [number, number, number, number, number]; }), sides: 4, subdiv: 0, color: TEAL, emissive: 0.85, shade: i % 2 ? 0.9 : 1 })),
    // legs feel over the rim
    ...[20, 100, 190, 260, 320].map((a): P => ({ ...tine(B, [[0, 0.96, r * 0.4], [0, 1.16, r * 0.62], [0, 1.08, r * 0.98], [0, 0.9, r * 1.06]], 0.035, { color: VW.ink, sides: 4, subdiv: 0 }), rot: [0, a, 0] }) as P),
    drift(0.2, 0.3, 0.6, 0.5, 0.16, v + 2),
  ];
}

/** Hourglass on four brass columns; the turquoise sand still runs. */
function hourglass(v: number): P[] {
  return at(glassColumn(v), [0, 0, 0], v * 20, 0.86);
}
function glassColumn(v: number): P[] {
  const plate = (y: number, s: number): P[] => [
    { shape: 'lathe', bone: B, profile: [[0.84, y - 0.1 * s], [0.9, y - 0.05 * s], [0.84, y], [0.9, y + 0.04 * s], [0.78, y + 0.1 * s], [0, y + 0.11 * s]], sides: 18, color: VW.brass, mat: 'metal', smooth: 24 },
  ];
  return [
    stone([1.8, 0.2, 1.8], [0, 0.09, 0], v + 1, { color: VW.stoneDark, round: 0.2 }),
    ...plate(0.42, 1), ...plate(3.72, 1),
    { shape: 'lathe', bone: B, profile: [[0.5, 3.84], [0.36, 3.98], [0.16, 4.06], [0.1, 4.2], [0, 4.24]], sides: 14, color: VW.brassLight, mat: 'metal' },
    ...radial({ shape: 'lathe', bone: B, profile: [[0.09, 0], [0.12, 0.08], [0.06, 0.2], [0.075, 1.4], [0.11, 1.54], [0.11, 1.66], [0.075, 1.8], [0.06, 3.0], [0.12, 3.12], [0.09, 3.2]], sides: 5, color: VW.brassLight, mat: 'metal' }, 4, 0.76, { y: 0.5, startDeg: 45 }),
    // the bulbs are read from their sand and their drawn rims
    { shape: 'lathe', bone: B, profile: [[0.5, 0.58], [0.6, 0.8], [0.58, 1.2], [0.4, 1.62], [0.13, 1.98], [0.09, 2.08], [0.13, 2.18], [0.4, 2.56], [0.58, 2.98], [0.6, 3.36], [0.5, 3.58]], sides: 14, subdiv: 1, color: VW.glass, shade: 0.82, mat: 'crystal', gloss: 0.9 },
    { shape: 'lathe', bone: B, profile: [[0.56, 0.62], [0.645, 0.82], [0.62, 1.06], [0.5, 1.14]], sides: 14, color: TEAL, emissive: 0.62 },
    { shape: 'lathe', bone: B, profile: [[0.43, 2.52], [0.56, 2.72], [0.62, 2.94]], sides: 14, color: TEAL, emissive: 0.62 },
    { shape: 'torus', bone: B, r: 0.15, tube: 0.06, segs: 12, sides: 5, pos: [0, 2.08, 0], color: VW.brass, mat: 'metal' },
    ...[90, 210, 330].map((a): P => ({ shape: 'loft', bone: B, path: [[0.0, 2.5, 0.42, 0.018], [0.0, 2.95, 0.62, 0.018], [0, 3.34, 0.63, 0.018]], sides: 3, rot: [0, a, 0], color: VW.paper, mat: 'crystal' })),
    drift(0.9, 0.6, 0.9, 0.7, 0.24, v + 3),
  ];
}

function servant(v: number): P[] {
  const out: P[] = [
    { shape: 'lathe', bone: B, profile: [[0.4, 0], [0.42, 0.08], [0.3, 0.3], [0.2, 0.62], [0.17, 0.74]], sides: 12, lobes: 6, lobeDepth: 0.08, color: VW.brass, mat: 'metal' },
    { shape: 'loft', bone: B, path: [[0, 0.7, 0, 0.17, 0.15], [0, 0.95, 0, 0.25, 0.2], [0, 1.18, 0, 0.23, 0.18], [0, 1.27, 0, 0.09, 0.09]], sides: 10, color: VW.brassLight, mat: 'metal' },
    ...gear(0.17, 9, 0.05, [0, 0.98, 0.2], [90, 0, 0], { spokes: 4, color: VW.gold }),
    // head: an egg without features, one eye
    { shape: 'loft', bone: B, path: [[0, 1.27, 0.0, 0.07], [0, 1.36, 0.02, 0.135], [0, 1.5, 0.02, 0.13], [0, 1.6, 0.0, 0.06]], sides: 10, color: VW.gold, mat: 'metal', rot: [0, 0, 0] },
    { shape: 'sphere', bone: B, r: 0.04, detail: 1, pos: [0, 1.46, 0.145], color: TEAL, emissive: 0.7 },
    { shape: 'torus', bone: B, r: 0.055, tube: 0.016, segs: 10, sides: 3, pos: [0, 1.46, 0.145], rot: [90, 0, 0], color: VW.brassDark, mat: 'metal' },
    { shape: 'loft', bone: B, path: [[0.22, 1.16, 0, 0.055], [0.36, 0.98, 0.08, 0.045], [0.3, 0.88, 0.32, 0.04]], sides: 6, color: VW.brass, mat: 'metal' },
    { shape: 'loft', bone: B, path: [[-0.22, 1.16, 0, 0.055], [-0.4, 1.0, 0.02, 0.045], [-0.42, 1.12, 0.26, 0.04]], sides: 6, color: VW.brass, mat: 'metal' },
    // feather duster raised, cloth over the other arm
    { shape: 'cyl', bone: B, r: 0.018, h: 0.6, sides: 5, pos: [-0.42, 1.28, 0.3], rot: [12, 0, 8], color: VW.wood, mat: 'wood' },
    { ...tufts(B, [-0.46, 1.6, 0.35], 0.05, 0.05, [{ y: 0, n: 9, len: 0.24, droop: -48, w: 0.3 }, { y: 0.05, n: 7, len: 0.2, droop: -70, w: 0.3 }], { color: VW.linen, seed: v + 3 }) },
    sheet((u, w) => [0.24 + u * 0.16, 0.92 - Math.abs(w - 0.5) * 0.72, 0.2 + (w - 0.5) * 0.14 + Math.sin(u * 6) * 0.01], 3, 6, VW.linen),
    // key in its back that nobody turns
    { shape: 'cyl', bone: B, r: 0.025, h: 0.2, sides: 5, pos: [0, 1.02, -0.27], rot: [90, 0, 0], color: VW.brassDark, mat: 'metal' },
    ...pair({ shape: 'torus', bone: B, r: 0.07, tube: 0.022, segs: 9, sides: 4, pos: [0.075, 1.02, -0.38], rot: [90, 0, 0], color: VW.brassLight, mat: 'metal' }),
    drift(0.05, 0.1, 0.52, 0.46, 0.14, v + 2),
  ];
  return v === 1 ? atRot(out, [0, 0, 0], [6, 0, -7]) : out;
}

function gearPile(v: number): P[] {
  return [
    drift(0, 0, 0.72, 0.6, 0.2, v + 1, VW.sandDark),
    ...gear(0.56, 14, 0.1, [-0.12, 0.2, 0.02], [14, v * 30, -10], { spokes: 5 }),
    ...gear(0.36, 11, 0.09, [0.36, 0.34, 0.24], [44, 20, 28], { spokes: 4, color: VW.brassLight }),
    ...gear(0.26, 9, 0.08, [-0.42, 0.36, -0.2], [-30, 0, 40], { spokes: 3, color: VW.brassDark }),
    ...(v !== 1 ? gear(0.42, 12, 0.09, [0.3, 0.32, -0.4], [72, 40, 0], { spokes: 5, color: VW.brass }) : []),
    { shape: 'torus', bone: B, r: 0.2, tube: 0.03, segs: 14, sides: 3, arc: 300, pos: [-0.3, 0.34, 0.42], rot: [30, 0, 10], color: VW.gold, mat: 'metal' },
    { shape: 'cyl', bone: B, r: 0.045, h: 0.9, sides: 6, pos: [0.1, 0.26, 0.5], rot: [90, 64, 6], color: VW.brassDark, mat: 'metal' },
  ];
}

// ── glass ──────────────────────────────────────────────────────────────────────────────────────────────────

const splinter = (h: number, r: number, pos: Vec3Tuple, rot: Vec3Tuple, seed: number, sides = 5): P[] => atRot([
  { shape: 'loft', bone: B, path: [[0, -0.2, 0, r * 0.8, r * 0.62], [0.02, h * 0.16, 0, r, r * 0.74], [-0.03, h * 0.62, 0.01, r * 0.62, r * 0.42], [0.05 * h * 0.2, h, 0, 0.012, 0.01]], sides, subdiv: 0, color: hash(seed) < 0.4 ? VW.glassDark : VW.glass, shade: 0.88 + hash(seed + 1) * 0.24, mat: 'crystal', gloss: 0.9, smooth: 0 },
], pos, rot);
function glassSpire(v: number): P[] {
  const s = [1, 0.86, 1.12][v % 3] as number;
  return [
    ...splinter(3.4 * s, 0.4, [0, 0, 0], [4, v * 40, -5], v),
    ...splinter(2.1 * s, 0.3, [0.36, 0, 0.12], [8, 30, -22], v + 3), ...splinter(1.6 * s, 0.26, [-0.34, 0, 0.2], [14, 80, 24], v + 5),
    ...splinter(1.1, 0.2, [0.1, 0, 0.44], [30, 10, 6], v + 7), ...splinter(1.3, 0.2, [-0.12, 0, -0.38], [-26, 40, 10], v + 9), ...splinter(0.7, 0.14, [0.62, 0, 0.42], [22, 0, -36], v + 11),
    // light caught along the inner edge
    { shape: 'loft', bone: B, path: [[0.12, 0.2, 0.32, 0.012], [0.1, 1.3 * s, 0.24, 0.026], [0.13, 2.5 * s, 0.1, 0.008]], sides: 4, subdiv: 0, color: TEAL, emissive: 0.8 },
    { shape: 'loft', bone: B, path: [[0.5, 0.2, 0.3, 0.01], [0.78, 1.1 * s, 0.34, 0.018], [0.98, 1.7 * s, 0.3, 0.006]], sides: 4, subdiv: 0, color: TEAL, emissive: 0.7 },
    drift(0, 0, 0.8, 0.7, 0.16, v + 2, VW.glassDark),
  ];
}
function lens(v: number): P[] {
  return [
    ...radial({ shape: 'loft', bone: B, path: [[0, 0.72, 0.03, 0.035], [0, 0.4, 0.2, 0.03], [0, 0, 0.42, 0.045]], sides: 5, subdiv: 0, color: VW.brass, mat: 'metal' }, 3, 0.02, { startDeg: 30 }),
    { shape: 'lathe', bone: B, profile: [[0.1, 0.62], [0.13, 0.7], [0.06, 0.8], [0.06, 0.9]], sides: 8, color: VW.brassDark, mat: 'metal' },
    // fork and ring; the glass itself is the brightest thing on a wide sand
    { shape: 'torus', bone: B, r: 0.6, tube: 0.035, segs: 18, sides: 4, arc: 190, pos: [0, 1.38, 0], rot: [90, 0, 185], color: VW.brass, mat: 'metal' },
    ...atRot([
      { shape: 'torus', bone: B, r: 0.5, tube: 0.055, segs: 22, sides: 5, color: VW.brassLight, mat: 'metal' },
      { shape: 'sphere', bone: B, r: 0.47, detail: 2, squash: [1, 0.24, 1], color: VW.glass, mat: 'crystal', gloss: 1 },
      { shape: 'torus', bone: B, r: 0.36, tube: 0.018, segs: 20, sides: 3, pos: [0, 0.1, 0], color: TEAL, emissive: 0.9 },
      { shape: 'sphere', bone: B, r: 0.12, detail: 1, squash: [1, 0.4, 1], pos: [0, 0.1, 0], color: TEAL, emissive: 0.8 },
      ...radial({ shape: 'box', bone: B, size: [0.06, 0.1, 0.12], color: VW.brassDark, mat: 'metal' }, 8, 0.55),
    ], [0, 1.38, 0], [58, 0, 0]),
    drift(0, 0, 0.44, 0.4, 0.1, v + 2),
  ];
}

// ── figures and signs ──────────────────────────────────────────────────────────────────────────────────────

/** Seated scribe, 3 m: hands on an empty tablet, a smooth oval for a face. */
function scribe(v: number): P[] {
  const S = { color: VW.stoneLight, mat: 'stone' as const };
  const D = { color: VW.stoneMid, mat: 'stone' as const };
  const worn = v === 1;
  return [
    stone([1.66, 0.4, 1.76], [0, 0.18, 0.06], v + 1, { color: VW.stoneDark, round: 0.16 }),
    stone([1.3, 0.72, 1.0], [0, 0.72, -0.22], v + 2, { color: VW.stoneMid, round: 0.12 }),
    stone([1.24, 1.0, 0.3], [0, 1.5, -0.66], v + 3, { color: VW.stoneMid, round: 0.12, taper: [0.8, 1] }),
    // lap and shins under one robe
    { shape: 'loft', bone: B, path: [[0, 1.16, -0.3, 0.52, 0.22], [0, 1.2, 0.2, 0.54, 0.22], [0, 1.1, 0.56, 0.5, 0.24], [0, 0.72, 0.68, 0.46, 0.2], [0, 0.38, 0.72, 0.5, 0.22]], side: [1, 0, 0], sides: 14, power: 3, subdiv: 1, ...S },
    ...pair({ shape: 'loft', bone: B, path: [[0.17, 0.36, 0.86, 0.13, 0.08], [0.18, 0.4, 1.04, 0.12, 0.07]], sides: 7, ...S }),
    // folds between the knees
    ...[-0.16, 0, 0.16].map((x): P => ({ shape: 'loft', bone: B, path: [[x, 1.2, 0.76, 0.022], [x * 1.1, 0.8, 0.9, 0.028], [x * 1.3, 0.42, 0.95, 0.022]], sides: 4, ...D })),
    // torso, shawl
    { shape: 'loft', bone: B, path: [[0, 1.14, -0.24, 0.4, 0.28], [0, 1.6, -0.24, 0.38, 0.26], [0, 2.02, -0.18, 0.52, 0.26], [0, 2.2, -0.14, 0.4, 0.22], [0, 2.32, -0.1, 0.17, 0.16]], sides: 14, power: 2.4, subdiv: 1, ...S },
    { shape: 'loft', bone: B, path: [[0.44, 2.06, -0.12, 0.09], [0.1, 1.8, 0.16, 0.08], [-0.24, 1.5, 0.06, 0.07]], sides: 6, ...D },
    ...pair({ shape: 'loft', bone: B, path: [[0.5, 2.06, -0.16, 0.16], [0.62, 1.66, -0.02, 0.14], [0.52, 1.42, 0.3, 0.12], [0.22, 1.42, 0.52, 0.1]], sides: 8, ...S }),
    // tablet across the knees: blank
    { shape: 'rbox', bone: B, segs: 0, size: [0.86, 0.07, 0.56], round: 0.4, pos: [0, 1.42, 0.5], rot: [-9, 0, 0], color: VW.gold, mat: 'metal', smooth: 20 },
    { shape: 'rbox', bone: B, segs: 0, size: [0.72, 0.04, 0.42], round: 0.4, pos: [0, 1.46, 0.5], rot: [-9, 0, 0], color: VW.stoneLight, mat: 'stone', smooth: 20 },
    ...(worn ? [
      { shape: 'sphere', bone: B, r: 0.17, detail: 1, squash: [1, 0.6, 1], pos: [0, 2.34, -0.08], noise: [0.05, 6, 3], color: VW.sandLight, mat: 'stone', smooth: 12 } as P,
      ...atRot([{ shape: 'loft', bone: B, path: [[0, 0, 0, 0.13], [0, 0.16, 0.03, 0.24, 0.26], [0, 0.4, 0.02, 0.24, 0.26], [0, 0.58, -0.02, 0.12]], sides: 12, ...S } as P], [0.9, 0.12, 0.9], [96, 30, 0]),
    ] : [
      { shape: 'loft', bone: B, path: [[0, 2.28, -0.08, 0.13], [0, 2.42, -0.04, 0.21, 0.23], [0, 2.66, -0.05, 0.22, 0.25], [0, 2.84, -0.1, 0.12, 0.14]], sides: 12, subdiv: 1, ...S } as P,
      // head cloth that frames the missing face
      { shape: 'shell', bone: B, r: [0.32, 0.4, 0.34], az: [50, 310], pol: [0, 118], thickness: 0.05, segs: [12, 4], pos: [0, 2.56, -0.1], ...D } as P,
      { shape: 'torus', bone: B, r: 0.3, tube: 0.03, segs: 18, sides: 4, pos: [0, 2.7, -0.08], rot: [-12, 0, 0], color: VW.gold, mat: 'metal' } as P,
    ]),
    drift(-0.7, 0.6, 0.7, 0.8, 0.36, v + 5), drift(0.5, -0.5, 0.9, 0.7, 0.5, v + 7),
  ];
}
function gravestone(v: number): P[] {
  const arch: [number, number][] = [[-0.3, -0.5], [0.3, -0.5], [0.32, 0.22], [0.26, 0.42], [0.12, 0.54], [-0.12, 0.54], [-0.26, 0.42], [-0.32, 0.22]];
  const cut: [number, number][] = v === 2 ? [[-0.3, -0.5], [0.3, -0.5], [0.31, 0.1], [0.1, 0.18], [0.0, 0.36], [-0.2, 0.3], [-0.32, 0.4]] : arch;
  return [
    ...atRot([
      { shape: 'extrude', bone: B, outline: cut, depth: 0.2, bevel: 0.035, pos: [0, 0.5, 0], color: VW.stoneLight, mat: 'stone', smooth: 0 },
      ...(v === 2 ? [] : [{ shape: 'extrude', bone: B, outline: arch.map(([x, y]) => [x * 0.72, y * 0.7]), depth: 0.05, bevel: 0.01, pos: [0, 0.52, 0.1], color: VW.stone, mat: 'stone', smooth: 0 } as P]),
    ], [0, 0, 0], [-6 + v * 5, 0, v === 1 ? 9 : -5]),
    stone([0.86, 0.16, 0.5], [0, 0.03, 0], v + 2, { color: VW.stoneDark, round: 0.3 }),
    ...(v === 0 ? [{ shape: 'lathe', bone: B, profile: [[0.07, 0], [0.1, 0.05], [0.06, 0.1]], sides: 8, pos: [0.3, 0.02, 0.34], color: VW.brass, mat: 'metal' } as P] : []),
    drift(-0.1, 0.26, 0.6, 0.32, 0.17, v + 4),
  ];
}
function awning(v: number): P[] {
  const s = v * 3;
  const top = (u: number, w: number): [number, number, number] => [(u - 0.5) * 3.0, 2.05 - w * 0.62 - Math.sin(w * Math.PI) * 0.14 - Math.sin(u * Math.PI) * 0.1 + Math.sin(u * 17 + s) * 0.03, -0.9 + w * 1.7];
  const stripes = (u: number): number => (Math.floor(u * 9) % 2 === 0 ? 1.06 : 0.74);
  // three strips of cloth with a gap torn between them
  const strip = (u0: number, u1: number, w1: number, n: number): P => sheet((u, w) => top(u0 + (u1 - u0) * u + Math.sin(w * 9 + u0 * 20) * 0.012, w * w1 * (0.86 + 0.14 * Math.sin(u * 11 + s + u0 * 9))), n, 5, VW.linen, { band: (u) => stripes(u0 + (u1 - u0) * u) });
  return [
    beam([-1.45, -0.1, 0.8], [-1.5, 1.6, 0.8], 0.045, v, { color: VW.wood, round: true }), beam([1.45, -0.1, 0.8], [1.52, 1.54, 0.84], 0.045, v + 3, { color: VW.wood, round: true }),
    beam([-1.46, 0, -0.9], [-1.5, 2.16, -0.92], 0.05, v + 5, { color: VW.wood, round: true }), beam([1.46, 0, -0.9], [1.5, 2.12, -0.92], 0.05, v + 7, { color: VW.wood, round: true }),
    beam([-1.7, 2.08, -0.9], [1.7, 2.06, -0.9], 0.035, v + 2, { color: VW.woodLight, round: true }),
    strip(0, 0.36, v === 1 ? 0.62 : 0.98, 4), strip(0.38, 0.7, v === 1 ? 1 : 0.7, 4), strip(0.74, 1, 0.94, 3),
    // hanging rags
    sheet((u, w) => [-1.2 + u * 0.34, 1.34 - w * (0.5 + 0.2 * u), 0.82 + Math.sin(w * 4 + u * 3) * 0.05], 2, 3, VW.linenDark), sheet((u, w) => [0.7 + u * 0.24, 1.32 - w * (0.4 + 0.25 * u), 0.82 + Math.sin(w * 5 + u) * 0.05], 2, 3, VW.linen),
    drift(1.3, 0.8, 0.5, 0.4, 0.2, v + 1), drift(-1.3, -0.7, 0.7, 0.5, 0.26, v + 2),
  ];
}
/** Ribs of a dune breaker that died here: three pairs and the spine between them. */
function ribs(v: number): P[] {
  const rib = (z: number, h: number, s: number): P => ({ shape: 'loft', bone: B, path: [[s * 0.1, h, z, 0.1, 0.13], [s * 0.72, h * 0.95, z + 0.06, 0.1, 0.14], [s * 1.28, h * 0.62, z + 0.12, 0.09, 0.13], [s * 1.36, h * 0.28, z + 0.1, 0.075, 0.1], [s * 1.16, -0.1, z, 0.05, 0.06]], sides: 6, subdiv: 1, capStart: 'flat', color: VW.bone, shade: 0.94 + hash(z * 7 + s) * 0.12, mat: 'bone' });
  const out: P[] = [];
  const zs = [-0.95, 0, 0.95];
  zs.forEach((z, i) => {
    const h = [2.5, 2.9, 2.4][i] as number;
    out.push(rib(z, h, 1));
    if (!(v === 1 && i === 2)) out.push(rib(z, h, -1));
    out.push({ shape: 'loft', bone: B, path: [[0, h + 0.02, z - 0.36, 0.13, 0.12], [0, h + 0.1, z, 0.2, 0.17], [0, h + 0.02, z + 0.36, 0.13, 0.12]], sides: 7, subdiv: 0, color: VW.boneDark, mat: 'bone' }, tine(B, [[0, h + 0.1, z], [0, h + 0.4, z - 0.12], [0, h + 0.62, z - 0.34]], 0.1, { color: VW.bone, sides: 5, subdiv: 0 }));
  });
  if (v === 1) out.push({ shape: 'loft', bone: B, path: [[-1.7, 0.06, 0.4, 0.05], [-1.3, 0.1, 1.2, 0.09], [-0.6, 0.12, 1.7, 0.09], [0.1, 0.06, 1.8, 0.05]], sides: 6, color: VW.bone, mat: 'bone' });
  out.push(drift(1.2, 0.2, 0.7, 1.3, 0.34, v + 1), drift(-1.2, -0.2, 0.6, 1.2, 0.3, v + 4));
  return out;
}
function tablet(v: number): P[] {
  return atRot([
    { shape: 'rbox', bone: B, segs: 0, size: [0.5, 0.07, 0.64], round: 0.5, color: VW.gold, mat: 'metal', smooth: 20 },
    { shape: 'box', bone: B, size: [0.38, 0.03, 0.52], pos: [0, 0.031, 0], color: VW.brassDark, mat: 'metal' },
    ...[-0.18, -0.09, 0, 0.09, 0.18].map((z, i): P => ({ shape: 'box', bone: B, size: [0.3 - hash(v * 5 + i) * 0.18, 0.02, 0.018], pos: [-hash(v + i) * 0.05, 0.048, z], color: TEAL, emissive: 0.42 })),
  ], [0, 0.05, 0], [6 - v * 5, 0, v === 1 ? 8 : -6]).concat(v === 0 ? [drift(0.24, 0.16, 0.24, 0.3, 0.1, 2)] : []);
}
function lectern(v: number): P[] {
  return [
    { shape: 'rbox', bone: B, segs: 0, size: [0.72, 0.14, 0.62], round: 0.3, pos: [0, 0.07, 0], color: VW.woodDark, mat: 'wood', smooth: 20 },
    { shape: 'lathe', bone: B, profile: [[0.2, 0.12], [0.14, 0.24], [0.08, 0.34], [0.1, 0.6], [0.075, 0.86], [0.16, 0.98]], sides: 8, color: VW.wood, mat: 'wood' },
    ...atRot([
      { shape: 'rbox', bone: B, segs: 0, size: [0.8, 0.07, 0.58], round: 0.3, color: VW.woodLight, mat: 'wood', smooth: 20 },
      { shape: 'box', bone: B, size: [0.8, 0.09, 0.05], pos: [0, 0.05, 0.28], color: VW.brass, mat: 'metal' },
      // open book, both pages white
      ...pair({ shape: 'loft', bone: B, path: [[0.005, 0.07, 0, 0.02, 0.21], [0.12, 0.13, 0, 0.022, 0.21], [0.32, 0.075, 0, 0.015, 0.21]], side: [0, 1, 0], sides: 4, power: 6, subdiv: 1, color: VW.paper, mat: 'cloth' }),
      { shape: 'box', bone: B, size: [0.7, 0.02, 0.46], pos: [0, 0.045, 0], color: VW.cloth, mat: 'leather' },
    ], [0, 1.06, 0.02], [26, 0, v === 1 ? 5 : 0]),
    ...pair({ shape: 'sphere', bone: B, r: 0.045, detail: 1, pos: [0.4, 0.94, 0.27], color: VW.gold, mat: 'metal' }),
    ...(v === 1 ? scroll(0.4, 0.05, [0.42, 0.06, 0.4], [0, 40, 0], 5, 0.4) : []),
    drift(-0.24, 0.1, 0.4, 0.4, 0.12, v + 3),
  ];
}
/** Cocoon of pages glued together, turquoise veins under the paper. */
function eggSac(v: number): P[] {
  const page = (a: number, y: number, r: number, tilt: number, s: number): P => ({ shape: 'extrude', bone: B, outline: [[-0.2, -0.26], [0.18, -0.24], [0.21, 0.2], [0.02, 0.27], [-0.19, 0.24]], depth: 0.02, pos: [Math.sin(a) * r, y, Math.cos(a) * r], rot: [tilt, (a * 180) / Math.PI, s], color: hash(a * 9 + y * 5) < 0.35 ? VW.paperDark : VW.paper, shade: 0.88 + hash(a * 31) * 0.2, mat: 'cloth', smooth: 0 });
  const out: P[] = [
    { shape: 'lathe', bone: B, profile: [[0.36, -0.02], [0.58, 0.22], [0.66, 0.62], [0.54, 1.1], [0.28, 1.46], [0.06, 1.62]], sides: 12, subdiv: 1, noise: [0.05, 3, v + 2], color: VW.paperDark, mat: 'cloth' },
  ];
  for (let row = 0; row < 5; row++) {
    const y = 0.22 + row * 0.29;
    const r = [0.6, 0.67, 0.6, 0.46, 0.27][row] as number;
    const n = [8, 8, 7, 6, 4][row] as number;
    for (let i = 0; i < n; i++) out.push(page(((i + (row % 2) * 0.5) / n) * 6.283 + hash(row * 9 + i + v) * 0.2, y, r, [14, -2, -20, -36, -50][row] as number, (hash(row + i * 7 + v) - 0.5) * 50));
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283 + 0.3;
    out.push({ shape: 'loft', bone: B, path: [0, 1, 2, 3, 4].map((k) => { const q = a + (k % 2 === 0 ? 0.14 : -0.1); const y = 0.1 + k * 0.33; const r = [0.6, 0.72, 0.7, 0.55, 0.3][k] as number; return [Math.sin(q) * r, y, Math.cos(q) * r, k === 4 ? 0.01 : 0.032, 0.022] as [number, number, number, number, number]; }), sides: 4, subdiv: 1, color: TEAL, emissive: 0.75 });
  }
  // threads of paste hold it to the floor
  out.push(...radial(tine(B, [[0, 0.34, 0], [0, 0.12, 0.24], [0, -0.02, 0.46]], 0.07, { color: VW.linenDark, mat: 'cloth', sides: 4, subdiv: 0 }), 7, 0.5, { startDeg: v * 20 }));
  return out;
}
export function flameTongues(y: number, r: number, h: number): P[] {
  return [0, 1, 2, 3, 4].map((i): P => {
    const a = i * 1.35;
    const d = i === 0 ? 0 : r * 0.55;
    const hh = i === 0 ? h : h * (0.5 + hash(i * 3) * 0.3);
    return { shape: 'loft', bone: B, path: [[Math.sin(a) * d, y, Math.cos(a) * d, r * 0.36], [Math.sin(a) * d * 1.3, y + hh * 0.4, Math.cos(a) * d * 1.3, r * 0.4], [Math.sin(a + 0.5) * d, y + hh, Math.cos(a + 0.5) * d, 0.01]], sides: 5, subdiv: 1, color: i === 0 ? 0xffb04a : 0xff6a2c, emissive: 0.95 };
  });
}
export function brazier(lit: boolean): P[] {
  return [
    ...radial({ shape: 'loft', bone: B, path: [[0, 0.66, 0.16, 0.035], [0, 0.36, 0.14, 0.03], [0, 0.0, 0.4, 0.045]], sides: 5, subdiv: 0, color: VW.brass, mat: 'metal' }, 3, 0.02),
    { shape: 'torus', bone: B, r: 0.17, tube: 0.025, segs: 12, sides: 3, pos: [0, 0.36, 0], color: VW.brassDark, mat: 'metal' },
    { shape: 'lathe', bone: B, profile: [[0.1, 0.6], [0.3, 0.68], [0.42, 0.86], [0.44, 0.94], [0.38, 0.93], [0.3, 0.84], [0, 0.82]], sides: 14, color: VW.brassLight, mat: 'metal', smooth: 40 },
    ...radial({ shape: 'box', bone: B, size: [0.07, 0.1, 0.05], color: VW.gold, mat: 'metal' } as P, 6, 0.44, { y: 0.96 }),
    ...[0, 1, 2, 3, 4, 5].map((i): P => ({ shape: 'sphere', bone: B, r: 0.1, detail: 0, pos: [Math.sin(i * 1.05) * 0.2, 0.88, Math.cos(i * 1.05) * 0.2], color: lit && i % 2 === 0 ? VW.ember : VW.black, emissive: lit && i % 2 === 0 ? 0.8 : undefined, mat: 'stone' })),
    ...(lit ? flameTongues(0.86, 0.24, 0.72) : []),
  ];
}

// ── table ──────────────────────────────────────────────────────────────────────────────────────────────────

interface PropSpec extends StaticVisualDef { radius: number; info: Omit<GroundInfo[1], 'radius'> }
const spec = (parts: StaticVisualDef['parts'], height: number, radius: number, info: Partial<PropSpec['info']> = {}, more: Partial<StaticVisualDef> = {}): PropSpec => ({ parts, height, castShadow: false, radius, info: { height, shadowWidth: radius, roots: 0, ...info }, ...more });
const glow = (radius: number, strength: number, ch: 'a' | 'b' = 'a'): Partial<PropSpec['info']> => ({ glow: { ch, radius, strength } });

export const PROPS: Record<string, PropSpec> = {
  vw_sandstone_pillar: spec(pillar, 4.4, 0.9, { shadowWidth: 0.75 }, { variants: 3 }),
  vw_sandstone_pillar_broken: spec(pillarBroken, 1.3, 0.95, { shadowWidth: 0.8 }, { variants: 2 }),
  vw_obelisk_blank: spec(obelisk, 4.8, 0.9, { shadowWidth: 0.5 }, { variants: 3 }),
  vw_signpost_blank: spec(signpost, 2.2, 0.3, { shadowWidth: 0.3 }, { variants: 3 }),
  vw_dune_ridge: spec(ridge, 0.2, 0, { height: 0 }, { variants: 4 }),
  vw_roof_buried: spec(roofBuried, 1.4, 2.0, { shadowWidth: 2.0 }, { variants: 3 }),
  vw_tower_top: spec(towerTop, 5.4, 1.6, { shadowWidth: 1.2 }, { variants: 3 }),
  vw_bookshelf: spec((v) => shelf(v), 3.3, 1.0, { shadowWidth: 1.1 }, { variants: 4, castShadow: true }),
  vw_bookshelf_rail: spec(shelfRail, 3.3, 1.1, { shadowWidth: 1.1, ...glow(2.6, 0.55) }, { variants: 2, castShadow: true }),
  vw_scroll_heap: spec(scrollHeap, 0.65, 0.65, { shadowWidth: 0.6 }, { variants: 3, castShadow: true }),
  vw_urn_scroll: spec(urn, 1.0, 0.36, { shadowWidth: 0.35 }, { variants: 3, castShadow: true }),
  vw_hourglass_large: spec(hourglass, 4.2, 1.0, { shadowWidth: 0.9, ...glow(4.0, 0.7) }, { variants: 2, light: { color: TEAL, intensity: 1.1, radius: 6.5, z: 1.4, flicker: 0.04 } }),
  vw_clockwork_servant: spec(servant, 1.75, 0.42, { shadowWidth: 0.4 }, { variants: 2 }),
  vw_gear_pile: spec(gearPile, 0.65, 0.75, { shadowWidth: 0.7 }, { variants: 3 }),
  vw_glass_spire: spec(glassSpire, 3.5, 0.65, { shadowWidth: 0.4, ...glow(1.6, 0.3) }, { variants: 3, castShadow: true }),
  vw_sunglass_lens: spec(lens, 1.9, 0.45, { shadowWidth: 0.5, ...glow(2.2, 0.55) }, { variants: 1, castShadow: true, light: { color: TEAL, intensity: 0.7, radius: 5, z: 1.3, flicker: 0.05 } }),
  vw_statue_scribe: spec(scribe, 3, 0.9, { shadowWidth: 0.8 }, { variants: 2 }),
  vw_blank_gravestone: spec(gravestone, 1.05, 0.36, { shadowWidth: 0.35 }, { variants: 3 }),
  vw_awning_tattered: spec(awning, 2.2, 0.0, { shadowWidth: 1.4, height: 1.6 }, { variants: 2 }),
  vw_rib_arch: spec(ribs, 3.3, 1.1, { shadowWidth: 1.1, height: 2.4 }, { variants: 2 }),
  vw_gold_tablet: spec(tablet, 0.1, 0.2, { height: 0, ...glow(0.9, 0.22) }, { variants: 3 }),
  vw_lectern: spec(lectern, 1.35, 0.42, { shadowWidth: 0.4 }, { variants: 2 }),
  vw_brood_urn: spec(broodUrn, 1.2, 0.46, { shadowWidth: 0.45, ...glow(2.4, 0.7) }, { variants: 1, castShadow: true, light: { color: TEAL, intensity: 0.7, radius: 4, z: 0.9, flicker: 0.5 } }),
  vw_egg_sac: spec(eggSac, 1.65, 0.75, { shadowWidth: 0.7, ...glow(3.0, 0.75) }, { variants: 2, castShadow: true, light: { color: TEAL, intensity: 0.7, radius: 4.5, z: 0.9, flicker: 0.5 } }),
  vw_brazier: spec(() => brazier(true), 1.6, 0.42, { shadowWidth: 0.4, height: 0.9, ...glow(3.4, 0.72, 'b') }, { light: { color: 0xffbe84, intensity: 0.9, radius: 6, z: 1.2, flicker: 0.35 } }),
};
export const VW_PROP_IDS: readonly string[] = Object.keys(PROPS);
export const GROUND_INFO: readonly GroundInfo[] = Object.entries(PROPS).map(([id, p]): GroundInfo => [new RegExp('^' + id + '$'), { radius: p.radius, ...p.info }]);

let done = false;
export function registerVergesseneWuesteProps(): void {
  if (done) return;
  done = true;
  for (const [id, { radius, info, ...def }] of Object.entries(PROPS)) {
    void radius;
    void info;
    registerPropVisual(id, def);
  }
}
