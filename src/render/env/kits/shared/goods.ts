/** Generic props every region uses: campfires, crates, urns, banners, bones, tents. */
import { tine } from '../../../models/anatomy';
import { place, radial } from '../../../models/compose';
import { hash } from '../fluesterwald/growth';
import { arms, at, B, beam, crateBox, flame, hanging, pair, RK, rope, sheet } from './build';
import type { P } from './build';

/** Fire in a ring of field stones; `rest` adds the kettle and the bedrolls of a camp. */
export function campfire(big: number, lit: boolean, rest: boolean): P[] {
  const out: P[] = [
    ...radial({ shape: 'sphere', bone: B, r: 0.14 * big, detail: 1, squash: [1.1, 0.74, 0.92], noise: [0.035, 6, 1], color: RK.stoneDark, mat: 'stone', gloss: 0.055, smooth: 24 }, 9, 0.52 * big, { y: 0.06 }).map((p, i): P => ({ ...p, shade: 0.8 + hash(i) * 0.4, rot: [0, hash(i + 3) * 300, hash(i + 5) * 20] })),
    { shape: 'cyl', bone: B, r: 0.46 * big, h: 0.03, sides: 14, pos: [0, 0.015, 0], color: 0x2a242b, mat: 'stone', gloss: 0.055 },
    ...radial({ shape: 'loft', bone: B, path: [[0, 0.05, 0.46 * big, 0.062], [0.02, 0.3 * big, 0.0, 0.05]], sides: 6, capStart: 'flat', capEnd: 'flat', color: 0x4a372c, mat: 'bark' }, 5, 0),
  ];
  if (lit) {
    out.push(...flame(0, 0.1, 0, 0.86 * big, 3), ...at(flame(0, 0, 0, 0.5 * big, 7), [0.15 * big, 0.08, 0.1 * big], 40), ...at(flame(0, 0, 0, 0.42 * big, 9), [-0.16 * big, 0.08, 0.05 * big], 120));
    out.push(...[0, 1, 2, 3, 4, 5].map((i): P => ({ shape: 'crystal', bone: B, r: 0.024, h: 0.085, sides: 4, pos: [(hash(i + 20) - 0.5) * 0.5 * big, (0.8 + hash(i + 30) * 0.7) * big, (hash(i + 40) - 0.5) * 0.4 * big], color: 0xe8741c, emissive: 1 })));
  } else out.push(...[0, 1, 2, 3, 4, 5, 6].map((i): P => ({ shape: 'sphere', bone: B, r: 0.06, detail: 0, pos: [(hash(i) - 0.5) * 0.4, 0.05, (hash(i + 5) - 0.5) * 0.4], color: i % 2 ? 0xb8431c : 0x35303a, emissive: i % 2 ? 1 : undefined, mat: i % 2 ? undefined : 'stone' })));
  if (rest) {
    // tripod with kettle, two bedrolls, a leaning blade
    out.push(...[0, 1, 2].map((i): P => ({ ...beam([Math.sin(i * 2.09 + 0.5) * 0.74, 0, Math.cos(i * 2.09 + 0.5) * 0.74], [0, 1.5, 0], 0.026, i, { color: RK.iron, mat: 'metal', round: true }) })));
    out.push(...at([{ shape: 'lathe', bone: B, profile: [[0.02, 0], [0.17, 0.04], [0.21, 0.18], [0.16, 0.3], [0.19, 0.33]], sides: 12, color: 0x35323d, mat: 'metal', gloss: 0.4 }, { shape: 'torus', bone: B, r: 0.17, tube: 0.012, arc: 180, segs: 10, sides: 4, pos: [0, 0.32, 0], rot: [-90, 0, 0], color: RK.iron, mat: 'metal' }], [0, 0.86, 0]), rope([0, 1.48, 0], [0, 1.32, 0], 0, 0.012, RK.iron, 'metal'));
    for (const s of [-1, 1]) out.push(...at([{ shape: 'loft', bone: B, path: [[-0.5, 0.07, 0, 0.07, 0.24], [0, 0.08, 0, 0.075, 0.27], [0.5, 0.07, 0, 0.065, 0.25]], side: [0, 1, 0], sides: 8, power: 3, color: s > 0 ? RK.blue : RK.red, mat: 'cloth' }, { shape: 'loft', bone: B, path: [[0.52, 0.14, -0.24, 0.11], [0.52, 0.14, 0.24, 0.11]], sides: 9, capStart: 'flat', capEnd: 'flat', color: RK.canvas, mat: 'cloth' }], [s * 1.35, 0, 0.42], s * 28 + 90));
    out.push(...at(arms('sword', [0, 0, 0], [168, 0, 0], 1.05), [0.98, 0.94, -0.5], 20));
  }
  return out;
}

export const crate = (v: number): P[] => {
  const s = 0.82;
  const out = crateBox(0, 0, s, (hash(v) - 0.5) * 10);
  out.push({ shape: 'loft', bone: B, path: [[-0.46, 0.4, 0.1, 0.026], [-0.44, 0.8, 0.09, 0.028], [0, 0.82, 0.05, 0.028], [0.44, 0.8, 0.0, 0.028], [0.46, 0.36, -0.02, 0.026]], sides: 5, subdiv: 1, color: RK.rope, mat: 'cloth' });
  if (v === 1) out.push(...crateBox(0.1, -0.06, 0.44, 32, 0.8));
  if (v === 2) out.push(...at([{ shape: 'extrude', bone: B, outline: [[-0.14, 0], [0, -0.17], [0.14, 0], [0, 0.17]], depth: 0.02, color: RK.disc, mat: 'wood', smooth: 0 }], [0, 0.42, 0.43]));
  return out;
};

export const urn = (v: number): P[] => {
  const tone = [0xa3603f, 0x7d6a6e, 0x8f7a4c][v % 3] as number;
  const tall = v % 3 === 1;
  const p: [number, number][] = tall ? [[0.12, 0], [0.11, 0.05], [0.2, 0.3], [0.24, 0.62], [0.17, 0.86], [0.09, 0.98], [0.1, 1.08], [0.16, 1.13], [0.13, 1.14], [0.06, 1.06]] : [[0.14, 0], [0.12, 0.06], [0.28, 0.26], [0.33, 0.5], [0.25, 0.72], [0.12, 0.84], [0.12, 0.95], [0.19, 1.02], [0.17, 1.04], [0.08, 0.98]];
  const y = tall ? 0.6 : 0.5;
  const r = tall ? 0.24 : 0.33;
  return place(
    [
      { shape: 'lathe', bone: B, profile: p, sides: 16, subdiv: 1, color: tone, mat: 'stone', gloss: 0.12 },
      { shape: 'lathe', bone: B, profile: [[r * 0.985, y - 0.08], [r * 1.02, y], [r * 0.98, y + 0.08]], sides: 16, color: 0x2a1c22, mat: 'stone', gloss: 0.055 },
      ...radial({ shape: 'crystal', bone: B, r: 0.034, h: 0.1, sides: 4, color: RK.gilt, mat: 'metal', gloss: 0.7 }, 8, r * 1.015, { y }),
      ...pair({ shape: 'loft', bone: B, path: [[0.1, 0.92, 0, 0.028], [0.25, 0.95, 0, 0.026], [r * 0.94, 0.82, 0, 0.026], [r * 0.8, 0.7, 0, 0.026]], sides: 6, subdiv: 1, color: tone, shade: 0.88, mat: 'stone', gloss: 0.12 } as P),
    ],
    { bone: B, rot: [0, hash(v) * 90, (hash(v + 2) - 0.5) * 5] },
  );
};

const FLAGS = [RK.red, RK.blue, RK.red, RK.plum] as const;
export const banner = (v: number): P[] => [
  beam([0, -0.05, 0], [0.05, 3.3, 0.02], 0.045, v, { round: true, r1: 0.032 }),
  { shape: 'torus', bone: B, r: 0.14, tube: 0.022, segs: 16, sides: 4, pos: [0.05, 3.46, 0.02], rot: [90, 0, 0], color: RK.gilt, mat: 'metal', gloss: 0.8 },
  { shape: 'cyl', bone: B, r: 0.1, h: 0.03, sides: 14, pos: [0.05, 3.46, 0.02], rot: [90, 0, 0], color: RK.disc },
  ...radial({ shape: 'crystal', bone: B, r: 0.02, h: 0.13, sides: 4, color: RK.gilt, mat: 'metal', gloss: 0.8 }, 1, 0).flatMap((p) => [-80, -40, 0, 40, 80].map((a): P => ({ ...p, pos: [0.05 + Math.sin((a * Math.PI) / 180) * 0.23, 3.46 + Math.cos((a * Math.PI) / 180) * 0.23, 0.02], rot: [0, 0, -a] }))),
  ...hanging(0.86, 1.75, FLAGS[v % 4] as number, [0.05, 3.08, 0.08], { yaw: (hash(v + 1) - 0.5) * 14, seed: v * 3 + 1, torn: 0.2 + hash(v) * 0.2 }),
  ...radial({ shape: 'sphere', bone: B, r: 0.12, detail: 1, squash: [1.2, 0.8, 1], noise: [0.03, 6, v], color: RK.stoneDark, mat: 'stone', smooth: 24 }, 5, 0.14, { y: 0.05 }),
];

/** Ribcage, skull and scattered long bones, half in the ground. */
export const bones = (v: number): P[] => {
  const out: P[] = [
    { shape: 'loft', bone: B, path: [[0, 0.1, -0.1, 0.11, 0.1], [0, 0.13, 0.02, 0.125, 0.11], [0, 0.07, 0.13, 0.085, 0.07]], side: [1, 0, 0], sides: 9, subdiv: 1, color: RK.bone, mat: 'bone' },
    { shape: 'rbox', bone: B, segs: 0, size: [0.12, 0.05, 0.1], pos: [0, 0.03, 0.13], round: 0.5, color: RK.bone, shade: 0.88, mat: 'bone' },
    ...pair({ shape: 'sphere', bone: B, r: 0.034, detail: 0, pos: [0.05, 0.12, 0.125], color: RK.disc } as P),
    ...[0, 1, 2, 3, 4].map((i): P => ({ ...tine(B, [[0, 0.02, -0.02], [0.02, 0.2 - i * 0.016, 0.02], [0.02, 0.24 - i * 0.02, 0.16], [0, 0.1, 0.27]], 0.02, { color: RK.bone, mat: 'bone', sides: 4, subdiv: 1, tip: 0.008 }), pos: [0.36 + i * 0.105, 0, -0.26] })),
    { shape: 'loft', bone: B, path: [[0.3, 0.03, -0.28, 0.03], [0.56, 0.05, -0.3, 0.034], [0.86, 0.02, -0.28, 0.026]], sides: 5, color: RK.bone, shade: 0.85, mat: 'bone' },
  ];
  for (let i = 0; i < 2; i++) {
    const a = hash(v + i) * 180;
    out.push(...place([{ shape: 'loft', bone: B, path: [[-0.22, 0.03, 0, 0.036], [-0.16, 0.03, 0, 0.018], [0.16, 0.03, 0, 0.018], [0.22, 0.03, 0, 0.038]], sides: 5, color: RK.bone, shade: 0.9, mat: 'bone' }], { bone: B, pos: [-0.36 + i * 0.2, 0, 0.2 + i * 0.16], rot: [0, a, 0] }));
  }
  return v % 2 ? place(out, { bone: B, rot: [0, 140, 0], scale: 0.95 }) : out;
};

/** Ridge tent of patched canvas: open towards the front, a bedroll and a lamp inside, guy ropes and pegs. */
export const tent = (v: number): P[] => {
  const c = [RK.canvas, RK.canvasDark, 0x9a8f7e][v % 3] as number;
  const w = 1.18;
  const h = 1.72;
  const l = 1.35;
  const side = (s: number): P =>
    sheet(
      (u, q) => {
        const sag = Math.sin(u * Math.PI) * 0.09 * (0.4 + q) + Math.sin(q * Math.PI) * 0.09;
        return [s * (q * w - Math.sin(q * Math.PI) * 0.05), h - Math.sin(u * Math.PI) * 0.12 - q * (h - 0.04) - sag * 0.5 * (1 - q), (0.5 - u) * s * 2 * l];
      },
      7,
      5,
      c,
      { mat: 'leather', band: (u, q) => (q > 0.84 ? 0.72 : u > 0.42 && u < 0.6 && q > 0.35 && q < 0.7 ? 0.78 : 1) },
    );
  return [
    side(1),
    side(-1),
    // back wall and the folded entrance flaps
    sheet((u, q) => [(u - 0.5) * 2 * w * q, h - 0.1 - q * (h - 0.12), -l * 0.92], 4, 4, c, { mat: 'leather', shade: 0.8 }),
    ...[-1, 1].map((s) => sheet((u, q) => [s * (0.08 + q * w * 0.92 - u * 0.24 * q), h - 0.06 - q * (h - 0.1), l * 0.98 + Math.sin(u * 7) * 0.05 + 0.05], 4, 5, c, { mat: 'leather', shade: 1.12 })),
    beam([-0.06, 0, l + 0.06], [0.02, h + 0.22, l + 0.02], 0.036, v, { round: true }),
    beam([0.05, 0, -l], [0, h + 0.12, -l], 0.036, v + 1, { round: true }),
    beam([0.02, h - 0.02, l + 0.12], [0, h - 0.04, -l - 0.08], 0.03, v + 2, { round: true }),
    rope([0.02, h + 0.05, l], [0.34, 0.02, l + 0.95], 0.03, 0.013),
    ...[-1, 1].flatMap((s) => [0.6, -0.5].map((z) => rope([s * w * 0.72, 0.54, z], [s * (w + 0.42), 0.02, z + 0.1], 0.02, 0.012))),
    { shape: 'loft', bone: B, path: [[-0.22, 0.09, 0.62, 0.09, 0.24], [-0.24, 0.1, -0.1, 0.1, 0.27], [-0.22, 0.1, -0.9, 0.09, 0.25]], side: [0, 1, 0], sides: 8, power: 3, color: RK.red, shade: 0.9, mat: 'cloth' },
    { shape: 'crystal', bone: B, r: 0.08, h: 0.22, sides: 6, pos: [0.34, 0.2, 0.52], color: RK.gold, emissive: 1 },
    { shape: 'cyl', bone: B, r: 0.1, h: 0.05, sides: 6, pos: [0.34, 0.06, 0.52], color: RK.iron, mat: 'metal' },
    { shape: 'cone', bone: B, r: 0.1, h: 0.07, sides: 6, pos: [0.34, 0.31, 0.52], color: RK.iron, mat: 'metal' },
  ];
};
