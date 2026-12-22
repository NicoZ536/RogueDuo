/**
 * What the three fights leave on their stages.
 *
 *   riss      phase II: a seam of light tears the two rings of the mosaic apart
 *   spiegel   phase II: every mirror bursts, the floor splits (mirrorBreak.ts)
 *   kanzel    the great organ behind the north edge, six chains that hold the platform; quotes colour the pipes,
 *             in the silence two chains let go and gold flares in every gap that opens
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import type { PropInst, RoomLayout } from '../../../../sim/api';
import { buildStaticGeometry } from '../../../models/builder';
import { getInstancedPropMaterial, getPropMaterial } from '../../../models/material';
import { AB_PALETTE } from '../../../models/recipes/abgrund/shared';
import { propVisuals } from '../../props';
import { pipe } from './crystals';
import { starCrack } from './halls';
import { MirrorBreak } from './mirrorBreak';
import { AB, abArena } from './palette';
import type { AbArena } from './palette';
import { block, grp, spike, vein } from './shapes';
import type { P, V3 } from './shapes';

type XY = { x: number; y: number };
const Q = new Quaternion();
const E = new Quaternion();
const P0 = new Vector3();
const S0 = new Vector3();
const M = new Matrix4();
const Y = new Vector3(0, 1, 0);
const X = new Vector3(1, 0, 0);
const SHAFTS = 8;
/** Seconds the light flares in a gap that opens. */
const SHAFT_TIME = 1.3;
const SHADE = new Color();
/** Seconds a mirror that swallowed the resonance stays blind (`slabRespawn` of the fight). */
const SLAB_TIME = 20;
/** Seconds its crack takes to close. */
const SLAB_CLOSE = 1.4;

/** Five groups of pipes; heights rise towards the middle of every group and of the whole. Returns the mouths as well. */
function organ(): { parts: P[]; mouths: [number, number, number, number][] } {
  const parts: P[] = [];
  const mouths: [number, number, number, number][] = [];
  for (let g = -2; g <= 2; g++) {
    const gx = g * 3.35;
    const gz = -Math.abs(g) * -0.55;
    const n = 5;
    for (let k = 0; k < n; k++) {
      const o = k - (n - 1) / 2;
      const h = 7.0 - Math.abs(g) * 0.95 - Math.abs(o) * 1.05 + (g === 0 ? 0.8 : 0);
      const x = gx + o * 0.6;
      const z = gz + Math.abs(o) * 0.22;
      const r = 0.31 - Math.abs(o) * 0.025;
      parts.push(...pipe(x, z, r, h, g * 7 + k + 20, 0));
      mouths.push([x, h, z, r]);
    }
    parts.push(block([3.1, 0.6, 1.3], [gx, 0.24, gz + 0.1], g + 9, { color: AB.stoneLight, round: 0.2 }), block([2.9, 0.3, 0.3], [gx, 1.75, gz + 0.5], g + 19, { color: AB.stone }));
    parts.push(spike([gx - 1.65, -0.1, gz + 0.3], [gx - 1.8, 2.6 - Math.abs(g) * 0.3, gz + 0.4], 0.26, g + 30));
  }
  return { parts, mouths };
}

export class ArenaDressing {
  readonly group = new Group();
  readonly kind: AbArena;
  private readonly owned: { dispose(): void }[] = [];
  private seam: Mesh | null = null;
  private seamTo = 0;
  private seamNow = 0;
  private broken: MirrorBreak | null = null;
  private slabs: InstancedMesh | null = null;
  private slabAt: PropInst[] = [];
  private slabLeft = new Float32Array(0);
  private mouths: MeshBasicMaterial | null = null;
  private readonly tone = new Color(AB.gold);
  private readonly toneTo = new Color(AB.gold);
  private toneLeft = 0;
  private chains: InstancedMesh | null = null;
  private readonly chainAt: { x: number; y: number; yaw: number }[] = [];
  private slack = 0;
  private slackTo = 0;
  private staves: InstancedMesh[] = [];
  private shafts: InstancedMesh | null = null;
  private readonly shaftAt = new Float32Array(SHAFTS * 3);
  private shaftN = 0;
  private readonly gaps = new Set<string>();
  private time = 0;

  constructor(private readonly layout: RoomLayout, staged: readonly PropInst[]) {
    this.kind = abArena(layout);
    this.group.name = 'ab.arena';
    if (this.kind === 'riss') this.buildSeam();
    else if (this.kind === 'spiegel') {
      this.buildBreak(staged);
      this.buildSlabs();
    } else if (this.kind === 'kanzel') this.buildKanzel();
  }

  private buildSeam(): void {
    const c = this.layout.tags.center as XY;
    const pts: V3[] = Array.from({ length: 15 }, (_, i): V3 => [Math.sin(i * 2.3) * 0.34 * (i % 2 ? 1 : 0.4), 0.05, (i - 7) * 0.95]);
    const g = buildStaticGeometry([
      vein(pts, 0.11, 1, AB.core), vein(pts.slice(2, 13).map(([x, y, z]): V3 => [x, y + 0.03, z]), 0.05, 1, 0xffe9ff),
      ...[3, 6, 9, 11].map((i, k): P => {
        const p = pts[i] as V3;
        const s = k % 2 ? 1 : -1;
        return vein([p, [p[0] + s * 0.7, 0.05, p[2] + 0.3], [p[0] + s * 1.5, 0.05, p[2] + 0.1]], 0.05, 1, AB.magenta);
      }),
    ], AB_PALETTE);
    this.owned.push(g);
    this.seam = new Mesh(g, getPropMaterial());
    this.seam.position.set(c.x, 0.02, c.y);
    this.seam.visible = false;
    this.seam.name = 'ab.seam';
    this.group.add(this.seam);
  }

  private buildBreak(staged: readonly PropInst[]): void {
    const c = this.layout.tags.center as XY;
    this.broken = new MirrorBreak(staged.filter((p) => p.ent === 0 && p.def === 'ab_mirror_wall'), c, 13);
    this.group.add(this.broken.group);
    this.owned.push(this.broken);
  }

  /** The cover of the fight: a mirror that took the resonance is cracked on both faces until it heals. */
  private buildSlabs(): void {
    this.slabAt = this.layout.props.filter((p) => p.def === 'ab_mirror_slab');
    if (this.slabAt.length === 0) return;
    this.slabLeft = new Float32Array(this.slabAt.length);
    const g = buildStaticGeometry([...starCrack(1), ...grp(starCrack(2), [0, 0, 0], [0, 180, 0])], AB_PALETTE);
    this.slabs = new InstancedMesh(g, getInstancedPropMaterial(), this.slabAt.length);
    for (let i = 0; i < this.slabAt.length; i++) this.poseSlab(i, 0);
    this.slabs.name = 'ab.slabs';
    this.slabs.frustumCulled = false;
    this.slabs.visible = false;
    this.group.add(this.slabs);
    this.owned.push(g, this.slabs);
  }

  private poseSlab(i: number, k: number): void {
    const p = this.slabAt[i] as PropInst;
    const s = p.scale * k;
    this.slabs?.setMatrixAt(i, M.compose(P0.set(p.x, p.scale * 1.7 * (1 - k), p.y), Q.setFromAxisAngle(Y, Math.PI / 2 - p.rot), S0.set(s, s * 0.86, k > 0 ? p.scale : 0)));
  }

  private buildKanzel(): void {
    const at = this.layout.tags.pipes as XY;
    const c = this.layout.tags.center as XY;
    const { parts, mouths } = organ();
    const g = buildStaticGeometry(parts, AB_PALETTE);
    this.owned.push(g);
    const body = new Mesh(g, getPropMaterial());
    body.position.set(at.x, 0, at.y - 1.6);
    body.name = 'ab.organ';
    this.group.add(body);
    // the mouths speak: one flat colour that can change
    const pos: number[] = [];
    for (const [x, y, z, r] of mouths) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const b = ((i + 1) / 6) * Math.PI * 2;
        pos.push(x, y + 0.02, z, x + Math.sin(a) * r * 0.86, y + 0.02, z + Math.cos(a) * r * 0.86, x + Math.sin(b) * r * 0.86, y + 0.02, z + Math.cos(b) * r * 0.86);
      }
      const l = y * 0.24;
      const f = z + r * 0.97;
      pos.push(x - r * 0.42, l, f, x + r * 0.42, l, f, x + r * 0.26, l + r * 1.5, f, x - r * 0.42, l, f, x + r * 0.26, l + r * 1.5, f, x - r * 0.26, l + r * 1.5, f);
    }
    const mg = new BufferGeometry();
    mg.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    this.mouths = new MeshBasicMaterial({ color: AB.gold, side: DoubleSide, fog: true });
    this.mouths.toneMapped = false;
    const mm = new Mesh(mg, this.mouths);
    mm.position.copy(body.position);
    mm.name = 'ab.mouths';
    this.group.add(mm);
    this.owned.push(mg, this.mouths);
    // the chains leave from the corners, up and out of the picture
    const link = propVisuals.geometry('ab_chain_far', 0);
    if (link) {
      for (let i = 1; i <= 6; i++) {
        const t = this.layout.tags['chain' + i] as XY | undefined;
        if (!t) continue;
        const dx = t.x - c.x;
        const dy = t.y - c.y;
        const d = Math.hypot(dx, dy) || 1;
        this.chainAt.push({ x: t.x + (dx / d) * 1.4, y: t.y + (dy / d) * 1.4, yaw: Math.atan2(dx, dy) });
      }
      this.chains = new InstancedMesh(link, getInstancedPropMaterial(), this.chainAt.length);
      this.chains.frustumCulled = false;
      this.chains.name = 'ab.chains';
      this.group.add(this.chains);
      this.owned.push(this.chains);
      this.poseChains();
    }
    this.buildStaves(c);
    // gold that flares in a gap while it opens (and only then: the hole must stay the darkest thing on the platform)
    const sg = new CylinderGeometry(1.5, 1.05, 5, 12, 6, true);
    sg.translate(0, 2.4, 0);
    const p = sg.getAttribute('position');
    const col = new Float32Array(p.count * 3);
    const gold = new Color(AB.gold);
    for (let i = 0; i < p.count; i++) {
      // no rim at the foot, no lid: strongest a step above the gap
      const y = p.getY(i);
      const k = 0.36 * Math.min(1, Math.max(0, (y + 0.1) / 1.5)) * Math.max(0, 1 - Math.max(0, y - 1) / 3.6);
      col.set([gold.r * k, gold.g * k, gold.b * k], i * 3);
    }
    sg.setAttribute('color', new BufferAttribute(col, 3));
    const sm = new MeshBasicMaterial({ vertexColors: true, blending: AdditiveBlending, transparent: true, depthWrite: false, side: DoubleSide, fog: false });
    sm.toneMapped = false;
    this.shafts = new InstancedMesh(sg, sm, SHAFTS);
    this.shafts.setColorAt(0, SHADE.setScalar(0));
    this.shafts.count = 0;
    this.shafts.frustumCulled = false;
    this.shafts.renderOrder = 3;
    this.shafts.name = 'ab.shafts';
    this.group.add(this.shafts);
    this.owned.push(sg, sm, this.shafts);
  }

  /** Lines of the song, inlaid in pale gold along the joints (quiet: they lie under the fight) of the sixteen segments. They go when the stone beside them goes. */
  private buildStaves(c: XY): void {
    const { tags } = this.layout;
    const i0 = tags.seg_i0;
    const o0 = tags.seg_o0;
    if (!i0 || !o0) return;
    const inner = Math.hypot(i0.x - c.x, i0.y - c.y);
    const outer = Math.hypot(o0.x - c.x, o0.y - c.y);
    const mid = (inner + outer) / 2;
    const reach = mid + (outer - mid) * 1.7;
    const line = (x: number, z0: number, z1: number, r: number): P => ({ shape: 'loft', bone: 'root', sides: 4, subdiv: 0, capStart: 'none', capEnd: 'none', color: 0x9c8a66, mat: 'stone', path: [[x, 0, z0, r, 0.012], [x, 0, z1, r, 0.012]] });
    const note = (x: number, z: number, s: number): P[] => [
      { shape: 'cyl', bone: 'root', r: 0.13, h: 0.02, sides: 8, pos: [x, 0.004, z], scale: [1, 1, 1.35], rot: [0, 28, 0], color: 0xc9b07a, mat: 'metal' },
      line(x + s * 0.11, z - 0.72, z, 0.022),
    ];
    const make = (z0: number, z1: number, seed: number): BufferGeometry => {
      const n = Math.floor((z1 - z0) / 1.15);
      const g = buildStaticGeometry([
        ...[-0.32, -0.16, 0, 0.16, 0.32].map((x, k): P => line(x, z0 + (k % 2) * 0.12, z1 - (k % 2) * 0.12, 0.018)),
        ...Array.from({ length: n }, (_, k): P[] => note([-0.24, 0, 0.16, -0.08, 0.24][(k * 3 + seed) % 5] as number, z0 + 0.95 + k * 1.15, k % 3 ? 1 : -1)).flat(),
      ], AB_PALETTE);
      this.owned.push(g);
      return g;
    };
    const geo = [make(6.6, mid - 0.2, 1), make(mid + 0.2, reach, 2)];
    for (let k = 0; k < 2; k++) {
      const mesh = new InstancedMesh(geo[k], getInstancedPropMaterial(), 8);
      mesh.name = 'ab.staves';
      mesh.frustumCulled = false;
      for (let i = 0; i < 8; i++) {
        const t = tags[(k ? 'seg_o' : 'seg_i') + i] as XY | undefined;
        const a = t ? Math.atan2(t.y - c.y, t.x - c.x) - Math.PI / 8 : (i / 8) * Math.PI * 2;
        mesh.setMatrixAt(i, M.compose(P0.set(c.x, 0.022, c.y), Q.setFromAxisAngle(Y, Math.PI / 2 - a), S0.set(1, 1, 1)));
      }
      this.staves.push(mesh);
      this.group.add(mesh);
      this.owned.push(mesh);
    }
  }

  /** The chains sag and sink one after the other: 2 and 5 let go. */
  private poseChains(): void {
    const m = this.chains;
    if (!m) return;
    for (let i = 0; i < this.chainAt.length; i++) {
      const c = this.chainAt[i] as { x: number; y: number; yaw: number };
      const s = i === 1 || i === 4 ? Math.min(1, Math.max(0, this.slack * 1.4 - (i === 4 ? 0.4 : 0))) : 0;
      const e = s * s * (3 - 2 * s);
      Q.setFromAxisAngle(Y, c.yaw).multiply(E.setFromAxisAngle(X, e * 0.62));
      // those in front leave flatter, so that they never hang over the fight
      const k = Math.cos(c.yaw) > 0 ? 0.8 : 1;
      m.setMatrixAt(i, M.compose(P0.set(c.x + Math.sin(c.yaw) * e * 1.4, -0.4 - e * 1.6, c.y + Math.cos(c.yaw) * e * 1.4), Q, S0.set(k, k, k)));
    }
    m.instanceMatrix.needsUpdate = true;
  }

  /** The mosaic is torn (or whole again). */
  split(on: boolean, atOnce = false): void {
    this.seamTo = on ? 1 : 0;
    if (atOnce) this.seamNow = this.seamTo;
  }
  shatter(on: boolean): void {
    this.broken?.show(on);
  }
  /** Pipes take the colour of the bearer that speaks. */
  quote(color: number, seconds: number): void {
    this.toneTo.set(color);
    this.toneLeft = seconds;
  }
  letGo(on: boolean): void {
    this.slackTo = on ? 1 : 0;
  }
  /** Mirror `k` broke (counted in the order of the layout), or it is whole again: then the crack closes now. */
  slab(k: number, broken = true): void {
    if (this.slabs && k >= 0 && k < this.slabLeft.length) this.slabLeft[k] = broken ? SLAB_TIME : Math.min(this.slabLeft[k] as number, SLAB_CLOSE);
  }
  get shattered(): boolean {
    return this.broken?.visible === true;
  }
  get blindSlabs(): number {
    let n = 0;
    for (let i = 0; i < this.slabLeft.length; i++) if ((this.slabLeft[i] as number) > 0) n++;
    return n;
  }
  /** Light through the gap of a segment that fell. */
  gap(tag: string): void {
    const t = this.layout.tags['seg_' + tag] as XY | undefined;
    if (!t || !this.shafts || this.shaftN >= SHAFTS || this.gaps.has(tag)) return;
    this.gaps.add(tag);
    const ring = this.staves[tag.startsWith('o') ? 1 : 0];
    const i = Number(tag.slice(1));
    if (ring && Number.isInteger(i)) {
      M.makeScale(0, 0, 0);
      ring.setMatrixAt(i % 8, M);
      ring.setMatrixAt((i + 7) % 8, M);
      ring.instanceMatrix.needsUpdate = true;
    }
    const o = this.shaftN++ * 3;
    this.shaftAt[o] = t.x;
    this.shaftAt[o + 1] = t.y;
    this.shaftAt[o + 2] = 0;
    this.shafts.count = this.shaftN;
  }
  /** Gaps whose light still flares. */
  get flaring(): number {
    let n = 0;
    for (let i = 0; i < this.shaftN; i++) if ((this.shaftAt[i * 3 + 2] as number) < SHAFT_TIME) n++;
    return n;
  }
  get chainsHolding(): number {
    return this.slackTo > 0 ? 4 : 6;
  }

  update(dt: number): void {
    this.time += dt;
    this.broken?.update(dt);
    if (this.seam && (this.seamNow !== this.seamTo || this.seam.visible)) {
      this.seamNow += Math.sign(this.seamTo - this.seamNow) * Math.min(Math.abs(this.seamTo - this.seamNow), dt * 1.4);
      this.seam.visible = this.seamNow > 0.01;
      this.seam.scale.set(1 + 0.12 * Math.sin(this.time * 2.1), 1, Math.max(0.01, this.seamNow));
    }
    if (this.mouths) {
      if (this.toneLeft > 0) {
        this.toneLeft -= dt;
        if (this.toneLeft <= 0) this.toneTo.set(AB.gold);
      }
      this.tone.lerp(this.toneTo, Math.min(1, dt * 5));
      const beat = 0.85 + 0.3 * Math.sin(this.time * 2.4) * Math.sin(this.time * 0.9) + (this.toneLeft > 0 ? 0.5 : 0);
      this.mouths.color.copy(this.tone).multiplyScalar(beat);
    }
    if (this.slack !== this.slackTo) {
      this.slack += Math.sign(this.slackTo - this.slack) * Math.min(Math.abs(this.slackTo - this.slack), dt * 0.5);
      this.poseChains();
    }
    if (this.slabs) {
      let any = false;
      for (let i = 0; i < this.slabLeft.length; i++) {
        const was = this.slabLeft[i] as number;
        if (was <= 0) continue;
        const left = (this.slabLeft[i] = Math.max(0, was - dt));
        any = any || left > 0;
        // shoots out within a tenth of a second, closes slowly
        this.poseSlab(i, Math.min(1, (SLAB_TIME - left) * 9 + 0.05, left * 0.7));
        this.slabs.instanceMatrix.needsUpdate = true;
      }
      this.slabs.visible = any;
    }
    if (this.shafts && this.shaftN > 0) {
      for (let i = 0; i < this.shaftN; i++) {
        const o = i * 3;
        if ((this.shaftAt[o + 2] as number) > SHAFT_TIME) continue;
        const age = (this.shaftAt[o + 2] = (this.shaftAt[o + 2] as number) + dt);
        // rises with the fall and is gone soon after
        const left = Math.max(0, 1 - age / SHAFT_TIME);
        const k = left > 0 ? Math.min(1, age * 4) * (0.6 + 0.7 * left) : 0;
        this.shafts.setColorAt(i, SHADE.setScalar(left * left));
        M.compose(P0.set(this.shaftAt[o] as number, 0, this.shaftAt[o + 1] as number), Q.setFromAxisAngle(Y, age * 0.2), S0.set(1 + k * 0.5, k, 1 + k * 0.5));
        this.shafts.setMatrixAt(i, M);
      }
      this.shafts.instanceMatrix.needsUpdate = true;
      if (this.shafts.instanceColor) this.shafts.instanceColor.needsUpdate = true;
    }
  }
  dispose(): void {
    for (const o of this.owned) o.dispose();
    this.group.clear();
  }
}
