/**
 * The Hollow: people who stopped in the middle of a day. Six figures (woman with basket, old man on a stick, child,
 * labourer, widow, baker kneading air) with one thing in common: where the face should be there is smooth skin.
 */
import { FI } from './palette';
import { B, at, box, gown, limb, pair, post, turn } from './pieces';
import type { P } from './pieces';

const CLOTH = [0x7b7068, 0x5f5a72, 0x8a7a5e, 0x665048, 0x4a4356, 0x9a8e80] as const;
const SKIN = 0xd2c6b4;

interface Look { h: number; bend: number; cloth: number; over: number; hat: 'cap' | 'hood' | 'brim' | 'none' | 'scarf'; seed: number }
const LOOKS: readonly Look[] = [
  { h: 1.0, bend: 9, cloth: CLOTH[0], over: 0x5d4a58, hat: 'scarf', seed: 1 },
  { h: 0.97, bend: 24, cloth: CLOTH[1], over: 0x474052, hat: 'brim', seed: 2 },
  { h: 0.68, bend: 6, cloth: CLOTH[2], over: 0x6b5a48, hat: 'cap', seed: 3 },
  { h: 1.05, bend: 12, cloth: CLOTH[3], over: 0x7a6a5a, hat: 'none', seed: 4 },
  { h: 1.0, bend: 14, cloth: CLOTH[4], over: 0x38324a, hat: 'hood', seed: 5 },
  { h: 1.02, bend: 20, cloth: CLOTH[5], over: 0xb6a996, hat: 'cap', seed: 6 },
];

export function citizen(v: number): P[] {
  const l = LOOKS[v % 6] as Look;
  const a = (l.bend * Math.PI) / 180;
  // spine line: everything above the hip leans with it
  const up = (y: number, z = 0): [number, number] => { const d = Math.max(0, y - 0.8); return [Math.min(y, 0.8) + d * Math.cos(a) - z * Math.sin(a) * 0.4, d * Math.sin(a) + z]; };
  const [cy, cz] = up(1.24);
  const [hy, hz] = up(1.53, 0.05);
  const skirt = v === 0 || v === 4;
  const out: P[] = [
    // lower body
    skirt ? { ...gown(1.0, 0.36, l.cloth, 'stone', { sides: 14, lobes: 7, depth: 0.14 }), profile: [[0.36, 0], [0.33, 0.1], [0.24, 0.5], [0.17, 0.86], [0.12, 0.96]] } as P : { shape: 'lathe', bone: B, sides: 12, lobes: 6, lobeDepth: 0.1, profile: [[0.27, 0.34], [0.25, 0.42], [0.2, 0.7], [0.17, 0.92], [0.1, 0.98]], color: l.cloth, mat: 'stone' },
    // trunk bent over the hips
    { shape: 'loft', bone: B, path: [[0, 0.76, 0, 0.17, 0.14], [0, up(1.0)[0], up(1.0)[1], 0.17, 0.14], [0, cy, cz, 0.21, 0.145], [0, up(1.38)[0], up(1.38)[1], 0.12, 0.1], [0, up(1.44)[0], up(1.44)[1], 0.06, 0.06]], sides: 9, subdiv: 1, color: l.over, mat: 'stone' },
    box([0.36, 0.05, 0.3], [0, 0.86, 0.01], FI.woodDark, 'leather'),
    // head: an egg, nothing on it
    { shape: 'sphere', bone: B, r: 0.125, detail: 2, squash: [0.86, 1.16, 0.96], pos: [0, hy + 0.03, hz + 0.02], rot: [l.bend + 14, 0, 0], color: SKIN, mat: 'skin', smooth: 80 },
  ];
  if (!skirt) out.push(...pair(limb([[0.1, 0.5, 0, 0.085], [0.11, 0.26, 0.015, 0.07], [0.11, 0.05, 0, 0.055]], FI.woodDark, 'cloth', 6)), ...pair({ shape: 'rbox', bone: B, segs: 0, size: [0.12, 0.1, 0.26], round: 0.4, pos: [0.12, 0.05, 0.05], color: 0x3a2e30, mat: 'leather' }));
  const hat = l.hat;
  if (hat === 'scarf' || hat === 'hood') out.push({ shape: 'shell', bone: B, r: [0.155, 0.19, 0.17], az: [52, 308], pol: [0, 150], thickness: 0.025, segs: [8, 4], pos: [0, hy + 0.04, hz], rot: [l.bend, 0, 0], color: l.over, mat: 'stone', shade: 1.1 });
  if (hat === 'brim') out.push(turn([[0.25, 0], [0.26, 0.02], [0.13, 0.035], [0.12, 0.14], [0, 0.16]], [0, hy + 0.09, hz], 0x4a4048, 'leather', 12, { rot: [l.bend, 0, 4] }));
  if (hat === 'cap') out.push(turn([[0.125, -0.02], [0.14, 0.04], [0.1, 0.12], [0, 0.13]], [0, hy + 0.08, hz], v === 5 ? 0xd9d0c0 : 0x5a4a3a, 'cloth', 10, { rot: [l.bend - 6, 0, 6] }));
  if (hat === 'none') out.push({ shape: 'shell', bone: B, r: [0.12, 0.15, 0.135], az: [80, 280], pol: [0, 120], thickness: 0.02, segs: [7, 3], pos: [0, hy + 0.05, hz], rot: [l.bend, 0, 0], color: 0x3c332f, mat: 'fur' });
  // arms: hanging, or still at the last gesture
  const [sy, sz] = up(1.33);
  const arm = (s: number, pts: [number, number, number][]): void => {
    out.push(limb([[s * 0.19, sy, sz, 0.07], ...pts.slice(0, -1).map((p): [number, number, number, number] => [p[0], p[1], p[2], 0.056]), [...pts[pts.length - 1]!, 0.044]], l.over, 'stone', 6));
    const e = pts[pts.length - 1]!;
    out.push({ shape: 'sphere', bone: B, r: 0.05, detail: 0, squash: [0.8, 1.3, 0.9], pos: [e[0], e[1] - 0.045, e[2] + 0.01], color: SKIN, mat: 'skin' });
  };
  if (v === 5) {
    // hands in a dough that is not there, apron floured
    arm(1, [[0.27, sy - 0.24, sz + 0.12], [0.1, sy - 0.34, sz + 0.34]]);
    arm(-1, [[-0.27, sy - 0.24, sz + 0.12], [-0.09, sy - 0.4, sz + 0.3]]);
    out.push({ shape: 'loft', bone: B, path: [[0, cy - 0.02, cz + 0.14, 0.13, 0.012], [0, 0.9, 0.17, 0.17, 0.012], [0, 0.42, 0.24, 0.19, 0.012]], sides: 6, subdiv: 0, color: 0xc9bfae, mat: 'cloth' });
  } else if (v === 1) {
    arm(1, [[0.25, sy - 0.26, sz + 0.02], [0.24, sy - 0.48, sz + 0.12]]);
    arm(-1, [[-0.27, sy - 0.24, sz + 0.1], [-0.24, sy - 0.32, sz + 0.32]]);
    out.push(post([-0.24, 0, sz + 0.4], [-0.24, sy - 0.24, sz + 0.34], 0.022, 3, FI.woodLight));
  } else if (v === 2) {
    // the child holds up a hand to somebody who is not there any more
    arm(1, [[0.26, sy - 0.05, sz + 0.02], [0.32, sy + 0.24, sz + 0.06]]);
    arm(-1, [[-0.23, sy - 0.28, sz], [-0.21, sy - 0.52, sz + 0.05]]);
    out.push(...at([{ shape: 'sphere', bone: B, r: 0.07, detail: 0, color: 0x8a6a5a, mat: 'cloth' }, { shape: 'sphere', bone: B, r: 0.05, detail: 0, pos: [0, 0.09, 0], color: SKIN, mat: 'cloth' }], [-0.2, sy - 0.66, sz + 0.07]));
  } else {
    arm(1, [[0.25, sy - 0.28, sz + 0.02], [0.22, sy - 0.54, sz + 0.09]]);
    arm(-1, [[-0.25, sy - 0.26, sz + 0.05], [-0.2, sy - 0.46, sz + 0.2]]);
  }
  if (v === 0) out.push(turn([[0.1, 0], [0.16, 0.14], [0.17, 0.17], [0.13, 0.15], [0, 0.05]], [-0.22, sy - 0.76, sz + 0.22], FI.woodLight, 'wood', 10, { lobes: 10, lobeDepth: 0.06 }), { shape: 'torus', bone: B, r: 0.13, tube: 0.014, segs: 10, sides: 3, pos: [-0.22, sy - 0.6, sz + 0.22], rot: [90, 0, 0], color: FI.woodLight, mat: 'wood' });
  if (v === 4) out.push({ shape: 'loft', bone: B, path: [[0, up(1.36)[0], up(1.36)[1] - 0.05, 0.24, 0.17], [0, 1.0, -0.03, 0.26, 0.19], [0, 0.55, -0.04, 0.3, 0.24]], sides: 10, subdiv: 1, capStart: 'none', capEnd: 'none', color: l.over, mat: 'stone' });
  if (v === 3) out.push({ shape: 'loft', bone: B, path: [[0.17, sy + 0.05, sz - 0.02, 0.03, 0.03], [0, cy, cz + 0.155, 0.03, 0.02], [-0.16, 0.92, 0.1, 0.03, 0.02]], sides: 4, subdiv: 0, color: FI.woodDark, mat: 'leather' });
  if (l.h === 1) return out;
  return at(out, [0, 0, 0], 0, l.h);
}
