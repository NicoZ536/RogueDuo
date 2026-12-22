/** The works of the marshal: furnaces, moulds, chain, anvils, fire basins, rails and the crane that lifts it all. */
import { place } from '../../../models/compose';
import { AK } from './palette';
import { B, bar, box, chainRun, CLEAN, coals, crest, cut, ember, fire, hash, link, lump, tally, shard } from './shapes';
import type { P, V3 } from './shapes';

const BRICK = [AK.brickDark, AK.brick, AK.brickLight] as const;
const SAND = [AK.sandstoneDark, AK.sandstone, AK.sandstoneLight] as const;

export const anvil = (v: number): P[] => [
  { shape: 'lathe', bone: B, profile: [[0.42, 0], [0.37, 0.12], [0.35, 0.5]], sides: 11, color: AK.wood, mat: 'bark', noise: [0.02, 5, v] },
  { shape: 'cyl', bone: B, r: 0.345, h: 0.03, sides: 11, pos: [0, 0.505, 0], color: 0x8b7058, mat: 'wood' },
  { shape: 'torus', bone: B, r: 0.375, tube: 0.024, segs: 12, sides: 4, pos: [0, 0.36, 0], color: AK.iron, mat: 'metal' },
  { shape: 'loft', bone: B, path: [[0, 0.5, 0, 0.26, 0.17], [0, 0.6, 0, 0.17, 0.12], [0, 0.72, 0, 0.2, 0.13], [0, 0.78, 0, 0.33, 0.15], [0, 0.94, 0, 0.34, 0.15]], sides: 8, subdiv: 0, power: 4, capEnd: 'flat', color: AK.iron, mat: 'metal', gloss: 0.4 },
  { shape: 'loft', bone: B, path: [[0.3, 0.87, 0, 0.12, 0.07], [0.5, 0.9, 0, 0.08, 0.05], [0.68, 0.93, 0, 0.012, 0.01]], sides: 6, side: [0, 0, 1], color: AK.ironLight, mat: 'metal', gloss: 0.4 },
  // a link in work, still soft
  link([-0.06, 0.985, 0.0], [0, 12, 0], 0.11, 0.032, AK.ember, { segs: 10 }),
  ...place([bar([0, 0, 0], [0, 0.62, 0], 0.022, AK.wood, { mat: 'wood' }), { shape: 'rbox', bone: B, segs: 0, size: [0.26, 0.13, 0.13], pos: [0, 0.64, 0], round: 0.2, color: AK.iron, mat: 'metal' } as P], { bone: B, pos: [0.42, 0.02, 0.3], rot: [-24, 0, -14] }),
];

/** Blast furnace: battered brick tower with iron bands, an open hatch full of light, a chimney off centre. */
export const furnace = (v: number): P[] => {
  const s = v % 2 ? 1 : -1;
  const out: P[] = [
    cut([3.1, 0.4, 2.9], [0, 0, 0], v + 1, { color: AK.basaltDark, taper: 0.96 }),
    // closed footing: what stays of the furnace when it steps aside for the view
    cut([2.76, 0.44, 2.56], [0, 0.38, 0], v + 2, { tones: BRICK }),
    { shape: 'loft', bone: B, path: [[0, 0.36, 0, 1.36, 1.26], [0, 1.6, 0, 1.18, 1.08], [0, 2.5, 0, 1.0, 0.92], [0, 2.75, 0, 0.7, 0.66]], sides: 8, subdiv: 0, power: 4, capEnd: 'flat', noise: [0.03, 2, v], color: AK.brick, mat: 'stone', smooth: 20 },
    ...[0.9, 1.75, 2.45].map((y, i): P => ({ shape: 'loft', bone: B, path: [[0, y - 0.07, 0, 1.31 - i * 0.13, 1.21 - i * 0.13], [0, y + 0.07, 0, 1.29 - i * 0.13, 1.19 - i * 0.13]], sides: 8, power: 4, subdiv: 0, capStart: 'none', capEnd: 'none', color: AK.iron, mat: 'metal', smooth: 20 })),
    // hatch: iron frame, door hanging open, the fire behind bars
    box([1.3, 1.12, 0.1], [0, 0.98, 1.2], 0xc83c18, { rot: [-7, 0, 0], emissive: 0.42 }),
    { shape: 'loft', bone: B, path: [[-0.1, 0.5, 1.24, 0.42, 0.05], [0.06, 0.95, 1.22, 0.3, 0.05], [-0.04, 1.42, 1.2, 0.04, 0.03]], sides: 6, subdiv: 1, color: 0xff7a24, emissive: 0.55 },
    ...coals([0, 0.62, 1.22], 0.5, v, 5),
    cut([0.26, 1.34, 0.34], [-0.76, 0.36, 1.18], v + 3, { color: AK.ironDark, mat: 'metal' }),
    cut([0.26, 1.34, 0.34], [0.76, 0.36, 1.18], v + 4, { color: AK.ironDark, mat: 'metal' }),
    cut([1.86, 0.28, 0.4], [0, 1.6, 1.12], v + 5, { color: AK.ironDark, mat: 'metal' }),
    ...[-0.36, 0, 0.36].map((x): P => bar([x, 0.5, 1.3], [x, 1.6, 1.2], 0.035, AK.ironDark)),
    ...place([cut([1.1, 1.2, 0.1], [0.55, 0, 0], v + 6, { color: AK.iron, mat: 'metal' }), ...crest([0.55, 0.62, 0.07], [0, 0, 0], 0.5, AK.brass)], { bone: B, pos: [0.92, 0.42, 1.28], rot: [0, 58, 0] }),
    cut([1.9, 0.26, 0.6], [0, 0.0, 1.55], v + 9, { color: AK.basalt }),
    ember([[-0.2, 0.27, 1.5], [0.02, 0.28, 1.72], [-0.06, 0.02, 1.88]], 0.06, AK.emberHot),
    // chimney with its own glow at the top
    { shape: 'loft', bone: B, path: [[0.5 * s, 2.5, -0.3, 0.46, 0.44], [0.54 * s, 3.3, -0.34, 0.38, 0.37], [0.55 * s, 3.6, -0.35, 0.46, 0.45], [0.55 * s, 3.74, -0.35, 0.45, 0.44]], sides: 8, power: 3, subdiv: 0, capEnd: 'flat', color: AK.brickDark, mat: 'stone', smooth: 20 },
    { shape: 'cyl', bone: B, r: 0.32, h: 0.05, sides: 9, pos: [0.55 * s, 3.755, -0.35], color: 0xb0402a, emissive: 0.45 },
    // bellows pipe
    { shape: 'loft', bone: B, path: [[-1.2 * s, 0.9, 0.2, 0.17], [-1.75 * s, 0.9, 0.3, 0.17], [-1.85 * s, 0.4, 0.34, 0.2], [-1.85 * s, -0.05, 0.34, 0.22]], sides: 7, subdiv: 1, color: AK.brass, mat: 'metal' },
  ];
  for (let i = 0; i < 8; i++) out.push({ shape: 'sphere', bone: B, r: 0.045, detail: 0, pos: [Math.cos((i / 8) * 6.283) * 1.24, 1.75, Math.sin((i / 8) * 6.283) * 1.12], color: AK.ironLight, mat: 'metal' });
  return out;
};

/**
 * Mould for one link of the great chain: a chamfered block of sandstone in two halves, clamped with iron, the negative
 * of the link sunk into its top and still warm at the bottom.
 */
export const chainMold = (v: number): P[] => {
  const out: P[] = [];
  // eight faces, three courses of long stones; the halves part along X
  for (let q = 0; q < 8; q++) {
    const a = q * 45;
    const c = Math.cos(a / 57.2958);
    const n = Math.sin(a / 57.2958);
    const wide = q % 2 === 0;
    const w = wide ? 4.3 : 2.35;
    const d = wide ? 3.45 : 3.6;
    let y = 0.78;
    [0.86, 0.8, 0.74].forEach((h, r) => {
      const m = wide ? (r % 2 ? 3 : 2) : r % 2 ? 1 : 2;
      for (let i = 0; i < m; i++) {
        const o = (i - (m - 1) / 2) * (w / m);
        const e = d - r * 0.1;
        out.push(cut([w / m, h, 1.0], [c * e - n * o, y, n * e + c * o], v * 7 + q * 13 + r * 5 + i, { rot: [0, 90 - a, 0], tones: SAND, round: 0.1 }));
      }
      y += h;
    });
  }
  const foot: [number, number][] = [];
  for (let i = 0; i < 8; i++) foot.push([Math.cos((i + 0.5) * 0.7854) * 4.42, Math.sin((i + 0.5) * 0.7854) * 4.42]);
  const top: [number, number][] = [];
  for (let i = 0; i < 8; i++) top.push([Math.cos((i + 0.5) * 0.7854) * 3.72, Math.sin((i + 0.5) * 0.7854) * 3.72]);
  const link2 = (r: number, tube: number, y: number, color: number, sy: number, o: Partial<P> = {}): P => ({ shape: 'torus', bone: B, r, tube, segs: 26, sides: 5, scale: [1.95, sy, 1], pos: [0, y, 0.2], color, mat: 'stone', gloss: CLEAN, ...o }) as P;
  out.push(
    { shape: 'extrude', bone: B, outline: foot, depth: 0.8, pos: [0, 0.4, 0], rot: [-90, 0, 0], color: AK.sandstone, mat: 'stone', gloss: CLEAN, smooth: 0 },
    { shape: 'extrude', bone: B, outline: top, depth: 0.5, pos: [0, 3.2, 0], rot: [-90, 0, 0], color: AK.sandstone, mat: 'stone', gloss: CLEAN, smooth: 0 },
    // worked top: courses of flags with open joints, tallies of the castings, the marshal's crest
    ...Array.from({ length: 8 }, (_, i): P => {
      const a = i * 0.7854;
      return cut([2.5, 0.09, 0.62], [Math.cos(a) * 3.0, 3.68, Math.sin(a) * 3.0], v * 3 + i, { rot: [0, 90 - i * 45, 0], tones: [AK.sandstoneDark, AK.sandstone, AK.sandstoneLight] });
    }),
    ...tally(35, -1.5, 3.72, 2.0, 0.26, AK.black, { rot: [-90, 0, 0], per: 35 }).map((q): P => ({ ...q, pos: [(q.pos as V3)[0] * 0.8, 3.705, 2.28] }) as P),
    link2(1.12, 0.36, 3.68, AK.black, 0.12, { mat: 'cloth' }),
    link2(1.56, 0.11, 3.7, AK.sandstone, 1),
    link2(0.68, 0.11, 3.7, AK.sandstone, 1),
    // the last warmth in the groove: amber and thin, a red ring on the ground is a warning of the fight
    link2(1.12, 0.04, 3.74, 0xc98a3e, 0.4, { mat: undefined, gloss: undefined, emissive: 0.22 }),
    // the parting line and the sprue where the iron was poured
    box([1.0, 0.06, 0.09], [-3.2, 3.76, 0.2], AK.black, { mat: 'cloth' }),
    box([1.0, 0.06, 0.09], [3.2, 3.76, 0.2], AK.black, { mat: 'cloth' }),
    { shape: 'lathe', bone: B, profile: [[0.42, 3.4], [0.5, 3.75], [0.36, 3.78], [0.24, 3.5]], sides: 10, pos: [0, 0, -2.5], color: AK.iron, mat: 'metal' },
  );
  // clamps over the parting line, lifting eyes
  for (const x of [-1, 1]) {
    out.push(box([0.2, 2.5, 0.3], [x * 3.98, 1.7, 0.42], AK.iron), box([0.2, 2.5, 0.3], [x * 3.98, 1.7, -0.42], AK.iron));
    for (const y of [0.9, 2.5]) out.push(box([0.34, 0.26, 1.5], [x * 4.0, y, 0], AK.ironLight));
    for (const z of [-1, 1]) out.push(link([x * 1.9, 3.72, z * 2.45], [90, 45 * x * z, 0], 0.3, 0.085, AK.iron, { long: 1.1 }));
  }
  out.push(...crest([0, 1.75, 4.0], [0, 0, 0], 1.3, AK.sandstoneLight, 0.14), ...tally(15, -1.6, 0.8, 4.0, 0.34, AK.sandstoneDark, { per: 5 }).slice(0, 5));
  return out;
};

export const chainLink = (v: number): P[] => [
  link([0, 0.38, 0], [v % 2 ? 9 : -7, 0, 6], 0.62, 0.21, AK.iron, { long: 1.5, segs: 18, sides: 7, gloss: 0.3 }),
  ember([[-0.5, 0.6, 0.62], [-0.1, 0.63, 0.7], [0.3, 0.55, 0.72], [0.62, 0.5, 0.58]], 0.028),
  ...[0, 1, 2].map((i): P => lump([(i - 1) * 0.7, 0.02, 0.6 + (i % 2) * 0.12], [0.3, 0.1, 0.2], v + i, AK.ash, { smooth: 40, detail: 0 })),
];
/** Link of the great chain half sunk into the ground (dressing). */
export const linkBuried = (v: number): P[] => [
  link([0, 0.25, 0], [90, 0, v % 2 ? 24 : -18], 1.25, 0.34, v % 2 ? AK.iron : AK.slag, { long: 1.35, segs: 18, sides: 6, gloss: 0.25 }),
  lump([0, -0.05, 0.1], [2.0, 0.3, 0.8], v + 2, AK.ashDark, { smooth: 40 }),
  ember([[-1.0, 0.9, 0.3], [-0.6, 1.25, 0.32], [-0.2, 1.42, 0.34]], 0.04),
];

/** Fire basin on three legs. Variant 0 cold, 1 burning. */
export const brazier = (lit: boolean): P[] => [
  ...[0, 120, 240].map((a): P => ({ shape: 'loft', bone: B, path: [[Math.sin(a / 57.3) * 0.5, 0, Math.cos(a / 57.3) * 0.5, 0.045], [Math.sin(a / 57.3) * 0.3, 0.45, Math.cos(a / 57.3) * 0.3, 0.05], [Math.sin(a / 57.3) * 0.4, 0.95, Math.cos(a / 57.3) * 0.4, 0.05]], sides: 5, subdiv: 1, color: AK.iron, mat: 'metal' })),
  { shape: 'torus', bone: B, r: 0.31, tube: 0.026, segs: 12, sides: 4, pos: [0, 0.45, 0], color: AK.iron, mat: 'metal' },
  { shape: 'lathe', bone: B, profile: [[0.06, 0.68], [0.36, 0.78], [0.54, 1.0], [0.6, 1.2], [0.53, 1.18], [0.42, 1.04]], sides: 18, lobes: 6, lobeDepth: 0.05, color: AK.ironDark, mat: 'metal' },
  { shape: 'torus', bone: B, r: 0.575, tube: 0.035, segs: 18, sides: 4, pos: [0, 1.2, 0], color: lit ? AK.brass : AK.iron, mat: 'metal' },
  ...[60, 180, 300].map((a): P => ({ shape: 'crystal', bone: B, r: 0.05, h: 0.36, sides: 4, pos: [Math.sin(a / 57.3) * 0.62, 1.32, Math.cos(a / 57.3) * 0.62], rot: [Math.cos(a / 57.3) * 14, 0, -Math.sin(a / 57.3) * 14], color: AK.iron, mat: 'metal' })),
  ...(lit
    ? [...coals([0, 1.16, 0], 0.48, 3, 6), ...fire([0, 1.18, 0], 0.32, 0.95, 6, 2)]
    : [lump([0, 1.12, 0], [0.45, 0.12, 0.45], 5, AK.ashDark, { smooth: 30 }), lump([0.14, 1.2, 0.08], [0.13, 0.09, 0.11], 7, AK.black, { detail: 0 }), lump([-0.15, 1.19, -0.06], [0.12, 0.08, 0.12], 9, AK.black, { detail: 0 })]),
];

/** The pyre: rings of stacked timber over black stone, burning since the first count. */
export const pyre = (v: number): P[] => {
  const out: P[] = [
    { shape: 'lathe', bone: B, profile: [[1.5, 0], [1.42, 0.2], [1.2, 0.24], [1.16, 0.34]], sides: 16, noise: [0.03, 2, 4], color: AK.basalt, mat: 'stone', gloss: CLEAN, smooth: 20 },
    { shape: 'sphere', bone: B, r: 0.98, detail: 1, squash: [1, 0.6, 1], noise: [0.12, 2.4, 3], smooth: 12, pos: [0, 0.34, 0], color: 0xb83212, emissive: 0.4 },
    ...Array.from({ length: 34 }, (_, i): P => {
      const d = 1.02 * Math.sqrt((i + 0.6) / 34);
      const k = 0.62 + hash(i * 7) * 0.7;
      const at = [Math.cos(i * 2.4) * d, 0.36 + 0.46 * (1 - d * d), Math.sin(i * 2.4) * d] as const;
      const a = hash(i + 5) * 6.28;
      return shard([at[0] - Math.cos(a) * 0.14, at[1], at[2] - Math.sin(a) * 0.14], [at[0] + Math.cos(a) * 0.22 * k, at[1] + 0.16 * k, at[2] + Math.sin(a) * 0.22 * k], 0.13 * k, i % 4 === 0 ? AK.slag : i % 4 === 1 ? AK.char : AK.slagDark);
    }),
  ];
  for (let k = 0; k < 2; k++) {
    const n = 9 - k * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + k * 0.35;
      const r0 = 1.12 - k * 0.3;
      const r1 = 0.22;
      const y0 = 0.22 + k * 0.42;
      const y1 = 1.15 + k * 0.42 + hash(i + k * 9) * 0.3;
      out.push(bar([Math.cos(a) * r0, y0, Math.sin(a) * r0], [Math.cos(a + 0.5) * r1, y1, Math.sin(a + 0.5) * r1], 0.095 - k * 0.012, i % 2 ? AK.char : AK.charLight, { mat: 'wood', sides: 6, r1: 0.06 }));
    }
  }
  out.push(...fire([0, 0.6, 0], 0.62, 2.2, 13, 5));
  for (let i = 0; i < 5; i++) out.push(...fire([Math.cos(i * 1.257 + 0.4) * 0.74, 0.5, Math.sin(i * 1.257 + 0.4) * 0.74], 0.17, 0.62 + (i % 2) * 0.3, 3, i + 2));
  // iron tags of the counted hang from the ring
  for (let i = 0; i < 8; i++) out.push(box([0.13, 0.17, 0.025], [Math.cos(i * 0.785 + v) * 1.46, 0.17, Math.sin(i * 0.785 + v) * 1.46], AK.brass, { rot: [0, 90 - (i * 45 + v * 57.3), 0] }));
  return out;
};

export const coolingTrough = (v: number): P[] => [
  box([1.8, 0.1, 0.8], [0, 0.12, 0], AK.charLight, { mat: 'wood' }),
  ...[-0.42, 0.42].map((z, i): P => cut([1.95, 0.6, 0.12], [0, 0.06, z], v + i, { color: AK.wood, mat: 'wood', rot: [z < 0 ? -6 : 6, 0, 0] })),
  ...[-0.94, 0.94].map((x, i): P => cut([0.12, 0.6, 0.86], [x, 0.06, 0], v + 4 + i, { color: AK.wood, mat: 'wood' })),
  ...[-0.55, 0.55].map((x): P => box([0.1, 0.64, 0.98], [x, 0.36, 0], AK.iron)),
  box([1.72, 0.03, 0.72], [0, 0.55, 0], AK.water, { mat: 'crystal', gloss: 0.9 }),
  // two links hang in the water to harden
  link([0.3, 0.62, 0.05], [80, 20, 0], 0.17, 0.045, AK.ironLight),
  bar([-0.5, 0.52, 0.1], [-0.9, 1.1, 0.34], 0.024, AK.iron),
  bar([-0.44, 0.52, 0.04], [-0.78, 1.14, 0.3], 0.024, AK.iron),
];

/** Edge of a casting pit: dressed stones with an iron rail, 1 m along X, the drop towards +Z. */
export const pitRim = (v: number): P[] => [
  cut([0.98, 0.16, 0.34], [0, -0.03, -0.15], v + 1, { tones: SAND }),
  box([1.0, 0.09, 0.07], [0, 0.09, 0.03], AK.iron),
  // the shaft: courses that sink into the dark, so the hole has a wall and a depth
  ...[0, 1, 2, 3].map((r): P => box([1.02, 0.4, 0.1], [0, -0.24 - r * 0.42, -0.04 - (r % 2) * 0.03], AK.sandstoneDark, { mat: 'stone', shade: 1.05 - r * 0.2 })),
];
/** Bottom of a casting pit, one tile: raked slag far down. */
export const pitBed = (v: number): P[] => [
  box([1.02, 0.1, 1.02], [0, -1.72, 0], 0x4a3e3c, { mat: 'stone', shade: 0.9 + hash(v) * 0.16 }),
  ...[0, 1].map((i): P => lump([(hash(v + i * 3) - 0.5) * 0.7, -1.64, (hash(v + i * 5) - 0.5) * 0.7], [0.22, 0.12, 0.18], v * 3 + i, AK.slag, { detail: 0 })),
];

/** Narrow-gauge track, 2 m along X. */
export const rails = (v: number): P[] => [
  ...[0, 1, 2].map((i): P => box([0.2, 0.06, 1.24], [-0.68 + i * 0.68 + (hash(v + i) - 0.5) * 0.06, 0.03, 0], i % 2 ? AK.char : AK.charLight, { rot: [0, (hash(v * 3 + i) - 0.5) * 8, 0], mat: 'wood' })),
  ...[-0.42, 0.42].map((z): P => box([2.04, 0.075, 0.075], [0, 0.09, z], AK.ironLight)),
];
/** Ore tub on the track, heaped with slag. */
export const tub = (v: number): P[] => [
  ...rails(v),
  ...[-0.34, 0.34].flatMap((x) => [-0.42, 0.42].map((z): P => ({ shape: 'cyl', bone: B, r: 0.17, h: 0.09, sides: 10, pos: [x, 0.26, z], rot: [90, 0, 0], color: AK.iron, mat: 'metal' }))),
  { shape: 'loft', bone: B, path: [[0, 0.34, 0, 0.44, 0.34], [0, 0.9, 0, 0.64, 0.5], [0, 0.96, 0, 0.67, 0.53]], sides: 8, subdiv: 0, power: 5, capEnd: 'flat', color: AK.ironDark, mat: 'metal', smooth: 20 },
  lump([0, 0.94, 0], [0.56, 0.3, 0.42], v + 1, AK.slag, { gloss: 0.12 }),
  lump([0.2, 1.14, 0.08], [0.22, 0.16, 0.2], v + 4, AK.slagDark, { gloss: 0.12 }),
  ember([[-0.36, 1.0, 0.34], [-0.1, 1.12, 0.36], [0.14, 1.06, 0.38]], 0.03),
];
/** Pile of cast links and bars waiting for transport. */
export const chainPile = (v: number): P[] => [
  ...Array.from({ length: 7 }, (_, i): P => link([(hash(v + i) - 0.5) * 0.9, 0.09 + i * 0.075, (hash(v + i * 5) - 0.5) * 0.6], [(hash(v + i * 3) - 0.5) * 36, hash(v + i * 7) * 180, (hash(v + i * 2) - 0.5) * 26], 0.24, 0.07, i % 2 ? AK.iron : AK.ironLight)),
];

/** Portal crane: spans the hall, a casting ladle hangs in its chains. */
export const crane = (_v: number): P[] => {
  const out: P[] = [];
  for (const s of [-1, 1]) {
    out.push(
      cut([0.9, 0.5, 0.9], [s * 4.2, 0, 0], s + 3, { color: AK.basaltDark }),
      bar([s * 4.45, 0.4, 0.32], [s * 4.05, 5.0, 0.12], 0.13, AK.iron),
      bar([s * 4.45, 0.4, -0.32], [s * 4.05, 5.0, -0.12], 0.13, AK.ironDark),
      ...[1.3, 2.6, 3.9].map((y, i): P => bar([s * (4.36 - i * 0.12), y, 0.26 - i * 0.06], [s * (4.28 - i * 0.12), y + 0.6, -0.22 + i * 0.05], 0.05, AK.ironLight)),
    );
  }
  out.push(
    cut([9.2, 0.42, 0.5], [0, 4.95, 0], 9, { color: AK.iron, mat: 'metal' }),
    box([9.0, 0.08, 0.7], [0, 5.42, 0], AK.ironLight),
    cut([1.0, 0.5, 0.9], [1.2, 5.4, 0], 12, { color: AK.brass, mat: 'metal' }),
    ...chainRun([1.2, 5.0, 0], [1.2, 3.1, 0], 0, 0.14, AK.ironLight),
    { shape: 'lathe', bone: B, profile: [[0.2, 1.7], [0.52, 1.85], [0.7, 2.4], [0.74, 2.85], [0.66, 2.82]], sides: 14, pos: [1.2, 0, 0], color: AK.ironDark, mat: 'metal' },
    { shape: 'cyl', bone: B, r: 0.66, h: 0.05, sides: 14, pos: [1.2, 2.78, 0], color: AK.emberHot, emissive: 1 },
    { shape: 'torus', bone: B, r: 0.78, tube: 0.05, segs: 14, sides: 4, arc: 180, pos: [1.2, 2.5, 0], rot: [-90, 0, 0], color: AK.iron, mat: 'metal' },
  );
  return out;
};

// ── halls ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Bay of a foundry wall, 2 m wide, face +Z. Variants: plain, pipes, fire slit, chain and hook. */
export const hallWall = (v: number): P[] => {
  const out: P[] = [cut([2.06, 0.5, 0.95], [0, -0.05, 0.06], v + 1, { color: AK.basaltDark, taper: [1, 0.94] })];
  const rows = [0.62, 0.62, 0.62, 0.62];
  let y = 0.45;
  rows.forEach((h, r) => {
    const n = r % 2 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      if (v % 4 === 2 && r === 1 && n === 2) continue;
      const w = 2.04 / n;
      out.push(cut([w, h, 0.72], [-1.02 + (i + 0.5) * w, y, (hash(v * 9 + r * 5 + i) - 0.5) * 0.05], v * 13 + r * 5 + i, { tones: BRICK, round: 0.1 }));
    }
    y += h;
  });
  // coping: single stones, so that the crown reads as masonry from above and not as a flat board
  for (let i = 0; i < 4; i++) out.push(cut([0.5, 0.24 + hash(v * 7 + i) * 0.12, 0.84 + hash(v * 3 + i) * 0.12], [-0.78 + i * 0.52, y, 0.04], v * 5 + 30 + i, { tones: BRICK, round: 0.12 }));
  out.push(box([2.06, 0.16, 0.8], [0, 1.68, 0.0], AK.iron), ...[-0.75, 0, 0.75].map((x): P => ({ shape: 'sphere', bone: B, r: 0.055, detail: 0, pos: [x, 1.68, 0.41], color: AK.ironLight, mat: 'metal' })));
  if (v % 4 === 1) out.push(...[-0.35, 0.1].map((x, i): P => ({ shape: 'loft', bone: B, path: [[x, -0.05, 0.56, 0.13 - i * 0.03], [x, 2.3, 0.56, 0.13 - i * 0.03], [x, 2.65, 0.4, 0.13 - i * 0.03], [x, 2.7, -0.1, 0.13 - i * 0.03]], sides: 7, subdiv: 0, color: i ? AK.leather : AK.iron, mat: 'metal' })), ...[0.6, 1.9].map((h): P => box([0.95, 0.1, 0.34], [-0.12, h, 0.5], AK.iron)));
  if (v % 4 === 2) out.push(
    box([1.5, 0.66, 0.1], [0, 1.38, -0.06], 0xd8481c, { emissive: 0.5 }),
    ...[-0.5, -0.17, 0.17, 0.5].map((x): P => box([0.09, 0.7, 0.12], [x, 1.38, 0.2], AK.ironDark)),
    cut([0.3, 0.68, 0.72], [-0.88, 1.05, 0], v + 41, { tones: BRICK }), cut([0.3, 0.68, 0.72], [0.88, 1.05, 0], v + 42, { tones: BRICK }),
  );
  if (v % 4 === 3) out.push(...chainRun([-0.5, 2.75, 0.5], [-0.5, 1.0, 0.5], 0, 0.1, AK.ironLight), { shape: 'torus', bone: B, r: 0.16, tube: 0.04, segs: 9, sides: 4, arc: 250, pos: [-0.5, 0.82, 0.5], rot: [90, 0, 0], color: AK.iron, mat: 'metal' });
  return out;
};
export const hallCurb = (v: number): P[] => [
  ...[0, 1].map((i): P => cut([1.02, 0.42, 0.62], [-0.51 + i * 1.02, -0.05, 0], v * 7 + i, { tones: BRICK })),
  // coping stone by stone: one long lid reads as a wooden beam from above
  ...[0, 1, 2].map((i): P => cut([0.69, 0.1 + hash(v * 5 + i) * 0.05, 0.7 + hash(v * 3 + i) * 0.06], [-0.69 + i * 0.69, 0.36, 0], v * 3 + 9 + i, { tones: BRICK, round: 0.1 })),
];
/** One tile of a free-standing brick wall (see fortBlock). */
export const hallBlock = (v: number): P[] => [
  ...(v % 2 ? [cut([1.02, 0.42, 0.9], [0, -0.05, 0], v * 7 + 1, { tones: BRICK })] : [cut([0.52, 0.42, 0.9], [-0.25, -0.05, 0], v * 7 + 1, { tones: BRICK }), cut([0.5, 0.42, 0.9], [0.26, -0.05, 0], v * 7 + 2, { tones: BRICK })]),
  cut([0.98, 0.4, 0.84], [0, 0.36, 0], v * 7 + 3, { tones: BRICK }),
  cut([1.03, 0.13, 0.98], [0, 0.75, 0], v * 7 + 4, { color: AK.brickLight }),
];
/** Pier with iron corners that carries a roof nobody can see; warm lamp towards the hall. */
export const hallPillar = (v: number): P[] => [
  cut([1.3, 0.5, 1.3], [0, 0, 0], v + 1, { color: AK.basaltDark }),
  cut([0.98, 1.6, 0.98], [0, 0.48, 0], v + 2, { tones: BRICK }),
  cut([0.94, 1.6, 0.94], [0, 2.06, 0], v + 3, { tones: BRICK }),
  ...[-1, 1].flatMap((sx) => [-1, 1].map((sz): P => box([0.13, 3.2, 0.13], [sx * 0.46, 2.06, sz * 0.46], AK.iron))),
  ...[0.95, 2.1, 3.2].map((y): P => box([1.1, 0.14, 1.1], [0, y, 0], AK.ironDark)),
  cut([1.25, 0.34, 1.25], [0, 3.62, 0], v + 5, { color: AK.basalt }),
  ...(v % 2 ? [bar([0, 2.6, 0.5], [0, 2.7, 0.95], 0.04, AK.iron), { shape: 'lathe', bone: B, profile: [[0.03, 2.02], [0.15, 2.1], [0.17, 2.42], [0.1, 2.56], [0.02, 2.66]], sides: 6, pos: [0, 0, 0.95], color: AK.ember, emissive: 1 } as P, ...[0, 60, 120, 180, 240, 300].map((a): P => bar([Math.sin(a / 57.3) * 0.17, 2.08, 0.95 + Math.cos(a / 57.3) * 0.17], [Math.sin(a / 57.3) * 0.17, 2.46, 0.95 + Math.cos(a / 57.3) * 0.17], 0.018, AK.ironDark, { sides: 3 }))] : [link([0, 2.62, 0.56], [90, 0, 0], 0.2, 0.05, AK.ironLight, { long: 1 })]),
];
/** Single furnace light far away in the dark of the hall. */
const DUSK = [AK.basaltDark, 0x4b4346, AK.brickDark] as const;
export const furnaceFar = (v: number): P[] => [
  // two storeys of masonry: seen from above a plain box would be nothing but a dark sheet
  cut([2.4, 1.7, 1.6], [0, 0, 0], v + 1, { color: AK.basaltDark }),
  ...[0, 1, 2].map((i): P => cut([0.82, 0.3 + hash(v + i) * 0.1, 0.8], [-0.8 + i * 0.8, 1.68, 0.4], v * 3 + i + 5, { tones: DUSK })),
  ...[0, 1, 2].map((i): P => cut([0.8, 0.95 + (v % 3) * 0.3, 0.78], [-0.76 + i * 0.76, 1.68, -0.4], v * 3 + i + 9, { tones: DUSK, taper: 0.9 })),
  box([0.7, 0.5, 0.1], [(hash(v) - 0.5) * 0.8, 1.0, 0.82], 0xd8481c, { emissive: 0.6 }),
  ...[-0.16, 0.16].map((x): P => box([0.07, 0.56, 0.06], [(hash(v) - 0.5) * 0.8 + x, 1.0, 0.9], AK.black)),
  { shape: 'cyl', bone: B, r: 0.32, r2: 0.26, h: 1.5, sides: 7, pos: [0.6, 3.1, -0.4], color: AK.brickDark, mat: 'stone' },
];
