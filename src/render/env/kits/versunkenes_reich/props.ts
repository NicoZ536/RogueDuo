/**
 * Props of the drowned kingdom (docs/regions/versunkenes_reich.md, A-P). Ids are the PropDef visuals. Everything has
 * stood under water: tilted, half in the silt, grown over from below; metal is verdigris, stone is shell lime.
 */
import { tine, tufts } from '../../../models/anatomy';
import { radial } from '../../../models/compose';
import { at, pair } from '../shared/build';
import { leanParts } from '../../../models/recipes/versunkenes_reich/lean';
import { registerPropVisual } from '../../props';
import type { StaticVisualDef } from '../../props';
import type { GroundInfo } from '../../ink/inkEnvironment';
import { VR } from './palette';
import { bronzeKing, courtier } from './statues';
import { B, barnacles, chainLinks, coral, hash, pipe, seq, shell, stone, weed } from './stone';
import type { P } from './stone';

const SEA = VR.sea;
const GLASS = VR.glass;

/** Plinth of a statue: two steps and a die with an inscription plate. */
export function plinth(w: number, h: number, seed: number): P[] {
  return [
    stone([w * 1.28, 0.18, w * 1.28], [0, 0.09, 0], seed, { color: VR.limeDark, round: 0.3 }),
    stone([w * 1.06, 0.14, w * 1.06], [0, 0.25, 0], seed + 1, { color: VR.lime, round: 0.3 }),
    stone([w * 0.88, h - 0.46, w * 0.88], [0, 0.32 + (h - 0.46) / 2, 0], seed + 2, { color: VR.lime, round: 0.12, taper: 0.94 }),
    stone([w * 1.02, 0.14, w * 1.02], [0, h - 0.07, 0], seed + 3, { color: VR.limeLight, round: 0.35 }),
    { shape: 'extrude', bone: B, outline: [[-0.26, -0.13], [0.26, -0.13], [0.3, 0.0], [0.26, 0.13], [-0.26, 0.13], [-0.3, 0]], depth: 0.05, pos: [0, 0.32 + (h - 0.46) / 2, w * 0.44], rot: [-2, 0, 0], color: VR.verdi, mat: 'metal' },
    ...barnacles([w * 0.3, 0.42, w * 0.46], [w * 0.4, 0.3, 0.06], 6, seed + 9, 0.05),
  ];
}

function fluted(h: number, r: number, seed: number): P[] {
  return [
    stone([r * 3.1, 0.22, r * 3.1], [0, 0.11, 0], seed, { color: VR.limeDark, round: 0.25 }),
    { shape: 'lathe', bone: B, profile: [[r * 1.42, 0.2], [r * 1.5, 0.3], [r * 1.28, 0.38], [r * 1.02, 0.56]], sides: 13, color: VR.limeLight, mat: 'stone' },
    { shape: 'lathe', bone: B, profile: [[r, 0.54], [r * 1.02, h * 0.35], [r * 0.95, h * 0.7], [r * 0.86, h]], sides: 24, lobes: 12, lobeDepth: -0.1, color: VR.limeLight, shade: 0.94, mat: 'stone', smooth: 34 },
  ];
}
/** Bronze capital: a basket of curled kelp leaves under a plate. */
function capital(y: number, r: number, seed: number): P[] {
  const leaf: P = { shape: 'loft', bone: B, path: [[0, 0, 0, r * 0.3, 0.03], [0, 0.22, 0.05, r * 0.36, 0.03], [0, 0.4, 0.16, r * 0.24, 0.028], [0, 0.42, 0.26, r * 0.1, 0.02]], side: [1, 0, 0], sides: 4, subdiv: 0, capStart: 'none', capEnd: 'none', color: VR.verdi, mat: 'metal' };
  return [
    { shape: 'lathe', bone: B, profile: [[r * 0.86, y], [r * 1.02, y + 0.05], [r * 0.86, y + 0.12], [r * 1.36, y + 0.5]], sides: 12, color: VR.verdiDark, mat: 'metal' },
    ...radial(leaf, 7, r * 0.82, { y: y + 0.08 }),
    ...abacus(y + 0.5, r, seed),
  ];
}
/**
 * The plate on a capital. From the pitched camera it is the largest face of a column, so it is a piece of its own: four
 * hollow sides with cut horns, a bronze ring let into the stone, a stub of the vault it once carried, and the lake.
 */
function abacus(y: number, r: number, seed: number): P[] {
  const R = r * 1.62;
  const lost = seed % 4;
  const o: [number, number][] = [];
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    const horn = k === lost ? 0.74 : 1.28;
    const s = k === lost ? 0.34 : 0.1;
    o.push([Math.cos(a - s) * R * horn, Math.sin(a - s) * R * horn], [Math.cos(a + s) * R * horn, Math.sin(a + s) * R * horn]);
    const m = a + Math.PI / 4;
    o.push([Math.cos(m) * R * 0.86, Math.sin(m) * R * 0.86]);
  }
  const rib = 40 + seed * 70;
  const c = Math.cos((rib * Math.PI) / 180);
  const s = Math.sin((rib * Math.PI) / 180);
  return [
    { shape: 'extrude', bone: B, outline: o, depth: 0.17, bevel: 0.035, pos: [0, y + 0.1, 0], rot: [-90, 0, 0], color: VR.limeDark, mat: 'stone', smooth: 20 },
    { shape: 'torus', bone: B, r: r * 1.12, tube: 0.045, segs: 16, sides: 3, pos: [0, y + 0.19, 0], color: VR.verdi, mat: 'metal' },
    // springer of the fallen vault: two courses, broken off at a slant
    stone([r * 1.35, 0.24, r * 1.1], [s * 0.05, y + 0.3, c * 0.05], seed + 1, { color: VR.lime, round: 0.14, rot: [0, rib, 0], taper: [0.9, 0.96] }),
    stone([r * 0.85, 0.26, r * 0.98], [s * 0.05 + c * 0.13, y + 0.52, c * 0.05 - s * 0.13], seed + 2, { color: VR.limeLight, round: 0.2, rot: [0, rib + 6, -9], taper: [0.62, 0.86] }),
    weed(-c * r * 0.9, y + 0.2, s * r * 0.9 + 0.12, 5, 0.75, seed + 5, { spread: 0.2, hang: true, w: 0.07 }),
    ...barnacles([-s * r * 0.95, y + 0.2, -c * r * 0.95], [0.34, 0.02, 0.34], 4, seed + 7, 0.06, [0, 0, 0]),
  ];
}

function column(v: number): P[] {
  const out: P[] = [...fluted(4.3, 0.46, v * 5 + 2), ...capital(4.26, 0.46, v + 40)];
  // green runs under the bronze, weed at the foot
  out.push(weed(0.42, 0.36, 0.34, 5, 0.8, v * 3 + 7, { spread: 0.22 }));
  if (v !== 1) out.push(...coral(-0.48, 0.3, 0.3, 0.7, v + 3, { arms: 3 }));
  out.push(...barnacles([0.1, 1.1, 0.46], [0.5, 1.3, 0.06], 7, v + 11, 0.055));
  if (v === 2) out.push({ shape: 'torus', bone: B, r: 0.47, tube: 0.045, segs: 18, sides: 4, pos: [0, 2.5, 0], rot: [3, 0, 2], color: VR.bronzeLight, mat: 'metal' });
  return out;
}

function columnBroken(v: number): P[] {
  const r = 0.46;
  const drum = (x: number, z: number, yaw: number, len: number, s: number): P => ({ shape: 'lathe', bone: B, profile: [[r * 0.2, -len / 2 - 0.02], [r * 0.93, -len / 2], [r * 0.97, 0], [r * 0.93, len / 2], [r * 0.2, len / 2 + 0.03]], sides: 18, lobes: 9, lobeDepth: -0.1, pos: [x, r * 0.72, z], rot: [90, yaw, s * 7], color: VR.limeLight, shade: 0.9, mat: 'stone', smooth: 34 });
  return [
    stone([r * 3.1, 0.22, r * 3.1], [0, 0.11, 0], v + 1, { color: VR.limeDark, round: 0.25, rot: [2, 0, -2] }),
    { shape: 'lathe', bone: B, profile: [[r * 1.42, 0.2], [r * 1.3, 0.36], [r * 1.04, 0.5], [r, 1.0], [r * 0.9, 1.08]], sides: 18, lobes: 9, lobeDepth: -0.09, lobeFade: 0, color: VR.limeLight, mat: 'stone', smooth: 34 },
    { shape: 'sphere', bone: B, r: r * 0.92, detail: 1, squash: [1, 0.34, 1], pos: [0, 1.06, 0], rot: [16, 30 + v * 40, 12], noise: [0.07, 4, v + 2], color: VR.limeLight, mat: 'stone', smooth: 14 },
    drum(1.12, 0.24, 24 + v * 30, 0.8, 1),
    drum(v === 0 ? -1.0 : -0.75, 0.75, -50 + v * 45, 0.55, -1),
    stone([0.34, 0.24, 0.3], [0.5, 0.1, 0.9], v + 9, { color: VR.lime, rot: [10, 40, 12] }),
    weed(0.2, 1.04, 0.1, 5, 0.42, v + 5, { spread: 0.16 }),
    weed(1.0, 0.0, -0.3, 4, 0.7, v + 25, { spread: 0.2 }),
    ...barnacles([0.05, 0.62, 0.47], [0.5, 0.5, 0.05], 7, v + 31, 0.055),
  ];
}

/**
 * Bell on its frame. In the foreground it only sinks (INK_CUT): that needs a piece as wide below as above, so the lashing
 * of the struts stands out about as far as the beam; an open arch would be drawn into its two feet and smear the bell.
 */
function bell(v: number): P[] {
  const post = (s: number): P[] => [
    { shape: 'loft', bone: B, path: [[s * 1.18, -0.05, 0, 0.17, 0.2], [s * 1.12, 1.4, 0, 0.13, 0.16], [s * 1.04, 2.7, 0, 0.12, 0.14]], sides: 6, power: 3, subdiv: 0, color: VR.woodDark, mat: 'wood' },
    { shape: 'loft', bone: B, path: [[s * 1.2, 0.0, 0.62, 0.09], [s * 1.1, 1.5, 0.08, 0.08]], sides: 5, subdiv: 0, color: VR.wood, mat: 'wood' },
    { shape: 'torus', bone: B, r: 0.2, tube: 0.04, segs: 8, sides: 3, pos: [s * 1.14, 1.16, 0.04], color: VR.kelpDark, mat: 'cloth' },
    // the foot: two dressed blocks and a small one, held by a bronze shoe
    stone([0.56, 0.3, 0.62], [s * 1.2, 0.1, -0.16], 7 + s, { color: VR.lime, round: 0.22, rot: [0, s * 4, 0] }),
    stone([0.5, 0.24, 0.5], [s * 1.22, 0.08, 0.46], 10 + s, { color: VR.limeDark, round: 0.26, rot: [0, -s * 7, 0] }),
    { shape: 'rbox', bone: B, segs: 0, size: [0.44, 0.34, 0.46], pos: [s * 1.17, 0.28, 0], round: 0.2, color: VR.verdi, mat: 'metal' },
    { shape: 'torus', bone: B, r: 0.18, tube: 0.035, segs: 8, sides: 3, pos: [s * 1.08, 2.0, 0], color: VR.verdi, mat: 'metal' },
  ];
  return [
    ...post(1),
    ...post(-1),
    { shape: 'loft', bone: B, path: [[-1.62, 2.68, 0, 0.14, 0.14], [-0.8, 2.79, 0, 0.17, 0.17], [0, 2.86, 0, 0.2, 0.2], [0.8, 2.79, 0, 0.17, 0.17], [1.62, 2.68, 0, 0.14, 0.14]], sides: 6, power: 3, color: VR.woodDark, mat: 'wood' },
    ...pair({ shape: 'torus', bone: B, r: 0.17, tube: 0.035, segs: 8, sides: 3, pos: [1.46, 2.7, 0], rot: [0, 0, 90], color: VR.verdi, mat: 'metal' }),
    // the sill under the bell, hollowed by the drip
    { shape: 'lathe', bone: B, profile: [[0.66, -0.04], [0.64, 0.1], [0.56, 0.15], [0.42, 0.13], [0.36, 0.07], [0, 0.05]], sides: 9, color: VR.limeDark, mat: 'stone', smooth: 20 },
    ...at([
      { shape: 'lathe', bone: B, profile: [[0.74, 0], [0.82, 0.04], [0.76, 0.16], [0.58, 0.5], [0.5, 0.86], [0.42, 1.08], [0.2, 1.2], [0.0, 1.22]], sides: 20, subdiv: 1, color: VR.verdi, mat: 'metal' },
      { shape: 'lathe', bone: B, profile: [[0.72, 0.0], [0.5, 0.3], [0.3, 0.8]], sides: 16, color: VR.black, mat: 'metal' },
      { shape: 'torus', bone: B, r: 0.63, tube: 0.035, segs: 22, sides: 4, pos: [0, 0.44, 0], color: VR.bronzeLight, mat: 'metal' },
      { shape: 'torus', bone: B, r: 0.47, tube: 0.03, segs: 20, sides: 4, pos: [0, 0.98, 0], color: VR.bronzeLight, mat: 'metal' },
      ...radial({ shape: 'extrude', bone: B, outline: [[-0.09, -0.05], [0.09, -0.05], [0.09, 0.07], [0.05, 0.02], [0, 0.11], [-0.05, 0.02], [-0.09, 0.07]], depth: 0.03, color: VR.bronzeLight, mat: 'metal', rot: [-14, 0, 0] }, 6, 0.555, { y: 0.7 }),
      { shape: 'lathe', bone: B, profile: [[0.02, -0.18], [0.12, -0.14], [0.13, -0.04], [0.04, 0.06], [0.03, 0.4]], sides: 8, color: VR.bronzeDark, mat: 'metal' },
      ...barnacles([0.5, 0.22, 0.52], [0.4, 0.3, 0.2], 8, v + 3, 0.055, [70, 40, 0]),
    ], [0, 1.42, 0], v === 0 ? 8 : -12, 1.0),
    ...pair({ shape: 'torus', bone: B, r: 0.14, tube: 0.045, segs: 8, sides: 4, pos: [0.16, 2.66, 0], rot: [90, 0, 0], color: VR.bronze, mat: 'metal' }),
    weed(0.62, 1.86, 0.56, 4, 0.5, v + 5, { spread: 0.2, hang: true }),
    weed(-0.86, 0.06, 0.46, 6, 0.6, v + 8, { spread: 0.18 }),
  ];
}

function lampPost(v: number): P[] {
  const l = [2, -4, 5][v] as number;
  return at([
    stone([0.6, 0.2, 0.6], [0, 0.1, 0], v + 3, { color: VR.limeDark }),
    { shape: 'lathe', bone: B, profile: [[0.2, 0.18], [0.13, 0.34], [0.07, 0.42], [0.075, 0.9], [0.05, 1.0], [0.052, 1.72], [0.09, 1.78], [0.05, 1.86]], sides: 8, color: VR.bronze, mat: 'metal' },
    // three kelp-leaf brackets hold the ball
    ...radial(tine(B, [[0, 0, 0.02], [0, 0.12, 0.2], [0, 0.34, 0.24], [0, 0.5, 0.12]], 0.035, { color: VR.verdi, mat: 'metal', sides: 5 }), 3, 0.03, { y: 1.82, startDeg: 30 }),
    { shape: 'sphere', bone: B, r: 0.2, detail: 1, pos: [0, 2.12, 0], color: GLASS, emissive: 0.9 },
    { shape: 'lathe', bone: B, profile: [[0.24, 2.3], [0.13, 2.38], [0.03, 2.58], [0, 2.62]], sides: 8, color: VR.verdiDark, mat: 'metal' },
    { shape: 'torus', bone: B, r: 0.21, tube: 0.022, segs: 14, sides: 3, pos: [0, 2.12, 0], rot: [90, 30, 0], color: VR.bronzeLight, mat: 'metal' },
    weed(0.08, 0.16, 0.12, 4, 0.55, v + 5, { spread: 0.16 }),
    ...barnacles([0, 0.36, 0.14], [0.2, 0.3, 0.05], 4, v + 9, 0.04),
  ], [0, 0, 0], v * 40, 1).map((p) => ({ ...p, pos: p.pos ? [p.pos[0] + (p.pos[1] * l) / 60, p.pos[1], p.pos[2]] : p.pos }) as P);
}

function sluiceWheel(v: number): P[] {
  const wheel: P[] = [
    { shape: 'torus', bone: B, r: 0.92, tube: 0.085, segs: 28, sides: 6, rot: [90, 0, 0], color: VR.bronze, mat: 'metal' },
    { shape: 'torus', bone: B, r: 0.62, tube: 0.04, segs: 22, sides: 4, rot: [90, 0, 0], color: VR.bronzeLight, mat: 'metal' },
    { shape: 'lathe', bone: B, profile: [[0.2, -0.16], [0.24, -0.06], [0.16, 0.1], [0.08, 0.2], [0, 0.22]], sides: 12, rot: [90, 0, 0], color: VR.verdi, mat: 'metal' },
    ...Array.from({ length: 6 }, (_, i): P => ({ shape: 'loft', bone: B, path: [[0, 0.14, 0, 0.05, 0.035], [0, 0.5, 0.02, 0.035, 0.03], [0, 0.9, 0, 0.05, 0.035]], sides: 5, subdiv: 0, rot: [0, 0, i * 60 + 8], color: VR.bronze, mat: 'metal' })),
    ...Array.from({ length: 6 }, (_, i): P => {
      const a = ((i * 60 + 8) * Math.PI) / 180;
      return { shape: 'lathe', bone: B, profile: [[0.05, 0], [0.065, 0.1], [0.05, 0.3], [0.07, 0.34], [0, 0.38]], sides: 7, pos: [-Math.sin(a) * 0.92, Math.cos(a) * 0.92, 0], rot: [90, 0, 0], color: VR.bronzeLight, mat: 'metal' };
    }),
  ];
  return [
    stone([1.5, 0.24, 1.1], [0, 0.12, -0.2], v + 1, { color: VR.limeDark }),
    ...pair({ shape: 'loft', bone: B, path: [[0.52, 0.1, -0.42, 0.13, 0.17], [0.3, 1.1, -0.3, 0.1, 0.14], [0.14, 1.36, -0.22, 0.09, 0.12]], sides: 6, power: 3, subdiv: 1, color: VR.verdiDark, mat: 'metal' }),
    { shape: 'lathe', bone: B, profile: [[0.15, -0.4], [0.15, 0.24]], sides: 10, pos: [0, 1.3, -0.14], rot: [90, 0, 0], color: VR.bronzeDark, mat: 'metal' },
    ...at(wheel, [0, 1.3, 0.1], 0, 1),
    ...pipe([[-0.6, 0.0, -0.5], [-0.62, 0.5, -0.5], [-0.3, 0.8, -0.48]], 0.09),
    ...barnacles([0.3, 0.34, 0.3], [0.8, 0.1, 0.3], 6, v + 4, 0.05, [0, 0, 0]),
    weed(-0.62, 0.1, 0.2, 5, 0.6, v + 3),
  ];
}

function conduit(v: number): P[] {
  const r = 0.2;
  const g = v === 1 ? VR.glass : SEA;
  return [
    ...pipe([[-0.75, 0.0, 0.0], [-0.74, 0.44, 0.0], [-0.4, 0.62, 0.0], [-0.24, 0.62, 0]], r),
    // glass insert between two flanges: the light runs through here
    { shape: 'lathe', bone: B, profile: [[r * 0.8, -0.2], [r * 0.86, 0], [r * 0.8, 0.2]], sides: 10, pos: [0, 0.62, 0], rot: [0, 0, 90], color: g, emissive: 0.85, mat: 'crystal' },
    ...[0, 120, 240].map((d): P => ({ shape: 'cyl', bone: B, r: 0.026, h: 0.44, sides: 4, pos: [0, 0.62 + Math.cos((d * Math.PI) / 180) * r * 1.12, Math.sin((d * Math.PI) / 180) * r * 1.12], rot: [0, 0, 90], color: VR.verdi, mat: 'metal' })),
    ...pipe([[0.24, 0.62, 0], [0.46, 0.62, 0], [0.74, 0.42, 0.1], [0.78, 0.0, 0.14]], r),
    { shape: 'torus', bone: B, r: 0.14, tube: 0.03, segs: 12, sides: 4, pos: [0.42, 0.98, 0], color: VR.rust, mat: 'metal' },
    { shape: 'cyl', bone: B, r: 0.04, h: 0.22, sides: 6, pos: [0.42, 0.88, 0], color: VR.bronzeDark, mat: 'metal' },
    ...barnacles([-0.74, 0.3, 0.2], [0.2, 0.3, 0.06], 5, v + 2, 0.045),
    weed(0.78, 0, 0.3, 4, 0.5, v + 6),
  ];
}

function capacitor(v: number): P[] {
  return [
    { shape: 'lathe', bone: B, profile: [[0.44, 0], [0.46, 0.12], [0.36, 0.2], [0.36, 0.28]], sides: 14, color: VR.bronzeDark, mat: 'metal' },
    { shape: 'lathe', bone: B, profile: [[0.2, 0.26], [0.24, 0.5], [0.24, 0.84], [0.2, 1.04]], sides: 12, color: 0xbfe8f4, emissive: 1, mat: 'crystal' },
    ...radial({ shape: 'loft', bone: B, path: [[0, 0.24, 0.02, 0.045, 0.03], [0, 0.64, 0.07, 0.035, 0.025], [0, 1.06, 0.0, 0.05, 0.03]], sides: 5, subdiv: 1, color: VR.verdi, mat: 'metal' }, 4, 0.3, { startDeg: 45 }),
    ...[0.42, 0.64, 0.86].map((y): P => ({ shape: 'torus', bone: B, r: 0.3, tube: 0.022, segs: 16, sides: 3, pos: [0, y, 0], color: VR.bronzeLight, mat: 'metal' })),
    { shape: 'lathe', bone: B, profile: [[0.36, 1.04], [0.38, 1.12], [0.22, 1.2], [0.1, 1.28], [0.12, 1.36], [0, 1.42]], sides: 12, color: VR.bronze, mat: 'metal' },
    ...pair(tine(B, [[0.1, 1.24, 0], [0.42, 1.32, 0], [0.52, 1.06, 0]], 0.04, { color: VR.rust, mat: 'metal', sides: 5, tip: 0.03 })),
    ...barnacles([0.2, 0.1, 0.4], [0.4, 0.14, 0.05], 4, v + 1, 0.045),
  ];
}

function boat(v: number): P[] {
  const out: P[] = [];
  // ribs and three strakes a side; the stern has gone under
  const half = (t: number): number => Math.sin(Math.min(1, (1 - t) * 1.25 + 0.05) * 1.5708) * 0.62;
  for (const s of [1, -1]) for (let k = 0; k < 4; k++) {
    if (v === 1 && s === -1 && k === 3) continue;
    const y = 0.08 + k * 0.2;
    const f = 0.62 + k * 0.14;
    out.push({ shape: 'loft', bone: B, path: [0, 0.25, 0.5, 0.75, 1].map((t) => [s * half(t) * f, y + t * t * 0.34 + (hash(k * 5 + v) - 0.5) * 0.04, -1.5 + t * 3.0, 0.024, 0.115] as [number, number, number, number, number]), side: [1, 0, 0], sides: 4, power: 4, subdiv: 1, color: k === 3 ? VR.wood : VR.woodDark, shade: 0.86 + hash(k + v * 3 + s) * 0.3, mat: 'wood' });
  }
  for (const [i, t] of [0.12, 0.34, 0.56, 0.76].entries()) {
    const w = half(t) * 1.0;
    out.push({ shape: 'loft', bone: B, path: [[-w, 0.86, 0, 0.04], [-w * 0.8, 0.3, 0, 0.045], [0, 0.08, 0, 0.05], [w * 0.8, 0.3, 0, 0.045], [w, i === 1 ? 0.6 : 0.9, 0, 0.04]], sides: 5, subdiv: 1, pos: [0, t * t * 0.26, -1.5 + t * 3], color: VR.wood, mat: 'wood' });
  }
  out.push(tine(B, [[0, 0.1, 1.42], [0, 0.6, 1.6], [0, 1.15, 1.5], [0, 1.3, 1.28]], 0.09, { color: VR.woodDark, mat: 'wood', sides: 6, tip: 0.05 }));
  out.push({ shape: 'loft', bone: B, path: [[-0.52, 0.62, 0.05, 0.12, 0.03], [0.5, 0.64, 0.02, 0.12, 0.03]], side: [0, 0, 1], sides: 4, power: 4, subdiv: 0, color: VR.wood, mat: 'wood' });
  out.push(...at([{ shape: 'loft', bone: B, path: [[0, 0, 0, 0.035], [0, 1.5, 0, 0.03]], sides: 5, subdiv: 0, color: VR.wood, mat: 'wood' }, { shape: 'extrude', bone: B, outline: [[-0.09, 1.4], [0.09, 1.4], [0.12, 1.9], [0, 2.02], [-0.12, 1.9]], depth: 0.03, color: VR.wood, mat: 'wood' }], [0.34, 0.5, -0.9], 24, 0.9).map((p) => ({ ...p, rot: [62, p.rot?.[1] ?? 0, 0] }) as P));
  out.push(weed(-0.1, 0.2, -0.6, 8, 0.7, v + 4, { spread: 0.4 }), weed(0.6, 0, 0.6, 5, 0.5, v + 14));
  out.push(...barnacles([0.58, 0.4, 0.2], [0.1, 0.4, 1.4], 8, v + 6, 0.06, [0, 0, 80]));
  return at(out, [0, -0.08, 0], 0, 1).map((p) => ({ ...p, rot: [(p.rot?.[0] ?? 0) - 6, p.rot?.[1] ?? 0, (p.rot?.[2] ?? 0) + (v === 0 ? 9 : -11)] }) as P);
}

function fountain(): P[] {
  return [
    { shape: 'lathe', bone: B, profile: [[1.62, 0], [1.66, 0.1], [1.46, 0.18], [1.38, 0.44], [1.56, 0.56], [1.54, 0.66], [1.36, 0.68], [1.26, 0.6], [1.2, 0.22], [0.0, 0.18]], sides: 24, lobes: 8, lobeDepth: 0.05, color: VR.lime, mat: 'stone', smooth: 30 },
    { shape: 'lathe', bone: B, profile: [[0.42, 0.16], [0.3, 0.3], [0.2, 0.5], [0.24, 0.8], [0.16, 0.94]], sides: 14, color: VR.limeLight, mat: 'stone' },
    { shape: 'lathe', bone: B, profile: [[0.12, 0.92], [0.4, 1.02], [0.68, 1.16], [0.72, 1.22], [0.56, 1.2], [0.2, 1.1]], sides: 20, lobes: 10, lobeDepth: 0.08, color: VR.verdi, mat: 'metal' },
    ...radial(shell(0.34, [0, 0, 0], [-28, 0, 0], VR.verdiLight, 3), 3, 0.12, { y: 1.12, startDeg: 20 }),
    { shape: 'sphere', bone: B, r: 0.14, detail: 1, pos: [0, 1.5, 0], color: VR.bronzeLight, mat: 'metal' },
    ...shells(5, 0.8, 4).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1] + 0.22, p.pos![2]] }) as P),
    ...coral(-0.9, 0.24, 0.4, 0.8, 5, { arms: 4 }),
    weed(0.7, 0.2, -0.5, 7, 0.9, 3, { spread: 0.3 }),
    ...barnacles([0.3, 0.4, 1.42], [1.2, 0.3, 0.05], 8, 8, 0.055),
    stone([0.5, 0.2, 0.3], [1.7, 0.08, 0.9], 5, { rot: [8, 30, 6] }),
  ];
}

function shells(n: number, spread: number, seed: number): P[] {
  const r = seq(seed * 3 + 1);
  return Array.from({ length: n }, (_, i): P => {
    const a = r() * 6.283;
    const d = Math.sqrt(r()) * spread;
    const s = 0.12 + r() * 0.15;
    if (i % 4 === 3) return { shape: 'lathe', bone: B, profile: [[0, -s * 1.3], [s * 0.34, -s * 0.5], [s * 0.6, 0.1 * s], [s * 0.4, s * 0.5], [0, s * 0.62]], sides: 8, lobes: 5, lobeTwist: 200, lobeDepth: 0.16, subdiv: 0, pos: [Math.sin(a) * d, s * 0.5, Math.cos(a) * d], rot: [80, r() * 360, 0], color: r() < 0.5 ? VR.coralLight : VR.limeLight, mat: 'bone' };
    return shell(s, [Math.sin(a) * d, 0.02 + (1 - d / spread) * 0.16, Math.cos(a) * d], [-66 + r() * 26, r() * 360, 0], r() < 0.25 ? VR.coralLight : r() < 0.5 ? VR.lime : VR.limeLight, i + seed, 8, false);
  });
}
const shellHeap = (v: number): P[] => [
  { shape: 'sphere', bone: B, r: 0.44, detail: 1, squash: [1, 0.22, 0.8], noise: [0.08, 4, v + 1], color: VR.limeDark, mat: 'stone', smooth: 20 },
  ...shells(7, 0.52, v + 2),
  ...(v === 2 ? [{ shape: 'extrude', bone: B, outline: [[-0.02, 0], [0.02, 0], [0.02, 0.3], [0.09, 0.34], [0, 0.42], [-0.09, 0.34], [-0.02, 0.3]] as [number, number][], depth: 0.03, pos: [0.2, 0.1, 0.2] as [number, number, number], rot: [-40, 60, 20] as [number, number, number], color: VR.verdi, mat: 'metal' as const } as P] : []),
];

const amphora = (v: number): P[] => at([
  { shape: 'lathe', bone: B, profile: [[0.05, 0], [0.12, 0.04], [0.24, 0.26], [0.28, 0.46], [0.2, 0.66], [0.09, 0.74], [0.08, 0.84], [0.13, 0.9], [0.05, 0.87]], sides: 12, subdiv: 0, color: v === 1 ? VR.roofRose : VR.lime, mat: 'stone' },
  { shape: 'torus', bone: B, r: 0.262, tube: 0.018, segs: 12, sides: 3, pos: [0, 0.5, 0], color: VR.cloth, mat: 'stone' },
  { shape: 'torus', bone: B, r: 0.22, tube: 0.016, segs: 12, sides: 3, pos: [0, 0.6, 0], color: VR.crest, mat: 'stone' },
  ...pair(tine(B, [[0.08, 0.84, 0], [0.24, 0.86, 0], [0.26, 0.64, 0]], 0.026, { color: v === 1 ? VR.roofRose : VR.lime, mat: 'stone', sides: 5, tip: 0.02 })),
  ...barnacles([-0.1, 0.3, 0.2], [0.24, 0.36, 0.1], 4, v + 2, 0.05),
  weed(0.12, 0.02, 0.16, 3, 0.4, v + 3, { spread: 0.1 }),
], [0, v === 2 ? 0.1 : -0.03, 0], v * 60, 1).map((p) => ({ ...p, rot: [(p.rot?.[0] ?? 0) + (v === 2 ? 0 : 5), p.rot?.[1] ?? 0, (p.rot?.[2] ?? 0) + (v - 1) * 6] }) as P);

const coffer = (v: number): P[] => [
  { shape: 'sphere', bone: B, r: 0.72, detail: 1, squash: [1, 0.22, 0.8], pos: [-0.1, 0, 0.1], noise: [0.08, 3, v + 3], color: VR.silt, mat: 'stone', smooth: 20 },
  ...at([
    { shape: 'rbox', bone: B, size: [1.06, 0.44, 0.66], pos: [0, 0.22, 0], round: 0.16, segs: 0, taper: 1.05, color: VR.woodDark, mat: 'wood', smooth: 24 },
    { shape: 'loft', bone: B, path: [[-0.54, 0.44, 0, 0.35, 0.24], [0.54, 0.44, 0, 0.35, 0.24]], side: [0, 0, 1], sides: 10, subdiv: 0, capStart: 'flat', capEnd: 'flat', color: VR.wood, mat: 'wood' },
    ...[-0.38, 0, 0.38].map((x): P => ({ shape: 'loft', bone: B, path: [[x - 0.05, 0.44, 0, 0.37, 0.265], [x + 0.05, 0.44, 0, 0.37, 0.265]], side: [0, 0, 1], sides: 10, subdiv: 0, capStart: 'flat', capEnd: 'flat', color: VR.verdi, mat: 'metal' })),
    // the lid stands a finger open: gold in the slit
    { shape: 'rbox', bone: B, size: [0.98, 0.05, 0.05], pos: [0, 0.45, 0.335], round: 0.3, segs: 0, color: VR.glass, emissive: 0.7 },
    { shape: 'extrude', bone: B, outline: [[-0.09, -0.1], [0.09, -0.1], [0.11, 0.06], [0, 0.13], [-0.11, 0.06]], depth: 0.06, pos: [0, 0.4, 0.37], color: VR.bronzeLight, mat: 'metal' },
    ...barnacles([0.3, 0.2, 0.35], [0.4, 0.3, 0.05], 5, v + 4, 0.05),
  ], [0, 0.02, 0], v * 50, 1).map((p) => ({ ...p, rot: [(p.rot?.[0] ?? 0) - 7, p.rot?.[1] ?? 0, (p.rot?.[2] ?? 0) + 6] }) as P),
  ...[[0.6, 0.5], [0.42, 0.62], [0.7, 0.3]].map(([x, z], i): P => ({ shape: 'cyl', bone: B, r: 0.06, h: 0.02, sides: 8, pos: [x as number, 0.09, z as number], rot: [i * 20, 0, 12], color: VR.bronzeLight, mat: 'metal' })),
  weed(-0.6, 0.02, 0.3, 4, 0.5, v + 3),
];

const bench = (v: number): P[] => [
  { shape: 'loft', bone: B, path: [[-0.82, 0.47, 0, 0.28, 0.07], [0, 0.45, 0, 0.27, 0.07], [0.82, 0.47, 0, 0.28, 0.07]], side: [0, 0, 1], sides: 6, power: 4, subdiv: 1, capStart: 'flat', capEnd: 'flat', color: VR.limeLight, mat: 'stone' },
  ...pair(stone([0.2, 0.42, 0.46], [0.56, 0.2, 0], v + 1, { color: VR.lime, taper: 0.8, rot: [0, 0, 3] })),
  ...pair({ shape: 'lathe', bone: B, profile: [[0.1, -0.24], [0.11, 0], [0.1, 0.24]], sides: 10, pos: [0.78, 0.6, 0], rot: [90, 0, 0], color: VR.verdi, mat: 'metal' }),
  { shape: 'extrude', bone: B, outline: [[-0.7, 0], [0.7, 0], [0.62, 0.34], [0.3, 0.44], [0.16, 0.62], [0, 0.68], [-0.16, 0.62], [-0.34, 0.42], [-0.62, 0.3]], depth: 0.07, bevel: 0.02, pos: [0, 0.5, -0.25], rot: [-8, 0, 0], color: VR.verdiDark, mat: 'metal' },
  { shape: 'extrude', bone: B, outline: [[-0.13, 0], [0.13, 0], [0.13, 0.14], [0.065, 0.06], [0, 0.18], [-0.065, 0.06], [-0.13, 0.14]], depth: 0.04, pos: [0, 0.78, -0.24], rot: [-8, 0, 0], color: VR.bronzeLight, mat: 'metal' },
  weed(-0.7, 0.0, 0.2, 5, 0.5, v + 3),
  ...barnacles([0.3, 0.46, 0.26], [0.9, 0.06, 0.05], 5, v + 6, 0.045),
];

function rail(v: number): P[] {
  const out: P[] = [];
  for (const x of [-0.95, 0.95]) out.push(stone([0.24, 0.86, 0.28], [x, 0.43, 0], v * 5 + x, { color: VR.lime, taper: 0.9 }), stone([0.32, 0.1, 0.36], [x, 0.9, 0], v + 8 + x, { color: VR.limeLight, round: 0.4 }));
  for (let i = 0; i < 5; i++) {
    if (v === 1 && i === 3) continue;
    out.push({ shape: 'lathe', bone: B, profile: [[0.07, 0.04], [0.045, 0.12], [0.085, 0.3], [0.04, 0.52], [0.06, 0.66]], sides: 7, pos: [-0.64 + i * 0.32, 0, 0], rot: [0, 0, (hash(i + v) - 0.5) * 5], color: VR.limeLight, mat: 'stone' });
  }
  out.push({ shape: 'loft', bone: B, path: v === 1 ? [[-0.84, 0.74, 0, 0.05], [0.1, 0.72, 0, 0.05], [0.4, 0.64, 0.03, 0.045]] : [[-0.84, 0.74, 0, 0.05], [0, 0.76, 0, 0.05], [0.84, 0.74, 0, 0.05]], sides: 6, subdiv: 1, color: VR.verdi, mat: 'metal' });
  out.push(stone([1.8, 0.08, 0.26], [0, 0.03, 0], v + 3, { color: VR.limeDark }), weed(0.3 - v * 0.5, 0.02, 0.12, 4, 0.42, v + 3, { spread: 0.2 }));
  return out;
}

function chandelier(): P[] {
  const ring = (r: number, y: number): P => ({ shape: 'torus', bone: B, r, tube: 0.05, segs: 28, sides: 5, pos: [0, y, 0], color: VR.bronze, mat: 'metal' });
  const parts: P[] = [
    ring(1.12, 0), ring(0.62, 0.34),
    { shape: 'lathe', bone: B, profile: [[0, -0.2], [0.13, -0.12], [0.16, 0.06], [0.07, 0.28], [0.1, 0.6], [0, 0.7]], sides: 10, color: VR.verdi, mat: 'metal' },
  ];
  for (let i = 0; i < 8; i++) {
    const a = i * 45;
    const s = Math.sin((a * Math.PI) / 180);
    const c = Math.cos((a * Math.PI) / 180);
    parts.push(tine(B, [[s * 0.1, 0.1, c * 0.1], [s * 0.6, -0.06, c * 0.6], [s * 1.12, 0.02, c * 1.12], [s * 1.26, 0.2, c * 1.26]], 0.04, { color: VR.verdi, mat: 'metal', sides: 5, tip: 0.026 }));
    if (i !== 3) parts.push({ shape: 'crystal', bone: B, r: 0.075, h: 0.3, sides: 6, pos: [s * 1.12, -0.18, c * 1.12], color: i === 1 || i === 6 ? VR.glass : 0x9fb6b4, emissive: i === 1 || i === 6 ? 0.95 : undefined, mat: 'crystal' });
  }
  return [
    ...parts.map((p) => ({ ...p, pos: p.pos ?? [0, 0, 0] }) as P).map((p) => tilt(p, 17, 0.34)),
    ...chainLinks([0.1, 0.9, 0.0], [0.9, 0.06, -0.9], 0.18, 12, 0.065),
    ...chainLinks([0.9, 0.06, -0.9], [1.7, 0.05, -0.5], 0.0, 9, 0.065),
    ...shells(4, 0.9, 6),
    weed(-0.9, 0.0, 0.5, 5, 0.5, 9),
  ];
}
/** Lean a part around the X axis by `deg` and lift it. */
export function tilt(p: P, deg: number, lift: number): P {
  const a = (deg * Math.PI) / 180;
  const q = p.pos ?? [0, 0, 0];
  if (p.rot && (p.rot[1] || p.rot[2])) return { ...p, pos: [q[0], q[1] * Math.cos(a) - q[2] * Math.sin(a) + lift, q[1] * Math.sin(a) + q[2] * Math.cos(a)] } as P;
  return { ...p, pos: [q[0], q[1] * Math.cos(a) - q[2] * Math.sin(a) + lift, q[1] * Math.sin(a) + q[2] * Math.cos(a)], rot: [(p.rot?.[0] ?? 0) + deg, 0, 0] } as P;
}

/** Banner of the house of Elar on a bronze rod with its bracket; faces +Z. Crown over two waves. */
export function banner(v: number, h = 2.7): P[] {
  const w = 0.62;
  const rows = 7;
  const cols = 6;
  const tris: number[] = [];
  const f = (i: number, j: number): [number, number, number] => {
    const u = i / cols - 0.5;
    const t = j / rows;
    const hem = j === rows ? ((i % 2) * 0.24 + hash(v * 7 + i) * 0.22) * (i === 0 || i === cols ? 0.4 : 1) : 0;
    return [u * w * 2 * (1 - t * 0.12) + Math.sin(t * 3 + v) * 0.05 * t, -t * h + hem, 0.1 + Math.sin(u * 9 + v) * 0.05 * (0.3 + t) + t * t * 0.14];
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const [a, b, c, d] = [f(i, j + 1), f(i + 1, j + 1), f(i + 1, j), f(i, j)];
    tris.push(...a, ...b, ...c, ...a, ...c, ...d, ...b, ...a, ...c, ...c, ...a, ...d);
  }
  const y = h + 0.5;
  const crest: P = { shape: 'extrude', bone: B, outline: [[-0.26, 0], [0.26, 0], [0.3, 0.3], [0.17, 0.14], [0.09, 0.34], [0, 0.16], [-0.09, 0.34], [-0.17, 0.14], [-0.3, 0.3]], depth: 0.03, pos: [0.02, y - 1.05, 0.2], rot: [-4, 0, 0], color: VR.crest, mat: 'cloth', smooth: 0 };
  const wave = (yy: number, z: number): P => ({ shape: 'loft', bone: B, path: [[-0.34, yy, z, 0.03, 0.02], [-0.17, yy + 0.09, z + 0.02, 0.035, 0.02], [0, yy, z + 0.02, 0.035, 0.02], [0.17, yy + 0.09, z + 0.02, 0.035, 0.02], [0.34, yy, z, 0.03, 0.02]], sides: 4, subdiv: 1, color: VR.crest, mat: 'cloth' });
  return [
    { shape: 'tris', bone: B, tris, pos: [0, y, 0], color: v % 2 === 0 ? VR.cloth : VR.clothPale, mat: 'cloth', smooth: 70 },
    { shape: 'cyl', bone: B, r: 0.035, h: 1.5, sides: 6, pos: [0, y + 0.02, 0.1], rot: [0, 0, 90], color: VR.bronze, mat: 'metal' },
    ...pair({ shape: 'sphere', bone: B, r: 0.07, detail: 1, pos: [0.78, y + 0.02, 0.1], color: VR.bronzeLight, mat: 'metal' }),
    crest,
    wave(y - 1.36, 0.21),
    wave(y - 1.52, 0.225),
    weed(v % 2 === 0 ? 0.4 : -0.35, y - 0.02, 0.14, 4, 0.8, v + 3, { spread: 0.16, hang: true }),
  ];
}

const statueCoral = (v: number): P[] => [
  ...plinth(1.0, 0.95, v + 11),
  ...at(bronzeKing(v + 1, false), [0, 0.95, 0], v === 0 ? 10 : -14, 1.0),
  // the reef has taken one side of the figure
  ...coral(-0.42, 0.9, 0.2, 1.5, v + 2, { arms: 5, r: 0.1, fork: 2 }),
  ...coral(0.36, 1.9, -0.05, 1.05, v + 21, { arms: 3, r: 0.075, color: VR.coralLight }),
  ...coral(-0.3, 2.3, 0.1, 0.9, v + 31, { arms: 3, r: 0.065, fork: 1 }),
  ...coral(-0.7, 0.0, 0.6, 0.8, v + 41, { arms: 3, fork: 1 }),
  weed(0.5, 0.9, 0.4, 6, 0.8, v + 6, { spread: 0.24 }),
  ...barnacles([0.2, 0.7, 0.46], [0.6, 0.5, 0.05], 8, v + 5, 0.06),
];

const kelp = (v: number): P[] => [weed(0, -0.02, 0, 5 + v, 0.95 + v * 0.18, v * 7 + 1, { spread: 0.2, w: 0.075, color: v === 2 ? VR.kelpLight : VR.kelp }), weed(0.1, -0.02, 0.1, 3, 0.55, v * 7 + 3, { spread: 0.25, w: 0.06, color: VR.kelpDark })];
const cluster = (v: number): P[] => [
  { shape: 'sphere', bone: B, r: 0.42, detail: 1, squash: [1, 0.5, 0.9], noise: [0.1, 4, v + 1], color: VR.coralDark, mat: 'stone', smooth: 18 },
  ...coral(0, 0.08, 0, 0.95 - v * 0.1, v * 3 + 1, { arms: 5 + v, fork: 2, r: 0.085, spread: 0.62, color: v === 1 ? VR.coralLight : VR.coral }),
  tufts(B, [0.24, 0.12, 0.26], 0.12, 0.12, [{ y: 0, n: 9, len: 0.22, droop: -40, w: 0.24 }], { color: VR.kelpLight, mat: 'foliage', seed: v + 3 }),
];

interface PropSpec extends StaticVisualDef { radius: number; info: Omit<GroundInfo[1], 'radius'> }
const spec = (parts: StaticVisualDef['parts'], height: number, radius: number, info: Partial<PropSpec['info']> = {}, more: Partial<StaticVisualDef> = {}): PropSpec => ({ parts, height, castShadow: false, radius, info: { height, shadowWidth: radius, roots: 0, ...info }, ...more });

export const PROPS: Record<string, PropSpec> = {
  vr_bronze_statue: spec((v) => [...plinth(1.0, 1.0, v), ...at(bronzeKing(v, true), [0, 1.0, 0], v * 8 - 8, 1), weed(-0.5, 0.2, 0.5, 5, 0.6, v + 2)], 3.4, 0.62, { shadowWidth: 0.7 }, { variants: 3 }),
  vr_statue_coral: spec(statueCoral, 3.5, 0.75, { shadowWidth: 0.9 }, { variants: 2 }),
  vr_column_verdigris: spec(column, 5, 0.62, { shadowWidth: 0.6 }, { variants: 3 }),
  vr_column_broken: spec(columnBroken, 1.25, 0.75, { shadowWidth: 0.7 }, { variants: 2 }),
  vr_bell: spec(bell, 3, 1.1, { shadowWidth: 1.2 }, { variants: 2 }),
  vr_sunglass_lamp: spec(lampPost, 2.6, 0.3, { shadowWidth: 0.2, glow: { ch: 'b', radius: 4.4, strength: 0.85 } }, { variants: 3, light: { color: 0xf2c878, intensity: 1.15, radius: 7, z: 2.1, flicker: 0.05 } }),
  vr_sluice_wheel: spec(sluiceWheel, 2.3, 0.8, { shadowWidth: 1 }, { variants: 2 }),
  vr_pipe_conduit: spec(conduit, 1, 0.55, { shadowWidth: 0.6, glow: { ch: 'a', radius: 2.4, strength: 0.6 } }, { variants: 3 }),
  vr_sunglass_capacitor: spec(capacitor, 1.4, 0.45, { shadowWidth: 0.4, glow: { ch: 'a', radius: 3.2, strength: 0.9 } }, { variants: 2, castShadow: true, light: { color: 0x9fe0ff, intensity: 0.8, radius: 5, z: 0.7, flicker: 0.4 } }),
  vr_boat_wreck: spec(boat, 1.3, 1.2, { shadowWidth: 1.3 }, { variants: 2 }),
  vr_fountain_dry: spec(fountain, 1.6, 1.5, { shadowWidth: 1.0 }),
  vr_bench_court: spec(bench, 1.1, 0.75, { shadowWidth: 0.8 }, { variants: 2 }),
  vr_bridge_rail: spec(rail, 0.95, 0.5, { shadowWidth: 0.6, height: 0.6 }, { variants: 2 }),
  vr_hollow_courtier: spec((v) => courtier(v), 1.7, 0.36, { shadowWidth: 0.4 }, { variants: 3 }),
  vr_chandelier_fallen: spec(chandelier, 1.2, 1.1, { shadowWidth: 1.2, glow: { ch: 'b', radius: 2.6, strength: 0.5 } }),
  vr_coral_cluster: spec(cluster, 0.95, 0.5, { shadowWidth: 0.6 }, { variants: 3, castShadow: true }),
  vr_amphora: spec(amphora, 0.92, 0.28, { shadowWidth: 0.3 }, { variants: 3, castShadow: true }),
  vr_treasure_coffer: spec(coffer, 0.75, 0.6, { shadowWidth: 0.6, glow: { ch: 'b', radius: 1.5, strength: 0.35 } }, { variants: 2, castShadow: true }),
  vr_kelp: spec(kelp, 1, 0.2, { height: 0.3 }, { variants: 3 }),
  vr_banner_elar: spec((v) => banner(v), 3.3, 0, { height: 0 }, { variants: 2 }),
  vr_shell_heap: spec(shellHeap, 0.3, 0.42, { height: 0.2 }, { variants: 3 }),
};

/** Contact, shadow and baked glow of the props for the ground painter. */
export const GROUND_INFO: readonly GroundInfo[] = Object.entries(PROPS).map(([id, p]): GroundInfo => [new RegExp('^' + id + '$'), { radius: p.radius, ...p.info }]);

let done = false;
export function registerVersunkenesReichProps(): void {
  if (done) return;
  done = true;
  for (const [id, { radius, info, ...def }] of Object.entries(PROPS)) {
    void radius;
    void info;
    const parts = def.parts ?? [];
    registerPropVisual(id, { ...def, parts: (v) => leanParts(typeof parts === 'function' ? parts(v) : parts) });
  }
}
