/**
 * Wall bays of the five themes: pieces of 1, 2 and 3 m that stand in front of the wall mass (face +Z, back at z = 0,
 * feet at y = 0). Three heights follow from what lies behind: `low` parapets towards the camera, `mid` and `full`.
 *
 *   gassen       town houses: timber frame over stone, shutters, one lamp too many, slate eaves
 *   richthof     panelled court: niches full of registers, pointed blind arches, a gold string course
 *   knochenfeld  ramparts of the counted: skulls in courses, long bones as lacing, ribs over the crown
 *   sonnenhof    palace wall: dark ashlar between gold pilasters, blackened suns
 *   schwelle     the last jambs: black marble with seams through which the corona shines
 */
import { tine } from '../../../models/anatomy';
import { leanParts } from '../../../models/recipes/versunkenes_reich/lean';
import type { PartDef } from '../../../models/types';
import { registerPropVisual } from '../../props';
import { archRing, capstones, coping, hipCap, lunette, panel, pilaster, plane } from '../versunkenes_reich/stone';
import { FI } from './palette';
import type { FiTheme } from './palette';
import { B, bone, box, candle, hash, head, pair, plank, post, st, sunRelief, turn } from './pieces';
import type { P } from './pieces';
import { pane } from './propsCity';
import { folios } from './propsCourt';

export type WallClass = 'low' | 'mid' | 'full';
export const WALL_HEIGHT: Record<FiTheme, Record<WallClass, number>> = {
  gassen: { low: 0.75, mid: 2.1, full: 3.6 },
  richthof: { low: 0.8, mid: 2.2, full: 3.8 },
  knochenfeld: { low: 0.55, mid: 1.5, full: 2.5 },
  sonnenhof: { low: 0.8, mid: 2.3, full: 4.0 },
  schwelle: { low: 0.6, mid: 1.8, full: 3.4 },
};
export const WALL_VARIANTS = 4;
export const wallId = (theme: FiTheme, cls: WallClass, w: number): string => `fiw_${theme}_${cls}_${w}`;

const tb = (a: [number, number, number], b: [number, number, number], r: number, seed: number): P => post(a, b, r, seed, FI.woodDark);
/** Rows of slates that lie forward over the wall head. */
export function slates(w: number, y: number, z: number, rows: number, seed: number, run = 0.3, drop = 0.24): P[] {
  const out: P[] = [];
  for (let r = 0; r < rows; r++) {
    const n = Math.round(w / 0.42);
    const step = w / n;
    for (let i = 0; i < n; i++) {
      const off = r % 2 ? step * 0.0 : 0;
      const k = hash(seed + r * 17 + i * 3);
      if (k < 0.04) continue;
      out.push({ shape: 'rbox', bone: B, segs: 0, size: [step - 0.02, 0.055, run * 1.5], pos: [-w / 2 + (i + 0.5) * step + off, y + r * drop + (k - 0.5) * 0.03, z - r * run], rot: [38, (k - 0.5) * 5, (hash(seed + i + r * 5) - 0.5) * 4], round: 0.3, color: r % 2 ? FI.slate : FI.slateDark, shade: 0.86 + k * 0.4, mat: 'stone', smooth: 0 });
    }
  }
  return out;
}

function house(w: number, cls: WallClass, h: number, v: number): P[] {
  const seed = w * 41 + v * 13 + (cls === 'full' ? 7 : 2);
  if (cls === 'low') {
    const out: P[] = [panel({ w, y1: h - 0.15, seed, course: 0.3, bond: 0.56, color: FI.stoneDark }), capstones(w, h - 0.17, -0.02, 0.17, 0.4, seed, FI.stone)];
    if (v === 1) out.push(...candle(-w * 0.24, 0.02, 0.16, seed, true, h), ...candle(-w * 0.24 + 0.14, -0.08, 0.1, seed + 1, true, h));
    return out;
  }
  const plaster = [FI.plaster, FI.plasterDark, 0x8c8390, 0x9b8c84][(v + w) % 4]!;
  const lit = v === 0 && w >= 2;
  const base = cls === 'full' ? 0.62 : 0.5;
  const out: P[] = [plane(w, 0, h, 0.05, plaster, 'stone'), panel({ w, y1: base, seed, course: 0.31, bond: 0.56, z: 0.13, color: FI.stoneDark })];
  const top = h - 0.34;
  // frame: sill, posts, rail, braces
  out.push(tb([-w / 2, base + 0.05, 0.12], [w / 2, base + 0.05, 0.12], 0.075, seed), tb([-w / 2, top, 0.12], [w / 2, top, 0.12], 0.085, seed + 1));
  for (let i = 0; i <= w; i++) if (i === 0 || i === w || w === 3) out.push(tb([-w / 2 + i * 0.985 + 0.02 * w, base, 0.12], [-w / 2 + i * 0.985 + 0.02 * w, top, 0.12], 0.07, seed + i));
  if (cls === 'full') {
    const my = 2.06;
    out.push(tb([-w / 2, my, 0.17], [w / 2, my, 0.17], 0.1, seed + 5));
    for (let i = 0; i < w * 2; i++) out.push(box([0.13, 0.13, 0.24], [-w / 2 + 0.25 + i * 0.5, my - 0.13, 0.17], FI.woodDark, 'wood', undefined, 0.86 + hash(seed + i) * 0.26));
    if (w === 3) {
      if (v % 2 === 0) {
        out.push(lunette(-1.0 + 0.03, 0, 1.42, 0.42, 0.16, v === 2 ? FI.void : FI.woodDark, 'wood', 0, 8), archRing(-0.97, 1.42, 0.13, 0.42, 0.15, 0.13, 7, seed, FI.stone), ...[-1, 1].map((s) => st([0.16, 1.42, 0.2], [-0.97 + s * 0.5, 0.71, 0.17], seed + s, { color: FI.stone })), st([1.2, 0.14, 0.5], [-0.97, 0.05, 0.3], seed, { color: FI.stoneDark }));
        if (v === 0) for (let i = 0; i < 4; i++) out.push(plank([0.19, 1.6 + Math.min(i, 3 - i) * 0.12, 0.05], [-1.27 + i * 0.2, 0.84 + Math.min(i, 3 - i) * 0.06, 0.2], seed + i));
      } else out.push(...pane(-0.98, 0.95, 0.12, 0.6, 0.8, false, seed));
      out.push(...pane(0.98, 0.95, 0.12, 0.6, 0.8, false, seed + 1), ...pane(0, 2.36, 0.12, 0.6, 0.72, lit, seed + 2), tb([-1.42, my + 0.08, 0.12], [-0.56, top - 0.05, 0.12], 0.055, seed + 7), tb([1.42, my + 0.08, 0.12], [0.56, top - 0.05, 0.12], 0.055, seed + 8));
    } else if (w === 2) out.push(...pane(0, 0.95, 0.12, 0.62, 0.84, lit, seed + 3), ...pane(0, 2.36, 0.12, 0.56, 0.7, false, seed + 4));
    else out.push(tb([-0.42, my + 0.08, 0.12], [0.4, top - 0.05, 0.12], 0.055, seed + 7), tb([0.42, base + 0.1, 0.12], [-0.4, my - 0.2, 0.12], 0.055, seed + 8));
  } else if (w >= 2) out.push(...pane(0, 0.82, 0.12, 0.6, 0.62, lit, seed + 3));
  else out.push(tb([-0.42, base + 0.1, 0.12], [0.4, top - 0.08, 0.12], 0.055, seed + 8));
  out.push(...slates(w, h - 0.26, 0.34, 3, seed));
  if (v === 3 && cls === 'full') out.push(post([w * 0.3, 2.9, 0.1], [w * 0.3, 2.9, 0.62], 0.03, 3, FI.iron), turn([[0.02, 0.26], [0.13, 0.18], [0.1, 0], [0.04, -0.03], [0, -0.03]], [w * 0.3, 2.52, 0.6], FI.ironLight, 'metal', 6, { smooth: 0 }), box([0.02, 0.16, 0.02], [w * 0.3, 2.8, 0.6], FI.iron, 'metal'));
  return out;
}

function court(w: number, cls: WallClass, h: number, v: number): P[] {
  const seed = w * 29 + v * 17 + (cls === 'full' ? 5 : 1);
  const out: P[] = [];
  if (cls === 'low') {
    // rail of the court: turned balusters under a heavy hand rail
    out.push(plank([w, 0.16, 0.34], [0, 0.07, 0], seed, undefined, FI.woodDark), plank([w, 0.13, 0.36], [0, h - 0.07, 0], seed + 1, undefined, FI.woodLight), box([w, 0.03, 0.02], [0, h - 0.07, 0.19], FI.goldLight, 'metal'));
    for (let i = 0; i < w * 3; i++) out.push(turn([[0.07, 0.14], [0.035, 0.22], [0.075, 0.36], [0.03, 0.52], [0.06, h - 0.13]], [-w / 2 + (i + 0.5) / 3, 0, 0.02], FI.wood, 'wood', 6, { shade: 0.88 + hash(seed + i) * 0.24 }));
    return out;
  }
  const base = 0.24;
  const niche = cls === 'full' && w === 3 && v < 2;
  out.push(plane(w, 0, h, 0.04, FI.woodDark, 'wood'), st([w, base, 0.3], [0, base / 2, 0.08], seed, { color: FI.stoneDark, round: 0.1 }));
  const field = (x: number, fw: number, y0: number, y1: number, tone: number): void => {
    out.push(box([fw - 0.1, y1 - y0 - 0.1, 0.07], [x, (y0 + y1) / 2, 0.07], FI.wood, 'wood', undefined, tone), { shape: 'rbox', bone: B, segs: 0, size: [fw - 0.34, y1 - y0 - 0.36, 0.07], round: 0.5, pos: [x, (y0 + y1) / 2, 0.11], color: FI.woodLight, shade: tone * 0.86, mat: 'wood', smooth: 0 });
  };
  const rail = cls === 'full' ? 1.24 : 0.96;
  if (niche) {
    const y0 = base;
    const y1 = 3.0;
    out.push(box([2.2, y1 - y0, 0.04], [0, (y0 + y1) / 2, 0.06], FI.void, 'wood'));
    for (let i = 0; i < 5; i++) out.push(...folios(-1.06, 1.06, y0 + 0.04 + i * 0.54, 0.2, 0.46, seed * 3 + i * 7, 0.26), plank([2.2, 0.06, 0.36], [0, y0 + i * 0.54 + 0.01, 0.2], seed + i, undefined, FI.woodDark));
    out.push(...pair(plank([0.2, h - 0.6, 0.46], [1.2, (h - 0.6) / 2 + 0.1, 0.16], seed + 9)), box([2.6, 0.12, 0.5], [0, y1 + 0.04, 0.16], FI.woodLight, 'wood'));
  } else {
    for (let i = 0; i < w; i++) {
      const x = -w / 2 + i + 0.5;
      field(x, 1, base, rail, 0.88 + hash(seed + i) * 0.22);
      if (cls === 'full') {
        // pointed blind arch in every upper field
        const y0 = rail + 0.12;
        const top = h - 0.62;
        out.push({ shape: 'extrude', bone: B, outline: [[-0.4, 0], [0.4, 0], [0.4, top - y0 - 0.56], [0.24, top - y0 - 0.2], [0, top - y0], [-0.24, top - y0 - 0.2], [-0.4, top - y0 - 0.56]], depth: 0.07, bevel: 0.02, pos: [x, y0, 0.07], color: FI.wood, shade: 0.9 + hash(seed + i * 3) * 0.2, mat: 'wood', smooth: 0 }, { shape: 'extrude', bone: B, outline: [[-0.27, 0.12], [0.27, 0.12], [0.27, top - y0 - 0.62], [0, top - y0 - 0.2], [-0.27, top - y0 - 0.62]], depth: 0.04, pos: [x, y0, 0.12], color: v === 2 && i === 1 ? FI.cloth : 0x2f2536, mat: 'wood', smooth: 0 });
      } else field(x, 1, rail, h - 0.34, 0.9 + hash(seed + i + 9) * 0.2);
    }
  }
  for (let i = 0; i <= w; i++) if (!niche || i === 0 || i === w) out.push(box([0.14, h - 0.3, 0.17], [Math.max(-w / 2 + 0.07, Math.min(w / 2 - 0.07, -w / 2 + i)), h / 2, 0.1], FI.woodDark, 'wood'));
  if (!niche) out.push(coping(w, rail - 0.03, 0.08, 0.09, 0.24, FI.goldLight, 'metal'));
  out.push(coping(w, h - 0.42, 0.1, 0.16, 0.36, FI.woodLight, 'wood'), coping(w, h - 0.26, 0.12, 0.26, 0.52, FI.woodDark, 'wood'), box([w, 0.04, 0.02], [0, h - 0.13, 0.385], FI.goldLight, 'metal'));
  if (v === 3 && w === 3 && cls === 'full') out.push(...sunRelief([0, h - 0.95, 0.2], 0.3, { rays: 12, ray: 0.2, depth: 0.06, sides: 14 }));
  return out;
}

function rampart(w: number, cls: WallClass, h: number, v: number): P[] {
  const seed = w * 53 + v * 19 + (cls === 'full' ? 11 : cls === 'mid' ? 5 : 1);
  const out: P[] = [];
  const n = w + 1;
  // body: packed earth and lime, bulging
  for (let i = 0; i < n; i++) out.push({ shape: 'sphere', bone: B, r: 1, detail: 1, squash: [w / n * 0.86, h * 0.62, 0.42 + h * 0.06], pos: [-w / 2 + ((i + 0.5) * w) / n, h * 0.4, -0.02 + (hash(seed + i) - 0.5) * 0.12], noise: [0.16, 2.2, seed % 30 + i], color: FI.boneDark, shade: 0.84 + hash(seed + i * 3) * 0.2, mat: 'bone', smooth: 34 });
  const rows = cls === 'full' ? 4 : cls === 'mid' ? 2 : 1;
  for (let r = 0; r < rows; r++) {
    const y = cls === 'low' ? 0.3 : 0.32 + r * 0.56;
    const m = Math.round(w / 0.46);
    for (let i = 0; i < m; i++) {
      const k = hash(seed + r * 23 + i * 7);
      if (k < 0.24) continue;
      const x = -w / 2 + (i + 0.5 + (r % 2) * 0.4) * (w / m) + (k - 0.5) * 0.1;
      if (Math.abs(x) > w / 2 - 0.08) continue;
      out.push(...head([x, y + (hash(seed + i + r) - 0.5) * 0.12, 0.42 + h * 0.03 - (y / h) * 0.16], 0.36 + k * 0.1, (hash(seed + i * 5) - 0.5) * 60, seed + r * 9 + i, { pitch: -4, dark: r % 2 === 1 }));
    }
    // lacing courses of thigh bones between the skulls
    if (r < rows - 1 || cls === 'low') for (let i = 0; i < w; i++) out.push(bone([-w / 2 + i + 0.08, y + 0.27, 0.42 - (y / h) * 0.14], [-w / 2 + i + 0.92, y + 0.25 + (hash(seed + i + 40) - 0.5) * 0.14, 0.44 - (y / h) * 0.14], 0.045, i % 2 === 0));
  }
  const spikes = cls === 'low' ? w : w * 2;
  for (let i = 0; i < spikes; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / spikes + (hash(seed + i * 9) - 0.5) * 0.2;
    const l = (cls === 'full' ? 1.05 : cls === 'mid' ? 0.7 : 0.3) * (0.6 + hash(seed + i * 11) * 0.7);
    const lean = (hash(seed + i * 13) - 0.5) * 0.5;
    out.push(tine(B, [[x, h * 0.72, 0.1], [x + lean * 0.4, h * 0.86 + l * 0.6, 0.34], [x + lean, h * 0.8 + l, 0.16]], cls === 'low' ? 0.05 : 0.075, { sides: 5, subdiv: 1, color: i % 3 === 0 ? FI.boneMid : FI.bone, mat: 'bone' }));
  }
  return out;
}

function palace(w: number, cls: WallClass, h: number, v: number): P[] {
  const seed = w * 31 + v * 23 + (cls === 'full' ? 9 : 3);
  if (cls === 'low') return [panel({ w, y1: h - 0.18, seed, course: 0.6, bond: 1.0, color: FI.marble, relief: 0.03 }), coping(w, h - 0.2, 0.0, 0.2, 0.46, FI.stoneDark), box([w, 0.04, 0.02], [0, h - 0.1, 0.24], FI.goldLight, 'metal'), ...(v === 1 ? sunRelief([0, 0.32, 0.16], 0.16, { rays: 10, ray: 0.12, depth: 0.04, sides: 12 }) : [])];
  const out: P[] = [panel({ w, y0: 0.4, y1: h - 0.62, seed, course: 0.52, bond: 0.98, z: 0.08, relief: 0.03, color: FI.stoneDark, holes: cls === 'full' && w === 3 && v < 2 ? [[-0.72, 0, 0.72, 2.6]] : [] }), st([w, 0.42, 0.42], [0, 0.2, 0.1], seed, { color: FI.marble, round: 0.1 }), coping(w, 0.4, 0.06, 0.1, 0.36, FI.goldLight, 'metal')];
  if (cls === 'full') {
    if (w === 3) {
      for (const x of [-1.2, 1.2]) out.push(...pilaster(x, 0.16, 0.42, h - 1.0, 0.17, FI.stone, FI.goldLight));
      if (v < 2) out.push(lunette(0, 0.42, 1.9, 0.66, 0.03, v === 0 ? FI.void : 0x2a2240, 'metal', 0, 10), archRing(0, 1.9, 0.07, 0.66, 0.2, 0.16, 11, seed, FI.stoneLight), ...sunRelief([0, 1.86, 0.14], 0.32, { rays: 16, ray: 0.24, depth: 0.05, sides: 16 }), ...(v === 1 ? [turn([[0.2, 0], [0.13, 0.1], [0.24, 0.5], [0.15, 0.78], [0.2, 0.86], [0, 0.8]], [0, 0.42, 0.24], FI.verdi, 'metal', 10)] : candle(-0.2, 0.3, 0.3, 3, true, 0.42).concat(candle(0.14, 0.34, 0.2, 5, true, 0.42), candle(0.32, 0.26, 0.26, 7, true, 0.42))));
      else out.push(...sunRelief([0, 2.05, 0.14], 0.5, { rays: 16, ray: 0.4, depth: 0.06, sides: 18 }));
    } else if (w === 2) out.push(...sunRelief([0, 2.3, 0.13], 0.3, { rays: 12, ray: 0.24, depth: 0.05, sides: 14 }));
    else out.push(...pilaster(0, 0.16, 0.42, h - 1.0, 0.17, FI.stone, FI.goldLight));
  } else if (w === 3) out.push(...pair(st([0.3, h - 1.0, 0.18], [1.25, h / 2 - 0.1, 0.12], seed, { color: FI.stone })), ...sunRelief([0, 1.12, 0.13], 0.26, { rays: 12, ray: 0.2, depth: 0.05, sides: 14 }));
  out.push(coping(w, h - 0.62, 0.08, 0.18, 0.4, FI.stone), coping(w, h - 0.44, 0.1, 0.12, 0.5, FI.goldLight, 'metal'), coping(w, h - 0.32, 0.1, 0.32, 0.62, FI.stoneLight));
  return out;
}

function jamb(w: number, cls: WallClass, h: number, v: number): P[] {
  const seed = w * 37 + v * 7 + (cls === 'full' ? 3 : 1);
  const out: P[] = [panel({ w, y1: h - 0.1, seed, course: 0.85, bond: 1.3, z: 0.08, relief: 0.06, color: FI.marble, joint: 0.05 })];
  // seams through which the corona shines
  const pts: [number, number][] = [[-w * 0.3, 0.05], [-w * 0.1, h * 0.3], [-w * 0.18, h * 0.55], [w * 0.12, h * 0.8], [w * 0.06, h]];
  for (let i = 0; i < pts.length - 1; i++) out.push({ shape: 'loft', bone: B, path: [[pts[i]![0], pts[i]![1], 0.14, 0.012 + i * 0.005], [pts[i + 1]![0], pts[i + 1]![1], 0.14, 0.017 + i * 0.005]], sides: 4, subdiv: 0, color: FI.corona, emissive: 0.7 });
  for (let i = 0; i < w; i++) out.push(st([0.8, 0.3 + hash(seed + i) * 0.5, 0.5], [-w / 2 + i + 0.5, h + 0.05 + hash(seed + i) * 0.1, -0.1], seed + i, { color: FI.marbleDark, rot: [0, 0, (hash(seed + i * 3) - 0.5) * 12], taper: 0.7 }));
  return out;
}

function corner(theme: FiTheme, cls: WallClass, v: number): P[] {
  const h = WALL_HEIGHT[theme][cls];
  const seed = v * 7 + (cls === 'full' ? 3 : 1);
  switch (theme) {
    case 'gassen':
      return cls === 'low' ? [st([0.52, h, 0.52], [0, h / 2, 0], seed, { color: FI.stone }), ...hipCap(0.6, h - 0.04, 0.24, seed, FI.stoneLight)] : [post([0, 0, 0], [0, h - 0.2, 0], 0.17, seed, FI.woodDark), st([0.5, 0.6, 0.5], [0, 0.28, 0], seed, { color: FI.stoneDark }), tine(B, [[0, h - 0.9, 0.1], [0.05, h - 0.55, 0.26], [0.0, h - 0.2, 0.42]], 0.11, { sides: 5, color: FI.woodDark, mat: 'wood', tip: 0.055 })];
    case 'richthof':
      return [st([0.46, 0.26, 0.46], [0, 0.12, 0], seed, { color: FI.stoneDark }), turn([[0.18, 0.24], [0.15, 0.4], [0.16, h * 0.6], [0.13, h - 0.4], [0.24, h - 0.2], [0.24, h], [0, h]], [0, 0, 0], FI.woodDark, 'wood', 10), { shape: 'torus', bone: B, r: 0.17, tube: 0.03, segs: 12, sides: 4, pos: [0, h - 0.45, 0], color: FI.goldLight, mat: 'metal' }, ...(cls === 'low' ? [turn([[0.1, 0], [0.13, 0.1], [0.06, 0.2], [0.12, 0.3], [0, 0.42]], [0, h, 0], FI.goldLight, 'metal', 8)] : [])];
    case 'knochenfeld':
      return [{ shape: 'sphere', bone: B, r: 1, detail: 1, squash: [0.5, h * 0.62, 0.5], pos: [0, h * 0.36, 0], noise: [0.12, 2.6, seed], color: FI.boneDark, mat: 'bone', smooth: 34 }, ...[0, 1, 2, 3].flatMap((i) => head([Math.sin(i * 1.571 + 0.4) * 0.46, 0.3 + (i % 2) * h * 0.24, Math.cos(i * 1.571 + 0.4) * 0.46], 0.36, i * 90 + 23, seed + i)), tine(B, [[0, h * 0.6, 0], [0.12, h * 1.0, 0.1], [0.02, h * 1.1 + (cls === 'low' ? 0.3 : 0.9), 0.06]], 0.11, { sides: 5, color: FI.bone, mat: 'bone' })];
    case 'sonnenhof':
      return [st([0.66, 0.5, 0.66], [0, 0.22, 0], seed, { color: FI.marble }), st([0.5, h - 0.6, 0.5], [0, h / 2 + 0.1, 0], seed + 1, { color: FI.stone, round: 0.08 }), coping(0.62, h - 0.3, 0, 0.12, 0.62, FI.goldLight, 'metal'), ...hipCap(0.72, h - 0.18, 0.34, seed, FI.stoneLight), ...(cls === 'low' ? [turn([[0.08, 0], [0.13, 0.12], [0, 0.34]], [0, h + 0.12, 0], FI.goldLight, 'metal', 8)] : [])];
    default:
      return [st([0.7, h, 0.7], [0, h / 2, 0], seed, { color: FI.marble, round: 0.1, taper: 0.8 }), { shape: 'crystal', bone: B, r: 0.1, h: 0.4, sides: 5, pos: [0, h + 0.2, 0], color: FI.corona, emissive: 0.8 }];
  }
}

let done = false;
export function registerWalls(): void {
  if (done) return;
  done = true;
  const make: Record<FiTheme, (w: number, cls: WallClass, h: number, v: number) => PartDef[]> = { gassen: house, richthof: court, knochenfeld: rampart, sonnenhof: palace, schwelle: jamb };
  for (const theme of Object.keys(make) as FiTheme[]) for (const cls of ['low', 'mid', 'full'] as const) {
    const h = WALL_HEIGHT[theme][cls];
    for (const w of [1, 2, 3]) registerPropVisual(wallId(theme, cls, w), { variants: WALL_VARIANTS, castShadow: false, height: h, parts: (v) => leanParts(make[theme](w, cls, h, v)) });
    registerPropVisual(wallId(theme, cls, 0), { variants: 2, castShadow: false, height: h, parts: (v) => leanParts(corner(theme, cls, v)) });
  }
}
