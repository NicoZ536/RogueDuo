/** fk_frostling — a broken star that crawls: ten splinters around one core of light, four legs, no head. */
import type { ModelRecipe, PartDef } from '../../types';
import { FK_PALETTE, FM, ice, type P3 } from './shared';

const Y = 0.32;
const REACH = 0.2;
const W = 0.1;
// Dark glacier ice with one white needle: he crawls over snow, only the needle and the core may be pale.
/** Splinters of the star: direction (azimuth 0 = front, elevation), length, radius; the bone decides what falls where. */
const STAR: readonly [string, number, number, number, number, number][] = [
  ['head', 8, 44, 0.44, 0.075, FM.iceDeep], ['elytron_L', 62, 38, 0.4, 0.07, FM.iceDark], ['elytron_R', -58, 30, 0.46, 0.08, FM.iceDeep], ['abdomen', 172, 34, 0.52, 0.09, FM.iceDeep], ['abdomen', 128, 58, 0.36, 0.07, FM.iceDark],
  ['body', -20, 82, 0.5, 0.085, FM.white], ['abdomen', -132, 48, 0.44, 0.075, FM.iceDark], ['head', -14, 6, 0.36, 0.07, FM.iceDark], ['elytron_L', 100, 12, 0.32, 0.06, FM.iceDark], ['body', 30, -40, 0.24, 0.07, FM.iceDark],
];
const REST: Record<string, P3> = { body: [0, 0, 0], head: [0, 0.03, -0.34], abdomen: [0, -0.04, 0.3], elytron_L: [-0.04, -0.05, 0], elytron_R: [0.04, -0.05, 0] };
const legs = (i: 0 | 2): PartDef[] => {
  const dz = i === 0 ? 0.28 * 0.6 : -0.24 * 0.6;
  const z = i === 0 ? -0.12 : 0.12;
  return [
    ice(`leg_L${i}_0`, [-0.02, -0.01, z], [REACH + 0.03, 0.24, z + dz], 0.05, FM.iceDark, { mirror: true, mid: 0.6, sides: 5 }),
    ice(`leg_L${i}_1`, [0, 0.05, z], [0.1, -Y - 0.19, z + dz * 0.4], 0.046, FM.iceDeep, { mirror: true, mid: 0.22, sides: 4 }),
  ];
};
export const frostling: ModelRecipe = {
  archetype: 'insectoid',
  proportions: { bodyY: Y, legReach: REACH, bodyW: W, elytronX: 0.04, elytronY: 0.05, elytronZ: 0 },
  palette: { ...FK_PALETTE, base: FM.ice },
  scale: 1,
  glow: 1.6,
  height: 0.72,
  shadowRadius: 0.42,
  anim: { set: 'fk_splitter', walkSpeed: 1.6, runSpeed: 4.6, lean: 6, idleScale: 1.4, tempo: 1.1 },
  parts: [
    { shape: 'crystal', bone: 'body', r: 0.13, h: 0.3, sides: 6, pos: [0, 0.01, 0], rot: [12, 20, 8], color: 'accent', emissive: 0.85, mat: 'crystal' },
    // broken shells hold the light in: it shows only through the gaps
    ...[20, 95, 170, 245, 315].map((a, i): PartDef => ({ shape: 'extrude', bone: 'body', outline: [[-0.065, -0.08], [0.06, -0.1], [0.085, 0.03], [0.01, 0.12], [-0.07, 0.05]], depth: 0.05, bevel: 0.014, pos: [Math.sin((a * Math.PI) / 180) * 0.11, 0.015, Math.cos((a * Math.PI) / 180) * 0.11], rot: [-20 + i * 7, a, i * 31], color: i % 2 ? FM.iceDeep : FM.iceDark, mat: 'crystal', gloss: 0.35, smooth: 0 })),
    ...STAR.map(([bone, az, el, len, r, color], i): PartDef => {
      const a = (az * Math.PI) / 180;
      const e = (el * Math.PI) / 180;
      const d: P3 = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
      const o = REST[bone] as P3;
      const p = (l: number): P3 => [o[0] + d[0] * l, o[1] + d[1] * l + 0.01, o[2] + d[2] * l];
      return ice(bone, p(0.06), p(len + 0.08), r, color, { sides: 4 + (i % 3), mid: 0.3 });
    }),
    ...legs(0), ...legs(2),
  ],
  portrait: { yaw: 24, center: 0.45, zoom: 1.0 },
};
