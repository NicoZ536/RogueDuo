/**
 * hub_trophy — a hall front for the memory of great deeds. Leere Halle → Chronik → Kopfgeldbrett → Ruhmeshalle → Halle
 * der Ewigkeit. The silhouette is a pediment on columns; niches and walls fill with what the players bring home.
 */
import { tine } from '../../../../models/anatomy';
import { radial } from '../../../../models/compose';
import { hash } from '../../fluesterwald/growth';
import { arms, at, B, beam, block, boards, brazier, candle, column, crateBox, flame, hanging, lamp, openBook, pair, rays, RK, roof, rubble, skull, sun, wall } from '../../shared/build';
import type { P } from '../../shared/build';
import { footing, scaffold, site } from './common';

/** Bounty board with nailed notes under a little roof. */
const board = (x: number, z: number, yaw: number): P[] => {
  const p: P[] = [beam([-0.62, 0, 0], [-0.62, 1.86, 0], 0.055, 1), beam([0.62, 0, 0], [0.62, 1.86, 0], 0.055, 2), ...boards(5, 0.22, 0.05, 1.2, [0, 1.14, 0], [90, 0, 90], 5), ...at(boards(4, 0.36, 0.045, 0.42, [0, 0, 0.16], [26, 0, 0], 8, RK.red), [0, 1.98, -0.04])];
  for (let i = 0; i < 7; i++) p.push({ shape: 'box', bone: B, size: [0.17 + hash(i) * 0.08, 0.2 + hash(i + 3) * 0.1, 0.012], pos: [-0.42 + (i % 4) * 0.28, 1.38 - Math.floor(i / 4) * 0.42 + (hash(i + 5) - 0.5) * 0.1, 0.04], rot: [0, 0, (hash(i + 7) - 0.5) * 18], color: RK.paper, shade: 0.86 + hash(i + 9) * 0.2, mat: 'cloth' }, { shape: 'sphere', bone: B, r: 0.018, detail: 0, pos: [-0.42 + (i % 4) * 0.28, 1.46 - Math.floor(i / 4) * 0.42, 0.055], color: RK.red, mat: 'metal' });
  return at(p, [x, 0.05, z], yaw);
};
const chronicle = (x: number, z: number): P[] =>
  at([...boards(4, 0.17, 0.06, 1.0, [0, 0.8, 0], [0, 90, 0], 4), beam([-0.42, 0, -0.2], [-0.42, 0.78, -0.2], 0.045, 1), beam([0.42, 0, -0.2], [0.42, 0.78, -0.2], 0.045, 2), beam([-0.42, 0, 0.2], [-0.42, 0.78, 0.2], 0.045, 3), beam([0.42, 0, 0.2], [0.42, 0.78, 0.2], 0.045, 4), ...openBook([-0.05, 0.84, 0.03], [0, 8, 0], 1.25), ...candle(0.38, 0.83, -0.16, 0.2), ...candle(-0.4, 0.83, -0.2, 0.12), { shape: 'loft', bone: B, path: [[0.26, 0.86, 0.12, 0.008], [0.34, 1.02, 0.1, 0.02, 0.05], [0.4, 1.14, 0.06, 0.004]], sides: 5, color: 0x8fc7e8, mat: 'fur' }], [x, 0.06, z], -10);

export function trophy(l: number): P[] {
  if (l === 0) return [...site(3200, RK.red), block(0.7, 0.5, 0.7, 0.1, 0, 0.05, 3205, { rot: [0, 12, 0] }), block(0.46, 0.34, 0.46, 0.12, 0.5, 0.05, 3206), ...crateBox(-0.9, 0.35, 0.46, 30)];
  const clean = l >= 4;
  const out: P[] = [...footing(4.2, 2.9, -0.6, 3210, clean ? 1 : l * 0.22), ...chronicle(-0.75, 0.72)];
  const z = -0.75;
  const h = l >= 4 ? 3.0 : l >= 3 ? 2.7 : 2.3;
  if (l === 1) {
    out.push(...wall(-1.9, 1.9, -1.75, 0.06, [4, 3, 2, 3, 4], { seed: 3220 }), ...column(1.5, 0.22, -1.5, z, 0.06, true), ...column(0.7, 0.22, 1.45, z, 0.06, true), ...rubble(5, 0.6, 1.3, 3230, 40, 120), ...skull([0.2, 0.95, -1.44], [12, 0, 0], 0.8), ...at([block(0.5, 0.7, 0.4, 0, 0, 0, 3235)], [0.2, 0.06, -1.42]), ...lamp([-1.45, 1.9, -1.4], 1), beam([-1.45, 0, -1.55], [-1.45, 2.0, -1.45], 0.04, 5, { round: true }));
    return out;
  }
  // hall: back wall with niches, columns, pediment
  out.push(...wall(-1.95, 1.95, -1.8, 0.06, [Math.round(h / 0.36), Math.round(h / 0.36)], { seed: 3240, thick: 0.4, clean }));
  const xs = l >= 4 ? [-1.8, -0.62, 0.62, 1.8] : [-1.75, 1.75];
  for (const x of xs) out.push(...column(h - 0.35, 0.2, x, z, 0.06, false, clean));
  if (l === 2) {
    out.push(beam([-2.0, h + 0.14, z], [2.0, h + 0.14, z], 0.1, 6), ...roof(4.3, 1.3, 0.42, [0, h + 0.75, -2.05], 0, { seed: 3250, rows: 3, color: 0x7a5f48, mat: 'wood', holes: 0.1 }), ...scaffold(1.95, 0.1, 1.7, 0.8));
  } else {
    out.push(...wall(-2.1, 2.1, z, h + 0.02, [1, 1], { seed: 3260, course: 0.3, thick: 0.56, bond: 0.84, clean }));
    // pediment: stepped stones between two raking cornices
    for (let c = 0; c < 3; c++) out.push(...wall(-1.6 + c * 0.5, 1.6 - c * 0.5, z, h + 0.32 + c * 0.3, [1, 1], { seed: 3270 + c * 7, course: 0.3, thick: 0.34, bond: 0.7, clean }));
    out.push(...pair(beam([2.3, h + 0.3, z + 0.03], [0, h + 1.5, z + 0.03], 0.11, 4, { color: RK.stoneLight, mat: 'stone' })), ...sun(0.29, [0, h + 0.72, z + 0.24], [90, 0, 0], RK.corona, 1), ...rays(11, 0.38, 0.62, 0.045, [0, h + 0.72, z + 0.2], { a0: -90, arc: 180 }));
    for (const s of [-1, 1]) out.push(...roof(1.2, 2.3, 1.22, [0, h + 1.52, -1.42], s * 90, { seed: 3280 + s, rows: 5, color: 0x6d4450, w: 0.4 }));
  }
  // trophies on the wall
  out.push(...skull([0, 1.95, -1.4], [10, 0, 0], l >= 4 ? 1.35 : 1.15, 1.2), ...arms('shield', [-1.1, 1.55, -1.5], [0, 0, 0], 0.9), ...arms('sword', [1.32, 1.2, -1.5], [0, 0, 24], 0.95), ...arms('axe', [0.88, 1.2, -1.5], [0, 0, -24], 0.95));
  out.push(...board(1.35, 0.6, -14));
  for (const [i, x] of (l >= 3 ? [-0.75, 0, 0.8] : [0]).entries()) out.push(...at([block(0.5, 0.62, 0.42, 0, 0, 0, 3300 + i, { clean }), block(0.6, 0.1, 0.5, 0, 0.62, 0, 3310 + i, { clean, tone: RK.stoneLight }), ...(i === 0 ? [{ shape: 'lathe', bone: B, profile: [[0.12, 0], [0.05, 0.08], [0.05, 0.16], [0.16, 0.3], [0.17, 0.4], [0.14, 0.38], [0.02, 0.2]], sides: 12, pos: [0, 0.72, 0], color: RK.gilt, mat: 'metal', gloss: 0.9 } as P] : i === 1 ? [{ shape: 'crystal', bone: B, r: 0.12, h: 0.42, sides: 6, pos: [0, 0.96, 0], rot: [0, 0, 6], color: 0xb35a3a, mat: 'crystal', gloss: 0.9 } as P] : [...radial({ shape: 'crystal', bone: B, r: 0.03, h: 0.2, sides: 4, color: RK.gilt, mat: 'metal', gloss: 0.8 } as P, 7, 0.14, { y: 0.86 }), { shape: 'torus', bone: B, r: 0.14, tube: 0.03, segs: 14, sides: 5, pos: [0, 0.76, 0], color: RK.gilt, mat: 'metal', gloss: 0.8 } as P])], [x, 0.06, -1.28]));
  if (l >= 3) out.push(...hanging(0.5, 1.5, RK.red, [-1.75, h - 0.3, z + 0.32], { seed: 3, torn: 0.15 }), ...hanging(0.5, 1.5, RK.red, [1.75, h - 0.3, z + 0.32], { seed: 9, torn: 0.15 }), ...lamp([0, h - 0.0, z + 0.1], 1.15));
  if (l >= 4) out.push(...brazier(-2.05, 0.35, 0.8, 0.9), ...pair({ ...tine(B, [[2.2, h + 0.4, z], [2.5, h + 0.9, z], [2.44, h + 1.4, z], [2.2, h + 1.7, z]], 0.1, { color: RK.gilt, mat: 'metal', sides: 6, subdiv: 1 }), gloss: 0.8 } as P));
  if (l >= 5) {
    // eternal flame on the ridge, gilt statues of the bound pair
    out.push(...at([{ shape: 'lathe', bone: B, profile: [[0.26, 0], [0.12, 0.14], [0.14, 0.3], [0.44, 0.52], [0.48, 0.6], [0.4, 0.56], [0.02, 0.46]], sides: 16, color: RK.gilt, mat: 'metal', gloss: 0.8 } as P, ...flame(0, 0.5, 0, 1.15, 3, 0xffb347, 0xfff0c8), ...at(flame(0, 0, 0, 0.7, 6, 0xffb347, 0xfff0c8), [0.2, 0.48, 0.1])], [0, h + 1.52, z - 0.1]));
    for (const s of [-1, 1]) out.push(...at([block(0.56, 0.5, 0.5, 0, 0, 0, 3330 + s, { clean: true }), { shape: 'lathe', bone: B, profile: [[0.22, 0.5], [0.17, 0.8], [0.13, 1.2], [0.18, 1.44], [0.07, 1.56]], sides: 18, lobes: 6, lobeDepth: 0.1, color: RK.gilt, mat: 'metal', gloss: 0.7 } as P, { shape: 'sphere', bone: B, r: 0.1, detail: 1, squash: [0.9, 1.15, 0.95], pos: [0, 1.68, 0.01], color: RK.gilt, mat: 'metal', gloss: 0.7 } as P, ...arms('sword', [0, 1.36, 0.2], [180, 0, 0], 0.85)], [s * 2.15, 0, -0.1], -s * 12));
  }
  return out;
}
