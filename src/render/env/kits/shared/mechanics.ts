/** Things to loot, open and operate: chests by rarity, merchant cart, plates, levers, gates, cages, the secret wall. */
import { tine } from '../../../models/anatomy';
import { place, radial } from '../../../models/compose';
import { hash, ivyParts } from '../fluesterwald/growth';
import { arms, at, awning, B, beam, block, boards, brazier, chain, crateBox, flask, glyph, lamp, pair, RK, rope, rubble, sack, sheet, skull, sun, voussoirs, wall } from './build';
import type { P } from './build';

// ── chests ─────────────────────────────────────────────────────────────────────────────────────────────────

interface ChestLook {
  wood: number;
  band: number;
  glow: number;
  w: number;
  h: number;
  d: number;
}
const CHESTS: Record<'common' | 'rich' | 'cursed', ChestLook> = {
  common: { wood: RK.wood, band: RK.iron, glow: RK.gold, w: 1.04, h: 0.46, d: 0.66 },
  rich: { wood: 0x5a2f38, band: RK.gilt, glow: RK.gold, w: 1.24, h: 0.52, d: 0.76 },
  cursed: { wood: 0x3d3546, band: 0x57505f, glow: RK.violet, w: 1.1, h: 0.5, d: 0.7 },
};

/** Coffer with a barrel lid. Closed chests promise light through the seam, opened ones are plundered and dark. */
export const chest = (kind: keyof typeof CHESTS) => (v: number): P[] => {
  const c = CHESTS[kind];
  const open = v === 1;
  const { w, h, d } = c;
  const r = d * 0.52;
  const top = 0.06 + h;
  const metal = (size: [number, number, number], pos: [number, number, number], round = 0.3, shade = 1): P => ({ shape: 'rbox', bone: B, segs: 0, size, pos, round, color: c.band, shade, mat: 'metal', gloss: 0.7 });
  const plank = (size: [number, number, number], pos: [number, number, number]): P => ({ shape: 'rbox', bone: B, segs: 0, size, pos, round: 0.12, color: c.wood, mat: 'wood' });
  const T = 0.075;
  const out: P[] = [
    ...(open
      ? [
          plank([w, h, T], [0, 0.06 + h / 2, d / 2 - T / 2]),
          plank([w, h, T], [0, 0.06 + h / 2, -d / 2 + T / 2]),
          ...pair(plank([T, h, d], [w / 2 - T / 2, 0.06 + h / 2, 0])),
          { shape: 'box', bone: B, size: [w * 0.94, 0.05, d * 0.94], pos: [0, 0.14, 0], color: 0x1c1420, mat: 'cloth' } as P,
        ]
      : [{ shape: 'rbox', bone: B, size: [w, h, d], pos: [0, 0.06 + h / 2, 0], round: 0.08, color: c.wood, mat: 'wood', smooth: 30 } as P]),
    metal([w * 1.06, 0.09, d * 1.08], [0, 0.07, 0], 0.4, 0.8),
    ...[-0.42, 0.42].flatMap((k) => [metal([0.12, h * 1.02, 0.05], [k * w, 0.06 + h / 2, d * 0.52]), metal([0.12, h * 1.02, 0.05], [k * w, 0.06 + h / 2, -d * 0.52])]),
    ...pair({ shape: 'torus', bone: B, r: 0.09, tube: 0.018, segs: 10, sides: 4, pos: [w * 0.55, 0.36, 0], rot: [0, 0, 84], color: c.band, mat: 'metal', gloss: 0.7 } as P),
    metal([w * 1.09, 0.08, 0.1], [0, top - 0.01, d * 0.51]),
    metal([w * 1.09, 0.08, 0.1], [0, top - 0.01, -d * 0.51]),
    ...pair(metal([0.1, 0.08, d * 1.0], [w * 0.495, top - 0.01, 0])),
  ];
  const lid: P[] = [
    { shape: 'lathe', bone: B, profile: [[0.02, -w * 0.52], [r * 0.95, -w * 0.52], [r, -w * 0.46], [r, w * 0.46], [r * 0.95, w * 0.52], [0.02, w * 0.52]], sides: 20, pos: [0, 0, r], rot: [0, 0, 90], scale: [1, 1, 1], color: c.wood, shade: 1.12, mat: 'wood', smooth: 40 },
    ...[-0.42, 0, 0.42].map((k): P => ({ shape: 'lathe', bone: B, profile: [[r, -0.062], [r * 1.07, -0.05], [r * 1.07, 0.05], [r, 0.062]], sides: 20, pos: [k * w, 0, r], rot: [0, 0, 90], color: c.band, mat: 'metal', gloss: 0.8 })),
  ];
  if (kind === 'rich') lid.push(...radial({ shape: 'crystal', bone: B, r: 0.03, h: 0.17, sides: 4, color: RK.gilt, mat: 'metal', gloss: 0.8 }, 7, 0, {}).map((p, i): P => ({ ...p, pos: [(i - 3) * 0.17, r * 1.08, r], rot: [0, 0, 0] })));
  if (kind === 'cursed') lid.push(...pair({ ...tine(B, [[0.3, r * 0.9, r], [0.46, r * 1.5, r - 0.04], [0.42, r * 2.1, r + 0.08]], 0.06, { color: 0x2b2530, mat: 'bone', sides: 6 }) } as P));
  if (open) {
    // the lid leans back on its hinges: a hollow half barrel; a few coins and the lining are all that is left
    const ring = (ro: number, ri: number): [number, number][] => {
      const o: [number, number][] = [];
      for (let i = 0; i <= 10; i++) o.push([Math.cos((i / 10) * Math.PI) * ro, Math.sin((i / 10) * Math.PI) * ro]);
      for (let i = 10; i >= 0; i--) o.push([Math.cos((i / 10) * Math.PI) * ri, Math.sin((i / 10) * Math.PI) * ri]);
      return o;
    };
    const half = ring(r, 0.001).slice(0, 11);
    const slice = (outline: [number, number][], depth: number, x: number, color: number, metalic: boolean, shade = 1): P => ({ shape: 'extrude', bone: B, outline, depth, pos: [x, 0, r], rot: [0, 90, 0], color, shade, mat: metalic ? 'metal' : 'wood', gloss: metalic ? 0.8 : undefined, smooth: 30 });
    const hollow: P[] = [
      slice(ring(r, r - 0.06), w * 1.02, 0, c.wood, false, 1.12),
      ...[-0.5, 0.5].map((k) => slice(half, 0.05, k * w, c.wood, false, 0.95)),
      ...[-0.42, 0, 0.42].map((k) => slice(ring(r * 1.07, r * 0.98), 0.12, k * w, c.band, true)),
    ];
    out.push(...place(hollow, { bone: B, pos: [0, top + 0.03, -d * 0.52], rot: [-98, 0, 0] }));
    for (let i = 0; i < 9; i++) out.push({ shape: 'cyl', bone: B, r: 0.055, h: 0.018, sides: 8, pos: [(hash(i + 3) - 0.5) * w * 0.72, 0.18 + hash(i + 5) * 0.03, (hash(i + 9) - 0.5) * d * 0.62], rot: [hash(i) * 40, 0, hash(i + 1) * 40], color: RK.gilt, mat: 'metal', gloss: 0.9 });
    out.push(sheet((u, q) => [(u - 0.2) * 0.5, q < 0.3 ? top + 0.045 : top + 0.045 - (q - 0.3) * 0.46, d * 0.42 + Math.min(q, 0.3) * 0.62 + Math.sin(u * 9) * 0.025 * q], 6, 4, kind === 'cursed' ? RK.plum : RK.red));
    if (kind === 'rich') out.push(...pair({ shape: 'crystal', bone: B, r: 0.055, h: 0.12, sides: 6, pos: [0.33, 0.32, d * 0.53], rot: [90, 0, 0], color: 0xa8324a, mat: 'crystal', gloss: 0.9 } as P));
    return out;
  }
  out.push(...place(lid, { bone: B, pos: [0, h + 0.08, -r] }));
  // light through the seam, the eclipse as the lock
  out.push({ shape: 'box', bone: B, size: [w * 0.98, 0.026, 0.02], pos: [0, h + 0.105, d * 0.555], color: c.glow, emissive: 1 }, ...sun(kind === 'rich' ? 0.135 : 0.1, [0, h + 0.04, d * 0.6], [90, 0, 0], c.glow, 1));
  if (kind === 'cursed') {
    out.push(...chain([-w * 0.62, 0.06, 0.42], [w * 0.3, h + r + 0.12, -0.12], -0.22, 9, 0.052, 0x6a6472), ...chain([w * 0.62, 0.06, 0.4], [-w * 0.3, h + r + 0.12, -0.14], -0.22, 9, 0.052, 0x6a6472), glyph(2, [-0.3, 0.3, d * 0.55], [0, 0, 0], 1, RK.violet), glyph(3, [0.3, 0.3, d * 0.55], [0, 0, 0], 1, RK.violet));
  } else if (kind === 'rich') {
    out.push(...pair({ shape: 'crystal', bone: B, r: 0.055, h: 0.12, sides: 6, pos: [0.33, 0.32, d * 0.53], rot: [90, 0, 0], color: 0xa8324a, mat: 'crystal', gloss: 0.9 } as P));
  }
  return out;
};

// ── merchant ───────────────────────────────────────────────────────────────────────────────────────────────

const wheel = (x: number, y: number, z: number, r: number, yaw: number, lean = 0): P[] =>
  place(
    [
      { shape: 'torus', bone: B, r, tube: 0.045, segs: 18, sides: 5, rot: [90, 0, 0], color: RK.woodDark, mat: 'wood' },
      { shape: 'cyl', bone: B, r: 0.08, h: 0.14, sides: 8, rot: [90, 0, 0], color: RK.iron, mat: 'metal' },
      ...[0, 30, 60, 90, 120, 150].map((a): P => ({ shape: 'box', bone: B, size: [0.045, r * 1.94, 0.04], rot: [0, 0, a], color: RK.wood, mat: 'wood' })),
    ],
    { bone: B, pos: [x, y, z], rot: [lean, yaw, 0] },
  );

/** Quendel's cart: striped canopy, counter with scales, a crooked mast of lanterns — open wherever people trade. */
export const merchant = (_v: number): P[] => [
  ...boards(7, 0.3, 0.07, 0.98, [0, 0.74, 0], [0, 0, 1.5], 5),
  beam([-1.06, 0.66, 0.44], [1.06, 0.7, 0.44], 0.055, 1),
  beam([-1.06, 0.66, -0.44], [1.06, 0.7, -0.44], 0.055, 2),
  ...boards(6, 0.34, 0.05, 0.46, [0, 0.95, -0.46], [90, 0, 0], 8, RK.woodDark),
  ...wheel(-0.92, 0.45, 0.56, 0.45, 4),
  ...wheel(0.92, 0.45, 0.56, 0.45, -3),
  ...wheel(-0.92, 0.45, -0.56, 0.45, 0),
  beam([1.0, 0.62, 0.2], [1.72, 0.16, 0.36], 0.04, 4, { round: true }),
  beam([1.0, 0.62, -0.2], [1.72, 0.16, -0.3], 0.04, 5, { round: true }),
  ...[-1, 1].flatMap((s) => [beam([s * 0.98, 0.7, -0.42], [s * 1.0, 2.34, -0.5], 0.042, s + 9), beam([s * 0.98, 0.7, 0.42], [s * 1.04, 2.1, 0.12], 0.036, s + 12)]),
  ...awning(0, 2.3, 2.42, -0.62, 2.06, 0.2, 0x574a5c, 2, 0.3),
  // counter goods
  ...at([{ shape: 'cyl', bone: B, r: 0.02, h: 0.5, sides: 6, pos: [0, 0.27, 0], color: RK.gilt, mat: 'metal', gloss: 0.8 }, { shape: 'cyl', bone: B, r: 0.1, r2: 0.05, h: 0.05, sides: 10, pos: [0, 0.03, 0], color: RK.gilt, mat: 'metal', gloss: 0.8 }, { shape: 'box', bone: B, size: [0.46, 0.025, 0.025], pos: [0, 0.5, 0], rot: [0, 0, 7], color: RK.gilt, mat: 'metal', gloss: 0.8 }, ...[-1, 1].map((s): P => ({ shape: 'lathe', bone: B, profile: [[0.0, 0], [0.1, 0.03], [0.11, 0.05], [0.09, 0.045], [0, 0.015]], sides: 10, pos: [s * 0.21, 0.24 + s * 0.05, 0], color: RK.gilt, mat: 'metal', gloss: 0.8 })), ...[-1, 1].map((s): P => ({ shape: 'cone', bone: B, r: 0.09, h: 0.2, sides: 3, pos: [s * 0.21, 0.29 + s * 0.05, 0], color: RK.rope, shade: 0.7, mat: 'cloth' }))], [-0.1, 0.78, 0.26], 8),
  ...flask(-0.66, 0.78, 0.3, 1, 0, 0x9c3f45),
  ...flask(-0.5, 0.78, 0.36, 0.85, 1, 0x3f7f86),
  ...flask(-0.78, 0.78, 0.12, 1.1, 2, 0x6f8a4e),
  ...flask(-0.42, 0.78, 0.14, 0.9, 0, 0x7b5a9a),
  ...at(arms('shield', [0, 0.36, 0], [-14, 0, 0], 0.72), [0.44, 0.78, -0.24]),
  ...at(arms('sword', [0, 0, 0], [0, 0, -72], 0.9), [0.24, 0.82, 0.34], 10),
  ...at([{ shape: 'sphere', bone: B, r: 0.09, detail: 2, pos: [0, 0.14, 0], color: RK.disc, mat: 'crystal', gloss: 0.9 }, { shape: 'torus', bone: B, r: 0.12, tube: 0.014, segs: 16, sides: 4, pos: [0, 0.14, 0], rot: [76, 0, 0], color: RK.gold, emissive: 1 }], [0.74, 0.78, 0.2]),
  // under the wheels and around
  ...crateBox(-1.42, 0.3, 0.5, 14),
  ...sack(1.38, 0.62, 0.95, 20),
  ...sack(1.62, 0.34, 0.8, 80, RK.canvasDark),
  ...at(skull([0, 0, 0], [10, 0, 0], 0.5, 0.8), [0, 1.1, -0.4]),
  // mast with lamps
  beam([-1.02, 2.2, -0.5], [-1.2, 3.1, -0.42], 0.034, 21, { round: true }),
  beam([-1.18, 2.98, -0.42], [-0.62, 3.08, -0.1], 0.022, 22, { round: true }),
  ...lamp([-0.66, 3.05, -0.12], 1),
  ...lamp([1.06, 1.98, 0.62], 0.85),
  rope([-1.18, 3.0, -0.42], [1.0, 2.4, -0.5], 0.3, 0.012),
  ...[0.2, 0.38, 0.56, 0.74].map((u, i): P => ({ shape: 'extrude', bone: B, outline: [[-0.09, 0], [0.09, 0], [0, -0.2]], depth: 0.015, pos: [-1.18 + 2.18 * u, 3.0 - 0.6 * u - Math.sin(u * Math.PI) * 0.3, -0.42 - 0.08 * u], rot: [0, 6, -14], color: [RK.red, RK.ochre, RK.blue, RK.green][i] as number, mat: 'cloth', smooth: 0 })),
];

// ── mechanisms ─────────────────────────────────────────────────────────────────────────────────────────────

/** Pressure plate: raised with a dull ring, or sunk flush with a burning one. */
export const plate = (v: number): P[] => {
  const on = v === 1;
  const y = on ? 0.012 : 0.1;
  const out: P[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 360;
    out.push(...place([block(0.6, 0.09, 0.26, 0, 0, 0.94, 801 + i, { tone: i % 3 ? RK.stoneDark : RK.stone })], { bone: B, rot: [0, a, 0] }));
  }
  out.push(
    { shape: 'cyl', bone: B, r: 0.78, r2: 0.75, h: 0.12, sides: 22, pos: [0, y, 0], color: on ? RK.stone : RK.stoneLight, mat: 'stone', gloss: 0.055, smooth: 30 },
    { shape: 'torus', bone: B, r: 0.62, tube: 0.026, segs: 32, sides: 4, pos: [0, y + 0.06, 0], color: on ? RK.cyan : RK.gilt, emissive: on ? 1 : undefined, mat: on ? undefined : 'metal', gloss: 0.7 },
    { shape: 'cyl', bone: B, r: 0.2, h: 0.02, sides: 18, pos: [0, y + 0.066, 0], color: RK.disc, mat: 'metal' },
    { shape: 'torus', bone: B, r: 0.225, tube: 0.022, segs: 20, sides: 4, pos: [0, y + 0.066, 0], color: on ? RK.cyan : RK.gilt, emissive: on ? 1 : undefined, mat: on ? undefined : 'metal', gloss: 0.7 },
    ...radial({ shape: 'extrude', bone: B, outline: [[-0.035, 0], [0.035, 0], [0, 0.26]], depth: 0.02, rot: [90, 0, 0], color: on ? RK.cyan : RK.gilt, emissive: on ? 1 : undefined, mat: on ? undefined : 'metal', gloss: 0.7, smooth: 0 }, 12, 0.29, { y: y + 0.066 }),
  );
  return out;
};

/** Floor lever in a cogged housing; the lamp on top shows whether it was thrown. */
export const lever = (v: number): P[] => {
  const on = v === 1;
  const arm: P[] = [
    { shape: 'loft', bone: B, path: [[0, 0, 0, 0.045], [0, 0.5, 0, 0.034], [0, 0.86, 0, 0.03]], sides: 6, color: RK.iron, mat: 'metal', gloss: 0.5 },
    { shape: 'loft', bone: B, path: [[0, 0.68, 0, 0.05], [0, 0.96, 0, 0.055]], sides: 7, color: 0x5c3a33, mat: 'leather' },
    { shape: 'sphere', bone: B, r: 0.07, detail: 1, pos: [0, 1.0, 0], color: on ? RK.gold : RK.gilt, emissive: on ? 1 : undefined, mat: on ? undefined : 'metal', gloss: 0.8 },
  ];
  return [
    block(0.86, 0.2, 0.62, 0, 0, 0, 851, { tone: RK.stoneDark }),
    ...pair({ shape: 'extrude', bone: B, outline: [[-0.3, 0], [0.3, 0], [0.24, 0.22], [0, 0.34], [-0.24, 0.22]], depth: 0.07, pos: [0, 0.2, 0.13], color: RK.iron, mat: 'metal', gloss: 0.5, smooth: 20 } as P).map((p, i): P => ({ ...p, pos: [0, 0.2, i ? -0.13 : 0.13] })),
    { shape: 'cyl', bone: B, r: 0.15, h: 0.16, sides: 9, pos: [0, 0.36, 0], rot: [90, 0, 0], color: RK.gilt, mat: 'metal', gloss: 0.7, smooth: 0 },
    ...[0, 1, 2, 3, 4, 5, 6].map((i): P => ({ shape: 'box', bone: B, size: [0.06, 0.07, 0.12], pos: [Math.cos(i * 0.9) * 0.17, 0.36 + Math.sin(i * 0.9) * 0.17, 0], rot: [0, 0, i * 51.4], color: RK.gilt, shade: 0.8, mat: 'metal', gloss: 0.6 })),
    ...place(arm, { bone: B, pos: [0, 0.36, 0], rot: [0, 0, on ? -46 : 42] }),
    { shape: 'crystal', bone: B, r: 0.05, h: 0.12, sides: 5, pos: [on ? 0.32 : -0.32, 0.27, 0.24], color: on ? RK.cyan : 0x9c3f32, emissive: on ? 1 : undefined, gloss: 0.6 },
    ...rubble(3, 0.5, 0.66, 27),
  ];
};

/** Gate between two piers. Closed: a spiked grille with the eclipse as its boss; open: drawn up under the lintel. */
export const gate = (v: number): P[] => {
  const open = v === 1;
  const lift = open ? 2.02 : 0;
  const out: P[] = [];
  for (const s of [-1, 1]) {
    out.push(...wall(s * 1.5 - 0.36, s * 1.5 + 0.36, 0, 0, [7, 7], { thick: 0.74, course: 0.38, bond: 0.7, seed: 880 + s * 7 }), block(0.96, 0.16, 0.96, s * 1.5, 2.66, 0, 870 + s, { tone: RK.stoneDark }));
    out.push(...brazier(s * 1.5, 0, 0.2, 0.72, 2.82, open));
  }
  out.push(...voussoirs(0, 2.1, 0, 1.24, 9, { a0: 14, a1: 166, size: [0.34, 0.44, 0.6], key: true, seed: 890 }));
  const bars: P[] = [];
  for (let i = 0; i < 7; i++) {
    const x = -0.96 + i * 0.32;
    const h = open ? 1.05 : 2.5 - Math.abs(i - 3) * 0.1;
    bars.push({ shape: 'loft', bone: B, path: [[x, 0.18, 0, 0.034], [x, h, 0, 0.034]], sides: 5, capEnd: 'flat', color: RK.iron, mat: 'metal', gloss: 0.6 }, { shape: 'cone', bone: B, r: 0.055, h: 0.2, sides: 4, pos: [x, 0.2, 0], rot: [180, 0, 0], color: RK.steel, mat: 'metal', gloss: 0.7 });
  }
  for (const y of open ? [0.4, 0.86] : [0.5, 1.2, 1.9]) bars.push({ shape: 'box', bone: B, size: [2.06, 0.085, 0.06], pos: [0, y, 0.02], color: RK.iron, mat: 'metal', gloss: 0.6 });
  if (!open) bars.push(...sun(0.25, [0, 1.2, 0.09], [90, 0, 0], RK.ember, 1), ...radial({ shape: 'crystal', bone: B, r: 0.028, h: 0.16, sides: 4, color: RK.gilt, mat: 'metal', gloss: 0.8 }, 1, 0).flatMap((p) => [0, 45, 90, 135, 180, 225, 270, 315].map((a): P => ({ ...p, pos: [Math.sin((a * Math.PI) / 180) * 0.37, 1.2 + Math.cos((a * Math.PI) / 180) * 0.37, 0.09], rot: [0, 0, -a] }))));
  out.push(...at(bars, [0, lift, 0.05]));
  if (open) out.push(...chain([-1.02, 2.4, 0.42], [-1.1, 0.3, 0.44], 0, 12, 0.05));
  return out;
};

/** Prisoner's cage hanging low from its own gallows: a soul light inside, or an empty cage with its door swung wide. */
export const cage = (v: number): P[] => {
  const open = v === 1;
  const bar = (a: number): P => ({ shape: 'loft', bone: B, path: [[0, 0.16, 0.66, 0.026], [0, 0.9, 0.72, 0.026], [0, 1.5, 0.6, 0.026], [0, 1.92, 0.12, 0.024]], sides: 5, subdiv: 1, capStart: 'none', capEnd: 'none', rot: [0, a, 0], color: RK.iron, mat: 'metal', gloss: 0.5 });
  const out: P[] = [
    { shape: 'cyl', bone: B, r: 0.76, r2: 0.72, h: 0.12, sides: 16, pos: [0, 0.1, 0], color: RK.woodDark, mat: 'wood' },
    { shape: 'torus', bone: B, r: 0.74, tube: 0.045, segs: 22, sides: 5, pos: [0, 0.15, 0], color: RK.iron, mat: 'metal', gloss: 0.5 },
    { shape: 'torus', bone: B, r: 0.725, tube: 0.03, segs: 22, sides: 4, pos: [0, 0.98, 0], color: RK.iron, mat: 'metal', gloss: 0.5, arc: 296, rot: [0, open ? -122 : -122, 0] },
    ...[36, 68, 100, 132, 164, 196, 228, 260, 292, 324].map(bar),
    { shape: 'cone', bone: B, r: 0.15, h: 0.2, sides: 8, pos: [0, 1.88, 0], color: RK.iron, mat: 'metal' },
    { shape: 'torus', bone: B, r: 0.09, tube: 0.022, segs: 10, sides: 4, pos: [0, 2.15, 0], rot: [90, 0, 0], color: RK.iron, mat: 'metal' },
    // straw on the floor
    ...[0, 1, 2, 3, 4, 5].map((i): P => ({ shape: 'box', bone: B, size: [0.5, 0.012, 0.022], pos: [(hash(i) - 0.5) * 0.7, 0.175, (hash(i + 4) - 0.5) * 0.7], rot: [0, hash(i + 8) * 180, 4], color: RK.straw, mat: 'cloth' })),
  ];
  const door: P[] = [-0.24, 0, 0.24].map((x): P => ({ shape: 'loft', bone: B, path: [[x + 0.3, 0.2, 0, 0.026], [x + 0.3, 0.9, 0.05, 0.026], [x * 0.8 + 0.3, 1.5, -0.04, 0.026]], sides: 5, capStart: 'flat', capEnd: 'flat', color: RK.iron, mat: 'metal', gloss: 0.5 }));
  door.push(...[0.24, 0.96, 1.48].map((y, i): P => ({ shape: 'box', bone: B, size: [0.6 - i * 0.05, 0.05, 0.04], pos: [0.3, y, [0, 0.05, -0.04][i] as number], color: RK.iron, mat: 'metal', gloss: 0.5 })), { shape: 'rbox', bone: B, segs: 0, size: [0.16, 0.2, 0.09], pos: [0.56, 0.96, 0.08], round: 0.3, color: RK.gilt, mat: 'metal', gloss: 0.7 });
  out.push(...at(door, [-0.31, 0, 0.66], open ? -118 : 0));
  if (!open) out.push({ shape: 'sphere', bone: B, r: 0.15, detail: 2, pos: [0, 0.86, 0], color: 0xbdfbee, emissive: 1 }, { shape: 'lathe', bone: B, profile: [[0.02, 0.36], [0.1, 0.5], [0.16, 0.78], [0.05, 1.1]], sides: 9, lobes: 3, lobeDepth: 0.25, lobeTwist: 90, color: RK.cyan, emissive: 1 });
  else out.push(...chain([0.0, 0.16, 0.2], [0.34, 0.18, 0.3], 0, 4, 0.05));
  return out;
};

/** A wall that is not one: a breathing crack betrays it. Opened: a jagged breach. */
export const secretWall = (v: number): P[] => {
  const open = v === 1;
  const out: P[] = [
    ...wall(-1.55, 1.55, 0, 0, [5, 6, 6, 5], { seed: 940, course: 0.38, thick: 0.6, gaps: open ? [[-0.62, 0.66, 4]] : undefined }),
    ...place(ivyParts(95, 0.5, 0.34, 1.9, RK.leaf, 26, 0.34), { bone: B, pos: [-0.95, 0, 0] }),
  ];
  if (open) {
    out.push(...rubble(12, 0.35, 1.25, 960, -80, 80), { shape: 'box', bone: B, size: [1.5, 1.62, 0.05], pos: [0, 0.79, -0.2], color: 0x120d1a, mat: 'stone', gloss: 0.055 }, { shape: 'box', bone: B, size: [1.3, 0.03, 0.62], pos: [0.02, 0.015, 0.08], color: 0x1f1828, mat: 'stone', gloss: 0.055 });
  } else {
    out.push({ shape: 'extrude', bone: B, outline: [[-0.08, 0.1], [0.02, 0.14], [-0.04, 0.6], [0.14, 0.92], [0.02, 1.4], [0.12, 2.0], [0.06, 2.02], [-0.06, 1.42], [0.06, 0.96], [-0.12, 0.62]], depth: 0.66, color: RK.violet, emissive: 1, smooth: 0 }, glyph(3, [0.42, 1.2, 0.32], [0, 0, 8], 1.7, RK.violet));
  }
  return out;
};
