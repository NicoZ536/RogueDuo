/**
 * What lies beyond the walls: the crown lake and the roofs of the capital that still look out of it. Pieces are
 * authored with the waterline at y = 0; some windows are lit, and nobody knows by whom.
 */
import { leanParts } from '../../../models/recipes/versunkenes_reich/lean';
import { registerPropVisual } from '../../props';
import { radial } from '../../../models/compose';
import { pair } from '../shared/build';
import { push } from '../fluesterwald/growth';
import { VR } from './palette';
import { crown } from './statues';
import { B, archRing, barnacles, coping, coral, hash, lunette, panel, pipe, quad, stone, weed } from './stone';
import type { P } from './stone';

const at = (ps: P[], x: number, y: number, z: number): P[] => ps.map((p) => ({ ...p, pos: [(p.pos?.[0] ?? 0) + x, (p.pos?.[1] ?? 0) + y, (p.pos?.[2] ?? 0) + z] }) as P);

/** Gabled roof with drawn rows of tiles, holes where the rafters show; ridge along X. */
function gable(w: number, d: number, y0: number, h: number, color: number, seed: number, gone = 0.1): P[] {
  const out: P[] = [];
  const rows = 5;
  const cols = Math.round(w / 0.42);
  for (const s of [1, -1]) {
    const tris: number[] = [];
    const tint: number[] = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (hash(seed * 7 + r * 13 + c * 5 + s) < gone) continue;
      const x0 = -w / 2 + (c / cols) * w + (r % 2) * 0.1;
      const x1 = x0 + w / cols - 0.03;
      const t0 = r / rows;
      const t1 = (r + 1.12) / rows;
      const lift = 0.07;
      const a: [number, number, number] = [x0, y0 + h * t0 + lift, s * (d / 2) * (1 - t0)];
      const b: [number, number, number] = [x1, y0 + h * t0 + lift, s * (d / 2) * (1 - t0)];
      const cc: [number, number, number] = [x1, y0 + h * Math.min(1, t1), s * (d / 2) * Math.max(0, 1 - t1)];
      const dd: [number, number, number] = [x0, y0 + h * Math.min(1, t1), s * (d / 2) * Math.max(0, 1 - t1)];
      const lo: [number, number, number] = [x0, a[1] - lift, a[2]];
      const lo1: [number, number, number] = [x1, a[1] - lift, a[2]];
      if (s > 0) {
        quad(tris, a, b, cc, dd);
        quad(tris, lo, lo1, b, a);
      } else {
        quad(tris, b, a, dd, cc);
      }
      const k = 0.78 + hash(seed + r * 3 + c * 11) * 0.38;
      if (s > 0) tint.push(k, k, k * 0.6, k * 0.6);
      else tint.push(k, k);
    }
    out.push({ shape: 'tris', bone: B, tris, tint, color, mat: 'stone', smooth: 0 });
  }
  // rafters under the holes, ridge
  const dark: number[] = [];
  quad(dark, [-w / 2, y0, d / 2 - 0.05], [w / 2, y0, d / 2 - 0.05], [w / 2, y0 + h - 0.06, 0], [-w / 2, y0 + h - 0.06, 0]);
  quad(dark, [w / 2, y0, -d / 2 + 0.05], [-w / 2, y0, -d / 2 + 0.05], [-w / 2, y0 + h - 0.06, 0], [w / 2, y0 + h - 0.06, 0]);
  push(dark, [w / 2, y0, d / 2], [w / 2, y0, -d / 2], [w / 2, y0 + h, 0]);
  push(dark, [-w / 2, y0, -d / 2], [-w / 2, y0, d / 2], [-w / 2, y0 + h, 0]);
  out.push({ shape: 'tris', bone: B, tris: dark, color: VR.petrolDark, mat: 'wood', smooth: 0 });
  out.push({ shape: 'loft', bone: B, path: [[-w / 2 - 0.1, y0 + h + 0.05, 0, 0.1], [0, y0 + h - 0.03, 0, 0.1], [w / 2 + 0.1, y0 + h + 0.06, 0, 0.1]], sides: 6, subdiv: 1, color: VR.verdi, mat: 'metal' });
  return out;
}

function roofHouse(v: number): P[] {
  const w = 3.6 + v * 0.7;
  const color = [VR.roofBlue, VR.roofRose, VR.slate][v % 3] as number;
  const lit = v !== 2;
  const base = v === 1 ? 1.0 : 0.3;
  return [
    panel({ w: w - 0.3, y0: -0.3, y1: base, z: 1.36, seed: v + 3, color: VR.limeDark, course: 0.4 }),
    ...at([panel({ w: 2.5, y0: -0.3, y1: base, z: 0.1, seed: v + 5, color: VR.limeDark })], 0, 0, -0.2).map((p) => ({ ...p, rot: [0, 90, 0], pos: [w / 2 - 0.26, 0, 0] }) as P),
    ...gable(w, 3.3, base, 1.7, color, v * 3 + 2, 0.12),
    // dormer with its window
    ...at([
      stone([0.8, 0.9, 0.7], [0, 0.42, 0], v, { color: VR.lime, round: 0.1 }),
      lunette(0, 0.12, 0.5, 0.24, 0.37, lit ? VR.glass : VR.petrolDark, 'crystal', lit ? 0.75 : 0, 6),
      archRing(0, 0.5, 0.36, 0.24, 0.1, 0.05, 7, v),
      ...gable(1.1, 1.0, 0.86, 0.42, color, v + 11, 0),
    ], v === 1 ? 0.9 : -0.6, base + 0.3, 1.05),
    // chimney
    stone([0.5, 1.5, 0.5], [w * 0.3, base + 1.5, -0.2], v + 7, { color: VR.limeDark, round: 0.1 }),
    stone([0.66, 0.14, 0.66], [w * 0.3, base + 2.26, -0.2], v + 8, { color: VR.lime }),
    weed(-w * 0.3, base + 0.2, 1.4, 6, 0.9, v + 4, { spread: 0.4 }),
  ];
}

function tower(v: number): P[] {
  const h = [5.2, 7.0, 6.0][v % 3] as number;
  const r = [1.0, 1.15, 0.9][v % 3] as number;
  const out: P[] = [
    { shape: 'lathe', bone: B, profile: [[r * 1.12, -0.4], [r * 1.06, 0.7], [r, 0.9], [r * 0.96, h * 0.62], [r * 1.14, h * 0.66], [r * 1.14, h * 0.7], [r * 0.9, h * 0.72], [r * 0.88, h - 0.2]], sides: 8, color: VR.lime, mat: 'stone', smooth: 14 },
    { shape: 'torus', bone: B, r: r * 1.03, tube: 0.07, segs: 8, sides: 4, pos: [0, h * 0.34, 0], rot: [0, 22.5, 0], color: VR.limeLight, mat: 'stone' },
  ];
  // eight sided walls: windows look south, west and east
  for (const [i, a] of [22.5, -22.5, 67.5, -67.5].entries()) {
    const rad = (a * Math.PI) / 180;
    const lit = (i + v) % 3 !== 1;
    const f = (y: number, k: number, on: boolean): void => {
      const px = Math.sin(rad) * (r * 0.93);
      const pz = Math.cos(rad) * (r * 0.93);
      out.push(...[lunette(0, -0.35, 0.1, 0.17 * k, 0.03, on ? VR.glass : VR.petrolDark, 'crystal', on ? 0.8 : 0, 5), archRing(0, 0.1, 0.0, 0.17 * k, 0.09, 0.07, 5, i)].map((p) => ({ ...p, pos: [px, y, pz], rot: [0, a, 0] }) as P));
    };
    f(h * 0.86, 1.15, lit);
    if (i < 2) f(h * 0.5, 1, (i + v) % 2 === 0);
  }
  // roof: broken spire, onion of bronze or open crown
  if (v === 0) out.push({ shape: 'lathe', bone: B, profile: [[r * 1.2, h - 0.24], [r * 1.1, h - 0.1], [r * 0.5, h + 1.3], [0.06, h + 2.7], [0, h + 2.8]], sides: 8, color: VR.roofBlue, mat: 'stone', smooth: 14 }, { shape: 'sphere', bone: B, r: 0.13, detail: 1, pos: [0, h + 2.8, 0], color: VR.bronzeLight, mat: 'metal' });
  else if (v === 1) out.push({ shape: 'lathe', bone: B, profile: [[r * 1.15, h - 0.24], [r * 1.1, h - 0.06], [r * 0.9, h + 0.06], [r * 1.12, h + 0.6], [r * 0.9, h + 1.2], [r * 0.3, h + 1.7], [0.05, h + 2.3], [0, h + 2.4]], sides: 16, lobes: 8, lobeDepth: 0.06, subdiv: 0, color: VR.verdi, mat: 'metal' }, ...crown(0.3, 0.5, 5, { color: VR.bronzeLight, mat: 'metal' }).map((p) => ({ ...p, pos: [p.pos?.[0] ?? 0, (p.pos?.[1] ?? 0) + h + 1.75, p.pos?.[2] ?? 0] }) as P));
  else out.push(...radial(stone([0.42, 0.7, 0.24], [0, h + 0.1, 0], v, { color: VR.lime }), 7, r * 0.86, { startDeg: 20, arcDeg: 270 }), ...coral(0.2, h - 0.2, 0, 1.4, v + 4, { arms: 5, r: 0.08 }));
  out.push(weed(r * 0.8, 0, r * 0.7, 4, 1.0, v + 7, { spread: 0.4 }));
  return out;
}

/** Rib arches of a drowned hall: three standing ribs, one broken. */
function ribs(v: number): P[] {
  const out: P[] = [];
  for (let i = 0; i < 3; i++) {
    const z = (i - 1) * 1.7;
    const broken = i === (v % 3);
    const R = 2.3;
    const pts = (a0: number, a1: number): [number, number, number, number, number][] => Array.from({ length: 7 }, (_, k): [number, number, number, number, number] => {
      const a = ((a0 + ((a1 - a0) * k) / 6) * Math.PI) / 180;
      return [Math.cos(a) * R, 1.0 + Math.sin(a) * R * 1.25, z, 0.19, 0.26];
    });
    out.push({ shape: 'loft', bone: B, path: pts(0, broken ? 62 : 90), side: [0, 0, 1], sides: 6, power: 3, subdiv: 0, color: VR.lime, mat: 'stone', smooth: 30 }, { shape: 'loft', bone: B, path: pts(180, broken ? 128 : 90), side: [0, 0, 1], sides: 6, power: 3, subdiv: 0, color: VR.lime, shade: 0.94, mat: 'stone', smooth: 30 });
    for (const s of [-1, 1]) out.push(stone([0.62, 1.3, 0.62], [s * R, 0.05, z], i * 3 + s, { color: VR.limeDark, taper: 0.86 }), stone([0.74, 0.2, 0.74], [s * R, 0.78, z], i + s, { color: VR.verdi, mat: 'metal', round: 0.4 }));
    if (!broken) out.push(stone([0.6, 0.7, 0.62], [0, 1.0 + R * 1.27, z], i, { color: VR.limeLight, taper: 0.8 }));
    out.push(weed(-R + 0.4, 2.4, z + 0.1, 4, 0.9, i + v * 3, { spread: 0.2, hang: true }));
  }
  return out;
}

/** The head of the Last King's great statue: the lake reaches to his lips. */
function colossus(): P[] {
  const c = { color: VR.verdi, mat: 'metal' as const };
  const d = { color: VR.verdiDark, mat: 'metal' as const };
  return [
    { shape: 'loft', bone: B, path: [[0, -0.6, 0, 1.0, 1.0], [0, 0.5, 0.1, 1.24, 1.3], [0, 1.6, 0.05, 1.3, 1.42], [0, 2.5, -0.1, 1.05, 1.2], [0, 2.9, -0.15, 0.7, 0.8]], sides: 16, subdiv: 1, ...c },
    // brow, nose, closed lids, cheeks
    { shape: 'loft', bone: B, path: [[-1.0, 1.72, 0.85, 0.14, 0.12], [-0.4, 1.86, 1.36, 0.17, 0.14], [0, 1.78, 1.46, 0.14, 0.12], [0.4, 1.86, 1.36, 0.17, 0.14], [1.0, 1.72, 0.85, 0.14, 0.12]], sides: 6, subdiv: 1, ...c },
    { shape: 'loft', bone: B, path: [[0, 1.76, 1.42, 0.14, 0.12], [0, 1.2, 1.66, 0.2, 0.2], [0, 0.92, 1.66, 0.28, 0.2], [0, 0.8, 1.48, 0.2, 0.12]], sides: 8, subdiv: 1, ...c },
    ...pair({ shape: 'loft', bone: B, path: [[0.22, 1.42, 1.34, 0.06, 0.05], [0.52, 1.36, 1.3, 0.2, 0.09], [0.84, 1.42, 1.04, 0.06, 0.05]], sides: 7, subdiv: 1, side: [0, 1, 0], ...d }),
    ...pair({ shape: 'loft', bone: B, path: [[0.62, 1.0, 1.12, 0.26, 0.12], [0.7, 0.4, 1.0, 0.3, 0.14]], sides: 7, subdiv: 1, ...c }),
    // moustache running into the waves of the beard
    ...pair({ shape: 'loft', bone: B, path: [[0.04, 0.6, 1.56, 0.14, 0.12], [0.5, 0.42, 1.46, 0.17, 0.14], [0.86, 0.1, 1.2, 0.12, 0.1], [1.0, -0.2, 1.0, 0.05, 0.05]], sides: 6, subdiv: 1, ...d }),
    ...[-0.6, -0.2, 0.2, 0.6].map((x, i): P => ({ shape: 'loft', bone: B, path: [[x, 0.3, 1.36 - Math.abs(x) * 0.3, 0.22, 0.16], [x * 1.2, -0.3, 1.5 - Math.abs(x) * 0.3, 0.2, 0.16]], sides: 6, subdiv: 0, ...(i % 2 === 0 ? c : d) })),
    // hair waves
    ...pair({ shape: 'loft', bone: B, path: [[1.05, 2.3, 0.3, 0.24, 0.3], [1.4, 1.4, 0.1, 0.26, 0.4], [1.5, 0.4, -0.1, 0.24, 0.42], [1.6, -0.4, -0.1, 0.2, 0.4]], sides: 7, subdiv: 1, ...d }),
    ...crown(1.24, 1.5, 9, { color: VR.bronzeLight, mat: 'metal' }).map((p) => ({ ...p, pos: [p.pos?.[0] ?? 0, (p.pos?.[1] ?? 0) + 2.2, (p.pos?.[2] ?? 0) - 0.08] }) as P),
    ...coral(-1.2, 1.6, 0.5, 1.5, 7, { arms: 6, r: 0.1, fork: 3 }),
    ...coral(0.9, 2.9, 0.3, 1.0, 9, { arms: 4, r: 0.07 }),
    weed(0.5, 2.2, 1.0, 7, 1.3, 4, { spread: 0.5, hang: true, w: 0.09 }),
    ...barnacles([0.3, 0.3, 1.45], [1.6, 0.5, 0.1], 12, 3, 0.11),
    { shape: 'sphere', bone: B, r: 0.16, detail: 1, pos: [0, 2.62, 1.18], color: VR.glass, emissive: 0.85 },
  ];
}

/** Low pieces for the camera side: ridge tiles, a chimney, the tip of a spire, rocks of masonry. */
function low(v: number): P[] {
  if (v === 0) return [...gable(3.4, 2.6, -0.55, 1.0, VR.roofRose, 5, 0.18), weed(0.8, -0.1, 0.9, 6, 0.6, 3, { spread: 0.5 })];
  if (v === 1) return [stone([0.7, 1.0, 0.7], [0, 0.1, 0], 4, { color: VR.limeDark, rot: [4, 20, 6] }), stone([0.88, 0.14, 0.88], [0.05, 0.64, 0], 5, { color: VR.lime, rot: [4, 20, 6] }), stone([0.9, 0.4, 0.6], [1.1, 0.0, 0.3], 6, { color: VR.limeDark, rot: [8, 50, 4] }), ...coral(-0.7, -0.1, 0.2, 0.8, 5, { arms: 5 })];
  if (v === 2) return [...gable(2.4, 2.2, -0.4, 0.8, VR.roofBlue, 8, 0.1), ...at([{ shape: 'lathe', bone: B, profile: [[0.4, -0.3], [0.3, 0.3], [0.04, 1.3]], sides: 8, color: VR.roofBlue, mat: 'stone', smooth: 14 }], 1.9, 0, -0.4)];
  return [stone([1.6, 0.36, 0.7], [0, 0.02, 0], 9, { color: VR.limeDark, rot: [3, 12, -4] }), stone([0.8, 0.4, 0.6], [0.9, 0.1, 0.5], 10, { color: VR.lime, rot: [10, 60, 8] }), weed(-0.3, 0, 0.4, 8, 0.9, 6, { spread: 0.6 })];
}

/** Lock tower: a square house for the gate chain with a wheel in its side (behind the dams). */
function lockTower(v: number): P[] {
  const h = 5.4 + v;
  const out: P[] = [panel({ w: 2.6, y0: -0.4, y1: h, z: 1.2, seed: v + 2, course: 0.56, bond: 0.9, holes: [[-0.8, 2.6, 0.8, 4.4]], tide: 1.4 })];
  for (const s of [90, -90]) out.push({ ...panel({ w: 2.4, y0: -0.4, y1: h, z: 1.3, seed: v + 4 + s, course: 0.72, bond: 1.1 }), rot: [0, s, 0] } as P);
  out.push(lunette(0, 2.5, 3.5, 0.72, 1.12, VR.petrolDark), archRing(0, 3.5, 1.18, 0.72, 0.28, 0.16, 9, v));
  out.push({ shape: 'torus', bone: B, r: 0.62, tube: 0.075, segs: 18, sides: 4, pos: [0, 3.3, 1.26], rot: [90, 0, 0], color: VR.bronze, mat: 'metal' });
  for (let i = 0; i < 5; i++) out.push({ shape: 'cyl', bone: B, r: 0.045, h: 1.2, sides: 5, pos: [0, 3.3, 1.26], rot: [0, 0, i * 36 + 12], color: VR.verdi, mat: 'metal' });
  out.push(coping(3.0, h, 0.0, 0.26, 3.0, VR.limeLight), ...gable(3.0, 3.0, h + 0.24, 1.5, VR.verdiDark, v + 6, 0.04), ...pipe([[1.0, -0.4, 1.5], [1.0, 2.0, 1.5], [1.0, 2.5, 1.2]], 0.14, { color: VR.verdi }));
  out.push(lunette(-0.85, 1.3, 1.7, 0.2, 1.34, VR.glass, 'crystal', 0.75, 5), weed(-0.9, 0.2, 1.5, 6, 1.1, v + 3, { spread: 0.3 }));
  return out;
}

/** Boiler house of the canal works: two drums, stacks, a glowing gauge. */
function boilers(v: number): P[] {
  const out: P[] = [];
  for (const [i, x] of [-1.0, 1.0].entries()) {
    const h = 3.6 + ((i + v) % 2) * 1.2;
    out.push({ shape: 'lathe', bone: B, profile: [[0.98, -0.4], [0.98, 0.1], [0.86, 0.2], [0.86, h - 0.6], [0.7, h - 0.2], [0.34, h], [0.3, h + 0.9], [0.4, h + 1.0], [0.3, h + 1.02], [0, h + 0.7]], sides: 14, pos: [x, 0, 0], color: i === 0 ? VR.verdi : VR.bronze, mat: 'metal', smooth: 30 });
    for (let k = 0; k < 3; k++) out.push({ shape: 'torus', bone: B, r: 0.88, tube: 0.05, segs: 14, sides: 3, pos: [x, 0.7 + k * ((h - 1.5) / 2), 0], color: VR.bronzeDark, mat: 'metal' });
    out.push({ shape: 'cyl', bone: B, r: 0.26, h: 0.08, sides: 14, pos: [x, 1.5, 0.88], rot: [90, 0, 0], color: i === 0 ? VR.sea : VR.glass, emissive: 0.75, mat: 'crystal' }, { shape: 'torus', bone: B, r: 0.28, tube: 0.05, segs: 14, sides: 4, pos: [x, 1.5, 0.9], rot: [90, 0, 0], color: VR.bronzeLight, mat: 'metal' });
  }
  out.push(...pipe([[-1.0, 2.6, 0.7], [-1.0, 3.0, 1.0], [0, 3.1, 1.0], [1.0, 2.8, 0.8]], 0.15, { color: VR.verdiDark }), ...pipe([[1.9, -0.4, 0.4], [1.95, 2.2, 0.4], [1.6, 2.6, 0.2]], 0.18));
  return out;
}

export const LAKE = { house: 'vrb_house', tower: 'vrb_tower', ribs: 'vrb_ribs', colossus: 'vrb_colossus', low: 'vrb_low', lock: 'vrb_lock', boilers: 'vrb_boilers', reef: 'vrb_reef' } as const;

let done = false;
export function registerTown(): void {
  if (done) return;
  done = true;
  registerPropVisual(LAKE.house, { variants: 3, parts: (v) => leanParts(roofHouse(v)), castShadow: false, height: 3 });
  registerPropVisual(LAKE.tower, { variants: 3, parts: (v) => leanParts(tower(v)), castShadow: false, height: 8 });
  registerPropVisual(LAKE.ribs, { variants: 3, parts: (v) => leanParts(ribs(v)), castShadow: false, height: 4 });
  registerPropVisual(LAKE.colossus, { parts: colossus, castShadow: false, height: 4 });
  registerPropVisual(LAKE.low, { variants: 4, parts: (v) => leanParts(low(v)), castShadow: false, height: 1 });
  registerPropVisual(LAKE.lock, { variants: 2, parts: (v) => leanParts(lockTower(v)), castShadow: false, height: 7 });
  registerPropVisual(LAKE.boilers, { variants: 2, parts: (v) => leanParts(boilers(v)), castShadow: false, height: 5 });
  registerPropVisual(LAKE.reef, { variants: 3, castShadow: false, height: 2.4, parts: (v) => leanParts([
    { shape: 'sphere', bone: B, r: 1.1, detail: 1, squash: [1.2, 0.42, 1], noise: [0.24, 1.6, v + 2], color: VR.coralDark, mat: 'stone', smooth: 16 },
    ...coral(0, 0.3, 0, 2.3 - v * 0.3, v * 5 + 3, { arms: 6, r: 0.16, fork: 1, spread: 0.6 }),
    ...coral(0.8, 0.1, 0.5, 1.2, v + 13, { arms: 3, r: 0.1, fork: 1, color: VR.coralLight }),
    weed(-0.9, 0, 0.5, 6, 1.6, v + 5, { spread: 0.5, w: 0.09 }),
  ]) });
}
