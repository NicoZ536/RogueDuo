/** What lies beyond the rooms: peaks in the mist, the fortress on its rock, the steel ribs, the dome of ice. */
import { FK } from './palette';
import { B, CLEAN, SNOW, box, fringe, hash, prism, shard } from './shapes';
import { cap, mound, rock, strata } from './nature';
import type { P, V3 } from './shapes';

/**
 * Summit that stands out of the sea of mist: a height field with five ridges. Snow lies wherever the slope can hold it,
 * the rest is bare rock; both keep their flat facets.
 */
export const peakFar = (v: number): P[] => {
  const na = 26;
  const nr = 8;
  const H = 4.2 + (v % 3) * 1.0;
  const R = 2.9 + hash(v) * 0.6;
  const ridges = 4 + (v % 2);
  const rockT: number[] = [];
  const tint: number[] = [];
  const white: number[] = [];
  const whiteT: number[] = [];
  const at = (i: number, j: number): V3 => {
    const a = (i / na) * Math.PI * 2;
    const u = j / nr;
    const ridge = Math.abs(Math.sin((a * ridges) / 2 + v + Math.sin(a * 2 + v) * 0.4 + u * 0.5));
    const jag = (hash(v * 31 + (i % na) * 7 + j * 13) - 0.5) * (j === 0 ? 0 : 1);
    const r = R * u * (0.72 + 0.42 * (1 - ridge));
    const y = H * ((1 - u) ** 1.25 * 0.9 + (1 - ridge) * u * (1 - u) * 0.62) + jag * 0.34 * (1 - u * 0.6) - 0.35 * u;
    return [Math.cos(a) * r * 1.2 + jag * 0.16 + (hash(v) - 0.5) * (1 - u), y, Math.sin(a) * r + (hash(v + 3) - 0.5) * (1 - u)];
  };
  const put = (a: V3, b: V3, c: V3, s: number, u: number): void => {
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const g = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
    const n: V3 = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
    const up = n[1] / (Math.hypot(...n) || 1);
    if (up + (s - 0.5) * 0.3 - u * 0.12 > 0.5) {
      white.push(...a, ...b, ...c);
      whiteT.push(0.94 + s * 0.1 - u * 0.12);
    } else {
      rockT.push(...a, ...b, ...c);
      tint.push(0.8 + s * 0.34 - u * 0.2);
    }
  };
  for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) {
    const s = hash(v * 5 + i * 3 + j * 17);
    if (j > 0) put(at(i, j), at(i + 1, j), at(i + 1, j + 1), s, j / nr);
    put(at(i, j), at(i + 1, j + 1), at(i, j + 1), hash(v * 7 + i * 5 + j * 11), j / nr);
  }
  return [
    { shape: 'tris', bone: B, tris: rockT, tint, color: FK.rock, mat: 'stone', gloss: CLEAN, smooth: 0 },
    { shape: 'tris', bone: B, tris: white, tint: whiteT, color: FK.snow, mat: SNOW, gloss: 0, smooth: 24 },
  ];
};

/** Hochfirn from the pass: towers of steel on a rock, three windows lit. */
export const fortressFar = (v: number): P[] => {
  const s = FK.steelDark;
  const tower = (x: number, z: number, w: number, h: number): P[] => [
    { shape: 'box', bone: B, size: [w, h, w], taper: 0.86, bevel: 0.2, pos: [x, 1.6 + h / 2, z], color: s, mat: 'metal' },
    box([w * 1.12, 0.22, w * 1.12], [x, 1.6 + h, z], FK.steel),
    { shape: 'cone', bone: B, r: w * 0.66, h: w * 1.5, sides: 6, pos: [x, 1.7 + h, z], color: FK.steel, mat: 'metal' },
    
  ];
  return [
    ...strata(7.4, 3.6, 1.6, v + 3, 2), ...strata(3.0, 2.0, 0.8, v + 5, 1).map((p): P => ({ ...p, pos: [(p.pos?.[0] ?? 0) - 3.2, p.pos?.[1] ?? 0, 1.3] }) as P),
    box([5.4, 1.7, 1.0], [0, 2.3, 0], s), box([5.6, 0.2, 1.2], [0, 3.2, 0], FK.steel), cap([5.4, 0.2, 1.1], [0, 3.28, 0], v),
    ...tower(-2.4, 0.1, 1.1, 2.6), ...tower(2.3, 0, 1.2, 3.1), ...tower(-0.7, -0.4, 1.3, 4.4), ...tower(0.9, -0.3, 1.0, 3.5),
    box([0.12, 0.3, 0.06], [-0.7, 4.6, 0.24], FK.fire, { emissive: 0.8 }), box([0.1, 0.24, 0.06], [2.3, 3.7, 0.58], FK.fire, { emissive: 0.7 }), box([0.1, 0.2, 0.06], [0.4, 2.5, 0.52], FK.fire, { emissive: 0.6 }),
    ...fringe(-2.6, 2.6, 3.1, 0.6, 9, 1.0, v, 0.08),
  ];
};

/** Rib of the fortress in the dark behind the walls, glacier pressing in between. */
export const ribFar = (v: number): P[] => {
  const s = v % 2 ? 1 : -1;
  return [
    { shape: 'loft', bone: B, sides: 4, subdiv: 2, power: 4, path: [[-0.9 * s, -0.2, 0, 0.36, 0.26], [-0.5 * s, 2.4, 0, 0.3, 0.22], [0.4 * s, 4.6, 0.1, 0.24, 0.18]], color: FK.steel, mat: 'metal' },
    ...[0.9, 2.2, 3.4].map((y, i): P => box([0.86 - i * 0.1, 0.16, 0.66], [(-0.78 + i * 0.36) * s, y, 0], FK.steelLight, { rot: [0, 0, -12 * s] })),
    prism(0.6 * s, -0.4, 0.8, 2.6 + hash(v), v + 1, { color: FK.iceDark, tilt: [4, 20, 6 * s] }), prism(-1.3 * s, -0.5, 0.6, 1.8 + hash(v + 2), v + 3, { color: FK.iceDeep, tilt: [0, 40, -8 * s] }),
    mound(1.9, 1.3, 0.35, v + 4),
  ];
};

/** Rib of the dome: ice that grew upward and never met. */
export const domeRib = (v: number): P[] => {
  const s = v % 2 ? 1 : -1;
  return [
    shard([-0.8 * s, -0.2, 0], [0.5 * s, 5.2 + hash(v) * 0.8, 0.5], 0.72, FK.iceDeep, { sides: 6, mid: 0.45 }),
    shard([0.4 * s, -0.2, 0.1], [1.0 * s, 3.4, 0.5], 0.5, FK.ice, { sides: 6, mid: 0.4 }),
    shard([-1.4 * s, -0.2, 0.2], [-1.3 * s, 2.4 + hash(v + 2), 0.3], 0.42, FK.iceDark, { sides: 6 }),
    ...[0, 1, 2].map((i): P => shard([(i - 1) * 0.8, -0.1, 0.6], [(i - 1) * 1.05, 0.7 + hash(v + i) * 0.7, 0.9], 0.24, i % 2 ? FK.iceLight : FK.ice)),
    mound(2.0, 1.3, 0.32, v + 5),
  ];
};

/** Broken rim of the plateau: rock teeth that the snow could not cover, the drop towards +Z. */
export const cornice = (v: number): P[] => {
  const s = v % 2 ? 1 : -1;
  return [
    rock([0.1 * s, -0.02, 0.02], [0.52, 0.3 + hash(v) * 0.26, 0.34], v * 5 + 1, FK.rock), rock([0.62 * s, -0.05, 0.05], [0.3, 0.2, 0.24], v * 5 + 2, FK.rockLight), rock([-0.5 * s, -0.06, 0.08], [0.34, 0.24, 0.26], v * 5 + 3, FK.rockDark),
    ...(v % 3 === 0 ? [rock([-0.1, 0.06, -0.3], [0.3, 0.42, 0.26], v * 5 + 4, FK.rockLight)] : []),
  ];
};
/** The same edge in a glacier: a splinter of the lip that tilted and froze again. */
export const iceRim = (v: number): P[] => {
  const s = v % 2 ? 1 : -1;
  return [
    shard([-0.1 * s, -0.3, -0.05], [0.24 * s, 0.75 + hash(v) * 0.6, 0.22], 0.3, FK.ice, { sides: 6, mid: 0.55 }), shard([0.4 * s, -0.3, 0], [0.72 * s, 0.4 + hash(v + 1) * 0.3, 0.12], 0.22, FK.iceLight, { sides: 6, mid: 0.55 }),
    shard([-0.5 * s, -0.3, -0.02], [-0.66 * s, 0.26 + hash(v + 2) * 0.3, 0.16], 0.2, FK.iceDeep, { sides: 5, mid: 0.55 }),
  ];
};
/** Tower of rock that stands alone in the mist. */
export const crag = (v: number): P[] => {
  const s = v % 2 ? 1 : -1;
  return [
    ...strata(2.0, 1.7, 2.5 + (v % 3) * 0.5, v * 11 + 1, 5),
    ...strata(1.1, 1.0, 1.1 + hash(v) * 0.6, v * 11 + 7, 2).map((p): P => ({ ...p, pos: [(p.pos?.[0] ?? 0) + 1.2 * s, p.pos?.[1] ?? 0, (p.pos?.[2] ?? 0) + 0.35] }) as P),
    ...fringe(-0.6, 0.6, 1.3, 0.85, 4, 0.7, v, 0.06),
  ];
};
