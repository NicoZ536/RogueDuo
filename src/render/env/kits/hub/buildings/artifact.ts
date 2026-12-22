/**
 * hub_artifact — pedestals and a growing rotunda. Studierstube → Reliktwerkstatt → Resonanzkammer → Siegelarchiv →
 * Kammer der Krone. Round where every other house is square; the crown of the dome finally closes around an eclipse.
 */
import { tine } from '../../../../models/anatomy';
import { place, radial } from '../../../../models/compose';
import { at, awning, B, beam, block, boards, candle, chain, column, crateBox, glyph, lamp, openBook, pair, rays, RK, rubble, skull, sun } from '../../shared/build';
import type { P } from '../../shared/build';
import { site } from './common';

const relic = (kind: number, y: number): P[] =>
  kind === 0
    ? [{ shape: 'sphere', bone: B, r: 0.13, detail: 2, pos: [0, y + 0.18, 0], color: RK.disc, mat: 'crystal', gloss: 0.9 }, { shape: 'torus', bone: B, r: 0.19, tube: 0.018, segs: 22, sides: 4, pos: [0, y + 0.18, 0], rot: [66, 0, 12], color: RK.gold, emissive: 1 }]
    : kind === 1
      ? [{ shape: 'crystal', bone: B, r: 0.11, h: 0.42, sides: 6, mid: 0.36, pos: [0, y + 0.26, 0], rot: [0, 0, 8], color: RK.cyan, emissive: 1 }]
      : kind === 2
        ? skull([0, y + 0.2, 0], [6, 14, 0], 0.62, 0.7)
        : [{ shape: 'lathe', bone: B, profile: [[0.13, 0], [0.15, 0.05], [0.14, 0.1]], sides: 14, pos: [0, y + 0.02, 0], color: RK.gilt, mat: 'metal', gloss: 0.8 }, ...radial({ shape: 'crystal', bone: B, r: 0.03, h: 0.2, sides: 4, color: RK.gilt, mat: 'metal', gloss: 0.8 }, 7, 0.14, { y: y + 0.17 })];
const pedestal = (x: number, z: number, h: number, kind: number, s = 1): P[] =>
  at([block(0.5, 0.12, 0.5, 0, 0, 0, 2500 + kind, { tone: RK.stoneDark }), { shape: 'lathe', bone: B, profile: [[0.2, 0.12], [0.13, 0.22], [0.12, h - 0.16], [0.22, h - 0.03], [0.22, h]], sides: 12, color: RK.stoneLight, mat: 'stone', gloss: 0.055 }, ...relic(kind, h)], [x, 0.08, z], 0, s);

export function artifact(l: number): P[] {
  if (l === 0) return [...site(2510, RK.plum), ...crateBox(0.45, 0.25, 0.7, 18), ...crateBox(-0.35, 0.35, 0.5, -12), ...at(relic(0, 0), [0.45, 0.72, 0.25]), ...crateBox(0.9, -0.5, 0.56, 40)];
  const out: P[] = [];
  const r = 1.95;
  // round stepped platform of wedge stones
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 360;
    if (l < 3 && (i * 5) % 7 === 3) continue;
    out.push(...at([block(0.92, 0.2, 0.62, 0, -0.04, r - 0.3, 2520 + i, { clean: l >= 3 })], [0, 0, -0.55], a));
  }
  out.push({ shape: 'cyl', bone: B, r: r - 0.5, h: 0.14, sides: 26, pos: [0, 0.09, -0.55], color: l >= 3 ? RK.stoneLight : RK.stone, mat: 'stone', gloss: 0.055, smooth: 30 }, { shape: 'torus', bone: B, r: r - 0.62, tube: 0.02, segs: 34, sides: 4, pos: [0, 0.165, -0.55], color: RK.gilt, mat: 'metal', gloss: 0.7 });
  out.push(...radial({ shape: 'extrude', bone: B, outline: [[-0.05, 0], [0.05, 0], [0, 0.42]], depth: 0.012, rot: [90, 0, 0], color: RK.gilt, mat: 'metal', gloss: 0.7, smooth: 0 }, 16, 0.78, { y: 0.165 }).map((p) => place([p], { bone: B, pos: [0, 0, -0.55] })[0] as P));
  // study desk on the plaza side
  out.push(...boards(4, 0.18, 0.06, 1.25, [0.85, 0.86, 0.75], [0, 84, 0], 5), beam([0.35, 0, 0.62], [0.35, 0.84, 0.62], 0.045, 1), beam([1.38, 0, 0.68], [1.38, 0.84, 0.68], 0.045, 2), beam([0.35, 0, 0.98], [0.35, 0.84, 0.98], 0.045, 3), beam([1.38, 0, 1.0], [1.38, 0.84, 1.0], 0.045, 4), ...openBook([0.72, 0.9, 0.82], [0, 10, 0], 0.85), ...candle(1.2, 0.89, 0.6, 0.2), ...candle(1.32, 0.89, 0.7, 0.12), ...at([{ shape: 'torus', bone: B, r: 0.11, tube: 0.014, segs: 16, sides: 4, pos: [0, 0.16, 0], rot: [70, 20, 0], color: RK.gilt, mat: 'metal', gloss: 0.8 }, { shape: 'cyl', bone: B, r: 0.015, h: 0.12, sides: 5, pos: [0, 0.05, 0], color: RK.gilt, mat: 'metal' }], [1.05, 0.89, 0.88]));
  // the centre piece
  out.push(...pedestal(0, -0.55, l >= 3 ? 0.62 : 0.86, 0, l >= 2 ? 1.25 : 1.1));
  if (l === 1) out.push(...crateBox(-1.3, 0.5, 0.56, 24), ...awning(-0.9, 1.7, 2.1, -2.0, 1.7, -0.9, RK.plum, 4, 0.3), beam([-1.7, 0, -2.0], [-1.72, 2.12, -2.0], 0.045, 7, { round: true }), beam([-0.1, 0, -2.0], [-0.06, 2.12, -2.0], 0.045, 8, { round: true }), beam([-1.7, 0, -0.95], [-1.74, 1.74, -0.95], 0.04, 9, { round: true }), beam([-0.06, 0, -0.95], [-0.04, 1.74, -0.95], 0.04, 10, { round: true }));
  if (l >= 2) out.push(...pedestal(-1.35, 0.35, 0.72, 1), ...pedestal(1.45, -0.35, 0.78, 2), ...pedestal(-1.5, -0.9, 0.86, 3), ...chain([-1.35, 0.7, 0.62], [-0.2, 0.62, 0.95], 0.26, 9, 0.045), beam([-0.2, 0, 0.95], [-0.2, 0.66, 0.95], 0.034, 12, { color: RK.gilt, mat: 'metal', round: true }));
  if (l >= 2) {
    // ring of columns, open to the front
    const h = l >= 4 ? 2.7 : 2.2;
    const az = [128, 164, 196, 232];
    az.forEach((a, i) => {
      const x = Math.sin((a * Math.PI) / 180) * 1.72;
      const z = -0.55 + Math.cos((a * Math.PI) / 180) * 1.72;
      out.push(...column(l === 2 && i === 2 ? 1.2 : h, 0.2, x, z, 0.1, l === 2 && (i === 2 || i === 0), l >= 3));
    });
    if (l >= 3) {
      for (const a of [78, 282]) out.push(...column(h, 0.2, Math.sin((a * Math.PI) / 180) * 1.72, -0.55 + Math.cos((a * Math.PI) / 180) * 1.72, 0.1, false, true));
      // architrave: curved beam of stones
      for (let i = 0; i < 11; i++) out.push(...at([block(0.66, 0.3, 0.46, 0, h + 0.44, 1.72, 2560 + i, { clean: true })], [0, 0, -0.55], 78 + i * 20.4));
      for (let i = 0; i < 6; i++) out.push(...at([glyph(i, [0, h + 0.6, 1.47], [0, 180, 0], 1, RK.cyan)], [0, 0, -0.55], 120 + i * 24));
    } else out.push(...rubble(5, 1.5, 2.1, 2590, 150, 250));
  }
  if (l === 2 || l === 3) out.push({ shape: 'torus', bone: B, r: 0.62, tube: 0.026, segs: 32, sides: 5, pos: [0, 1.75, -0.55], rot: [14, 0, 10], color: RK.gilt, mat: 'metal', gloss: 0.8 }, ...radial({ shape: 'crystal', bone: B, r: 0.035, h: 0.16, sides: 4, color: RK.cyan, emissive: 1 }, 5, 0.62, { y: 1.75 }).map((p) => ({ ...p }) as P));
  if (l >= 4) {
    // ribs of the dome, sealed drawers between the columns
    const h = 3.15;
    for (let i = 0; i < 7; i++) {
      const a = 78 + i * 34;
      out.push(...at([{ shape: 'loft', bone: B, path: [[0, h, 1.74, 0.1, 0.09], [0, h + 0.86, 1.46, 0.085, 0.08], [0, h + 1.5, 0.86, 0.07, 0.07], [0, h + 1.72, 0.44, 0.05, 0.05]], sides: 7, subdiv: 1, power: 4, color: RK.stoneLight, mat: 'stone', gloss: 0.055 } as P], [0, 0, -0.55], a));
    }
    out.push({ shape: 'torus', bone: B, r: 0.46, tube: 0.08, segs: 26, sides: 6, pos: [0, h + 1.74, -0.55], color: RK.gilt, mat: 'metal', gloss: 0.8 });
    for (const a of [146, 180, 214]) {
      const cab: P[] = [block(0.72, 1.7, 0.26, 0, 0.12, 1.62, 2600 + a, { tone: 0x5a4049, clean: true })];
      for (let k = 0; k < 4; k++) for (const s of [-1, 1]) cab.push({ shape: 'box', bone: B, size: [0.3, 0.32, 0.05], pos: [s * 0.165, 0.38 + k * 0.39, 1.48], color: RK.wood, shade: 0.85 + ((k + a) % 3) * 0.12, mat: 'wood' }, { shape: 'sphere', bone: B, r: 0.034, detail: 0, pos: [s * 0.165, 0.38 + k * 0.39, 1.45], color: (k + s + a) % 5 === 0 ? RK.gold : RK.gilt, emissive: (k + s + a) % 5 === 0 ? 1 : undefined, mat: (k + s + a) % 5 === 0 ? undefined : 'metal' });
      out.push(...at(cab, [0, 0, -0.55], a));
    }
    if (l === 4) out.push(...at([...sun(0.26, [0, 0, 0], [58, 0, 0], RK.corona, 1)], [0, h + 1.95, -0.55]));
    out.push(...lamp([-1.66, 2.5, -0.02], 0.9), ...lamp([1.66, 2.5, -0.02], 0.9));
  }
  if (l >= 5) {
    // the crown: points of gilt around a floating eclipse
    const y = 5.0;
    out.push(...radial({ ...tine(B, [[0, 0, 0], [0, 0.4, 0.16], [0, 0.86, 0.2], [0, 1.26, 0.06]], 0.09, { color: RK.gilt, mat: 'metal', sides: 6, subdiv: 1, tip: 0.01 }), gloss: 0.8 } as P, 9, 0.52, { y }).map((p) => place([p], { bone: B, pos: [0, 0, -0.55] })[0] as P));
    out.push({ shape: 'sphere', bone: B, r: 0.34, detail: 2, pos: [0, y + 0.86, -0.55], color: RK.disc, mat: 'metal', gloss: 0.6 }, { shape: 'torus', bone: B, r: 0.45, tube: 0.044, segs: 30, sides: 5, pos: [0, y + 0.86, -0.55], rot: [62, 0, 0], color: RK.gold, emissive: 1 }, ...place(rays(14, 0.52, 0.86, 0.045, [0, 0, 0], { color: RK.corona, emissive: 1, depth: 0.025 }), { bone: B, pos: [0, y + 0.86, -0.55], rot: [-28, 0, 0] }));
    out.push(...pair({ shape: 'lathe', bone: B, profile: [[0.2, 0], [0.12, 0.1], [0.1, 0.5], [0.2, 0.62], [0.24, 0.7]], sides: 12, pos: [1.9, 0, 0.75], color: RK.gilt, mat: 'metal', gloss: 0.7 } as P), ...[-1.9, 1.9].map((x): P => ({ shape: 'crystal', bone: B, r: 0.12, h: 0.42, sides: 6, pos: [x, 0.94, 0.75], color: RK.cyan, emissive: 1 })));
  }
  return out;
}
