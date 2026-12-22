/**
 * hub_smith — hearth, chimney, anvil. Kalte Esse → Glühende Esse → Runenschmiede → Meisterschmiede → Sonnenesse.
 * The silhouette is the chimney: it grows with every level and finally carries a captured sun.
 */
import { tine } from '../../../../models/anatomy';
import { place, radial } from '../../../../models/compose';
import { arms, at, awning, B, barrel, beam, block, boards, flame, glyph, lamp, pair, rays, RK, roof, rope, rubble, wall } from '../../shared/build';
import type { P } from '../../shared/build';
import { footing, sign, site } from './common';

const anvil = (x: number, z: number, runes: boolean): P[] =>
  at(
    [
      { shape: 'loft', bone: B, path: [[0, 0, 0, 0.3], [0.01, 0.24, 0, 0.27], [0, 0.46, 0, 0.29]], sides: 10, capEnd: 'flat', color: RK.wood, mat: 'bark' },
      { shape: 'torus', bone: B, r: 0.285, tube: 0.022, segs: 14, sides: 4, pos: [0, 0.36, 0], color: RK.iron, mat: 'metal' },
      { shape: 'rbox', bone: B, segs: 0, size: [0.36, 0.1, 0.26], pos: [0, 0.51, 0], round: 0.2, color: 0x5d5c69, mat: 'metal', gloss: 0.5 },
      { shape: 'rbox', bone: B, segs: 0, size: [0.2, 0.14, 0.17], pos: [0, 0.62, 0], round: 0.2, color: 0x5d5c69, mat: 'metal', gloss: 0.5 },
      { shape: 'rbox', bone: B, segs: 0, size: [0.54, 0.15, 0.24], pos: [-0.02, 0.76, 0], round: 0.12, color: 0x8d8f9c, mat: 'metal', gloss: 0.8 },
      { ...tine(B, [[0.22, 0.77, 0], [0.38, 0.79, 0], [0.54, 0.83, 0]], 0.085, { color: 0x8d8f9c, mat: 'metal', sides: 8, subdiv: 1, tip: 0.012 }), gloss: 0.8 },
      ...(runes ? [glyph(0, [-0.16, 0.76, 0.125], [0, 0, 0], 0.55, RK.ember), glyph(2, [0.0, 0.76, 0.125], [0, 0, 0], 0.55, RK.ember), glyph(1, [0.15, 0.76, 0.125], [0, 0, 0], 0.55, RK.ember)] : []),
      // glowing blank and the hammer
      { shape: 'box', bone: B, size: [0.42, 0.028, 0.06], pos: [-0.02, 0.85, 0.02], rot: [0, 16, 0], color: 0xffb060, emissive: 1 },
      ...at(arms('hammer', [0, 0, 0], [0, 0, 84], 0.62), [0.16, 0.88, -0.05], 30),
    ],
    [x, 0, z],
    -14,
  );

export function smith(l: number): P[] {
  const out: P[] = [];
  if (l === 0) {
    out.push(...site(2100, RK.ember), ...wall(-1.55, -0.15, -1.3, 0, [2, 3, 1], { seed: 2110 }), ...at(anvil(0, 0, false).slice(0, 6), [0.35, 0, 0.35], 24), { shape: 'cyl', bone: B, r: 0.4, h: 0.05, sides: 14, pos: [-0.85, 0.03, -0.75], color: 0x2a242b, mat: 'stone', gloss: 0.055 });
    return out;
  }
  const hot = l >= 2;
  out.push(...footing(4.1, 3.2, -0.55, 2120, l >= 4 ? 1 : l * 0.22));
  // hearth: masonry box with a burning mouth
  const hx = -0.95;
  const hz = -1.05;
  out.push(...wall(hx - 0.8, hx + 0.8, hz - 0.42, 0.06, [3, 3], { seed: 2130, thick: 0.4, clean: l >= 4 }), ...pair({ ...block(0.36, 0.98, 0.8, 0, 0.06, hz + 0.08, 2140) }).map((p, i): P => ({ ...p, pos: [hx + (i ? 0.66 : -0.66), 0.55, hz + 0.08] })), block(1.76, 0.16, 1.24, hx, 1.02, hz, 2145, { tone: RK.stoneLight }));
  out.push({ shape: 'box', bone: B, size: [0.98, 0.86, 0.1], pos: [hx, 0.55, hz + 0.02], color: 0x20141a, mat: 'stone' }, { shape: 'rbox', bone: B, size: [0.92, 0.2, 0.46], pos: [hx, 0.2, hz + 0.32], noise: [0.05, 8, 2], color: hot ? 0xe8581e : 0x8a2f1c, emissive: 1, smooth: 0 });
  out.push(...flame(hx - 0.12, 0.24, hz + 0.3, hot ? 0.74 : 0.36, 3), ...flame(hx + 0.24, 0.22, hz + 0.34, hot ? 0.52 : 0.22, 8), ...flame(hx - 0.34, 0.22, hz + 0.34, hot ? 0.44 : 0.2, 5));
  // coal bed on the slab
  out.push({ shape: 'sphere', bone: B, r: 0.42, detail: 1, squash: [1.3, 0.28, 0.72], pos: [hx + 0.05, 1.18, hz + 0.22], noise: [0.06, 9, 4], color: hot ? 0xff7a2c : 0x4a3038, emissive: hot ? 1 : undefined, mat: hot ? undefined : 'stone' });
  // hood and chimney
  const top = [0, 1.9, 3.0, 3.5, 4.2, 4.5][l] as number;
  if (l === 1) out.push(...wall(hx - 0.42, hx + 0.42, hz - 0.36, 1.16, [2, 1], { seed: 2150, thick: 0.44 }));
  else {
    out.push(...pair(beam([0.7, 1.18, 0.42], [0.62, 1.7, 0.36], 0.05, 3, { color: RK.iron, mat: 'metal' })).map((p) => place([p], { bone: B, pos: [hx, 0, hz] })[0] as P));
    out.push({ shape: 'loft', bone: B, path: [[hx, 1.62, hz - 0.02, 0.8, 0.62], [hx, 1.78, hz - 0.03, 0.8, 0.62], [hx, 2.36, hz - 0.2, 0.42, 0.36]], sides: 12, power: 6, capStart: 'flat', capEnd: 'flat', color: l >= 3 ? 0x6b5b58 : RK.stoneDark, mat: l >= 3 ? 'metal' : 'stone', gloss: 0.3, smooth: 24 });
    out.push({ shape: 'loft', bone: B, path: [[hx, 1.6, hz - 0.02, 0.84, 0.66], [hx, 1.7, hz - 0.02, 0.84, 0.66]], sides: 12, power: 6, capStart: 'flat', capEnd: 'flat', color: RK.gilt, mat: 'metal', gloss: 0.7, smooth: 24 });
    const n = Math.floor((top - 2.3) / 0.36);
    for (let i = 0; i < n; i++) out.push(...(i % 2 ? [block(0.4, 0.35, 0.72, hx - 0.21, 2.3 + i * 0.36, hz - 0.22, 2160 + i), block(0.4, 0.35, 0.72, hx + 0.21, 2.3 + i * 0.36, hz - 0.22, 2180 + i)] : [block(0.8, 0.35, 0.36, hx, 2.3 + i * 0.36, hz - 0.04, 2200 + i), block(0.8, 0.35, 0.36, hx, 2.3 + i * 0.36, hz - 0.4, 2220 + i)]));
    out.push(block(1.02, 0.16, 0.92, hx, 2.3 + n * 0.36, hz - 0.22, 2240, { tone: RK.stoneDark }), { shape: 'box', bone: B, size: [0.46, 0.03, 0.38], pos: [hx, 2.47 + n * 0.36, hz - 0.22], color: 0xd8501c, emissive: 1 });
  }
  // anvil in front, in the light
  out.push(...anvil(0.42, 0.5, l >= 3));
  // quench tub, tongs, bellows
  out.push(...barrel(-0.55, 0.62, 0.52), { shape: 'cyl', bone: B, r: 0.17, h: 0.02, sides: 12, pos: [-0.55, 0.47, 0.62], color: 0x27394a, mat: 'crystal', gloss: 0.9 });
  out.push(...at([{ shape: 'extrude', bone: B, outline: [[-0.1, 0], [0.1, 0], [0.3, 0.5], [0.24, 0.78], [-0.24, 0.78], [-0.3, 0.5]], depth: 0.26, bevel: 0.05, rot: [-78, 0, 0], color: 0x6b4233, mat: 'leather' }, { shape: 'extrude', bone: B, outline: [[-0.11, -0.04], [0.11, -0.04], [0.33, 0.5], [0.26, 0.84], [-0.26, 0.84], [-0.33, 0.5]], depth: 0.05, pos: [0, 0.16, -0.02], rot: [-84, 0, 0], color: RK.wood, mat: 'wood' }], [-1.95, 0.7, -0.28], 128), beam([-1.95, 0, -0.5], [-1.95, 0.66, -0.46], 0.06, 7));
  // shelter over the bench side
  if (l === 1) {
    out.push(beam([0.3, 0, -1.8], [0.26, 2.2, -1.8], 0.05, 1, { round: true }), beam([1.9, 0, -1.7], [1.94, 2.24, -1.7], 0.05, 2, { round: true }), beam([1.98, 0, -0.2], [2.0, 1.78, -0.2], 0.045, 3, { round: true }), ...awning(1.12, 1.76, 2.2, -1.78, 1.76, -0.3, 0x8d5a42, 3, 0.2));
  } else {
    const y = l >= 4 ? 2.9 : 2.55;
    out.push(...wall(0.0, 2.0, -1.85, 0.06, l >= 4 ? [7, 7] : l === 3 ? [5, 5] : [3, 2], { seed: 2260, thick: 0.38, clean: l >= 4 }));
    out.push(beam([0.12, 0.06, -0.42], [0.12, y - 0.42, -0.42], 0.068, 4), beam([1.98, 0.06, -0.42], [1.98, y - 0.42, -0.42], 0.068, 5), beam([-0.06, y - 0.44, -0.42], [2.16, y - 0.4, -0.42], 0.072, 6));
    if (l < 4) out.push(beam([0.12, 0.06, -1.75], [0.12, y, -1.75], 0.068, 14), beam([1.98, 0.06, -1.75], [1.98, y, -1.75], 0.068, 15));
    out.push(...roof(2.4, 1.86, 0.62, [1.05, y + 0.1, -2.0], 0, { seed: 2280, rows: 4, color: l >= 3 ? RK.slate : 0x7a5f48, mat: l >= 3 ? 'stone' : 'wood', holes: l === 2 ? 0.12 : 0 }));
    out.push(...lamp([1.05, y - 0.46, -0.4], 1.05));
  }
  // work goods
  if (l >= 2) out.push(...boards(4, 0.2, 0.06, 1.3, [1.1, 0.84, -1.3], [0, 90, 0], 7), beam([0.5, 0, -1.3], [0.5, 0.82, -1.3], 0.05, 8), beam([1.7, 0, -1.3], [1.7, 0.82, -1.3], 0.05, 9), ...at(arms('axe', [0, 0, 0], [90, 0, 60], 0.7), [0.9, 0.9, -1.25]), ...at(arms('sword', [0, 0, 0], [90, 0, -70], 0.7), [1.3, 0.9, -1.2]));
  if (l >= 3) {
    // weapon rack at the side
    out.push(beam([1.5, 0, 0.55], [1.5, 0.94, 0.4], 0.04, 21), beam([2.24, 0, 0.35], [2.24, 0.94, 0.2], 0.04, 22), beam([1.4, 0.86, 0.42], [2.34, 0.86, 0.22], 0.036, 23), ...arms('sword', [1.62, 0.2, 0.52], [-10, 0, 176], 1), ...arms('spear', [1.86, 0.05, 0.5], [-12, 0, 3], 0.95), ...arms('axe', [2.12, 0.1, 0.42], [-12, 0, -4], 1));
    out.push(...sign(2.06, 2.5, -0.36, arms('hammer', [0, -0.18, 0.05], [0, 0, 28], 0.42)));
  }
  if (l >= 4) {
    // trip hammer driven by a great cog, second flue
    out.push(...place([{ shape: 'cyl', bone: B, r: 0.62, h: 0.14, sides: 20, rot: [90, 0, 0], color: RK.wood, mat: 'wood' }, { shape: 'torus', bone: B, r: 0.62, tube: 0.05, segs: 22, sides: 5, rot: [90, 0, 0], color: RK.iron, mat: 'metal', gloss: 0.5 }, ...radial({ shape: 'box', bone: B, size: [0.12, 0.14, 0.16], color: RK.iron, mat: 'metal' }, 1, 0).flatMap((p) => Array.from({ length: 12 }, (_q, i): P => ({ ...p, pos: [Math.cos(i * 0.5236) * 0.7, Math.sin(i * 0.5236) * 0.7, 0], rot: [0, 0, i * 30] })))], { bone: B, pos: [-2.0, 1.5, -1.0], rot: [0, 78, 0] }));
    out.push(...at([block(0.5, 0.9, 0.5, 0, 0, 0, 2300, { clean: true }), block(0.44, 0.8, 0.44, 0, 0.9, 0, 2301, { clean: true }), block(0.6, 0.12, 0.6, 0, 1.7, 0, 2302, { tone: RK.stoneDark })], [1.5, 2.6, -1.7]), { shape: 'cyl', bone: B, r: 0.17, h: 0.03, sides: 10, pos: [1.5, 4.44, -1.7], color: 0xd8501c, emissive: 1 });
  }
  if (l >= 5) {
    // the captured sun above the main flue
    const y = 5.85;
    out.push(...pair({ shape: 'loft', bone: B, path: [[0.4, 4.6, 0, 0.09], [0.76, 5.2, 0, 0.085], [0.8, 5.9, 0, 0.07], [0.5, 6.6, 0, 0.012]], sides: 7, subdiv: 1, color: RK.gilt, mat: 'metal', gloss: 0.8 } as P).map((p) => place([p], { bone: B, pos: [hx, 0, hz - 0.2] })[0] as P));
    out.push({ shape: 'sphere', bone: B, r: 0.36, detail: 2, pos: [hx, y, hz - 0.2], color: RK.disc, mat: 'metal', gloss: 0.5 }, { shape: 'torus', bone: B, r: 0.46, tube: 0.05, segs: 30, sides: 6, pos: [hx, y, hz - 0.2], rot: [62, 0, 0], color: 0xffa544, emissive: 1 }, ...place(rays(16, 0.54, 0.92, 0.05, [0, 0, 0], { color: 0xffc978, emissive: 1, depth: 0.03 }), { bone: B, pos: [hx, y, hz - 0.2], rot: [-28, 0, 0] }));
  } else if (l < 3) out.push(...rubble(4, 1.9, 2.3, 2320, 60, 150));
  out.push(rope([0.12, 2.0, -0.44], [1.98, 2.0, -0.44], 0.12, 0.012));
  return out;
}
