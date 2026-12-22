/**
 * The three arenas and what their phases do to them. Light comes from moods.ts; here stand the things that wake up.
 *
 *   grab      sealed gate with the relief of an open ledger, bolt slits at the lanes; phase II: its wheels turn
 *   lesesaal  fallen ceiling, sheets hanging in the air; phase II: the torch lane burns
 *   rotunde   phase II: the sand slides off a dome of glass; phase III: the floor becomes a vortex, six pieces of the
 *             old parquet stay calm
 */
import { Group, Mesh } from 'three';
import type { BufferGeometry } from 'three';
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import type { LightSource } from '../../../lighting/rig';
import { radial } from '../../../models/compose';
import { getPropMaterial } from '../../../models/material';
import type { EnvContext } from '../../environment';
import type { ChunkedMesh } from '../../ink/chunks';
import { propVisuals, registerPropVisual } from '../../props';
import { pair, sheet } from '../shared/build';
import { coping, panel, plane } from '../versunkenes_reich/stone';
import { VW } from './palette';
import type { VwArena } from './palette';
import { B, atRot, drift, gear, hash, stone } from './pieces';
import { brazier, flameTongues } from './props';
import type { P } from './pieces';
import type { Skin } from './skin';
import { placeBay } from './walls';

const A = { gate: 'vwa_gate', gateGear: 'vwa_gate_gear', slit: 'vwa_slit', ring: 'vwa_key_ring', basin: 'vwa_basin', flames: 'vwa_flames', rubble: 'vwa_rubble', papers: 'vwa_papers', isle: 'vwa_isle', plate: 'vwa_trap_plate', signal: 'vwa_signal' } as const;

/** Gate of the tomb, 6 m wide: an open ledger in stone relief, its lines empty, seven bolts across it. */
function gate(): P[] {
  const page = (s: number): P[] => atRot([
    { shape: 'loft', bone: B, path: [[0.04, 0, 0, 0.05, 1.12], [0.7, 0, 0.14, 0.06, 1.12], [1.36, 0, 0.02, 0.04, 1.08]], side: [0, 1, 0], sides: 6, power: 6, subdiv: 1, color: VW.stoneLight, mat: 'stone' },
    ...[0.76, 0.52, 0.28, 0.04, -0.2, -0.44, -0.68].map((y, i): P => ({ shape: 'loft', bone: B, path: [[0.22, y, 0.13, 0.014], [0.7, y, 0.205, 0.016], [1.18 - (i === 6 ? 0.4 : 0), y, 0.125, 0.012]], sides: 4, subdiv: 1, color: VW.brassDark, mat: 'metal' })),
  ], [0, 1.72, 0.34], [0, 0, 0]).map((p) => (s > 0 ? p : ({ ...pair(p)[1] } as P)));
  return [
    panel({ w: 6, y1: 3.5, seed: 5, course: 0.5, bond: 1.0, color: VW.stone, z: 0.12, holes: [[-1.9, 0, 1.9, 3.1]] }),
    plane(3.6, 0, 3.2, 0.1, VW.stoneDark),
    ...pair(stone([0.7, 3.5, 0.7], [2.2, 1.75, 0.24], 3, { color: VW.stoneLight, round: 0.1, taper: 0.92 })),
    ...pair(stone([0.9, 0.3, 0.9], [2.2, 3.6, 0.24], 7, { color: VW.stoneLight, round: 0.25 })),
    coping(5.4, 3.3, 0.2, 0.42, 0.9, VW.stoneLight), coping(5.2, 3.72, 0.16, 0.12, 0.96, VW.gold, 'metal'),
    ...page(1), ...page(-1),
    { shape: 'loft', bone: B, path: [[0, 0.52, 0.36, 0.07], [0, 2.92, 0.36, 0.07]], sides: 6, subdiv: 0, color: VW.brass, mat: 'metal' },
    // bolts driven into the frame
    ...[0.35, 3.0].flatMap((y): P[] => [{ shape: 'cyl', bone: B, r: 0.09, h: 3.5, sides: 8, pos: [0, y, 0.42], rot: [0, 0, 90], color: VW.brassLight, mat: 'metal' }, ...pair({ shape: 'rbox', bone: B, segs: 0, size: [0.36, 0.4, 0.3], round: 0.3, pos: [1.5, y, 0.42], color: VW.brass, mat: 'metal', smooth: 20 })]),
    // key hole over the spine: turquoise behind it
    { shape: 'cyl', bone: B, r: 0.34, h: 0.12, sides: 20, pos: [0, 1.72, 0.52], rot: [90, 0, 0], color: VW.gold, mat: 'metal' },
    { shape: 'cyl', bone: B, r: 0.1, h: 0.05, sides: 12, pos: [0, 1.8, 0.6], rot: [90, 0, 0], color: VW.teal, emissive: 0.9 },
    { shape: 'extrude', bone: B, outline: [[-0.05, 0], [0.05, 0], [0.1, -0.26], [-0.1, -0.26]], depth: 0.05, pos: [0, 1.78, 0.6], color: VW.teal, emissive: 0.9, smooth: 0 },
    drift(-1.4, 0.8, 1.4, 0.7, 0.5, 3), drift(1.6, 0.7, 1.2, 0.6, 0.36, 5),
  ];
}
function slit(): P[] {
  return [stone([0.9, 1.3, 0.3], [0, 0.95, 0.06], 3, { color: VW.stoneLight, round: 0.15 }), plane(0.16, 0.5, 1.4, 0.23, VW.black, 'cloth'), ...[0.66, 0.95, 1.24].map((y): P => ({ shape: 'box', bone: B, size: [0.4, 0.05, 0.05], pos: [0, y, 0.24], color: VW.brass, mat: 'metal' })), { shape: 'cyl', bone: B, r: 0.1, h: 0.05, sides: 10, pos: [0, 1.48, 0.23], rot: [90, 0, 0], color: VW.teal, emissive: 0.7 }];
}
/** Brass inlay around a key plate: a dial of wards. */
function keyRing(): P[] {
  return [
    { shape: 'torus', bone: B, r: 1.36, tube: 0.05, segs: 36, sides: 4, pos: [0, 0.01, 0], scale: [1, 0.5, 1], color: VW.brassLight, mat: 'metal' },
    { shape: 'torus', bone: B, r: 1.02, tube: 0.035, segs: 30, sides: 4, pos: [0, 0.01, 0], scale: [1, 0.5, 1], color: VW.gold, mat: 'metal' },
    ...radial({ shape: 'box', bone: B, size: [0.09, 0.03, 0.24], color: VW.brass, mat: 'metal' } as P, 12, 1.19, { y: 0.015 }),
    ...radial({ shape: 'extrude', bone: B, outline: [[-0.09, 0], [0.09, 0], [0.09, 0.3], [0.03, 0.3], [0.03, 0.16], [-0.03, 0.16], [-0.03, 0.3], [-0.09, 0.3]], depth: 0.03, rot: [90, 0, 0], color: VW.gold, mat: 'metal', smooth: 0 } as P, 4, 1.42, { y: 0.015 }),
  ];
}
/** Cone of masonry and roof beams that came down with the ceiling. */
function rubble(v: number): P[] {
  const out: P[] = [drift(0, 0, 1.5, 1.1, 0.5, v + 3, VW.sandDark)];
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + v;
    const d = 1.4 * Math.sqrt((i + 0.4) / 11);
    const s = 0.3 + hash(v * 9 + i) * 0.34;
    out.push(stone([s * 1.5, s * 0.8, s], [Math.cos(a) * d, 0.62 - d * 0.36, Math.sin(a) * d * 0.8], v * 13 + i, { color: i % 3 === 0 ? VW.stoneLight : i % 3 === 1 ? VW.stone : VW.stoneMid, rot: [(hash(i + v) - 0.5) * 50, hash(i * 3) * 180, (hash(i * 5 + v) - 0.5) * 44] }));
  }
  for (const s of [0, 1]) out.push({ shape: 'loft', bone: B, path: [[-1.5 + s * 0.5, 0.06, 0.6 - s * 1.3, 0.13], [0.1, 0.6 + s * 0.2, 0, 0.12], [1.6 - s * 0.7, 1.2 - s * 0.3, -0.5 + s * 1.0, 0.1]], sides: 6, power: 4, subdiv: 0, capStart: 'flat', capEnd: 'flat', color: VW.wood, mat: 'wood' });
  return out;
}
function papers(v: number): P[] {
  const out: P[] = [];
  for (let i = 0; i < 9; i++) {
    const x = (hash(v * 7 + i) - 0.5) * 3;
    const y = 0.5 + hash(v * 3 + i * 5) * 2.4;
    const z = (hash(v + i * 9) - 0.5) * 2;
    const a = hash(i * 3 + v) * 6.28;
    out.push(sheet((u, w) => [x + Math.cos(a) * (u - 0.5) * 0.28, y + (w - 0.5) * 0.12 + Math.sin(u * 5) * 0.05, z + Math.sin(a) * (u - 0.5) * 0.28 + (w - 0.5) * 0.36], 2, 2, VW.paper));
  }
  return out;
}
/** Piece of the reading room's parquet, 6.6 m across: the only ground that remembers it is ground. */
function isle(): P[] {
  const out: P[] = [
    { shape: 'cyl', bone: B, r: 3.2, r2: 3.28, h: 0.34, sides: 40, pos: [0, -0.12, 0], color: VW.stoneDark, mat: 'stone', smooth: 20 },
    { shape: 'torus', bone: B, r: 3.18, tube: 0.07, segs: 44, sides: 4, pos: [0, 0.05, 0], color: VW.brassLight, mat: 'metal' },
    { shape: 'torus', bone: B, r: 1.1, tube: 0.045, segs: 26, sides: 4, pos: [0, 0.055, 0], scale: [1, 0.5, 1], color: VW.gold, mat: 'metal' },
    { shape: 'cyl', bone: B, r: 1.04, h: 0.03, sides: 26, pos: [0, 0.055, 0], color: VW.stoneLight, mat: 'stone' },
  ];
  // herring bone in three tones, clipped to the disc
  for (let i = -7; i <= 7; i++) for (let k = -7; k <= 7; k++) {
    const x = (i + k) * 0.36;
    const z = (i - k) * 0.36;
    const r = Math.hypot(x, z);
    if (r > 2.95 || r < 1.2) continue;
    out.push({ shape: 'box', bone: B, size: [0.23, 0.02, 0.7], pos: [x, 0.055, z], rot: [0, (i + k) % 2 === 0 ? 45 : -45, 0], color: hash(i * 9 + k) < 0.5 ? VW.woodLight : VW.stoneMid, shade: 0.86 + hash(i * 3 + k * 7) * 0.32, mat: 'wood' });
  }
  return out;
}
const trapPlate = (): P[] => [
  stone([1.5, 0.05, 1.5], [0, 0.0, 0], 3, { color: VW.stoneMid, round: 0.5 }),
  { shape: 'torus', bone: B, r: 0.55, tube: 0.022, segs: 24, sides: 3, pos: [0, 0.026, 0], scale: [1, 0.5, 1], color: VW.brass, mat: 'metal' },
  ...pair({ shape: 'box', bone: B, size: [0.02, 0.012, 1.4], pos: [0.7, 0.028, 0], color: VW.teal, emissive: 0.3 }),
  { shape: 'extrude', bone: B, outline: [[-0.16, 0], [0, -0.2], [0.16, 0], [0, 0.2]], depth: 0.014, pos: [0, 0.03, 0], rot: [90, 0, 0], color: VW.teal, emissive: 0.32, smooth: 0 },
];
const signal = (): P[] => [
  { shape: 'torus', bone: B, r: 0.62, tube: 0.05, segs: 26, sides: 4, pos: [0, 0.06, 0], scale: [1, 0.5, 1], color: VW.teal, emissive: 1 },
  { shape: 'extrude', bone: B, outline: [[-0.2, 0], [0, -0.25], [0.2, 0], [0, 0.25]], depth: 0.02, pos: [0, 0.06, 0], rot: [90, 0, 0], color: VW.teal, emissive: 1, smooth: 0 },
];

let done = false;
export function registerArenaProps(): void {
  if (done) return;
  done = true;
  const reg = (id: string, parts: (v: number) => P[], variants = 1): void => registerPropVisual(id, { variants, castShadow: false, height: 1, parts });
  reg(A.gate, gate);
  reg(A.gateGear, () => gear(0.95, 20, 0.1, [0, 0, 0], [90, 0, 0], { spokes: 6, color: VW.brassLight }));
  reg(A.slit, slit);
  reg(A.ring, keyRing);
  reg(A.basin, () => brazier(false));
  reg(A.flames, () => flameTongues(0.86, 0.26, 0.86));
  reg(A.rubble, rubble, 3);
  reg(A.papers, papers, 2);
  reg(A.isle, isle);
  reg(A.plate, trapPlate);
  reg(A.signal, signal);
}

/** One movable piece of scenery. */
export function solo(id: string, group: Group, x: number, y: number, z: number, scale = 1): Mesh | null {
  const geo: BufferGeometry | null = propVisuals.geometry(id, 0);
  if (!geo) return null;
  const m = new Mesh(geo, getPropMaterial());
  m.position.set(x, y, z);
  m.scale.setScalar(scale);
  m.receiveShadow = true;
  m.name = id;
  group.add(m);
  return m;
}

/** Floor plates of the hidden traps and the signals that light up before a trap or a rail moves. */
export class Signals {
  private readonly items = new Map<number, Mesh>();
  private readonly list: { m: Mesh; t: number }[] = [];
  constructor(l: RoomLayout, group: Group) {
    for (const hz of l.hazards) {
      if (!/^hz_(hidden_trap|shifting_room)/.test(hz.def)) continue;
      const m = solo(A.signal, group, hz.x, 0, hz.y, 1);
      if (!m) continue;
      m.visible = false;
      this.items.set(hz.id, m);
      this.list.push({ m, t: 0 });
    }
  }
  static plates(out: ChunkedMesh, l: RoomLayout): void {
    for (const hz of l.hazards) if (/^hz_hidden_trap/.test(hz.def)) placeBay(out, A.plate, 0, hz.x, 0, hz.y, 0, 1);
  }
  handle(id: number, state: 'warn' | 'on' | 'off', dur: number): void {
    const m = this.items.get(id);
    if (!m) return;
    for (const s of this.list) if (s.m === m) s.t = state === 'warn' ? Math.max(0.4, dur) : 0;
  }
  update(dt: number): void {
    for (const s of this.list) {
      if (s.t > 0) s.t -= dt;
      s.m.visible = s.t > 0 && Math.sin(s.t * 22) > -0.35;
    }
  }
}

/** First open cell from the north in a column. */
function northWall(l: RoomLayout, x: number): number {
  for (let y = 0; y < l.h; y++) if (l.tiles[y * l.w + Math.floor(x)] !== Tile.Wall) return y;
  return 2;
}

export class Arena {
  readonly group = new Group();
  private readonly wheels: Mesh[] = [];
  private readonly flames: Mesh[] = [];
  private readonly isles: Mesh[] = [];
  private readonly lamps: LightSource[] = [];
  private speed = 0.12;
  private speedTo = 0.12;
  private fire = 0;
  private fireTo = 0;
  private domeTo = 0;
  private vortexTo = 0;
  constructor(private readonly kind: Exclude<VwArena, null>, private readonly l: RoomLayout, private readonly ctx: EnvContext, private readonly skin: Skin) {
    this.group.name = 'vw.arena';
    const c = l.tags.center ?? { x: l.w / 2, y: l.h / 2 };
    if (kind === 'grab') {
      const y = northWall(l, l.tags.seal?.x ?? c.x);
      for (const s of [-1, 1]) {
        const m = solo(A.gateGear, this.group, (l.tags.seal?.x ?? c.x) + s * 2.55, 2.0, y + 0.62, 1);
        if (m) this.wheels.push(m);
      }
    } else if (kind === 'lesesaal') {
      for (let i = 1; i <= 5; i++) {
        const t = l.tags['torch' + i];
        if (!t) continue;
        const m = solo(A.flames, this.group, t.x + 1.7, 0, t.y, 1.15);
        if (m) {
          m.visible = false;
          this.flames.push(m);
        }
        if (i % 2 === 1) {
          const s = ctx.lights.acquireLight();
          if (s) {
            s.x = t.x + 1.7;
            s.y = t.y;
            s.z = 1.3;
            s.color.setHex(0xff8a44);
            s.intensity = 0;
            s.radius = 8;
            s.flicker = 0.3;
            s.priority = 1.2;
            this.lamps.push(s);
          }
        }
      }
    } else {
      skin.dome.set(c.x, c.y, 0, 0);
      skin.vortex.set(c.x, c.y, 0, 18.4);
      for (let i = 1; i <= 6; i++) {
        const t = l.tags['island' + i];
        if (!t) continue;
        skin.isles[i - 1]?.set(t.x, t.y, 0, 0);
        const m = solo(A.isle, this.group, t.x, -0.5, t.y, 1);
        if (m) {
          m.rotation.y = i * 1.05;
          m.visible = false;
          this.isles.push(m);
        }
      }
    }
  }
  /** Layout props this arena draws itself. */
  static replaces(kind: VwArena, l: RoomLayout, def: string, x: number, y: number): boolean {
    if (kind !== 'lesesaal' || def !== 'vw_brazier') return false;
    for (let i = 1; i <= 5; i++) {
      const t = l.tags['torch' + i];
      if (t && Math.hypot(t.x + 1.7 - x, t.y - y) < 1) return true;
    }
    return false;
  }
  build(out: ChunkedMesh): void {
    const { l } = this;
    if (this.kind === 'grab') {
      const sx = l.tags.seal?.x ?? l.w / 2;
      placeBay(out, A.gate, 0, sx, 0, northWall(l, sx) + 0.02, 0, 1, 1, true);
      for (const k of ['key1', 'key2']) {
        const t = l.tags[k];
        if (t) placeBay(out, A.ring, 0, t.x, 0, t.y, 0, 1);
      }
      for (let i = 1; i <= 4; i++) {
        const t = l.tags['lane' + i];
        if (!t) continue;
        const row = Math.floor(t.y);
        for (const s of [1, -1]) {
          let x = s > 0 ? 0 : l.w - 1;
          while (x > 0 - 1 && x < l.w && l.tiles[row * l.w + x] === Tile.Wall) x += s;
          placeBay(out, A.slit, 0, s > 0 ? x - 0.02 : x + 1.02, 0, t.y, s > 0 ? Math.PI / 2 : -Math.PI / 2, 1, 1, true);
        }
      }
    } else if (this.kind === 'lesesaal') {
      for (let i = 1; i <= 5; i++) {
        const t = l.tags['torch' + i];
        if (t) placeBay(out, A.basin, 0, t.x + 1.7, 0, t.y, 0, 1.15);
      }
      // the ceiling lies where the niches caved in, along the northern and western wall
      let n = 0;
      for (let y = 1; y < l.h - 6 && n < 6; y++) for (let x = 2; x < l.w - 2 && n < 6; x++) {
        const i = y * l.w + x;
        if (l.tiles[i] !== Tile.Wall || l.tiles[i + l.w] === Tile.Wall || hash(i * 7 + l.seed) > 0.12) continue;
        placeBay(out, A.rubble, n, x + 0.5, -0.05, y + 0.95, hash(i) * 6.28, 0.95);
        placeBay(out, A.papers, n, x + 0.5, 0.4, y + 2.2, hash(i) * 6.28, 1);
        n++;
      }
    }
  }
  handleEnv(change: string): void {
    switch (change) {
      case 'vw_gw_p1_sealed':
        this.speedTo = 0.12;
        break;
      case 'vw_gw_p2_walls':
        this.speedTo = 1.5;
        break;
      case 'vw_sm_p1_brood':
        this.fireTo = 0;
        break;
      case 'vw_sm_p2_torches':
        this.fireTo = 1;
        break;
      case 'vw_sv_p1_buried':
      case 'reset':
        this.domeTo = this.vortexTo = this.fireTo = 0;
        this.speedTo = 0.12;
        break;
      case 'vw_sv_p2_archive':
        this.domeTo = 6.2;
        this.vortexTo = 0;
        break;
      case 'vw_sv_p3_maelstrom':
        this.domeTo = 0;
        this.vortexTo = 1;
        break;
      default:
        break;
    }
  }
  update(dt: number, time: number): void {
    const e = 1 - Math.exp(-Math.min(0.1, dt) * 1.1);
    this.speed += (this.speedTo - this.speed) * e;
    for (let i = 0; i < this.wheels.length; i++) (this.wheels[i] as Mesh).rotation.z += (i % 2 === 0 ? 1 : -1) * this.speed * dt;
    if (this.fire !== this.fireTo) this.fire = this.fireTo > this.fire ? Math.min(1, this.fire + dt * 0.7) : Math.max(0, this.fire - dt);
    for (let i = 0; i < this.flames.length; i++) {
      const m = this.flames[i] as Mesh;
      const k = Math.max(0, Math.min(1, this.fire * 2.2 - i * 0.28));
      m.visible = k > 0.02;
      // flames are ink too: they jump from drawing to drawing
      const f = Math.floor(time * 9 + i * 1.7);
      m.scale.set(1.15, 1.15 * k * (0.86 + hash(f) * 0.32), 1.15);
      m.rotation.y = hash(f * 3) * 0.7;
    }
    for (const s of this.lamps) s.intensity = this.fire * 1.5;
    if (this.kind !== 'rotunde') return;
    const { dome, vortex, isles } = this.skin;
    dome.z += (this.domeTo - dome.z) * e;
    vortex.z += (this.vortexTo - vortex.z) * e;
    for (let i = 0; i < this.isles.length; i++) {
      const m = this.isles[i] as Mesh;
      m.visible = vortex.z > 0.05;
      m.position.y = -0.4 * (1 - Math.min(1, vortex.z * 1.15)) + 0.012;
      const v = isles[i];
      if (v) v.w = vortex.z;
    }
  }
  dispose(): void {
    for (const s of this.lamps) this.ctx.lights.releaseLight(s);
    this.group.clear();
  }
}
