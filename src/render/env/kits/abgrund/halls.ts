/** Walls of the mirror hall: panes as high as a house between pillars of crystal, somebody standing in most of them. */
import { ghost, sheen } from './crystals';
import { AB } from './palette';
import { B, block, crystal, hash, pane, rimLine, shard, spike, vein } from './shapes';
import type { P } from './shapes';

const H = 3.9;
/** Bay of 2 m, front +Z. Every pane is ground at its own angle. */
export function mirrorWall(v: number): P[] {
  const h = H + (hash(v) - 0.5) * 0.9;
  const tilt = (hash(v + 2) - 0.5) * 9;
  const cut: [number, number][] = [[-0.98, 0.2], [0.98, 0.2], [1.0, h * 0.86], [0.42, h], [-0.5, h * 0.95], [-1.0, h * 0.8]];
  const glass = cut.map(([x, y]): [number, number] => [x * 0.9, 0.32 + (y - 0.2) * 0.93]);
  const out: P[] = [
    pane(cut, 0.4, [0, 0, -0.12], AB.crystal, { bevel: 0.06 }),
    pane(glass, 0.04, [0, 0, 0.12], v % 3 === 0 ? AB.mirrorDark : AB.mirror, { rot: [0, tilt * 0.3, 0], gloss: 0.9 }),
    { shape: 'loft', bone: B, sides: 3, subdiv: 0, capStart: 'none', capEnd: 'none', color: AB.magenta, emissive: 0.7, mat: 'crystal', path: [...glass, glass[0] as [number, number]].map(([x, y]): [number, number, number, number] => [x, y, 0.15, 0.02]) },
    sheen(-0.75 + hash(v + 4) * 0.5, 0.26, 0.5, h * 0.84, 0.146, 0.36), sheen(-0.3 + hash(v + 4) * 0.5, 0.08, 0.5, h * 0.86, 0.146, 0.36, AB.edge),
    block([2.1, 0.32, 0.6], [0, 0.14, 0.04], v + 1, { color: AB.crystalDark, amp: 0.04 }),
    rimLine([[-1.0, h * 0.8, 0.1], [-0.5, h * 0.95, 0.1], [0.42, h, 0.1], [1.0, h * 0.86, 0.1]], 0.035),
  ];
  if (v % 5 !== 4) out.push(ghost((hash(v + 5) - 0.5) * 0.7, 0.34, 0.15, 1.9 + hash(v + 6) * 0.9, (hash(v + 7) - 0.5) * 0.9, 0.9 + hash(v + 8) * 0.6));
  return out;
}
/** Pillar between two bays. */
export function mirrorPillar(v: number): P[] {
  return [
    crystal(B, [[0, -0.1, 0, 0.46], [0.02, 1.2, 0, 0.4], [-0.03, 3.2, 0, 0.36], [0.05, 4.6 + hash(v), -0.05, 0]], v + 1, { sides: 6, vary: 0.5, color: AB.crystalLight }),
    spike([0.3, -0.1, 0.2], [0.62, 1.5, 0.34], 0.2, v + 2), spike([-0.3, -0.1, 0.24], [-0.56, 1.0, 0.42], 0.18, v + 3),
    vein([[0.05, 0.5, 0.4], [-0.06, 1.3, 0.37], [0.08, 2.0, 0.35], [0, 2.7, 0.3]], 0.026, 0.8),
  ];
}
/** Knee-high border towards the camera: cut crystal with a line of light on top. */
export function mirrorCurb(v: number): P[] {
  return [
    crystal(B, [[-1.04, 0.16, 0, 0.3, 0.26], [0, 0.2, 0, 0.32, 0.26], [1.04, 0.16, 0, 0.3, 0.26]], v, { sides: 6, front: [0, 1, 0], color: AB.crystal }),
    rimLine([[-1.0, 0.44, 0.06], [0, 0.49, 0.08], [1.0, 0.44, 0.06]], 0.02),
    shard(B, [(hash(v) - 0.5) * 1.4, 0.1, -0.05], [(hash(v) - 0.5) * 1.6, 0.86, -0.1], 0.17, v + 1, { color: AB.crystalLight }),
  ];
}
/** Palace wall that grew over with crystal: the few walls of the open rooms. */
export function crystalWall(v: number): P[] {
  const out: P[] = [];
  for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) out.push(block([1.0, 0.6, 0.7], [-0.52 + k * 1.02 + (r % 2 ? 0.12 : -0.08), 0.28 + r * 0.6, -0.05], v * 13 + r * 2 + k, { amp: 0.06, rot: [0, 0, (hash(v + r) - 0.5) * 3] }));
  for (let i = 0; i < 4; i++) {
    const x = -0.85 + i * 0.56 + (hash(v + i) - 0.5) * 0.2;
    const h = (i % 2 ? 3.3 : 2.3) + hash(v * 3 + i) * 1.1;
    out.push(spike([x, -0.1, -0.35 + hash(v + i * 5) * 0.5], [x + (hash(v * 7 + i) - 0.5) * 1.1, h, -0.5 + (hash(v + i * 7) - 0.5) * 0.5], 0.3 + hash(v + i * 9) * 0.16, v * 17 + i, { color: i % 3 === 1 ? AB.crystalLight : AB.crystal }));
  }
  out.push(vein([[-0.6, 0.6, 0.36], [-0.1, 0.92, 0.36], [0.2, 0.84, 0.36], [0.6, 1.3, 0.34]], 0.024, 0.75));
  return out;
}
/** Star in a mirror (phase II of the twins): rays of light from one blow, front +Z. */
export function starCrack(v: number): P[] {
  const cy = 1.9 + (hash(v) - 0.5) * 0.7;
  const cx = (hash(v + 1) - 0.5) * 0.5;
  const out: P[] = [];
  const n = 8;
  const ringPts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + hash(v + i) * 0.6) / n) * Math.PI * 2;
    const l = 0.5 + hash(v * 3 + i) * 0.7;
    const x1 = Math.max(-0.88, Math.min(0.88, cx + Math.cos(a) * l));
    const y1 = Math.max(0.4, Math.min(3.4, cy + Math.sin(a) * l * 1.6));
    out.push(vein([[cx, cy, 0.18], [(cx + x1) / 2 + (hash(v + i * 5) - 0.5) * 0.1, (cy + y1) / 2, 0.18], [x1, y1, 0.17]], 0.026, 1, AB.core));
    ringPts.push([cx + (x1 - cx) * 0.42, cy + (y1 - cy) * 0.42]);
  }
  ringPts.push(ringPts[0] as [number, number]);
  out.push({ shape: 'loft', bone: B, sides: 3, subdiv: 0, capStart: 'none', capEnd: 'none', color: AB.core, emissive: 0.9, path: ringPts.map(([x, y]): [number, number, number, number] => [x, y, 0.18, 0.016]) });
  return out;
}
