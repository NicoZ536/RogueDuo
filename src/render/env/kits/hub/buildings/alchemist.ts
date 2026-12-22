/**
 * hub_alchemist — cauldron, still, glass. Kräuterküche → Destille → Laboratorium → Transmutationskammer → Großes Werk.
 * The silhouette is copper and glass: a swan-necked still, a conservatory dome, at last the armillary of the Great Work.
 */
import { tine } from '../../../../models/anatomy';
import { place, radial } from '../../../../models/compose';
import { crownParts } from '../../fluesterwald/growth';
import { at, awning, B, beam, block, boards, books, candle, column, flame, flask, herbs, lamp, openBook, pair, rays, RK, roof, rope, wall } from '../../shared/build';
import type { P } from '../../shared/build';
import { footing, sign, site } from './common';

const BREW = 0x6fe8b8;

const cauldron = (x: number, z: number, s: number, lit: boolean): P[] =>
  at(
    [
      ...[0, 1, 2].map((i): P => ({ ...tine(B, [[0.26, 0.3, 0], [0.38, 0.14, 0], [0.42, 0, 0]], 0.045, { color: RK.iron, mat: 'metal', sides: 5, subdiv: 0, tip: 0.03 }), rot: [0, i * 120 + 20, 0] })),
      { shape: 'lathe', bone: B, profile: [[0.02, 0.18], [0.3, 0.26], [0.42, 0.5], [0.36, 0.74], [0.42, 0.8], [0.38, 0.82], [0.32, 0.74]], sides: 18, subdiv: 1, color: 0x3c3a46, mat: 'metal', gloss: 0.5 },
      { shape: 'cyl', bone: B, r: 0.33, h: 0.02, sides: 18, pos: [0, 0.76, 0], color: lit ? BREW : 0x33443f, emissive: lit ? 1 : undefined },
      ...(lit ? [0, 1, 2, 3].map((i): P => ({ shape: 'sphere', bone: B, r: 0.05 + (i % 2) * 0.025, detail: 1, pos: [Math.sin(i * 1.9) * 0.18, 0.79 + (i === 3 ? 0.18 : 0), Math.cos(i * 1.9) * 0.16], color: 0xc9ffe6, emissive: 1 })) : []),
      ...(lit ? [...flame(0, 0.02, 0.04, 0.3, 3), ...flame(0.14, 0.02, -0.05, 0.22, 4)] : []),
      beam([-0.3, 0.06, 0.1], [0.3, 0.06, -0.1], 0.05, 2, { round: true }),
      beam([-0.2, 0.06, -0.2], [0.24, 0.07, 0.2], 0.05, 3, { round: true }),
      beam([0.1, 0.72, 0], [0.4, 1.3, -0.1], 0.02, 6, { round: true, color: RK.woodLight }),
    ],
    [x, 0, z],
    0,
    s,
  );

/** Copper still with a swan neck dripping into a flask. */
const still = (x: number, z: number, s: number): P[] =>
  at(
    [
      block(0.86, 0.42, 0.8, 0, 0, 0, 2410),
      { shape: 'box', bone: B, size: [0.4, 0.24, 0.06], pos: [0, 0.2, 0.4], color: 0xff7a2c, emissive: 1 },
      { shape: 'lathe', bone: B, profile: [[0.3, 0.42], [0.42, 0.62], [0.38, 0.92], [0.2, 1.1], [0.24, 1.2], [0.14, 1.42], [0.09, 1.5]], sides: 20, subdiv: 1, color: RK.copper, mat: 'metal', gloss: 0.8 },
      ...[0.52, 1.13].map((y, i): P => ({ shape: 'torus', bone: B, r: i ? 0.23 : 0.39, tube: 0.024, segs: 20, sides: 5, pos: [0, y, 0], color: RK.gilt, mat: 'metal', gloss: 0.8 })),
      { shape: 'loft', bone: B, path: [[0, 1.46, 0, 0.09], [0.12, 1.72, 0, 0.08], [0.42, 1.76, 0.04, 0.062], [0.76, 1.4, 0.1, 0.045], [0.9, 0.96, 0.12, 0.034]], sides: 9, subdiv: 2, color: RK.copper, mat: 'metal', gloss: 0.8 },
      { shape: 'torus', bone: B, r: 0.09, tube: 0.02, segs: 14, sides: 5, pos: [0.72, 1.45, 0.1], rot: [0, 0, 50], color: RK.gilt, mat: 'metal', gloss: 0.8 },
      block(0.36, 0.5, 0.36, 0.92, 0, 0.12, 2413),
      ...flask(0.92, 0.5, 0.12, 1.35, 0, BREW, 1),
    ],
    [x, 0.06, z],
    0,
    s,
  );

export function alchemist(l: number): P[] {
  if (l === 0) return [...site(2400, RK.green), ...cauldron(0.2, 0.2, 0.9, false), ...at(crownParts({ seed: 5, c: [0, 0.16, 0], r: [0.4, 0.22, 0.3], leaves: 14, size: 0.26 }, 0x7c8a52, 0x3a463a), [-1.1, 0, -0.2])];
  const out: P[] = [...footing(4.0, 3.1, -0.5, 2420, l >= 4 ? 1 : l * 0.2)];
  // the kitchen: cauldron in front, counter with flasks, herbs on the line
  out.push(...cauldron(l >= 2 ? 0.85 : 0.3, 0.55, l >= 2 ? 0.86 : 1.05, true));
  out.push(...boards(5, 0.17, 0.06, 1.6, [-1.05, 0.86, -0.2], [0, 90, 0], 3), beam([-1.75, 0, 0.1], [-1.75, 0.84, 0.1], 0.05, 1), beam([-0.35, 0, 0.1], [-0.35, 0.84, 0.1], 0.05, 2), beam([-1.75, 0, -0.5], [-1.75, 0.84, -0.5], 0.05, 3), beam([-0.35, 0, -0.5], [-0.35, 0.84, -0.5], 0.05, 4));
  out.push(...flask(-1.62, 0.89, -0.1, 0.95, 0, BREW, 1), ...flask(-1.36, 0.89, 0.06, 0.8, 1, 0x9c3f45), ...flask(-1.4, 0.89, -0.36, 1.05, 2, 0x8f7ac0), ...flask(-1.12, 0.89, -0.3, 0.85, 1, 0x3f7f86), ...openBook([-0.74, 0.9, -0.12], [0, -12, 0], 0.9), ...candle(-0.44, 0.89, -0.36, 0.16));
  if (l === 1) {
    out.push(beam([-1.95, 0, -1.6], [-1.9, 2.3, -1.6], 0.05, 5, { round: true }), beam([1.7, 0, -1.6], [1.74, 2.24, -1.6], 0.05, 6, { round: true }), beam([-1.98, 0, -0.3], [-1.96, 1.8, -0.3], 0.045, 7, { round: true }), beam([1.74, 0, -0.5], [1.8, 1.78, -0.5], 0.045, 8, { round: true }), ...awning(-0.1, 3.8, 2.3, -1.6, 1.8, -0.45, RK.green, 1, 0.28));
    for (let i = 0; i < 5; i++) out.push(...herbs([-1.5 + i * 0.68, 1.72, -0.36], i));
  }
  if (l >= 2) {
    out.push(...still(1.15, -0.75, l >= 3 ? 1.12 : 1));
    // back wall with shelves
    out.push(...wall(-2.0, l >= 4 ? 2.0 : 0.5, -1.8, 0.06, l >= 3 ? [6, 6] : [4, 5, 3], { seed: 2440, thick: 0.4, clean: l >= 4 }));
    out.push(beam([-1.95, 0.06, -0.72], [-1.95, 2.14, -0.72], 0.062, 11), beam([0.28, 0.06, -0.9], [0.28, 2.14, -0.9], 0.062, 12), beam([-2.12, 2.16, -0.76], [0.46, 2.16, -0.86], 0.066, 13));
    out.push(...roof(2.7, 1.35, 0.5, [-0.84, 2.7, -2.0], 0, { seed: 2450, rows: 3, color: l >= 3 ? 0x475c50 : 0x5c4638, mat: l >= 3 ? 'stone' : 'wood', holes: l === 2 ? 0.1 : 0 }));
    for (let i = 0; i < 4; i++) out.push(...herbs([-1.7 + i * 0.5, 2.1, -0.72], i + 2));
    out.push(...lamp([0.28, 2.08, -0.78], 0.9));
  }
  if (l >= 3) {
    // conservatory dome: glass segments between gilt ribs, plants inside
    const g: P[] = [{ shape: 'cyl', bone: B, r: 0.8, r2: 0.78, h: 0.4, sides: 12, pos: [0, 0.2, 0], color: RK.stoneLight, mat: 'stone', gloss: 0.055, smooth: 20 }, ...crownParts({ seed: 9, c: [0, 0.66, 0], r: [0.48, 0.4, 0.48], leaves: 26, size: 0.34 }, 0x6f9a64, 0x35503f), { shape: 'sphere', bone: B, r: 0.05, detail: 0, pos: [0.3, 0.86, 0.36], color: BREW, emissive: 1 }, { shape: 'sphere', bone: B, r: 0.05, detail: 0, pos: [-0.26, 1.0, 0.3], color: BREW, emissive: 1 }];
    for (let i = 0; i < 8; i++) g.push({ shape: 'loft', bone: B, path: [[0, 0.4, 0.76, 0.024], [0, 0.94, 0.7, 0.024], [0, 1.36, 0.42, 0.024], [0, 1.52, 0.04, 0.02]], sides: 4, subdiv: 1, capStart: 'none', rot: [0, i * 45, 0], color: RK.gilt, mat: 'metal', gloss: 0.8 });
    g.push({ shape: 'torus', bone: B, r: 0.735, tube: 0.02, segs: 24, sides: 4, pos: [0, 0.82, 0], color: RK.gilt, mat: 'metal', gloss: 0.8 }, { shape: 'crystal', bone: B, r: 0.06, h: 0.3, sides: 6, pos: [0, 1.66, 0], color: RK.gilt, mat: 'metal', gloss: 0.8 });
    out.push(...at(g, l >= 4 ? [-1.25, 2.55, -1.75] : [-1.3, 2.55, -1.75], 10, 0.9));
    out.push(...sign(-1.98, 2.5, -0.5, [{ shape: 'lathe', bone: B, profile: [[0.02, -0.16], [0.12, -0.1], [0.1, 0.02], [0.03, 0.08], [0.03, 0.18]], sides: 10, scale: [1, 1, 0.4], pos: [0, 0, 0.04], color: BREW, emissive: 1 }], 1));
  }
  if (l >= 4) {
    // transmutation tower: round, slate cone, pipes of copper
    const tx = 1.25;
    const tz = -1.75;
    out.push({ shape: 'lathe', bone: B, profile: [[0.86, 1.9], [0.8, 2.2], [0.76, 3.5], [0.9, 3.66], [0.9, 3.76]], sides: 20, pos: [tx, 0, tz], color: RK.stone, mat: 'stone', gloss: 0.055, smooth: 40 });
    for (let c = 0; c < 4; c++) for (let i = 0; i < 6; i++) if ((c * 5 + i * 3) % 4 > 0) out.push(...place(place([block(0.5, 0.34, 0.16, 0, 2.1 + c * 0.38, 0.72, 2470 + c * 7 + i)], { bone: B, rot: [0, -90 + i * 36 + (c % 2) * 18, 0] }), { bone: B, pos: [tx, 0, tz] }));
    out.push(...at([{ shape: 'extrude', bone: B, outline: [[-0.17, 0], [0.17, 0], [0.17, 0.44], [0, 0.66], [-0.17, 0.44]], depth: 0.08, color: BREW, emissive: 1, smooth: 0 }], [tx, 2.6, tz + 0.8]));
    if (l === 4) for (let k = 0; k < 3; k++) out.push({ shape: 'lathe', bone: B, profile: [[1.04 - k * 0.32, 3.74 + k * 0.5], [0.72 - k * 0.32, 4.36 + k * 0.5]], sides: 24, lobes: 12, lobeDepth: 0.03, pos: [tx, 0, tz], color: k % 2 ? 0x46594e : 0x475c50, mat: 'stone', gloss: 0.055, smooth: 20 });
    out.push({ shape: 'loft', bone: B, path: [[tx - 0.1, 1.9, -0.85, 0.07], [tx - 0.1, 2.5, -0.82, 0.07], [tx - 0.55, 3.0, -1.1, 0.065], [tx - 0.7, 3.4, -1.5, 0.06]], sides: 8, subdiv: 2, color: RK.copper, mat: 'metal', gloss: 0.8 });
    out.push(...at(books(-0.6, 0.6, 0, 0, 0.3, 91), [-0.8, 1.35, -1.52]));
  }
  if (l >= 5) {
    // the Great Work: an armillary turning around a drop of living light
    const o: P[] = [
      ...pair({ shape: 'loft', bone: B, path: [[0.5, 0, 0, 0.07], [0.86, 0.5, 0, 0.065], [0.9, 1.1, 0, 0.05]], sides: 6, subdiv: 1, color: RK.gilt, mat: 'metal', gloss: 0.8 } as P),
      { shape: 'torus', bone: B, r: 0.86, tube: 0.034, segs: 34, sides: 5, pos: [0, 1.1, 0], rot: [90, 0, 0], color: RK.gilt, mat: 'metal', gloss: 0.8 },
      { shape: 'torus', bone: B, r: 0.7, tube: 0.03, segs: 30, sides: 5, pos: [0, 1.1, 0], rot: [38, 0, 24], color: RK.copper, mat: 'metal', gloss: 0.8 },
      { shape: 'torus', bone: B, r: 0.54, tube: 0.024, segs: 28, sides: 5, pos: [0, 1.1, 0], rot: [64, 0, -40], color: BREW, emissive: 1 },
      { shape: 'sphere', bone: B, r: 0.27, detail: 2, pos: [0, 1.1, 0], color: 0xd6ffec, emissive: 1 },
      ...rays(12, 0.34, 0.5, 0.03, [0, 1.1, 0.02], { color: BREW, emissive: 1, depth: 0.02 }),
      ...radial({ shape: 'crystal', bone: B, r: 0.05, h: 0.13, sides: 5, color: RK.gold, emissive: 1 }, 3, 0.86, { y: 1.1 }),
    ];
    out.push(...at(o, [1.25, 3.74, -1.75], 0, 1.05), ...column(1.9, 0.16, -1.95, 0.9, 0, false, true), ...flask(-1.95, 2.24, 0.9, 1.2, 0, BREW, 1));
  }
  out.push(rope([-1.9, 2.1, -0.7], [0.28, 2.1, -0.86], 0.1, 0.012));
  return out;
}
