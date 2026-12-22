/**
 * Passages and sacred things: exits, shrine, altar, fountain, runes, crystals, tablets, echoes. Variant 0 is the state
 * at rest, variant 1 the state behind EntFlag.Active (open, lit, used up); index.ts maps the flag.
 */
import { tine } from '../../../models/anatomy';
import { radial } from '../../../models/compose';
import { hash } from '../fw/growth';
import { at, B, beam, block, boards, candle, column, flame, glyph, pair, rays, RK, rubble, sheet, sun, voussoirs } from './build';
import type { P } from './build';

/** Way out of a room: two piers, an arch, iron-bound leaves that stand open and let the corona in. */
export const exitDoor = (v: number): P[] => {
  const open = v === 1;
  const out: P[] = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) out.push(block(i % 2 ? 0.62 : 0.74, 0.44, i % 2 ? 0.78 : 0.88, s * 1.24, i * 0.44 + 0.16, 0, i * 9 + (s > 0 ? 60 : 7)));
    out.push(block(0.98, 0.18, 1.08, s * 1.24, 0, 0, 80 + s, { tone: RK.stoneDark }), block(0.92, 0.16, 1.0, s * 1.22, 2.36, 0, 90 + s, { tone: RK.stoneDark }));
    // guardian lamps on the piers
    out.push(...at([{ shape: 'crystal', bone: B, r: 0.075, h: 0.22, sides: 5, color: open ? RK.gold : 0x8a7a5a, emissive: open ? 1 : undefined, gloss: 0.6 }, { shape: 'torus', bone: B, r: 0.12, tube: 0.016, segs: 12, sides: 4, rot: [90, 0, 0], color: RK.gilt, mat: 'metal', gloss: 0.7 }], [s * 1.24, 1.62, 0.52]));
  }
  out.push(...voussoirs(0, 2.42, 0, 1.12, 9, { size: [0.36, 0.5, 0.72], key: true, seed: 31 }), block(2.6, 0.14, 1.5, 0, -0.02, 0.24, 120, { tone: RK.stoneDark }), block(2.1, 0.12, 0.5, 0, -0.02, 1.16, 121));
  out.push(...sun(0.17, [0, 3.6, 0.46], [90, 0, 0], RK.corona, 1), ...rays(9, 0.24, 0.46, 0.035, [0, 3.6, 0.42], { a0: -78, arc: 156 }));
  // the opening: daylight of the corona (open) or black (closed)
  out.push({ shape: 'extrude', bone: B, outline: [[-0.92, 0.12], [0.92, 0.12], [0.92, 2.4], [0.76, 2.92], [0.42, 3.22], [0, 3.32], [-0.42, 3.22], [-0.76, 2.92], [-0.92, 2.4]], depth: 0.04, pos: [0, 0, -0.3], color: open ? 0xf2b75c : 0x15101e, emissive: open ? 1 : undefined, mat: open ? undefined : 'stone', smooth: 0 });
  if (open) out.push(...rays(11, 0.3, 1.0, 0.06, [0, 1.5, -0.26], { a0: -90, arc: 180, color: 0xffe9bd, emissive: 1, depth: 0.02 }));
  const leaf: P[] = [...boards(4, 0.22, 0.09, 2.5, [0.44, 1.38, 0], [90, 0, 0], 3), ...[0.62, 2.06].map((y): P => ({ shape: 'box', bone: B, size: [0.86, 0.1, 0.13], pos: [0.44, y, 0], color: RK.iron, mat: 'metal', gloss: 0.5 })), { shape: 'torus', bone: B, r: 0.09, tube: 0.018, segs: 10, sides: 4, pos: [0.74, 1.3, 0.09], rot: [90, 0, 0], color: RK.gilt, mat: 'metal', gloss: 0.7 }];
  out.push(...at(leaf, [-0.92, 0, 0.02], open ? -74 : 0), ...at(leaf.map((p) => ({ ...p, pos: [-(p.pos?.[0] ?? 0), p.pos?.[1] ?? 0, p.pos?.[2] ?? 0] }) as P), [0.92, 0, 0.02], open ? 70 : 0));
  return out;
};

/** Standing ring around a black sun. Dormant: a dark hoop; awake: burning rim, rays and lit runes. */
export const exitPortal = (v: number): P[] => {
  const on = v === 1;
  const y = 1.72;
  const out: P[] = [...voussoirs(0, y, 0, 1.36, 13, { a0: -90, a1: 270, size: [0.62, 0.42, 0.56], seed: 11 }), block(3.4, 0.2, 1.7, 0, 0, 0.1, 301, { tone: RK.stoneDark }), block(2.7, 0.19, 1.15, 0, 0.19, 0.02, 302), ...rubble(4, 1.7, 2.1, 9, -60, 60)];
  out.push({ shape: 'cyl', bone: B, r: 1.1, h: 0.05, sides: 32, pos: [0, y, 0], rot: [90, 0, 0], color: RK.disc, mat: 'metal', gloss: 0.3 });
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    out.push(glyph(i, [Math.cos(a) * 1.36, y + Math.sin(a) * 1.36, 0.3], [0, 0, (a * 180) / Math.PI - 90], 1.35, on ? RK.cyan : 0x4d6a70, on ? 1 : 0));
  }
  if (on) {
    out.push(
      { shape: 'torus', bone: B, r: 1.09, tube: 0.052, segs: 34, sides: 5, pos: [0, y, 0.06], rot: [90, 0, 0], color: RK.cyan, emissive: 1 },
      ...rays(24, 0.98, 0.66, 0.045, [0, y, 0.05], { color: 0xbdfbee, emissive: 1, depth: 0.02 }),
      { shape: 'torus', bone: B, r: 0.5, tube: 0.012, segs: 26, sides: 3, pos: [0, y, 0.05], rot: [90, 0, 0], color: RK.cyan, emissive: 1 },
    );
  }
  return out;
};

/** Shrine: two horns of stone hold a floating eclipse. Used up: the disc has sunk into the bowl, the light is gone. */
export const shrine = (v: number): P[] => {
  const spent = v === 1;
  const out: P[] = [
    { shape: 'cyl', bone: B, r: 0.92, r2: 0.86, h: 0.16, sides: 12, pos: [0, 0.08, 0], color: RK.stoneDark, mat: 'stone', smooth: 20 },
    { shape: 'cyl', bone: B, r: 0.68, r2: 0.62, h: 0.18, sides: 12, pos: [0, 0.25, 0], color: RK.stone, mat: 'stone', smooth: 20 },
    { shape: 'lathe', bone: B, profile: [[0.2, 0.34], [0.14, 0.46], [0.3, 0.62], [0.34, 0.66], [0.27, 0.63], [0.02, 0.56]], sides: 14, color: RK.stoneLight, mat: 'stone' },
    ...pair({ shape: 'loft', bone: B, path: [[0.24, 0.3, -0.04, 0.17, 0.15], [0.56, 0.62, -0.06, 0.15, 0.13], [0.7, 1.14, -0.04, 0.12, 0.1], [0.58, 1.66, 0, 0.08, 0.07], [0.32, 2.02, 0.03, 0.012]], sides: 8, subdiv: 2, power: 2.8, color: RK.stoneLight, mat: 'stone' } as P),
    ...pair({ shape: 'loft', bone: B, path: [[0.42, 0.52, 0.09, 0.02], [0.6, 0.9, 0.07, 0.022], [0.64, 1.3, 0.08, 0.018], [0.5, 1.72, 0.07, 0.006]], sides: 5, subdiv: 1, color: RK.gilt, mat: 'metal', gloss: 0.7 } as P),
    ...radial({ shape: 'box', bone: B, size: [0.12, 0.05, 0.04], color: spent ? 0x6b6257 : RK.gold, emissive: spent ? undefined : 1, mat: spent ? 'stone' : undefined }, 12, 0.67, { y: 0.27 }),
    ...candle(-0.5, 0.16, 0.6, 0.2, !spent),
    ...candle(-0.62, 0.16, 0.5, 0.12, !spent),
    ...candle(0.56, 0.16, 0.56, 0.15, !spent),
  ];
  if (spent) {
    out.push({ shape: 'sphere', bone: B, r: 0.24, detail: 2, squash: [1, 0.92, 1], pos: [0.04, 0.8, 0.02], color: 0x2a2630, mat: 'stone', gloss: 0.055 }, ...rubble(3, 0.4, 0.7, 31, -50, 50));
  } else {
    out.push(
      { shape: 'sphere', bone: B, r: 0.26, detail: 2, pos: [0, 1.3, 0.02], color: RK.disc, mat: 'metal', gloss: 0.5 },
      { shape: 'torus', bone: B, r: 0.36, tube: 0.03, segs: 30, sides: 5, pos: [0, 1.3, 0.02], rot: [68, 0, 10], color: RK.gold, emissive: 1 },
      ...radial({ shape: 'crystal', bone: B, r: 0.022, h: 0.16, sides: 4, rot: [90, 0, 0], color: RK.corona, emissive: 1 }, 10, 0.5).map((p) => at([p], [0, 0, 0])[0] as P).map((p) => ({ ...tiltRing(p, 68, 10), pos: addY(tiltRing(p, 68, 10).pos, 1.3, 0.02) }) as P),
    );
  }
  return out;
};
const addY = (p: [number, number, number] | undefined, y: number, z: number): [number, number, number] => [p?.[0] ?? 0, (p?.[1] ?? 0) + y, (p?.[2] ?? 0) + z];
function tiltRing(p: P, x: number, z: number): P {
  return radialTilt(p, x, z);
}
/** Rotate a placed part around the origin (x, then z). */
function radialTilt(p: P, x: number, z: number): P {
  const q = placeRot(p, [x, 0, z]);
  return q;
}
function placeRot(p: P, rot: [number, number, number]): P {
  return placeOne(p, rot);
}
import { place } from '../../../models/compose';
function placeOne(p: P, rot: [number, number, number]): P {
  return place([p], { bone: B, rot })[0] as P;
}
