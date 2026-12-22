/**
 * Dressing of the three arenas and what their phases do to it. The light of a phase comes from moods.ts; here live
 * the things that open, burn, rise and tear.
 *
 *   richter  window with the black sun behind the desk; two plates in the floor that fill with gold (`verdict`)
 *   koloss   the palace gate; when the giant splits, a strip of light reaches to the middle of the field (`split`)
 *   nharos   `court` gold ring · `faces` masks rise around the rim · `chains` six taut lines · `split` night ·
 *            `corona` the disc has fallen, only the ring is left and burns
 */
import { Group, Mesh } from 'three';
import type { RoomLayout } from '../../../../sim/api';
import { Tile } from '../../../../sim/api';
import type { LightSource } from '../../../lighting/rig';
import { getPropMaterial } from '../../../models/material';
import type { EnvContext } from '../../environment';
import type { ChunkedMesh } from '../../ink/chunks';
import { propVisuals } from '../../props';
import { SET } from './arenaProps';
import type { Glow } from './glow';
import { WAY } from './masonry';
import { FI } from './palette';
import type { FiArena } from './palette';

export interface Mood { x: number; y: number }

export function solo(id: string, group: Group, x: number, y: number, z: number, yaw: number, scale = 1, variant = 0): Mesh | null {
  const geo = propVisuals.geometry(id, variant);
  if (!geo) return null;
  const m = new Mesh(geo, getPropMaterial());
  m.position.set(x, y, z);
  m.rotation.y = yaw;
  m.scale.setScalar(scale);
  m.receiveShadow = true;
  m.name = id;
  group.add(m);
  return m;
}
function fixed(out: ChunkedMesh, id: string, x: number, y: number, z: number, yaw: number, scale = 1, tall = false): void {
  const geo = propVisuals.geometry(id, 0);
  if (geo) out.add(geo, x, y, z, yaw, scale, scale, 1, tall);
}
/** First row of a column, from the north, that is not masonry. */
function northWall(l: RoomLayout, x: number): number {
  for (let y = 0; y < l.h; y++) if (l.tiles[y * l.w + Math.floor(x)] !== Tile.Wall) return y;
  return 2;
}

/** Common part: owns its lights; meshes use the shared prop material and cached geometry. */
export abstract class Dressing {
  readonly group = new Group();
  /** How far the corona flares (0..1), read by the environment. */
  flare = 0;
  private readonly lamps: LightSource[] = [];
  constructor(protected readonly l: RoomLayout, private readonly ctx: EnvContext, protected readonly glow: Glow) {
    this.group.name = 'fi.arena';
  }
  build(_out: ChunkedMesh): void {}
  handleEnv(_change: string): void {}
  update(_dt: number, _time: number): void {}
  protected lamp(x: number, y: number, z: number, color: number, intensity: number, radius: number, priority = 1): LightSource | null {
    const s = this.ctx.lights.acquireLight();
    if (!s) return null;
    s.x = x;
    s.y = y;
    s.z = z;
    s.color.setHex(color);
    s.intensity = intensity;
    s.radius = radius;
    s.flicker = 0.05;
    s.priority = priority;
    this.lamps.push(s);
    return s;
  }
  dispose(): void {
    for (const s of this.lamps) this.ctx.lights.releaseLight(s);
    this.group.clear();
  }
}

class Court extends Dressing {
  private readonly plates: number[] = [];
  private readonly seam: number;
  private readonly sun: Mesh | null;
  private readonly x: number;
  constructor(l: RoomLayout, ctx: EnvContext, glow: Glow) {
    super(l, ctx, glow);
    this.x = l.tags.boss?.x ?? 20;
    for (const k of ['plate1', 'plate2']) {
      const p = l.tags[k];
      if (!p) continue;
      const slot = glow.open(0.3, 0, 0, 1.6);
      glow.plate(slot, p.x, p.y, 1.6);
      this.plates.push(slot);
    }
    this.seam = glow.open(0, 1, 1, 1.2);
    const [a, b] = [l.tags.plate1, l.tags.plate2];
    if (a && b) glow.seam(this.seam, a.x + 1.7, a.y, b.x - 1.7, b.y, 0.3);
    this.sun = solo(SET.sun, this.group, this.x, -0.6, northWall(l, this.x) - 0.1, 0);
    this.lamp(this.x, 5.6, 4.2, FI.corona, 7, 11, 1.4);
  }
  override build(out: ChunkedMesh): void {
    fixed(out, SET.window, this.x, -0.6, northWall(this.l, this.x) - 0.1, 0);
  }
  override handleEnv(change: string): void {
    const on = change === 'verdict';
    if (!on && change !== 'session' && change !== 'reset') return;
    for (const k of this.plates) this.glow.set(k, on ? 1.15 : 0.3, 0, on ? 1 : 0);
    this.glow.set(this.seam, on ? 1 : 0, 1);
    this.flare = on ? 0.5 : 0;
  }
  override update(_dt: number, time: number): void {
    if (this.sun) this.sun.position.y = -0.6 + Math.sin(time * 0.3) * 0.02;
  }
}

class Field extends Dressing {
  private readonly strip: number;
  private readonly gap: Mesh | null = null;
  private readonly light: LightSource | null = null;
  private open = 0;
  private to = 0;
  constructor(l: RoomLayout, ctx: EnvContext, glow: Glow) {
    super(l, ctx, glow);
    this.strip = glow.open(0, 0, 0, 1.4);
    const g = l.props.find((p) => p.def === 'fi_gate_palace');
    const c = l.tags.center;
    if (!g || !c) return;
    glow.strip(this.strip, g.x, g.y + 0.5, c.y, 2.6);
    this.gap = solo(SET.gap, this.group, g.x, 0.1, g.y - 0.02, 0);
    if (this.gap) this.gap.visible = false;
    this.light = this.lamp(g.x, g.y + 1.6, 2.4, FI.corona, 0, 10, 1.6);
  }
  override handleEnv(change: string): void {
    if (change !== 'split' && change !== 'rising' && change !== 'reset') return;
    this.to = change === 'split' ? 1 : 0;
    this.glow.set(this.strip, this.to * 0.9, 0, this.to);
  }
  override update(dt: number, time: number): void {
    this.open += (this.to - this.open) * (1 - Math.exp(-dt * 1.8));
    const on = this.open > 0.02;
    if (this.gap) {
      this.gap.visible = on;
      this.gap.scale.x = Math.max(0.05, this.open);
    }
    if (this.light) this.light.intensity = this.open * (15 + Math.sin(time * 2.3));
  }
}

const RING_IN = 17;
const RING_OUT = 22;
class SunCourt extends Dressing {
  private readonly anchors: (Mesh | null)[] = [];
  private readonly chains: (Mesh | null)[] = [];
  private readonly faces: Mesh[] = [];
  private readonly broken: boolean[] = [false, false, false, false, false, false, true];
  private readonly gold: number;
  private readonly ring: number;
  private readonly rim: Mesh | null;
  private readonly sun: Mesh | null;
  private taut = 0;
  private tautTo = 0;
  private up = 0;
  private upTo = 0;
  private sink = 0;
  private sinkTo = 0;
  constructor(l: RoomLayout, ctx: EnvContext, glow: Glow) {
    super(l, ctx, glow);
    const c = l.tags.center ?? { x: 26, y: 26 };
    this.gold = glow.open(0.42, 0, 1, 1.2);
    glow.ring(this.gold, c.x, c.y, 11.9, 12.7);
    this.ring = glow.open(0, 0, 1, 0.8);
    glow.ring(this.ring, c.x, c.y, RING_IN, RING_OUT);
    this.sun = solo(WAY.inlay, this.group, c.x, 0.004, c.y, 0.13, 1.43);
    this.rim = solo(SET.rim, this.group, c.x, 0, c.y, 0);
    if (this.rim) this.rim.visible = false;
    for (let i = 1; i <= 7; i++) {
      const p = l.tags['anchor' + i];
      if (!p) {
        this.anchors.push(null);
        this.chains.push(null);
        continue;
      }
      const yaw = Math.atan2(c.x - p.x, c.y - p.y);
      this.anchors.push(solo('fi_chain_anchor', this.group, p.x, 0, p.y, yaw, 1, i === 7 ? 1 : 0));
      const chain = i < 7 ? solo(SET.chain, this.group, p.x, 0, p.y, yaw) : null;
      if (chain) chain.visible = false;
      this.chains.push(chain);
    }
    // faces hang on the rim where they never cover the fight: the northern half
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + ((i + 0.5) / 9) * Math.PI;
      const m = solo(SET.face, this.group, c.x + Math.cos(a) * 25, -6, c.y + Math.sin(a) * 25, Math.PI * 1.5 - a, 1, i % 3);
      if (!m) continue;
      m.visible = false;
      this.faces.push(m);
    }
  }
  override build(out: ChunkedMesh): void {
    for (const k of ['rune1', 'rune2']) {
      const p = this.l.tags[k];
      if (p) fixed(out, SET.stone, p.x, 0, p.y, 0);
    }
  }
  private refit(i: number, variant: number): void {
    const a = this.anchors[i];
    const geo = propVisuals.geometry('fi_chain_anchor', variant);
    if (a && geo) a.geometry = geo;
  }
  override handleEnv(change: string): void {
    if (change.startsWith('anchor_broken_')) {
      const i = Number(change.slice(14)) - 1;
      if (i < 0 || i > 6) return;
      this.broken[i] = true;
      this.refit(i, 2);
      return;
    }
    switch (change) {
      case 'reset':
      case 'court':
        for (let i = 0; i < 6; i++) if (this.broken[i]) {
          this.broken[i] = false;
          this.refit(i, 0);
        }
        this.state(0.42, 0, 0, 0, 0, 0);
        break;
      case 'faces':
        this.state(0.5, 0.55, 0, 1, 0, 0.15);
        break;
      case 'chains':
        this.state(0.55, 1, 0, 0.4, 1, 0.3);
        break;
      case 'split':
        this.state(0.16, 0.6, 0, 0, 0, 0.05);
        break;
      case 'corona':
      case 'corona_ring':
        this.state(0, 0, 0.85, 0, 0, 1);
        this.sinkTo = 1;
        break;
      default:
        break;
    }
  }
  private state(gold: number, hue: number, ring: number, up: number, taut: number, flare: number): void {
    this.glow.set(this.gold, gold, hue);
    this.glow.set(this.ring, ring);
    this.upTo = up;
    this.tautTo = taut;
    this.flare = flare;
    this.sinkTo = 0;
  }
  override update(dt: number, time: number): void {
    const k = 1 - Math.exp(-dt * 1.4);
    this.up += (this.upTo - this.up) * k;
    this.taut += (this.tautTo - this.taut) * k;
    this.sink += (this.sinkTo - this.sink) * k;
    if (this.rim) this.rim.visible = this.sinkTo > 0;
    if (this.sun) this.sun.visible = this.sinkTo === 0;
    for (let i = 0; i < this.faces.length; i++) {
      const m = this.faces[i] as Mesh;
      m.visible = this.up > 0.02;
      m.position.y = -6 + this.up * 5.2 + Math.sin(time * 0.6 + i * 1.9) * 0.18;
    }
    for (let i = 0; i < 7; i++) {
      const c = this.chains[i];
      if (c) {
        c.visible = this.taut > 0.05 && this.broken[i] !== true;
        // a pulled chain trembles
        c.rotation.x = (1 - this.taut) * 0.3 + Math.sin(time * 31 + i) * 0.0025 * this.taut;
      }
      const a = this.anchors[i];
      if (a) {
        a.visible = this.sink < 0.96;
        a.position.y = -this.sink * this.sink * 5;
      }
    }
  }
}

export function makeArena(kind: FiArena, l: RoomLayout, ctx: EnvContext, glow: Glow): Dressing | null {
  if (kind === 'richter') return new Court(l, ctx, glow);
  if (kind === 'koloss') return new Field(l, ctx, glow);
  if (kind === 'nharos') return new SunCourt(l, ctx, glow);
  return null;
}
