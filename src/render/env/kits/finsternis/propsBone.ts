/** Props of the bone field and of the corruption: piles, arches, the fallen bell, growths, shards of the corona. */
import { tine } from '../../../models/anatomy';
import { FI } from './palette';
import { B, bone, hash, head, rib, rod, seq, st, turn } from './pieces';
import type { P, V } from './pieces';

/** Heap of the counted: a mound of ash, skulls sorted on it, long bones stuck through. `v` = size and wear. */
export function bonePile(v: number, small = false): P[] {
  const r = seq(v * 31 + 5);
  const k = small ? 0.62 : 1;
  const out: P[] = [
    { shape: 'sphere', bone: B, r: 1, detail: small ? 1 : 2, squash: [1.08 * k, 0.62 * k, 0.96 * k], pos: [0, 0.04, 0], noise: [0.16, 2.4, v + 3], color: FI.boneDark, mat: 'bone', smooth: 30 },
  ];
  const rings: [number, number, number, number][] = small ? [[5, 0.5, 0.18, 0.3], [2, 0.18, 0.44, 0.32]] : [[7, 0.92, 0.2, 0.36], [5, 0.56, 0.52, 0.38], [2, 0.16, 0.82, 0.4]];
  let n = v * 40;
  for (const [count, rad, y, s] of rings) for (let i = 0; i < count; i++) {
    const a = (i / count) * 6.283 + r() * 0.5 + y * 3;
    n++;
    if (v === 1 && i % 4 === 3) continue;
    out.push(...head([Math.cos(a) * rad, y + (r() - 0.5) * 0.08, Math.sin(a) * rad], s * (0.88 + r() * 0.24), 90 - (a * 180) / Math.PI, n, { pitch: -14 }));
  }
  for (let i = 0; i < (small ? 3 : 8); i++) {
    const a = r() * 6.283;
    const q = (0.3 + r() * 0.5) * k;
    const l = 0.55 + r() * 0.3;
    const c: V = [Math.cos(a) * q, 0.62 * k - q * 0.36 + 0.06, Math.sin(a) * q];
    const d = a + 1.2 + r();
    out.push(bone([c[0] - Math.cos(d) * l * 0.5, c[1] - 0.1 + r() * 0.1, c[2] - Math.sin(d) * l * 0.5], [c[0] + Math.cos(d) * l * 0.5, c[1] + 0.12 + r() * 0.2, c[2] + Math.sin(d) * l * 0.5], 0.036, i % 2 === 0));
  }
  if (!small) for (const [a, h] of [[0.6, 0.62], [2.6, 0.84], [4.4, 0.5]] as const) out.push(tine(B, [[Math.cos(a) * 0.5, 0.4, Math.sin(a) * 0.5], [Math.cos(a) * 0.86, 0.4 + h * 0.6, Math.sin(a) * 0.86], [Math.cos(a) * 0.7, 0.4 + h, Math.sin(a) * 0.7]], 0.055, { sides: 5, color: FI.bone, mat: 'bone' }));
  return out;
}

/** Two pairs of ribs of something that was never a man; vertebrae run over the crown. */
export function boneArch(v: number): P[] {
  const out: P[] = [];
  const broken = v === 2;
  for (const [i, z] of [[0, -0.5], [1, 0.5]] as const) {
    const h = 4 + (i ? -0.24 : 0.1);
    out.push(rib(-1, 1.02, h, 0.95, 0.17, z, { seed: v + i, lean: 0.12 }));
    if (broken && i === 1) out.push({ shape: 'loft', bone: B, path: [[1.02, -0.3, z, 0.19, 0.15], [1.34, 0.95, z, 0.19, 0.13], [1.34, 1.7, z + 0.04, 0.16, 0.11], [1.28, 2.0, z + 0.04, 0.07, 0.05]], sides: 6, subdiv: 1, capStart: 'none', color: FI.boneMid, mat: 'bone' });
    else out.push(rib(1, 1.02, h, 0.95, 0.17, z, { seed: v + i + 9, lean: 0.12, color: i ? FI.boneMid : FI.bone }));
  }
  for (let i = 0; i < 4; i++) {
    const z = -0.78 + i * 0.52;
    const y = 4.0 - Math.abs(i - 1.3) * 0.07;
    out.push(st([0.34, 0.3, 0.36], [0, y, z], v + i, { color: i % 2 ? FI.boneMid : FI.bone, mat: 'bone', round: 0.5 }));
    out.push(tine(B, [[0, y + 0.1, z], [0, y + 0.36, z - 0.05], [0.02, y + 0.54, z - 0.18]], 0.075, { sides: 4, subdiv: 0, color: FI.bone, mat: 'bone' }));
  }
  // what the living tied to it: a rag, a small dark sun on a thread
  out.push(rod(B, [[-0.7, 3.42, 0.5], [0, 3.12, 0.56], [0.7, 3.4, 0.5]], 0.014, { color: FI.clothDark, knob: 1 }));
  out.push(turn([[0, -0.02], [0.17, -0.02], [0.17, 0.02], [0, 0.02]], [0, 2.86, 0.57], FI.goldDark, 'metal', 12, { rot: [90, 0, 0] }), rod(B, [[0, 3.12, 0.56], [0, 2.98, 0.57]], 0.01, { color: FI.clothDark, knob: 1 }));
  for (const s of [-1, 1]) out.push(...head([s * 1.0, 0.16, 0.86], 0.32, s * -20, v * 3 + s + 4), bone([s * 1.5, 0.06, 0.4], [s * 0.7, 0.1, 0.94], 0.035, true));
  out.push({ shape: 'sphere', bone: B, r: 0.5, detail: 1, squash: [1.0, 0.34, 1.3], pos: [-1.05, 0, 0], noise: [0.1, 3, v], color: FI.boneDark, mat: 'bone' }, { shape: 'sphere', bone: B, r: 0.5, detail: 1, squash: [1.0, 0.34, 1.3], pos: [1.05, 0, 0], noise: [0.1, 3, v + 5], color: FI.boneDark, mat: 'bone' });
  return out;
}

/** The bell that called to supper, half sunk where it fell. */
export function crackedBell(): P[] {
  const tilt: V = [-24, 18, 21];
  const body: P[] = [
    { shape: 'lathe', bone: B, sides: 22, subdiv: 1, profile: [[1.08, -0.5], [1.12, -0.36], [0.98, -0.16], [0.8, 0.24], [0.7, 0.66], [0.62, 0.94], [0.42, 1.08], [0, 1.12]], rot: tilt, pos: [0, 0.3, 0], color: FI.verdi, mat: 'metal' },
    ...[[1.02, -0.26, 0.05], [0.83, 0.2, 0.035], [0.72, 0.62, 0.035]].map(([r, y, t]): P => ({ shape: 'torus', bone: B, r: r!, tube: t!, segs: 22, sides: 4, rot: tilt, pos: off(tilt, [0, y!, 0], [0, 0.3, 0]), color: FI.goldLight, mat: 'metal' })),
  ];
  // crack from rim to crown, open and black, edged with bright metal
  const c: [number, number][] = [[-0.2, -0.44], [-0.02, -0.2], [-0.12, 0.05], [0.06, 0.3], [-0.03, 0.6], [0.07, 0.86]];
  for (let i = 0; i < c.length - 1; i++) {
    const [a, y] = c[i]!;
    const [b, z] = c[i + 1]!;
    const rad = (yy: number): number => (yy < -0.1 ? 1.06 : yy < 0.3 ? 0.88 : yy < 0.7 ? 0.76 : 0.6);
    const p = (ang: number, yy: number, o: number): V => off(tilt, [Math.sin(ang + 0.1) * (rad(yy) + o), yy, Math.cos(ang + 0.1) * (rad(yy) + o)], [0, 0.3, 0]);
    out2(body, p(a, y, 0.01), p(b, z, 0.01), 0.055 * (1 - i * 0.13));
  }
  const yoke = off(tilt, [0, 1.24, 0], [0, 0.3, 0]);
  body.push({ shape: 'torus', bone: B, r: 0.2, tube: 0.055, segs: 10, sides: 5, pos: yoke, rot: [tilt[0] + 90, tilt[1], tilt[2]], color: FI.gold, mat: 'metal' });
  // ground pushed up around the rim, slabs broken by the fall
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + 0.2;
    body.push(st([0.46 + hash(i) * 0.24, 0.17, 0.34 + hash(i + 3) * 0.2], [Math.cos(a) * 1.22, 0.06, Math.sin(a) * 1.18], i, { rot: [Math.sin(a) * -22, (-a * 180) / Math.PI + 90, Math.cos(a) * 20], color: i % 2 ? FI.stoneDark : FI.stone }));
  }
  body.push(...head([1.3, 0.18, 0.74], 0.32, 30, 12), bone([-1.25, 0.08, 0.9], [-0.7, 0.1, 1.26], 0.04));
  return body;
}
const D = Math.PI / 180;
/** Point turned like a part (X, then Y, then Z) around the local origin, moved by `o`. */
function off(r: V, p: V, o: V): V {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(r[0] * D), Math.sin(r[0] * D), Math.cos(r[1] * D), Math.sin(r[1] * D), Math.cos(r[2] * D), Math.sin(r[2] * D)];
  let [x, y, z] = p;
  [y, z] = [y * cx - z * sx, y * sx + z * cx];
  [x, z] = [x * cy + z * sy, -x * sy + z * cy];
  [x, y] = [x * cz - y * sz, x * sz + y * cz];
  return [x + o[0], y + o[1], z + o[2]];
}
const out2 = (out: P[], a: V, b: V, r: number): void => void out.push({ shape: 'loft', bone: B, path: [[...a, r * 0.7], [...b, r * 0.6]], sides: 5, subdiv: 0, capStart: 'flat', capEnd: 'flat', color: FI.void, mat: 'metal' });

/** Corruption that has become flesh: black blisters, violet veins that run between them. */
export function voidGrowth(v: number): P[] {
  const r = seq(v * 17 + 3);
  const skin = 0x3a3050;
  const out: P[] = [{ shape: 'sphere', bone: B, r: 0.92, detail: 2, squash: [1, 0.2, 0.94], pos: [0, 0.0, 0], noise: [0.16, 3, v], color: 0x3a2f4e, mat: 'leather' }];
  const blobs: [number, number, number, number][] = [[0, 0.42, -0.08, 0.48]];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + r() * 0.4;
    const q = 0.44 + r() * 0.2;
    blobs.push([Math.cos(a) * q, 0.18 + r() * 0.16, Math.sin(a) * q, 0.2 + r() * 0.13]);
  }
  blobs.forEach(([x, y, z, s], i) => {
    out.push({ shape: 'sphere', bone: B, r: s, detail: i === 0 ? 2 : 1, squash: [1, 1.08, 1], pos: [x, y, z], noise: [0.03, 6, i], color: skin, shade: 0.86 + r() * 0.3, gloss: 0.9, mat: 'leather', smooth: 80 });
    // a wet mouth on the ripe ones
    if (i % 3 === 0) out.push({ shape: 'sphere', bone: B, r: s * 0.34, detail: 1, squash: [1, 0.5, 1], pos: [x * 1.02, y + s * 0.96, z + s * 0.24], color: FI.violet, emissive: 0.8 });
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283 + 0.4 + r() * 0.3;
    const c = Math.cos(a);
    const s = Math.sin(a);
    out.push({ shape: 'loft', bone: B, path: [[c * 0.3, 0.72 - Math.abs(i - 3) * 0.02, s * 0.3 - 0.06, 0.012], [c * 0.52, 0.44, s * 0.5, 0.03], [c * 0.76, 0.16, s * 0.74, 0.026], [c * (1.0 + r() * 0.2), 0.03, s * (1.0 + r() * 0.1), 0.01]], sides: 4, subdiv: 1, color: FI.violet, emissive: 0.75 });
  }
  return out;
}

/** Splinter of the corona: a long gold crystal over a ring of dead stone it burnt into the ground. */
export function coronaShard(v: number): P[] {
  const out: P[] = [
    { shape: 'crystal', bone: B, r: 0.21, h: 1.16, sides: 6, mid: 0.6, pos: [0, 0.92, 0], rot: [7, v * 30, -9], color: 0xe88a2a, emissive: 0.62, smooth: 0 },
    { shape: 'crystal', bone: B, r: 0.1, h: 0.5, sides: 5, mid: 0.55, pos: [0.3, 0.74, 0.1], rot: [-12, 40, -26], color: 0xe88a2a, emissive: 0.8, smooth: 0 },
    { shape: 'crystal', bone: B, r: 0.075, h: 0.36, sides: 5, mid: 0.5, pos: [-0.27, 1.12, -0.06], rot: [14, 10, 24], color: 0xe88a2a, emissive: 0.8, smooth: 0 },
    { shape: 'torus', bone: B, r: 0.42, tube: 0.022, segs: 20, sides: 3, pos: [0, 0.84, 0], rot: [16, 0, 12], color: FI.goldLight, mat: 'metal' },
  ];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.283 + v;
    out.push(st([0.3, 0.11, 0.2], [Math.cos(a) * 0.52, 0.04, Math.sin(a) * 0.52], i + v * 9, { rot: [Math.sin(a) * -16, (-a * 180) / Math.PI + 90, Math.cos(a) * 16], color: i % 2 ? FI.stoneDark : FI.stone }));
  }
  return out;
}
