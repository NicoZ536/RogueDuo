/**
 * Movement drawings that follow figures:
 *   weapon strokes  a dry-brush ribbon behind the tip of the held weapon while an attack swings
 *   afterimages     pooled copies of a dashing figure (same geometry, frozen pose), dithered and tinted
 * Both are fed by ActorVisual once per frame and drawn through the ribbon batch / the character material.
 */
import { clamp01 } from '../../shared/math';
import type { Object3D } from 'three';
import { ANIM_IDS } from '../../data/types';
import type { AnimId } from '../../data/types';
import { ModelInstance } from '../models/instance';
import type { ModelTemplate } from '../models/builder';
import type { FxKit } from './kit';
import { RibbonStyle } from './ribbons';

const SWINGS: readonly AnimId[] = ['attack1', 'attack2', 'attack3', 'attack_heavy'];
const IS_SWING: readonly boolean[] = ANIM_IDS.map((a) => SWINGS.includes(a));
const A_DASH = ANIM_IDS.indexOf('dash');

const MAX_TRAILS = 12;
const SAMPLES = 16;
/** Seconds a point of the stroke stays wet. */
const TRAIL_LIFE = 0.15;
/** The stroke is only drawn around the blow, never during the wind-up. */
const CUT_FROM = -0.1;
const CUT_TO = 0.16;
/** Extra points between two samples: a blade crosses half a circle in two frames. */
const SUBDIV = 5;
const MAX_IMAGES = 6;
const IMAGE_LIFE = 0.3;
/** An afterimage never covers the hero who leaves it. */
const IMAGE_LAG = 0.05;
/** After the terrain (renderOrder 10, see env/ink/terrain.ts). */
const IMAGE_ORDER = 11;
/** Luminance of an afterimage. */
const IMAGE_TONE = 0.4;

interface Blade {
  bone: number;
  /** Bind-pose points in model space: near the guard and at the tip. */
  bx: number;
  by: number;
  bz: number;
  tx: number;
  ty: number;
  tz: number;
}

const blades = new Map<ModelTemplate, Blade | null>();

/** Farthest vertex of the right hand's bone = the business end of whatever is held. */
function bladeOf(tpl: ModelTemplate): Blade | null {
  const known = blades.get(tpl);
  if (known !== undefined) return known;
  let blade: Blade | null = null;
  const bone = tpl.rig.index.get('hand_R') ?? -1;
  const pos = tpl.geometry.getAttribute('position');
  const skin = tpl.geometry.getAttribute('skinIndex');
  if (bone >= 0 && pos && skin) {
    const o = bone * 3;
    const hx = tpl.rig.restWorld[o] as number;
    const hy = tpl.rig.restWorld[o + 1] as number;
    const hz = tpl.rig.restWorld[o + 2] as number;
    let best = 0;
    let bi = -1;
    for (let i = 0; i < pos.count; i++) {
      if (skin.getX(i) !== bone) continue;
      const dx = pos.getX(i) - hx;
      const dy = pos.getY(i) - hy;
      const dz = pos.getZ(i) - hz;
      const d = dx * dx + dy * dy + dz * dz;
      if (d > best) {
        best = d;
        bi = i;
      }
    }
    if (bi >= 0 && best * tpl.scale * tpl.scale > 0.16) {
      const tx = pos.getX(bi);
      const ty = pos.getY(bi);
      const tz = pos.getZ(bi);
      const k = 0.48;
      blade = { bone, tx, ty, tz, bx: hx + (tx - hx) * k, by: hy + (ty - hy) * k, bz: hz + (tz - hz) * k };
    }
  }
  blades.set(tpl, blade);
  return blade;
}

interface Trail {
  ent: number;
  seq: number;
  color: number;
  glow: number;
  seed: number;
  /** Newest sample index and count (ring buffer). */
  head: number;
  n: number;
  stamp: number;
  rate: number;
  /** x, y, z of base and tip + age, per sample. */
  data: Float32Array;
}
/** Buffer offset of the k-th newest sample, clamped to the stroke. */
const slot = (head: number, n: number, k: number): number => ((head - Math.max(0, Math.min(n - 1, k)) + SAMPLES) % SAMPLES) * 7;

interface Ghost {
  inst: ModelInstance | null;
  t: number;
  color: number;
}

export interface MotionSample {
  ent: number;
  inst: ModelInstance;
  anim: number;
  animSeq: number;
  /** Shown clip time minus the planned wind-up: 0 = the blow lands. */
  sinceImpact: number;
  /** The figure's own clock (0 = frozen by a hit stop). */
  rate: number;
  x: number;
  y: number;
  /** Colour of strokes and afterimages. */
  color: number;
  isPlayer: boolean;
  hostile: boolean;
}

export class MotionTrails {
  private readonly trails: Trail[] = [];
  private readonly ghosts: Ghost[] = [];
  private readonly pool = new Map<ModelTemplate, ModelInstance[]>();
  private readonly dashX = new Float32Array(4);
  private readonly dashY = new Float32Array(4);
  private readonly dashEnt = new Int32Array(4);
  private readonly dashSeq = new Int32Array(4).fill(-1);
  private readonly dashN = new Int32Array(4);
  private dashCursor = 0;
  private frame = 0;
  /** Entities in the room: a full arena leaves one afterimage per dash (triangle budget). */
  crowd = 0;
  private readonly p = new Float32Array(6);

  constructor(
    private readonly kit: FxKit,
    private readonly root: Object3D,
  ) {
    for (let i = 0; i < MAX_TRAILS; i++) this.trails.push({ ent: 0, seq: -1, color: 0, glow: 1, seed: 0, head: 0, n: 0, stamp: 0, rate: 1, data: new Float32Array(SAMPLES * 7) });
    for (let i = 0; i < MAX_IMAGES; i++) this.ghosts.push({ inst: null, t: 0, color: 0 });
  }

  /** Called for every visible actor that plays an action (after its pose and transform are final). */
  track(s: MotionSample): void {
    if (s.anim === A_DASH) this.trackDash(s);
    else if (IS_SWING[s.anim] === true) this.trackSwing(s);
  }

  private trackSwing(s: MotionSample): void {
    const blade = bladeOf(s.inst.template);
    if (!blade) return;
    let t: Trail | null = null;
    let free: Trail | null = null;
    for (let i = 0; i < MAX_TRAILS; i++) {
      const q = this.trails[i] as Trail;
      if (q.ent === s.ent) {
        t = q;
        break;
      }
      if (q.ent === 0 && !free) free = q;
    }
    if (!t) {
      if (!free) return;
      t = free;
      t.ent = s.ent;
      t.n = 0;
      t.seq = -1;
    }
    if (t.seq !== s.animSeq) {
      t.seq = s.animSeq;
      t.seed = ((s.ent * 7 + s.animSeq * 3) % 97) / 97;
    }
    t.color = s.color;
    t.glow = s.isPlayer ? 1.5 : 1.1;
    t.stamp = this.frame;
    t.rate = s.rate;
    if (s.sinceImpact < CUT_FROM || s.sinceImpact > CUT_TO) return;
    const p = this.p;
    this.toWorld(s.inst, blade.bone, blade.bx, blade.by, blade.bz, 0);
    this.toWorld(s.inst, blade.bone, blade.tx, blade.ty, blade.tz, 3);
    const d = t.data;
    if (t.n > 0) {
      const o = t.head * 7;
      const mx = (p[3] as number) - (d[o + 3] as number);
      const my = (p[4] as number) - (d[o + 4] as number);
      const mz = (p[5] as number) - (d[o + 5] as number);
      const m = mx * mx + my * my + mz * mz;
      if (m > 9) t.n = 0;
      else if (m < 0.0009) return; // standing still (freeze, wind-up hold)
    }
    t.head = (t.head + 1) % SAMPLES;
    if (t.n < SAMPLES) t.n++;
    const o = t.head * 7;
    for (let i = 0; i < 6; i++) d[o + i] = p[i] as number;
    d[o + 6] = 0;
  }

  /** Bind-pose model point → sim coordinates (x, y, height) at p[at..at+2]. */
  private toWorld(inst: ModelInstance, bone: number, x: number, y: number, z: number, at: number): void {
    const b = inst.skeleton.boneMatrices as Float32Array;
    const o = bone * 16;
    const mx = (b[o] as number) * x + (b[o + 4] as number) * y + (b[o + 8] as number) * z + (b[o + 12] as number);
    const my = (b[o + 1] as number) * x + (b[o + 5] as number) * y + (b[o + 9] as number) * z + (b[o + 13] as number);
    const mz = (b[o + 2] as number) * x + (b[o + 6] as number) * y + (b[o + 10] as number) * z + (b[o + 14] as number);
    const e = inst.mesh.matrix.elements;
    this.p[at] = e[0]! * mx + e[4]! * my + e[8]! * mz + e[12]!;
    this.p[at + 1] = e[2]! * mx + e[6]! * my + e[10]! * mz + e[14]!;
    this.p[at + 2] = e[1]! * mx + e[5]! * my + e[9]! * mz + e[13]!;
  }

  private trackDash(s: MotionSample): void {
    let i = -1;
    for (let k = 0; k < 4; k++) if (this.dashEnt[k] === s.ent) i = k;
    if (i < 0) {
      i = this.dashCursor;
      this.dashCursor = (i + 1) % 4;
      this.dashEnt[i] = s.ent;
      this.dashSeq[i] = -1;
    }
    if (this.dashSeq[i] !== s.animSeq) {
      this.dashSeq[i] = s.animSeq;
      this.dashX[i] = s.x;
      this.dashY[i] = s.y;
      this.dashN[i] = 0;
      this.image(s);
      return;
    }
    const q = this.kit.ctx.quality.preset;
    const max = this.kit.ctx.reducedEffects || q === 'low' || this.crowd > 20 ? 1 : q === 'medium' ? 2 : 3;
    const dx = s.x - (this.dashX[i] as number);
    const dy = s.y - (this.dashY[i] as number);
    if ((this.dashN[i] as number) < max && dx * dx + dy * dy > 1.3 * 1.3) {
      this.dashX[i] = s.x;
      this.dashY[i] = s.y;
      this.image(s);
    }
  }

  /** Leave a copy of the figure behind. */
  private image(s: MotionSample): void {
    for (let k = 0; k < 4; k++) if (this.dashEnt[k] === s.ent) this.dashN[k] = (this.dashN[k] as number) + 1;
    let g: Ghost | null = null;
    for (let i = 0; i < MAX_IMAGES; i++) {
      const c = this.ghosts[i] as Ghost;
      if (!c.inst) {
        g = c;
        break;
      }
    }
    if (!g) return;
    const tpl = s.inst.template;
    const list = this.pool.get(tpl);
    let inst = list && list.length > 0 ? list.pop() : undefined;
    if (!inst) {
      inst = new ModelInstance(tpl);
      // drawn after the ground and without depth: the contour pass would ink every single hatching line
      inst.material.depthWrite = false;
      inst.mesh.renderOrder = IMAGE_ORDER;
      this.root.add(inst.mesh);
    }
    inst.resetFx();
    (inst.skeleton.boneMatrices as Float32Array).set(s.inst.skeleton.boneMatrices as Float32Array);
    inst.skeleton.dirty = true;
    inst.mesh.matrix.copy(s.inst.mesh.matrix);
    inst.mesh.matrixWorldNeedsUpdate = true;
    inst.mesh.castShadow = false;
    inst.mesh.visible = false; // appears once the hero has left the spot
    g.inst = inst;
    g.t = 0;
    g.color = s.color;
  }

  update(dt: number): void {
    this.frame++;
    const R = this.kit.ribbons;
    for (let i = 0; i < MAX_TRAILS; i++) {
      const t = this.trails[i] as Trail;
      if (t.ent === 0) continue;
      const d = t.data;
      // age all points; drop the dry end
      let alive = 0;
      for (let k = 0; k < t.n; k++) {
        const o = ((t.head - k + SAMPLES) % SAMPLES) * 7;
        d[o + 6] = (d[o + 6] as number) + dt * (t.stamp === this.frame - 1 || t.stamp === this.frame ? Math.min(1, t.rate) : 1);
        if ((d[o + 6] as number) < TRAIL_LIFE) alive = k + 1;
        else break;
      }
      t.n = alive;
      if (alive < 2) {
        if (this.frame - t.stamp > 12) t.ent = 0;
        continue;
      }
      // a stroke is a cut ACROSS the blade: lunges along it and tiny corrections leave no plane of light
      const wet = clamp01((this.swept(d, t.head, alive) - 0.35) / 0.6);
      if (wet <= 0.02) continue;
      R.begin(RibbonStyle.Brush, t.color, t.glow, t.seed);
      for (let k = 0; k < alive - 1; k++) {
        const last = k === alive - 2;
        for (let q = 0; q < SUBDIV + (last ? 1 : 0); q++) {
          const f = q / SUBDIV;
          this.point(d, t.head, alive, k, f);
          const p = this.p;
          const u = Math.min(1, this.age / TRAIL_LIFE);
          // the stroke narrows towards its dry end
          const w = 1 - u * 0.7;
          const tx = p[3] as number;
          const ty = p[4] as number;
          const tz = p[5] as number;
          R.section(tx + ((p[0] as number) - tx) * w, ty + ((p[1] as number) - ty) * w, Math.max(0.05, tz + ((p[2] as number) - tz) * w), tx, ty, Math.max(0.05, tz), u, wet);
        }
      }
    }
    for (let i = 0; i < MAX_IMAGES; i++) {
      const g = this.ghosts[i] as Ghost;
      const inst = g.inst;
      if (!inst) continue;
      g.t += dt;
      const u = g.t / IMAGE_LIFE;
      if (u >= 1) {
        this.retire(g);
        continue;
      }
      inst.mesh.visible = g.t > IMAGE_LAG;
      const r = ((g.color >> 16) & 255) / 255;
      const gg = ((g.color >> 8) & 255) / 255;
      const b = (g.color & 255) / 255;
      inst.fx.uFxA.value.set(r, gg, b, 1.4);
      // a hatched silhouette: its lines get thinner until nothing is left
      inst.fx.uFxB.value.set(0, 0.22 + 0.76 * u, 1, 0);
      // equal weight for both player colours: turquoise would shout on pale stone
      const k = IMAGE_TONE / Math.max(0.05, r * r * 0.3 + gg * gg * 0.6 + b * b * 0.1);
      inst.fx.uFxC.value.set(r * r * k, gg * gg * k, b * b * k, 2);
      inst.fx.uFxD.value.set(r, gg, b, 0);
    }
  }

  /** Metres the tip moved across the blade over all live samples. */
  private swept(d: Float32Array, head: number, n: number): number {
    let sum = 0;
    for (let k = 0; k < n - 1; k++) {
      const a = slot(head, n, k);
      const b = slot(head, n, k + 1);
      const mx = (d[a + 3] as number) - (d[b + 3] as number);
      const my = (d[a + 4] as number) - (d[b + 4] as number);
      const mz = (d[a + 5] as number) - (d[b + 5] as number);
      const bx = (d[a + 3] as number) - (d[a] as number);
      const by = (d[a + 4] as number) - (d[a + 1] as number);
      const bz = (d[a + 5] as number) - (d[a + 2] as number);
      const l2 = bx * bx + by * by + bz * bz || 1;
      const along = mx * bx + my * by + mz * bz;
      sum += Math.sqrt(Math.max(0, mx * mx + my * my + mz * mz - (along * along) / l2));
    }
    return sum;
  }

  private age = 0;
  /** Smooth curve through the samples: point between sample k and k + 1 (k = 0 newest) into `p`, age into `age`. */
  private point(d: Float32Array, head: number, n: number, k: number, f: number): void {
    const a = slot(head, n, k - 1);
    const b = slot(head, n, k);
    const c = slot(head, n, k + 1);
    const e = slot(head, n, k + 2);
    const f2 = f * f;
    const f3 = f2 * f;
    for (let i = 0; i < 6; i++) {
      const pa = d[a + i] as number;
      const pb = d[b + i] as number;
      const pc = d[c + i] as number;
      const pe = d[e + i] as number;
      this.p[i] = 0.5 * (2 * pb + (pc - pa) * f + (2 * pa - 5 * pb + 4 * pc - pe) * f2 + (3 * pb - pa - 3 * pc + pe) * f3);
    }
    this.age = (d[b + 6] as number) * (1 - f) + (d[c + 6] as number) * f;
  }

  private retire(g: Ghost): void {
    const inst = g.inst;
    if (!inst) return;
    inst.mesh.visible = false;
    let list = this.pool.get(inst.template);
    if (!list) {
      list = [];
      this.pool.set(inst.template, list);
    }
    list.push(inst);
    g.inst = null;
  }

  clear(): void {
    for (const g of this.ghosts) this.retire(g);
    for (const t of this.trails) t.ent = 0;
    this.dashEnt.fill(0);
  }

  dispose(): void {
    this.clear();
    for (const list of this.pool.values()) {
      for (const i of list) {
        this.root.remove(i.mesh);
        i.dispose();
      }
    }
    this.pool.clear();
  }
}
