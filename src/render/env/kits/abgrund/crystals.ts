/** Crystal pieces: spires, clusters, mirrors whole and broken, rifts, song pipes, the railing of the pulpit, rims. */
import { AB } from './palette';
import { B, block, chunk, grp, hash, pane, rimLine, shard, spike, vein } from './shapes';
import type { P, V3 } from './shapes';

/** Leaning needle, broken out of the floor: one great shard, two that lost, a faint vein. */
export function spire(v: number): P[] {
  const h = 4.4 + hash(v) * 1.5;
  const lx = (hash(v + 1) < 0.5 ? -1 : 1) * (0.6 + hash(v + 2) * 0.7);
  const lz = -0.3 - hash(v + 3) * 0.5;
  const s = Math.sign(lx);
  const a: V3 = [-lx * 0.24, -0.25, 0.05];
  const tip: V3 = [lx, h, lz];
  return [
    spike(a, tip, 0.6, v * 7 + 1, { bend: [s * 0.18, 0, 0.06], sides: 5 }),
    spike([-s * 0.62, -0.2, 0.32], [-s * 0.86 + lx * 0.32, h * 0.46, 0.3], 0.4, v * 7 + 2, { color: AB.crystalLight, bend: [-s * 0.08, 0, 0.1] }),
    spike([s * 0.6, -0.2, 0.22], [s * 1.3, h * 0.3, 0.52], 0.32, v * 7 + 3, { color: AB.crystalDark }),
    shard(B, [s * 0.1, -0.1, 0.7], [s * 0.05, 0.85, 1.05], 0.24, v * 7 + 4, { color: AB.crystalLight }),
    shard(B, [-s * 0.95, -0.1, -0.2], [-s * 1.4, 0.7, -0.1], 0.22, v * 7 + 5, {}),
    // light sits behind one crack
    vein([[a[0] + lx * 0.16 - s * 0.1, h * 0.12, 0.72], [lx * 0.18, h * 0.24, 0.72], [lx * 0.2 + s * 0.12, h * 0.36, 0.55], [lx * 0.42, h * 0.52, 0.3]], 0.035, 0.85),
    ...[0, 1, 2].map((i): P => chunk(0.14 + hash(v + i) * 0.1, [Math.cos(i * 2.4 + v) * 1.2, 0.06, Math.sin(i * 2.4 + v) * 0.95 + 0.2], v * 3 + i, { color: i % 2 ? AB.crystal : AB.stone })),
  ];
}

/** Tuft of crystals around a lit heart. */
export function cluster(v: number): P[] {
  const n = 6 + (v % 2);
  const out: P[] = [
    { shape: 'crystal', bone: B, r: 0.24, h: 0.62, mid: 0.45, sides: 5, pos: [0, 0.5, 0.05], color: AB.core, emissive: 1, mat: 'crystal' },
  ];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + hash(v + i) * 0.5;
    const tall = i % 3 === 0;
    const l = (tall ? 1.15 : 0.7) + hash(v * 5 + i) * 0.45;
    const out1 = 0.3 + hash(v * 3 + i) * 0.1;
    const lean = 0.34 + hash(v * 7 + i) * 0.3;
    out.push(shard(B, [Math.cos(a) * out1, -0.08, Math.sin(a) * out1], [Math.cos(a) * (out1 + lean), l, Math.sin(a) * (out1 + lean * 0.9)], tall ? 0.24 : 0.18, v * 11 + i, { color: i % 3 === 1 ? AB.crystalLight : AB.crystal, vary: 0.5, sides: 5 }));
  }
  out.push(vein([[0.42, 0.02, 0.5], [0.7, 0.03, 0.72], [0.82, 0.02, 1.0]], 0.03), vein([[-0.4, 0.02, 0.42], [-0.76, 0.03, 0.5], [-0.96, 0.02, 0.82]], 0.03));
  return out;
}

/** The scheme in a mirror: somebody, drawn out of shape. */
const GHOST: readonly [number, number][] = [[-0.26, 0], [-0.06, 0.02], [0, 0.55], [0.1, 0], [0.3, 0.05], [0.24, 0.72], [0.34, 1.05], [0.26, 1.42], [0.1, 1.54], [0.13, 1.76], [0.02, 1.9], [-0.1, 1.78], [-0.08, 1.54], [-0.28, 1.4], [-0.42, 0.96], [-0.3, 0.92], [-0.22, 1.16], [-0.24, 0.6]];
const ghost = (x: number, y: number, z: number, h: number, skew: number, wide = 1): P => pane(GHOST.map(([px, py]) => [px * wide + (py / 1.9) * skew + Math.sin(py * 4) * 0.05, (py / 1.9) * h] as [number, number]), 0.012, [x, y, z], AB.ghost, { shade: 1 });
/** Bands of light across a polished face. */
const sheen = (x0: number, w: number, y0: number, y1: number, z: number, slant: number, color: number = AB.mirrorLight): P => pane([[x0, y0], [x0 + w, y0], [x0 + w + slant, y1], [x0 + slant, y1]], 0.01, [0, 0, z], color);

/** Standing plate of crystal, polished on both sides, a line of light around it. */
export function mirrorSlab(v: number): P[] {
  const w = 1.1;
  const h = 2.95 + hash(v) * 0.25;
  const cut: [number, number][] = [[-w, 0], [w * 0.94, 0], [w, h * 0.74], [w * 0.5, h], [-w * 0.62, h * 0.95], [-w * 1.02, h * 0.66]];
  const glass: [number, number][] = cut.map(([x, y]) => [x * 0.88, 0.12 + y * 0.92]);
  const line = [...glass, glass[0] as [number, number]];
  const face = (z: number): P[] => [
    pane(glass, 0.03, [0, 0, z], AB.mirror, { gloss: 0.9 }),
    ghost(v % 2 ? 0.16 : -0.2, 0.14, z + 0.02, h * 0.72, v % 2 ? 0.28 : -0.3, 1.15),
    sheen(-0.62, 0.22, 0.3, h * 0.84, z + 0.022, 0.34), sheen(-0.3, 0.07, 0.3, h * 0.86, z + 0.022, 0.34, AB.edge),
    { shape: 'loft', bone: B, sides: 3, subdiv: 0, capStart: 'none', capEnd: 'none', color: AB.magenta, emissive: 0.85, mat: 'crystal', path: line.map(([x, y]): [number, number, number, number] => [x, y, z + 0.03, 0.022]) },
  ];
  return [
    pane(cut, 0.26, [0, 0, 0], AB.crystal, { bevel: 0.05 }),
    ...face(0.14), ...grp(face(0.14), [0, 0, 0], [0, 180, 0]),
    shard(B, [-0.95, -0.1, 0.12], [-1.4, 0.75, 0.24], 0.26, v + 3, { color: AB.crystalLight }), shard(B, [0.9, -0.1, -0.1], [1.32, 0.95, -0.1], 0.28, v + 4), shard(B, [0.5, -0.1, 0.34], [0.72, 0.42, 0.62], 0.18, v + 5, { color: AB.crystalLight }),
    shard(B, [-0.4, -0.1, -0.3], [-0.6, 0.5, -0.55], 0.2, v + 6),
  ];
}
/** What a mirror leaves: a stump with teeth, panes on the floor. */
export function mirrorBroken(v: number): P[] {
  const teeth: [number, number][] = [[-1.02, 0], [1.0, 0], [0.96, 0.62], [0.7, 0.34], [0.5, 1.02], [0.2, 0.42], [-0.04, 0.72], [-0.3, 0.3], [-0.62, 0.86 + hash(v) * 0.3], [-0.98, 0.5]];
  const glow = teeth.slice(2).map(([x, y]): V3 => [x * 0.97, y - 0.02, 0.13]);
  return [
    pane(teeth, 0.26, [0, 0, 0], AB.crystal, { bevel: 0.03 }),
    pane(teeth.map(([x, y]) => [x * 0.86, y * 0.84 + 0.05]), 0.03, [0, 0, 0.14], AB.mirror, { gloss: 0.9 }),
    { shape: 'loft', bone: B, sides: 3, subdiv: 0, capStart: 'none', capEnd: 'none', color: AB.magenta, emissive: 0.7, mat: 'crystal', path: glow.map((p): [number, number, number, number] => [...p, 0.018]) },
    ...Array.from({ length: 7 }, (_, i): P => {
      const a = i * 2.1 + v;
      const s = 0.2 + hash(v * 5 + i) * 0.26;
      return pane([[-s, -s * 0.4], [s * 0.8, -s * 0.7], [s * 0.4, s * 0.8]], 0.035, [Math.cos(a) * 1.1, 0.05 + (i % 3) * 0.05, 0.5 + Math.sin(a) * 0.55], i % 2 ? AB.mirrorLight : AB.mirror, { rot: [90 - hash(i + v) * 16, hash(i * 3 + v) * 60, 0] });
    }),
    shard(B, [-0.95, -0.1, 0.1], [-1.3, 0.6, 0.2], 0.24, v + 3, { color: AB.crystalLight }), shard(B, [0.9, -0.1, 0], [1.25, 0.5, 0.1], 0.22, v + 4),
  ];
}

/** Tear in the air: almond of light with a black heart, splinters that hang around it. */
export function riftTear(v: number): P[] {
  const s = hash(v) < 0.5 ? -1 : 1;
  const mid = (k: number): [number, number][] => [[0.02 * s, 0.16], [0.2 * k, 0.72], [0.27 * k, 1.12], [0.12 * k + 0.05 * s, 1.62], [0.06 * s, 2.14], [-0.14 * k, 1.56], [-0.25 * k, 1.02], [-0.16 * k, 0.58]];
  return [
    pane(mid(1.35), 0.03, [0, 0, 0], 0x7a4fd0, { emissive: 0.75 }),
    pane(mid(1), 0.07, [0, 0, 0], AB.core, { emissive: 1 }),
    pane(mid(0.42).map(([x, y]) => [x, 0.42 + y * 0.66]), 0.11, [0, 0, 0], AB.void, { gloss: 0 }),
    ...Array.from({ length: 7 }, (_, i): P => {
      const a = i * 0.9 + v;
      const y = 0.4 + (i / 7) * 1.6;
      const d = 0.55 + hash(v * 3 + i) * 0.36;
      const x = (i % 2 ? 1 : -1) * d;
      return shard(B, [x, y, Math.sin(a) * 0.2], [x * 1.12, y + 0.3 + hash(i) * 0.24, Math.sin(a) * 0.24], 0.07 + hash(v + i) * 0.04, v + i, { color: i % 3 ? AB.crystal : AB.crystalLight });
    }),
    vein([[-0.1, 0.02, 0.2], [0.24 * s, 0.03, 0.5], [0.1 * s, 0.02, 0.9]], 0.035), vein([[0, 0.02, -0.1], [-0.42 * s, 0.03, 0.12], [-0.74 * s, 0.02, 0.5]], 0.03),
  ];
}

/** One song pipe: hexagonal crystal with a cut mouth of gold. */
export function pipe(x: number, z: number, r: number, h: number, seed: number, lit = 0.85): P[] {
  const q = (k: number, y: number): [number, number, number, number] => [x, y, z, r * k];
  return [
    { shape: 'loft', bone: B, sides: 6, subdiv: 0, smooth: 0, capEnd: 'none', color: hash(seed) < 0.4 ? AB.crystalLight : AB.crystal, mat: 'crystal', gloss: 0.4, path: [q(0.52, -0.1), q(0.56, h * 0.12), q(0.94, h * 0.2), q(0.98, h * 0.6), q(1, h)] },
    { shape: 'torus', bone: B, r: r * 0.98, tube: r * 0.13, segs: 6, sides: 4, pos: [x, h, z], color: AB.gold, mat: 'metal', smooth: 0 },
    // hollow: a dark throat, light that stands in it
    { shape: 'cyl', bone: B, r: r * 0.88, h: 0.05, sides: 6, pos: [x, h - 0.05, z], color: AB.void, mat: 'cloth' },
    ...(lit > 0 ? [{ shape: 'cyl', bone: B, r: r * 0.46, h: 0.03, sides: 6, pos: [x, h - 0.02, z], color: AB.goldLight, emissive: lit } as P] : []),
    // bands of steel, edges that catch the light
    { shape: 'torus', bone: B, r: r * 0.98, tube: r * 0.11, segs: 6, sides: 4, pos: [x, h * 0.62, z], color: AB.steelLight, mat: 'metal', smooth: 0 },
    { shape: 'torus', bone: B, r: r * 0.97, tube: r * 0.09, segs: 6, sides: 4, pos: [x, h * 0.42, z], color: AB.steel, mat: 'metal', smooth: 0 },
    ...[-1, 1].map((s): P => rimLine([[x + s * r * 0.5, h * 0.24, z + r * 0.86], [x + s * r * 0.5, h * 0.98, z + r * 0.88]], r * 0.05)),
    // the lip that speaks
    pane([[-r * 0.42, 0], [r * 0.42, 0], [r * 0.3, r * 1.3], [0, r * 1.75], [-r * 0.3, r * 1.3]], 0.05, [x, h * 0.24, z + r * 0.86], AB.void, { gloss: 0 }),
    pane([[-r * 0.46, 0], [r * 0.46, 0], [r * 0.4, r * 0.22], [-r * 0.4, r * 0.22]], 0.07, [x, h * 0.24 - r * 0.2, z + r * 0.88], AB.gold, { emissive: lit * 0.8 }),
  ];
}
export function songPipes(v: number): P[] {
  const h = [2.6 + hash(v) * 0.4, 3.7 + hash(v + 1) * 0.4, 3.1 + hash(v + 2) * 0.4];
  return [
    ...pipe(-0.72, 0.1, 0.32, h[0] as number, v), ...pipe(0, -0.16, 0.38, h[1] as number, v + 1), ...pipe(0.74, 0.08, 0.3, h[2] as number, v + 2),
    block([2.3, 0.34, 0.95], [0, 0.1, 0.02], v + 5, { color: AB.stoneLight, round: 0.25 }),
    { shape: 'loft', bone: B, sides: 4, subdiv: 0, color: AB.gold, mat: 'metal', path: [[-1.1, 1.42, 0.36, 0.05], [0, 1.5, 0.3, 0.05], [1.1, 1.42, 0.34, 0.05]] },
    shard(B, [-1.1, -0.1, 0.35], [-1.5, 0.75, 0.5], 0.2, v + 6), shard(B, [1.1, -0.1, 0.3], [1.42, 0.6, 0.42], 0.2, v + 7, { color: AB.crystalLight }),
  ];
}

/** Railing of the pulpit, 2.4 m: balusters of crystal, a stone hand rail with a line of gold. */
export function rail(v: number): P[] {
  const broken = v % 4 === 3;
  const n = 5;
  const out: P[] = [block([2.42, 0.18, 0.42], [0, 0.09, 0], v + 1, { color: AB.stoneDark, amp: 0.04 })];
  for (let i = 0; i < n; i++) {
    if (broken && (i === 2 || i === 3)) continue;
    const x = -0.96 + i * 0.48;
    out.push({ shape: 'lathe', bone: B, sides: 5, smooth: 0, profile: [[0.12, 0.16], [0.07, 0.28], [0.14, 0.5], [0.06, 0.74], [0.11, 0.84]], pos: [x, 0, 0], rot: [0, hash(v + i) * 70, 0], color: i % 2 ? AB.crystalLight : AB.crystal, mat: 'crystal', gloss: 0.4 });
  }
  if (!broken) out.push(block([2.46, 0.17, 0.46], [0, 0.92, 0], v + 2, { color: AB.stoneLight, amp: 0.05, round: 0.4 }), rimLine([[-1.2, 1.01, 0.19], [1.2, 1.01, 0.19]], 0.022, AB.gold), rimLine([[-1.2, 1.01, 0], [1.2, 1.01, 0]], 0.03, AB.gold), ...[-0.4, 0.4].map((x): P => block([0.05, 0.02, 0.44], [x, 1.01, 0], v, { color: AB.stoneDark, amp: 0 })));
  else out.push(block([1.05, 0.17, 0.46], [-0.7, 0.91, 0], v + 2, { color: AB.stoneLight, rot: [0, 0, -2], amp: 0.05, round: 0.4 }), block([0.9, 0.17, 0.44], [0.62, 0.3, 0.32], v + 3, { color: AB.stoneLight, rot: [12, 14, -24], round: 0.4 }), chunk(0.16, [0.2, 0.16, 0.5], v));
  return out;
}

/** Crystal that breaks out over the edge of a plate (front = towards the drop). */
export function crystalRim(v: number): P[] {
  const n = 3 + (v % 3);
  return Array.from({ length: n }, (_, i): P => {
    const x = ((i + 0.5) / n - 0.5) * 1.7 + (hash(v * 3 + i) - 0.5) * 0.3;
    const l = 0.26 + hash(v * 5 + i) * 0.5;
    return shard(B, [x, -0.1, -0.06], [x + (hash(v + i * 7) - 0.5) * 0.4, l, 0.3 + hash(v + i) * 0.35], 0.12 + l * 0.18, v * 9 + i, { color: hash(v + i * 3) < 0.4 ? AB.crystalLight : AB.crystal, vary: 0.5 });
  });
}
/** Low row of broken crystal: stands where a tall piece would hide the heroes. */
export function crystalCurb(v: number): P[] {
  return [
    ...Array.from({ length: 6 }, (_, i): P => {
      const x = -0.95 + i * 0.38 + (hash(v + i) - 0.5) * 0.16;
      const l = 0.28 + hash(v * 5 + i) * 0.42;
      return shard(B, [x, -0.12, (hash(i + v) - 0.5) * 0.3], [x + (hash(v * 3 + i) - 0.5) * 0.36, l, (hash(v * 7 + i) - 0.5) * 0.5], 0.2 + hash(v + i * 9) * 0.08, v * 13 + i, { color: i % 3 === 1 ? AB.crystalLight : AB.crystal, sides: 5 });
    }),
    vein([[-0.7, 0.03, 0.36], [-0.1, 0.04, 0.46], [0.6, 0.03, 0.34]], 0.022, 0.7),
  ];
}
export { ghost, sheen };
