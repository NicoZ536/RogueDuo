/**
 * Second detail level for actors: a simplified, indexed copy of a template's geometry for crowds.
 *
 * The full figure is a triangle soup of small parts. The copy is made by quadric edge collapse with a hard limit on
 * the deviation (about one screen pixel at play distance), so switching between the two is not visible. Colour and
 * material borders count as edges of the drawing and keep their place; every corner keeps the attributes of a corner
 * of the original, so no new colours or normals appear. The same index buffer carries a second, coarser range that
 * only the shadow map draws (see drawShadowRange). Work runs in resumable steps (core/steps.ts).
 */
import { BufferAttribute, BufferGeometry } from 'three';
import type { Object3D } from 'three';
import type { Steps } from '../core/steps';

export interface LodOptions {
  /** Largest deviation from the original surface in model units. */
  maxError: number;
  /** Stop at this share of the original triangles. */
  ratio: number;
  /** The same for the range that only casts shadows; 0 = no separate range. */
  shadowError: number;
  shadowRatio: number;
}

/**
 * Error limits in metres. The error adds up over all faces around a point, so the visible deviation is about half of
 * it: below a pixel at play distance, and below a texel of the (blurred) shadow map.
 */
const PLAY_ERROR = 0.022;
const SHADOW_ERROR = 0.07;
const RATIO = 0.4;
const SHADOW_RATIO = 0.2;
/** Figures below this size gain nothing. */
const MIN_TRIANGLES = 600;
const PASSES = 7;
/** Weight of open and painted edges against the faces. */
const BORDER = 0.35;
/** Cosine limit between a triangle before and after a collapse. */
const FLIP = 0.35;

/** Simplify a non-indexed character geometry. Null when nothing worthwhile can be saved. */
export function* simplifySteps(source: BufferGeometry, o: LodOptions): Steps<BufferGeometry | null> {
  if (source.index) return null;
  const pos = source.getAttribute('position').array as Float32Array;
  const nrm = source.getAttribute('normal').array as Float32Array;
  const col = source.getAttribute('color').array as Float32Array;
  const fx = source.getAttribute('aFx').array as Float32Array;
  const skin = source.getAttribute('skinIndex').array as Uint8Array;
  const corners = pos.length / 3;
  const tris = Math.floor(corners / 3);

  // ── weld corners that share a place and a bone ────────────────────────────────────────────────────────────
  const vertOf = new Int32Array(corners);
  const rep = new Int32Array(corners); // welded vertex → a source corner with its position and bone
  let verts = 0;
  const seen = new Map<string, number>();
  for (let c = 0; c < corners; c++) {
    const key = Math.round((pos[c * 3] as number) * 8192) + ',' + Math.round((pos[c * 3 + 1] as number) * 8192) + ',' + Math.round((pos[c * 3 + 2] as number) * 8192) + ',' + (skin[c * 4] as number) + ',' + (skin[c * 4 + 1] as number) + ',' + (skin[c * 4 + 2] as number);
    let v = seen.get(key);
    if (v === undefined) {
      v = verts++;
      seen.set(key, v);
      rep[v] = c;
    }
    vertOf[c] = v;
    if ((c & 255) === 255) yield;
  }
  seen.clear();
  const P = new Float64Array(verts * 3);
  for (let v = 0; v < verts; v++) for (let k = 0; k < 3; k++) P[v * 3 + k] = pos[(rep[v] as number) * 3 + k] as number;
  yield;

  const alive = new Uint8Array(tris);
  let count = 0;
  for (let t = 0; t < tris; t++) {
    const a = vertOf[t * 3] as number;
    const b = vertOf[t * 3 + 1] as number;
    const c = vertOf[t * 3 + 2] as number;
    if (a !== b && b !== c && a !== c) {
      alive[t] = 1;
      count++;
    }
  }
  const before = count;

  // ── adjacency (rebuilt per pass) ──────────────────────────────────────────────────────────────────────────
  const start = new Int32Array(verts + 1);
  const list = new Int32Array(tris * 3);
  const fill = new Int32Array(verts);
  const buildAdjacency = (): void => {
    start.fill(0);
    for (let t = 0; t < tris; t++) if (alive[t]) for (let k = 0; k < 3; k++) start[(vertOf[t * 3 + k] as number) + 1]!++;
    for (let v = 0; v < verts; v++) start[v + 1]! += start[v] as number;
    fill.set(start.subarray(0, verts));
    for (let t = 0; t < tris; t++) if (alive[t]) for (let k = 0; k < 3; k++) {
      const v = vertOf[t * 3 + k] as number;
      list[fill[v] as number] = t * 3 + k;
      fill[v]!++;
    }
  };
  buildAdjacency();
  yield;

  // ── error quadrics: planes of all faces plus walls along open and painted edges ───────────────────────────
  const Q = new Float64Array(verts * 10);
  const addPlane = (v: number, a: number, b: number, c: number, d: number, w: number): void => {
    const q = v * 10;
    Q[q]! += w * a * a;
    Q[q + 1]! += w * a * b;
    Q[q + 2]! += w * a * c;
    Q[q + 3]! += w * a * d;
    Q[q + 4]! += w * b * b;
    Q[q + 5]! += w * b * c;
    Q[q + 6]! += w * b * d;
    Q[q + 7]! += w * c * c;
    Q[q + 8]! += w * c * d;
    Q[q + 9]! += w * d * d;
  };
  const errorAt = (u: number, v: number, at: number): number => {
    const x = P[at * 3] as number;
    const y = P[at * 3 + 1] as number;
    const z = P[at * 3 + 2] as number;
    const i = u * 10;
    const j = v * 10;
    const s = (k: number): number => (Q[i + k] as number) + (Q[j + k] as number);
    return s(0) * x * x + s(4) * y * y + s(7) * z * z + s(9) + 2 * (s(1) * x * y + s(2) * x * z + s(3) * x + s(5) * y * z + s(6) * y + s(8) * z);
  };
  const n = [0, 0, 0];
  const faceNormal = (a: number, b: number, c: number): number => {
    const ax = P[a * 3] as number;
    const ay = P[a * 3 + 1] as number;
    const az = P[a * 3 + 2] as number;
    const ux = (P[b * 3] as number) - ax;
    const uy = (P[b * 3 + 1] as number) - ay;
    const uz = (P[b * 3 + 2] as number) - az;
    const vx = (P[c * 3] as number) - ax;
    const vy = (P[c * 3 + 1] as number) - ay;
    const vz = (P[c * 3 + 2] as number) - az;
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    const l = Math.sqrt(x * x + y * y + z * z);
    const inv = l > 1e-12 ? 1 / l : 0;
    n[0] = x * inv;
    n[1] = y * inv;
    n[2] = z * inv;
    return l;
  };
  /** Same paint and material at two source corners. */
  const samePaint = (c: number, d: number): boolean => Math.abs((col[c * 3] as number) - (col[d * 3] as number)) + Math.abs((col[c * 3 + 1] as number) - (col[d * 3 + 1] as number)) + Math.abs((col[c * 3 + 2] as number) - (col[d * 3 + 2] as number)) < 0.06
    && Math.abs((fx[c * 4] as number) - (fx[d * 4] as number)) < 0.05 && Math.abs((fx[c * 4 + 2] as number) - (fx[d * 4 + 2] as number)) < 0.5;

  for (let t = 0; t < tris; t++) {
    if (!alive[t]) continue;
    const a = vertOf[t * 3] as number;
    faceNormal(a, vertOf[t * 3 + 1] as number, vertOf[t * 3 + 2] as number);
    const nx = n[0] as number;
    const ny = n[1] as number;
    const nz = n[2] as number;
    const d = -(nx * (P[a * 3] as number) + ny * (P[a * 3 + 1] as number) + nz * (P[a * 3 + 2] as number));
    for (let k = 0; k < 3; k++) {
      addPlane(vertOf[t * 3 + k] as number, nx, ny, nz, d, 1);
      // the neighbour across the edge k → k + 1
      const cu = t * 3 + k;
      const cv = t * 3 + ((k + 1) % 3);
      const u = vertOf[cu] as number;
      const v = vertOf[cv] as number;
      let border = true;
      for (let i = start[u] as number; i < (start[u + 1] as number); i++) {
        const other = list[i] as number;
        const ot = Math.floor(other / 3);
        if (ot === t) continue;
        for (let m = 0; m < 3; m++) if (vertOf[ot * 3 + m] === v) {
          border = !samePaint(cu, other) || !samePaint(cv, ot * 3 + m);
          break;
        }
        if (!border) break;
      }
      if (!border) continue;
      const ex = (P[v * 3] as number) - (P[u * 3] as number);
      const ey = (P[v * 3 + 1] as number) - (P[u * 3 + 1] as number);
      const ez = (P[v * 3 + 2] as number) - (P[u * 3 + 2] as number);
      let wx = ey * nz - ez * ny;
      let wy = ez * nx - ex * nz;
      let wz = ex * ny - ey * nx;
      const wl = Math.sqrt(wx * wx + wy * wy + wz * wz);
      if (wl < 1e-9) continue;
      wx /= wl;
      wy /= wl;
      wz /= wl;
      const wd = -(wx * (P[u * 3] as number) + wy * (P[u * 3 + 1] as number) + wz * (P[u * 3 + 2] as number));
      addPlane(u, wx, wy, wz, wd, BORDER);
      addPlane(v, wx, wy, wz, wd, BORDER);
    }
    if ((t & 63) === 63) yield;
  }

  // ── collapse passes with a growing error limit ────────────────────────────────────────────────────────────
  /** Source corner whose normal / colour a triangle corner shows. */
  const look = new Int32Array(corners);
  for (let c = 0; c < corners; c++) look[c] = c;
  const locked = new Uint8Array(verts);

  /** May vertex u move to v? */
  const allowed = (u: number, v: number): boolean => {
    for (let i = start[u] as number; i < (start[u + 1] as number); i++) {
      const c = list[i] as number;
      const t = Math.floor(c / 3);
      if (!alive[t]) continue;
      const k = c - t * 3;
      const p = vertOf[t * 3 + ((k + 1) % 3)] as number;
      const q = vertOf[t * 3 + ((k + 2) % 3)] as number;
      if (p === v || q === v) continue;
      faceNormal(u, p, q);
      const ox = n[0] as number;
      const oy = n[1] as number;
      const oz = n[2] as number;
      const area = faceNormal(v, p, q);
      if (area < 1e-9 || ox * (n[0] as number) + oy * (n[1] as number) + oz * (n[2] as number) < FLIP) return false;
    }
    return true;
  };
  const collapse = (u: number, v: number): void => {
    for (let i = start[u] as number; i < (start[u + 1] as number); i++) {
      const c = list[i] as number;
      const t = Math.floor(c / 3);
      if (!alive[t]) continue;
      let dies = false;
      for (let k = 0; k < 3; k++) {
        const w = vertOf[t * 3 + k] as number;
        locked[w] = 1;
        if (w === v) dies = true;
      }
      if (dies) {
        alive[t] = 0;
        count--;
        continue;
      }
      // show the paint and shading of the corner that already sits there, if one fits
      const from = look[c] as number;
      let best = -1;
      let bestDot = 0.5;
      for (let j = start[v] as number; j < (start[v + 1] as number); j++) {
        const cand = look[list[j] as number] as number;
        const dot = (nrm[from * 3] as number) * (nrm[cand * 3] as number) + (nrm[from * 3 + 1] as number) * (nrm[cand * 3 + 1] as number) + (nrm[from * 3 + 2] as number) * (nrm[cand * 3 + 2] as number);
        if (dot > bestDot && samePaint(from, cand)) {
          bestDot = dot;
          best = cand;
        }
      }
      if (best >= 0) look[c] = best;
      vertOf[c] = v;
    }
    for (let k = 0; k < 10; k++) Q[v * 10 + k]! += Q[u * 10 + k] as number;
    locked[u] = 1;
    locked[v] = 1;
  };

  function* reduce(maxError: number, target: number): Steps {
    for (let pass = 0; pass < PASSES && count > target; pass++) {
      const max = maxError * maxError * Math.pow((pass + 1) / PASSES, 3);
      buildAdjacency();
      locked.fill(0);
      yield;
      for (let t = 0; t < tris && count > target; t++) {
        if ((t & 63) === 63) yield;
        if (!alive[t]) continue;
        for (let k = 0; k < 3; k++) {
          const u = vertOf[t * 3 + k] as number;
          const v = vertOf[t * 3 + ((k + 1) % 3)] as number;
          if (locked[u] || locked[v]) continue;
          const toV = errorAt(u, v, v);
          const toU = errorAt(u, v, u);
          if (Math.min(toU, toV) > max) continue;
          if (toV <= toU && allowed(u, v)) collapse(u, v);
          else if (toU <= max && allowed(v, u)) collapse(v, u);
          else if (toU < toV && toV <= max && allowed(u, v)) collapse(u, v);
          else continue;
          break;
        }
      }
    }
  }

  // ── indexed result ────────────────────────────────────────────────────────────────────────────────────────
  const shown = new Map<number, number>();
  const pick: number[] = [];
  const index: number[] = [];
  function* emit(): Steps {
    for (let t = 0; t < tris; t++) {
      if (!alive[t]) continue;
      for (let k = 0; k < 3; k++) {
        const c = t * 3 + k;
        const key = (vertOf[c] as number) * corners + (look[c] as number);
        let i = shown.get(key);
        if (i === undefined) {
          i = pick.length / 2;
          shown.set(key, i);
          pick.push(vertOf[c] as number, look[c] as number);
        }
        index.push(i);
      }
      if ((t & 255) === 255) yield;
    }
  }

  yield* reduce(o.maxError, Math.floor(before * o.ratio));
  if (count > before * 0.9) return null;
  yield* emit();
  const body = index.length;
  if (o.shadowError > 0) {
    yield* reduce(o.shadowError, Math.floor(before * o.shadowRatio));
    yield* emit();
  }
  const m = pick.length / 2;
  if (m > 65535) return null;
  const oPos = new Float32Array(m * 3);
  const oNrm = new Float32Array(m * 3);
  const oCol = new Float32Array(m * 3);
  const oFx = new Float32Array(m * 4);
  const oSkin = new Uint8Array(m * 4);
  for (let i = 0; i < m; i++) {
    const at = rep[pick[i * 2] as number] as number;
    const from = pick[i * 2 + 1] as number;
    for (let k = 0; k < 3; k++) {
      oPos[i * 3 + k] = pos[at * 3 + k] as number;
      oNrm[i * 3 + k] = nrm[from * 3 + k] as number;
      oCol[i * 3 + k] = col[from * 3 + k] as number;
    }
    for (let k = 0; k < 4; k++) {
      oFx[i * 4 + k] = fx[from * 4 + k] as number;
      oSkin[i * 4 + k] = skin[at * 4 + k] as number;
    }
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(oPos, 3));
  out.setAttribute('normal', new BufferAttribute(oNrm, 3));
  out.setAttribute('color', new BufferAttribute(oCol, 3));
  out.setAttribute('aFx', new BufferAttribute(oFx, 4));
  out.setAttribute('skinIndex', new BufferAttribute(oSkin, 4));
  out.setIndex(new BufferAttribute(new Uint16Array(index), 1));
  out.setDrawRange(0, body);
  if (index.length > body) out.userData.shadow = { start: body, count: index.length - body, body } satisfies ShadowRange;
  out.boundingSphere = source.boundingSphere;
  return out;
}

interface ShadowRange {
  start: number;
  count: number;
  /** Indices of the visible figure (from 0). */
  body: number;
}

/** Hooks around the shadow map draw of a mesh: crowd geometries show their coarse range there. */
export function drawShadowRange(mesh: Object3D): void {
  mesh.onBeforeShadow = beforeShadow;
  mesh.onAfterShadow = afterShadow;
}
const beforeShadow: Object3D['onBeforeShadow'] = (_r, _o, _c, _s, geometry) => {
  const range = geometry.userData.shadow as ShadowRange | undefined;
  if (range) geometry.setDrawRange(range.start, range.count);
};
const afterShadow: Object3D['onAfterShadow'] = (_r, _o, _c, _s, geometry) => {
  const range = geometry.userData.shadow as ShadowRange | undefined;
  if (range) geometry.setDrawRange(0, range.body);
};

interface LodSource {
  readonly geometry: BufferGeometry;
  readonly triangles: number;
  readonly scale: number;
}

/** Enemies on screen from which the crowd geometry is used, and below which full detail returns. */
export const CROWD_ON = 12;
export const CROWD_OFF = 9;

/** Crowd geometries by template geometry, built ahead of time or in small bites between frames. */
export class ActorLods {
  /** Many enemies in view (with hysteresis, see count()). */
  crowd = false;
  /** Small detail everywhere, whatever the numbers ('low' preset). */
  always = false;
  private readonly ready = new Map<BufferGeometry, BufferGeometry | null>();
  private readonly queue: LodSource[] = [];
  private job: Steps | null = null;

  /** Tell how many enemies the frame shows. */
  count(enemies: number): void {
    if (enemies >= CROWD_ON) this.crowd = true;
    else if (enemies < CROWD_OFF) this.crowd = false;
  }

  /** Remember a template; its copy is built by build() or tick(). */
  want(t: LodSource): void {
    if (this.ready.has(t.geometry) || t.triangles < MIN_TRIANGLES) return;
    this.ready.set(t.geometry, null);
    this.queue.push(t);
  }

  /** Crowd version of a template geometry, or the geometry itself. */
  pick(full: BufferGeometry): BufferGeometry {
    return this.crowd || this.always ? (this.ready.get(full) ?? full) : full;
  }

  /** Build everything that is waiting (loading screen). */
  *build(): Steps {
    while (this.queue.length > 0) {
      const t = this.queue.shift()!;
      const k = Math.max(0.05, t.scale);
      const geo = yield* simplifySteps(t.geometry, { maxError: PLAY_ERROR / k, ratio: RATIO, shadowError: SHADOW_ERROR / k, shadowRatio: SHADOW_RATIO });
      if (geo) this.ready.set(t.geometry, geo);
      yield;
    }
  }

  /** A little work between two frames, for figures that turn up unannounced. */
  tick(budgetMs: number): void {
    if (!this.job) {
      if (this.queue.length === 0) return;
      this.job = this.build();
    }
    const end = performance.now() + budgetMs;
    while (performance.now() < end) {
      if (this.job.next().done) {
        this.job = null;
        return;
      }
    }
  }

  dispose(): void {
    for (const g of this.ready.values()) g?.dispose();
    this.ready.clear();
    this.queue.length = 0;
    this.job = null;
  }
}
