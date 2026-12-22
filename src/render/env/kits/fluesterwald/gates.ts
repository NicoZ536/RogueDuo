/**
 * Ways out. The shared exit door is a neutral gate of old standing stones (it serves every region); the wood adds a
 * frame of living trunks around it (stage.ts).
 */
import { place, radial } from '../../../models/compose';
import type { PartDef } from '../../../models/types';
import { grassParts, hash, ivyParts } from './growth';
import { FW } from './palette';
import type { Tones } from './palette';
import { beard, rootBow } from './trees';

const B = 'root';
type P = PartDef;

/** Two menhirs and a lintel with the eclipse cut into it; between them light stands like drawn rays. */
export const exitDoorParts: P[] = (() => {
  const out: P[] = [];
  for (const s of [-1, 1]) {
    out.push(
      { shape: 'loft', bone: B, path: [[s * 1.18, -0.1, 0, 0.44, 0.4], [s * 1.16, 0.7, 0.0, 0.38, 0.36], [s * 1.1, 1.7, -0.02, 0.35, 0.33], [s * 1.02, 2.42, -0.03, 0.3, 0.3]], sides: 9, subdiv: 1, power: 3.2, noise: [0.05, 2.2, s + 6], color: s > 0 ? FW.stone : FW.stoneLight, mat: 'stone', smooth: 30 },
      { shape: 'sphere', bone: B, r: 0.3, detail: 1, squash: [1.3, 0.62, 1], pos: [s * 1.5, 0.08, 0.42], rot: [0, s * 40, 0], noise: [0.08, 3, s + 9], color: FW.stoneDark, mat: 'stone', smooth: 26 },
      { shape: 'extrude', bone: B, outline: [[-0.03, -0.42], [0.03, -0.42], [0.03, -0.1], [0.1, 0.02], [0.03, 0.02], [0.03, 0.42], [-0.03, 0.42], [-0.03, 0.12], [-0.1, 0], [-0.03, 0]], depth: 0.06, pos: [s * 1.13, 1.32, 0.35], rot: [-4, 0, s * 3], color: FW.gold, emissive: 0.8, smooth: 0 },
    );
  }
  out.push(
    { shape: 'loft', bone: B, path: [[-1.72, 2.56, -0.02, 0.24, 0.36], [-0.8, 2.66, 0, 0.29, 0.4], [0.7, 2.7, 0, 0.3, 0.4], [1.66, 2.62, -0.02, 0.22, 0.34]], sides: 9, subdiv: 1, power: 3.4, noise: [0.05, 2.2, 3], color: FW.stone, mat: 'stone', smooth: 30 },
    // the eclipse stands upright on the lintel: visible from far above
    { shape: 'cyl', bone: B, r: 0.36, h: 0.16, sides: 20, pos: [0, 3.12, 0.06], rot: [70, 0, 0], color: FW.disc, mat: 'stone' },
    { shape: 'torus', bone: B, r: 0.4, tube: 0.05, segs: 22, sides: 5, pos: [0, 3.13, 0.09], rot: [70, 0, 0], color: FW.gold, emissive: 1 },
    ...place(radial({ shape: 'extrude', bone: B, outline: [[-0.05, 0.47], [0.05, 0.47], [0, 0.74]], depth: 0.05, rot: [90, 0, 0], color: FW.stoneLight, mat: 'stone', smooth: 0 }, 9, 0, { y: 0, startDeg: 0 }), { bone: B, pos: [0, 3.12, 0.04], rot: [70, 0, 0] }),
    // worn threshold
    { shape: 'rbox', bone: B, segs: 0, size: [2.3, 0.14, 0.8], pos: [0, 0.05, 0.18], round: 0.3, noise: [0.02, 3, 4], color: FW.stoneLight, mat: 'stone', smooth: 20 },
    { shape: 'rbox', bone: B, segs: 0, size: [1.9, 0.1, 0.5], pos: [0.06, 0.03, 0.78], rot: [0, 3, 0], round: 0.3, noise: [0.02, 3, 5], color: FW.stone, mat: 'stone', smooth: 20 },
    // the dark beyond, and the light that stands in it
    { shape: 'extrude', bone: B, outline: [[-0.9, 0], [0.9, 0], [0.82, 2.5], [-0.82, 2.5]], depth: 0.05, pos: [0, 0.08, -0.16], color: 0x0a0810, mat: 'cloth' },
  );
  // the eclipse sets behind the threshold: a fan of drawn rays around a black half disc
  const n = 13;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * 180 - 90;
    const long = i % 2 === 0;
    const reach = (long ? 1.95 : 1.2) - Math.abs(a) * (long ? 0.0105 : 0.004);
    const w = long ? 0.105 : 0.06;
    out.push({ shape: 'extrude', bone: B, outline: [[-w * 0.5, 0.46], [w * 0.5, 0.46], [w, 0.46 + (reach - 0.46) * 0.35], [0, reach], [-w, 0.46 + (reach - 0.46) * 0.35]], depth: 0.02, pos: [0, 0.16, -0.08 + (i % 2) * 0.02], rot: [0, 0, a], color: long ? 0xffd88c : FW.gold, emissive: long ? 0.85 : 0.6, smooth: 0 });
  }
  out.push(
    { shape: 'torus', bone: B, r: 0.44, tube: 0.045, arc: 180, segs: 16, sides: 5, pos: [0, 0.16, -0.05], rot: [-90, 0, 0], color: 0xffe2a4, emissive: 1 },
  );
  out.push(
    { shape: 'loft', bone: B, path: [[-0.86, 0.14, 0.1, 0.02], [0.86, 0.14, 0.1, 0.02]], sides: 4, color: FW.gold, emissive: 1 },
    ...place(ivyParts(17, 0.42, 0.7, 2.4, FW.leaf, 16, 0.4), { bone: B, pos: [-1.12, 0, 0] }),
    ...place(grassParts(410, [FW.leaf], 8, 0.4, 0.34), { bone: B, pos: [1.5, 0, 0.6] }),
  );
  return out;
})();

/** Living frame of a way out: two trunks that grew towards each other, moss hanging from the knot. */
export const livingGate = (tones: Tones) => (v: number): P[] => {
  const out: P[] = [
    rootBow([-2.5, 0, 0.1], [2.45, 0, -0.1], 4.3, 0.42, tones.bark, v + 61),
    rootBow([-2.0, 0, -0.45], [2.9, 0, -0.3], 3.7, 0.26, tones.bark, v + 62),
    rootBow([-3.0, 0, 0.3], [2.0, 0, 0.35], 4.0, 0.17, tones.bark, v + 63),
  ];
  // buttress roots at the feet
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const a = s * (0.5 + i * 0.75);
    out.push(rootBow([s * 2.4, 0.5, 0], [s * 2.4 + Math.sin(a) * 1.5, 0, Math.cos(a) * 1.3], 0.12, 0.17, tones.bark, v + 70 + i + s * 4));
  }
  for (let i = 0; i < 6; i++) {
    const x = -1.7 + i * 0.68;
    const y = 4.05 * Math.pow(Math.sin(((x + 2.5) / 5) * Math.PI), 0.72) - 0.1;
    out.push(...beard([x, y, 0.1 + (i % 2) * 0.2], 1.57, 0.6, 0.35 + hash(v + i * 7) * 0.5, i % 2 === 0 ? tones.moss : tones.leaf[1], v * 7 + i));
  }
  return out;
};
