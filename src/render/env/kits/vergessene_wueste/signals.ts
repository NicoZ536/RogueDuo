/**
 * Hidden traps and rails of the archive. A trap that is armed glimmers: turquoise wards on its plate. Before it goes
 * off its signal flashes, while it works the plate is pressed down and dark (a trapdoor takes it along). When the
 * lever of the room holds the traps down, the wards go out and a brass bolt lies across every plate; when they wake,
 * the bolts snap back. The rail of a shelf flashes before it moves and stays lit while it does.
 */
import { Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { DB } from '../../../../data/registry';
import type { RoomLayout } from '../../../../sim/api';
import { getInstancedPropMaterial, getPropMaterial } from '../../../models/material';
import { propVisuals, registerPropVisual } from '../../props';
import { pair } from '../shared/build';
import { VW } from './palette';
import { B, stone } from './pieces';
import type { P } from './pieces';

const ID = { plate: 'vwa_trap_plate', ward: 'vwa_trap_ward', bolt: 'vwa_trap_bolt', signal: 'vwa_signal' } as const;

const plate = (): P[] => [
  stone([1.5, 0.05, 1.5], [0, 0.0, 0], 3, { color: VW.stoneMid, round: 0.5 }),
  { shape: 'torus', bone: B, r: 0.55, tube: 0.022, segs: 24, sides: 3, pos: [0, 0.026, 0], scale: [1, 0.5, 1], color: VW.brass, mat: 'metal' },
];
/** Lit part of an armed plate. */
const ward = (): P[] => [
  ...pair({ shape: 'box', bone: B, size: [0.03, 0.012, 1.4], pos: [0.7, 0.028, 0], color: VW.teal, emissive: 0.45 }),
  { shape: 'extrude', bone: B, outline: [[-0.16, 0], [0, -0.2], [0.16, 0], [0, 0.2]], depth: 0.014, pos: [0, 0.03, 0], rot: [90, 0, 0], color: VW.teal, emissive: 0.45, smooth: 0 },
];
/** Bolt over a sleeping plate, in two staples. */
const bolt = (): P[] => [
  { shape: 'rbox', bone: B, segs: 0, size: [1.62, 0.09, 0.2], round: 0.3, pos: [0, 0.075, 0], color: VW.brassLight, mat: 'metal', smooth: 20 },
  ...pair({ shape: 'rbox', bone: B, segs: 0, size: [0.13, 0.15, 0.42], round: 0.3, pos: [0.52, 0.075, 0], color: VW.brass, mat: 'metal', smooth: 20 }),
  { shape: 'cyl', bone: B, r: 0.17, h: 0.1, sides: 14, pos: [0, 0.1, 0], color: VW.brass, mat: 'metal' },
];
const signal = (): P[] => [
  { shape: 'torus', bone: B, r: 0.62, tube: 0.05, segs: 26, sides: 4, pos: [0, 0.06, 0], scale: [1, 0.5, 1], color: VW.teal, emissive: 1 },
  { shape: 'extrude', bone: B, outline: [[-0.2, 0], [0, -0.25], [0.2, 0], [0, 0.25]], depth: 0.02, pos: [0, 0.06, 0], rot: [90, 0, 0], color: VW.teal, emissive: 1, smooth: 0 },
];

let done = false;
export function registerSignalProps(): void {
  if (done) return;
  done = true;
  for (const [id, parts] of [[ID.plate, plate], [ID.ward, ward], [ID.bolt, bolt], [ID.signal, signal]] as const) registerPropVisual(id, { variants: 1, castShadow: false, height: 1, parts });
}

interface Trap {
  id: number;
  x: number;
  y: number;
  /** A trapdoor: there is no plate left while it stands open. */
  door: boolean;
  works: boolean;
  /** 0 up .. 1 pressed down, follows `works`. */
  down: number;
}
interface Flash {
  id: number;
  m: Mesh;
  /** Seconds it still flashes / stays lit. */
  t: number;
  lit: number;
  rail: boolean;
}

const M = new Matrix4();
const P0 = new Vector3();
const S0 = new Vector3();
const Q0 = new Quaternion();
const Q45 = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 4);
/** Seconds a bolt takes to slide over its plate. */
const SLIDE = 0.35;

export class Signals {
  readonly traps: Trap[] = [];
  private readonly flashes: Flash[] = [];
  private readonly plates: InstancedMesh | null = null;
  private readonly wards: InstancedMesh | null = null;
  private readonly bolts: InstancedMesh | null = null;
  private asleep = false;
  /** 0 awake .. 1 bolted. */
  private nap = 0;

  constructor(l: RoomLayout, group: Group) {
    for (const hz of l.hazards) {
      const script = DB.hazards.find(hz.def)?.script;
      const trap = script === 'vw_hidden_trap';
      if (!trap && script !== 'vw_shifting_room') continue;
      if (trap) this.traps.push({ id: hz.id, x: hz.x, y: hz.y, door: (DB.hazards.find(hz.def)?.params.openTime ?? 0) > 0, works: false, down: 0 });
      const geo = propVisuals.geometry(ID.signal, 0);
      if (!geo) continue;
      const m = new Mesh(geo, getPropMaterial());
      m.position.set(hz.x, 0, hz.y);
      m.name = ID.signal;
      m.visible = false;
      group.add(m);
      this.flashes.push({ id: hz.id, m, t: 0, lit: 0, rail: !trap });
    }
    if (this.traps.length === 0) return;
    this.plates = this.batch(ID.plate, group);
    this.wards = this.batch(ID.ward, group);
    this.bolts = this.batch(ID.bolt, group);
    this.pose();
  }
  private batch(id: string, group: Group): InstancedMesh | null {
    const geo = propVisuals.geometry(id, 0);
    if (!geo) return null;
    const m = new InstancedMesh(geo, getInstancedPropMaterial(), this.traps.length);
    m.name = id;
    m.frustumCulled = false;
    m.receiveShadow = true;
    group.add(m);
    return m;
  }

  get sleeping(): boolean {
    return this.asleep;
  }
  /** The lever of the room holds the traps down (or lets go). */
  sleep(on: boolean): void {
    this.asleep = on;
  }

  handle(id: number, state: 'warn' | 'on' | 'off', dur: number): void {
    for (const s of this.flashes) {
      if (s.id !== id) continue;
      s.t = state === 'warn' ? Math.max(0.4, dur) : 0;
      s.lit = s.rail && state === 'on' ? Math.max(0.4, dur) : 0;
    }
    for (const t of this.traps) if (t.id === id) t.works = state === 'on';
  }

  private pose(): void {
    const { plates, wards, bolts, nap } = this;
    if (!plates || !wards || !bolts) return;
    const e = nap * nap * (3 - 2 * nap);
    for (let i = 0; i < this.traps.length; i++) {
      const t = this.traps[i] as Trap;
      const there = t.door ? 1 - t.down : 1;
      plates.setMatrixAt(i, M.compose(P0.set(t.x, -0.03 * t.down, t.y), Q0, S0.setScalar(there)));
      const w = (1 - e) * (1 - t.down);
      wards.setMatrixAt(i, M.compose(P0.set(t.x, 0, t.y), Q0, S0.set(w > 0.02 ? 1 : 0, 1, w)));
      const b = e * there;
      bolts.setMatrixAt(i, M.compose(P0.set(t.x - (1 - b) * 0.8, 0, t.y - (1 - b) * -0.8), Q45, S0.set(b, b > 0.02 ? 1 : 0, b > 0.02 ? 1 : 0)));
    }
    plates.instanceMatrix.needsUpdate = true;
    wards.instanceMatrix.needsUpdate = true;
    bolts.instanceMatrix.needsUpdate = true;
    wards.visible = e < 0.99;
    bolts.visible = e > 0.01;
  }

  update(dt: number): void {
    for (const s of this.flashes) {
      if (s.t > 0) s.t -= dt;
      if (s.lit > 0) s.lit -= dt;
      s.m.visible = s.lit > 0 || (s.t > 0 && Math.sin(s.t * 22) > -0.35);
    }
    let moved = false;
    const step = dt / SLIDE;
    const nap = this.asleep ? Math.min(1, this.nap + step) : Math.max(0, this.nap - step);
    if (nap !== this.nap) {
      this.nap = nap;
      moved = true;
    }
    for (let i = 0; i < this.traps.length; i++) {
      const t = this.traps[i] as Trap;
      const down = t.works ? Math.min(1, t.down + dt * 9) : Math.max(0, t.down - dt * 5);
      if (down === t.down) continue;
      t.down = down;
      moved = true;
    }
    if (moved) this.pose();
  }

  dispose(): void {
    this.plates?.dispose();
    this.wards?.dispose();
    this.bolts?.dispose();
  }
}
