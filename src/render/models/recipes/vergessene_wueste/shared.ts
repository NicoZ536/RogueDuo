/**
 * Material language of the desert dead: bleached linen over dark cloth, wind-worn sandstone, dull brass clockwork.
 * One turquoise light each, always where a word, a name or an hour ought to be.
 */
import { place } from '../../compose';
import type { Palette, PartDef, Vec3Tuple } from '../../types';

export const WM = {
  linen: 0xbdb09a,
  linenLight: 0xe2d8bc,
  linenDark: 0x6c6156,
  cloth: 0x6d3b32,
  clothDark: 0x432b2a,
  slate: 0x4c545c,
  ink: 0x3a2f26,
  inkDark: 0x241c18,
  skin: 0x55422f,
  stone: 0x94714d,
  stoneLight: 0xbb9a6c,
  stoneDark: 0x634b3a,
  stoneDeep: 0x42332c,
  brass: 0x7d5c30,
  brassLight: 0xab8244,
  brassDark: 0x483520,
  gold: 0xcf9f4c,
  paper: 0xe8dfc8,
  paperDark: 0xbfb290,
  glass: 0xe8c878,
  bone: 0xe6dcc4,
  leather: 0x6a4630,
  teal: 0x3fd0c0,
  void: 0x14100f,
} as const;

export const VW_PALETTE: Palette = { base: WM.linen, secondary: WM.linenDark, metal: WM.brass, skin: WM.skin, accent: WM.teal, dark: WM.ink, bone: WM.bone };

export function rng(seed: number): () => number {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

/** Ring around a limb or a neck (axis +Y before `rot`). */
export const ring = (bone: string, pos: Vec3Tuple, r: number, tube: number, rot: Vec3Tuple = [0, 0, 0], color: number = WM.brass, segs = 10): PartDef => ({ shape: 'torus', bone, r, tube, segs, sides: 3, pos, rot, color, mat: 'metal' });

/** Gear wheel in the XZ plane of its bone: teeth, rim, spokes. */
export function gear(bone: string, r: number, teeth: number, h: number, pos: Vec3Tuple, rot: Vec3Tuple = [0, 0, 0], color: number = WM.brassLight, spokes = 4): PartDef[] {
  const t: number[] = [];
  const pt = (i: number, k: number, y: number): [number, number, number] => {
    const a = ((i + k) / teeth) * Math.PI * 2;
    const q = k < 0.5 ? r : r * 0.82;
    return [Math.cos(a) * q, y, Math.sin(a) * q];
  };
  const inner = (i: number, y: number): [number, number, number] => [Math.cos((i / teeth) * Math.PI * 2) * r * 0.6, y, Math.sin((i / teeth) * Math.PI * 2) * r * 0.6];
  const y = h / 2;
  for (let i = 0; i < teeth; i++) {
    const [a, b, c, d] = [pt(i, 0.05, y), pt(i, 0.45, y), pt(i, 0.55, y), pt(i, 0.95, y)];
    const [A, B2, C, D] = [pt(i, 0.05, -y), pt(i, 0.45, -y), pt(i, 0.55, -y), pt(i, 0.95, -y)];
    const [p, q, P, Q] = [inner(i, y), inner(i + 1, y), inner(i, -y), inner(i + 1, -y)];
    t.push(...p, ...b, ...a, ...p, ...c, ...b, ...p, ...q, ...c, ...q, ...d, ...c);
    t.push(...P, ...A, ...B2, ...P, ...B2, ...C, ...P, ...C, ...Q, ...Q, ...C, ...D);
    t.push(...a, ...b, ...B2, ...a, ...B2, ...A, ...c, ...d, ...D, ...c, ...D, ...C);
  }
  const out: PartDef[] = [{ shape: 'tris', bone, tris: t, color, mat: 'metal', smooth: 0 }, { shape: 'cyl', bone, r: r * 0.22, h: h * 1.8, sides: 7, color: WM.brassDark, mat: 'metal' }];
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2 + 0.3;
    out.push({ shape: 'loft', bone, path: [[0, 0, 0, h * 0.7, h * 0.4], [Math.cos(a) * r * 0.64, 0, Math.sin(a) * r * 0.64, h * 0.5, h * 0.4]], sides: 4, subdiv: 0, capStart: 'none', capEnd: 'none', color, mat: 'metal' });
  }
  return place(out, { bone, pos, rot });
}

/** Rolled scroll along X with its two rods. */
export const scroll = (bone: string, len: number, r: number, pos: Vec3Tuple, rot: Vec3Tuple, color: number = WM.paper, rods = true): PartDef[] => place([
  { shape: 'cyl', bone, r, h: len, sides: 6, rot: [0, 0, 90], color, mat: 'cloth' },
  ...(rods ? [{ shape: 'cyl', bone, r: r * 0.4, h: len * 1.24, sides: 4, rot: [0, 0, 90], color: WM.gold, mat: 'metal' } as PartDef] : []),
], { bone, pos, rot });

/** Two-sided sheet of paper or cloth from a surface function. */
export function sheet(bone: string, f: (u: number, v: number) => Vec3Tuple, nu: number, nv: number, color: number, o: { mat?: PartDef['mat']; tint?: (u: number, v: number) => number } = {}): PartDef {
  const tris: number[] = [];
  const tint: number[] = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const [a, b, c, d] = [f(i / nu, j / nv), f(i / nu, (j + 1) / nv), f((i + 1) / nu, (j + 1) / nv), f((i + 1) / nu, j / nv)];
    tris.push(...a, ...b, ...c, ...a, ...c, ...d, ...c, ...b, ...a, ...d, ...c, ...a);
    const k = o.tint ? o.tint((i + 0.5) / nu, (j + 0.5) / nv) : 1;
    tint.push(k, k, k * 0.78, k * 0.78);
  }
  return { shape: 'tris', bone, tris, tint, color, mat: o.mat ?? 'cloth', smooth: 50 };
}

/** Head cloth: tight around the skull, falling to the shoulders; `open` = half width of the face opening (deg). */
export function headCloth(color: number, o: { open?: number; r?: Vec3Tuple; y?: number; shade?: number } = {}): PartDef[] {
  const r = o.r ?? [0.142, 0.18, 0.155];
  const y = o.y ?? 0.09;
  const a = o.open ?? 46;
  return [
    { shape: 'loft', bone: 'head', path: [[0, y + r[1] * 0.62, -0.005, r[0] * 0.83, r[2] * 0.83], [0, y + r[1] * 0.86, -0.01, r[0] * 0.6, r[2] * 0.6], [0, y + r[1] * 1.05, -0.015, r[0] * 0.2, r[2] * 0.2]], sides: 10, subdiv: 0, capStart: 'none', color, shade: (o.shade ?? 1) * 1.03, mat: 'cloth' },
    { shape: 'shell', bone: 'head', r, az: [a, 360 - a], pol: [0, 128], thickness: 0.02, segs: [10, 3], pos: [0, y, -0.005], color, shade: o.shade, mat: 'cloth' },
    { shape: 'loft', bone: 'head', path: [[-0.105, y + 0.1, 0.09, 0.022], [0, y + 0.135, 0.128, 0.03, 0.022], [0.105, y + 0.1, 0.09, 0.022]], sides: 5, subdiv: 1, color, shade: (o.shade ?? 1) * 1.05, mat: 'cloth' },
  ];
}
/** Slit of light where the eyes would be. */
export const slit = (w: number, y: number, z: number, h = 0.016): PartDef => ({ shape: 'loft', bone: 'head', path: [[-w, y, z - w * 0.32, 0.004], [-w * 0.5, y, z - w * 0.05, h, h * 0.8], [0, y - 0.004, z, h * 0.8, h * 0.7], [w * 0.5, y, z - w * 0.05, h, h * 0.8], [w, y, z - w * 0.32, 0.004]], sides: 5, subdiv: 0, color: 'accent', emissive: 1 });
