/**
 * vr_gezeitenweberin — a gown of tide water with a train of kelp and a coral collar like a stage; between her hands a
 * ball of the sea. vr_laternenqualle — a bell of cracked sunglass panes with a warm core and long stinging threads.
 */
import { arm, tine, tufts } from '../../anatomy';
import type { ChainDef, ModelRecipe, PartDef, Proportions } from '../../types';
import { barnacles, eye, ring, VM, VR_PALETTE } from './shared';

export const WEAVER: Proportions = { hipY: 1.02, spineY: 1.02, chestY: 1.3, neckY: 1.54, headY: 1.6, shoulderW: 0.17, shoulderY: 1.46, upperArm: 0.32, foreArm: 0.31, tailSeg: 0.3 };

const strip = (i: number): ChainDef => {
  const a = ((i - 2) * 34 * Math.PI) / 180;
  return { name: `train${i}`, bone: 'tail_0', pos: [Math.sin(a) * 0.24, 0.02, -Math.cos(a) * 0.22], dir: [Math.sin(a) * 0.45, -0.72, -Math.cos(a) * 0.8], segments: 4, segLen: i % 2 === 0 ? 0.32 : 0.27, stiffness: 20, damping: 4.5, drag: 1.7, sway: 6 };
};

export const gezeitenweberin: ModelRecipe = {
  archetype: 'floater',
  proportions: WEAVER,
  palette: { ...VR_PALETTE, base: VM.petrol, secondary: VM.verdiDark, skin: 0xa8b3a8 },
  scale: 1.0,
  glow: 1.35,
  height: 2.15,
  shadowRadius: 0.62,
  anim: { set: 'vr_weberin', hover: 0.26, bob: 0.06, walkSpeed: 1.2, runSpeed: 3.4, lean: 8 },
  chains: [0, 1, 2, 3, 4].map(strip),
  spinners: [{ name: 'orb', bone: 'chest', pos: [0, -0.12, 0.5], spin: 46, bob: 0.025, bobHz: 0.5, tilt: [14, 8] }],
  parts: [
    // gown: a narrow bell in deep pleats that dissolves into kelp
    { shape: 'lathe', bone: 'hips', profile: [[0.34, -0.42], [0.27, -0.2], [0.155, 0.04], [0.12, 0.18]], sides: 30, subdiv: 0, lobes: 10, lobeDepth: 0.14, lobeFade: 0.9, lobeTwist: 26, color: 'base' },
    { shape: 'lathe', bone: 'tail_0', profile: [[0.3, -0.36], [0.33, -0.2], [0.3, -0.02]], sides: 24, lobes: 8, lobeDepth: 0.16, lobeTwist: -16, color: 'base', shade: 0.8 },
    tufts('tail_0', [0, -0.3, 0], 0.24, 0.24, [{ y: 0, n: 13, len: 0.46, droop: 82, w: 0.16 }], { color: VM.kelpDark, mat: 'foliage', seed: 5 }),
    tufts('tail_1', [0, -0.12, 0], 0.14, 0.14, [{ y: 0, n: 8, len: 0.5, droop: 84, w: 0.13 }], { color: VM.kelp, mat: 'foliage', seed: 8 }),
    ...[0, 1, 2, 3, 4].map((i): PartDef => ({ shape: 'ribbon', bone: '', chain: `train${i}`, width: 0.15, width2: 0.07, cols: 4, folds: 1.5, foldDepth: 0.035, rows: 1, jag: 0.6, color: i % 2 === 0 ? VM.kelp : 0x57825a, mat: 'foliage' })),
    // bodice with a bronze busk
    { shape: 'loft', bone: 'chest', path: [[0, -0.27, 0.0, 0.112, 0.09], [0, -0.06, 0.01, 0.14, 0.115], [0, 0.08, 0.015, 0.165, 0.125], [0, 0.17, 0.0, 0.13, 0.095], [0, 0.24, 0.0, 0.055, 0.055]], sides: 11, subdiv: 1, color: 'secondary' },
    { shape: 'loft', bone: 'chest', path: [[0, -0.36, 0.08, 0.012, 0.008], [0, -0.16, 0.105, 0.04, 0.018], [0, 0.03, 0.135, 0.075, 0.018], [0, 0.1, 0.12, 0.09, 0.012]], sides: 6, subdiv: 0, color: VM.bronzeLight, mat: 'metal' },
    ring('hips', [0, 0.1, 0], 0.135, 0.022, [8, 0, 0], VM.bronzeLight, 14),
    // collar: a fan of coral standing behind the head, higher on the left
    ...[-78, -50, -22, 8, 36, 62, 84].map((a, i): PartDef => {
      const r = (a * Math.PI) / 180;
      const l = [0.36, 0.5, 0.58, 0.66, 0.62, 0.52, 0.38][i]!;
      const s = Math.sin(r);
      const c = Math.cos(r);
      return { shape: 'loft', bone: 'chest', path: [[s * 0.1, 0.18, -0.06, 0.035], [s * (0.1 + l * 0.4), 0.2 + c * l * 0.45, -0.17, 0.032], [s * (0.1 + l * 0.78), 0.2 + c * l * 0.95, -0.2, 0.026], [s * (0.1 + l * 0.86), 0.2 + c * l * 1.12, -0.17, 0.02]], sides: 5, subdiv: 0, color: i % 2 === 0 ? VM.coral : VM.coralLight, mat: 'bone' };
    }),
    { shape: 'tris', bone: 'chest', tris: web(), color: VM.coralDark, mat: 'cloth', shade: 1.05 },
    // face: pale, eyes closed to slits of light, hair combed upwards into the collar
    { shape: 'loft', bone: 'head', path: [[0, -0.09, 0.03, 0.035, 0.04], [0, -0.03, 0.03, 0.068, 0.075], [0, 0.06, 0.015, 0.082, 0.095], [0, 0.14, -0.01, 0.06, 0.075]], sides: 9, subdiv: 1, color: 'skin', mat: 'skin' },
    { shape: 'loft', bone: 'head', path: [[0, 0.05, -0.05, 0.085, 0.07], [0, 0.16, -0.05, 0.085, 0.09], [0, 0.26, -0.09, 0.07, 0.07], [0, 0.34, -0.12, 0.03, 0.03]], sides: 10, subdiv: 1, color: VM.petrolDark, mat: 'fur' },
    eye('head', 0.034, 0.028, 0.098, 0.044, -0.008),
    ...[-1, 0, 1].map((s): PartDef => tine('head', [[s * 0.05, 0.15, 0.05], [s * 0.09, 0.24, 0.05], [s * 0.1, 0.33 - Math.abs(s) * 0.05, 0.02]], 0.02, { color: VM.shell, sides: 4, subdiv: 0 })),
    ...barnacles('hips', [0, -0.2, 0], [0.27, 0.2, 0.27], 6, 4, [-160, 60], [-40, 10], 0.032),
    // sleeves: wide, wet, open at the wrist
    arm(0.32, 0.31, [0.05, 0.055, 0.04, 0.042, 0.028], { color: 'secondary', sides: 7 }),
    { shape: 'loft', bone: 'forearm_L', path: [[0, 0.02, 0, 0.045, 0.05], [0, -0.14, -0.02, 0.07, 0.085], [0, -0.27, -0.06, 0.085, 0.14], [0.0, -0.33, -0.12, 0.05, 0.16]], sides: 9, subdiv: 0, capEnd: 'none', color: 'base', mirror: true },
    ...[-0.022, 0.004, 0.028].map((x): PartDef => tine('hand_L', [[x * 0.6, 0.03, 0], [x * 1.4, -0.08, 0.02], [x * 1.7, -0.17, 0.0]], 0.018, { color: 'skin', mat: 'skin', sides: 4, subdiv: 0, mirror: true })),
    // the ball of water: a lit heart wrapped in two turning bands
    { shape: 'sphere', bone: 'orb', r: 0.19, detail: 1, color: 'accent', emissive: 0.62 },
    { shape: 'torus', bone: 'orb', r: 0.2, tube: 0.026, segs: 16, sides: 3, arc: 250, rot: [24, 0, 12], color: 0x6fa9bd, mat: 'crystal', gloss: 0.8 },
    { shape: 'torus', bone: 'orb', r: 0.2, tube: 0.022, segs: 14, sides: 3, arc: 200, rot: [-52, 40, 0], color: VM.veil, mat: 'crystal', gloss: 0.8 },
    ...[0, 1, 2].map((i): PartDef => ({ shape: 'sphere', bone: 'orb', r: 0.03 + i * 0.008, detail: 0, pos: [Math.cos(i * 2.1) * 0.31, (i - 1) * 0.13, Math.sin(i * 2.1) * 0.31], color: 0x8cc4d6, mat: 'crystal' })),
  ],
  portrait: { yaw: -20, center: 0.62, zoom: 1.05 },
};

/** Thin membrane between the coral rays of the collar. */
function web(): number[] {
  const n = 12;
  const out: number[] = [];
  const p = (i: number, k: number): [number, number, number] => {
    const a = (-80 + (166 * i) / n) * (Math.PI / 180);
    const l = (0.4 + 0.2 * Math.cos(a - 0.2)) * (i % 2 === 0 ? 0.92 : 0.76);
    return [Math.sin(a) * (0.08 + k * l * 0.78), 0.2 + Math.cos(a) * k * l * 0.95, -0.075 - k * 0.12];
  };
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [p(i, 0.1), p(i + 1, 0.1), p(i + 1, 1), p(i, 1)];
    out.push(...a, ...c, ...d, ...a, ...b, ...c);
    const z = (v: [number, number, number]): [number, number, number] => [v[0], v[1], v[2] - 0.014];
    out.push(...z(a), ...z(d), ...z(c), ...z(a), ...z(c), ...z(b));
  }
  return out;
}

const THREADS = 7;
const thread = (i: number): ChainDef => {
  const a = (i / THREADS) * Math.PI * 2 + 0.3;
  const r = i % 2 === 0 ? 0.3 : 0.17;
  return { name: `faden${i}`, bone: 'hips', pos: [Math.sin(a) * r, 0.02, Math.cos(a) * r], dir: [Math.sin(a) * 0.16, -1, Math.cos(a) * 0.16], segments: 5, segLen: i % 2 === 0 ? 0.24 : 0.28, stiffness: 11, damping: 3, drag: 2, sway: 8 };
};
const PANES = 8;
/** One pane of the bell: from the crown to the scalloped rim, with a gap to its neighbours. */
function panes(): number[] {
  const out: number[] = [];
  const prof: [number, number][] = [[0.09, 0.36], [0.26, 0.32], [0.4, 0.2], [0.45, 0.05], [0.44, -0.07]];
  const w = (0.355 * Math.PI) / PANES * 2;
  for (let i = 0; i < PANES; i++) {
    const a0 = (i / PANES) * Math.PI * 2;
    const p = (u: number, j: number, off: number): [number, number, number] => {
      const [r, y] = prof[j]!;
      const a = a0 + u * w;
      const k = 1 + 0.05 * (1 - u * u) - off;
      const dip = j === prof.length - 1 ? -0.07 * (1 - u * u) : 0;
      return [Math.sin(a) * r * k, y * (1 - off * 0.5) + dip, Math.cos(a) * r * k];
    };
    for (let j = 0; j < prof.length - 1; j++) {
      for (const u of [-1, 0]) {
        const [a, b, c, d] = [p(u, j + 1, 0), p(u + 1, j + 1, 0), p(u + 1, j, 0), p(u, j, 0)];
        out.push(...a, ...b, ...c, ...a, ...c, ...d);
        const [e, f, g, h] = [p(u, j + 1, 0.07), p(u + 1, j + 1, 0.07), p(u + 1, j, 0.07), p(u, j, 0.07)];
        out.push(...e, ...g, ...f, ...e, ...h, ...g);
      }
      // edges
      for (const u of [-1, 1]) {
        const [a, b, c, d] = [p(u, j + 1, 0), p(u, j, 0), p(u, j, 0.07), p(u, j + 1, 0.07)];
        if (u < 0) out.push(...a, ...b, ...c, ...a, ...c, ...d);
        else out.push(...a, ...c, ...b, ...a, ...d, ...c);
      }
    }
  }
  return out;
}

export const laternenqualle: ModelRecipe = {
  archetype: 'floater',
  proportions: { hipY: 1.52, chestY: 1.6, neckY: 1.7, headY: 1.75, shoulderW: 0.1, shoulderY: 1.6, upperArm: 0.1, foreArm: 0.1, tailSeg: 0.2 },
  palette: { ...VR_PALETTE, base: 0xc9c7a8, accent: VM.sunglass },
  scale: 1.05,
  glow: 1.25,
  height: 2.1,
  shadowRadius: 0.5,
  anim: { set: 'vr_qualle', hover: 0.12, bob: 0.16, walkSpeed: 1, runSpeed: 3, lean: 12 },
  chains: Array.from({ length: THREADS }, (_, i) => thread(i)),
  parts: [
    // panes of old sunglass around a warm heart: the light stands in the gaps
    { shape: 'tris', bone: 'chest', tris: panes(), color: 'base', mat: 'crystal', gloss: 0.9 },
    { shape: 'lathe', bone: 'chest', profile: [[0.36, -0.02], [0.37, 0.08], [0.31, 0.2], [0.18, 0.28], [0.02, 0.31]], sides: 16, color: 'accent', emissive: 0.55 },
    // crown and rim are bronze: it was cast once, for a ceiling
    { shape: 'lathe', bone: 'chest', profile: [[0.12, 0.34], [0.1, 0.39], [0.04, 0.42], [0.045, 0.47], [0.0, 0.5]], sides: 9, color: VM.bronzeLight, mat: 'metal' },
    // frill under the bell
    tufts('chest', [0, -0.05, 0], 0.36, 0.36, [{ y: 0, n: 16, len: 0.16, droop: 66, w: 0.44 }], { color: VM.verdiLight, mat: 'skin', seed: 2, vary: 0.2 }),
    { shape: 'loft', bone: 'chest', path: [[0, 0.04, 0, 0.12, 0.12], [0, -0.1, 0, 0.09, 0.09], [0, -0.24, 0, 0.05, 0.05]], sides: 8, subdiv: 0, color: 'accent', emissive: 0.9 },
    // stomach arms, frayed
    ...[0, 1, 2, 3].map((i): PartDef => {
      const a = i * 1.57 + 0.6;
      return tine('hips', [[Math.sin(a) * 0.06, 0.0, Math.cos(a) * 0.06], [Math.sin(a) * 0.14, -0.22, Math.cos(a) * 0.14], [Math.sin(a + 0.6) * 0.1, -0.48, Math.cos(a + 0.6) * 0.1]], 0.06, { color: VM.coralLight, mat: 'skin', sides: 5 });
    }),
    ...Array.from({ length: THREADS }, (_, i): PartDef => ({ shape: 'ribbon', bone: '', chain: `faden${i}`, width: 0.062, width2: 0.03, thickness: 0.03, cols: 2, folds: 0, jag: 0, rows: 1, across: i % 2 === 0 ? 'x' : 'z', color: VM.verdiLight, mat: 'skin' })),
    ...Array.from({ length: THREADS }, (_, i): PartDef => ({ shape: 'crystal', bone: `faden${i}_4`, r: 0.03, h: 0.1, sides: 4, pos: [0, -0.24, 0], color: i % 2 === 0 ? 'accent' : VM.verdiLight, emissive: i % 2 === 0 ? 0.8 : 0 })),
    ...[1, 3, 5].map((i): PartDef => ({ shape: 'sphere', bone: `faden${i}_2`, r: 0.032, detail: 0, color: VM.verdi, mat: 'skin' })),
    ...barnacles('chest', [0, 0.05, 0], [0.45, 0.3, 0.45], 4, 6, [60, 160], [10, 40], 0.04),
  ],
  portrait: { yaw: 10, center: 0.7, zoom: 1.0 },
};
