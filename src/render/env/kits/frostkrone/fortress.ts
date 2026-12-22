/** Hochfirn and the silent hall: riveted steel under ice, tomb stone, the kings, bowls of fire. */
import { FK } from './palette';
import { B, CLEAN, bar, box, crest, cut, floe, fringe, hash, icicle, plate, prism, rivets, shard, snow, vein } from './shapes';
import { frozen } from './figures';
import { cap, mound } from './nature';
import type { P, V3 } from './shapes';

/** Bay of a steel wall, 2 m wide, front +Z. Variants: plates, porthole of ice, burst plate, crest. */
export const steelWall = (v: number): P[] => {
  const k = v % 5;
  const out: P[] = [
    cut([2.08, 0.42, 1.0], [0, -0.08, 0.04], v + 1, { color: FK.rockDark, gloss: CLEAN }),
    box([2.06, 2.7, 0.5], [0, 1.65, -0.08], FK.steelDark),
    // ribs carry the wall, a rail holds the plates
    ...[-1, 0].map((x): P => box([0.2, 2.95, 0.34], [x, 1.6, 0.22], FK.steel)),
    ...[-0.5, 0.5].flatMap((x, i): P[] => [
      box([0.76, 1.12, 0.09], [x, 0.98, 0.2], (i + v) % 2 ? FK.steel : 0x3d4753, { rot: [0, 0, (hash(v + i) - 0.5) * 1.4] }),
      ...(k === 1 && i === 0 ? [] : [box([0.76, 1.12, 0.09], [x, 2.22, 0.2], (i + v) % 2 ? 0x3d4753 : FK.steel, { rot: [0, 0, (hash(v * 3 + i) - 0.5) * 1.4] })]),
      ...rivets([x - 0.31, 0.5, 0.25], [x + 0.31, 0.5, 0.25], 3), ...rivets([x - 0.31, 1.46, 0.25], [x + 0.31, 1.46, 0.25], 3),
    ]),
    box([2.08, 0.16, 0.52], [0, 1.6, 0.2], FK.steelLight), box([2.1, 0.24, 0.8], [0, 3.04, 0.06], FK.steel),
    ...rivets([-0.85, 1.6, 0.47], [0.85, 1.6, 0.47], 4, 0.045, FK.steelEdge),
  ];
  // the glacier lies over the top and has crept down the plates
  out.push(cap([2.05, 0.26, 0.95], [0, 3.14, -0.02], v + 3), ...fringe(-0.95, 0.95, 2.94, 0.44, 7, 0.85, v * 3, 0.06));
  if (k === 0) out.push(shard([0.5, 3.0, 0.3], [0.36, 0.55, 0.34], 0.34, FK.ice, { sides: 6, mid: 0.3 }), shard([0.82, 2.9, 0.32], [0.74, 1.4, 0.34], 0.22, FK.iceLight, { sides: 6, mid: 0.3 }));
  if (k === 1) out.push(box([0.72, 1.06, 0.06], [-0.5, 2.22, 0.16], FK.iceDeep, { mat: 'crystal', gloss: 0.4 }), vein([[-0.8, 1.8, 0.2], [-0.5, 2.3, 0.2], [-0.24, 2.7, 0.2]], 0.02), vein([[-0.5, 2.3, 0.2], [-0.2, 2.1, 0.2]], 0.014));
  if (k === 2) out.push(floe([0.9, 0.7, 0.5], [0.42, 0.42, 0.42], v + 5, { color: FK.ice, amp: 0.34 }), prism(0.75, 0.42, 0.2, 1.3, v + 7, { color: FK.iceDeep, tilt: [6, 20, -8] }), prism(0.2, 0.46, 0.16, 0.9, v + 8, { color: FK.iceLight, tilt: [8, 0, 10] }));
  if (k === 3) out.push(...crest([0.5, 2.24, 0.27], [0, 0, 0], 0.62, FK.silver));
  if (k === 4) out.push(bar([-0.5, 2.9, 0.5], [-0.5, 1.0, 0.44], 0.05, FK.steelLight), bar([-0.32, 2.9, 0.5], [-0.32, 1.5, 0.44], 0.035, FK.steelLight), shard([-0.42, 2.7, 0.48], [-0.4, 0.8, 0.5], 0.2, FK.ice, { sides: 6, mid: 0.4 }));
  out.push(floe([0.8, 0.24, 0.42], [(hash(v) - 0.5) * 1.1, 0.12, 0.5], v + 11, { color: FK.iceLight }), mound(0.95, 0.34, 0.18, v + 12, { pos: [(hash(v + 2) - 0.5) * 0.8, 0, 0.55] }));
  return out;
};
export const steelCurb = (v: number): P[] => [
  box([2.08, 0.42, 0.52], [0, 0.18, 0], FK.steelDark), box([2.1, 0.09, 0.64], [0, 0.42, 0], FK.steel), ...rivets([-0.8, 0.27, 0.27], [0.8, 0.27, 0.27], 5, 0.04),
  cap([1.35, 0.12, 0.5], [(hash(v) - 0.5) * 0.5, 0.45, 0], v + 1), ...(v % 2 ? [floe([0.6, 0.3, 0.4], [0.6, 0.12, 0.28], v + 3, { color: FK.ice })] : []),
];
/** Great rib of the fortress that carries the glacier. */
export const steelPillar = (v: number): P[] => [
  cut([1.5, 0.4, 1.5], [0, -0.05, 0], v + 1, { color: FK.rockDark, gloss: CLEAN }), box([1.2, 0.26, 1.2], [0, 0.46, 0], FK.steel),
  { shape: 'box', bone: B, size: [0.92, 3.5, 0.92], bevel: 0.24, pos: [0, 2.2, 0], color: FK.steelDark, mat: 'metal' },
  ...[0, 90, 180, 270].map((a): P => ({ shape: 'box', bone: B, size: [0.26, 3.5, 0.1], pos: [Math.sin((a * Math.PI) / 180) * 0.5, 2.2, Math.cos((a * Math.PI) / 180) * 0.5], rot: [0, a, 0], color: FK.steel, mat: 'metal' })),
  ...[1.3, 2.5].map((y): P => box([1.08, 0.15, 1.08], [0, y, 0], FK.steelLight)), box([1.4, 0.3, 1.4], [0, 4.0, 0], FK.steel),
  ...[0, 1, 2, 3].flatMap((i): P[] => rivets([Math.sin(i * 1.571) * 0.57, 1.0, Math.cos(i * 1.571) * 0.57], [Math.sin(i * 1.571) * 0.57, 3.4, Math.cos(i * 1.571) * 0.57], 3, 0.05)),
  cap([1.3, 0.28, 1.3], [0, 4.13, 0], v + 2), ...fringe(-0.65, 0.65, 3.86, 0.66, 5, 1.0, v, 0.07), shard([0.36, 3.9, 0.5], [0.42, 1.2, 0.56], 0.26, FK.ice, { sides: 6, mid: 0.3 }),
  mound(1.3, 1.2, 0.2, v + 3),
];

/** Two leaves of dark steel, 3.2 m wide, a seam of ice where they meet. */
export const steelGate = (v: number): P[] => {
  const out: P[] = [];
  for (const s of [-1, 1]) {
    out.push(
      box([0.56, 4.7, 0.8], [s * 1.95, 2.2, 0], FK.steelDark), box([0.2, 4.75, 0.94], [s * 1.95, 2.2, 0], FK.steel), box([0.74, 0.3, 1.0], [s * 1.95, 4.66, 0], FK.steelLight),
      box([1.58, 4.3, 0.24], [s * 0.82, 2.15, 0], FK.steel),
      ...[0.5, 1.75, 3.0, 4.05].map((y): P => box([1.5, 0.2, 0.36], [s * 0.82, y, 0], FK.steelLight)),
      ...[0.5, 1.75, 3.0, 4.05].flatMap((y): P[] => rivets([s * 0.3, y, 0.2], [s * 1.4, y, 0.2], 4, 0.05, FK.steelEdge)),
      ...[1.12, 2.38].map((y): P => box([0.62, 0.92, 0.3], [s * 0.82, y, 0], FK.steelDark)),
      { shape: 'torus', bone: B, r: 0.17, tube: 0.035, segs: 10, sides: 4, pos: [s * 0.34, 1.6, 0.2], rot: [80, 0, 0], color: FK.silver, mat: 'metal' },
      ...fringe(s > 0 ? 0.2 : -1.6, s > 0 ? 1.6 : -0.2, 4.28, 0.16, 5, 0.9, v + s + 3, 0.06),
      cap([0.72, 0.18, 0.96], [s * 1.95, 4.8, 0], v + s + 5), mound(1.1, 0.55, 0.3, v + s + 8, { pos: [s * 1.2, 0, 0.4] }),
    );
  }
  out.push(box([4.5, 0.42, 0.7], [0, 4.6, 0], FK.steelDark), ...crest([0, 3.5, 0.24], [0, 0, 0], 0.95, FK.silver, 0.06));
  // the seam: grown shut, never forced
  for (let i = 0; i < 7; i++) out.push(floe([0.2 + hash(v + i) * 0.14, 0.62, 0.42], [(hash(v * 3 + i) - 0.5) * 0.12, 0.35 + i * 0.6, 0.02], v + i, { color: i % 2 ? FK.iceLight : FK.ice }));
  out.push(shard([-0.25, -0.05, 0.3], [-0.05, 1.5, 0.24], 0.3, FK.ice, { sides: 6 }), shard([0.3, -0.05, 0.3], [0.12, 1.05, 0.24], 0.26, FK.iceDeep, { sides: 6 }), cap([3.1, 0.18, 0.66], [0, 4.8, 0], v + 2));
  return out;
};

/** Banner of Hochfirn, frozen stiff in the last gust. */
export const banner = (v: number): P[] => {
  const s = v % 2 ? 1 : -1;
  const tris: number[] = [];
  const nx = 5;
  const ny = 7;
  const at = (i: number, j: number, back: number): V3 => {
    const u = i / nx - 0.5;
    const w = j / ny;
    const hem = j === ny ? (i % 2 ? 0.12 : -0.08) : 0;
    return [u * (0.86 - w * 0.08) + s * w * w * 0.12, 2.86 - w * 2.05 + hem, 0.1 + Math.sin(u * 5 + w * 2.2 + v) * 0.05 * (0.3 + w) + w * w * 0.26 - back];
  };
  for (const b of [0, 0.03]) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const q = [at(i, j, b), at(i, j + 1, b), at(i + 1, j + 1, b), at(i + 1, j, b)] as const;
    if (b === 0) tris.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
    else tris.push(...q[0], ...q[2], ...q[1], ...q[0], ...q[3], ...q[2]);
  }
  return [
    bar([0, -0.05, 0], [0, 3.2, 0], 0.045, FK.steel, { sides: 6 }), bar([-0.52, 2.88, 0.06], [0.52, 2.88, 0.06], 0.035, FK.steelLight), plate([[-0.08, 0], [0.08, 0], [0, 0.34]], 0.05, [0, 3.18, 0], FK.silver),
    { shape: 'tris', bone: B, tris, color: FK.blue, mat: 'cloth', smooth: 40 },
    ...crest([0.02 * s, 2.08, 0.19], [-8, 0, 0], 0.6, FK.snowLight, 0.015, 'cloth'),
    box([0.9, 0.07, 0.03], [0, 2.78, 0.12], FK.silver),
    ...fringe(-0.4 + s * 0.12, 0.4 + s * 0.12, 0.84, 0.36, 6, 0.42, v, 0.03),
    snow([0, 2.94, 0.06], [0.5, 0.06, 0.08], v + 1, { detail: 0 }), mound(0.5, 0.45, 0.16, v + 2),
  ];
};

/** Steel bowl on three legs. `state` 0 dark coals, 1 burning, 2 frozen shut. */
export const brazier = (state: 0 | 1 | 2) => (v: number): P[] => {
  const out: P[] = [
    ...[0, 1, 2].flatMap((i): P[] => {
      const a = i * 2.094 + 0.5;
      const c = Math.cos(a);
      const s = Math.sin(a);
      return [bar([c * 0.46, 0, s * 0.46], [c * 0.2, 0.62, s * 0.2], 0.035, FK.steel), bar([c * 0.2, 0.62, s * 0.2], [c * 0.5, 0.98, s * 0.5], 0.03, FK.steel), { shape: 'cyl', bone: B, r: 0.08, h: 0.05, sides: 6, pos: [c * 0.46, 0.02, s * 0.46], color: FK.steelDark, mat: 'metal' }];
    }),
    { shape: 'torus', bone: B, r: 0.3, tube: 0.022, segs: 12, sides: 4, pos: [0, 0.36, 0], color: FK.steelLight, mat: 'metal' },
    { shape: 'lathe', bone: B, sides: 12, profile: [[0.06, 0.6], [0.26, 0.66], [0.46, 0.84], [0.54, 1.02], [0.5, 1.02], [0.42, 0.9]], color: FK.steelDark, mat: 'metal' },
    { shape: 'torus', bone: B, r: 0.53, tube: 0.03, segs: 16, sides: 4, pos: [0, 1.02, 0], color: FK.steelLight, mat: 'metal' },
    ...[0, 1, 2, 3, 4, 5].map((i): P => plate([[-0.05, 0], [0.05, 0], [0, 0.17]], 0.03, [Math.sin(i * 1.047) * 0.53, 1.03, Math.cos(i * 1.047) * 0.53], FK.steelLight, { rot: [0, i * 60, 0] })),
    ...(state === 1 ? [] : [mound(0.68, 0.6, 0.12, v + 2)]),
  ];
  const lumps = (hot: boolean): P[] => Array.from({ length: 11 }, (_, i): P => {
    const d = 0.38 * Math.sqrt((i + 0.4) / 11);
    const k = 0.1 + hash(v + i) * 0.05;
    return { shape: 'sphere', bone: B, r: k, detail: 0, pos: [Math.cos(i * 2.4) * d, 0.95 + 0.06 * (1 - d * 2), Math.sin(i * 2.4) * d], rot: [i * 50, i * 71, 0], color: FK.coal, mat: 'stone', gloss: CLEAN, shade: hot ? 1.1 : 1 };
  });
  if (state === 1) {
    out.push({ shape: 'sphere', bone: B, r: 0.42, detail: 1, squash: [1, 0.24, 1], pos: [0, 0.92, 0], color: 0xd8521c, emissive: 0.6 }, ...lumps(true));
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4;
      const d = i ? 0.2 : 0;
      const h = i ? 0.42 + hash(v + i) * 0.34 : 1.05;
      const w = i ? 0.085 : 0.14;
      const s = i % 2 ? 1 : -1;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      out.push({ shape: 'loft', bone: B, sides: 5, subdiv: 1, path: [[x, 0.94, z, w * 0.7], [x + s * w * 0.4, 0.94 + h * 0.32, z, w], [x - s * w * 0.4, 0.94 + h * 0.66, z, w * 0.5], [x + s * w * 0.3, 0.94 + h, z, 0.004]], color: i === 0 ? FK.fire : 0xef6a24, emissive: 1 });
    }
  } else if (state === 0) {
    out.push(...lumps(false), snow([0.08, 1.02, -0.06], [0.24, 0.06, 0.2], v + 3, { detail: 0 }), ...[0, 2, 4].map((i): P => icicle([Math.sin(i * 1.047 + 0.4) * 0.5, 0.98, Math.cos(i * 1.047 + 0.4) * 0.5], 0.26, 0.028)));
  } else {
    // Ylvara's song: a hood of ice over the bowl
    out.push({ shape: 'sphere', bone: B, r: 0.56, detail: 1, squash: [1, 0.72, 1], noise: [0.1, 2.4, v], smooth: 0, pos: [0, 1.06, 0], color: FK.ice, mat: 'crystal', gloss: 0.4 });
    for (let i = 0; i < 6; i++) out.push(shard([Math.cos(i * 1.05) * 0.4, 1.0, Math.sin(i * 1.05) * 0.4], [Math.cos(i * 1.05) * 0.62, 1.5 + hash(v + i) * 0.5, Math.sin(i * 1.05) * 0.62], 0.12, i % 2 ? FK.iceLight : FK.ice), icicle([Math.cos(i * 1.05 + 0.5) * 0.5, 0.98, Math.sin(i * 1.05 + 0.5) * 0.5], 0.4, 0.045));
  }
  return out;
};

/** A mountain king, 4 m, hands on the pommel, rime on shoulders and crown. */
export const statueKing = (v: number): P[] => {
  const c = FK.king;
  const m = { mat: 'stone' as const };
  const out: P[] = [
    cut([1.7, 0.36, 1.5], [0, -0.05, 0], v + 1, { color: 0x59636f }), cut([1.4, 0.34, 1.2], [0, 0.3, 0], v + 2, { color: c }),
    // robe in heavy folds
    { shape: 'lathe', bone: B, sides: 20, subdiv: 1, lobes: 9, lobeDepth: 0.1, lobeFade: 0.8, squash: [1, 0.8], profile: [[0.6, 0.62], [0.54, 1.2], [0.42, 2.1], [0.44, 2.5], [0.5, 2.9], [0.3, 3.14], [0.14, 3.22]], color: c, ...m, smooth: 40 },
    { shape: 'shell', bone: B, r: [0.64, 0.42, 0.46], az: [20, 340], pol: [0, 88], thickness: 0.05, segs: [12, 3], pos: [0, 2.82, -0.02], color: 0x5c6672, ...m },
    { shape: 'sphere', bone: B, r: 0.25, detail: 1, squash: [0.9, 1.15, 1], pos: [0, 3.42, 0.05], color: c, ...m },
    // beard and brow: the face looks down at whoever stands before it
    { shape: 'loft', bone: B, sides: 6, subdiv: 1, path: [[0, 3.38, 0.2, 0.15, 0.09], [0, 3.1, 0.3, 0.15, 0.09], [0, 2.72, 0.36, 0.03]], color: 0x7a848f, ...m },
    box([0.34, 0.07, 0.1], [0, 3.5, 0.27], 0x5c6672, { ...m, rot: [14, 0, 0] }),
    { shape: 'lathe', bone: B, sides: 14, profile: [[0.24, 3.54], [0.27, 3.6], [0.27, 3.72], [0.23, 3.7]], color: 0x7a848f, ...m },
    ...[0, 1, 2, 3, 4, 5, 6].map((i): P => plate([[-0.07, 0], [0.07, 0], [0, i === 0 ? 0.42 : 0.3]], 0.05, [Math.sin(i * 0.898) * 0.25, 3.7, Math.cos(i * 0.898) * 0.25], 0x7a848f, { ...m, rot: [0, i * 51.4, 0] })),
    ...[-1, 1].map((s): P => ({ shape: 'loft', bone: B, sides: 7, subdiv: 1, path: [[s * 0.5, 2.82, 0, 0.2], [s * 0.58, 2.36, 0.16, 0.16], [s * 0.34, 2.02, 0.48, 0.12], [s * 0.05, 2.0, 0.6, 0.09]], color: c, ...m })),
    plate([[-0.1, 0], [0, -0.16], [0.1, 0], [0.1, 1.24], [-0.1, 1.24]], 0.07, [0, 0.72, 0.62], 0x7a848f, m), box([0.62, 0.1, 0.13], [0, 1.96, 0.62], 0x5c6672, m), { shape: 'sphere', bone: B, r: 0.1, detail: 1, pos: [0, 2.2, 0.62], color: c, ...m },
    snow([-0.42, 3.04, -0.02], [0.32, 0.13, 0.26], v + 4), snow([0.42, 3.05, -0.02], [0.32, 0.12, 0.26], v + 5), snow([0, 3.74, 0.02], [0.24, 0.1, 0.22], v + 6), cap([1.2, 0.1, 0.5], [0, 0.62, 0.34], v + 7), mound(1.5, 1.3, 0.18, v + 8),
    ...fringe(-0.55, 0.55, 2.62, 0.34, 6, 0.5, v, 0.045), ...fringe(-0.7, 0.7, 0.32, 0.72, 6, 0.3, v + 3, 0.035),
  ];
  return out;
};

/** Stone coffin with its owner on the lid, glazed with ice. */
export const sarcophagus = (v: number): P[] => {
  const t = [FK.tombDark, FK.tomb, FK.tombLight] as const;
  const c = FK.tombLight;
  return [
    cut([2.6, 0.2, 1.3], [0, -0.03, 0], v + 1, { tones: t }), cut([2.3, 0.66, 1.0], [0, 0.16, 0], v + 2, { color: FK.tomb, round: 0.08 }), cut([2.48, 0.17, 1.18], [0, 0.8, 0], v + 3, { color: c, round: 0.3 }),
    ...[-0.75, -0.25, 0.25, 0.75].map((x): P => box([0.34, 0.42, 0.05], [x, 0.48, 0.5], FK.tombDark, { mat: 'stone' })), ...[-1, -0.5, 0, 0.5, 1].map((x): P => box([0.09, 0.58, 0.08], [x, 0.48, 0.51], c, { mat: 'stone' })),
    { shape: 'loft', bone: B, sides: 8, subdiv: 1, side: [0, 0, 1], path: [[-0.55, 1.0, 0, 0.1, 0.18], [-0.3, 1.05, 0, 0.13, 0.27], [0.2, 1.03, 0, 0.12, 0.22], [0.85, 1.0, 0, 0.1, 0.19], [0.98, 1.05, 0, 0.07, 0.14]], color: c, mat: 'stone' },
    { shape: 'sphere', bone: B, r: 0.15, detail: 1, squash: [1.15, 0.9, 0.9], pos: [-0.74, 1.07, 0], color: c, mat: 'stone' }, box([0.36, 0.09, 0.5], [-0.78, 0.99, 0], FK.tomb, { mat: 'stone' }),
    plate([[-0.04, 0], [0.04, 0], [0.04, 1.1], [0, 1.2], [-0.04, 1.1]], 0.04, [-0.25, 1.2, 0], FK.tombDark, { rot: [-90, 0, -90], mat: 'stone' }),
    ...[-1, 1].map((s): P => ({ shape: 'loft', bone: B, sides: 5, subdiv: 1, path: [[-0.42, 1.1, s * 0.26, 0.06], [-0.18, 1.18, s * 0.2, 0.055], [-0.12, 1.21, s * 0.03, 0.045]], color: FK.tomb, mat: 'stone' })),
    // the glaze
    shard([1.0, 0.92, 0.5], [0.94, 0.02, 0.62], 0.18, FK.ice, { mid: 0.3 }), shard([-1.02, 0.94, 0.44], [-1.0, 0.1, 0.6], 0.14, FK.iceLight, { mid: 0.3 }), ...fringe(-1.05, 1.05, 0.86, 0.6, 9, 0.42, v, 0.045),
    cap([0.7, 0.1, 0.6], [0.75, 1.0, 0.1], v + 4), mound(1.7, 1.0, 0.12, v + 5),
  ];
};

/** Bay of the tomb wall, 2 m wide: courses of pale stone, a niche with a sleeper in ice, a pilaster. */
export const tombWall = (v: number): P[] => {
  const k = v % 4;
  const out: P[] = [cut([2.08, 0.4, 0.98], [0, -0.05, 0.08], v + 1, { color: FK.tombDark })];
  const niche = k === 1;
  let y = 0.34;
  for (let r = 0; r < 4; r++) {
    const n = r % 2 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const w = 2.06 / n;
      const x = -1.03 + (i + 0.5) * w;
      if (niche && Math.abs(x) < 0.3 && r < 3) continue;
      if (niche && r < 3 && n === 2) out.push(cut([0.5, 0.64, 0.7], [x < 0 ? -0.78 : 0.78, y, 0], v * 13 + r * 5 + i, { round: 0.08 }));
      else out.push(cut([w, 0.64, 0.7], [x, y, (hash(v * 9 + r * 5 + i) - 0.5) * 0.04], v * 13 + r * 5 + i, { round: 0.08 }));
    }
    y += 0.64;
  }
  out.push(cut([2.1, 0.26, 0.92], [0, y, 0.05], v + 30, { color: FK.tombLight, round: 0.2 }), cut([2.08, 0.1, 0.78], [0, 0.98, 0.0], v + 31, { color: FK.silver, mat: 'metal', round: 0.05 }), cap([2.05, 0.2, 0.85], [0, y + 0.24, 0.04], v + 3), ...fringe(-0.95, 0.95, y + 0.02, 0.46, 7, 0.8, v * 3, 0.055));
  if (niche) out.push(box([1.02, 1.95, 0.1], [0, 1.28, -0.12], 0x4d7490, { mat: 'crystal', gloss: 0.4 }), ...frozen('guard', v, { base: false }).map((p) => ({ ...p, pos: [(p.pos?.[0] ?? 0), (p.pos?.[1] ?? 0) + 0.36, (p.pos?.[2] ?? 0) - 0.02] }) as P), shard([-0.42, 0.3, 0.36], [-0.3, 1.5, 0.3], 0.16, FK.iceLight), shard([0.44, 0.3, 0.36], [0.38, 1.1, 0.34], 0.17, FK.ice));
  if (k === 2) out.push(...[-0.62, 0.62].map((x): P => cut([0.3, 2.5, 0.3], [x, 0.34, 0.38], v + 40, { color: FK.tombLight, round: 0.3 })), ...crest([0, 2.0, 0.4], [0, 0, 0], 0.72, FK.silver, 0.05));
  if (k === 3) out.push(shard([0.55, y, 0.4], [0.5, 0.3, 0.52], 0.32, FK.ice, { sides: 6, mid: 0.3 }), shard([0.2, y, 0.42], [0.24, 1.5, 0.46], 0.22, FK.iceLight, { sides: 6, mid: 0.3 }), prism(0.72, 0.5, 0.2, 0.9, v, { color: FK.iceDeep }));
  return out;
};
export const tombCurb = (v: number): P[] => [...[0, 1].map((i): P => cut([1.03, 0.36, 0.6], [-0.515 + i * 1.03, -0.04, 0], v * 7 + i, { round: 0.12 })), cut([2.08, 0.1, 0.7], [0, 0.31, 0], v + 9, { color: FK.tombLight }), ...(v % 2 ? [cap([1.1, 0.1, 0.5], [0.3, 0.4, 0], v)] : [])];

/** Column of the hall: tomb stone up to the capital, from there ice carries the dome. */
export const tombPillar = (v: number): P[] => [
  cut([1.4, 0.3, 1.4], [0, -0.05, 0], v + 1, { color: FK.tombDark }), cut([1.15, 0.24, 1.15], [0, 0.24, 0], v + 2, { color: FK.tombLight }),
  { shape: 'lathe', bone: B, sides: 16, lobes: 8, lobeDepth: 0.07, profile: [[0.44, 0.46], [0.42, 1.6], [0.38, 2.9]], color: FK.tomb, mat: 'stone', smooth: 30 },
  { shape: 'lathe', bone: B, sides: 12, profile: [[0.4, 2.86], [0.5, 2.98], [0.62, 3.2], [0.62, 3.3]], color: FK.silver, mat: 'metal' },
  ...[0, 1, 2, 3, 4].map((i): P => shard([Math.cos(i * 1.257 + v) * 0.3, 3.2, Math.sin(i * 1.257 + v) * 0.3], [Math.cos(i * 1.257 + v) * 0.95, 4.7 + hash(v + i) * 0.8, Math.sin(i * 1.257 + v) * 0.95], 0.26, i % 2 ? FK.ice : FK.iceLight, { sides: 6, mid: 0.3 })),
  shard([0.3, 2.9, 0.26], [0.34, 0.9, 0.38], 0.2, FK.ice, { sides: 6, mid: 0.3 }), ...fringe(-0.5, 0.5, 3.0, 0.48, 5, 0.7, v, 0.05), mound(1.15, 1.05, 0.14, v + 3),
];
