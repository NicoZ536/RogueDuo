/** What is left of the palace: arches, walls, stairs and kings, all of them no longer standing the way they should. */
import { AB } from './palette';
import { B, block, chunk, grp, hash, pane, rimLine, shard, spike, vein, wedge } from './shapes';
import type { P, V3 } from './shapes';

/** Voussoirs of a pointed arch between two feet at ±w; `from..to` = share of the curve that is still there. */
export function archStones(w: number, h: number, d: number, seed: number, from = 0, to = 1, n = 11, color?: number): P[] {
  const at = (t: number): [number, number] => {
    const s = t < 0.5 ? -1 : 1;
    const k = t < 0.5 ? t * 2 : (1 - t) * 2;
    return [s * w * (1 - k ** 1.7), h * Math.sin(k * 1.42) / Math.sin(1.42)];
  };
  const out: P[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    if (t < from || t > to) continue;
    const a = at(i / n);
    const b = at((i + 1) / n);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    out.push(block([l * 0.97, i === (n - 1) / 2 ? 0.86 : 0.62, d], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], seed + i, { rot: [0, 0, (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI], amp: 0.05, color: color ?? (i % 4 === 1 ? AB.stoneLight : i % 3 === 0 ? AB.stoneDark : AB.stone) }));
  }
  return out;
}
/** Fluted palace column, `y0..y1`, with base and capital where they are left. */
export function column(x: number, z: number, r: number, y0: number, y1: number, o: { cap?: boolean; base?: boolean; color?: number } = {}): P[] {
  const c = o.color ?? AB.stoneLight;
  const out: P[] = [{ shape: 'lathe', bone: B, sides: 16, lobes: 8, lobeDepth: 0.09, profile: [[r * 1.04, y0], [r, (y0 + y1) / 2], [r * 0.9, y1]], pos: [x, 0, z], color: c, mat: 'stone', smooth: 20 }];
  if (o.base !== false) out.push(block([r * 2.9, r * 0.6, r * 2.9], [x, y0 + r * 0.3, z], 3, { color: AB.stone, round: 0.2 }));
  if (o.cap !== false) out.push(block([r * 2.8, r * 0.5, r * 2.8], [x, y1 + r * 0.25, z], 5, { color: AB.stoneLight, round: 0.15 }), { shape: 'torus', bone: B, r: r * 1.02, tube: r * 0.14, segs: 12, sides: 4, pos: [x, y1 - r * 0.2, z], color: AB.stone, mat: 'stone' });
  return out;
}

/** Palace arch that hangs a hand above the floor; crystal holds its feet, stones that left keep their distance. */
export function archFloating(v: number): P[] {
  const gone = 0.62 + hash(v) * 0.12;
  const y = 0.35;
  return [
    ...grp(archStones(2.0, 3.0, 0.8, v * 3, 0.06, gone, 13), [0, 2.0 + y, 0], [0, 0, -2]),
    ...column(-2.02, 0, 0.36, y + 0.1, 2.25 + y, { base: true }),
    ...column(2.02, 0, 0.36, y + 0.5, 2.0 + y, { base: false, cap: false }),
    // undersides lit by the drop, crystal that hangs from them
    shard(B, [-2.02, y + 0.12, 0], [-1.95, -0.3, 0.05], 0.44, v + 1, { mid: 0.12, color: AB.under }), shard(B, [2.02, y + 0.55, 0], [2.1, -0.05, 0.04], 0.36, v + 2, { mid: 0.12, color: AB.under }),
    spike([-2.3, y, 0.3], [-2.9, 1.5, 0.5], 0.24, v + 3), spike([2.28, y + 0.5, 0.2], [2.8, 1.7, 0.4], 0.2, v + 4, { color: AB.crystalLight }),
    ...[0, 1, 2, 3, 4].map((i): P => block([0.52 - i * 0.04, 0.44, 0.6], [1.1 + i * 0.34 + hash(v + i) * 0.2, 4.7 + y - i * 0.55 + hash(v * 3 + i) * 0.5, (hash(v + i * 7) - 0.5) * 0.9], v + 20 + i, { rot: [hash(i + v) * 40 - 20, hash(i * 3 + v) * 50, -50 - i * 12] })),
    // keystone with the washed-out sun
    { shape: 'torus', bone: B, r: 0.2, tube: 0.045, segs: 14, sides: 4, pos: [-0.12, 5.08 + y, 0.46], rot: [90, 0, 0], color: AB.gold, mat: 'metal' },
    vein([[-2.3, 1.0 + y, 0.33], [-2.1, 1.5 + y, 0.36], [-2.2, 1.95 + y, 0.32]], 0.028, 0.7),
  ];
}

/** Piece of palace wall, tipped, with an empty window. */
export function wallTilted(v: number): P[] {
  const s = v % 2 ? 1 : -1;
  const wall: P[] = [];
  const rows = 7;
  for (let r = 0; r < rows; r++) for (let k = 0; k < 4; k++) {
    const y = 0.28 + r * 0.55;
    const x = -1.17 + k * 0.78 + (r % 2 ? 0.2 : -0.12);
    // window, and a torn upper corner
    if (r >= 2 && r <= 4 && Math.abs(x) < 0.55) continue;
    if (r + (s > 0 ? k : 3 - k) * 0.9 > 7.4 + hash(v + k) * 0.8) continue;
    wall.push(block([0.75, 0.52, 0.52], [x, y, 0], v * 31 + r * 4 + k, { amp: 0.05, round: 0.1 }));
  }
  wall.push(...grp(archStones(0.62, 0.62, 0.62, v + 60, 0, 1, 5, AB.stoneLight), [0, 2.5, 0]), block([1.5, 0.16, 0.74], [0, 1.28, 0.05], v + 70, { color: AB.stoneLight }), rimLine([[-0.6, 2.0, 0.02], [0.6, 2.0, 0.02]], 0.03, AB.steelDark), rimLine([[0, 1.36, 0.02], [0, 3.0, 0.02]], 0.03, AB.steelDark));
  return [
    ...grp(wall, [0, -0.12, 0], [-9, 0, s * 13]),
    spike([-1.1 * s, -0.2, 0.4], [-1.7 * s, 1.5, 0.62], 0.34, v + 1), spike([-1.4 * s, -0.2, -0.1], [-2.0 * s, 0.9, -0.1], 0.26, v + 2, { color: AB.crystalLight }),
    chunk(0.3, [1.2 * s, 0.14, 0.7], v + 3), chunk(0.2, [0.5 * s, 0.1, 0.95], v + 4), block([0.6, 0.4, 0.46], [1.7 * s, 0.2, 0.2], v + 5, { rot: [10, 30, 16] }),
  ];
}

/** Four steps that lead nowhere; the last ones already float. */
export function stairFragment(v: number): P[] {
  const out: P[] = [];
  for (let i = 0; i < 4; i++) {
    const lift = i === 3 ? 0.2 : i === 2 ? 0.07 : 0;
    out.push(block([2.0 - i * 0.12, 0.3, 0.62], [(hash(v + i) - 0.5) * 0.1 * i, 0.15 + i * 0.3 + lift, 0.72 - i * 0.5], v * 5 + i, { color: i % 2 ? AB.stone : AB.stoneLight, rot: i > 1 ? [(hash(v + i) - 0.5) * 6, (hash(v + i * 3) - 0.5) * 8, (hash(v + i * 5) - 0.5) * 7] : [0, 0, 0], amp: 0.06 }));
    if (i < 3) out.push(block([1.86 - i * 0.12, 0.3 + i * 0.3, 0.44], [0, (0.3 + i * 0.3) / 2 - 0.02, 0.28 - i * 0.5], v * 9 + i, { color: AB.stoneDark }));
  }
  out.push(
    shard(B, [0.5, 1.02, -0.78], [0.42, 0.42, -0.8], 0.24, v + 1, { mid: 0.2, color: AB.under }), shard(B, [-0.5, 1.02, -0.78], [-0.6, 0.6, -0.84], 0.2, v + 2, { mid: 0.2, color: AB.under }),
    chunk(0.17, [0.95, 1.5, -1.0], v + 3), chunk(0.12, [0.4, 1.74, -1.3], v + 4, { color: AB.crystal }), chunk(0.2, [-1.1, 0.12, 0.7], v + 5),
    spike([-0.95, -0.1, -0.4], [-1.35, 0.95, -0.3], 0.22, v + 6), rimLine([[-0.9, 0.31, 1.03], [0.9, 0.31, 1.03]], 0.02, AB.edge),
  );
  return out;
}

/** A king of the palace, sword before him. Feet at 0, crown at 3.05. */
function king(v: number): P[] {
  const c = AB.stoneLight;
  const d = AB.stone;
  const limb = (pts: V3[], r0: number, r1: number, color: number = c): P => ({ shape: 'loft', bone: B, sides: 7, subdiv: 1, color, mat: 'stone', path: pts.map((p, i): [number, number, number, number] => [...p, r0 + (r1 - r0) * (i / (pts.length - 1))]) });
  return [
    // robe with stone pleats
    { shape: 'lathe', bone: B, sides: 20, lobes: 9, lobeDepth: 0.13, lobeFade: 0.9, squash: [1, 0.78], subdiv: 1, profile: [[0.6, 0], [0.52, 0.5], [0.4, 1.1], [0.32, 1.6], [0.4, 2.0], [0.34, 2.24], [0.14, 2.36]], color: c, mat: 'stone', smooth: 30 },
    // mantle over the shoulders
    { shape: 'shell', bone: B, r: [0.56, 0.62, 0.48], az: [0, 360], pol: [8, 84], thickness: 0.05, segs: [14, 4], pos: [0, 1.86, -0.02], color: d, mat: 'stone', flare: 0.05 },
    { shape: 'loft', bone: B, sides: 8, subdiv: 1, color: d, mat: 'stone', path: [[0, 2.1, -0.24, 0.42, 0.12], [0, 1.2, -0.42, 0.5, 0.1], [0, 0.1, -0.6, 0.62, 0.1]] },
    { shape: 'sphere', bone: B, r: 0.2, detail: 1, squash: [0.9, 1.2, 1], pos: [0, 2.56, 0.02], color: c, mat: 'stone' },
    { shape: 'loft', bone: B, sides: 6, subdiv: 1, color: d, mat: 'stone', path: [[0, 2.48, 0.14, 0.13, 0.09], [0, 2.3, 0.2, 0.1, 0.07], [0, 2.1, 0.2, 0.02]] },
    // crown: ring and rays of the sun
    { shape: 'torus', bone: B, r: 0.2, tube: 0.035, segs: 12, sides: 4, pos: [0, 2.72, 0], color: AB.gold, mat: 'metal' },
    ...Array.from({ length: 7 }, (_, i): P => {
      const a = (i / 7) * Math.PI * 2;
      return { shape: 'cone', bone: B, r: 0.045, h: 0.3 + (i % 2) * 0.1, sides: 4, pos: [Math.sin(a) * 0.2, 2.72, Math.cos(a) * 0.2], rot: [Math.cos(a) * 16, 0, -Math.sin(a) * 16], color: c, mat: 'stone' };
    }),
    limb([[0.4, 2.06, 0.02], [0.5, 1.72, 0.2], [0.1, 1.5, 0.52]], 0.15, 0.09), limb([[-0.4, 2.06, 0.02], [-0.5, 1.72, 0.2], [-0.1, 1.44, 0.52]], 0.15, 0.09),
    // sword, point on the ground
    pane([[-0.07, 0.02], [0.07, 0.02], [0.09, 1.34], [-0.09, 1.34]], 0.05, [0, 0, 0.55], v % 2 ? AB.steelLight : AB.stone, { mat: 'metal' }), block([0.5, 0.09, 0.1], [0, 1.36, 0.55], 3, { color: AB.stoneDark }), limb([[0, 1.36, 0.55], [0, 1.66, 0.55]], 0.05, 0.05, AB.stoneDark),
  ];
}
/** The king head down, his plinth above him: he never fell, the palace turned over. */
export function statueInverted(v: number): P[] {
  return [
    ...grp([...king(v), block([1.5, 0.42, 1.4], [0, -0.2, -0.02], v + 1, { color: AB.stone }), block([1.24, 0.2, 1.16], [0, 0.08, -0.02], v + 2, { color: AB.stoneLight })], [0, 3.32, 0], [180, 0, 0]),
    // torn foundation on top of the plinth, crystal grows out of it
    ...[0, 1, 2, 3].map((i): P => chunk(0.24 + hash(v + i) * 0.12, [Math.cos(i * 1.57 + 0.6) * 0.5, 3.78, Math.sin(i * 1.57 + 0.6) * 0.46], v + i, { color: AB.stoneDark })),
    shard(B, [0.3, 3.7, 0.1], [0.62, 4.42, 0.16], 0.2, v + 6), shard(B, [-0.3, 3.7, -0.1], [-0.5, 4.2, 0.05], 0.18, v + 7, { color: AB.crystalLight }),
    // where the crown points, the floor split
    vein([[-0.5, 0.02, 0.3], [0, 0.03, 0.12], [0.36, 0.02, 0.44], [0.8, 0.02, 0.5]], 0.032), vein([[0, 0.02, 0.1], [-0.14, 0.03, -0.4], [0.1, 0.02, -0.8]], 0.026),
    chunk(0.13, [0.6, 0.09, -0.3], v + 8), chunk(0.1, [-0.66, 0.07, 0.46], v + 9, { color: AB.crystal }),
  ];
}
/** Broken drum and stones: what stands in for a tall ruin near the camera. */
export function stoneCurb(v: number): P[] {
  return [
    { shape: 'lathe', bone: B, sides: 16, lobes: 8, lobeDepth: 0.09, profile: [[0.4, -0.45], [0.4, 0.45]], pos: [0.3, 0.36, 0], rot: [90, 0, 0], color: AB.stoneLight, mat: 'stone', smooth: 20 } as P,
    block([0.8, 0.34, 0.6], [-0.7, 0.15, 0.1], v, { rot: [6, 24, 4] }), chunk(0.24, [0.95, 0.13, 0.5], v + 1), chunk(0.17, [-0.2, 0.1, 0.62], v + 2),
    shard(B, [-0.95, -0.1, -0.2], [-1.25, 0.55, -0.1], 0.18, v + 3),
  ];
}

/** Boulder that hangs knee-high: paved above, crystal below. */
export function floatingRock(v: number): P[] {
  return [
    ...wedge(0.86 + hash(v) * 0.2, 0.7 + hash(v + 1) * 0.16, 1.25 + hash(v + 2) * 0.2, 0.95, v * 17 + 3, { n: 7 }),
    ...(v % 3 === 0 ? column(0.1, 0, 0.24, 1.3, 2.0, { cap: false }) : v % 3 === 1 ? [block([0.7, 0.24, 0.5], [-0.1, 1.42, 0], v, { rot: [0, 30, 5] }), spike([0.4, 1.2, 0.1], [0.62, 2.1, 0.1], 0.18, v + 4)] : [spike([-0.3, 1.2, 0], [-0.5, 2.3, -0.1], 0.24, v + 4), spike([0.2, 1.2, 0.1], [0.5, 1.8, 0.2], 0.16, v + 5, { color: AB.crystalLight })]),
    chunk(0.12, [1.1, 0.8, 0.3], v + 6), chunk(0.09, [-1.05, 0.62, 0.2], v + 7, { color: AB.crystal }), chunk(0.1, [0.5, 0.32, 0.5], v + 8, { color: AB.under }),
  ];
}
/** Swarm of fragments in the air. */
export function debrisDrift(v: number): P[] {
  return Array.from({ length: 10 }, (_, i): P => {
    const a = i * 2.4 + v;
    const d = 0.35 + 1.25 * Math.sqrt((i + 0.5) / 10);
    const y = 1.0 + hash(v * 7 + i) * 1.9;
    const s = 0.1 + hash(v * 3 + i) * 0.16;
    const pos: V3 = [Math.cos(a) * d, y, Math.sin(a) * d * 0.8];
    return i % 3 === 0 ? shard(B, pos, [pos[0] + s, pos[1] + s * 3.2, pos[2] + s * 0.6], s * 0.8, v + i, { color: i % 2 ? AB.crystalLight : AB.crystal }) : i % 3 === 1 ? block([s * 2.6, s * 1.3, s * 1.8], pos, v * 3 + i, { rot: [hash(i + v) * 90, hash(i * 5 + v) * 180, hash(i * 9) * 60] }) : chunk(s, pos, v * 5 + i, { color: i % 2 ? AB.stoneDark : AB.under });
  });
}
