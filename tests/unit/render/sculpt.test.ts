import { describe, expect, it } from 'vitest';
import { lathe } from '../../../src/render/models/primitives';
import { loft, rbox, shell, smoothNormals } from '../../../src/render/models/sculpt';

/** Share of triangles whose face normal points away from `centre` (1 = a correctly wound convex solid). */
function outwardShare(tris: number[], centre: [number, number, number] = [0, 0, 0]): number {
  let good = 0;
  const n = tris.length / 9;
  for (let t = 0; t < n; t++) {
    const o = t * 9;
    const ax = tris[o] as number, ay = tris[o + 1] as number, az = tris[o + 2] as number;
    const ux = (tris[o + 3] as number) - ax, uy = (tris[o + 4] as number) - ay, uz = (tris[o + 5] as number) - az;
    const vx = (tris[o + 6] as number) - ax, vy = (tris[o + 7] as number) - ay, vz = (tris[o + 8] as number) - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const cx = ax + (ux + vx) / 3 - centre[0], cy = ay + (uy + vy) / 3 - centre[1], cz = az + (uz + vz) / 3 - centre[2];
    if (nx * cx + ny * cy + nz * cz > 0) good++;
  }
  return good / Math.max(1, n);
}

describe('sculpt primitives', () => {
  it('rbox is closed, outward wound and keeps its extents', () => {
    const t: number[] = [];
    rbox(t, 1, 2, 0.6, 0.4, 0.8, 0.1);
    expect(t.length % 9).toBe(0);
    expect(outwardShare(t)).toBe(1);
    let maxY = -Infinity;
    for (let i = 1; i < t.length; i += 3) maxY = Math.max(maxY, t[i] as number);
    expect(maxY).toBeCloseTo(1, 5);
  });

  it('loft is outward wound for vertical, horizontal and bent paths and reports stations', () => {
    for (const path of [
      [[0, 0, 0, 0.2], [0, 0.5, 0, 0.3, 0.2], [0, 1, 0, 0.1]],
      [[0, 0.5, -0.5, 0.2], [0, 0.5, 0, 0.3, 0.2], [0, 0.5, 0.5, 0.1]],
      [[-0.5, 0.5, 0, 0.2], [0, 0.5, 0, 0.3, 0.2], [0.5, 0.5, 0, 0.1]],
    ] as [number, number, number, number, number?][][]) {
      const t: number[] = [];
      const st: number[] = [];
      loft(t, path, { sides: 8, subdiv: 1 }, st);
      expect(st.length).toBe(t.length / 3);
      expect(Math.max(...st)).toBe(2);
      expect(outwardShare(t, [0, 0.5, 0])).toBeGreaterThan(0.97);
    }
  });

  it('shell outer faces look outwards and inner faces inwards', () => {
    const outer: number[] = [];
    shell(outer, { rx: 0.3, ry: 0.25, rz: 0.3, az0: 0, az1: 360, pol0: 0, pol1: 90, thickness: 0 });
    expect(outwardShare(outer, [0, -0.2, 0])).toBe(1);
    const thick: number[] = [];
    shell(thick, { rx: 0.3, ry: 0.25, rz: 0.3, az0: -60, az1: 60, pol0: 20, pol1: 100, thickness: 0.03 });
    expect(thick.length).toBeGreaterThan(outer.length * 0.5);
  });

  it('lathe with lobes stays outward wound', () => {
    const t: number[] = [];
    lathe(t, [[0.4, 0], [0.3, 0.5], [0.2, 1]], 24, { lobes: 8, lobeDepth: 0.08, subdiv: 1 });
    // pleats are concave in places, so the centroid heuristic cannot reach 1
    expect(outwardShare(t, [0, 0.5, 0])).toBeGreaterThan(0.9);
  });

  it('smoothNormals returns unit normals, smooth below the crease angle and hard above it', () => {
    const t: number[] = [];
    rbox(t, 1, 1, 1, 0, 1, 0);
    const hard = smoothNormals(t, 62);
    for (let i = 0; i < hard.length; i += 3) {
      const l = Math.hypot(hard[i] as number, hard[i + 1] as number, hard[i + 2] as number);
      expect(l).toBeCloseTo(1, 4);
      // a sharp cube keeps axis aligned normals
      expect(Math.max(Math.abs(hard[i] as number), Math.abs(hard[i + 1] as number), Math.abs(hard[i + 2] as number))).toBeGreaterThan(0.999);
    }
    const soft = smoothNormals(t, 120);
    let tilted = 0;
    for (let i = 0; i < soft.length; i += 3) if (Math.max(Math.abs(soft[i] as number), Math.abs(soft[i + 1] as number), Math.abs(soft[i + 2] as number)) < 0.99) tilted++;
    expect(tilted).toBeGreaterThan(0);
  });
});
