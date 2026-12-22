/** Scheiterfeste: battlements with archers, gates with portcullis, the bell on its gallows, winch, grates, frescoes. */
import { place } from '../../../models/compose';
import { hollow } from './field';
import { AK } from './palette';
import { B, bar, box, chainRun, crest, cut, ember, fire, hash, link, lump, tally } from './shapes';
import type { P } from './shapes';

/** Bay of the curtain wall, 2 m wide, face +Z. Variants: slit, archer behind the merlons, buttress, breach of soot. */
export const rampart = (v: number): P[] => {
  const out: P[] = [cut([2.1, 0.55, 1.35], [0, -0.05, 0.1], v + 1, { color: AK.fortDark, taper: [1, 0.86] })];
  let y = 0.48;
  for (let r = 0; r < 3; r++) {
    const n = r % 2 ? 3 : 2;
    const w = 2.04 / n;
    for (let i = 0; i < n; i++) out.push(cut([w, 0.72, 0.95], [-1.02 + (i + 0.5) * w, y, (hash(v * 9 + r * 5 + i) - 0.5) * 0.06], v * 17 + r * 5 + i));
    y += 0.71;
  }
  out.push(cut([2.1, 0.22, 1.3], [0, y, 0.06], v + 40, { color: AK.fortDark }));
  y += 0.2;
  for (const x of [-0.62, 0.42]) out.push(cut([0.66, 0.62, 0.5], [x, y, 0.42], v * 3 + Math.round(x * 10) + 50, { taper: 0.94 }));
  if (v % 4 === 0) out.push(box([0.12, 0.8, 0.1], [0, 1.6, 0.47], AK.black, { mat: 'cloth' }), box([0.4, 0.1, 0.1], [0, 1.6, 0.47], AK.black, { mat: 'cloth' }));
  if (v % 4 === 1) out.push(...place(hollow(0, 0, v + 3, { bow: true, tone: AK.ironDark }), { bone: B, pos: [-0.08, y - 0.15, -0.02] }));
  if (v % 4 === 2) out.push(cut([0.7, 2.3, 0.6], [0.1, 0, 0.66], v + 60, { taper: [0.86, 0.6] }), ...tally(10, -0.12, 1.6, 0.96, 0.18, AK.ashLight, { per: 5 }));
  if (v % 4 === 3) out.push(bar([-0.5, 2.1, 0.5], [-0.5, 2.24, 0.86], 0.04), { shape: 'lathe', bone: B, profile: [[0.05, 2.1], [0.2, 2.2], [0.22, 2.32], [0.16, 2.3]], sides: 9, pos: [-0.5, 0, 0.9], color: AK.ironDark, mat: 'metal' }, ...fire([-0.5, 2.28, 0.9], 0.13, 0.46, 3, v));
  return out;
};
export const parapet = (v: number): P[] => [
  ...[0, 1, 2].map((i): P => cut([0.68, 0.34 + (i === 1 ? 0.0 : 0.14 * hash(v + i)), 0.62], [-0.68 + i * 0.68, -0.05, (hash(v * 5 + i) - 0.5) * 0.1], v * 7 + i)),
  ...(v % 3 === 0 ? [lump([0.3, 0.02, 0.5], [0.4, 0.14, 0.26], v, AK.ash, { smooth: 40 })] : []),
];

/** Gate of the parade ground: two towers, raised portcullis, the crest above. Opening along X, 3 m clear. */
export const gateHouse = (v: number): P[] => {
  const out: P[] = [];
  for (const s of [-1, 1]) {
    out.push(cut([1.5, 0.6, 1.7], [s * 2.15, -0.05, 0], v + s + 2, { color: AK.fortDark }));
    for (let i = 0; i < 4; i++) out.push(cut([1.24 - i * 0.03, 0.82, 1.34 - i * 0.03], [s * 2.15, 0.5 + i * 0.8, 0], v * 3 + i * 5 + s + 7));
    out.push(cut([1.5, 0.26, 1.6], [s * 2.15, 3.68, 0], v + s + 30, { color: AK.fortDark }));
    for (const x of [-0.42, 0.42]) out.push(cut([0.46, 0.52, 0.5], [s * 2.15 + x, 3.92, 0.5], v + 33 + s + x * 10));
    out.push(...crest([s * 2.15, 2.3, 0.72], [0, 0, 0], 0.8, AK.brass, 0.06));
  }
  out.push(cut([3.2, 0.7, 1.0], [0, 3.0, -0.05], v + 50, { color: AK.fort }), cut([3.3, 0.24, 1.2], [0, 3.68, -0.05], v + 51, { color: AK.fortDark }));
  for (let i = 0; i < 6; i++) out.push(bar([-1.25 + i * 0.5, 2.1, 0.1], [-1.25 + i * 0.5, 3.1, 0.1], 0.05, AK.iron), { shape: 'cone', bone: B, r: 0.07, h: 0.26, sides: 4, pos: [-1.25 + i * 0.5, 2.0, 0.1], rot: [180, 0, 0], color: AK.ironLight, mat: 'metal' });
  out.push(box([2.9, 0.1, 0.08], [0, 2.4, 0.12], AK.iron), box([2.9, 0.1, 0.08], [0, 2.85, 0.12], AK.iron));
  out.push(...tally(20, -1.05, 3.4, 0.47, 0.24, AK.ashLight, { per: 20 }));
  return out;
};

/** The bell itself (animated by the kit): mouth down, origin at its suspension. */
export const bell = (_v: number): P[] => [
  { shape: 'lathe', bone: B, profile: [[1.0, -1.7], [0.92, -1.6], [0.74, -1.3], [0.62, -0.8], [0.56, -0.4], [0.4, -0.16], [0.12, -0.08]], sides: 20, subdiv: 1, color: AK.brass, mat: 'metal', gloss: 0.5 },
  { shape: 'torus', bone: B, r: 0.94, tube: 0.05, segs: 22, sides: 4, pos: [0, -1.56, 0], color: AK.ironLight, mat: 'metal' },
  { shape: 'torus', bone: B, r: 0.64, tube: 0.035, segs: 18, sides: 4, pos: [0, -0.86, 0], color: AK.ironLight, mat: 'metal' },
  { shape: 'cyl', bone: B, r: 0.84, h: 0.05, sides: 18, pos: [0, -1.5, 0], color: AK.black, mat: 'cloth' },
  { shape: 'sphere', bone: B, r: 0.2, detail: 1, pos: [0, -1.72, 0], color: AK.iron, mat: 'metal' },
  link([0, 0.06, 0], [90, 0, 90], 0.15, 0.05, AK.iron, { long: 1.2 }),
  ...crest([0, -1.12, 0.71], [16, 0, 0], 0.5, AK.ironLight, 0.05),
  ...chainRun([0, 0.2, 0], [0, 2.6, 0], 0, 0.11, AK.iron),
];
/** Gallows crane that holds the bell over the pyre: mast and arm; the arm ends at the origin, mast towards −X. */
export const gallows = (_v: number): P[] => [
  cut([1.5, 0.6, 1.5], [-4.6, -0.05, 0], 3, { color: AK.basaltDark }),
  bar([-4.6, 0.4, 0], [-4.6, 7.2, 0], 0.24, AK.charLight, { mat: 'wood', sides: 7, r1: 0.18 }),
  { shape: 'loft', bone: B, path: [[-4.9, 6.7, 0, 0.17], [-2.4, 7.05, 0, 0.17], [0.4, 6.9, 0, 0.13]], sides: 6, subdiv: 1, color: AK.char, mat: 'wood' },
  bar([-4.6, 4.7, 0], [-2.6, 6.95, 0], 0.13, AK.charLight, { mat: 'wood', sides: 6 }),
  ...[1.6, 3.4, 5.2].map((y): P => ({ shape: 'torus', bone: B, r: 0.24, tube: 0.05, segs: 9, sides: 4, pos: [-4.6, y, 0], color: AK.iron, mat: 'metal' })),
  { shape: 'torus', bone: B, r: 0.26, tube: 0.07, segs: 12, sides: 5, pos: [0, 6.8, 0], rot: [90, 0, 0], color: AK.iron, mat: 'metal' },
  ...chainRun([-0.2, 6.9, 0], [-4.6, 6.6, 0], 0.3, 0.1, AK.ironLight),
  bar([-4.6, 1.2, 0.6], [-4.6, 0.2, 1.3], 0.09, AK.char, { mat: 'wood' }),
  bar([-4.6, 1.2, -0.6], [-4.6, 0.2, -1.3], 0.09, AK.char, { mat: 'wood' }),
];

/** Drum of a chain winch (dressing behind the shared lever visual), axis along X; the chain leaves towards −Z. */
export const winch = (v: number): P[] => [
  ...[-0.85, 0.85].flatMap((x, i): P[] => [
    { shape: 'extrude', bone: B, outline: [[-0.55, 0], [0.55, 0], [0.2, 1.25], [-0.2, 1.25]], depth: 0.16, pos: [x, 0, 0], rot: [0, 90, 0], color: i ? AK.charLight : AK.char, mat: 'wood', smooth: 0 },
    { shape: 'torus', bone: B, r: 0.5, tube: 0.05, segs: 14, sides: 4, pos: [x * 1.18, 1.0, 0], rot: [0, 0, 90], color: AK.iron, mat: 'metal' },
    ...[0, 60, 120].map((a): P => box([0.05, 1.2, 0.07], [x * 1.18, 1.0, 0], AK.ironLight, { rot: [a, 0, 0] })),
  ]),
  { shape: 'cyl', bone: B, r: 0.24, h: 1.6, sides: 9, pos: [0, 1.0, 0], rot: [0, 0, 90], color: AK.wood, mat: 'wood' },
  ...[-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].map((x): P => ({ shape: 'torus', bone: B, r: 0.29, tube: 0.06, segs: 10, sides: 4, pos: [x, 1.0, 0], rot: [0, 0, 82], color: AK.iron, mat: 'metal' })),
  box([2.3, 0.14, 1.3], [0, 0.02, 0], AK.basaltDark, { mat: 'stone' }),
  // the one cyan mark: this needs two
  { shape: 'extrude', bone: B, outline: [[-0.1, -0.1], [0.1, -0.1], [0.1, 0.1], [-0.1, 0.1]], depth: 0.05, pos: [0, 1.36, 0.0], rot: [0, 45, 45], color: v % 2 ? AK.cyan : AK.ironLight, emissive: v % 2 ? 1 : undefined, mat: v % 2 ? undefined : 'metal', smooth: 0 },
];
/** The chain between winch and gallows, 12.7 m along +X from the origin, rising to the bell. */
export const winchChain = (_v: number): P[] => chainRun([0, 1.0, 0], [12.7, 9.0, 0], 1.4, 0.12, AK.iron);

/** Panel of the nave: chain links in soot on sandstone, one of them burning. */
export const fresco = (v: number): P[] => [
  cut([2.7, 3.1, 0.4], [0, 0, 0], v + 1, { color: AK.sandstone }),
  cut([3.0, 0.3, 0.6], [0, 3.05, 0], v + 2, { color: AK.sandstoneDark }),
  cut([3.0, 0.4, 0.7], [0, -0.05, 0.05], v + 3, { color: AK.sandstoneDark }),
  ...[0, 1, 2].map((i): P => ({ shape: 'torus', bone: B, r: 0.36, tube: 0.075, segs: 16, sides: 3, scale: [1, 0.4, 1.4], pos: [(i - 1) * 0.72, 1.65 + (i % 2) * 0.2, 0.21], rot: [90, 0, i % 2 ? 66 : -24], color: i === v % 3 ? AK.ember : AK.black, emissive: i === v % 3 ? 0.9 : undefined, mat: i === v % 3 ? undefined : 'cloth' })),
  ...tally(15, -1.0, 0.7, 0.21, 0.24, AK.black, { per: 15 }),
];
/** Lectern of the ash priest: slab on a pillar of slag, an open ledger of the dead. */
export const lectern = (v: number): P[] => [
  lump([0, 0.1, 0], [0.7, 0.32, 0.6], v + 1, AK.slagDark),
  { shape: 'loft', bone: B, path: [[0, 0, 0, 0.36, 0.3], [0, 0.6, 0, 0.22, 0.2], [0, 1.1, 0.02, 0.3, 0.24]], sides: 7, subdiv: 0, color: AK.basalt, mat: 'stone', smooth: 14 },
  ...place([cut([1.2, 0.12, 0.8], [0, 0, 0], v + 2, { color: AK.iron, mat: 'metal' }), ...[-0.27, 0.27].map((x): P => cut([0.52, 0.08, 0.64], [x, 0.12, 0], v + 4, { color: 0xb7a88c, mat: 'cloth', rot: [0, 0, x > 0 ? 4 : -4] })), ember([[-0.4, 0.22, 0.1], [-0.1, 0.23, 0.14], [0.2, 0.22, 0.06]], 0.018)], { bone: B, pos: [0, 1.14, 0.06], rot: [22, 0, 0] }),
];
