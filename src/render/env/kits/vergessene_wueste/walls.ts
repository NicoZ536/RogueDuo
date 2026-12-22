/**
 * Wall bays of the built themes, 1 / 2 / 3 m wide (face +Z, back at z = 0, feet at y = 0), in three heights so that
 * nothing hides the players: `low` parapets towards the camera, `mid`, `full`.
 *
 *   stadt   house fronts: worn sandstone, beam ends, doors and windows full of sand, torn blinds
 *   gruft   magazines: rows of empty pigeon holes between pilasters, brass number plates without numbers
 *   archiv  bookcases built into the wall, a rail and a ladder, a gallery with balusters on top
 */
import { propVisuals, registerPropVisual } from '../../props';
import type { ChunkedMesh } from '../../ink/chunks';
import { pair, sheet } from '../shared/build';
import { archRing, coping, lunette, panel, plane } from '../versunkenes_reich/stone';
import { VW } from './palette';
import { B, drift, gear, hash, scroll, stone, volumes } from './pieces';
import { dome } from './props';
import type { P } from './pieces';

export type WallClass = 'low' | 'mid' | 'full';
export type Built = 'stadt' | 'gruft' | 'archiv';
export const WALL_HEIGHT: Record<Built, Record<WallClass, number>> = {
  stadt: { low: 0.7, mid: 2.0, full: 3.1 },
  gruft: { low: 0.75, mid: 1.9, full: 3.0 },
  archiv: { low: 0.85, mid: 2.1, full: 3.5 },
};
export const WALL_VARIANTS = 5;
export const wallId = (theme: Built, cls: WallClass, w: number): string => `vww_${theme}_${cls}_${w}`;
const cop = (w: number, y: number, z: number, h: number, d: number, color: number = VW.stoneLight, mat: 'stone' | 'metal' | 'wood' = 'stone'): P => coping(w, y, z, h, d, color, mat);

// ── town ───────────────────────────────────────────────────────────────────────────────────────────────────

const FRONT = [0xbfa577, 0xb0946a, 0xc7b08a, 0xa98b66] as const;
function house(w: number, cls: WallClass, h: number, v: number): P[] {
  const seed = w * 41 + v * 13 + (cls === 'full' ? 7 : 2);
  const tone = FRONT[(v + w) % 4] as number;
  if (cls === 'low') return [panel({ w, y1: h - 0.14, seed, course: 0.3, bond: 0.7, color: VW.stone, z: 0.1 }), cop(w, h - 0.16, -0.14, 0.17, 0.62, VW.stoneLight), drift(w * (hash(seed) - 0.5) * 0.7, 0.2, 0.7 * Math.min(1.6, w), 0.42, 0.34, seed)];
  const out: P[] = [];
  const holes: [number, number, number, number][] = [];
  const jamb = (x: number, y: number, hw: number, hh: number, s: number): P[] => [...[-1, 1].map((k): P => stone([0.16, hh, 0.2], [x + k * (hw + 0.07), y + hh / 2, 0.1], s + k, { color: VW.stoneLight, round: 0.15 })), stone([hw * 2 + 0.5, 0.2, 0.26], [x, y + hh + 0.09, 0.11], s + 3, { color: VW.stoneLight, round: 0.2 })];
  const door = (x: number, hh: number, open: boolean): void => {
    holes.push([x - 0.62, 0, x + 0.62, hh + 0.16]);
    out.push(plane(0.96, 0, hh, 0.02, VW.black, 'cloth', x), ...jamb(x, 0, 0.48, hh, seed + 11));
    if (!open) for (let i = 0; i < 3; i++) out.push({ shape: 'box', bone: B, size: [0.29, hh - 0.04 - hash(seed + i) * 0.5 * (i === 1 ? 1 : 0), 0.06], pos: [x - 0.31 + i * 0.31, hh / 2, 0.06], color: VW.woodLight, shade: 0.86 + hash(seed + i * 3) * 0.3, mat: 'wood' });
    else out.push(sheet((u, q) => [x - 0.46 + u * 0.92, hh - q * hh * (0.6 + 0.2 * Math.sin(u * 7 + seed)), 0.07 + Math.sin(u * 14) * 0.025], 7, 4, v % 2 === 0 ? VW.cloth : VW.clothBlue, { band: (u) => (u < 0.12 || u > 0.88 ? 0.7 : 1) }));
    out.push(drift(x + 0.1, 0.25, 0.86, 0.6, 0.5, seed + 4));
  };
  const win = (x: number, y: number, ww: number, hh: number, blind: boolean): void => {
    holes.push([x - ww / 2 - 0.16, y - 0.06, x + ww / 2 + 0.16, y + hh + 0.12]);
    out.push(plane(ww, y, y + hh, 0.03, VW.black, 'cloth', x), ...jamb(x, y, ww / 2, hh, seed + Math.round(y * 9)), stone([ww + 0.4, 0.12, 0.32], [x, y - 0.05, 0.14], seed + 8, { color: VW.stoneLight, round: 0.3 }));
    for (const k of [-0.25, 0.25]) out.push({ shape: 'box', bone: B, size: [0.04, hh, 0.04], pos: [x + k * ww, y + hh / 2, 0.07], color: VW.wood, mat: 'wood' });
    if (blind) out.push(sheet((u, q) => [x - ww * 0.6 + u * ww * 1.2, y + hh + 0.02 - q * hh * 0.62, 0.16 + q * 0.42 + Math.sin(u * 12 + seed) * 0.02], 6, 2, VW.linen, { band: (u) => (Math.floor(u * 6) % 2 === 0 ? 1.04 : 0.76) }));
    else out.push({ ...drift(0, 0, ww * 0.6, 0.22, 0.16, seed + 6), pos: [x, y - 0.02, 0.12] } as P);
  };
  if (cls === 'full') {
    if (w === 3) {
      door(-0.66, 1.74, v % 2 === 1);
      win(0.86, 0.95, 0.56, 0.72, v === 2);
      win(0.1 + (v % 2) * 0.6, 2.18, 0.42, 0.5, false);
    } else if (w === 2) {
      if (v < 2) win(0, 1.0, 0.7, 0.86, v === 0);
      else if (v === 2) door(0.1, 1.7, true);
    } else if (v % 2 === 0) win(0, 1.4, 0.4, 0.62, false);
  } else if (w >= 2 && v % 2 === 0) door(0, 1.45, v === 0);
  out.unshift(plane(w, 0, h, 0.03, tone));
  out.push(panel({ w, y1: 0.7, seed, course: 0.34, bond: 0.74, z: 0.13, color: VW.stoneMid, holes }));
  // plaster above, worn off in fields where the stones show
  out.push(panel({ w, y0: 0.7, y1: h - 0.42, seed: seed + 3, course: 0.3, bond: 0.62, z: 0.08, relief: 0.03, color: tone, holes: [...holes, [-w, 1.3 + hash(seed) * 0.5, w * (hash(seed + 2) - 0.55), h]] }));
  // ends of the roof beams, parapet, spout
  const n = w * 2;
  for (let i = 0; i < n; i++) if (hash(seed + i * 3) > 0.14) out.push({ shape: 'cyl', bone: B, r: 0.075, h: 0.4, sides: 6, pos: [-w / 2 + (i + 0.5) * (w / n), h - 0.52, 0.22], rot: [90, 0, 0], color: VW.wood, shade: 0.85 + hash(seed + i) * 0.3, mat: 'wood' });
  out.push(cop(w, h - 0.42, 0.02, 0.12, 0.34, VW.band), panel({ w, y0: h - 0.3, y1: h + 0.02, seed: seed + 9, course: 0.32, bond: 0.8, z: 0.1, color: VW.stoneLight }));
  if (cls === 'full') for (let i = 0; i < w; i++) if (hash(seed + i * 9) < 0.7) out.push(stone([0.42, 0.26, 0.3], [-w / 2 + 0.5 + i, h + 0.12, -0.04], seed + i, { color: VW.stoneLight, round: 0.2 }));
  if (v === 3 && w > 1) out.push(...scroll(0.6, 0.06, [w * 0.2, 0.08, 0.6], [0, 30, 0], seed, 0.4));
  out.push(drift(-w * 0.3 + hash(seed) * w * 0.4, 0.2, 0.9, 0.5, 0.42 + hash(seed + 5) * 0.3, seed + 1));
  return out;
}

// ── tombs ──────────────────────────────────────────────────────────────────────────────────────────────────

function magazine(w: number, cls: WallClass, h: number, v: number): P[] {
  const seed = w * 47 + v * 19 + (cls === 'full' ? 9 : 4);
  if (cls === 'low') return [panel({ w, y1: h - 0.18, seed, course: 0.5, bond: 0.95, color: VW.stoneMid, z: 0.08 }), cop(w, h - 0.2, -0.12, 0.21, 0.64, VW.stoneLight), { shape: 'box', bone: B, size: [w, 0.04, 0.03], pos: [0, h - 0.26, 0.15], color: VW.brassLight, mat: 'metal' }, ...(v === 2 ? [drift(0, 0.2, 0.8, 0.4, 0.3, seed)] : [])];
  const out: P[] = [plane(w, 0, h, 0.02, VW.stoneDeep)];
  const y0 = 0.62;
  const y1 = h - 0.56;
  const cellar = v === 4 && w >= 2;
  if (cellar) {
    // a sealed arch with a standing slab instead of the pigeon holes
    out.push(panel({ w, y0, y1, seed, course: 0.42, bond: 0.8, color: VW.stone, z: 0.07, holes: [[-0.72, 0, 0.72, 2.0]] }), lunette(0, 0, Math.min(1.5, y1 - 0.6), 0.56, 0.05, VW.stoneDark), archRing(0, Math.min(1.5, y1 - 0.6), 0.07, 0.56, 0.24, 0.16, 9, seed, VW.stoneLight), { shape: 'cyl', bone: B, r: 0.26, h: 0.05, sides: 16, pos: [0, 1.0, 0.09], rot: [90, 0, 0], color: VW.gold, mat: 'metal' }, { shape: 'torus', bone: B, r: 0.17, tube: 0.02, segs: 14, sides: 3, pos: [0, 1.0, 0.13], rot: [90, 0, 0], color: VW.brassDark, mat: 'metal' });
  } else {
    const cw = 0.5;
    const n = Math.max(1, Math.round((w - 0.3) / cw));
    const ch = 0.46;
    const rows = Math.max(1, Math.round((y1 - y0) / ch));
    const cx = (i: number): number => -((n - 1) * cw) / 2 + i * cw;
    out.push({ ...plane(w - 0.1, y0, y1, 0.03, VW.black, 'cloth') } as P);
    for (let i = 0; i <= n; i++) out.push({ shape: 'box', bone: B, size: [0.08, y1 - y0, 0.26], pos: [cx(0) - cw / 2 + i * cw, (y0 + y1) / 2, 0.1], color: VW.stone, shade: 0.94 + hash(seed + i) * 0.12, mat: 'stone' });
    for (let r = 0; r <= rows; r++) out.push({ shape: 'box', bone: B, size: [n * cw + 0.08, 0.075, 0.28], pos: [0, y0 + ((y1 - y0) * r) / rows, 0.11], color: VW.stoneLight, shade: 0.9 + hash(seed + r * 3) * 0.14, mat: 'stone' });
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
      const k = hash(seed + r * 13 + i * 7);
      const y = y0 + ((y1 - y0) * r) / rows + 0.05;
      if (k < 0.16) out.push(...scroll(0.26, 0.07, [cx(i), y + 0.08, 0.12], [0, 90, 0], seed + r + i));
      else if (k < 0.26) out.push({ ...drift(0, 0, 0.2, 0.16, 0.16, seed + i), pos: [cx(i), y - 0.03, 0.12] } as P);
      else if (k > 0.86) out.push({ shape: 'box', bone: B, size: [cw - 0.1, (y1 - y0) / rows - 0.1, 0.05], pos: [cx(i), y + (y1 - y0) / rows / 2 - 0.04, 0.2], color: VW.brass, mat: 'metal' });
      // number plate without a number
      if (hash(seed + r * 5 + i * 11) < 0.32) out.push({ shape: 'box', bone: B, size: [0.16, 0.05, 0.02], pos: [cx(i), y - 0.05, 0.255], color: VW.gold, mat: 'metal' });
    }
  }
  out.push(panel({ w, y1: 0.5, seed: seed + 2, course: 0.5, bond: 1.0, z: 0.18, color: VW.stoneMid }), cop(w, 0.48, 0.1, 0.14, 0.4, VW.stoneLight));
  for (const x of cls === 'full' && w >= 2 ? [-w / 2 + 0.02, w / 2 - 0.02] : [-w / 2 + 0.02]) out.push({ shape: 'rbox', bone: B, segs: 0, size: [0.3, h - 0.9, 0.34], round: 0.14, taper: [0.86, 0.9], pos: [x, 0.6 + (h - 0.9) / 2, 0.1], color: VW.stoneLight, mat: 'stone', smooth: 20 });
  out.push(panel({ w, y0: h - 0.5, y1: h - 0.26, seed: seed + 5, course: 0.24, bond: 0.6, z: 0.1, color: VW.stone }), cop(w, h - 0.56, 0.06, 0.09, 0.32, VW.brass, 'metal'), cop(w, h - 0.28, -0.06, 0.3, 0.76, VW.stoneLight));
  if (v === 1) out.push(drift(w * 0.1, 0.3, 0.9, 0.7, 0.8, seed), drift(w * 0.1, 0.55, 1.2, 0.6, 0.3, seed + 3));
  return out;
}

// ── archive ────────────────────────────────────────────────────────────────────────────────────────────────

function stacks(w: number, cls: WallClass, h: number, v: number): P[] {
  const seed = w * 53 + v * 23 + (cls === 'full' ? 11 : 6);
  const post = (x: number, hh: number, d = 0.4): P => ({ shape: 'rbox', bone: B, segs: 0, size: [0.13, hh, d], round: 0.2, pos: [x, hh / 2, 0.14], color: VW.wood, mat: 'wood', smooth: 20 });
  if (cls === 'low') return [
    plane(w, 0, h - 0.1, 0.02, VW.woodDark, 'wood'), post(-w / 2 + 0.06, h - 0.12, 0.3), ...(w > 1 ? [post(0, h - 0.12, 0.3)] : []),
    { shape: 'box', bone: B, size: [w, 0.05, 0.28], pos: [0, 0.34, 0.12], color: VW.woodLight, mat: 'wood' },
    ...volumes(-w / 2 + 0.2, -w / 2 + 0.2 + w * 0.4 * hash(seed), 0.37, 0.12, 0.34, seed, 0.7, 0.18),
    cop(w, h - 0.14, -0.1, 0.15, 0.62, VW.woodLight, 'wood'), { shape: 'box', bone: B, size: [w, 0.04, 0.03], pos: [0, h - 0.18, 0.23], color: VW.brassLight, mat: 'metal' },
  ];
  const top = h - 0.44;
  const out: P[] = [plane(w, 0, top, 0.0, VW.black, 'wood'), post(-w / 2 + 0.06, top)];
  const bays = w === 3 ? 2 : 1;
  const bw = w / bays;
  if (bays === 2) out.push(post(0, top));
  const rows = Math.max(2, Math.round((top - 0.4) / 0.54));
  const clock = v === 4 && w >= 2 && cls === 'full';
  for (let b = 0; b < bays; b++) {
    const x0 = -w / 2 + b * bw + 0.14;
    const x1 = -w / 2 + (b + 1) * bw - 0.06;
    for (let r = 0; r <= rows; r++) {
      const y = 0.32 + ((top - 0.4) * r) / rows;
      const broken = hash(seed + r * 7 + b * 3) < 0.12 && r > 0 && r < rows;
      out.push({ shape: 'box', bone: B, size: [x1 - x0 + 0.06, 0.055, 0.36], pos: [(x0 + x1) / 2, y - (broken ? 0.08 : 0), 0.12], rot: [0, 0, broken ? 9 : 0], color: VW.woodLight, shade: 0.84 + hash(seed + r * 5 + b) * 0.26, mat: 'wood' });
      if (r === rows || clock) continue;
      const k = hash(seed + r * 11 + b * 17);
      if (k < 0.6) {
        const a = x0 + 0.04 + hash(seed + r * 3 + b) * (x1 - x0) * 0.5;
        out.push(...volumes(a, Math.min(x1 - 0.04, a + 0.2 + k * 0.9), y + 0.03, 0.14, 0.42, seed + r * 9 + b * 31, 0.82, 0.24));
      } else if (k < 0.72) out.push(...scroll(0.34, 0.07, [(x0 + x1) / 2, y + 0.1, 0.14], [0, 70 + k * 60, 0], seed + r));
    }
  }
  if (clock) {
    // a dial let into the shelves; both hands point at nothing
    const y = top * 0.52;
    out.push({ shape: 'cyl', bone: B, r: 0.66, h: 0.12, sides: 24, pos: [0, y, 0.3], rot: [90, 0, 0], color: VW.paper, mat: 'bone' }, { shape: 'torus', bone: B, r: 0.68, tube: 0.07, segs: 26, sides: 5, pos: [0, y, 0.34], rot: [90, 0, 0], color: VW.brassLight, mat: 'metal' });
    for (let i = 0; i < 12; i++) if (i % 5 !== 3) out.push({ shape: 'box', bone: B, size: [0.045, 0.12, 0.03], pos: [Math.sin(i * 0.5236) * 0.54, y + Math.cos(i * 0.5236) * 0.54, 0.37], rot: [0, 0, -i * 30], color: VW.brassDark, mat: 'metal' });
    out.push({ shape: 'box', bone: B, size: [0.05, 0.46, 0.03], pos: [0.13, y + 0.16, 0.39], rot: [0, 0, -40], color: VW.black, mat: 'metal' }, { shape: 'box', bone: B, size: [0.04, 0.32, 0.03], pos: [-0.08, y - 0.12, 0.39], rot: [0, 0, -214], color: VW.black, mat: 'metal' }, { shape: 'sphere', bone: B, r: 0.06, detail: 1, pos: [0, y, 0.4], color: VW.teal, emissive: 0.8 });
  }
  out.push({ shape: 'rbox', bone: B, segs: 0, size: [w, 0.3, 0.5], round: 0.15, pos: [0, 0.15, 0.14], color: VW.woodDark, mat: 'wood', smooth: 20 });
  out.push(cop(w, top - 0.02, 0.0, 0.2, 0.74, VW.woodLight, 'wood'), { shape: 'box', bone: B, size: [w, 0.05, 0.03], pos: [0, top + 0.02, 0.38], color: VW.brassLight, mat: 'metal' });
  if (cls === 'full') {
    // ladder rail along the whole wall, gallery balusters above
    out.push({ shape: 'cyl', bone: B, r: 0.025, h: w, sides: 5, pos: [0, 2.2, 0.42], rot: [0, 0, 90], color: VW.brassLight, mat: 'metal' });
    if (v === 1 && w >= 2) {
      for (const s of [-0.2, 0.2]) out.push({ shape: 'loft', bone: B, path: [[0.3 + s, 0, 0.9, 0.035], [0.3 + s, 2.3, 0.44, 0.03]], sides: 4, subdiv: 0, color: VW.woodLight, mat: 'wood' });
      for (let i = 1; i < 7; i++) out.push({ shape: 'cyl', bone: B, r: 0.022, h: 0.44, sides: 4, pos: [0.3, i * 0.32, 0.9 - i * 0.064], rot: [0, 0, 90], color: VW.woodLight, mat: 'wood' });
    }
    const n = w * 3;
    for (let i = 0; i < n; i++) if (hash(seed + i * 5) > 0.1) out.push({ shape: 'lathe', bone: B, profile: [[0.045, 0], [0.03, 0.06], [0.055, 0.16], [0.025, 0.28], [0.04, 0.36]], sides: 5, pos: [-w / 2 + (i + 0.5) * (w / n), top + 0.17, 0.24], color: VW.brass, mat: 'metal' });
    out.push({ shape: 'rbox', bone: B, segs: 0, size: [w, 0.07, 0.12], round: 0.4, pos: [0, h + 0.1, 0.24], color: VW.woodLight, mat: 'wood', smooth: 20 });
  }
  if (v === 2) out.push(drift(w * 0.1, 0.4, 0.8, 0.46, 0.3, seed), ...scroll(0.5, 0.06, [w * 0.2, 0.06, 0.8], [0, 40, 0], seed, 0.5));
  if (v === 3 && w > 1) out.push(...gear(0.5, 13, 0.09, [-w * 0.2, 0.42, 0.62], [68, 0, 14], { spokes: 5 }));
  return out;
}

// ── corners ────────────────────────────────────────────────────────────────────────────────────────────────

function corner(theme: Built, cls: WallClass, v: number): P[] {
  const h = WALL_HEIGHT[theme][cls] + (cls === 'low' ? 0.08 : 0.16);
  const seed = v * 7 + (cls === 'full' ? 3 : cls === 'mid' ? 2 : 1);
  const s = cls === 'low' ? 0.5 : 0.66;
  if (theme === 'archiv') return [
    { shape: 'rbox', bone: B, segs: 0, size: [s, h, s], round: 0.14, pos: [0, h / 2, 0], color: VW.wood, mat: 'wood', smooth: 20 },
    { shape: 'rbox', bone: B, segs: 0, size: [s + 0.16, 0.26, s + 0.16], round: 0.25, pos: [0, 0.13, 0], color: VW.woodDark, mat: 'wood', smooth: 20 },
    { shape: 'rbox', bone: B, segs: 0, size: [s + 0.22, 0.16, s + 0.22], round: 0.3, pos: [0, h, 0], color: VW.woodLight, mat: 'wood', smooth: 20 },
    ...(cls === 'low' ? [] : [{ shape: 'lathe', bone: B, profile: [[0.16, 0], [0.2, 0.06], [0.1, 0.14], [0.22, 0.34], [0.24, 0.46], [0.12, 0.62], [0.03, 0.8], [0, 0.82]], sides: 10, subdiv: 1, pos: [0, h + 0.06, 0], color: VW.brassLight, mat: 'metal' } as P, { shape: 'sphere', bone: B, r: 0.1, detail: 1, pos: [0, h * 0.62, s / 2 + 0.03], color: VW.teal, emissive: 0.75 } as P]),
  ];
  const n = Math.max(2, Math.round(h / 0.5));
  const out: P[] = Array.from({ length: n }, (_, i): P => stone([s * (i % 2 === 0 ? 1.06 : 0.9), h / n - 0.015, s * (i % 2 === 0 ? 0.9 : 1.06)], [0, ((i + 0.5) * h) / n, 0], seed + i * 3, { color: i % 3 === 1 ? VW.stoneMid : theme === 'gruft' ? VW.stoneLight : VW.stone, round: 0.13, taper: 0.98 }));
  if (theme === 'gruft') {
    out.push(stone([s * 1.34, 0.18, s * 1.34], [0, h + 0.06, 0], seed + 31, { color: VW.stoneLight, round: 0.3 }));
    if (cls === 'full') out.push({ shape: 'lathe', bone: B, profile: [[0.2, 0], [0.24, 0.08], [0.32, 0.3], [0.26, 0.5], [0.14, 0.6], [0.17, 0.68], [0, 0.7]], sides: 12, subdiv: 1, pos: [0, h + 0.14, 0], color: VW.gold, mat: 'metal' });
  } else if (cls === 'full') out.push(...(v % 2 === 0 ? dome(0.34, h, v, false) : [stone([0.8, 0.14, 0.8], [0, h + 0.05, 0], seed + 9, { color: VW.stoneLight, round: 0.3 })]));
  return out;
}

export const STACK = 'vww_stack';
export const ROOFTOP = 'vww_rooftop';
export const GEAR = 'vww_gear';
/** Sand that came to rest on a crown and spills over its edge. */
export const HEAP = 'vww_heap';
/** Row of bookcases seen from above (variant 4: the plain one for the far dark), for the depths beyond the walls (3.2 m long, top at y = 0). */
function stackRow(v: number): P[] {
  if (v === 4) return [
    { shape: 'box', bone: B, size: [3.2, 0.12, 1.0], pos: [0, -0.06, 0], color: VW.woodLight, mat: 'wood' },
    { shape: 'box', bone: B, size: [3.0, 3, 0.5], pos: [0, -1.6, 0], color: VW.black, mat: 'wood' },
    ...[-1.5, 0, 1.5].map((x): P => ({ shape: 'box', bone: B, size: [0.12, 3, 0.9], pos: [x, -1.6, 0], color: VW.wood, mat: 'wood' })),
    { shape: 'box', bone: B, size: [3.1, 0.06, 0.86], pos: [0, -0.72, 0], color: VW.woodLight, mat: 'wood' },
  ];
  const out: P[] = [
    { shape: 'box', bone: B, size: [3.2, 0.12, 1.0], pos: [0, -0.06, 0], color: VW.woodLight, mat: 'wood' },
    { shape: 'box', bone: B, size: [3.0, 4.2, 0.5], pos: [0, -2.2, 0], color: VW.black, mat: 'wood' },
  ];
  for (const x of [-1.5, -0.5, 0.5, 1.5]) out.push({ shape: 'box', bone: B, size: [0.12, 4.2, 0.9], pos: [x, -2.2, 0], color: VW.wood, mat: 'wood' });
  for (let r = 1; r < 4; r++) out.push({ shape: 'box', bone: B, size: [3.1, 0.06, 0.86], pos: [0, -r * 0.72, 0], color: VW.woodLight, shade: 1 - r * 0.14, mat: 'wood' });
  // only the upper rows are ever seen from this camera, and there only a handful of volumes is left
  for (let r = 0; r < 2; r++) if (hash(v * 7 + r) < 0.8) {
    const a = -1.4 + hash(v * 3 + r) * 1.9;
    out.push(...volumes(a, a + 0.42, -0.72 * (r + 1) + 0.03, 0.26, 0.5, v * 31 + r, 0.8, 0.3));
  }
  if (v === 0) out.push(...scroll(0.6, 0.08, [0.7, 0.06, 0.1], [0, 20, 0], v));
  if (v === 1) out.push({ shape: 'sphere', bone: B, r: 0.12, detail: 1, pos: [-1.5, 0.16, 0.3], color: VW.teal, emissive: 0.8 }, { shape: 'torus', bone: B, r: 0.14, tube: 0.03, segs: 10, sides: 3, pos: [-1.5, 0.06, 0.3], color: VW.brass, mat: 'metal' });
  return out;
}
/** Things that stand on flat roofs: wind catcher, jars, washing line that nobody took in. */
function rooftop(v: number): P[] {
  if (v === 0) return [stone([0.9, 1.3, 0.9], [0, 0.6, 0], 3, { color: VW.stone, round: 0.1 }), stone([1.1, 0.14, 1.1], [0, 1.3, 0], 5, { color: VW.stoneLight, round: 0.3 }), ...[0, 90, 180, 270].map((a): P => ({ ...plane(0.5, 0.55, 1.12, 0.47, VW.black, 'cloth'), rot: [0, a, 0] }) as P), drift(0.6, 0.5, 0.7, 0.6, 0.3, 4)];
  if (v === 1) return [...dome(0.9, 0.1, 3, false), drift(0.8, 0.5, 0.8, 0.7, 0.3, 6)];
  if (v === 2) return [...pair({ shape: 'cyl', bone: B, r: 0.035, h: 1.3, sides: 5, pos: [1.0, 0.6, 0], color: VW.wood, mat: 'wood' }), sheet((u, w) => [-1 + u * 2, 1.2 - Math.sin(u * 3.14) * 0.12 - w * 0.62, Math.sin(u * 9 + w * 2) * 0.07 * w], 9, 3, VW.linen, { band: (u) => (Math.floor(u * 4) % 2 === 0 ? 1 : 0.76) })];
  return [{ shape: 'lathe', bone: B, profile: [[0.2, 0], [0.34, 0.3], [0.3, 0.52], [0.16, 0.62], [0.2, 0.68]], sides: 10, pos: [-0.3, 0, 0], color: VW.band, mat: 'stone' }, { shape: 'lathe', bone: B, profile: [[0.16, 0], [0.26, 0.24], [0.22, 0.4], [0.13, 0.48], [0.16, 0.52]], sides: 10, pos: [0.36, 0, 0.2], color: VW.stoneMid, mat: 'stone' }, drift(0, 0.3, 0.8, 0.5, 0.2, 5)];
}

export function placeBay(out: ChunkedMesh, id: string, variant: number, x: number, y: number, z: number, yaw: number, scale = 1, tint = 1, tall = false, stump?: number): void {
  const geo = propVisuals.geometry(id, propVisuals.variantOf(propVisuals.resolve(id), variant));
  if (geo) out.add(geo, x, y, z, yaw, scale, scale, tint, tall, stump);
}

let done = false;
export function registerWalls(): void {
  if (done) return;
  done = true;
  const make = { stadt: house, gruft: magazine, archiv: stacks } as const;
  for (const theme of Object.keys(make) as Built[]) for (const cls of ['low', 'mid', 'full'] as const) {
    const h = WALL_HEIGHT[theme][cls];
    for (const w of [1, 2, 3]) registerPropVisual(wallId(theme, cls, w), { variants: WALL_VARIANTS, castShadow: false, height: h, parts: (v) => make[theme](w, cls, h, v) });
    registerPropVisual(wallId(theme, cls, 0), { variants: 2, castShadow: false, height: h, parts: (v) => corner(theme, cls, v) });
  }
  registerPropVisual(STACK, { variants: 5, castShadow: false, height: 0.3, parts: stackRow });
  registerPropVisual(HEAP, { variants: 3, castShadow: false, height: 0.3, parts: (v) => [drift(0, 0, 0.6 + v * 0.1, 0.36 + (v % 2) * 0.1, 0.16, v * 5 + 2, VW.sand)] });
  registerPropVisual(ROOFTOP, { variants: 4, castShadow: false, height: 1.4, parts: rooftop });
  registerPropVisual(GEAR, { variants: 1, castShadow: false, height: 0.3, parts: () => gear(1, 22, 0.09, [0, 0, 0], [0, 0, 0], { spokes: 6 }) });
}
