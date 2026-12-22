/**
 * vw_mb_skarabaeenmutter — a library that crawls: rows of book spines grown into a humped shell, gate-sized pincers.
 * When the wing cases open one sees what she has eaten: page upon page of glowing script.
 */
import { tine, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef, Vec3Tuple } from '../../types';
import { rng, sheet, VW_PALETTE, WM } from './shared';

const Y = 0.42;
const REACH = 0.42;
const W = 0.4;
/** Hinges of the wing cases: near the ridge, a hand behind the shoulders. */
const HX = 0.05;
const HY = 0.4;
const HZ = 0.12;

/** Point on the left wing case, local to its hinge: u = 0 ridge … 1 flank, v = 0 front … 1 tail. */
const shellAt = (u: number, v: number, lift = 0): Vec3Tuple => {
  const len = Math.sin(Math.PI * (0.1 + v * 0.86)) ** 0.55;
  const a = u * 1.42;
  const rx = (0.54 + lift) * len;
  const ry = (0.46 + lift) * (0.62 + 0.38 * len);
  return [Math.sin(a) * rx - HX * 0.3, Math.cos(a) * ry - 0.42 + (1 - Math.abs(v - 0.42)) * 0.06, 0.14 - v * 1.12];
};
const wingCase = (): PartDef[] => {
  const nu = 6;
  const nv = 9;
  const t: number[] = [];
  const tint: number[] = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const [a, b, c, d] = [shellAt(i / nu, j / nv), shellAt((i + 1) / nu, j / nv), shellAt((i + 1) / nu, (j + 1) / nv), shellAt(i / nu, (j + 1) / nv)];
    t.push(...a, ...b, ...c, ...a, ...c, ...d);
    const [A, B, C, D] = [shellAt(i / nu, j / nv, -0.035), shellAt((i + 1) / nu, j / nv, -0.035), shellAt((i + 1) / nu, (j + 1) / nv, -0.035), shellAt(i / nu, (j + 1) / nv, -0.035)];
    t.push(...A, ...C, ...B, ...A, ...D, ...C);
    tint.push(1, 1, 0.55, 0.55);
  }
  // rim that closes the shell
  for (let j = 0; j < nv; j++) {
    const [a, b, A, B] = [shellAt(1, j / nv), shellAt(1, (j + 1) / nv), shellAt(1, j / nv, -0.035), shellAt(1, (j + 1) / nv, -0.035)];
    t.push(...a, ...A, ...B, ...a, ...B, ...b);
    tint.push(0.8, 0.8);
  }
  const out: PartDef[] = [{ shape: 'tris', bone: 'elytron_L', tris: t, tint, color: WM.stoneDeep, mat: 'bone', gloss: 0.6, smooth: 50, mirror: true }];
  // book spines standing in rows across the shell: broad, bent with it, gold bands, no titles
  const r = rng(23);
  const cols = [WM.cloth, WM.clothDark, 0x3f4a56, 0x2f5450, 0x6a4a34, 0x574a44, 0x8d7a5c];
  for (let k = 0; k < 4; k++) {
    const u0 = 0.06 + k * 0.235;
    for (let j = 0; j < 7; j++) {
      const v0 = 0.05 + j * 0.128 + (k % 2) * 0.05;
      if (v0 > 0.86 || r() < 0.1) continue;
      const dv = 0.108 * (0.82 + r() * 0.3);
      const h = 0.045 + r() * 0.075;
      const du = 0.205;
      const pt = (q: number, w: number, l: number): Vec3Tuple => shellAt(Math.min(1, u0 + du * q), v0 + dv * w, l);
      const tr: number[] = [];
      const top: Vec3Tuple[] = [];
      const bot: Vec3Tuple[] = [];
      for (const [q, w] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
        top.push(pt(q * 0.92 + 0.04, w * 0.8 + 0.1, h));
        bot.push(pt(q, w, -0.01));
      }
      const mid = pt(0.5, 0.5, h + 0.03);
      const m0 = pt(0.04, 0.5, h + 0.022);
      const m1 = pt(0.96, 0.5, h + 0.022);
      // rounded back: two slopes meeting in the middle line
      tr.push(...top[0]!, ...top[1]!, ...m1, ...top[0]!, ...m1, ...mid, ...top[0]!, ...mid, ...m0, ...m0, ...mid, ...top[3]!, ...mid, ...m1, ...top[2]!, ...mid, ...top[2]!, ...top[3]!);
      for (let e = 0; e < 4; e++) tr.push(...bot[e]!, ...bot[(e + 1) % 4]!, ...top[(e + 1) % 4]!, ...bot[e]!, ...top[(e + 1) % 4]!, ...top[e]!);
      out.push({ shape: 'tris', bone: 'elytron_L', tris: tr, color: cols[Math.floor(r() * cols.length)] as number, shade: 0.9 + r() * 0.3, mat: 'leather', smooth: 24, mirror: true });
      if (r() < 0.62) for (const q of [0.24, 0.76]) {
        const p = [pt(q, 0.06, h * 0.9), pt(q, 0.5, h + 0.036), pt(q, 0.94, h * 0.9)];
        out.push({ shape: 'loft', bone: 'elytron_L', path: p.map((s) => [s[0], s[1], s[2], 0.013] as [number, number, number, number]), sides: 3, subdiv: 0, capStart: 'none', capEnd: 'none', color: WM.gold, mat: 'metal', mirror: true });
      }
    }
  }
  // brass-shod edge along the seam
  out.push({ shape: 'loft', bone: 'elytron_L', path: [0.03, 0.2, 0.45, 0.7, 0.95].map((v) => { const s = shellAt(0.02, v, 0.02); return [s[0], s[1], s[2], 0.03] as [number, number, number, number]; }), sides: 5, subdiv: 1, color: WM.brass, mat: 'metal', mirror: true });
  return out;
};
const legL = (i: number, dz: number, k: number): PartDef[] => [
  { shape: 'loft', bone: `leg_L${i}_0`, path: [[-0.1, 0, 0, 0.1], [REACH * 0.5, 0.16 * k, dz * 0.4, 0.1], [REACH, 0.24 * k, dz * 0.8, 0.075], [REACH + 0.14, -0.02, dz * 1.1, 0.06], [REACH + 0.26, -Y + 0.06, dz * 1.5, 0.03], [REACH + 0.34, -Y + 0.02, dz * 1.7, 0.008]], bones: [`leg_L${i}_0`, `leg_L${i}_0`, `leg_L${i}_1`, `leg_L${i}_1`, `leg_L${i}_1`, `leg_L${i}_1`], sides: 6, subdiv: 0, color: 'dark', mat: 'bone', gloss: 0.6, mirror: true },
  tine(`leg_L${i}_1`, [[0, 0.02, 0], [0.04, 0.2, -0.02], [0.0, 0.34, -0.08]], 0.055, { color: WM.stoneDark, sides: 5, subdiv: 0, mirror: true }),
];

export const skarabaeenmutter: ModelRecipe = {
  archetype: 'insectoid',
  proportions: { bodyY: Y, legReach: REACH, bodyW: W, elytronX: HX, elytronY: HY, elytronZ: HZ },
  palette: { ...VW_PALETTE, base: WM.ink, dark: WM.inkDark },
  scale: 1.14,
  glow: 1.7,
  height: 1.05,
  shadowRadius: 1.0,
  anim: { set: 'vw_mutter', phases: ['vw_mutter', 'vw_mutter_offen'], walkSpeed: 1.0, runSpeed: 2.6, tempo: 1 },
  parts: [
    { shape: 'loft', bone: 'body', path: [[0, -0.02, -1.06, 0.08, 0.05], [0, 0.04, -0.9, 0.34, 0.18], [0, 0.08, -0.5, 0.5, 0.28], [0, 0.08, -0.05, 0.52, 0.28], [0, 0.05, 0.24, 0.42, 0.24], [0, 0.04, 0.38, 0.28, 0.18]], side: [1, 0, 0], sides: 12, subdiv: 0, color: 'base', mat: 'bone', gloss: 0.6 },
    // under the cases: a bed of pages with lines of light
    { shape: 'loft', bone: 'body', path: [[0, 0.16, -0.92, 0.24, 0.1], [0, 0.26, -0.5, 0.4, 0.16], [0, 0.27, -0.1, 0.42, 0.16], [0, 0.2, 0.12, 0.34, 0.1]], side: [1, 0, 0], sides: 10, subdiv: 0, color: WM.paperDark, mat: 'cloth' },
    ...[-0.8, -0.66, -0.52, -0.38, -0.24, -0.1, 0.04].flatMap((z, i): PartDef[] => [1, -1].map((s): PartDef => { const y = 0.4 - Math.abs(z + 0.3) * 0.12; return { shape: 'loft', bone: 'body', path: [[s * 0.05, y + 0.02, z, 0.02], [s * 0.17, y + 0.004, z + 0.01, 0.034, 0.024], [s * (0.31 - (i % 3) * 0.05), y - 0.085 + (i % 3) * 0.02, z, 0.012]], sides: 4, subdiv: 0, color: 'accent', emissive: 1 }; })),
    ...wingCase(),
    // paper wings folded beneath, seen when she opens
    sheet('elytron_L', (u, v) => [0.0 + u * 0.36, -0.08 - u * 0.12 + Math.sin(v * 9) * 0.015, 0.02 - v * 0.86], 3, 5, WM.paperDark), sheet('elytron_R', (u, v) => [-u * 0.36, -0.08 - u * 0.12 + Math.sin(v * 9) * 0.015, 0.02 - v * 0.86], 3, 5, WM.paperDark),
    // neck shield: the front page, framed in brass
    { shape: 'loft', bone: 'body', path: [[0, 0.3, 0.16, 0.42, 0.13], [0, 0.29, 0.32, 0.46, 0.12], [0, 0.18, 0.5, 0.36, 0.08]], side: [1, 0, 0], sides: 12, subdiv: 1, power: 2.4, color: WM.clothDark, mat: 'bone', gloss: 0.5 },
    { shape: 'loft', bone: 'body', path: [[-0.47, 0.2, 0.3, 0.02], [-0.3, 0.26, 0.5, 0.034], [0, 0.25, 0.58, 0.04], [0.3, 0.26, 0.5, 0.034], [0.47, 0.2, 0.3, 0.02]], sides: 5, subdiv: 1, color: WM.brassLight, mat: 'metal' },
    tine('body', [[0.3, 0.32, 0.3], [0.46, 0.46, 0.34], [0.52, 0.52, 0.54]], 0.07, { color: WM.brass, mat: 'metal', sides: 6, mirror: true }),
    // head
    { shape: 'loft', bone: 'head', path: [[0, 0.06, -0.06, 0.26, 0.16], [0, 0.05, 0.12, 0.25, 0.14], [0, 0.0, 0.28, 0.17, 0.08], [0, -0.03, 0.36, 0.08, 0.04]], side: [1, 0, 0], sides: 10, subdiv: 1, color: 'base', mat: 'bone', gloss: 0.6 },
    { shape: 'extrude', bone: 'head', outline: [[-0.18, -0.02], [0.18, -0.02], [0.13, 0.22], [0.05, 0.26], [0, 0.18], [-0.05, 0.26], [-0.13, 0.22]], depth: 0.05, bevel: 0.014, pos: [0, 0.19, 0.04], rot: [68, 0, 0], color: WM.bone, mat: 'bone', smooth: 0 },
    ...[[0.19, 0.13, 0.12, 0.052], [0.14, 0.13, 0.22, 0.036], [0.235, 0.09, 0.03, 0.032]].map(([x, y, z, r]): PartDef => ({ shape: 'sphere', bone: 'head', r: r as number, detail: 1, pos: [x as number, y as number, z as number], color: 'accent', emissive: 1, mirror: true })),
    // pincers: two halves of a gate
    tine('mandible_L', [[0.02, 0.04, -0.12], [0.3, 0.05, 0.02], [0.4, 0.04, 0.26], [0.22, 0.03, 0.5], [0.02, 0.02, 0.6]], 0.115, { color: WM.stoneDark, mat: 'bone', sides: 8, subdiv: 1, mirror: true, tip: 0.012 }),
    ...[[0.32, 0.2], [0.27, 0.34], [0.16, 0.45]].map(([x, z]): PartDef => tine('mandible_L', [[x as number, 0.04, z as number], [(x as number) - 0.1, 0.035, (z as number) - 0.03], [(x as number) - 0.17, 0.03, (z as number) + 0.0]], 0.04, { color: WM.bone, sides: 5, subdiv: 0, mirror: true })),
    { shape: 'torus', bone: 'mandible_L', r: 0.1, tube: 0.028, segs: 12, sides: 4, pos: [0.3, 0.05, 0.03], rot: [84, 40, 0], color: WM.brassLight, mat: 'metal', mirror: true },
    tine('head', [[0.1, 0.14, 0.16], [0.26, 0.34, 0.36], [0.5, 0.4, 0.5], [0.72, 0.32, 0.5]], 0.03, { color: 'dark', sides: 5, subdiv: 1, mirror: true }),
    ...legL(0, 0.24, 1), ...legL(1, 0.0, 1.1), ...legL(2, -0.26, 1.05),
    // skirts of torn pages along the flank
    tufts('body', [0, 0.02, -0.3], 0.5, 0.72, [{ y: 0, n: 22, len: 0.2, droop: 40, w: 0.5 }], { color: WM.paper, mat: 'cloth', seed: 8, vary: 0.35 }),
  ],
  portrait: { yaw: 28, center: 0.5, zoom: 1.0 },
};
