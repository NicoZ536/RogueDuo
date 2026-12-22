/**
 * Material language of the Aschelande creatures: sooty iron, slag, obsidian and ash — one ember per figure. Hollow
 * soldiers have nothing behind the visor: their fire sits on weapon and gear, never in the eyes.
 * The hexes are the brief's colours lifted into the range the ink shader can still draw lines on.
 */
import { tine } from '../../anatomy';
import type { ColorRef, Palette, PartDef, SurfaceKind, Vec3Tuple } from '../../types';

export const AL = {
  obsidian: 0x3d3748,
  obsidianLight: 0x575064,
  slag: 0x4f4542,
  slagDark: 0x3a3232,
  soot: 0x37322f,
  black: 0x18141a,
  ash: 0x918a83,
  ashDark: 0x655e5a,
  ashDeep: 0x484241,
  iron: 0x5e6069,
  ironLight: 0x9d9893,
  leather: 0x6e5a48,
  leatherDark: 0x4a3f3c,
  brass: 0xa07c46,
  /** Faded oxide red of the marshal's colours. */
  rust: 0x7d3b30,
  ember: 0xf4501c,
} as const;

export const AL_PALETTE: Palette = { base: AL.iron, secondary: AL.leather, metal: AL.iron, skin: AL.ashDark, accent: AL.ember, dark: AL.soot, bone: AL.ash };

type P3 = Vec3Tuple;

/** Curved armour plate (pauldron lame, poleyn, breast plate): a sector of an ellipsoid shell. */
export const lame = (bone: string, pos: P3, r: P3, rot: P3, color: ColorRef = 'metal', o: { mirror?: boolean; az?: [number, number]; pol?: [number, number]; mat?: SurfaceKind; t?: number; segs?: [number, number]; shade?: number; flare?: number } = {}): PartDef => ({
  shape: 'shell', bone, r, az: o.az ?? [-20, 200], pol: o.pol ?? [8, 82], thickness: o.t ?? 0.022, segs: o.segs ?? [7, 2], flare: o.flare, pos, rot, color, shade: o.shade, mat: o.mat ?? 'metal', mirror: o.mirror ?? true,
});

/** Broken lump of slag or obsidian with flat fracture faces. */
export const chunk = (bone: string, pos: P3, size: P3, rot: P3, seed: number, color: ColorRef, o: { gloss?: number; mirror?: boolean; shade?: number; detail?: number; mat?: SurfaceKind } = {}): PartDef => {
  const m = Math.min(size[0], size[1], size[2]);
  return { shape: 'sphere', bone, r: 1, detail: o.detail ?? 1, squash: size, noise: [m * 0.42, 0.9 / Math.max(size[0], size[1], size[2]), seed], smooth: 16, pos, rot, color, shade: o.shade, mat: o.mat ?? 'stone', gloss: o.gloss ?? 0.12, mirror: o.mirror };
};

/** Spike or claw of volcanic glass: a faceted tine with a sharp highlight. */
export const shard = (bone: string, pts: P3[], r: number, o: { mirror?: boolean; sides?: number } = {}): PartDef => ({ ...tine(bone, pts, r, { color: AL.obsidian, mat: 'stone', sides: o.sides ?? 5, subdiv: 0, mirror: o.mirror }), gloss: 0.5 }) as PartDef;

/** Slab with broken corners (armour of volcanic glass): bevelled extrusion facing +Z. */
export const slab = (bone: string, outline: [number, number][], depth: number, pos: P3, rot: P3, color: ColorRef, o: { mirror?: boolean; gloss?: number; shade?: number; mat?: SurfaceKind } = {}): PartDef => ({
  shape: 'extrude', bone, outline, depth, bevel: Math.min(depth * 0.45, 0.05), pos, rot, color, smooth: 0, mat: o.mat ?? 'stone', gloss: o.gloss ?? 0.45, shade: o.shade, mirror: o.mirror,
});

/** Crooked glowing seam along a poly-line on the surface of a part. */
export const seam = (bone: string, pts: P3[], r = 0.012, o: { mirror?: boolean } = {}): PartDef => ({
  shape: 'loft', bone, path: pts.map((p, i): [number, number, number, number] => [p[0], p[1], p[2], i === 0 || i === pts.length - 1 ? r * 0.25 : r]), sides: 4, subdiv: 0, color: 'accent', emissive: 0.8, mirror: o.mirror,
});

/** Tongues of fire: S-curved, tapering, of uneven height. */
export function flames(bone: string, c: P3, r: number, h: number, n: number, seed = 1): PartDef[] {
  const out: PartDef[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / Math.max(1, n - 1 || 1)) * 5.3 + seed;
    const d = i === 0 ? 0 : r * 0.62;
    const k = i === 0 ? 1 : 0.5 + 0.35 * Math.abs(Math.sin(seed * 3.1 + i * 2.3));
    const x = c[0] + Math.cos(a) * d;
    const z = c[2] + Math.sin(a) * d;
    const s = i % 2 === 0 ? 1 : -1;
    const w = r * (i === 0 ? 0.62 : 0.44);
    out.push({ shape: 'loft', bone, path: [[x, c[1], z, w * 0.7], [x + s * w * 0.25, c[1] + h * k * 0.28, z, w], [x - s * w * 0.35, c[1] + h * k * 0.62, z + w * 0.2, w * 0.55], [x + s * w * 0.2, c[1] + h * k, z, 0.004]], sides: 5, subdiv: 1, color: i === 0 ? 0xff7a24 : 0xe8481c, emissive: i === 0 ? 0.6 : 0.55 });
  }
  return out;
}

/** Oval forged ring (chain link), long axis along Y, flat in the XY plane. */
export const ring = (bone: string, pos: P3, rot: P3, r: number, o: { color?: ColorRef; tube?: number; long?: number; segs?: number; sides?: number; mirror?: boolean; shade?: number } = {}): PartDef => ({
  shape: 'torus', bone, r, tube: o.tube ?? r * 0.26, segs: o.segs ?? 10, sides: o.sides ?? 4, pos, rot: [90 + rot[0], rot[1], rot[2]], scale: [1, 1, o.long ?? 1.45], color: o.color ?? AL.iron, mat: 'metal', mirror: o.mirror, shade: o.shade,
});

/** Leather strap or iron band around a body part. */
export const band = (bone: string, pos: P3, rx: number, rz: number, h: number, color: ColorRef, o: { mat?: SurfaceKind; rot?: P3; mirror?: boolean; sides?: number } = {}): PartDef => ({
  shape: 'lathe', bone, profile: [[1.0, -h], [1.05, 0], [1.0, h]], sides: o.sides ?? 12, squash: [rx, rz], pos, rot: o.rot, color, mat: o.mat ?? 'leather', mirror: o.mirror,
});

/** Marching number on a brass tag. */
export const tag = (bone: string, pos: P3, rot: P3, s = 1): PartDef => ({ shape: 'extrude', bone, outline: [[-0.03 * s, -0.045 * s], [0.03 * s, -0.045 * s], [0.035 * s, 0.03 * s], [0, 0.05 * s], [-0.035 * s, 0.03 * s]], depth: 0.012 * s, pos, rot, color: AL.brass, mat: 'metal', smooth: 0 });

/** Great helm of the hollow regiment: flat crown, eye slit with nothing behind it, lobster tail over the neck. */
export function greatHelm(o: { s?: number; crest?: boolean; color?: ColorRef } = {}): PartDef[] {
  const s = o.s ?? 1;
  const c = o.color ?? 'metal';
  const v = (x: number, y: number, z: number): P3 => [x * s, y * s, z * s];
  return [
    { shape: 'loft', bone: 'head', path: [[0, -0.1 * s, 0.0, 0.115 * s, 0.13 * s], [0, 0.03 * s, 0.01 * s, 0.145 * s, 0.165 * s], [0, 0.17 * s, 0.0, 0.142 * s, 0.158 * s], [0, 0.245 * s, -0.01 * s, 0.112 * s, 0.125 * s], [0, 0.262 * s, -0.01 * s, 0.06 * s, 0.07 * s]], sides: 10, subdiv: 0, power: 2.5, capStart: 'none', capEnd: 'flat', color: c, mat: 'metal' },
    // brow band, nasal, slit
    { shape: 'extrude', bone: 'head', outline: [[-0.13 * s, 0], [0.13 * s, 0], [0.13 * s, 0.032 * s], [-0.13 * s, 0.032 * s]], depth: 0.07 * s, pos: v(0, 0.075, 0.136), color: AL.black, mat: 'cloth', smooth: 0 },
    { shape: 'extrude', bone: 'head', outline: [[-0.014 * s, -0.16 * s], [0.014 * s, -0.16 * s], [0.02 * s, 0.08 * s], [0.05 * s, 0.1 * s], [0, 0.17 * s], [-0.05 * s, 0.1 * s], [-0.02 * s, 0.08 * s]], depth: 0.03 * s, pos: v(0, 0.06, 0.168), rot: [-2, 0, 0], color: AL.ironLight, mat: 'metal', smooth: 0 },
    { shape: 'torus', bone: 'head', r: 0.147 * s, tube: 0.013 * s, segs: 14, sides: 3, scale: [1, 1, 1.12], pos: v(0, 0.128, 0.004), color: AL.ironLight, mat: 'metal' },
    ...[0, 1, 2].map((i): PartDef => ({ shape: 'shell', bone: i === 0 ? 'head' : 'neck', r: [(0.15 + i * 0.024) * s, 0.1 * s, (0.16 + i * 0.03) * s], az: [98, 262], pol: [58, 104], thickness: 0.014, segs: [7, 1], pos: i === 0 ? v(0, -0.03, -0.01) : v(0, 0.045 - i * 0.05, -0.02 - i * 0.012), rot: [16, 0, 0], color: c, mat: 'metal', shade: 1 - i * 0.06 })),
    ...(o.crest ? [tine('head', [v(0, 0.24, 0.02), v(0, 0.36, -0.03), v(0.02, 0.43, -0.12)], 0.03 * s, { color: AL.soot, mat: 'metal', sides: 5 })] : []),
  ];
}
