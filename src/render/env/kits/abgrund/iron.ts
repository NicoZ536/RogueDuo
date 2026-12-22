/** Chain steel: links thick as towers, anchors, the lantern that shines inwards, pylon, bell, decking, the rings. */
import { AB } from './palette';
import { B, band, block, chainRun, chunk, crystal, grp, hash, pane, rimLine, sagging, shard, thickLink, vein } from './shapes';
import type { P, V3 } from './shapes';

/** Single link of one of the great chains, driven upright into the ground. */
export function linkGiant(v: number): P[] {
  const L = 6.2;
  const W = 3.2;
  const T = 0.44;
  const lean = (hash(v) - 0.5) * 9;
  return [
    ...grp([
      thickLink(L, W, T, { sides: 6, steps: 18, color: AB.steel }),
      band(L, W, T, 0, AB.steelLight, 0.5), band(L, W, T, 62, AB.rust, 0.26, 1.04), band(L, W, T, -58, AB.steelDark, 0.24, 1.08), band(L, W, T, 118, AB.steelDark, 0.2, 1.08),
      // inscription of the forge: struck notches
      ...[-0.9, -0.3, 0.3, 0.9].map((y): P => pane([[-0.12, -0.16], [0.12, -0.16], [0.05, 0.16], [-0.05, 0.16]], 0.05, [W / 2 - T, y, T * 0.86], AB.black2)),
      ...[-0.6, 0.1, 0.8].map((y): P => pane([[-0.12, 0.16], [0.12, 0.16], [0.05, -0.16], [-0.05, -0.16]], 0.05, [-W / 2 + T, y, T * 0.86], AB.black2)),
    ], [0, L * 0.5 - 0.95, 0], [lean * 0.4, 0, lean]),
    // the ground broke where it went in
    ...Array.from({ length: 7 }, (_, i): P => {
      const a = (i / 7) * Math.PI * 2 + v;
      return i % 2 ? shard(B, [Math.cos(a) * 1.25, -0.1, Math.sin(a) * 0.62], [Math.cos(a) * 1.75, 0.5 + hash(v + i) * 0.4, Math.sin(a) * 0.95], 0.26, v + i, { color: AB.crystal }) : block([0.62, 0.24, 0.5], [Math.cos(a) * 1.35, 0.12, Math.sin(a) * 0.72], v + i, { rot: [Math.sin(a) * 18, a * 40, -Math.cos(a) * 18] });
    }),
  ];
}
/** The same, lying: stands in where a tall link would hide the heroes. */
export function chainCurb(v: number): P[] {
  return [...grp([thickLink(2.1, 1.1, 0.17, { sides: 6, steps: 12 }), band(2.1, 1.1, 0.17, 0, AB.steelLight, 0.5)], [0, 0.17, 0], [90, 78 + hash(v) * 24, 0]), chunk(0.2, [0.8, 0.1, 0.5], v), chunk(0.15, [-0.9, 0.08, -0.4], v + 2)];
}

/** Lying ring with a stump of chain, a socket of dark crystal under it. */
export function anchorRing(v: number): P[] {
  const pts = sagging([1.5, 0.55, 0.2], [2.7, 0.12, 1.0], 3, 0.1);
  const out: P[] = [];
  // forged in eight pieces: every one has its own tone, struck bands hold the seams
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * 360 + v * 13;
    const c = i % 4 === 1 ? AB.rust : i % 3 === 0 ? AB.steelLight : i % 2 ? AB.steel : AB.steelDark;
    const arc = (deg: number): V3 => [Math.sin((deg / 180) * Math.PI) * 1.1, 0.44 + Math.sin(((deg + 40) / 180) * Math.PI) * 0.09, Math.cos((deg / 180) * Math.PI) * 1.1];
    out.push({ shape: 'loft', bone: B, sides: 6, subdiv: 0, smooth: 0, side: [0, 1, 0], color: c, mat: 'metal', gloss: 0.3, path: [0, 22.5, 45].map((k): [number, number, number, number] => [...arc(a0 + k), k === 22.5 ? 0.25 : 0.27]) });
    out.push({ shape: 'loft', bone: B, sides: 6, subdiv: 0, smooth: 0, side: [0, 1, 0], color: AB.steelDark, mat: 'metal', path: [-5, 5].map((k): [number, number, number, number] => [...arc(a0 + k), 0.31]) });
  }
  out.push(
    crystal(B, [[0, -0.1, 0, 0.8], [0, 0.12, 0, 0.7], [0, 0.18, 0, 0.42]], v + 3, { sides: 7, color: AB.crystalDark }),
    shard(B, [-0.2, 0.1, 0.1], [-0.34, 0.62, 0.16], 0.16, v + 4, { color: AB.crystal }), shard(B, [0.22, 0.1, -0.1], [0.36, 0.46, -0.2], 0.13, v + 5, { color: AB.crystalLight }),
    block([0.6, 0.78, 0.5], [1.16, 0.4, 0.05], v + 1, { color: AB.steelDark, rot: [0, 10, -6], round: 0.25 }),
    ...chainRun(pts, 0.66, 0.4, 0.08),
    vein([[-0.62, 0.06, 0.4], [-0.1, 0.2, 0.36], [0.3, 0.16, 0.44], [0.7, 0.06, 0.3]], 0.026, 0.6),
  );
  return out;
}

/** Lantern that shines inwards: a black heart in a cage of links, magenta around it. */
export function voidLantern(v: number): P[] {
  const s = v % 2 ? 1 : -1;
  const post: V3[] = [[0, 0, 0], [0.02 * s, 0.8, 0], [-0.04 * s, 1.75, 0], [0.12 * s, 2.12, 0.02], [0.42 * s, 2.16, 0.05]];
  const c: V3 = [0.46 * s, 1.36, 0.06];
  return [
    { shape: 'loft', bone: B, sides: 6, subdiv: 1, color: AB.steel, mat: 'metal', gloss: 0.3, path: post.map((p, i): [number, number, number, number] => [...p, [0.12, 0.075, 0.065, 0.055, 0.03][i] as number]) },
    crystal(B, [[0, -0.05, 0, 0.42], [0, 0.18, 0, 0.36], [0, 0.34, 0, 0.16]], v + 1, { sides: 6, color: AB.crystal }),
    ...chainRun([[0.42 * s, 2.14, 0.05], [0.44 * s, 1.98, 0.05], [0.46 * s, 1.82, 0.06]], 0.22, 0.13, 0.026, { steps: 8, sides: 4 }),
    { shape: 'crystal', bone: B, r: 0.2, h: 0.5, mid: 0.5, sides: 6, pos: [c[0], c[1] - 0.25, c[2]], color: AB.core, emissive: 1, mat: 'crystal' },
    { shape: 'sphere', bone: B, r: 0.135, detail: 1, pos: [c[0] + 0.02, c[1] + 0.02, c[2] + 0.12], color: AB.void, mat: 'cloth' },
    ...[0, 60, 120].map((a): P => ({ shape: 'torus', bone: B, r: 0.3, tube: 0.022, segs: 14, sides: 3, pos: c, rot: [90, a, 0], scale: [1, 1, 1.18], color: AB.steelLight, mat: 'metal' })),
    { shape: 'torus', bone: B, r: 0.31, tube: 0.03, segs: 12, sides: 4, pos: c, color: AB.steel, mat: 'metal' },
    { shape: 'cone', bone: B, r: 0.17, h: 0.16, sides: 6, pos: [c[0], c[1] + 0.33, c[2]], color: AB.steelDark, mat: 'metal' },
    shard(B, [c[0], c[1] - 0.32, c[2]], [c[0], c[1] - 0.62, c[2]], 0.05, v, { color: AB.crystalLight }),
  ];
}

/** Obelisk with a floating weight: the ring says which way things fall. */
export function gravityPylon(v: number): P[] {
  return [
    block([1.05, 0.26, 1.05], [0, 0.11, 0], v, { color: AB.steelDark, round: 0.2 }),
    { shape: 'box', bone: B, size: [0.62, 1.35, 0.62], taper: 0.66, bevel: 0.24, pos: [0, 0.9, 0], color: AB.steel, mat: 'metal', gloss: 0.35 },
    { shape: 'crystal', bone: B, r: 0.26, h: 0.86, mid: 0.3, sides: 4, pos: [0, 1.52, 0], color: AB.crystalLight, mat: 'crystal', gloss: 0.5 },
    ...[0, 90, 180, 270].map((a): P => grp([rimLine([[-0.12, 0.36, 0.33], [-0.09, 1.0, 0.27], [0, 1.22, 0.255], [0.09, 1.0, 0.27], [0.12, 0.36, 0.33]], 0.016, AB.steelLight)], [0, 0, 0], [0, a, 0])[0] as P),
    { shape: 'torus', bone: B, r: 0.66, tube: 0.085, segs: 18, sides: 5, pos: [0, 1.28, 0], rot: [10, 0, 7], color: AB.steelDark, mat: 'metal' },
    { shape: 'torus', bone: B, r: 0.7, tube: 0.034, segs: 18, sides: 4, pos: [0, 1.31, 0], rot: [10, 0, 7], color: AB.core, emissive: 1 },
    ...[0, 1, 2].map((i): P => block([0.2, 0.26, 0.2], [Math.cos(i * 2.09 + 0.5) * 0.68, 1.28 + Math.sin(i * 2.09) * 0.07, Math.sin(i * 2.09 + 0.5) * 0.68], v + i, { color: AB.steelLight, rot: [0, -i * 120, 0] })),
    ...[0, 1, 2, 3].map((i): P => vein([[Math.cos(i * 1.57 + 0.8) * 0.55, 0.03, Math.sin(i * 1.57 + 0.8) * 0.55], [Math.cos(i * 1.57 + 0.9) * 0.8, 0.04, Math.sin(i * 1.57 + 0.9) * 0.8], [Math.cos(i * 1.57 + 0.7) * 1.05, 0.03, Math.sin(i * 1.57 + 0.7) * 1.05]], 0.026, 0.7)),
  ];
}

/** Bell without a clapper on an arch of chain. */
export function echoBell(v: number): P[] {
  const arch: V3[] = Array.from({ length: 9 }, (_, i): V3 => {
    const a = (i / 8) * Math.PI;
    return [Math.cos(a) * 0.98, 0.15 + Math.sin(a) ** 0.8 * 2.3, 0];
  });
  return [
    ...chainRun(arch, 0.86, 0.36, 0.075, { steps: 8, sides: 5 }),
    ...[-1, 1].map((s): P => crystal(B, [[s * 1.0, -0.1, 0, 0.36], [s * 1.0, 0.2, 0, 0.3], [s * 0.98, 0.42, 0, 0.14]], v + s + 2, { sides: 6 })),
    { shape: 'lathe', bone: B, sides: 14, subdiv: 1, profile: [[0.6, 0.82], [0.56, 0.9], [0.43, 1.16], [0.37, 1.5], [0.27, 1.72], [0.06, 1.8]], color: AB.bronze, mat: 'metal', gloss: 0.5 },
    { shape: 'torus', bone: B, r: 0.585, tube: 0.045, segs: 16, sides: 4, pos: [0, 0.83, 0], color: AB.core, emissive: 0.8 },
    { shape: 'torus', bone: B, r: 0.425, tube: 0.026, segs: 14, sides: 4, pos: [0, 1.22, 0], color: AB.gold, mat: 'metal' },
    { shape: 'cyl', bone: B, r: 0.5, h: 0.03, sides: 14, pos: [0, 0.86, 0], color: AB.void, mat: 'cloth' },
    { shape: 'torus', bone: B, r: 0.1, tube: 0.035, segs: 8, sides: 4, pos: [0, 1.88, 0], rot: [90, 0, 0], color: AB.steelLight, mat: 'metal' },
    ...chainRun([[0, 1.95, 0], [0, 2.16, 0], [0, 2.38, 0]], 0.3, 0.17, 0.034, { steps: 8, sides: 4 }),
    vein([[-0.34, 1.02, 0.42], [-0.24, 1.22, 0.38], [-0.28, 1.42, 0.27]], 0.02, 0.8),
  ];
}

/** Heap of bond rings that somebody took off the dead. A few still remember. */
export function ringPile(v: number): P[] {
  const out: P[] = [];
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4 + v;
    const d = 0.56 * Math.sqrt((i + 0.3) / 24);
    const r = 0.1 + hash(v * 7 + i) * 0.055;
    const lit = i === 5 || i === 13 || i === 20;
    out.push({ shape: 'torus', bone: B, r, tube: 0.024, segs: 9, sides: 3, pos: [Math.cos(a) * d, 0.05 + (0.56 - d) * 0.3 + (i % 3) * 0.02, Math.sin(a) * d], rot: [(hash(v + i) - 0.5) * 70, hash(v + i * 3) * 360, (hash(v + i * 5) - 0.5) * 60], color: lit ? AB.cyan : i % 3 === 0 ? AB.gold : AB.bronze, mat: 'metal', emissive: lit ? 0.55 : undefined });
  }
  return out;
}

/** Decking of slabs between two chains, 2.2 × 2.2 m (gallery and hand-placed pieces; whole bridges are drawn by the void layer). */
export function chainBridge(v: number): P[] {
  const out: P[] = [];
  for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) out.push(block([1.02, 0.12, 0.62], [-0.53 + k * 1.06 + (r % 2 ? 0.08 : -0.06), 0.02, -0.72 + r * 0.72], v * 7 + r * 2 + k, { rot: [0, (hash(v + r + k) - 0.5) * 5, 0] }));
  for (const s of [-1, 1]) out.push(...chainRun(Array.from({ length: 5 }, (_, i): V3 => [s * 1.16, 0.08, -1.1 + i * 0.55]), 0.76, 0.36, 0.075, { steps: 8, sides: 4 }));
  return out;
}
