/** What the campaign left lying in the ash: graves made of sword hilts, wrecks, banners, tallies, the waiting hollow. */
import { AK } from './palette';
import { B, bar, box, CLEAN, crest, ember, fire, hash, lump, tally } from './shapes';
import type { P, V3 } from './shapes';
import { place } from '../../../models/compose';

/** One hilt: the blade is in the ground, a number hangs on a wire. */
const hilt = (x: number, z: number, h: number, seed: number, tagged = true): P[] => {
  const lean = (hash(seed) - 0.5) * 26;
  const yaw = (hash(seed + 1) - 0.5) * 60;
  const local: P[] = [
    { shape: 'extrude', bone: B, outline: [[-0.045, -0.2], [0.045, -0.2], [0.05, h * 0.52], [-0.05, h * 0.52]], depth: 0.03, color: AK.ironLight, mat: 'metal', smooth: 0 },
    { shape: 'extrude', bone: B, outline: [[-0.19, 0.0], [0.19, 0.02], [0.17, 0.07], [0, 0.05], [-0.18, 0.06]], depth: 0.055, pos: [0, h * 0.52, 0], color: AK.iron, mat: 'metal', smooth: 0 },
    bar([0, h * 0.55, 0], [0, h * 0.9, 0], 0.026, AK.leather, { mat: 'leather' }),
    { shape: 'sphere', bone: B, r: 0.045, detail: 0, pos: [0, h * 0.95, 0], color: AK.iron, mat: 'metal' },
    ...(tagged ? [bar([0.13, h * 0.54, 0.02], [0.16, h * 0.4, 0.04], 0.006, AK.ironLight, { sides: 3 }), box([0.1, 0.13, 0.014], [0.165, h * 0.32, 0.05], AK.brass, { rot: [0, 0, 12] })] : []),
  ];
  return place(local, { bone: B, pos: [x, 0, z], rot: [lean * 0.4, yaw, lean] });
};
export const swordHilt = (v: number): P[] => [...hilt(0, 0, 0.62 + hash(v) * 0.14, v * 5 + 1), lump([0, 0, 0.02], [0.24, 0.08, 0.2], v, AK.ash, { detail: 0 })];
export const swordRow = (v: number): P[] => [
  ...[0, 1, 2, 3, 4].filter((i) => !(v % 3 === 1 && i === 3)).flatMap((i) => hilt(-0.76 + i * 0.38, (hash(v + i) - 0.5) * 0.12, 1.02 + hash(v * 3 + i) * 0.2, v * 11 + i * 3, i % 2 === 0)),
  lump([0, -0.02, 0], [1.02, 0.12, 0.3], v + 3, AK.ash, { smooth: 40 }),
];

/** War banner: pole, crossbar, scorched cloth with hammer and flame. */
export const warBanner = (v: number): P[] => {
  const s = v % 2 ? 1 : -1;
  const cloth: number[] = [];
  const nu = 6;
  const nv = 7;
  const f = (u: number, w: number): V3 => [(u - 0.5) * (1.06 - w * 0.1), 2.72 - w * (1.62 + (Math.sin(u * 11 + v) + Math.sin(u * 23 + v * 2)) * 0.13 * (w > 0.99 ? 1 : 0)), 0.12 + Math.sin(u * 6.2 + v + w * 1.8) * 0.07 * w + w * 0.05];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = f(i / nu, j / nv);
    const b = f(i / nu, (j + 1) / nv);
    const c = f((i + 1) / nu, (j + 1) / nv);
    const d = f((i + 1) / nu, j / nv);
    cloth.push(...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c);
  }
  return place([
    bar([0, -0.2, 0], [0.02, 3.1, 0], 0.045, AK.wood, { mat: 'wood', sides: 6 }),
    bar([-0.62, 2.74, 0.06], [0.62, 2.76, 0.06], 0.032, AK.wood, { mat: 'wood' }),
    { shape: 'tris', bone: B, tris: cloth, color: AK.cloth, mat: 'cloth', smooth: 50 },
    ...crest([0, 2.02, 0.24], [2, 0, 0], 0.62, AK.brass, 0.025),
    { shape: 'crystal', bone: B, r: 0.07, h: 0.4, sides: 4, pos: [0.02, 3.24, 0], color: AK.iron, mat: 'metal' },
    ember([[-0.44, 1.18, 0.2], [-0.2, 1.05, 0.22], [0.02, 1.14, 0.22]], 0.014),
    lump([0, 0, 0], [0.34, 0.16, 0.3], v, AK.basaltDark),
  ], { bone: B, rot: [0, 0, 3 * s] });
};

/** Siege engine that died on the way: a ram house on broken wheels, ribs in the air. */
export const siegeWreck = (v: number): P[] => {
  const w = (x: number, y: number, z: number, r: number, rot: V3): P[] => place([
    { shape: 'torus', bone: B, r, tube: 0.085, segs: 14, sides: 5, rot: [90, 0, 0], color: AK.charLight, mat: 'wood' },
    ...[0, 45, 90, 135].map((a): P => box([0.1, r * 1.9, 0.08], [0, 0, 0], AK.char, { rot: [0, 0, a], mat: 'wood' })),
    { shape: 'cyl', bone: B, r: 0.15, h: 0.24, sides: 7, rot: [90, 0, 0], color: AK.iron, mat: 'metal' },
  ], { bone: B, pos: [x, y, z], rot });
  const rib = (x: number, h: number, tilt: number): P[] => [
    { shape: 'loft', bone: B, path: [[x, 0.4, 0.95, 0.09], [x + tilt * 0.1, h * 0.72, 0.8, 0.09], [x + tilt * 0.3, h, 0.1, 0.07]], sides: 5, subdiv: 1, color: AK.char, mat: 'wood' },
    { shape: 'loft', bone: B, path: [[x, 0.4, -0.95, 0.09], [x + tilt * 0.1, h * 0.76, -0.75, 0.09], [x + tilt * 0.3, h, 0.02, 0.07]], sides: 5, subdiv: 1, color: AK.charLight, mat: 'wood' },
  ];
  return place([
    { shape: 'rbox', bone: B, segs: 0, size: [3.7, 0.26, 0.3], pos: [0, 0.55, 0.92], round: 0.15, rot: [0, 0, 5], color: AK.charLight, mat: 'wood' },
    { shape: 'rbox', bone: B, segs: 0, size: [3.4, 0.26, 0.3], pos: [0.1, 0.5, -0.92], round: 0.15, rot: [0, 0, 4], color: AK.char, mat: 'wood' },
    ...rib(-1.35, 1.75, 1), ...rib(-0.45, 1.9, 1), ...rib(0.5, 1.6, -1), ...rib(1.35, 1.1, 2),
    bar([-1.6, 1.76, 0.06], [0.7, 1.86, 0.06], 0.08, AK.char, { mat: 'wood' }),
    // charred boarding, half of it gone
    ...[0, 1, 2, 3, 4].map((i): P => box([0.36, 0.95 - (i % 2) * 0.3, 0.06], [-1.3 + i * 0.4, 1.2 + (i % 3) * 0.08, 0.72 - (i % 2) * 0.05], i % 2 ? AK.char : AK.charLight, { rot: [-26, 0, (hash(v + i) - 0.5) * 12], mat: 'wood' })),
    // the ram: iron head with the hammer mark
    { shape: 'loft', bone: B, path: [[-1.9, 0.9, 0, 0.2], [0.8, 1.16, 0, 0.22], [2.0, 0.86, 0, 0.21]], sides: 7, color: AK.wood, mat: 'wood' },
    { shape: 'loft', bone: B, path: [[1.9, 0.88, 0, 0.25], [2.25, 0.8, 0, 0.3], [2.5, 0.74, 0, 0.12]], sides: 6, subdiv: 0, color: AK.iron, mat: 'metal' },
    ...w(-1.3, 0.62, 1.2, 0.62, [0, 4, 0]), ...w(1.2, 0.5, 1.22, 0.62, [0, -8, 0]), ...w(1.9, 0.12, -1.5, 0.62, [84, 0, 20]),
    lump([-0.4, 0, 0.4], [1.7, 0.24, 1.2], v + 5, AK.ash, { smooth: 40 }),
    ember([[-0.9, 0.7, 1.09], [-0.4, 0.74, 1.09], [0.1, 0.72, 1.09]], 0.03),
    ...fire([0.9, 0.5, 0.3], 0.2, 0.6, 3, v),
  ], { bone: B, rot: [0, v % 2 ? 0 : 180, 0] });
};

export const powderKeg = (v: number): P[] => [
  { shape: 'lathe', bone: B, profile: [[0, 0.02], [0.24, 0.02], [0.27, 0.06], [0.32, 0.4], [0.27, 0.74], [0.24, 0.78], [0, 0.76]], sides: 14, lobes: 14, lobeDepth: 0.025, rot: [0, v * 30, 0], color: 0x5e4335, mat: 'wood' },
  ...[0.14, 0.64].map((y): P => ({ shape: 'torus', bone: B, r: 0.292, tube: 0.022, segs: 14, sides: 4, pos: [0, y, 0], color: AK.iron, mat: 'metal' })),
  { shape: 'lathe', bone: B, profile: [[0.322, 0.33], [0.33, 0.4], [0.322, 0.47]], sides: 14, color: 0xb3473f, mat: 'cloth' },
  { shape: 'loft', bone: B, path: [[0.06, 0.76, 0, 0.018], [0.12, 0.92, 0.04, 0.018], [0.2, 0.96, 0.08, 0.014]], sides: 4, subdiv: 1, color: AK.ashLight, mat: 'cloth' },
  { shape: 'sphere', bone: B, r: 0.04, detail: 0, pos: [0.21, 0.97, 0.085], color: AK.emberHot, emissive: 1 },
  ...fire([0.21, 0.97, 0.085], 0.04, 0.14, 1, 1),
];

/** Upright slab covered with strokes: one for every man. Used from the parade ground to the lectern of the priest. */
export const tallyStone = (v: number): P[] => {
  const h = 1.7 + hash(v) * 0.4;
  return place([
    { shape: 'extrude', bone: B, outline: [[-0.52, -0.1], [0.5, -0.1], [0.54, h * 0.6], [0.4, h], [-0.06, h * 1.06], [-0.46, h * 0.94], [-0.56, h * 0.4]], depth: 0.3, bevel: 0.05, color: AK.basalt, mat: 'stone', gloss: CLEAN, smooth: 0 },
    ...tally(40, -0.42, h * 0.82, 0.166, 0.2, AK.ashLight, { per: 15 }),
    ...(v % 2 ? [ember([[-0.5, 0.2, 0.15], [-0.2, 0.32, 0.165], [0.06, 0.16, 0.165]], 0.02)] : []),
    lump([0, 0, 0.06], [0.72, 0.14, 0.42], v + 2, AK.ash, { smooth: 40 }),
  ], { bone: B, rot: [-5, 0, v % 2 ? 4 : -3] });
};

/** One waiting hollow soldier, all outline: helm, narrow shoulders, sword held upright before him. */
export const hollow = (x: number, z: number, seed: number, o: { s?: number; bow?: boolean; tone?: number } = {}): P[] => {
  const s = (o.s ?? 1) * (0.96 + hash(seed) * 0.08);
  const c = o.tone ?? (seed % 2 ? AK.ashDark : AK.fortDark);
  const out: P[] = [
    { shape: 'loft', bone: B, path: [[0, 0, 0, 0.24, 0.2], [0, 0.6, 0, 0.19, 0.15], [0, 1.0, 0, 0.18, 0.14], [0, 1.36, 0, 0.25, 0.15], [0, 1.52, 0, 0.09, 0.08]], sides: 7, subdiv: 0, color: c, mat: 'metal', smooth: 24 },
    { shape: 'loft', bone: B, path: [[0, 1.48, 0.01, 0.1, 0.11], [0, 1.62, 0.02, 0.13, 0.145], [0, 1.78, 0.0, 0.1, 0.11], [0, 1.82, 0, 0.04, 0.04]], sides: 7, subdiv: 0, color: c, shade: 1.12, mat: 'metal', smooth: 24 },
    box([0.2, 0.035, 0.06], [0, 1.62, 0.145], AK.black, { mat: 'cloth' }),
  ];
  if (o.bow) out.push(
    { shape: 'torus', bone: B, r: 0.52, tube: 0.022, segs: 10, sides: 4, arc: 150, pos: [0.28, 1.28, 0.36], rot: [0, 78, 90], color: AK.wood, mat: 'wood' },
    bar([0.24, 1.4, 0], [0.3, 1.26, 0.4], 0.05, c, { mat: 'leather' }),
    bar([-0.24, 1.4, 0], [-0.02, 1.24, 0.24], 0.05, c, { mat: 'leather' }),
  );
  else out.push(
    bar([-0.25, 1.38, 0], [-0.03, 1.02, 0.24], 0.055, c, { mat: 'leather' }),
    bar([0.25, 1.38, 0], [0.03, 1.02, 0.24], 0.055, c, { mat: 'leather' }),
    { shape: 'extrude', bone: B, outline: [[-0.035, -0.05], [0.035, -0.05], [0.03, 0.72], [0, 0.84], [-0.03, 0.72]], depth: 0.02, pos: [0, 1.06, 0.26], color: AK.ironLight, mat: 'metal', smooth: 0 },
    box([0.24, 0.035, 0.04], [0, 1.08, 0.26], AK.iron),
  );
  return place(out, { bone: B, pos: [x, 0, z], rot: [0, (hash(seed + 3) - 0.5) * 8, 0], scale: s });
};
export const hollowRank = (v: number): P[] => [0, 1, 2, 3, 4, 5].flatMap((i) => hollow(((i % 3) - 1) * 0.86, i < 3 ? 0.45 : -0.55, v * 7 + i * 3)).concat([lump([0, -0.03, 0], [1.5, 0.12, 1.1], v, AK.ash, { smooth: 40 })]);
/** The same men seen from far away. */
export const hollowFar = (v: number): P[] => [0, 1, 2, 3].map((i): P => ({ shape: 'loft', bone: B, path: [[(i - 1.5) * 0.8, 0, (hash(v + i) - 0.5) * 0.2, 0.22, 0.17], [(i - 1.5) * 0.8, 1.35, 0, 0.23, 0.15], [(i - 1.5) * 0.8, 1.5, 0, 0.1, 0.1], [(i - 1.5) * 0.8, 1.8, 0, 0.1, 0.1]], sides: 5, subdiv: 0, color: AK.fortDark, mat: 'metal' }));
/** A dozen hilts as mere crosses: the plain beyond the room is full of them. */
export const gravesFar = (v: number): P[] => Array.from({ length: 6 }, (_, i): P[] => {
  const x = (i - 2.5) * 0.62 + (hash(v + i) - 0.5) * 0.12;
  const h = 0.72 + hash(v * 3 + i) * 0.24;
  const r = (hash(v * 5 + i) - 0.5) * 18;
  return [box([0.07, h, 0.05], [x, h / 2, 0], AK.ironLight, { rot: [0, 0, r] }), box([0.32, 0.06, 0.06], [x - Math.sin(r / 57.3) * h * 0.2, h * 0.7, 0], AK.iron, { rot: [0, 0, r] })];
}).flat();
