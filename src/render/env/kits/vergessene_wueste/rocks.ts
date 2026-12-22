/** What the wind left standing: layered sandstone, blown thin at the foot; and fused ridges of the glass desert. */
import { registerPropVisual } from '../../props';
import { atRot } from './pieces';
import { VW } from './palette';
import { B, drift, hash, stone } from './pieces';
import type { P } from './pieces';

export const YARDANG = 'vwr_yardang';
export const SHARDS = 'vwr_shards';
export const HEAD = 'vwr_colossus';

/** Stack of soft and hard strata; hard ones overhang, the whole block points into the wind. */
function yardang(v: number): P[] {
  const out: P[] = [];
  const h = [2.6, 1.7, 3.4, 1.2][v % 4] as number;
  const L = [1.5, 1.7, 1.2, 1.5][v % 4] as number;
  const n = Math.round(h / 0.3);
  let y = -0.2;
  for (let i = 0; i < n; i++) {
    const hard = i % 3 === 2;
    const k = i / n;
    const th = hard ? 0.2 : 0.34 + hash(v * 7 + i) * 0.1;
    const w = (hard ? 1.0 : 0.8) * (1 - 0.34 * k) * (i < 2 ? 0.82 : 1);
    out.push({ shape: 'loft', bone: B, path: [[0.04 * i, y, 0, L * w, 0.86 * w], [0.05 * i, y + th * 0.5, 0, L * w * (hard ? 1.05 : 0.95), 0.9 * w], [0.06 * i, y + th, 0, L * w * 0.97, 0.84 * w]], side: [1, 0, 0], sides: 9, power: 2.3, subdiv: 0, capStart: 'flat', capEnd: 'flat', noise: [0.13, 1.5, v * 5 + 3], rot: [0, (hash(v + i) - 0.5) * 10, 0], color: hard ? VW.band : i % 2 === 0 ? VW.stoneLight : VW.stone, shade: 0.92 + hash(v * 3 + i) * 0.14, mat: 'stone', smooth: 34 });
    y += th * 0.94;
  }
  out.push(drift(L * 0.7, 0.3, 1.5, 1.0, 0.5, v + 2), drift(-L * 0.8, 0.2, 0.9, 1.0, 0.4, v + 6));
  if (v === 1) out.push(stone([0.6, 0.4, 0.5], [1.5, 0.1, 0.9], 9, { color: VW.stone, rot: [10, 30, 12] }));
  return out;
}
function shards(v: number): P[] {
  const out: P[] = [];
  const n = 6 + (v % 2) * 2;
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1) - 0.5) * 2;
    const h = (2.2 - Math.abs(u) * 1.2) * (0.6 + hash(v * 9 + i) * 0.7);
    const r = 0.3 + hash(v + i * 3) * 0.24;
    out.push(...atRot([{ shape: 'loft', bone: B, path: [[0, -0.3, 0, r, r * 0.5], [0, h * 0.5, 0.02, r * 0.8, r * 0.36], [0.1, h, 0, 0.02, 0.012]], sides: 4, subdiv: 0, color: hash(v * 5 + i) < 0.34 ? VW.glassDark : hash(v + i * 7) < 0.3 ? 0x9fb0a4 : VW.glass, shade: 0.84 + hash(i + v * 3) * 0.28, mat: 'crystal', gloss: 0.9, smooth: 0 }], [u * 1.5, 0, (hash(v * 3 + i) - 0.5) * 0.7], [(hash(v + i) - 0.4) * 34, hash(i * 3 + v) * 90, -u * 26 - 12]));
  }
  out.push({ shape: 'loft', bone: B, path: [[-0.3, 0.2, 0.3, 0.01], [-0.14, 0.9, 0.24, 0.022], [0.06, 1.7, 0.1, 0.006]], sides: 4, subdiv: 0, color: VW.teal, emissive: 0.7 });
  return out;
}
/** Head and raised hand of a buried colossus. The face was cut smooth. */
function colossus(): P[] {
  const S = { color: VW.stoneLight, mat: 'stone' as const };
  const D = { color: VW.stoneMid, mat: 'stone' as const };
  return [
    ...atRot([
      { shape: 'loft', bone: B, path: [[0, -1.0, 0, 0.9, 0.86], [0, -0.2, 0.06, 0.86, 0.9], [0, 0.3, 0.14, 1.02, 1.12], [0, 1.2, 0.16, 1.16, 1.26], [0, 2.1, 0.04, 1.06, 1.16], [0, 2.7, -0.1, 0.56, 0.64]], sides: 18, subdiv: 1, ...S },
      // cloth of a scholar, bound with a gold ring
      { shape: 'shell', bone: B, r: [1.42, 1.7, 1.5], az: [46, 314], pol: [0, 128], thickness: 0.2, segs: [16, 5], pos: [0, 1.5, -0.1], ...D },
      { shape: 'torus', bone: B, r: 1.3, tube: 0.11, segs: 26, sides: 5, pos: [0, 2.1, -0.04], rot: [-12, 0, 0], color: VW.gold, mat: 'metal' },
      { shape: 'loft', bone: B, path: [[0, 0.9, 1.4, 0.03], [0, 1.5, 1.46, 0.05], [0, 2.0, 1.3, 0.03]], sides: 4, ...D },
    ] as P[], [0, 0, 0], [16, 0, -20]),
    ...atRot([
      { shape: 'loft', bone: B, path: [[0, -0.6, 0, 0.42], [0, 0.6, 0, 0.36], [0, 1.0, 0, 0.44, 0.3], [0, 1.6, 0.04, 0.5, 0.24]], sides: 10, subdiv: 1, ...S },
      ...[-0.34, -0.12, 0.12, 0.33].map((x, i): P => ({ shape: 'loft', bone: B, path: [[x, 1.5, 0.04, 0.12], [x * 1.1, 2.0, 0.1, 0.11], [x * 1.12, 2.3 + (i === 1 || i === 2 ? 0.2 : 0), 0.3, 0.09], [x * 1.1, 2.36 + (i === 1 ? 0.2 : 0), 0.5, 0.06]], sides: 6, ...S })),
      { shape: 'loft', bone: B, path: [[0.42, 1.0, 0.06, 0.13], [0.74, 1.3, 0.2, 0.12], [0.76, 1.62, 0.36, 0.08]], sides: 6, ...S },
    ] as P[], [2.7, 0, 0.5], [-10, -28, 10], 0.9),
    drift(0.3, 1.2, 2.4, 1.2, 0.9, 3), drift(-1.4, 0.2, 1.4, 1.5, 0.8, 5), drift(2.7, 0.8, 1.1, 0.8, 0.5, 7),
  ];
}

let done = false;
export function registerRocks(): void {
  if (done) return;
  done = true;
  registerPropVisual(YARDANG, { variants: 4, castShadow: false, height: 3, parts: yardang });
  registerPropVisual(SHARDS, { variants: 4, castShadow: false, height: 2.4, parts: shards });
  registerPropVisual(HEAD, { variants: 1, castShadow: false, height: 3.6, parts: colossus });
}
