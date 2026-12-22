/**
 * hub_portal — the gate to the expeditions. Flackerndes Tor → Gefestigtes Tor → Seelentor → Weltentor → Tor der
 * Finsternis. The largest eclipse in the ward: ring stones find back into place, then rays, then orbiting segments.
 */
import { tine } from '../../../../models/anatomy';
import { place, radial } from '../../../../models/compose';
import { at, B, block, brazier, chain, glyph, pair, rays, RK, rubble, voussoirs } from '../../shared/build';
import type { P } from '../../shared/build';

export function portal(l: number): P[] {
  const out: P[] = [];
  const clean = l >= 3;
  const r = [1.5, 1.56, 1.62, 1.72, 1.8, 1.86][l] as number;
  const y = r + 0.62;
  // stepped dais
  const steps = l >= 3 ? 3 : 2;
  for (let s = 0; s < steps; s++) {
    const w = 4.5 - s * 0.64;
    const d = 2.7 - s * 0.62;
    const n = 6 - s;
    for (let i = 0; i < n; i++) {
      if (l === 0 && s === 0 && i === 4) continue;
      out.push(block(w / n - 0.02, 0.17, 0.62, -w / 2 + (i + 0.5) * (w / n), s * 0.16 - 0.04, d / 2 - 0.55, 3100 + s * 11 + i, { clean, tone: s === steps - 1 ? RK.stoneLight : undefined }));
    }
    out.push(block(w, 0.17, d - 0.6, 0, s * 0.16 - 0.04, -0.52, 3140 + s, { clean, tone: RK.stoneDark }));
  }
  // the ring
  const n = 17;
  const missing: Record<number, readonly [number, number]> = { 0: [9, 14], 1: [11, 13] };
  out.push(...voussoirs(0, y, -0.45, r, n, { a0: -90, a1: 270, size: [((2 * Math.PI * r) / n) * 0.97, 0.52, 0.62], seed: 3160, clean, gap: missing[l] }));
  if (l <= 1) out.push(...at(rubble(l === 0 ? 8 : 4, 0.2, 0.7, 3170), [-1.95, 0, 0.35]), block(0.62, 0.44, 0.5, -1.55, 0.1, 0.5, 3180, { rot: [8, 40, 20] }));
  // the black sun
  out.push({ shape: 'cyl', bone: B, r: r - 0.24, h: 0.05, sides: 36, pos: [0, y, -0.45], rot: [90, 0, 0], color: RK.disc, mat: 'metal', gloss: 0.3 });
  const z = -0.4;
  if (l === 0) {
    // only an ember of it is left
    out.push({ shape: 'torus', bone: B, r: r - 0.27, tube: 0.028, segs: 22, sides: 4, arc: 140, pos: [0, y, z], rot: [90, 0, 0], color: RK.cyan, emissive: 1 });
    return out;
  }
  out.push({ shape: 'torus', bone: B, r: r - 0.27, tube: 0.05, segs: 40, sides: 5, pos: [0, y, z], rot: [90, 0, 0], color: RK.cyan, emissive: 1 }, ...rays(26, r - 0.4, r - 0.4 - 0.16 - l * 0.055, 0.04, [0, y, z], { color: 0xbdfbee, emissive: 1, depth: 0.02 }));
  if (l >= 2) {
    for (let i = 0; i < 9; i++) {
      const a = ((i + 0.5) / 9) * Math.PI * 2;
      out.push(glyph(i, [Math.cos(a) * r, y + Math.sin(a) * r, -0.45 + 0.35], [0, 0, (a * 180) / Math.PI - 90], 1.35, RK.cyan));
    }
    out.push({ shape: 'torus', bone: B, r: r * 0.46, tube: 0.014, segs: 30, sides: 3, pos: [0, y, z], rot: [90, 0, 0], color: RK.cyan, emissive: 1 });
    // clamps of iron hold the ring
    out.push(...pair({ ...tine(B, [[r + 0.62, 0.2, -0.45], [r + 0.72, 1.0, -0.45], [r + 0.5, 1.7, -0.45], [r + 0.2, 2.0, -0.45]], 0.13, { color: RK.iron, mat: 'metal', sides: 6, subdiv: 1, tip: 0.04 }), gloss: 0.5 } as P));
  }
  if (l >= 1) out.push(...brazier(-2.0, 0.95, 0.62, l >= 3 ? 1 : 0.85), ...brazier(2.0, 0.95, 0.62, l >= 3 ? 1 : 0.85));
  if (l >= 3) {
    // corona of stone and gilt around the upper half
    out.push(...rays(l >= 5 ? 15 : 11, r + 0.3, r + (l >= 5 ? 1.15 : 0.9), 0.11, [0, y, -0.5], { a0: -100, arc: 200, color: RK.gilt, depth: 0.12 }), { shape: 'torus', bone: B, r: r + 0.3, tube: 0.045, segs: 44, sides: 5, pos: [0, y, -0.22], rot: [90, 0, 0], color: RK.gilt, mat: 'metal', gloss: 0.8 });
    out.push(...pair({ shape: 'lathe', bone: B, profile: [[0.34, 0], [0.26, 0.12], [0.22, 1.3], [0.3, 1.42], [0.3, 1.5]], sides: 14, pos: [r + 0.75, 0, -0.45], color: RK.stoneLight, mat: 'stone', gloss: 0.055 } as P), ...pair({ shape: 'crystal', bone: B, r: 0.16, h: 0.6, sides: 6, mid: 0.36, pos: [r + 0.75, 1.92, -0.45], color: RK.cyan, emissive: 1 } as P));
  }
  if (l >= 4) {
    // chains of the world gate, second script ring
    out.push(...chain([-r - 0.75, 1.5, -0.3], [-r * 0.72, y + r * 0.72, -0.3], 0.22, 11, 0.07, RK.gilt), ...chain([r + 0.75, 1.5, -0.3], [r * 0.72, y + r * 0.72, -0.3], 0.22, 11, 0.07, RK.gilt), { shape: 'torus', bone: B, r: r * 0.66, tube: 0.018, segs: 34, sides: 3, pos: [0, y, z + 0.03], rot: [90, 0, 0], color: 0xbdfbee, emissive: 1 }, ...Array.from({ length: 12 }, (_q, i): P => { const a = (i / 12) * Math.PI * 2; return glyph(i + 1, [Math.cos(a) * r * 0.56, y + Math.sin(a) * r * 0.56, z + 0.04], [0, 0, (a * 180) / Math.PI - 90], 0.75, RK.cyan); }));
  }
  if (l >= 5) {
    // torn-loose segments orbit in front, a crown over the keystone
    out.push(...place(radial({ shape: 'rbox', bone: B, segs: 0, size: [0.42, 0.26, 0.2], round: 0.2, color: RK.stoneLight, mat: 'stone', gloss: 0.055 }, 9, r + 0.75, { startDeg: 12 }), { bone: B, pos: [0, y, -0.45], rot: [72, 0, 8] }), ...at([{ shape: 'sphere', bone: B, r: 0.24, detail: 2, color: RK.disc, mat: 'metal', gloss: 0.6 }, { shape: 'torus', bone: B, r: 0.33, tube: 0.036, segs: 26, sides: 5, rot: [70, 0, 0], color: RK.gold, emissive: 1 }], [0, y + r + 0.78, -0.4]));
  }
  return out;
}
