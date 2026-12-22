/**
 * hub_library — a gabled house of books. Lesepult → Bestiarium → Archiv der Schwächen → Saal der Bossakten →
 * Verbotener Flügel. The silhouette is the steep gable with its rose window; it climbs storey by storey.
 */
import { place } from '../../../../models/compose';
import { hash } from '../../fluesterwald/growth';
import { arms, at, B, beam, block, boards, books, candle, chain, column, hanging, lamp, openBook, RK, roof, skull, sun, voussoirs, wall } from '../../shared/build';
import type { P } from '../../shared/build';
import { footing, gable, ladder, scaffold, site } from './common';

const INDIGO = 0x4b5580;

const lectern = (x: number, z: number, glow: boolean): P[] =>
  at([block(0.62, 0.12, 0.54, 0, 0, 0, 2700, { tone: RK.stoneDark }), { shape: 'lathe', bone: B, profile: [[0.2, 0.12], [0.09, 0.26], [0.08, 0.8], [0.18, 0.98]], sides: 10, color: RK.wood, mat: 'wood' }, { shape: 'box', bone: B, size: [0.62, 0.05, 0.44], pos: [0, 1.06, 0.02], rot: [22, 0, 0], color: RK.woodDark, mat: 'wood' }, ...openBook([0, 1.1, 0.03], [22, 0, 0], 1.15, glow), ...candle(-0.36, 0.98, -0.12, 0.16), ...candle(0.36, 0.98, -0.12, 0.1)], [x, 0.06, z], 6);

/** Open shelf (front +Z): `rows` boards of books, a few curiosities. */
const shelf = (x: number, z: number, w: number, rows: number, seed: number, yaw = 0, y0 = 0.08): P[] => {
  const h = rows * 0.5 + 0.1;
  const p: P[] = [{ shape: 'box', bone: B, size: [w, h, 0.05], pos: [0, h / 2, -0.17], color: 0x35281f, mat: 'wood' }, beam([-w / 2, 0, 0], [-w / 2, h + 0.08, 0], 0.05, seed), beam([w / 2, 0, 0], [w / 2, h + 0.08, 0], 0.05, seed + 1)];
  for (let r = 0; r <= rows; r++) p.push({ shape: 'box', bone: B, size: [w * 1.02, 0.05, 0.38], pos: [0, 0.05 + r * 0.5, 0], color: RK.wood, shade: 0.9 + hash(seed + r) * 0.2, mat: 'wood' });
  for (let r = 0; r < rows; r++) p.push(...books(-w / 2 + 0.08, w / 2 - 0.08 - (hash(seed + r * 5) > 0.6 ? 0.3 : 0), 0.08 + r * 0.5, 0.02, 0.4, seed + r * 31, 0.26));
  p.push(...at(books(-0.2, 0.16, 0, 0, 0.24, seed + 99), [w * 0.2, h + 0.03, 0]));
  return at(p, [x, y0, z], yaw);
};

/** Rose window: tracery of the eclipse, lit from inside. */
const rose = (r: number, pos: [number, number, number], glow: number): P[] => [
  { shape: 'cyl', bone: B, r, h: 0.06, sides: 26, pos, rot: [90, 0, 0], color: glow, emissive: 1 },
  { shape: 'torus', bone: B, r: r * 1.06, tube: r * 0.15, segs: 26, sides: 6, pos, rot: [90, 0, 0], color: RK.stoneLight, mat: 'stone', gloss: 0.055 },
  ...place([0, 30, 60, 90, 120, 150].map((a): P => ({ shape: 'box', bone: B, size: [r * 0.07, r * 2, 0.1], rot: [0, 0, a], color: RK.stoneDark, mat: 'stone', gloss: 0.055 })), { bone: B, pos }),
  { shape: 'cyl', bone: B, r: r * 0.34, h: 0.14, sides: 18, pos, rot: [90, 0, 0], color: RK.disc, mat: 'stone' },
  { shape: 'torus', bone: B, r: r * 0.4, tube: r * 0.05, segs: 20, sides: 4, pos: [pos[0], pos[1], pos[2] + 0.05], rot: [90, 0, 0], color: RK.gilt, mat: 'metal', gloss: 0.8 },
];

export function library(l: number): P[] {
  if (l === 0) return [...site(2710, INDIGO), ...at([...books(-0.3, 0.3, 0, 0, 0.3, 7), ...books(-0.2, 0.2, 0.31, 0, 0.26, 17)], [0.2, 0.04, 0.3], 14), ...lectern(-0.3, -0.35, false).slice(0, 4)];
  const out: P[] = [...footing(4.0, 3.2, -0.5, 2720, l >= 4 ? 1 : l * 0.22), ...lectern(0.75, 0.6, l >= 3)];
  if (l === 1) {
    out.push(...shelf(-0.75, -1.3, 1.7, 3, 2730, 8), ...shelf(1.15, -1.45, 1.0, 2, 2740, -12), ...at(books(-0.3, 0.3, 0, 0, 0.3, 27), [-1.35, 0.08, 0.35], 40), beam([-1.85, 0, -1.7], [-1.8, 2.5, -1.75], 0.05, 1, { round: true }), beam([1.8, 0, -1.7], [1.82, 2.4, -1.75], 0.05, 2, { round: true }), ...roof(3.9, 1.0, 0.34, [0, 2.62, -2.15], 0, { seed: 2750, rows: 2, color: 0x5c4638, mat: 'wood', holes: 0.16 }), ...lamp([-0.2, 2.24, -1.25], 1), beam([-1.95, 2.28, -1.2], [1.95, 2.24, -1.2], 0.05, 3, { round: true }), beam([-1.9, 0, -1.15], [-1.9, 2.26, -1.2], 0.045, 4, { round: true }), beam([1.88, 0, -1.15], [1.88, 2.22, -1.2], 0.045, 5, { round: true }));
    return out;
  }
  const clean = l >= 4;
  const eaves = l >= 4 ? 3.3 : 2.2;
  const ridge = eaves + 1.7;
  const w = 1.75;
  const front = -0.95;
  const courses = Math.round((eaves - 0.06) / 0.36);
  // open ground floor: shelves between two piers, the hall glows behind them
  out.push(...wall(-w - 0.2, -w + 0.28, front, 0.06, [courses, courses], { seed: 2760, thick: 0.5, bond: 0.48, clean }), ...wall(w - 0.28, w + 0.2, front, 0.06, [courses, courses], { seed: 2770, thick: 0.5, bond: 0.48, clean }));
  out.push({ shape: 'box', bone: B, size: [w * 2, eaves, 0.08], pos: [0, eaves / 2, -1.92], color: 0x2c2230, mat: 'stone' });
  out.push(...shelf(-0.82, -1.5, 1.36, l >= 4 ? 5 : 4, 2780), ...shelf(0.72, -1.55, 1.3, l >= 4 ? 5 : 4, 2790));
  out.push(beam([-w - 0.1, eaves + 0.02, front + 0.02], [w + 0.1, eaves + 0.02, front + 0.02], 0.1, 9));
  if (l >= 3) {
    // front gable in stone with the rose window
    const rows = 5;
    for (let c = 0; c < rows; c++) {
      const half = w * (1 - (c + 0.35) / rows);
      if (half < 0.2) continue;
      out.push(...wall(-half, half, front, eaves + 0.1 + c * 0.32, [1, 1], { seed: 2800 + c * 9, course: 0.32, thick: 0.34, bond: 0.5, clean, gaps: [[-0.42, 0.42, 1]] }));
    }
    out.push(...rose(0.46, [0, eaves + 0.66, front + 0.1], RK.gold));
  } else out.push(...gable(w, eaves, ridge, front, 31, 0.075), ...scaffold(-1.95, -0.3, 1.9, 0.8));
  // steep slate roof, two slopes along z
  for (const s of [-1, 1]) out.push(...roof(1.5, w + 0.28, ridge - eaves + 0.3, [0, ridge + 0.14, -1.55], s * 90, { seed: 2810 + s, rows: 5, color: 0x505478, w: 0.38, holes: l === 2 ? 0.1 : 0 }));
  out.push(beam([0, ridge + 0.16, -2.35], [0, ridge + 0.16, -0.72], 0.07, 12, { color: RK.gilt, mat: 'metal' }), ...at(sun(0.16, [0, 0.3, 0], [90, 0, 0], RK.corona, 1), [0, ridge + 0.1, front + 0.16]));
  out.push(...lamp([-0.05, eaves - 0.06, front + 0.12], 1.1), ...ladder(1.0, -0.95, 2.0, 0.35));
  if (l >= 3) {
    out.push(...at(skull([0, 0, 0], [16, 0, 0], 0.7, 1.1), [-1.75, 1.75, front + 0.36]), ...hanging(0.52, 1.25, INDIGO, [1.77, 2.1, front + 0.34], { seed: 4, torn: 0.1 }), ...at([...boards(4, 0.16, 0.05, 0.86, [0, 0.72, 0], [0, 90, 0], 3), beam([-0.36, 0, 0], [-0.36, 0.7, 0], 0.045, 1), beam([0.36, 0, 0], [0.36, 0.7, 0], 0.045, 2), ...openBook([-0.12, 0.76, 0.0], [0, 24, 0], 0.7), ...candle(0.26, 0.75, -0.1, 0.18)], [-0.95, 0.06, 0.5], -10));
  }
  if (l >= 4) {
    // second storey gallery with its arcade, trophies of the great files
    for (const x of [-0.88, 0, 0.88]) out.push(...column(0.62, 0.085, x, front + 0.12, 2.2, false, true));
    out.push(block(3.7, 0.14, 0.5, 0, 2.1, front + 0.1, 2830, { clean: true, tone: RK.stoneLight }), ...at(arms('shield', [0, 0, 0], [0, 0, 0], 0.7), [-1.77, 2.62, front + 0.32]), ...at(arms('shield', [0, 0, 0], [0, 0, 0], 0.7), [1.77, 2.62, front + 0.32]));
  }
  if (l >= 5) {
    // the forbidden wing: a chained round tower with a violet-black door
    const tx = 2.0;
    const tz = -1.75;
    out.push({ shape: 'lathe', bone: B, profile: [[0.86, 0], [0.76, 0.3], [0.72, 4.3], [0.88, 4.5], [0.88, 4.66]], sides: 20, pos: [tx, 0, tz], color: RK.stoneDark, mat: 'stone', gloss: 0.055, smooth: 40 });
    for (let c = 0; c < 10; c++) for (let i = 0; i < 5; i++) if (hash(c * 7 + i) > 0.42) out.push(...at([block(0.46, 0.36, 0.16, 0, 0.3 + c * 0.41, 0.68, 2850 + c * 5 + i, { clean: true })], [tx, 0, tz], -80 + i * 40 + (c % 2) * 20));
    for (let k = 0; k < 3; k++) out.push({ shape: 'lathe', bone: B, profile: [[1.02 - k * 0.32, 4.62 + k * 0.62], [0.7 - k * 0.32, 5.4 + k * 0.62]], sides: 24, lobes: 12, lobeDepth: 0.03, pos: [tx, 0, tz], color: k % 2 ? 0x3c3f5e : 0x505478, mat: 'stone', gloss: 0.055, smooth: 20 });
    out.push({ shape: 'crystal', bone: B, r: 0.07, h: 0.5, sides: 6, pos: [tx, 7.0, tz], color: RK.gilt, mat: 'metal', gloss: 0.8 });
    for (const y of [1.5, 3.2]) out.push(...at([{ shape: 'extrude', bone: B, outline: [[-0.15, 0], [0.15, 0], [0.15, 0.46], [0, 0.68], [-0.15, 0.46]], depth: 0.1, color: y < 2 ? 0x1a1220 : RK.gold, emissive: y < 2 ? undefined : 1, mat: y < 2 ? 'stone' : undefined, smooth: 0 }], [tx - 0.1, y, tz + 0.78]));
    out.push(...chain([tx - 0.76, 2.4, tz + 0.3], [tx + 0.7, 1.3, tz + 0.4], -0.0, 12, 0.07).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], tz + Math.sqrt(Math.max(0.04, 0.74 - (p.pos![0] - tx) ** 2))] }) as P), ...chain([tx - 0.76, 1.3, tz + 0.3], [tx + 0.7, 2.4, tz + 0.4], 0, 12, 0.07).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], tz + Math.sqrt(Math.max(0.04, 0.74 - (p.pos![0] - tx) ** 2))] }) as P));
    out.push(...voussoirs(0, eaves + 0.66, front + 0.14, 0.66, 11, { a0: 0, a1: 180, size: [0.2, 0.16, 0.2], seed: 2870, clean: true }));
  }
  return out;
}
