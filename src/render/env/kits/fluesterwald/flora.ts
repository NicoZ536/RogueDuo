/**
 * Undergrowth that gives every theme its own floor: meadow flowers (clearing), man-high glow caps (dark grove),
 * reeds and lily pads (marsh), rose thorns (court of the Dornenkönigin). See growth.ts for ferns, grass, ivy.
 */
import type { PartDef } from '../../../models/types';
import { brambleParts, grassParts, hash, push, seq, upward } from './growth';
import type { Tri } from './growth';
import { FW, TONES } from './palette';

const B = 'root';

/** Small glowing mushrooms, in groups. */
export const shroom = (v: number): PartDef[] => {
  const out: PartDef[] = [];
  const n = 3 + Math.floor(hash(v) * 2);
  for (let i = 0; i < n; i++) {
    const a = hash(v * 3 + i) * 6.28;
    const d = i === 0 ? 0 : 0.16 + hash(v + i * 5) * 0.24;
    const h = (i === 0 ? 0.42 : 0.2) + hash(v + i * 11) * 0.22;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const k = (i === 0 ? 1.25 : 0.75) + hash(v + i) * 0.4;
    const tilt: [number, number, number] = [(hash(v + i * 2) - 0.5) * 30, 0, (hash(v + i * 3) - 0.5) * 30];
    out.push({ shape: 'loft', bone: B, path: [[x, 0, z, 0.035 * k], [x, h, z, 0.028 * k]], sides: 4, capStart: 'none', capEnd: 'none', color: FW.bone, shade: 0.8, mat: 'bone' });
    out.push({ shape: 'lathe', bone: B, profile: [[0.133, 0.0], [0.105, 0.048], [0, 0.088]], sides: 9, subdiv: 0, pos: [x, h, z], rot: tilt, scale: k, color: 0x3a5f66, mat: 'skin' });
    // burning rim and the gills under it
    out.push({ shape: 'lathe', bone: B, profile: [[0.03, -0.012], [0.118, -0.026], [0.135, 0.002]], sides: 9, pos: [x, h, z], rot: tilt, scale: k, color: FW.cyan, emissive: 0.9 });
    out.push({ shape: 'crystal', bone: B, r: 0.024 * k, h: 0.03 * k, sides: 4, pos: [x + 0.04 * k, h + 0.06 * k, z + 0.02 * k], color: FW.cyan, emissive: 1 });
  }
  return out;
};

/** Glow caps as tall as a man: the lamps of the dark grove. Broad drooping hats, freckles, a burning rim. */
export const giantShroom = (v: number): PartDef[] => {
  const out: PartDef[] = [];
  const caps: [number, number, number, number][] = v % 2 === 0 ? [[0, 0, 2.1, 1], [0.72, 0.42, 1.15, 0.6], [-0.55, 0.5, 0.68, 0.4]] : [[0, 0, 1.6, 0.85], [-0.8, 0.2, 2.3, 0.74], [0.5, 0.6, 0.6, 0.36]];
  caps.forEach(([x, z, h, k], i) => {
    const lean = (hash(v * 5 + i) - 0.5) * 0.7;
    const tx = x + lean * 0.5;
    const tilt: [number, number, number] = [10 + hash(v + i) * 8, 0, -lean * 24];
    out.push({ shape: 'loft', bone: B, path: [[x, -0.1, z, 0.2 * k], [x + lean * 0.05, h * 0.3, z, 0.12 * k], [x + lean * 0.3, h * 0.75, z, 0.1 * k], [tx, h, z + 0.02, 0.12 * k]], sides: 8, subdiv: 1, capStart: 'none', capEnd: 'none', color: 0xb9b8a6, shade: 0.8, mat: 'skin' });
    // ragged ring around the stem
    out.push({ shape: 'lathe', bone: B, profile: [[0.12, 0.07], [0.2, 0.0], [0.27, -0.12]], sides: 14, lobes: 7, lobeDepth: 0.18, pos: [x + lean * 0.28, h * 0.7, z], scale: k, color: 0xb9b8a6, shade: 0.92, mat: 'skin' });
    out.push({ shape: 'lathe', bone: B, profile: [[0.1, 0.06], [0.46, -0.02], [0.72, -0.2], [0.74, -0.15], [0.6, 0.1], [0.34, 0.29], [0.1, 0.38], [0, 0.4]], sides: 20, subdiv: 1, lobes: 5, lobeDepth: 0.05, pos: [tx, h, z], rot: tilt, scale: k, color: i % 2 === 0 ? 0x3c5a68 : 0x47506e, mat: 'skin' });
    out.push({ shape: 'torus', bone: B, r: 0.725 * k, tube: 0.022 * k, segs: 22, sides: 4, pos: [tx, h - 0.17 * k, z], rot: tilt, color: FW.cyan, emissive: 1 });
    for (let f = 0; f < 6; f++) {
      const a = f * 1.9 + v;
      const d = 0.16 + (f % 3) * 0.17;
      out.push({ shape: 'sphere', bone: B, r: (0.055 - (f % 3) * 0.01) * k, detail: 0, squash: [1, 0.5, 1], pos: [tx + Math.cos(a) * d * k, h + (0.4 - d * d * 1.05) * k, z + Math.sin(a) * d * k + 0.02], color: 0xa8e8d8, emissive: 0.55 });
    }
  });
  return out;
};

/** Tall meadow grass with pale stars of flowers: the sunny floor of the clearing. */
export const meadow = (v: number): PartDef[] => {
  const rnd = seq(v + 2500);
  const petals: Tri = [];
  const tint: number[] = [];
  for (let i = 0; i < 6; i++) {
    const a = rnd() * 6.283;
    const d = Math.sqrt(rnd()) * 0.55;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const y = 0.3 + rnd() * 0.24;
    const r = 0.055 + rnd() * 0.035;
    for (let k = 0; k < 5; k++) {
      const b = (k / 5) * 6.283 + a;
      push(petals, [x, y, z], [x + Math.cos(b - 0.45) * r, y + 0.02, z + Math.sin(b - 0.45) * r], [x + Math.cos(b + 0.45) * r * 1.25, y + 0.012, z + Math.sin(b + 0.45) * r * 1.25]);
      tint.push(0.9 + rnd() * 0.25);
    }
  }
  return [...grassParts(v + 90, [v % 2 === 0 ? FW.leaf : FW.leafLight], 18, 0.6, 0.46), { shape: 'tris', bone: B, tris: upward(petals), tint, color: v % 3 === 0 ? 0xcfc4e0 : 0xeadfae, mat: 'skin', smooth: 0 }];
};

/** Reeds: broad bent blades and brown bulrush heads. */
export const reeds = (v: number): PartDef[] => {
  const rnd = seq(v + 2700);
  const out: PartDef[] = grassParts(v + 120, [TONES.marsh.leaf[v % 2 === 0 ? 0 : 1]], 20, 0.5, 1.15);
  for (let i = 0; i < 4; i++) {
    const a = rnd() * 6.283;
    const d = rnd() * 0.36;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const h = 0.95 + rnd() * 0.5;
    const lx = x + (rnd() - 0.5) * 0.3;
    out.push({ shape: 'loft', bone: B, path: [[x, 0, z, 0.016], [lx, h, z + 0.05, 0.01]], sides: 3, capStart: 'none', capEnd: 'none', color: 0x7f8250, mat: 'foliage' });
    out.push({ shape: 'loft', bone: B, path: [[lx, h - 0.02, z + 0.05, 0.03], [lx + 0.01, h + 0.1, z + 0.055, 0.045], [lx + 0.02, h + 0.24, z + 0.06, 0.036], [lx + 0.025, h + 0.36, z + 0.065, 0.006]], sides: 5, color: 0x6a4630, mat: 'fur' });
  }
  return out;
};

/** Lily pads: notched leaves lying on the water, one open flower. */
export const lily = (v: number): PartDef[] => {
  const rnd = seq(v + 2900);
  const pads: Tri = [];
  const tint: number[] = [];
  const n = 4 + (v % 3);
  let fx = 0;
  let fz = 0;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + rnd();
    const d = i === 0 ? 0 : 0.34 + rnd() * 0.5;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const r = 0.17 + rnd() * 0.15;
    const notch = rnd() * 6.28;
    if (i === 1) {
      fx = x;
      fz = z;
    }
    const seg = 9;
    for (let k = 0; k < seg; k++) {
      const b0 = notch + 0.28 + (k / seg) * 5.7;
      const b1 = notch + 0.28 + ((k + 1) / seg) * 5.7;
      const y = 0.035 + i * 0.002;
      push(pads, [x, y, z], [x + Math.cos(b0) * r, y + 0.014, z + Math.sin(b0) * r], [x + Math.cos(b1) * r, y + 0.014, z + Math.sin(b1) * r]);
      tint.push(0.85 + (k % 2) * 0.22 + rnd() * 0.08);
    }
  }
  const fl: Tri = [];
  for (let ring = 0; ring < 2; ring++) for (let k = 0; k < 7; k++) {
    const b = ((k + ring * 0.5) / 7) * 6.283;
    const r = 0.15 - ring * 0.05;
    push(fl, [fx + Math.cos(b - 0.35) * r * 0.45, 0.07 + ring * 0.05, fz + Math.sin(b - 0.35) * r * 0.45], [fx + Math.cos(b + 0.35) * r * 0.45, 0.07 + ring * 0.05, fz + Math.sin(b + 0.35) * r * 0.45], [fx + Math.cos(b) * r, 0.1 + ring * 0.06, fz + Math.sin(b) * r]);
  }
  return [
    { shape: 'tris', bone: B, tris: upward(pads), tint, color: v % 2 === 0 ? 0x64784e : 0x7a8450, mat: 'foliage', smooth: 0 },
    { shape: 'tris', bone: B, tris: upward(fl), color: 0xe6dcd0, mat: 'skin', smooth: 0 },
    { shape: 'sphere', bone: B, r: 0.032, detail: 0, pos: [fx, 0.12, fz], color: v % 3 === 0 ? FW.cyan : 0xe8c070, emissive: v % 3 === 0 ? 1 : 0.2 },
  ];
};

/** One rose: two whorls of folded petals. */
function rose(x: number, y: number, z: number, r: number, color: number, seed: number): PartDef[] {
  const t: Tri = [];
  const tint: number[] = [];
  for (let ring = 0; ring < 3; ring++) {
    const n = 5 - ring;
    for (let k = 0; k < n; k++) {
      const b = (k / n) * 6.283 + ring * 0.6 + seed;
      const rr = r * (1 - ring * 0.28);
      const h = r * (0.1 + ring * 0.32);
      const w = 0.72;
      push(t, [x, y + h * 0.5, z], [x + Math.cos(b - w) * rr, y + h + r * 0.22, z + Math.sin(b - w) * rr], [x + Math.cos(b + w) * rr, y + h + r * 0.16, z + Math.sin(b + w) * rr]);
      tint.push(0.75 + ring * 0.22 + (k % 2) * 0.12);
    }
  }
  return [{ shape: 'tris', bone: B, tris: upward(t), tint, color, mat: 'skin', smooth: 0 }];
}

/** The hedge of the rose court: vines thick as an arm rearing up in bows, bone thorns, blood-dark roses. */
export const thornWall = (v: number): PartDef[] => {
  const rnd = seq(v + 3100);
  const vine = 0x5a3f42;
  const out: PartDef[] = [];
  const thorns: Tri = [];
  for (let i = 0; i < 5; i++) {
    const x0 = -1.3 + i * 0.55 + (rnd() - 0.5) * 0.3;
    const dx = (rnd() < 0.5 ? -1 : 1) * (0.9 + rnd() * 0.9);
    const h = 1.1 + rnd() * 1.2;
    const z0 = (rnd() - 0.5) * 0.7;
    const dz = (rnd() - 0.5) * 0.8;
    const r = 0.075 + rnd() * 0.05;
    const path: [number, number, number, number][] = [];
    const n = 9;
    for (let k = 0; k <= n; k++) {
      const u = k / n;
      const x = x0 + dx * u + Math.sin(u * 6 + i) * 0.12;
      const y = Math.sin(Math.pow(u, 0.8) * 2.75) * h - 0.05;
      const z = z0 + dz * u + Math.cos(u * 5 + i) * 0.1;
      path.push([x, y, z, r * (1.15 - u * 0.75)]);
      if (k > 0 && k < n) for (const s of k % 2 === 0 ? [1] : [-1, 1]) {
        const l = 0.2 + rnd() * 0.1;
        const tip = [x + s * l * 0.35, y + l * 0.55, z + s * l * 0.8];
        push(thorns, [x - 0.045, y, z], [x + 0.045, y, z], tip);
        push(thorns, [x + 0.045, y, z], [x - 0.045, y, z], tip);
        push(thorns, [x, y, z - 0.045], [x, y, z + 0.045], tip);
        push(thorns, [x, y, z + 0.045], [x, y, z - 0.045], tip);
      }
      if ((k === 3 || k === 6) && rnd() < 0.7) out.push(...rose(x, y + 0.05, z + 0.08, 0.17 + rnd() * 0.07, rnd() < 0.3 ? 0xc9b49a : 0x9a3440, i + k));
    }
    out.push({ shape: 'loft', bone: B, path, sides: 6, subdiv: 0, capStart: 'none', capEnd: 'none', color: vine, shade: 0.85 + rnd() * 0.35, mat: 'wood' });
  }
  out.push({ shape: 'tris', bone: B, tris: thorns, color: 0xc9b089, mat: 'bone', smooth: 0 });
  out.push(...grassParts(v + 200, [0x5c6a4a], 10, 1.0, 0.4));
  return out;
};

/** Low bramble with a few roses: loose ends of the hedge on the court. */
export const roseBramble = (v: number): PartDef[] => [
  ...brambleParts(v, 0x5a3f42, 0xc9b089, 0x56684a),
  ...rose(0.2, 0.42, 0.1, 0.17, 0x9a3440, v),
  ...rose(-0.34, 0.34, 0.22, 0.14, v % 2 === 0 ? 0xc9b49a : 0x9a3440, v + 2),
];

/** Verge: a tongue of moss and small stones that spills over the foot of the bank and hides its straight line. */
export const verge = (moss: number, stone: number) => (v: number): PartDef[] => {
  const rnd = seq(v + 3500);
  const out: PartDef[] = [];
  for (let i = 0; i < 3; i++) {
    const a = rnd() * 6.283;
    const d = i === 0 ? 0 : 0.32 + rnd() * 0.3;
    const r = (i === 0 ? 0.62 : 0.38) * (0.85 + rnd() * 0.4);
    out.push({ shape: 'shell', bone: B, r: [r * 1.2, 0.15 + rnd() * 0.09, r], az: [0, 360], pol: [0, 92], thickness: 0, segs: [10, 3], pos: [Math.cos(a) * d, -0.03, Math.sin(a) * d], rot: [0, rnd() * 360, 0], noise: [0.09, 3.2, v * 3 + i], color: moss, shade: 0.85 + rnd() * 0.3, mat: 'foliage' });
  }
  for (let i = 0; i < 3; i++) {
    const a = rnd() * 6.283;
    out.push({ shape: 'sphere', bone: B, r: 0.09 + rnd() * 0.08, detail: 0, squash: [1.2, 0.7, 1], pos: [Math.cos(a) * 0.6, 0.03, Math.sin(a) * 0.55], rot: [0, rnd() * 360, 0], color: stone, shade: 0.8 + rnd() * 0.4, mat: 'stone', smooth: 20 });
  }
  return out;
};
