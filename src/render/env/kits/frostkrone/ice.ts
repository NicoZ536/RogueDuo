/** Everything that is made of ice: pillars, walls, crystals, icicles, glacier faces, the bridge and the coffin. */
import { FK } from './palette';
import { B, SNOW, clearPrism, crest, cut, floe, fringe, hash, icicle, plate, prism, shard, vein } from './shapes';
import { SILHOUETTE } from './figures';
import { cap, mound, rock } from './nature';
import type { P, V3 } from './shapes';

/**
 * Hexagonal pillar: one clear prism, younger ones around its foot, snow on its head. Twice as high as a man and no
 * more: what fights behind it has to stay in the picture.
 */
const pillarBody = (v: number, h: number, deep: number): P[] => {
  const out: P[] = [...clearPrism(0.74, h - 0.35, v * 7 + 3, { deep, pos: [0, -0.1, 0] })];
  const n = 4 + (v % 3);
  for (let i = 0; i < n; i++) {
    const a = i * (6.283 / n) + v * 1.7 + hash(v + i) * 0.5;
    const d = 0.86 + hash(v + i) * 0.16;
    const r = 0.19 + hash(v * 3 + i) * 0.13;
    const lean = 0.16 + hash(v * 9 + i) * 0.14;
    out.push(...clearPrism(r, 0.5 + hash(v * 5 + i) * 1.5, v * 9 + i, { deep: i % 2 ? FK.iceDeep : 0x7fb0cc, pos: [Math.cos(a) * d, -0.1, Math.sin(a) * d], lean: [Math.cos(a) * lean, Math.sin(a) * lean], head: 0.7 }));
  }
  out.push(cap([0.86, 0.22, 0.8], [0.03, h - 0.24, -0.02], v + 2), mound(1.35, 1.2, 0.2, v + 5));
  return out;
};
export const pillar = (v: number): P[] => pillarBody(v, 3.7, 0x6ba0be);

/** The same with somebody in it: the dark figure shows through every face, the ice around it has cracked. */
export const pillarCracked = (person: boolean) => (v: number): P[] => {
  const out = pillarBody(v, 3.5, person ? 0x86b9d3 : FK.iceDeep);
  for (let i = 0; i < 6; i++) {
    const a = i * 60;
    const s = Math.sin((a * Math.PI) / 180);
    const c = Math.cos((a * Math.PI) / 180);
    const at = (x: number, y: number, d: number): V3 => [s * d + c * x, y, c * d - s * x];
    if (person) {
      const flip = i % 2 ? -1 : 1;
      const o = (flip > 0 ? SILHOUETTE : SILHOUETTE.map(([x, y]): [number, number] => [-x, y]).reverse()).map(([x, y]): [number, number] => [x * 0.78, y * 1.12]);
      out.push(plate(o, 0.02, [s * 0.645, 1.1, c * 0.645], 0x34556e, { rot: [0, a, 0], mat: SNOW, gloss: 0 }));
    }
    // a burst of cracks with crooked rays
    if ((i + v) % 2) continue;
    const cx = (hash(v * 3 + i) - 0.5) * 0.3;
    const cy = 2.25 + hash(v * 7 + i) * 0.5;
    for (let k = 0; k < 4; k++) {
      const b = k * 1.6 + hash(v + i * 3 + k);
      const l = 0.35 + hash(v * 5 + i + k * 3) * 0.55;
      const e = (u: number, j: number): V3 => at(Math.max(-0.33, Math.min(0.33, cx + Math.cos(b + j) * l * u * 0.8)), cy + Math.sin(b + j) * l * u * 1.5, 0.66);
      out.push(vein([e(0, 0), e(0.45, 0.35), e(1, -0.1)], 0.024, FK.snowLight));
    }
  }
  // chips at its foot
  for (let i = 0; i < 4; i++) out.push(floe([0.3, 0.22, 0.26], [Math.cos(i * 1.7 + v) * 1.2, 0.08, Math.sin(i * 1.7 + v) * 1.1], v * 3 + i, { color: i % 2 ? FK.iceLight : FK.ice }));
  return out;
};

/** Group of crystals that give the cold its light: only the tall hearts glow. */
export const frostCrystal = (v: number): P[] => {
  const s = v % 2 ? 1 : -1;
  const out: P[] = [
    shard([0, -0.1, 0], [0.12 * s, 1.25, -0.06], 0.2, FK.glow, { sides: 6, emissive: 0.75, mid: 0.62 }),
    shard([0.24 * s, -0.1, 0.12], [0.52 * s, 0.82, 0.2], 0.14, FK.glow, { sides: 6, emissive: 0.55, mid: 0.6 }),
    shard([-0.22 * s, -0.1, 0.1], [-0.56 * s, 0.7, 0.24], 0.15, FK.iceLight, { sides: 6, mid: 0.6 }),
    shard([-0.1, -0.1, -0.2], [-0.3 * s, 0.92, -0.42], 0.16, FK.ice, { sides: 6, mid: 0.6 }),
    shard([0.05, -0.1, 0.24], [0.02, 0.42, 0.56], 0.12, FK.iceLight, { sides: 6, mid: 0.6 }),
  ];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + v;
    out.push(shard([Math.cos(a) * 0.36, -0.04, Math.sin(a) * 0.32], [Math.cos(a) * 0.62, 0.16 + hash(v + i) * 0.22, Math.sin(a) * 0.56], 0.08, i % 2 ? FK.iceDeep : FK.ice));
  }
  out.push(mound(0.72, 0.62, 0.13, v + 2));
  return out;
};

/** Icicles on an anchor of old ice 3.5 m up, dripped stalagmite underneath. */
export const icicles = (v: number): P[] => {
  const out: P[] = [
    floe([0.92, 0.26, 0.64], [0, 3.7, 0], v + 1, { color: FK.iceDeep }),
    shard([0, -0.05, 0], [0.05, 0.56, 0], 0.26, FK.iceLight, { sides: 6 }),
    shard([0.2, -0.05, 0.1], [0.27, 0.26, 0.14], 0.13, FK.ice),
    shard([-0.2, -0.05, 0.05], [-0.26, 0.32, 0.08], 0.14, FK.ice),
    mound(0.6, 0.55, 0.1, v + 4),
  ];
  const n = 5 + (v % 3);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + v;
    const d = i === 0 ? 0 : 0.24 + (i % 3) * 0.12;
    out.push(icicle([Math.cos(a) * d * 1.3, 3.62, Math.sin(a) * d], i === 0 ? 1.9 : 0.75 + hash(v + i * 3) * 0.95, i === 0 ? 0.13 : 0.09, i % 3 === 1 ? FK.ice : FK.iceLight));
  }
  return out;
};

/** Raised wall of milky ice, 1.8 m wide: grown from the ground in slabs, teeth on top. */
export const iceWall = (v: number): P[] => {
  const out: P[] = [];
  for (let i = 0; i < 5; i++) {
    const x = -0.74 + i * 0.37;
    const h = 2.35 + Math.sin(i * 1.7 + v) * 0.35 + hash(v * 3 + i) * 0.4;
    out.push(prism(x, (hash(v + i) - 0.5) * 0.2, 0.3, h, v * 5 + i, { color: i % 2 ? FK.milk : 0xa9c8d9, tilt: [(hash(v + i * 2) - 0.5) * 9, 30, (i - 2) * -2.4] }));
  }
  for (let i = 0; i < 6; i++) out.push(shard([-0.9 + i * 0.36, -0.05, i % 2 ? 0.36 : -0.34], [-0.96 + i * 0.38, 0.4 + hash(v + i) * 0.5, i % 2 ? 0.5 : -0.48], 0.14, i % 2 ? FK.ice : FK.milk));
  out.push(mound(1.3, 0.7, 0.16, v + 1));
  return out;
};

/** Clear ice over the chasm, 2 m along X. */
export const iceBridge = (v: number): P[] => [
  floe([2.05, 0.2, 1.0], [0, -0.09, 0], v + 1, { color: 0x86b8d2, rot: [0, 0, 0], amp: 0.1 }),
  ...[-0.5, 0.5].map((z, i): P => vein([[-1, 0.02, z], [-0.3, 0.035, z * 0.96], [0.4, 0.03, z * 1.03], [1, 0.02, z]], 0.035, i ? FK.iceLight : FK.snowLight)),
  vein([[-0.8, 0.025, -0.2], [-0.35, 0.03, 0.06], [-0.1, 0.03, -0.08], [0.3, 0.03, 0.2]], 0.018, FK.snowLight, 0.12),
  vein([[-0.35, 0.03, 0.06], [-0.42, 0.03, 0.36]], 0.014, FK.snowLight),
  vein([[-0.1, 0.03, -0.08], [0.12, 0.03, -0.42], [0.5, 0.03, -0.36]], 0.014, FK.snowLight),
  ...fringe(-0.95, 0.95, -0.1, 0.52, 6, 0.6, v + 3, 0.05),
];

/** Frozen spray of a glacier edge towards the camera: knee-high floes. */
export const floeCurb = (v: number): P[] => [
  ...[0, 1, 2].map((i): P => floe([0.78, 0.4 + hash(v + i) * 0.26, 0.62], [-0.68 + i * 0.68, 0.1 + hash(v * 3 + i) * 0.06, (hash(v * 5 + i) - 0.5) * 0.2], v * 7 + i, { color: i % 2 ? FK.ice : FK.iceDeep, amp: 0.3 })),
  cap([1.6, 0.16, 0.42], [0.1, 0.26, -0.16], v + 3),
];

/**
 * A face of layered rock or glacier, 2 m wide, looking towards +Z: staggered columns of facets with ledges, every
 * ledge under snow. One triangle soup, so a whole gorge costs little.
 */
export function faceWall(v: number, o: { h: number; ice: boolean; low?: boolean }): P[] {
  const cols = 4;
  const rows = o.low ? 2 : 5;
  const w = 2.14;
  const tris: number[] = [];
  const tint: number[] = [];
  const cap: number[] = [];
  const h = o.h * (0.92 + hash(v * 7) * 0.2);
  const top = (i: number): number => h * (1 + (hash(v * 11 + i * 5) - 0.5) * (i === 0 || i === cols ? 0 : 0.3));
  const at = (i: number, j: number): V3 => {
    const edge = i === 0 || i === cols;
    const u = j / rows;
    const lean = -u * (o.ice ? 0.55 : 0.7);
    const step = o.ice ? Math.sin((i + (v % 3)) * 1.9) * 0.16 : 0;
    const j0 = hash(v * 31 + i * 7 + j * 13) - 0.5;
    return [
      (i / cols - 0.5) * w + (edge ? 0 : (hash(v * 17 + i * 3 + j * 5) - 0.5) * 0.26),
      u * top(i) + (j > 0 && j < rows ? (hash(v * 13 + i + j * 11) - 0.5) * 0.3 : 0) - 0.12,
      0.32 + lean + (edge ? 0.02 : step + j0 * (o.ice ? 0.3 : 0.42)),
    ];
  };
  const tri = (a: V3, b: V3, c: V3, t: number): void => {
    tris.push(...a, ...b, ...c);
    tint.push(t);
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = at(i, j);
    const b = at(i + 1, j);
    const c = at(i + 1, j + 1);
    const d = at(i, j + 1);
    // deep ice at the foot, light towards the top; rock keeps its layers
    const base = o.ice ? 0.72 + 0.36 * (j / rows) : 0.88 + (j % 2) * 0.12;
    const k = (n: number): number => base * (0.92 + hash(v * 5 + i * 11 + j * 3 + n) * 0.18);
    if ((i + j + v) % 2) {
      tri(a, b, c, k(1));
      tri(a, c, d, k(2));
    } else {
      tri(a, b, d, k(1));
      tri(b, c, d, k(2));
    }
  }
  // the head runs back into the mass and lies under snow
  for (let i = 0; i < cols; i++) {
    const a = at(i, rows);
    const b = at(i + 1, rows);
    const back = (p: V3): V3 => [p[0], p[1] + 0.12 + hash(v + p[0] * 9) * 0.1, p[2] - 1.15];
    const lip = (p: V3): V3 => [p[0], p[1] + 0.13, p[2] - 0.12];
    cap.push(...a, ...b, ...lip(b), ...a, ...lip(b), ...lip(a), ...lip(a), ...lip(b), ...back(b), ...lip(a), ...back(b), ...back(a));
  }
  const out: P[] = [
    { shape: 'tris', bone: B, tris, tint, color: o.ice ? FK.ice : FK.rock, mat: o.ice ? 'crystal' : 'stone', gloss: o.ice ? 0.35 : undefined, smooth: 0 },
    { shape: 'tris', bone: B, tris: cap, color: FK.snow, mat: SNOW, gloss: 0, smooth: 70 },
  ];
  return out;
}
/** Glacier face with prisms that stand out of it, a cave of deeper ice, icicles under the ledge. */
export const glacierWall = (v: number): P[] => {
  const out = faceWall(v, { h: 3.3, ice: true });
  const x = (hash(v * 3) - 0.5) * 1.1;
  out.push(prism(x, 0.36, 0.34, 1.5 + hash(v) * 1.3, v + 3, { color: FK.iceDeep, tilt: [-7, 20 + v * 13, 4] }), prism(x + 0.42, 0.44, 0.22, 0.8 + hash(v + 2) * 0.7, v + 8, { color: FK.ice, tilt: [4, v * 17, -8] }));
  if (v % 3 !== 1) out.push(...fringe(-0.95, 0.95, 2.9 + hash(v * 9) * 0.25, 0.02, 5, 0.9, v * 5, 0.07));
  if (v % 4 === 2) out.push(vein([[-0.7, 0.3, 0.52], [-0.45, 1.1, 0.4], [-0.6, 1.8, 0.3], [-0.2, 2.6, 0.1]], 0.03), vein([[-0.45, 1.1, 0.4], [0.05, 1.5, 0.42]], 0.02));
  out.push(mound(1.2, 0.5, 0.22, v + 4, { pos: [0, 0, 0.62] }));
  return out;
};
/** Rock face of the pass, frozen seepage in the clefts. */
export const cliffWall = (v: number): P[] => {
  const out = faceWall(v, { h: 3.2, ice: false });
  if (v % 2 === 0) for (let i = 0; i < 4; i++) out.push(shard([-0.55 + i * 0.28 + (v % 3) * 0.2, 2.6 - i * 0.14, -0.1], [-0.55 + i * 0.27 + (v % 3) * 0.2, 0.5 + hash(v + i) * 1.1, 0.42], 0.17, i % 2 ? FK.ice : FK.iceLight, { mid: 0.35 }));
  else out.push(...fringe(-0.9, 0.9, 2.05, 0.28, 5, 0.6, v, 0.055));
  out.push(mound(1.15, 0.5, 0.28, v + 4, { pos: [(hash(v) - 0.5) * 0.6, 0, 0.6] }), cap([0.95, 0.13, 0.36], [(hash(v + 1) - 0.5) * 0.7, 1.3, 0.3], v + 7));
  return out;
};
export const cliffCurb = (v: number): P[] => [
  ...[0, 1, 2].map((i): P => rock([-0.7 + i * 0.7, 0.08, (hash(v + i) - 0.5) * 0.2], [0.46, 0.3 + hash(v * 3 + i) * 0.2, 0.4], v * 5 + i, i % 2 ? FK.rockLight : FK.rock, { clean: true })),
  cap([1.25, 0.15, 0.4], [(hash(v) - 0.5) * 0.5, 0.33, -0.12], v + 2),
];

/** Glacier needle for the depth behind the walls. */
export const serac = (v: number): P[] => {
  const s = v % 2 ? 1 : -1;
  return [
    ...clearPrism(0.92, 3.0 + (v % 3) * 0.6, v + 1, { deep: 0x4f7d9c, light: FK.ice, pos: [0, -0.2, 0], lean: [0.4 * s, -0.2] }),
    ...clearPrism(0.6, 1.9 + hash(v) * 0.8, v + 2, { deep: 0x5f8dac, light: FK.ice, pos: [0.95 * s, -0.2, 0.35], lean: [0.5 * s, 0.1] }),
    ...clearPrism(0.52, 1.3 + hash(v + 5) * 0.8, v + 3, { deep: 0x4f7d9c, light: FK.ice, pos: [-0.9 * s, -0.2, 0.3], lean: [-0.45 * s, 0.1] }),
    ...clearPrism(0.4, 0.7 + hash(v + 7) * 0.4, v + 4, { pos: [0.15, -0.2, 0.95], lean: [0, 0.3] }),
    cap([1.1, 0.26, 1.0], [0.4 * s, 2.9 + (v % 3) * 0.6, -0.2], v + 6), mound(1.9, 1.5, 0.35, v + 5),
  ];
};

/**
 * The coffin: one clear block on three steps. Inside lies a small figure with folded hands and no face that anyone
 * could describe. It has no crack and never gets one.
 */
export const coffin = (_v: number): P[] => {
  const tones = [FK.tombDark, FK.tomb, FK.tombDark] as const;
  const out: P[] = [
    cut([4.1, 0.2, 2.7], [0, -0.02, 0], 1, { tones, round: 0.08 }),
    cut([3.6, 0.2, 2.2], [0, 0.18, 0], 2, { tones, round: 0.08 }),
    cut([3.1, 0.22, 1.72], [0, 0.38, 0], 3, { tones, round: 0.08 }),
    // the block: deep sides, pale rim, a dark clear lid one looks into
    { shape: 'box', bone: B, size: [2.62, 0.74, 1.26], pos: [0, 0.96, 0], bevel: 0.1, color: 0x4c82a2, mat: 'crystal', gloss: 0.3 },
    { shape: 'box', bone: B, size: [2.6, 0.1, 1.24], pos: [0, 1.33, 0], bevel: 0.05, color: 0x9cc4d6, mat: 'crystal', gloss: 0 },
    { shape: 'box', bone: B, size: [2.3, 0.03, 0.96], pos: [0, 1.376, 0], bevel: 0.01, color: 0x335f7c, mat: 'crystal', gloss: 0 },
  ];
  // the child, seen through the lid: a pale gown, dark hair spread out, folded hands; its face is only a tone. It lies
  // with its head away from the camera, so one sees a sleeper and not a sign
  const y = 1.4;
  const lie = (path: [number, number, number, number][], color: number): P => ({ shape: 'loft', bone: B, sides: 8, subdiv: 2, power: 2, path: path.map(([x, dy, z, r]): [number, number, number, number, number] => [-x, y + dy, -z, r, r * 0.22]), color, mat: SNOW, gloss: 0, side: [0, 0, 1] });
  out.push(
    lie([[-1.02, 0, 0, 0.08], [-0.9, 0, 0, 0.22], [-0.66, 0, 0, 0.27], [-0.4, 0, 0, 0.33], [-0.1, 0, 0, 0.35], [0.12, 0, 0, 0.16]], 0x182f45),
    // shoulders, waist, gown
    lie([[-0.5, 0.02, 0, 0.055], [-0.44, 0.02, 0, 0.09], [-0.37, 0.02, 0, 0.23], [-0.26, 0.02, 0, 0.23], [0.04, 0.02, 0, 0.15], [0.3, 0.02, 0, 0.2], [0.84, 0.02, 0, 0.3], [0.94, 0.01, 0, 0.25]], 0x86aec4),
    { shape: 'sphere', bone: B, r: 0.15, detail: 2, squash: [1.14, 0.4, 0.84], pos: [0.63, y + 0.035, 0], color: 0xb9d2de, mat: SNOW, gloss: 0 },
    // arms bent over the breast
    lie([[-0.34, 0.05, 0.22, 0.05], [-0.06, 0.07, 0.25, 0.05], [-0.12, 0.09, 0.02, 0.045]], 0xb4cfdc),
    lie([[-0.34, 0.05, -0.22, 0.05], [-0.06, 0.07, -0.25, 0.05], [-0.16, 0.1, 0.0, 0.045]], 0xa4c2d2),
    vein([[0.03, y + 0.07, -0.15], [0.05, y + 0.08, 0.15]], 0.014, 0x3c6480),
    // folds of the gown
    ...[-0.2, -0.07, 0.07, 0.2].map((z): P => vein([[-0.12, y + 0.075, z * 0.45], [-0.9, y + 0.09, z * 1.25]], 0.012, 0x4c7894)),
    // the small circlet nobody took from it
    ...[-1, 0, 1].map((i): P => ({ shape: 'crystal', bone: B, r: 0.026, h: 0.12, sides: 4, pos: [0.78, y + 0.07, i * 0.075], rot: [0, 0, -90], color: FK.silver, mat: 'metal' })),
  );
  // frost ferns creep in from two corners and never reach it
  for (const [sx, sz] of [[1, 1], [-1, -1]] as const) for (let i = 0; i < 4; i++) {
    const a = 0.25 + i * 0.32;
    const l = 0.3 + hash(i + sx) * 0.24;
    const p0: V3 = [sx * 1.12, y + 0.004, sz * 0.45];
    out.push(vein([p0, [p0[0] - sx * Math.cos(a) * l, y + 0.006, p0[2] - sz * Math.sin(a) * l]], 0.02, FK.snowLight));
  }
  out.push(mound(0.8, 0.34, 0.16, 4, { pos: [-1.5, 0.18, 0.95] }), mound(0.6, 0.3, 0.14, 7, { pos: [1.7, 0.0, -1.0] }), ...crest([0, 0.94, 0.64], [0, 0, 0], 0.42, FK.silver, 0.02));
  return out;
};
