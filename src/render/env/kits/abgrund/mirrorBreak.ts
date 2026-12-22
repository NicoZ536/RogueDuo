/**
 * Second phase of the twins: the hall itself breaks. Three signs that belong together and stay until the fight ends —
 * every mirror bursts into a black, jagged hole with a bright rim, thin fissures run through the floor from the
 * mosaic outwards, and the panes that flew out hang in the air along the walls (never over the ground of the fight).
 */
import { Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import type { PropInst } from '../../../../sim/api';
import { buildStaticGeometry } from '../../../models/builder';
import { getInstancedPropMaterial, getPropMaterial } from '../../../models/material';
import { AB_PALETTE } from '../../../models/recipes/abgrund/shared';
import { AB } from './palette';
import { B, hash, pane, rimLine, vein } from './shapes';
import type { P, V3 } from './shapes';

const Q = new Quaternion();
const P0 = new Vector3();
const S0 = new Vector3();
const M = new Matrix4();
const AXIS = new Vector3();
/** Seconds the burst takes. */
const BURST = 0.7;

/** What the blow left of a mirror (front +Z, lies over `mirrorWall`): the hole, its rim, long cracks into the rest. */
export function burstPane(v: number): P[] {
  const cx = (hash(v + 1) - 0.5) * 0.24;
  const cy = 1.95 + (hash(v) - 0.5) * 0.4;
  const n = 11;
  const rim: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = (i % 2 ? 0.62 : 1) * (0.86 + hash(v * 3 + i) * 0.24);
    rim.push([Math.max(-0.88, Math.min(0.88, cx + Math.cos(a) * 0.84 * k)), Math.max(0.42, Math.min(3.4, cy + Math.sin(a) * 1.5 * k))]);
  }
  const line = (z: number): V3[] => [...rim, rim[0] as [number, number]].map(([x, y]): V3 => [x, y, z]);
  return [
    pane(rim, 0.03, [0, 0, 0.17], AB.void, { gloss: 0, mat: 'cloth' }),
    rimLine(line(0.2), 0.04, AB.edge),
    vein(line(0.185), 0.055, 0.8, AB.magenta),
    // a few teeth still stand in the frame
    ...[1, 4, 7].map((i): P => {
      const [x, y] = rim[(i + v) % n] as [number, number];
      const dx = (cx - x) * 0.3;
      const dy = (cy - y) * 0.3;
      return pane([[x - dy * 0.3, y + dx * 0.3], [x + dy * 0.3, y - dx * 0.3], [x + dx, y + dy]], 0.04, [0, 0, 0.21], AB.mirrorLight, { gloss: 0.9 });
    }),
  ];
}

/** Fissures through the paving, radially out from the mosaic: a dark gap with a pale thread, too thin for a warning. */
function fissures(reach: number): P[] {
  const out: P[] = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = ((i + (hash(i) - 0.5) * 0.5) / n) * Math.PI * 2;
    const l = reach * (0.72 + hash(i + 20) * 0.28);
    const pts: V3[] = [];
    for (let k = 0; k <= 8; k++) {
      const r = 1.6 + (l - 1.6) * (k / 8);
      const off = (hash(i * 9 + k) - 0.5) * 0.9 * Math.min(1, k / 2);
      pts.push([Math.cos(a) * r - Math.sin(a) * off, 0.012, Math.sin(a) * r * 0.82 + Math.cos(a) * off]);
    }
    const lay = (color: number, w: number, y: number, glow?: number): P => ({ shape: 'loft', bone: B, sides: 4, subdiv: 0, side: [0, 1, 0], color, emissive: glow, mat: 'crystal', path: pts.map(([x, , z], k): [number, number, number, number, number] => [x, y, z, 0.012, w * (1 - 0.75 * (k / 8))]) });
    out.push(lay(AB.black2, 0.1, 0.012), lay(0xd9c6e6, 0.03, 0.024, 0.55));
  }
  return out;
}

/** One pane that hangs in the air. */
function splinter(v: number): P[] {
  const s = 0.42 + hash(v) * 0.3;
  const cut: [number, number][] = [[-s * 0.5, -s], [s * 0.42, -s * 0.72], [s * 0.6, s * 0.5], [0.05, s * 1.25], [-s * 0.62, s * 0.3]];
  return [pane(cut, 0.07, [0, 0, 0], AB.mirror, { gloss: 0.9 }), pane(cut.map(([x, y]) => [x * 0.6 - 0.04, y * 0.6] as [number, number]), 0.09, [0, 0, 0], AB.mirrorLight, { gloss: 0.9 }), rimLine([...cut, cut[0] as [number, number]].map(([x, y]): V3 => [x, y, 0.05]), 0.016)];
}

export class MirrorBreak {
  readonly group = new Group();
  private readonly owned: { dispose(): void }[] = [];
  private readonly flying: { mesh: InstancedMesh; at: PropInst[]; seed: number }[] = [];
  private readonly holes: InstancedMesh[] = [];
  private readonly holeAt: PropInst[][] = [];
  private floor: Mesh | null = null;
  private on = false;
  private age = 0;

  constructor(walls: readonly PropInst[], center: { x: number; y: number }, reach: number) {
    this.group.name = 'ab.break';
    this.group.visible = false;
    for (let v = 0; v < 3; v++) {
      const mine = walls.filter((_, i) => i % 3 === v);
      if (mine.length === 0) continue;
      const g = buildStaticGeometry(burstPane(v * 5 + 1), AB_PALETTE);
      const mesh = new InstancedMesh(g, getInstancedPropMaterial(), mine.length);
      mesh.frustumCulled = false;
      this.holes.push(mesh);
      this.holeAt.push(mine);
      const s = buildStaticGeometry(splinter(v * 3 + 2), AB_PALETTE);
      const fly = new InstancedMesh(s, getInstancedPropMaterial(), mine.length);
      fly.frustumCulled = false;
      this.flying.push({ mesh: fly, at: mine, seed: v * 17 });
      this.group.add(mesh, fly);
      this.owned.push(g, mesh, s, fly);
    }
    const f = buildStaticGeometry(fissures(reach), AB_PALETTE);
    this.floor = new Mesh(f, getPropMaterial());
    this.floor.position.set(center.x, 0.01, center.y);
    this.owned.push(f);
    this.group.add(this.floor);
  }
  get visible(): boolean {
    return this.group.visible;
  }
  show(on: boolean): void {
    if (on && !this.on) this.age = 0;
    this.on = on;
    this.group.visible = on;
    if (on) this.pose(0);
  }
  /** No allocations: writes the matrices of the panes in the air, the holes only while they burst open. */
  update(dt: number): void {
    if (!this.on) return;
    const before = this.age;
    this.age += dt;
    this.pose(before);
  }
  private pose(before: number): void {
    const t = this.age;
    const k = Math.min(1, t / BURST);
    const open = 1 - (1 - k) * (1 - k) * (1 - k);
    if (before <= BURST) {
      for (let v = 0; v < this.holes.length; v++) {
        const mesh = this.holes[v] as InstancedMesh;
        const at = this.holeAt[v] as PropInst[];
        for (let i = 0; i < at.length; i++) {
          const p = at[i] as PropInst;
          const s = Math.max(0.01, Math.min(1, open * 1.6 - (i % 4) * 0.12));
          mesh.setMatrixAt(i, M.compose(P0.set(p.x, 1.95 * (1 - s), p.y), Q.setFromAxisAngle(AXIS.set(0, 1, 0), Math.PI / 2 - p.rot), S0.set(s, s, 1)));
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
      this.floor?.scale.set(Math.max(0.01, open), 1, Math.max(0.01, open));
    }
    for (let b = 0; b < this.flying.length; b++) {
      const { mesh, at, seed } = this.flying[b] as MirrorBreak['flying'][number];
      for (let i = 0; i < at.length; i++) {
        const p = at[i] as PropInst;
        const h = hash(seed + i);
        const out = open * (0.5 + 0.7 * h);
        const y = 2.1 + open * (0.9 + 1.5 * hash(seed + i * 3)) + Math.sin(t * 0.7 + h * 9) * 0.14;
        AXIS.set(h - 0.5, 0.8, hash(seed + i * 5) - 0.5).normalize();
        Q.setFromAxisAngle(AXIS, h * 6 + t * (0.22 + 0.2 * h) + open * 2);
        const s = open * (0.8 + 0.6 * hash(seed + i * 7));
        mesh.setMatrixAt(i, M.compose(P0.set(p.x + Math.cos(p.rot) * out, y, p.y + Math.sin(p.rot) * out), Q, S0.set(s, s, s)));
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  dispose(): void {
    for (const o of this.owned) o.dispose();
    this.group.clear();
  }
}
