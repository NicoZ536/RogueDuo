/**
 * Nothing rests in the abyss: boulders, swarms of debris, arches and the islands around the room hang in the air and
 * breathe. They are taken out of the baked scenery and drawn as a few instanced meshes; when gravity tips, all of them
 * lean and slide the same way. No allocations per frame.
 */
import { Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import type { PropInst } from '../../../../sim/api';
import { getInstancedPropMaterial } from '../../../models/material';
import { propVisuals } from '../../props';
import { DUSK } from './look';
import { hash } from './shapes';

interface Way {
  /** Height of the breath (m), seconds of one, turn (radians per second), how much the pull moves it (m). */
  rise: number;
  period: number;
  turn: number;
  slide: number;
  /** Climbs and starts anew instead of breathing. */
  climbs?: boolean;
}
const WAYS: readonly (readonly [RegExp, Way])[] = [
  [/debris_drift/, { rise: 1.5, period: 13, turn: 0.05, slide: 0.9, climbs: true }],
  [/floating_rock/, { rise: 0.13, period: 7, turn: 0.035, slide: 0.14 }],
  [/arch_floating/, { rise: 0.12, period: 6, turn: 0, slide: 0.05 }],
  [/isle_far|dome_far/, { rise: 0.35, period: 17, turn: 0.004, slide: 0.8 }],
  [/tower_far/, { rise: 0.45, period: 21, turn: 0, slide: 0.8 }],
];
/** Pieces of a layout that hang in the air. */
export const FLOATS = /^ab_(debris_drift|floating_rock|ruin_arch_floating|isle_far|dome_far|tower_far)$/;

interface Item {
  x: number;
  y: number;
  yaw: number;
  scale: number;
  phase: number;
  /** Brightness: over the drop everything sinks into the dusk, so that no boulder passes for a piece of the way. */
  tone: number;
}
interface Batch {
  mesh: InstancedMesh;
  way: Way;
  items: Item[];
}
const Q = new Quaternion();
const LEAN = new Quaternion();
const UP = new Vector3(0, 1, 0);
const AXIS = new Vector3();
const P = new Vector3();
const S = new Vector3();
const M = new Matrix4();
const C = new Color();

export class Drifters {
  readonly group = new Group();
  private readonly batches: Batch[] = [];
  private leanX = 0;
  private leanY = 0;
  private toX = 0;
  private toY = 0;
  /** 0 = time stands still (weather 'stillness'). */
  private flow = 1;
  private flowTo = 1;
  private clock: number;

  constructor(props: readonly PropInst[], seed: number, over: (x: number, y: number) => boolean = () => false) {
    this.group.name = 'ab.drifters';
    this.clock = hash(seed) * 40;
    const by = new Map<string, { id: string; v: number; items: Item[] }>();
    for (const p of props) {
      if (p.ent !== 0 || !FLOATS.test(p.def)) continue;
      const v = propVisuals.variantOf(propVisuals.resolve(p.def), p.variant);
      const key = p.def + '|' + v;
      let b = by.get(key);
      if (!b) by.set(key, (b = { id: p.def, v, items: [] }));
      b.items.push({ x: p.x, y: p.y, yaw: Math.PI / 2 - p.rot, scale: p.scale > 0 ? p.scale : 1, phase: hash(p.x * 3.1 + p.y * 7.7 + seed), tone: /_far$/.test(p.def) ? 0.42 : over(p.x, p.y) ? DUSK : 1 });
    }
    for (const b of by.values()) {
      const g = propVisuals.geometry(b.id, b.v);
      if (!g) continue;
      const mesh = new InstancedMesh(g, getInstancedPropMaterial(), b.items.length);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      b.items.forEach((it, i) => mesh.setColorAt(i, C.setRGB(it.tone, it.tone, it.tone)));
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.name = b.id;
      this.group.add(mesh);
      this.batches.push({ mesh, items: b.items, way: (WAYS.find(([re]) => re.test(b.id)) as (typeof WAYS)[number])[1] });
    }
    this.pose();
  }
  /** Pull along `dir` (radians, sim axes) with `force` 0..1. */
  pullTo(dir: number, force: number): void {
    this.toX = Math.cos(dir) * force;
    this.toY = Math.sin(dir) * force;
  }
  freeze(on: boolean): void {
    this.flowTo = on ? 0 : 1;
  }
  get count(): number {
    return this.batches.reduce((s, b) => s + b.items.length, 0);
  }

  update(dt: number): void {
    const k = Math.min(1, dt * 1.4);
    this.leanX += (this.toX - this.leanX) * k;
    this.leanY += (this.toY - this.leanY) * k;
    this.flow += (this.flowTo - this.flow) * Math.min(1, dt);
    this.clock += dt * this.flow;
    this.pose();
  }
  private pose(): void {
    const t = this.clock;
    const { leanX, leanY } = this;
    const tip = Math.hypot(leanX, leanY);
    if (tip > 0.001) LEAN.setFromAxisAngle(AXIS.set(leanY / tip, 0, -leanX / tip), tip * 0.2);
    for (let b = 0; b < this.batches.length; b++) {
      const { mesh, items, way } = this.batches[b] as Batch;
      for (let i = 0; i < items.length; i++) {
        const it = items[i] as Item;
        const u = t / way.period + it.phase;
        let y: number;
        let s = it.scale;
        if (way.climbs) {
          const f = u - Math.floor(u);
          y = (f - 0.5) * way.rise;
          s *= Math.min(1, f * 7, (1 - f) * 7);
        } else y = Math.sin(u * 6.2831853) * way.rise;
        Q.setFromAxisAngle(UP, it.yaw + t * way.turn * (it.phase < 0.5 ? -1 : 1));
        if (tip > 0.001) Q.premultiply(LEAN);
        M.compose(P.set(it.x + leanX * way.slide, Math.max(way.climbs ? -0.6 : 0, y), it.y + leanY * way.slide), Q, S.set(s, s, s));
        mesh.setMatrixAt(i, M);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  dispose(): void {
    for (const b of this.batches) b.mesh.dispose();
    this.group.clear();
  }
}
