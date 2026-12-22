/** What hangs around the rooms: islands with pieces of the palace, a tower upside down, a dome, the great chains. */
import { AB } from './palette';
import { archStones, column } from './ruins';
import { B, block, chunk, grp, hash, spike, thickLink, wedge } from './shapes';
import type { P, V3 } from './shapes';

const F = AB.far;
const FL = AB.farLight;
const FD = AB.farDark;

/** Slender tower with blind windows and a broken crown. */
function tower(x: number, z: number, w: number, y: number, h: number, seed: number, whole = false): P[] {
  const out: P[] = [
    { shape: 'cyl', bone: B, r: w * 0.62, r2: w * 0.52, h, sides: 8, pos: [x, y + h / 2, z], color: F, mat: 'stone', smooth: 0 },
    { shape: 'torus', bone: B, r: w * 0.6, tube: w * 0.09, segs: 8, sides: 4, pos: [x, y + h * 0.42, z], color: FL, mat: 'stone', smooth: 0 },
    { shape: 'torus', bone: B, r: w * 0.6, tube: w * 0.13, segs: 8, sides: 4, pos: [x, y + h * 0.9, z], color: FL, mat: 'stone', smooth: 0 },
  ];
  for (let i = 0; i < 3; i++) out.push(block([w * 0.2, h * 0.17, 0.12], [x + (i - 1) * w * 0.36, y + h * (0.6 + (i % 2) * 0.06), z + w * (i === 1 ? 0.56 : 0.44)], seed + i, { color: AB.void, rot: [0, (i - 1) * 40, 0] }));
  if (whole) out.push({ shape: 'cone', bone: B, r: w * 0.78, h: w * 2.1, sides: 8, pos: [x, y + h, z], color: FD, mat: 'stone', smooth: 0 });
  else for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    out.push(block([w * 0.36, w * (0.3 + hash(seed + i) * 0.7), w * 0.28], [x + Math.cos(a) * w * 0.46, y + h + w * 0.18, z + Math.sin(a) * w * 0.46], seed + i * 3, { color: i % 2 ? F : FL, rot: [0, -a * 57, 0] }));
  }
  return out;
}

/** Island in the drop with something of the palace on it. */
export function isleFar(v: number): P[] {
  const s = 1 + hash(v) * 0.25;
  const rx = 2.5 * s;
  const rz = 1.9 * s;
  const top = 4.2 + hash(v + 1) * 0.5;
  const out = wedge(rx, rz, top, 4.0, v * 29 + 5, { far: true, n: 9 });
  if (v % 4 === 0) out.push(...tower(-0.6, -0.3, 1.0, top - 0.1, 3.4, v), ...tower(0.75, 0.1, 0.62, top - 0.1, 1.9, v + 9, true), block([1.6, 0.5, 0.5], [0.4, top + 0.2, 0.8], v, { color: F }));
  else if (v % 4 === 1) out.push(...grp(archStones(1.25, 1.7, 0.6, v, 0, 0.7, 11, F), [0, top + 1.3, 0]), ...column(-1.25, 0, 0.27, top, top + 1.5, { color: FL }), ...column(1.25, 0, 0.27, top, top + 0.9, { color: FL, cap: false }), chunk(0.3, [0.6, top + 0.15, 0.7], v, { color: F }));
  else if (v % 4 === 2) out.push(spike([-0.6, top - 0.2, 0], [-1.3, top + 3.0, -0.3], 0.55, v, { color: AB.crystal }), spike([0.2, top - 0.2, 0.2], [0.5, top + 1.9, 0.1], 0.42, v + 1, { color: FL }), spike([0.9, top - 0.2, -0.1], [1.5, top + 1.1, 0], 0.3, v + 2, { color: AB.crystal }));
  else out.push(...grp([block([1.3, 0.4, 1.2], [0, 0.2, 0], v, { color: F }), { shape: 'lathe', bone: B, sides: 12, lobes: 6, lobeDepth: 0.1, profile: [[0.5, 0.4], [0.34, 1.2], [0.42, 1.7], [0.12, 1.95]], color: FL, mat: 'stone' } as P], [-0.4, top, 0], [0, 0, 6]), ...column(1.0, 0.2, 0.26, top, top + 1.6, { color: FL }), ...column(0.6, -0.7, 0.26, top, top + 0.8, { color: F, cap: false }));
  return out;
}
/** Tower that hangs head down from its own foundation. */
export function towerFar(v: number): P[] {
  const h = 4.4 + hash(v) * 1.2;
  const body = [...tower(0, 0, 1.25, 0, h, v, true), block([2.6, 0.7, 2.3], [0, -0.1, 0], v, { color: FD }), ...[0, 1, 2, 3, 4].map((i): P => chunk(0.5 + hash(v + i) * 0.3, [Math.cos(i * 1.26) * 0.9, -0.55, Math.sin(i * 1.26) * 0.8], v + i, { color: i % 2 ? F : FD }))];
  return [...grp(body, [0, h + 3.1, 0], [180, 0, (hash(v + 2) - 0.5) * 24]), spike([0.4, h + 3.4, 0], [0.9, h + 5.0, 0], 0.42, v + 3, { color: AB.crystal }), spike([-0.5, h + 3.4, 0.1], [-0.8, h + 4.5, 0.1], 0.32, v + 4, { color: FL })];
}
/** Half of the throne dome, a bowl in the air: ribs, broken rim, the light of the drop on its outside. */
export function domeFar(v: number): P[] {
  const c: V3 = [0, 4.6, 0];
  const out: P[] = [
    { shape: 'shell', bone: B, r: [3.0, 2.7, 3.0], az: [20, 318], pol: [92, 178], thickness: 0.28, segs: [16, 5], pos: c, color: F, mat: 'stone', smooth: 0 },
    { shape: 'cyl', bone: B, r: 0.5, r2: 0.22, h: 1.1, sides: 8, pos: [0, 1.55, 0], color: AB.underDark, mat: 'stone' },
  ];
  for (let i = 0; i < 8; i++) {
    const a = ((30 + i * 38) / 180) * Math.PI;
    out.push({ shape: 'loft', bone: B, sides: 4, subdiv: 1, color: i % 2 ? FL : AB.underDark, mat: 'stone', path: [0, 0.36, 0.72, 1].map((t): [number, number, number, number] => {
      const p = t * 1.45;
      return [c[0] + Math.sin(a) * Math.cos(p) * 3.12, c[1] - Math.sin(p) * 2.82 + (t === 0 ? 0.35 : 0), c[2] + Math.cos(a) * Math.cos(p) * 3.12, 0.17];
    }) });
  }
  for (let i = 0; i < 5; i++) out.push(chunk(0.24 + hash(v + i) * 0.2, [Math.cos(i * 1.3 + v) * 3.6, 4.4 + hash(v + i * 3) * 1.4, Math.sin(i * 1.3 + v) * 3.2], v + i, { color: i % 2 ? F : FL }));
  return out;
}
/** Three links of a great chain, rising out of the drop towards +Z / up and out of the picture. */
export function chainFar(v: number): P[] {
  const L = 4.6;
  const W = 2.5;
  const T = 0.4;
  const out: P[] = [];
  for (let i = 0; i < 4; i++) {
    const link = grp([thickLink(L, W, T, { sides: 6, steps: 12, color: i % 2 ? AB.steelDark : 0x4d5166 })], [0, 0, 0], [0, i % 2 ? 90 : 0, 0]);
    out.push(...grp(link, [0, 0.6 + i * (L - T * 2.6) * 0.74, i * (L - T * 2.6) * 0.67], [42, 0, 0]));
  }
  void v;
  return out;
}
