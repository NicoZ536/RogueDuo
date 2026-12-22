/**
 * Wall bays of the five themes: pieces of 1, 2 and 3 m that stand in front of the wall mass (face +Z, back at z = 0,
 * feet at y = 0). Three heights follow from what lies behind: `low` parapets towards the camera, `mid` and `full`.
 *
 *   schleusen  dam masonry with battered buttresses, mooring rings, sluice gates, tide marks
 *   gassen     town houses: arched doors, blind and lit sunglass windows, cornices, tiled eaves
 *   gaerten    garden walls that have become coral hedges
 *   kanal      riveted plates behind bundles of pipes, glowing conduits
 *   thron      blind arcades between engaged columns, gold moulding
 */
import { leanParts } from '../../../models/recipes/versunkenes_reich/lean';
import { registerPropVisual } from '../../props';
import type { PartDef } from '../../../models/types';
import { pair } from '../shared/build';
import { VR } from './palette';
import type { VrTheme } from './palette';
import { B, archRing, barnacles, capstones, coping, coral, hash, hipCap, lunette, panel, pilaster, pipe, plane, shell, stone, weed } from './stone';
import type { P } from './stone';

export type WallClass = 'low' | 'mid' | 'full';
export const WALL_HEIGHT: Record<VrTheme, Record<WallClass, number>> = {
  schleusen: { low: 0.8, mid: 2.0, full: 3.2 },
  gassen: { low: 0.7, mid: 2.1, full: 3.5 },
  gaerten: { low: 0.7, mid: 1.5, full: 2.3 },
  kanal: { low: 0.75, mid: 1.9, full: 3.1 },
  thron: { low: 0.75, mid: 2.2, full: 3.9 },
};
export const WALL_VARIANTS = 4;
export const wallId = (theme: VrTheme, cls: WallClass, w: number): string => `vrw_${theme}_${cls}_${w}`;

const shift = (ps: P[], x: number, y = 0, z = 0): P[] => ps.map((p) => ({ ...p, pos: [(p.pos?.[0] ?? 0) + x, (p.pos?.[1] ?? 0) + y, (p.pos?.[2] ?? 0) + z] }) as P);

// ── locks ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Riveted bronze gate with a rack and a slit of water at its foot. */
function sluiceGate(w: number, h: number, seed: number): P[] {
  const out: P[] = [plane(w, 0, h, 0.02, VR.black, 'metal')];
  const rows = Math.round(h / 0.5);
  for (let r = 0; r < rows; r++) out.push({ shape: 'rbox', bone: B, segs: 0, size: [w - 0.06, h / rows - 0.03, 0.12], pos: [0, (r + 0.5) * (h / rows), 0.07], round: 0.25, color: r % 2 === 0 ? VR.verdiDark : VR.bronze, shade: 0.88 + hash(seed + r) * 0.2, mat: 'metal', smooth: 20 });
  for (const x of [-w * 0.3, w * 0.3]) {
    out.push({ shape: 'box', bone: B, size: [0.1, h, 0.08], pos: [x, h / 2, 0.16], color: VR.bronzeDark, mat: 'metal' });
    for (let i = 0; i < rows * 2; i++) out.push({ shape: 'sphere', bone: B, r: 0.032, detail: 0, pos: [x, 0.14 + i * 0.25, 0.21], color: VR.bronzeLight, mat: 'metal' });
  }
  return out;
}

function lock(w: number, cls: WallClass, h: number, v: number): P[] {
  const seed = w * 37 + v * 11 + (cls === 'full' ? 3 : 1);
  const out: P[] = [];
  const gate = cls === 'full' && w === 3 && v < 2;
  if (cls === 'low') {
    out.push(panel({ w, y1: h - 0.16, seed, course: 0.34, tide: 0.3 }), capstones(w, h - 0.18, 0, 0.2, 0.36, seed));
    if (v === 1) out.push(weed(0.2, 0.04, 0.2, 5, 0.5, seed, { spread: 0.3 }));
    return out;
  }
  if (gate) {
    const hw = 1.02;
    out.push(panel({ w, y1: h - 0.5, seed, holes: [[-hw - 0.2, 0, hw + 0.2, 2.0], [-0.8, 1.9, 0.8, 2.7]], tide: 1.0 }));
    out.push(...sluiceGate(hw * 2, 2.0, seed), lunette(0, 1.8, 1.9, hw, 0.03, VR.petrolDark), archRing(0, 1.9, 0.06, hw, 0.32, 0.16, 11, seed));
    // the wheel that lifts it hangs in the arch
    out.push({ shape: 'torus', bone: B, r: 0.36, tube: 0.05, segs: 18, sides: 5, pos: [0, 2.2, 0.2], rot: [90, 0, 0], color: VR.bronzeLight, mat: 'metal' });
    for (let i = 0; i < 4; i++) out.push({ shape: 'cyl', bone: B, r: 0.03, h: 0.7, sides: 5, pos: [0, 2.2, 0.2], rot: [0, 0, i * 45 + 10], color: VR.bronze, mat: 'metal' });
    out.push(...pair(stone([0.34, 2.1, 0.42], [hw + 0.24, 1.02, 0.12], seed, { color: VR.limeLight, taper: 0.86, round: 0.12 })));
  } else {
    out.push(panel({ w, y1: h - 0.5, seed, tide: 1.0 }));
    if (w >= 2) {
      // battered buttress in three set-backs
      const bx = v % 2 === 0 ? -w * 0.22 : w * 0.2;
      for (let i = 0; i < 3; i++) {
        const bh = (h - 0.6) / 3;
        out.push(stone([0.74 - i * 0.08, bh, 0.66 - i * 0.17], [bx, bh * (i + 0.5), 0.12 + (0.66 - i * 0.17) / 2 - 0.12], seed + i, { color: i === 0 ? VR.limeWet : VR.lime, round: 0.12, taper: [0.96, 0.9] }));
      }
      if (v === 2) {
        out.push({ shape: 'torus', bone: B, r: 0.17, tube: 0.034, segs: 12, sides: 4, pos: [-bx * 1.1, 1.25, 0.2], rot: [76, 0, 0], color: VR.bronze, mat: 'metal' }, { shape: 'sphere', bone: B, r: 0.08, detail: 1, pos: [-bx * 1.1, 1.42, 0.16], color: VR.bronzeDark, mat: 'metal' });
      }
      if (v === 3) out.push(...pipe([[-bx - 0.2, 0, 0.26], [-bx - 0.2, h - 0.8, 0.26], [-bx - 0.2, h - 0.5, 0.0]], 0.1, { color: VR.verdi }), ...pipe([[-bx + 0.08, 0, 0.24], [-bx + 0.08, 1.2, 0.24], [-bx + 0.34, 1.5, 0.24], [-bx + 0.34, h - 0.5, 0.2]], 0.075));
    } else if (v === 1) out.push(weed(0, h - 0.7, 0.16, 6, 1.0, seed, { spread: 0.36, hang: true }));
  }
  // string course with the crown's wave, coping
  out.push(coping(w, h - 0.52, 0.04, 0.16, 0.34, VR.limeDark), panel({ w, y0: h - 0.36, y1: h - 0.18, seed: seed + 5, course: 0.2, bond: 0.42, z: 0.12 }), capstones(w, h - 0.2, -0.1, 0.24, 0.62, seed));
  out.push(...barnacles([w * 0.1, 0.5, 0.16], [w * 0.8, 0.7, 0.05], 3 + w * 2, seed, 0.055));
  if (v !== 3) out.push(weed(w * 0.3 - v * 0.2, 0, 0.32, 4, 0.7, seed + 2, { spread: 0.26 }));
  return out;
}

// ── drowned lanes ──────────────────────────────────────────────────────────────────────────────────────────

/** Window with a frame, a sill and leaded sunglass panes; `lit` = someone left the light on. */
function window_(x: number, y: number, w: number, h: number, lit: boolean, seed: number, arch = true): P[] {
  const c = lit ? VR.glass : 0x3a4a50;
  const out: P[] = [];
  if (arch) out.push(lunette(x, y, y + h - w / 2, w / 2, 0.05, c, 'crystal', lit ? 0.62 : 0, 6), archRing(x, y + h - w / 2, 0.08, w / 2, 0.13, 0.1, 7, seed));
  else out.push({ ...plane(w, y, y + h, 0.05, c, 'crystal', x), emissive: lit ? 0.62 : undefined } as P, stone([w + 0.3, 0.16, 0.2], [x, y + h + 0.06, 0.14], seed, { color: VR.limeLight }));
  for (const s of [-1, 1]) out.push(stone([0.12, h - (arch ? w / 2 : 0), 0.16], [x + s * (w / 2 + 0.05), y + (h - (arch ? w / 2 : 0)) / 2, 0.12], seed + s, { color: VR.limeLight, round: 0.15 }));
  out.push(stone([w + 0.36, 0.11, 0.3], [x, y - 0.04, 0.16], seed + 3, { color: VR.limeLight, round: 0.3 }));
  // leads
  const top = y + h - 0.03;
  for (const lx of [-w / 6, w / 6]) out.push({ shape: 'box', bone: B, size: [0.025, top - y - w * 0.08, 0.03], pos: [x + lx, y + (top - y) / 2 - w * 0.04, 0.07], color: VR.bronzeDark, mat: 'metal' });
  for (let i = 1; i < 3; i++) out.push({ shape: 'box', bone: B, size: [w, 0.025, 0.03], pos: [x, y + (h * i) / 3, 0.07], color: VR.bronzeDark, mat: 'metal' });
  return out;
}

function door_(x: number, h: number, w: number, seed: number, open: boolean): P[] {
  const out: P[] = [lunette(x, 0, h - w / 2, w / 2, 0.02, open ? VR.black : VR.petrolDark), archRing(x, h - w / 2, 0.06, w / 2, 0.2, 0.15, 9, seed)];
  if (!open) for (let i = 0; i < 4; i++) out.push({ shape: 'box', bone: B, size: [w / 4 - 0.03, h - w * 0.34 - Math.abs(i - 1.5) * 0.12, 0.07], pos: [x - w * 0.375 + (i * w) / 4, (h - w * 0.34 - Math.abs(i - 1.5) * 0.12) / 2, 0.07], color: VR.woodDark, shade: 0.85 + hash(seed + i) * 0.3, mat: 'wood' });
  if (!open) for (const y of [0.4, h * 0.6]) out.push({ shape: 'box', bone: B, size: [w * 0.92, 0.08, 0.03], pos: [x, y, 0.115], color: VR.verdi, mat: 'metal' });
  for (const s of [-1, 1]) out.push(stone([0.18, h - w / 2, 0.24], [x + s * (w / 2 + 0.09), (h - w / 2) / 2, 0.1], seed + s, { color: VR.limeLight, round: 0.12 }));
  out.push(stone([w + 0.6, 0.12, 0.42], [x, 0.05, 0.18], seed + 5, { color: VR.limeDark }));
  return out;
}

const PLASTER = [0x9c9d92, 0x8d9ba0, 0xa8958a, 0x93a096] as const;
/** Two rows of round tiles over the cornice. */
function eaves(w: number, y: number, color: number, seed: number): P[] {
  const n = Math.round(w / 0.24);
  const out: P[] = [];
  for (let row = 0; row < 2; row++) for (let i = 0; i < n; i++) {
    out.push({ shape: 'loft', bone: B, path: [[-w / 2 + ((i + 0.5) * w) / n, y + 0.02 + row * 0.17, 0.42 - row * 0.4, 0.125, 0.07], [-w / 2 + ((i + 0.5) * w) / n, y + 0.26 + row * 0.17, -0.02 - row * 0.4, 0.105, 0.06]], side: [1, 0, 0], sides: 5, subdiv: 0, capStart: 'flat', capEnd: 'none', rot: [0, 0, (hash(seed + i + row * 9) - 0.5) * 2], color, shade: 0.78 + hash(seed * 3 + i * 7 + row) * 0.36, mat: 'stone', smooth: 40 });
  }
  return out;
}

function house(w: number, cls: WallClass, h: number, v: number): P[] {
  const seed = w * 41 + v * 13 + (cls === 'full' ? 7 : 2);
  const wallColor = PLASTER[(v + w) % 4] as number;
  if (cls === 'low') return [panel({ w, y1: h - 0.14, seed, course: 0.3, bond: 0.6, color: VR.limeDark }), capstones(w, h - 0.16, -0.02, 0.17, 0.36, seed), ...(v === 2 ? [weed(0, 0, 0.24, 5, 0.6, seed, { spread: 0.3 })] : [])];
  const out: P[] = [];
  const holes: [number, number, number, number][] = [];
  const add = (parts: P[], hole: [number, number, number, number]): void => {
    out.push(...parts);
    holes.push(hole);
  };
  const lit = v === 0;
  if (cls === 'full') {
    if (w === 3) {
      add(door_(-0.7, 1.86, 0.94, seed, v === 2), [-1.3, 0, -0.1, 2.05]);
      add(window_(0.82, 0.75, 0.62, 1.0, v === 1, seed + 4, false), [0.36, 0.5, 1.28, 1.95]);
      add(window_(-0.7, 2.2, 0.5, 0.86, lit, seed + 6), [-1.06, 2.1, -0.34, 3.2]);
      add(window_(0.82, 2.2, 0.5, 0.86, false, seed + 8), [0.46, 2.1, 1.18, 3.2]);
    } else if (w === 2) {
      add(window_(0, 0.7, 0.7, 1.1, lit, seed + 4), [-0.5, 0.5, 0.5, 2.0]);
      add(window_(0, 2.2, 0.5, 0.84, v === 3, seed + 6), [-0.36, 2.1, 0.36, 3.2]);
    } else if (v < 2) add(window_(0, 2.15, 0.42, 0.84, lit, seed + 6), [-0.34, 2.1, 0.34, 3.2]);
  } else if (w >= 2) add(v % 2 === 0 ? window_(0, 0.62, 0.62, 0.92, lit, seed + 4) : door_(0, 1.62, 0.84, seed, true), [-0.6, 0.0, 0.6, 1.7]);
  out.unshift(plane(w, 0, h, 0.04, wallColor, 'stone'));
  // plinth and quoins in stone, plaster above with stones showing where it fell off
  out.push(panel({ w, y1: 0.55, seed, course: 0.28, bond: 0.5, z: 0.13, color: VR.limeWet, holes: holes.filter((q) => q[1] < 0.4) }));
  out.push(panel({ w, y0: 0.55, y1: h - 0.4, seed: seed + 3, course: 0.24, bond: 0.44, z: 0.085, relief: 0.03, color: wallColor, holes: [...holes, [-w, 1.2 + hash(seed) * 0.6, w * (hash(seed + 2) - 0.6), h]], tide: 1.1, tideTone: 0.72 }));
  if (cls === 'full') out.push(coping(w, 2.0, 0.06, 0.12, 0.26, VR.lime));
  out.push(coping(w, h - 0.36, 0.06, 0.2, 0.44, VR.lime), ...eaves(w, h - 0.18, v % 2 === 0 ? VR.roofBlue : VR.roofRose, seed));
  if (v === 1) out.push(weed(w * 0.3, h - 0.3, 0.3, 5, 1.1, seed, { spread: 0.26, hang: true }));
  if (v === 3) out.push(...coral(-w * 0.34, 0.0, 0.3, 0.8, seed, { arms: 4 }));
  out.push(...barnacles([0, 0.4, 0.2], [w * 0.8, 0.5, 0.05], 2 + w, seed + 1, 0.05));
  return out;
}

// ── court gardens ──────────────────────────────────────────────────────────────────────────────────────────

/** Rounded body of a hedge that grew into coral: knobs of three sizes, branches breaking the outline. */
function hedge(w: number, y0: number, y1: number, d: number, seed: number, tone: number): P[] {
  const out: P[] = [];
  const n = w;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / n;
    const hh = y1 - y0;
    out.push({ shape: 'sphere', bone: B, r: 1, detail: 1, squash: [w / n / 1.62, hh * 0.58, d * 0.7], pos: [x, y0 + hh * 0.5, 0.1 + (hash(seed + i) - 0.5) * 0.12], noise: [0.2, 3.2, seed % 40 + i], color: tone, shade: 0.82 + hash(seed + i * 3) * 0.26, mat: 'foliage', smooth: 26 });
    out.push(...coral(x + (hash(seed + i * 5) - 0.5) * 0.3, y1 - 0.3, 0.14, 0.62, seed + i * 7, { arms: 3, fork: 1, r: 0.055, spread: 0.8, color: hash(seed + i) < 0.4 ? VR.coralLight : VR.coral, sides: 4 }));
    if (i % 2 === 0) out.push(...coral(x + 0.3, y0 + hh * 0.3, 0.46, 0.44, seed + i * 11, { arms: 2, fork: 0, r: 0.05, spread: 1.2, color: VR.coral, sides: 4 }));
  }
  return out;
}

function garden(w: number, cls: WallClass, h: number, v: number): P[] {
  const seed = w * 43 + v * 17 + (cls === 'full' ? 5 : 1);
  if (cls === 'low') {
    // open balustrade towards the camera
    const out: P[] = [coping(w, 0, -0.1, 0.16, 0.5, VR.limeDark), capstones(w, h - 0.12, -0.1, 0.13, 0.32, seed)];
    const n = Math.round(w / 0.3);
    for (let i = 0; i < n; i++) if (!(v === 2 && i === 1)) out.push({ shape: 'lathe', bone: B, profile: [[0.06, 0.15], [0.04, 0.22], [0.08, 0.36], [0.04, 0.5], [0.06, h - 0.1]], sides: 7, pos: [-w / 2 + ((i + 0.5) * w) / n, 0, -0.1], color: VR.lime, shade: 0.9 + hash(seed + i) * 0.16, mat: 'stone' });
    if (v === 1) out.push(...coral(w * 0.2, 0.1, 0.12, 0.7, seed, { arms: 4 }));
    return out;
  }
  const out: P[] = [panel({ w, y1: 0.62, seed, course: 0.3, z: 0.26, tide: 0.3 }), capstones(w, 0.6, 0.14, 0.14, 0.46, seed), plane(w, 0, h - 0.3, 0.0, VR.petrolDark)];
  out.push(...hedge(w, 0.66, h, 0.78, seed, v % 2 === 0 ? VR.kelp : 0x5b6a58));
  if (cls === 'full' && w === 3 && v < 2) {
    // a niche with a shell basin in the middle of the hedge
    out.push(...pilaster(-0.72, 0.5, 0, 2.3, 0.13), ...pilaster(0.72, 0.5, 0, 2.3, 0.13), archRing(0, 2.1, 0.42, 0.62, 0.24, 0.26, 9, seed), lunette(0, 0.2, 2.1, 0.62, 0.52, VR.petrolDark), shell(0.5, [0, 1.0, 0.6], [-16, 0, 0], VR.limeLight, seed), coping(1.3, 0.78, 0.7, 0.2, 0.4, VR.verdi, 'metal'));
  }
  if (v === 3) out.push(weed(0, 0.7, 0.5, 6, 0.9, seed, { spread: 0.5 }));
  return out;
}

// ── canal works ────────────────────────────────────────────────────────────────────────────────────────────

function works(w: number, cls: WallClass, h: number, v: number): P[] {
  const seed = w * 47 + v * 19 + (cls === 'full' ? 9 : 4);
  const plate = (y0: number, y1: number, z: number, color: number, s: number): P => panel({ w, y0, y1, seed: s, course: 0.9, bond: 1.1, z, relief: 0.03, bevel: 0.03, color, mat: 'metal', joint: 0.02 });
  const rivets = (y: number, z: number): P[] => Array.from({ length: Math.round(w / 0.3) }, (_, i): P => ({ shape: 'sphere', bone: B, r: 0.03, detail: 0, pos: [-w / 2 + 0.15 + i * 0.3, y, z], color: VR.bronzeLight, mat: 'metal' }));
  if (cls === 'low') return [plate(0, h - 0.14, 0.08, VR.bronzeDark, seed), capstones(w, h - 0.16, 0, 0.18, 0.34, seed, VR.verdiDark, 1.0, 'metal'), ...rivets(h - 0.26, 0.14), ...pipe([[-w / 2, 0.22, 0.22], [w / 2, 0.22, 0.22]], 0.09, { color: VR.verdi })];
  const out: P[] = [plate(0, h - 0.3, 0.07, v % 2 === 0 ? VR.bronzeDark : 0x4a544e, seed), ...rivets(0.12, 0.13), ...rivets(h - 0.42, 0.13)];
  out.push(...pilaster(-w / 2 + 0.02, 0.1, 0, h - 0.1, 0.13, VR.verdiDark, VR.bronze));
  // horizontal mains run through every bay, so the lines join up along the wall
  out.push(...pipe([[-w / 2, 0.42, 0.34], [w / 2, 0.42, 0.34]], 0.17, { color: VR.bronze, sides: 10, subdiv: 0 }));
  if (cls === 'full') {
    out.push(...pipe([[-w / 2, h - 0.62, 0.3], [w / 2, h - 0.62, 0.3]], 0.12, { color: VR.verdi, subdiv: 0 }));
    // the glowing line: sunglass conduit at eye height, held by claws
    out.push({ shape: 'loft', bone: B, path: [[-w / 2, 1.55, 0.26, 0.05], [w / 2, 1.55, 0.26, 0.05]], sides: 6, subdiv: 0, capStart: 'none', capEnd: 'none', color: v === 3 ? VR.glass : VR.sea, emissive: 0.8, mat: 'crystal' });
    for (let i = 0; i < w * 2; i++) out.push({ shape: 'torus', bone: B, r: 0.085, tube: 0.022, segs: 8, sides: 3, pos: [-w / 2 + 0.25 + i * 0.5, 1.55, 0.26], rot: [0, 0, 90], color: VR.bronzeLight, mat: 'metal' });
  }
  if (w >= 2) {
    if (v === 0) {
      out.push(...pipe([[0.3, 0.42, 0.4], [0.3, h - 0.62, 0.38]], 0.13), { shape: 'torus', bone: B, r: 0.26, tube: 0.04, segs: 16, sides: 4, pos: [0.3, 1.0, 0.62], rot: [90, 0, 0], color: VR.rust, mat: 'metal' }, { shape: 'cyl', bone: B, r: 0.04, h: 0.3, sides: 5, pos: [0.3, 1.0, 0.52], rot: [90, 0, 0], color: VR.bronzeDark, mat: 'metal' });
      for (const a of [20, 80, 140]) out.push({ shape: 'cyl', bone: B, r: 0.02, h: 0.5, sides: 4, pos: [0.3, 1.0, 0.62], rot: [0, 0, a], color: VR.rust, mat: 'metal' });
    } else if (v === 1) {
      // boiler drum half sunk in the wall
      out.push({ shape: 'lathe', bone: B, profile: [[0, 0.5], [0.42, 0.56], [0.5, 0.7], [0.5, Math.min(1.9, h - 0.5)], [0.4, Math.min(2.1, h - 0.3)], [0, Math.min(2.16, h - 0.24)]], sides: 16, pos: [-0.1, 0, 0.12], color: VR.verdi, mat: 'metal' });
      for (const y of [0.8, 1.3, 1.8]) if (y < h - 0.5) out.push({ shape: 'torus', bone: B, r: 0.51, tube: 0.035, segs: 18, sides: 4, pos: [-0.1, y, 0.12], color: VR.bronzeLight, mat: 'metal' });
      out.push({ shape: 'lathe', bone: B, profile: [[0.14, 0], [0.16, 0.03], [0.13, 0.05], [0, 0.05]], sides: 12, pos: [-0.1, 1.06, 0.6], rot: [90, 0, 0], color: VR.limeLight, mat: 'bone' });
    } else if (v === 2) {
      for (const [i, x] of [-0.5, -0.26, 0.42].entries()) out.push(...pipe([[x, 0, 0.3], [x, h * (0.4 + i * 0.12), 0.3], [x + 0.18, h * (0.5 + i * 0.12), 0.3], [x + 0.18, h - 0.4, 0.2]], 0.085, { color: i === 1 ? VR.verdi : VR.bronze }));
    }
  }
  out.push(coping(w, h - 0.28, -0.06, 0.3, 0.6, VR.verdiDark, 'metal'), weed(w * 0.32, 0, 0.5, 4, 0.5, seed, { spread: 0.2 }), ...barnacles([-w * 0.1, 0.3, 0.5], [w * 0.7, 0.2, 0.06], 4, seed, 0.05));
  return out;
}

// ── throne hall ────────────────────────────────────────────────────────────────────────────────────────────

const HALL = 0x8f9694;
/** Crowns of the hall walls: clearly darker than its pale floor, or a jagged wall reads as more floor. */
const HALL_CAP = 0x717c80;
function hall(w: number, cls: WallClass, h: number, v: number): P[] {
  const seed = w * 53 + v * 23 + (cls === 'full' ? 11 : 6);
  if (cls === 'low') return [panel({ w, y1: h - 0.2, seed, course: 0.55, bond: 1.0, color: HALL, z: 0.08 }), capstones(w, h - 0.22, 0, 0.23, 0.38, seed, HALL_CAP, 1.0), { shape: 'box', bone: B, size: [w, 0.035, 0.03], pos: [0, h - 0.27, 0.15], color: VR.crest, mat: 'metal' }];
  const out: P[] = [];
  const spring = cls === 'full' ? 2.3 : 1.25;
  const n = w === 1 ? 1 : w === 2 ? 1 : 2;
  const bay = w / n;
  const r = Math.min(0.56, bay * 0.36);
  const holes: [number, number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * bay;
    holes.push([x - r, 0.55, x + r, spring + r * 0.8]);
    out.push(lunette(x, 0.5, spring, r, 0.02, v === 1 ? 0x3e5268 : VR.petrol));
    out.push(archRing(x, spring, 0.06, r, 0.22, 0.14, w > 1 ? 9 : 7, seed + i));
    // (single metres stand in jagged walls: a plain blind arch keeps them calm)
    if (w > 1) out.push(...pilaster(x - r - 0.06, 0.12, 0.5, spring - 0.5, 0.075), ...pilaster(x + r + 0.06, 0.12, 0.5, spring - 0.5, 0.075));
    if (v === 0 && cls === 'full') out.push(...shift([shell(0.4, [0, 0, 0], [-6, 0, 0], VR.limeLight, seed)], x, spring - 0.02, 0.05));
    if (v === 2 && cls === 'full') {
      // niche figure: a vase with coral
      out.push({ shape: 'lathe', bone: B, profile: [[0.1, 0.55], [0.12, 0.62], [0.05, 0.7], [0.17, 0.95], [0.2, 1.12], [0.12, 1.3], [0.16, 1.36]], sides: 12, subdiv: 1, pos: [x, 0, 0.16], color: VR.verdi, mat: 'metal' }, ...coral(x, 1.3, 0.16, 0.6, seed + i, { arms: 4, r: 0.04 }));
    }
  }
  out.unshift(panel({ w, y0: 0.5, y1: h - 0.62, seed, course: 0.52, bond: 0.9, color: HALL, z: 0.06, relief: 0.02, holes, tide: 1.0, tideTone: 0.76 }));
  out.push(panel({ w, y1: 0.42, seed: seed + 2, course: 0.42, bond: 1.0, z: 0.16, color: VR.limeDark }), coping(w, 0.4, 0.08, 0.12, 0.34, VR.limeLight));
  // frieze: blue ground, gold wave, cornice
  out.push(plane(w, h - 0.62, h - 0.3, 0.09, VR.cloth), coping(w, h - 0.68, 0.08, 0.1, 0.24, VR.limeLight), capstones(w, h - 0.3, -0.02, 0.32, 0.72, seed, HALL_CAP, 1.0));
  const pts: [number, number, number, number][] = [];
  const m = w * 5 + (w % 2);
  for (let i = 0; i <= m; i++) pts.push([-w / 2 + (i / m) * w, h - 0.46 + (i % 2 === 0 ? 0.06 : -0.06), 0.11, 0.022]);
  out.push({ shape: 'loft', bone: B, path: pts, sides: 4, subdiv: 0, capStart: 'none', capEnd: 'none', color: VR.crest, mat: 'metal' });
  if (v === 3) out.push(weed(0, h - 0.3, 0.3, 6, 1.2, seed, { spread: 0.4, hang: true }));
  return out;
}

// ── corners and tops ───────────────────────────────────────────────────────────────────────────────────────

/** Piers that stand on every outer corner of the wall mass (centre at the corner, 0.3 m proud). */
function corner(theme: VrTheme, cls: WallClass, v: number): P[] {
  const h = WALL_HEIGHT[theme][cls] + (cls === 'low' ? 0.12 : 0.22);
  const seed = v * 7 + (cls === 'full' ? 3 : cls === 'mid' ? 2 : 1);
  const s = cls === 'low' ? 0.52 : 0.7;
  // 2 and 3: plain corner stones without cap and ornament, for the steps of a jagged wall
  if (v > 1 && (cls === 'low' || theme !== 'gassen')) {
    const tone = theme === 'kanal' ? VR.verdiDark : theme === 'thron' ? HALL_CAP : VR.limeCap;
    const top = WALL_HEIGHT[theme][cls];
    if (cls === 'low') return [stone([0.42, top, 0.42], [0, top / 2 + 0.01, 0], seed, { color: tone, round: 0.16 })];
    const m = Math.round(top / 0.8);
    return Array.from({ length: m }, (_, i): P => stone([0.46, top / m - 0.015, 0.46], [0, ((i + 0.5) * top) / m, 0], seed + i * 3, { color: i === 0 ? VR.limeWet : tone, round: 0.14 }));
  }
  if (theme === 'thron') {
    if (cls === 'low') return [stone([s, h, s], [0, h / 2, 0], seed, { color: VR.lime, round: 0.12 }), ...hipCap(s + 0.12, h - 0.02, 0.26, seed + 1, HALL_CAP)];
    return [
      ...pilaster(0, 0, 0, h, 0.34),
      ...hipCap(0.94, h, 0.34, seed, HALL_CAP),
      { shape: 'lathe', bone: B, profile: [[0.2, 0], [0.14, 0.06], [0.26, 0.26], [0.2, 0.44], [0.06, 0.52], [0.05, 0.7], [0, 0.74]], sides: 12, subdiv: 1, pos: [0, h + 0.17, 0], color: VR.verdi, mat: 'metal' },
    ];
  }
  if (theme === 'kanal') {
    return [
      { shape: 'lathe', bone: B, profile: [[s * 0.66, 0], [s * 0.66, 0.12], [s * 0.5, 0.18], [s * 0.48, h - 0.14], [s * 0.62, h - 0.08], [s * 0.62, h + 0.06], [s * 0.3, h + 0.2], [0, h + 0.24]], sides: 10, color: VR.bronze, mat: 'metal', smooth: 30 },
      ...[0.4, 0.8].filter((k) => k < 0.7 || cls !== 'low').map((k): P => ({ shape: 'torus', bone: B, r: s * 0.5, tube: 0.04, segs: 14, sides: 4, pos: [0, h * k, 0], color: VR.verdi, mat: 'metal' })),
      ...barnacles([0, 0.3, s * 0.5], [0.3, 0.3, 0.05], 4, seed, 0.05),
    ];
  }
  if (theme === 'gassen' && cls !== 'low') {
    // quoins that end under the eaves, a finial or a chimney pot above
    const top = WALL_HEIGHT.gassen[cls] - 0.3;
    const m = Math.round(top / 0.4);
    const q: P[] = Array.from({ length: m }, (_, i): P => stone([i % 2 === 0 ? 0.52 : 0.4, top / m - 0.02, i % 2 === 0 ? 0.4 : 0.52], [0, ((i + 0.5) * top) / m, 0], seed + i * 3, { color: i < 2 ? VR.limeWet : VR.lime, round: 0.14 }));
    if (cls === 'full') q.push({ shape: 'lathe', bone: B, profile: [[0.34, top + 0.1], [0.36, top + 0.36], [0.3, top + 0.42], [0.05, top + 1.1], [0.03, top + 1.4], [0, top + 1.42]], sides: 8, color: v === 0 ? VR.roofBlue : VR.verdi, mat: v === 0 ? 'stone' : 'metal', smooth: 20 }, { shape: 'sphere', bone: B, r: 0.07, detail: 1, pos: [0, top + 1.24, 0], color: VR.bronzeLight, mat: 'metal' });
    return q;
  }
  const out: P[] = [];
  const n = Math.max(2, Math.round(h / 0.52));
  for (let i = 0; i < n; i++) out.push(stone([s * (i % 2 === 0 ? 1.06 : 0.92), h / n - 0.015, s * (i % 2 === 0 ? 0.92 : 1.06)], [0, ((i + 0.5) * h) / n, 0], seed + i * 3, { color: i === 0 && cls !== 'low' ? VR.limeWet : i % 2 === 0 ? VR.lime : VR.limeDark, round: 0.12, taper: 0.98 }));
  out.push(...hipCap(s * 1.24, h - 0.02, cls === 'low' ? 0.26 : 0.34, seed + 31));
  if (theme === 'gaerten') out.push({ shape: 'lathe', bone: B, profile: [[0.12, 0], [0.08, 0.08], [0.24, 0.26], [0.27, 0.36], [0.2, 0.36]], sides: 12, pos: [0, h + 0.13, 0], color: VR.verdi, mat: 'metal' }, ...coral(0, h + 0.4, 0, 0.7, seed, { arms: 5, r: 0.045 }));
  else if (theme === 'schleusen' && cls !== 'low') out.push({ shape: 'lathe', bone: B, profile: [[0.2, 0], [0.22, 0.08], [0.13, 0.16], [0.13, 0.36], [0.24, 0.44], [0.22, 0.52], [0, 0.56]], sides: 12, pos: [0, h + 0.13, 0], color: VR.bronze, mat: 'metal' });
  return out;
}

/** What fills a low wall between its capstones: silt with a tuft of weed, a shell, a loose stone. */
export const FILL = 'vrw_fill';
function fill(v: number): P[] {
  if (v === 0) return [weed(0, 0, 0, 5, 0.42, 3, { spread: 0.24 })];
  if (v === 1) return [stone([0.34, 0.2, 0.26], [0.1, 0.05, 0.02], 5, { color: VR.limeDark, rot: [8, 30, 6] }), weed(-0.2, 0, 0.02, 3, 0.36, 5, { spread: 0.14, color: VR.kelpLight })];
  return [shell(0.17, [0.05, 0.02, 0], [-50, 40, 0], VR.limeDark, 3, 8, false), weed(-0.16, 0, 0, 3, 0.4, 9, { spread: 0.14 })];
}

/** A metre of hedge seen from above: two or three grown cushions, now and then a branch of coral. */
export const HEDGE_TOP = 'vrw_hedgetop';
function hedgeTop(v: number): P[] {
  const out: P[] = [];
  // one broad cushion or two smaller ones
  const n = v === 1 ? 2 : 1;
  for (let i = 0; i < n; i++) out.push({ shape: 'sphere', bone: B, r: 1, detail: 1, squash: [(n === 1 ? 0.6 : 0.42) + hash(v + i) * 0.14, 0.3, 0.46 + hash(v * 3 + i) * 0.14], pos: [(i - (n - 1) / 2) * 0.44, -0.12 + hash(v * 5 + i) * 0.08, (hash(v * 7 + i) - 0.5) * 0.4], rot: [0, v * 50 + i * 80, 0], noise: [0.24, 2.6, v * 3 + i], color: v % 2 === 0 ? VR.kelp : 0x5b6a58, shade: 0.9 + hash(v + i * 3) * 0.3, mat: 'foliage', smooth: 20 });
  if (v === 2) out.push(...coral(0.1, 0.0, 0.1, 0.5, 31, { arms: 4, fork: 1, r: 0.05, sides: 4, spread: 0.8 }));
  return out;
}

let done = false;
export function registerWalls(): void {
  if (done) return;
  done = true;
  registerPropVisual(FILL, { variants: 3, castShadow: false, height: 0.3, parts: (v) => leanParts(fill(v)) });
  registerPropVisual(HEDGE_TOP, { variants: 4, castShadow: false, height: 0.3, parts: hedgeTop });
  const make: Record<VrTheme, (w: number, cls: WallClass, h: number, v: number) => PartDef[]> = { schleusen: lock, gassen: house, gaerten: garden, kanal: works, thron: hall };
  for (const theme of Object.keys(make) as VrTheme[]) for (const cls of ['low', 'mid', 'full'] as const) {
    const h = WALL_HEIGHT[theme][cls];
    for (const w of [1, 2, 3]) registerPropVisual(wallId(theme, cls, w), { variants: WALL_VARIANTS, castShadow: false, height: h, parts: (v) => leanParts(make[theme](w, cls, h, v)) });
    registerPropVisual(wallId(theme, cls, 0), { variants: 4, castShadow: false, height: h, parts: (v) => leanParts(corner(theme, cls, v)) });
  }
}
