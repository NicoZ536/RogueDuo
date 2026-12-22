/**
 * Material language of the Frostkrone creatures: dark steel under hoarfrost, glacier ice in flat broken faces, cloth
 * that froze in the wind. One ice-blue light per figure. Faces are never shown, only the dark where they were.
 * The brief's steel tones are lifted into the range the ink shader can still draw lines on.
 */
import { tufts } from '../../anatomy';
import type { ColorRef, Palette, PartDef, SurfaceKind, Vec3Tuple } from '../../types';

export const FM = {
  white: 0xe8f2f8,
  frost: 0xcfdfe9,
  ice: 0x9cc4dc,
  iceMid: 0x78a7c4,
  iceDeep: 0x4f7d9c,
  iceDark: 0x35566e,
  steel: 0x4d5867,
  steelLight: 0x8593a1,
  steelDark: 0x38414d,
  cloth: 0x56637a,
  clothDark: 0x3d4759,
  leather: 0x57504f,
  veil: 0x454d61,
  veilDark: 0x2c3242,
  /** One cloth per duty, so that three dark guards are three guards: the blade indigo, the marksman ochre, the bearer teal. */
  indigo: 0x4a4f96,
  indigoDark: 0x343868,
  ochre: 0xa17a4c,
  ochreDark: 0x6e5338,
  teal: 0x2f5f68,
  tealDark: 0x274750,
  fur: 0xe2e8e8,
  furShade: 0xb3c1cb,
  black: 0x12141b,
  glow: 0xa8d8ff,
} as const;
export const FK_PALETTE: Palette = { base: FM.steel, secondary: FM.cloth, metal: FM.steel, skin: FM.frost, accent: FM.glow, dark: FM.steelDark, bone: FM.white };

export type P3 = Vec3Tuple;
export const at = (seed: number): number => {
  const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Splinter of ice: broad foot, shoulder, long point; hard faces. */
export const ice = (bone: string, foot: P3, tip: P3, r: number, color: ColorRef = FM.ice, o: { sides?: number; mid?: number; mirror?: boolean; flat?: number; emissive?: number; gloss?: number; shade?: number } = {}): PartDef => {
  const m = o.mid ?? 0.38;
  const f = o.flat ?? 0.72;
  return {
    shape: 'loft', bone, sides: o.sides ?? 5, subdiv: 0, smooth: 0, color, mat: 'crystal', gloss: o.gloss ?? 0.4, emissive: o.emissive, mirror: o.mirror, shade: o.shade,
    path: [[foot[0], foot[1], foot[2], r * 0.74, r * 0.74 * f], [foot[0] + (tip[0] - foot[0]) * m, foot[1] + (tip[1] - foot[1]) * m, foot[2] + (tip[2] - foot[2]) * m, r, r * f], [tip[0], tip[1], tip[2], r * 0.05, r * 0.05]],
  };
};

/** Broken slab of glacier ice, face towards +Z: pale bevelled edge and a darker pane set into it. */
export function slab(bone: string, outline: readonly [number, number][], depth: number, pos: P3, rot: P3, o: { color?: ColorRef; pane?: ColorRef; mirror?: boolean; inset?: number; bevel?: boolean } = {}): PartDef[] {
  let cx = 0;
  let cy = 0;
  for (const [x, y] of outline) {
    cx += x / outline.length;
    cy += y / outline.length;
  }
  const k = 1 - (o.inset ?? 0.2);
  // the pane lies a hair in front of the slab, its back and sides are never seen
  const z = depth * 0.53;
  const tris: number[] = [];
  let turn = 0;
  outline.forEach(([x, y], i) => {
    const [u, w] = outline[(i + 1) % outline.length] as readonly [number, number];
    turn += (x - cx) * (w - cy) - (u - cx) * (y - cy);
    tris.push(cx, cy, z, cx + (x - cx) * k, cy + (y - cy) * k, z, cx + (u - cx) * k, cy + (w - cy) * k, z);
  });
  if (turn < 0) for (let i = 0; i < tris.length; i += 9) for (let j = 3; j < 6; j++) [tris[i + j], tris[i + j + 3]] = [tris[i + j + 3] as number, tris[i + j] as number];
  return [
    { shape: 'extrude', bone, outline: outline.map(([x, y]): [number, number] => [x, y]), depth, bevel: o.bevel === false ? 0 : Math.min(depth * 0.45, 0.05), pos, rot, color: o.color ?? FM.frost, smooth: 0, mat: 'crystal', gloss: 0.35, mirror: o.mirror },
    { shape: 'tris', bone, tris, pos, rot, color: o.pane ?? FM.ice, smooth: 0, mat: 'crystal', gloss: 0.3, mirror: o.mirror },
  ];
}

/** Forged plate with rounded edges as a sector of an ellipsoid shell (pauldron, poleyn, tasset). */
export const lame = (bone: string, pos: P3, r: P3, rot: P3, color: ColorRef = 'metal', o: { mirror?: boolean; az?: [number, number]; pol?: [number, number]; t?: number; segs?: [number, number]; shade?: number; flare?: number; mat?: SurfaceKind } = {}): PartDef => ({
  shape: 'shell', bone, r, az: o.az ?? [-20, 200], pol: o.pol ?? [8, 82], thickness: o.t ?? 0.02, segs: o.segs ?? [6, 2], flare: o.flare, pos, rot, color, shade: o.shade, mat: o.mat ?? 'metal', mirror: o.mirror ?? true,
});

/** White edge of hoarfrost along a line. */
export const rim = (bone: string, pts: readonly P3[], r = 0.012, o: { mirror?: boolean; color?: ColorRef } = {}): PartDef => ({
  shape: 'loft', bone, path: pts.map((p, i): [number, number, number, number] => [p[0], p[1], p[2], i === 0 || i === pts.length - 1 ? r * 0.35 : r]), sides: 4, subdiv: pts.length > 2 ? 1 : 0, color: o.color ?? FM.white, mat: 'crystal', gloss: 0, mirror: o.mirror,
});
/** Light that runs along a crack. */
export const seam = (bone: string, pts: readonly P3[], r = 0.014, o: { mirror?: boolean; e?: number } = {}): PartDef => ({
  shape: 'loft', bone, path: pts.map((p, i): [number, number, number, number] => [p[0], p[1], p[2], i === 0 || i === pts.length - 1 ? r * 0.25 : r]), sides: 4, subdiv: 0, color: 'accent', emissive: o.e ?? 0.8, mirror: o.mirror,
});

/** Hoarfrost needles that the wind grew in one direction (backwards): white fringe on shoulders, crests, hems. */
export const hoar = (bone: string, c: P3, rx: number, rz: number, n: number, len: number, droop: number, seed: number, o: { arc?: [number, number]; color?: ColorRef; w?: number; k?: number } = {}): PartDef =>
  tufts(bone, c, rx, rz, [{ y: 0, n, len, droop, w: o.w ?? 0.2, k: o.k }], { color: o.color ?? FM.frost, mat: 'crystal', seed, arc: o.arc, vary: 0.22 });

/** Band around a body part. */
export const band = (bone: string, pos: P3, rx: number, rz: number, h: number, color: ColorRef, o: { mat?: SurfaceKind; rot?: P3; mirror?: boolean; sides?: number } = {}): PartDef => ({
  shape: 'lathe', bone, profile: [[1.0, -h], [1.05, 0], [1.0, h]], sides: o.sides ?? 12, squash: [rx, rz], pos, rot: o.rot, color, mat: o.mat ?? 'metal', mirror: o.mirror,
});

/** Icicles hanging from an edge. */
export const drip = (bone: string, a: P3, b: P3, n: number, len: number, seed: number, r = 0.02): PartDef[] => Array.from({ length: n }, (_, i): PartDef => {
  const u = n === 1 ? 0.5 : (i + 0.5) / n;
  const p: P3 = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  const l = len * (0.45 + at(seed + i * 3) * 0.75);
  return { shape: 'loft', bone, path: [[p[0], p[1] + r, p[2], r], [p[0], p[1] - l, p[2], r * 0.08]], sides: 4, subdiv: 0, color: i % 2 ? FM.white : FM.ice, mat: 'crystal', gloss: 0.3 };
});

/** Open helmet of the Hochfirn guard with nothing inside: skull, cheek plates, neck lames, a low comb. */
export function openHelm(o: { s?: number; comb?: number; color?: ColorRef } = {}): PartDef[] {
  const s = o.s ?? 1;
  const c = o.color ?? FM.steel;
  const v = (x: number, y: number, z: number): P3 => [x * s, y * s, z * s];
  const st = (p: [number, number, number, number, number]): [number, number, number, number, number] => p.map((q) => q * s) as [number, number, number, number, number];
  return [
    // dark where a face was
    { shape: 'loft', bone: 'head', path: [st([0, -0.09, 0.03, 0.07, 0.08]), st([0, 0.02, 0.045, 0.092, 0.085]), st([0, 0.1, 0.03, 0.09, 0.085])], sides: 9, subdiv: 0, color: FM.black, mat: 'cloth' },
    // skull with a drawn-out nape
    { shape: 'shell', bone: 'head', r: v(0.128, 0.17, 0.15), az: [0, 360], pol: [0, 84], thickness: 0.014 * s, segs: [12, 3], pos: v(0, 0.07, -0.005), color: c, mat: 'metal' },
    { shape: 'shell', bone: 'head', r: v(0.137, 0.2, 0.158), az: [62, 298], pol: [76, 122], thickness: 0.014 * s, segs: [9, 2], pos: v(0, 0.08, -0.01), color: c, shade: 0.92, mat: 'metal' },
    // brow, cheeks: a T of darkness is left
    { shape: 'loft', bone: 'head', path: [[0.128 * s, 0.085 * s, 0.06 * s, 0.012 * s, 0.022 * s], [0.08 * s, 0.09 * s, 0.133 * s, 0.014 * s, 0.024 * s], [0, 0.075 * s, 0.158 * s, 0.016 * s, 0.03 * s]], side: [0, 0, 1], sides: 5, subdiv: 0, color: FM.steelLight, mat: 'metal', mirror: true },
    { shape: 'extrude', bone: 'head', outline: ([[-0.05, 0.06], [-0.045, -0.1], [0.0, -0.17], [0.035, -0.11], [0.02, -0.02], [0.03, 0.06]] as [number, number][]).map(([x, y]): [number, number] => [x * s, y * s]), depth: 0.016 * s, pos: v(0.098, 0.02, 0.088), rot: [0, 52, 0], color: c, mat: 'metal', smooth: 0, mirror: true },
    ...[0, 1].map((i): PartDef => ({ shape: 'shell', bone: 'neck', r: v(0.15 + i * 0.03, 0.09, 0.15 + i * 0.03), az: [80, 280], pol: [58, 102], thickness: 0.013 * s, segs: [6, 1], pos: v(0, 0.06 - i * 0.05, -0.02), rot: [14, 0, 0], color: c, shade: 0.96 - i * 0.07, mat: 'metal' })),
    ...(o.comb ? [{ shape: 'extrude', bone: 'head', outline: ([[-0.16, 0.12], [-0.1, 0.02], [0.13, 0.02], [0.15, 0.08], [0.06, 0.13 + o.comb], [-0.08, 0.14 + o.comb]] as [number, number][]).map(([x, y]): [number, number] => [x * s, (y + 0.1) * s]), depth: 0.02 * s, bevel: 0.006, rot: [0, -90, 0], color: FM.steelLight, mat: 'metal', smooth: 0 } as PartDef] : []),
    hoar('head', v(0, 0.2, -0.05), 0.07 * s, 0.1 * s, 9, 0.1 * s, -14, 5, { arc: [80, 280] }),
  ];
}

/** Tassets: overlapping plates that follow the thighs. */
export const tassets = (y: number, r: number, len: number, n: number, color: ColorRef = FM.steel): PartDef[] => Array.from({ length: n }, (_, i): PartDef => {
  const a = (i / n) * 360 + 180 / n;
  const s = Math.sin((a * Math.PI) / 180);
  const c = Math.cos((a * Math.PI) / 180);
  const w = (r * Math.PI) / n;
  return { shape: 'extrude', bone: 'hips', outline: [[-w * 1.15, -len], [w * 1.0, -len * 1.06], [w * 1.12, -len * 0.4], [w * 0.95, 0.02], [-w * 0.95, 0.02], [-w * 1.2, -len * 0.4]], depth: 0.016, pos: [s * r, y, c * r * 0.86], rot: [-9, a, 0], color, shade: i % 2 ? 0.94 : 1.05, mat: 'metal', smooth: 0, legs: 0.7 };
});
/** Frozen cloth between or under plates: a skirt in stiff pleats with a torn hem. */
export const skirt = (y0: number, y1: number, r0: number, r1: number, color: ColorRef, o: { lobes?: number; depth?: number; legs?: number; twist?: number; squash?: [number, number]; shade?: number } = {}): PartDef => ({
  shape: 'lathe', bone: 'hips', profile: [[r1, y1], [r1 * 0.9 + r0 * 0.1, y1 + (y0 - y1) * 0.2], [r0 * 0.55 + r1 * 0.45, y1 + (y0 - y1) * 0.55], [r0, y0]], sides: Math.max(22, Math.round((o.lobes ?? 9) * 2.4)), subdiv: 1, lobes: o.lobes ?? 9, lobeDepth: o.depth ?? 0.13, lobeTwist: o.twist ?? 14, lobeFade: 0.7, squash: o.squash, color, shade: o.shade, mat: 'cloth', legs: o.legs ?? 0.8,
});

/** Irregular block of glacier ice: flat cut faces, every face in a tone of its own, pale worn edges at the top. `size` = full extents. */
export function block(bone: string, pos: P3, size: P3, rot: P3, seed: number, color: ColorRef = FM.ice, o: { mirror?: boolean; sides?: number; top?: number; mat?: SurfaceKind; gloss?: number; lean?: [number, number] } = {}): PartDef {
  const n = o.sides ?? 7;
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + (at(seed + i * 3) - 0.5) * 0.6) / n) * Math.PI * 2;
    const k = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const r = (0.42 + 0.58 * Math.min(1.25, k)) * (1 - at(seed * 3 + i * 7) * 0.26);
    out.push([Math.sin(a) * r, Math.cos(a) * r]);
  }
  const top = o.top ?? 0.62;
  const lean = o.lean ?? [0, 0];
  const rings: readonly [number, number, number][] = [[-0.5, 0.72, 0], [-0.22, 1, 0], [0.24, 0.96, 0.5], [0.5, top, 1]];
  const tris: number[] = [];
  const tint: number[] = [];
  const v = (j: number, i: number): P3 => {
    const [y, k, l] = rings[j] as readonly [number, number, number];
    const [x, z] = out[i % n] as [number, number];
    const w = 1 + (at(seed + (i % n) * 11 + j * 29) - 0.5) * 0.16;
    const slant = j === 3 ? (at(seed + 41) - 0.5) * 0.3 * x + (at(seed + 43) - 0.5) * 0.3 * z : 0;
    return [((x * k * w) / 2 + lean[0] * l) * size[0], (y + slant) * size[1], ((z * k * w) / 2 + lean[1] * l) * size[2]];
  };
  for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) {
    const t = (j === 0 ? 0.74 : j === 1 ? 0.92 : 1.12) + (at(seed + i * 5 + j * 3) - 0.5) * 0.26;
    tris.push(...v(j, i), ...v(j, i + 1), ...v(j + 1, i + 1), ...v(j, i), ...v(j + 1, i + 1), ...v(j + 1, i));
    tint.push(t, t);
  }
  const m: P3 = [lean[0] * size[0], 0.52 * size[1], lean[1] * size[2]];
  for (let i = 0; i < n; i++) {
    tris.push(...v(3, i), ...v(3, i + 1), ...m);
    tint.push(1.24);
  }
  return { shape: 'tris', bone, tris, tint, pos, rot, smooth: 0, color, mat: o.mat ?? 'crystal', gloss: o.gloss ?? 0.3, mirror: o.mirror };
}
