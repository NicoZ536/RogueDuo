/**
 * hub_training — a ring to fight in, under its gate. Strohpuppen → Übungsplatz → Kampfgrube → Arena → Halle der Echos.
 * The silhouette is the horned gate; the ring in front fills with sand, posts, tiers and finally mirrored echoes.
 */
import { tine } from '../../../../models/anatomy';
import { place, radial } from '../../../../models/compose';
import { hash } from '../../fluesterwald/growth';
import { arms, at, B, barrel, beam, block, boards, brazier, hanging, lamp, pair, RK, rope, rubble, sheet, skull, sun, voussoirs, wall } from '../../shared/build';
import type { P } from '../../shared/build';
import { site } from './common';

/** Straw puppet on a post: sack head with a painted ring, crossbar arms, a battered shield. */
export const puppet = (x: number, z: number, yaw: number, seed: number, rich = false): P[] =>
  at(
    [
      beam([0, 0, 0], [0.03, 1.72, 0.02], 0.05, seed),
      beam([-0.56, 1.26, 0.03], [0.56, 1.2, 0.03], 0.038, seed + 1, { round: true }),
      { shape: 'lathe', bone: B, profile: [[0.06, 0.54], [0.2, 0.68], [0.24, 0.98], [0.27, 1.28], [0.12, 1.42]], sides: 12, subdiv: 1, lobes: 5, lobeDepth: 0.06, noise: [0.03, 6, seed], squash: [1, 0.8], color: RK.straw, mat: 'fur' },
      ...[0.78, 1.1].map((y): P => ({ shape: 'torus', bone: B, r: 0.235, tube: 0.022, segs: 14, sides: 4, pos: [0, y, 0], scale: [1, 1, 0.82], color: RK.rope, mat: 'cloth' })),
      { shape: 'sphere', bone: B, r: 0.17, detail: 1, squash: [0.95, 1.1, 0.95], pos: [0.02, 1.6, 0.02], noise: [0.02, 7, seed], color: RK.canvas, mat: 'cloth' },
      { shape: 'torus', bone: B, r: 0.08, tube: 0.014, segs: 12, sides: 3, pos: [0.02, 1.6, 0.18], rot: [84, 0, 0], color: RK.red, mat: 'cloth' },
      ...[-0.56, 0.56].map((ax): P => ({ shape: 'cone', bone: B, r: 0.1, h: 0.26, sides: 7, pos: [ax * 1.36, 1.24, 0.03], rot: [0, 0, ax > 0 ? 90 : -90], color: RK.hay, mat: 'fur' })),
      ...(rich ? at(arms('shield', [0, 0, 0], [0, 0, 0], 0.62), [0.44, 1.1, 0.16]) : []),
    ],
    [x, 0, z],
    yaw,
  );

const rack = (x: number, z: number, yaw: number, n: number): P[] =>
  at([beam([-0.6, 0, 0], [-0.6, 1.0, -0.16], 0.045, 1), beam([0.6, 0, 0], [0.6, 1.0, -0.16], 0.045, 2), beam([-0.7, 0.92, -0.13], [0.7, 0.92, -0.13], 0.036, 3), beam([-0.7, 0.3, 0.0], [0.7, 0.3, 0.0], 0.036, 4), ...Array.from({ length: n }, (_q, i) => arms((['sword', 'spear', 'axe', 'sword', 'hammer'] as const)[i % 5]!, [-0.48 + (i * 0.96) / Math.max(1, n - 1), 0.1, 0.1], [-13, 0, (hash(i) - 0.5) * 8], i % 5 === 1 ? 0.9 : 1)).flat()], [x, 0, z], yaw);

export function training(l: number): P[] {
  if (l === 0) return [...site(2900, RK.ochre), ...puppet(0.1, 0.1, 10, 3), ...place(puppet(0, 0, 0, 7), { bone: B, pos: [-0.95, 0.15, -0.5], rot: [74, 60, 0] })];
  const out: P[] = [];
  const cz = -0.35;
  // the ring: sand inside a curb
  out.push({ shape: 'cyl', bone: B, r: 1.72, h: 0.06, sides: 30, pos: [0, 0.01, cz], color: 0xa3906c, mat: 'stone', gloss: 0.055 }, ...[0.6, 1.1].map((r): P => ({ shape: 'torus', bone: B, r, tube: 0.012, segs: 30, sides: 3, pos: [0, 0.042, cz], color: 0x7a6a50, mat: 'stone', gloss: 0.055 })));
  const curb = l >= 3 ? 16 : l === 2 ? 14 : 0;
  for (let i = 0; i < curb; i++) {
    const a = (i / curb) * 360;
    const front = Math.cos((a * Math.PI) / 180);
    if (front > 0.88) continue; // way in
    const tall = l >= 3 && front < 0.1 ? 2 : 1;
    for (let k = 0; k < tall; k++) out.push(...at([block(0.72, 0.34, 0.34, 0, k * 0.34, 1.84, 2910 + i * 3 + k, { clean: l >= 4 })], [0, 0, cz], a));
  }
  if (l <= 2) {
    // posts and ropes
    const n = 8;
    const p = (i: number): [number, number, number] => [Math.sin((i / n) * Math.PI * 2 + 0.39) * 1.8, 0.7 + (i % 3) * 0.05, cz + Math.cos((i / n) * Math.PI * 2 + 0.39) * 1.8];
    for (let i = 0; i < n; i++) {
      const a = p(i);
      out.push(beam([a[0], -0.05, a[2]], [a[0], a[1] + 0.12, a[2]], 0.055, i, { round: true }));
      if (i !== n - 1) out.push(rope(a, p((i + 1) % n), 0.1, 0.022));
    }
  }
  out.push(...puppet(-0.55, cz - 0.55, 14, 5, l >= 2), ...puppet(0.62, cz - 0.7, -16, 9, l >= 3));
  if (l >= 2) out.push(...rack(-1.55, 1.05, 24, l >= 3 ? 5 : 3), ...barrel(1.85, 0.95, 0.6), ...arms('spear', [1.8, 0.2, 0.95], [4, 0, 6], 0.9), ...arms('sword', [1.92, 0.42, 1.0], [8, 0, 190], 0.9));
  else out.push(...rack(-1.75, 0.95, 30, 3));
  // the gate behind the ring
  const gz = -2.0;
  if (l === 1) out.push(beam([-1.0, 0, gz], [-0.94, 2.5, gz], 0.09, 1), beam([1.0, 0, gz], [0.94, 2.46, gz], 0.09, 2), beam([-1.3, 2.3, gz], [1.3, 2.36, gz], 0.08, 3), ...skull([0, 2.5, gz + 0.1], [14, 0, 0], 0.95, 1), ...hanging(0.6, 1.1, RK.ochre, [-0.48, 2.24, gz + 0.1], { seed: 3, torn: 0.4 }));
  else {
    const h = l >= 4 ? 7 : 5;
    const top = 0.06 + h * 0.36;
    for (const s of [-1, 1]) out.push(...wall(s * 1.25 - 0.4, s * 1.25 + 0.4, gz, 0, [h, h], { seed: 2950 + s * 11, thick: 0.62, bond: 0.7, clean: l >= 4 }), block(1.0, 0.16, 0.84, s * 1.25, top, gz, 2960 + s, { tone: RK.stoneDark, clean: l >= 4 }));
    out.push(...voussoirs(0, top - 0.22, gz, 1.02, 9, { a0: 8, a1: 172, size: [0.34, 0.4, 0.54], key: true, seed: 2970, clean: l >= 4 }), ...skull([0, top + 1.12, gz + 0.3], [18, 0, 0], l >= 4 ? 1.35 : 1.1, 1.15), ...hanging(0.62, 1.4, RK.ochre, [-1.25, top - 0.1, gz + 0.38], { seed: 5, torn: 0.2 }), ...hanging(0.62, 1.4, RK.ochre, [1.25, top - 0.1, gz + 0.38], { seed: 8, torn: 0.2 }));
    out.push({ shape: 'box', bone: B, size: [1.7, top - 0.1, 0.06], pos: [0, top / 2, gz - 0.2], color: 0x1a1422, mat: 'stone' });
  }
  if (l === 2) out.push(...rubble(5, 1.9, 2.3, 2980, 100, 170), ...lamp([-0.86, 1.7, gz + 0.36], 1));
  if (l >= 3) out.push(...brazier(-2.05, -1.55, 0.86, 1), ...brazier(2.05, -1.55, 0.86, 1));
  if (l >= 4) {
    // tiers with benches around the back half, horns on the gate
    for (const a of [118, 145, 215, 242]) out.push(...at([block(0.94, 0.5, 0.5, 0, 0.5, 2.24, 3000 + a, { clean: true }), ...boards(2, 0.2, 0.05, 0.9, [0, 1.04, 2.24], [0, 90, 0], a)], [0, 0, cz], a));
    out.push(...pair({ ...tine(B, [[1.2, 2.7, gz], [1.75, 3.2, gz], [1.9, 3.9, gz + 0.1], [1.6, 4.5, gz + 0.24]], 0.16, { color: RK.bone, mat: 'bone', sides: 8, subdiv: 1 }) } as P), ...pair({ shape: 'lathe', bone: B, profile: [[0.17, -0.07], [0.2, 0], [0.16, 0.08]], sides: 10, pos: [1.38, 2.86, gz], rot: [0, 0, -48], color: RK.gilt, mat: 'metal', gloss: 0.8 } as P));
    out.push({ shape: 'torus', bone: B, r: 1.42, tube: 0.026, segs: 36, sides: 4, pos: [0, 0.045, cz], color: RK.gilt, mat: 'metal', gloss: 0.7 }, sheet((u, v) => [-0.8 + u * 0.36, 3.15 - v * 0.8, gz + 0.36 + Math.sin(u * 6) * 0.03], 3, 3, RK.red));
  }
  if (l >= 5) {
    // the echoes: two mirrored figures of light and a floating eclipse over the gate
    for (const s of [-1, 1]) out.push(...at([{ shape: 'extrude', bone: B, outline: [[-0.42, 0], [0.42, 0], [0.42, 1.5], [0.26, 1.88], [0, 2.02], [-0.26, 1.88], [-0.42, 1.5]], depth: 0.05, color: 0x1d2b3c, mat: 'crystal', gloss: 0.9, smooth: 0 }, { shape: 'loft', bone: B, path: [[0.44, 0, 0, 0.05], [0.46, 1.5, 0, 0.05], [0.28, 1.94, 0, 0.05], [0, 2.1, 0, 0.05], [-0.28, 1.94, 0, 0.05], [-0.46, 1.5, 0, 0.05], [-0.44, 0, 0, 0.05]], sides: 6, side: [0, 0, 1], color: RK.gilt, mat: 'metal', gloss: 0.8 }, { shape: 'sphere', bone: B, r: 0.1, detail: 1, pos: [0, 1.5, 0.05], squash: [1, 1.15, 0.4], color: RK.cyan, emissive: 1 }, { shape: 'extrude', bone: B, outline: [[-0.16, 0.3], [0.16, 0.3], [0.13, 0.9], [0.24, 1.26], [0, 1.38], [-0.24, 1.26], [-0.13, 0.9]], depth: 0.07, color: RK.cyan, emissive: 1, smooth: 0 }], [s * 2.02, 0.05, -0.35], s * -62));
    out.push(...place([...sun(0.38, [0, 0, 0], [90, 0, 0], RK.gold, 1), ...radial({ shape: 'crystal', bone: B, r: 0.04, h: 0.3, sides: 4, color: RK.gilt, mat: 'metal', gloss: 0.8 }, 1, 0).flatMap((p) => Array.from({ length: 12 }, (_q, i): P => ({ ...p, pos: [Math.sin(i * 0.5236) * 0.64, Math.cos(i * 0.5236) * 0.64, 0], rot: [0, 0, -i * 30] })))], { bone: B, pos: [0, 5.0, gz + 0.1], rot: [-24, 0, 0] }));
  }
  return out;
}
