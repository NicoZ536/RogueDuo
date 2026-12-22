/**
 * The permanent dangers of a room (RoomLayout.hazards), drawn for every environment kit that does not do it itself
 * (EnvironmentInstance.owns). Everything goes through the shared batches: no scene objects, no draw calls of its own,
 * nothing allocated per frame.
 *
 * A hazard lies quiet, warns (its outline fills up to the outbreak), is active, or is gone for good. Permanent ones are
 * active from the start; the ones that come and go start quiet.
 */
import { DB } from '../../../data/registry';
import { Tile } from '../../../sim/api';
import type { HazardInst, RoomLayout, SimEvent } from '../../../sim/api';
import { DecalShape } from '../../entities/decalShader';
import type { VisualContext } from '../../entities/registries';
import type { FrameView } from '../../api';
import { parseZoneId } from '../../visualIds';
import { Cell } from '../atlas';
import type { FxKit } from '../kit';
import { Orient } from '../particles';
import { RibbonStyle } from '../ribbons';
import { hash01 } from '../util';
import { ZoneVisual } from '../zones';
import { BUBBLE_FAST, BUBBLE_SLOW, DANGER, GATE_COLORS, SOUL, hazardCycles, hazardLook } from './data';
import type { HazardLook } from './data';

const TAU = Math.PI * 2;
/** Water that is on its way: pale, neither the red of danger nor the cyan of the partner. */
const TIDE = 0xd4ecff;
export const HazardState = { Quiet: 0, Warn: 1, On: 2, Gone: 3 } as const;

export interface HazardView {
  inst: HazardInst;
  look: HazardLook;
  cycles: boolean;
  state: number;
  /** Seconds since the state changed and planned length of the warning. */
  t: number;
  dur: number;
  /** Current and wanted radius: pools grow and shrink. */
  r: number;
  rTo: number;
  /** Strength of the drawing, follows the state. */
  level: number;
  /** Presence: 1 there .. 0 gone. */
  alpha: number;
  zone: ZoneVisual | null;
  /** Circle a cloud drifts on: speed in rad/s and radius. */
  driftW: number;
  driftR: number;
  /** The other field of a pair. */
  peer: HazardView | null;
  x: number;
  y: number;
  next: number;
  /** Places (x, y) that will be under water, while a tide is announced. */
  marks: Float32Array | null;
}

const GLYPHS = [Cell.Glyph, Cell.Glyph + 1, Cell.Glyph + 2, Cell.Glyph + 3, Cell.Swirl, Cell.Crescent] as const;

export class HazardLayer {
  readonly list: HazardView[] = [];
  /** Hidden traps are held down by the lever of the room. */
  asleep = false;
  private layout: RoomLayout | null = null;

  /** `owned`: hazards the kit draws itself. */
  begin(layout: RoomLayout, owned: (def: string) => boolean): void {
    this.list.length = 0;
    this.asleep = false;
    this.layout = layout;
    for (const inst of layout.hazards) {
      const def = DB.hazards.find(inst.def);
      if (!def) continue;
      let look = hazardLook(def);
      if (owned(def.id)) {
        // the kit draws the thing itself; the direction of a storm over the whole room stays with us
        if (look.flow === '') continue;
        look = { ...look, kind: 'none' };
      }
      if (look.kind === 'none' && look.flow === '') continue;
      const r = look.kind === 'trap' ? (def.params.plateRadius ?? inst.r) : inst.r > 0 ? inst.r : (def.params.radius ?? 0);
      if (r <= 0 && look.flow === '' && look.kind !== 'tide') continue;
      const cycles = hazardCycles(def);
      const R = def.params.driftRadius ?? 0;
      this.list.push({
        inst, look, cycles, state: cycles || look.kind === 'drain' ? HazardState.Quiet : HazardState.On, t: 9, dur: 1, r, rTo: r, level: cycles ? 0 : 1, alpha: 1,
        zone: look.zone !== '' ? new ZoneVisual(parseZoneId(look.zone)) : null,
        driftW: R > 0 ? (def.params.drift ?? 0.5) / R : 0, driftR: look.kind === 'cloud' ? R : 0, peer: null, x: inst.x, y: inst.y, next: 0, marks: null,
      });
    }
    this.pair();
  }

  /** Rifts belong together by their glyph (HazardInst.phase); without one, neighbours in the list do. */
  private pair(): void {
    const g = this.list.filter((h) => h.look.kind === 'gate');
    for (let i = 0; i < g.length; i++) {
      const a = g[i] as HazardView;
      if (a.peer) continue;
      const b = g.find((o) => o !== a && !o.peer && o.inst.phase !== undefined && o.inst.phase === a.inst.phase) ?? g[i ^ 1];
      if (!b || b.peer) continue;
      a.peer = b;
      b.peer = a;
    }
  }

  find(id: number): HazardView | null {
    for (let i = 0; i < this.list.length; i++) if ((this.list[i] as HazardView).inst.id === id) return this.list[i] as HazardView;
    return null;
  }

  handle(e: Extract<SimEvent, { t: 'hazard' }>): HazardView | null {
    const h = this.find(e.id);
    if (!h) return null;
    if (e.dir !== undefined) h.inst = { ...h.inst, dir: e.dir };
    if (h.look.kind === 'bubble') return h; // its states are the two modes, already told by the phase
    h.t = 0;
    h.dur = e.dur && e.dur > 0 ? e.dur : 1;
    if (h.look.kind === 'tide') h.marks = e.state === 'warn' ? this.lowGround(h.inst) : null;
    if (e.state === 'warn') h.state = HazardState.Warn;
    else if (e.state === 'on') h.state = HazardState.On;
    else h.state = h.cycles || h.look.kind === 'drain' ? HazardState.Quiet : HazardState.Gone;
    return h;
  }

  /** Every few steps a place on the dry low ground (none is left while it is flooded: a falling tide marks nothing). */
  private lowGround(inst: HazardInst): Float32Array {
    const l = this.layout;
    const out: number[] = [];
    if (!l) return new Float32Array(0);
    for (let y = 0; y < l.h; y++) for (let x = (y * 2) % 3; x < l.w; x += 3) {
      if (l.tiles[y * l.w + x] !== Tile.FloorAlt) continue;
      if (inst.r > 0 && (Math.abs(x + 0.5 - inst.x) > inst.r || Math.abs(y + 0.5 - inst.y) > (inst.h ?? inst.r))) continue;
      const j = hash01(x * 3.1 + y * 7.7);
      out.push(x + 0.25 + 0.5 * j, y + 0.25 + 0.5 * hash01(j * 91));
    }
    return Float32Array.from(out);
  }

  /** New radius of a pool; 0 = dried up. */
  resize(id: number, r: number): void {
    const h = this.find(id);
    if (!h) return;
    h.rTo = r;
    if (r > 0 && h.state === HazardState.Gone) h.state = HazardState.On;
  }

  /** `sdt` = seconds of the simulation (announcements count them). */
  update(ctx: VisualContext, sdt: number, frame: FrameView): void {
    const k = ctx.fx;
    if (!k) return;
    const dt = ctx.dt;
    const time = frame.simTime ?? frame.time;
    for (let i = 0; i < this.list.length; i++) {
      const h = this.list[i] as HazardView;
      if (h.look.kind === 'none') continue;
      h.t += sdt;
      const want = h.state === HazardState.On ? 1 : h.state === HazardState.Warn ? 0.6 : h.look.idle;
      h.level += (want - h.level) * (1 - Math.exp(-dt * (h.state === HazardState.On ? 18 : 6)));
      h.alpha += ((h.state === HazardState.Gone && h.look.kind !== 'gate' ? 0 : 1) - h.alpha) * (1 - Math.exp(-dt * 5));
      h.r += (h.rTo - h.r) * (1 - Math.exp(-dt * 7));
      if (h.driftR > 0) {
        const a = (h.inst.phase ?? 0) + h.driftW * time;
        h.x = h.inst.x + Math.cos(a) * h.driftR;
        h.y = h.inst.y + Math.sin(a) * h.driftR;
      }
      if (h.alpha < 0.02) continue;
      if (h.look.kind === 'tide') {
        this.tide(ctx, h);
        continue;
      }
      if (!ctx.camera.sphereVisible(h.x, h.y, 0.5, h.r + (h.inst.h ?? 0) + 1)) continue;
      this.draw(ctx, k, h, frame, i);
    }
  }

  private draw(ctx: VisualContext, k: FxKit, h: HazardView, frame: FrameView, i: number): void {
    switch (h.look.kind) {
      case 'zone':
      case 'cloud':
        this.place(ctx, h, i);
        break;
      case 'murk':
        this.murk(ctx, k, h, i);
        break;
      case 'bubble':
        this.bubble(ctx, k, h, i);
        break;
      case 'gate':
        this.gate(ctx, k, h, frame, i);
        break;
      case 'drain':
        this.drain(ctx, k, h, frame, i);
        break;
      case 'echo':
        this.echo(ctx, k, h, i);
        break;
      case 'trap':
        this.trap(ctx, k, h, i);
        break;
      case 'floor':
        this.floor(ctx, h, i);
        break;
      default:
        break;
    }
  }

  /** Outline that fills up to the outbreak, for hazards the simulation does not announce with a telegraph. */
  private warning(ctx: VisualContext, h: HazardView, color: number): void {
    const f = Math.min(1, h.t / h.dur);
    const late = f > 0.75 ? 0.4 * (0.5 + 0.5 * Math.sin(h.t * 44)) : 0;
    const a = Math.min(1, h.t * 10);
    if (h.inst.shape === 'rect') ctx.decals.push(DecalShape.Rect, h.x, h.y, h.inst.h ?? h.r, h.r, h.inst.rot ?? 0, color, 1.2 + late, a, f, 0, 0.08, 0.045, 0.9);
    else ctx.decals.push(DecalShape.Circle, h.x, h.y, h.r, h.r, 0, color, 1.2 + late, a, f, 0, 0.08 / Math.max(0.6, h.r * 0.5), 0.045, 0.9);
  }

  private place(ctx: VisualContext, h: HazardView, i: number): void {
    const z = h.zone;
    if (!z) return;
    const on = h.state === HazardState.On;
    const hurts = h.look.harms && on;
    const red = hurts && h.look.rim === 0;
    const alpha = h.alpha * (h.cycles ? 0.35 + 0.65 * h.level : 1);
    const half = h.inst.h ?? h.r;
    const rot = h.inst.rot ?? 0;
    if (h.inst.shape === 'rect') {
      // the sign of a rectangle is only its frame: give it the colour of its matter underneath
      ctx.decals.push(DecalShape.Rect, h.x, h.y, half * 0.97, h.r * 0.97, rot, z.floor, 0.8, alpha * 0.9, on ? 1 : 0, 0, 0.03, 0.028, 0.5, i);
      z.place(ctx, 700 + i * 13, 'rect', h.x, h.y, h.r, half, rot, red, 1, alpha);
    } else z.place(ctx, 700 + i * 13, 'circle', h.x, h.y, h.r, 1, 0, red, 1, alpha);
    if (hurts && h.look.rim !== 0) {
      if (h.inst.shape === 'rect') ctx.decals.push(DecalShape.Rect, h.x, h.y, half, h.r, rot, h.look.rim, 0.8, alpha, 0, 0, 0.04, 0.038, 0.7, i);
      else ctx.decals.push(DecalShape.Circle, h.x, h.y, h.r, h.r, 0, h.look.rim, 0.8, alpha, 0, 0, 0.04 / Math.max(0.6, h.r * 0.5), 0.038, 0.6, i);
    }
    if (h.state === HazardState.Warn && !h.look.told) this.warning(ctx, h, DANGER);
  }

  private murk(ctx: VisualContext, k: FxKit, h: HazardView, i: number): void {
    const c = 0x8d84c8;
    if (h.inst.shape === 'rect') {
      // overlapping pools along the longer side
      const half = h.inst.h ?? h.r;
      const long = Math.max(h.r, half);
      const short = Math.min(h.r, half);
      const a = (h.inst.rot ?? 0) + (half > h.r ? Math.PI / 2 : 0);
      const n = Math.max(1, Math.min(5, Math.round(long / short)));
      for (let q = 0; q < n; q++) {
        const f = n === 1 ? 0 : (q / (n - 1)) * 2 - 1;
        const d = f * (long - short);
        ctx.decals.push(DecalShape.Murk, h.x + Math.cos(a) * d, h.y + Math.sin(a) * d, short * 1.12, short * 1.12, 0, c, 0.8, h.alpha, 1, 0, 0.05, 0.028, 0.95, i * 3 + q);
      }
    } else ctx.decals.push(DecalShape.Murk, h.x, h.y, h.r * 1.1, h.r * 1.1, 0, c, 0.8, h.alpha, 1, 0, 0.05, 0.028, 0.95, i * 3);
    if (k.lite) return;
    // tongues of darkness climb out of it
    const n = Math.min(5, 2 + Math.round(h.r));
    for (let q = 0; q < n; q++) {
      const u = (ctx.time * 0.3 + hash01(q * 3.1 + i)) % 1;
      const a = hash01(q * 7.7 + i * 1.3) * TAU + ctx.time * 0.05;
      const d = h.r * 0.75 * Math.sqrt(hash01(q * 5.9 + i));
      const f = Math.floor(ctx.time * 6 + q) % 3;
      const s = 0.42 * (0.7 + 0.5 * hash01(q));
      k.cards.push(Cell.Wisp + f, h.x + Math.cos(a) * d, h.y + Math.sin(a) * d - s * 0.3, 0.1 + s + u * 0.5, 0, -s * 0.36, s * 0.93, s * 0.55, 0x6a5cb0, 0.9, Math.sin(Math.PI * u) * 0.8 * h.alpha, 1, 0.95, 0.9);
    }
  }

  /** Time bubble: a clock on the ground whose hand crawls or races; matter hangs still or shoots past. */
  private bubble(ctx: VisualContext, k: FxKit, h: HazardView, i: number): void {
    const fast = (h.inst.phase ?? 0) >= 1;
    const c = fast ? BUBBLE_FAST : BUBBLE_SLOW;
    ctx.decals.push(DecalShape.Dial, h.x, h.y, h.r, h.r, 0, c, fast ? 1.05 : 0.95, h.alpha, 1, fast ? 0.62 : 0.03, 0.05, 0.034, 0.85, i);
    const n = k.lite ? 3 : 7;
    for (let q = 0; q < n; q++) {
      const h1 = hash01(q * 4.7 + i * 2.1);
      const h2 = hash01(q * 9.1 + i);
      if (fast) {
        const a = h1 * TAU + ctx.time * (3.2 + h2 * 2);
        const d = h.r * (0.35 + 0.55 * h2);
        const s = 0.22;
        k.cards.push(Cell.Needle, h.x + Math.cos(a) * d, h.y + Math.sin(a) * d, 0.4 + h1 * 1.1, -Math.sin(a) * s, Math.cos(a) * s, 0, 0.035, c, 1.4, 0.9 * h.alpha, 1, 0, 0.3);
      } else {
        // petals that have almost stopped falling
        const a = h1 * TAU + ctx.time * 0.03;
        const d = h.r * 0.85 * Math.sqrt(h2);
        const z = 0.3 + ((h1 * 1.7 + 2 - (ctx.time * 0.05) % 1) % 1) * 1.5;
        k.face(Cell.Petal, h.x + Math.cos(a) * d, h.y + Math.sin(a) * d, z, 0.13, h2 * TAU + ctx.time * 0.12, c, 1.1, 0.9 * h.alpha, 1, 0.2, 0.3);
      }
    }
  }

  private gate(ctx: VisualContext, k: FxKit, h: HazardView, frame: FrameView, i: number): void {
    const g = Math.max(0, Math.round(h.inst.phase ?? i)) % GLYPHS.length;
    const dead = h.state === HazardState.Gone || (h.peer !== null && h.peer.state === HazardState.Gone);
    const D = ctx.decals;
    const cell = GLYPHS[g] as number;
    if (dead) {
      D.push(DecalShape.Rune, h.x, h.y, h.r, h.r, 0, 0x7a7288, 0.7, 0.9, 0.4, 0, 0.04, 0.032, 0.9, i);
      D.push(DecalShape.Crack, h.x, h.y, h.r * 0.95, h.r * 0.95, 0.6, 0x3a3348, 0.2, 0.9, 0.2, 0, 0.05, 0.036, 0.9, i);
      k.cards.push(cell, h.x, h.y, 0.045, 0, -h.r * 0.5, 0, -h.r * 0.5, 0x5b5468, 0.45, 0.7, 0.8, 0.6);
      return;
    }
    const c = GATE_COLORS[g] as number;
    const beat = 0.92 + 0.08 * Math.sin(ctx.time * 2.2 + g);
    D.push(DecalShape.Vortex, h.x, h.y, h.r * 0.92, h.r * 0.92, 0, c, 0.9 * beat, 1, 1, 0.22, 0.05, 0.03, 0.85, i);
    D.push(DecalShape.Rune, h.x, h.y, h.r * 1.12, h.r * 1.12, 0, c, 1.15, 1, 1, 0, 0.04, 0.034, 0.75, i);
    // the glyph stands over the rift, legible from both ends of the room
    const bob = 0.06 * Math.sin(ctx.time * 1.7 + g * 2);
    k.face(cell, h.x, h.y, 1.15 + bob, 0.46, 0, c, 1.35, 1, 1, 0, 0);
    const s = 0.55;
    k.cards.push(Cell.Tear, h.x, h.y - s * 0.3, 0.1 + s, 0, -s * 0.36, s * 0.93, s * 0.4, c, 1.1, 0.75, 0.8, 0.5, 0.6);
    // somebody comes near: a thread shows where it leads
    if (!h.peer) return;
    let near = 0;
    for (let q = 0; q < frame.count; q++) {
      const e = frame.ents[q]!;
      if (e.id !== frame.localEnt && e.id !== frame.partnerEnt) continue;
      const d = Math.hypot(e.x - h.x, e.y - h.y);
      near = Math.max(near, 1 - (d - h.r) / 2.6);
    }
    if (near > 0) k.ribbons.line(RibbonStyle.Tether, h.x, h.y, 0.12, h.peer.x, h.peer.y, 0.12, 0.14, c, 1.1, Math.min(1, near) * 0.85, 0.2 + g * 0.13);
  }

  private drain(ctx: VisualContext, k: FxKit, h: HazardView, frame: FrameView, i: number): void {
    const on = h.state === HazardState.On;
    const c = 0x8c9ee0;
    const D = ctx.decals;
    D.push(DecalShape.Vortex, h.x, h.y, h.r, h.r, 0, c, 0.7 + 0.35 * h.level, h.alpha * (0.6 + 0.4 * h.level), 1, on ? 0.4 : 0.09, 0.05, 0.03, 0.72, i);
    D.push(DecalShape.Circle, h.x, h.y, h.r, h.r, 0, on ? DANGER : c, 0.75, h.alpha * (on ? 1 : 0.7), 0, 0, 0.04 / Math.max(0.6, h.r * 0.5), 0.036, 0.7, i);
    if (!on) return;
    // the light of the heroes runs out of them into the eye
    h.next -= ctx.dt;
    if (h.next > 0) return;
    h.next = k.lite ? 0.3 : 0.12;
    for (let q = 0; q < frame.count; q++) {
      const e = frame.ents[q]!;
      if (e.id !== frame.localEnt && e.id !== frame.partnerEnt) continue;
      const dx = h.x - e.x;
      const dy = h.y - e.y;
      const d = Math.hypot(dx, dy);
      if (d > h.r || d < 0.3) continue;
      const p = k.particles.spawn(Cell.Wisp, e.x, e.y, 0.9, 0.55, 0.2, SOUL, 1.4);
      p.orient = Orient.Fly;
      p.wide = -0.5;
      p.frames = 3;
      p.fps = 12;
      p.vx = dx / 0.55;
      p.vy = dy / 0.55;
      p.vz = -1.4;
      p.curl = 1.5;
      p.s1 = 0.08;
    }
  }

  private echo(ctx: VisualContext, k: FxKit, h: HazardView, i: number): void {
    const c = 0xd6c8ff;
    const D = ctx.decals;
    D.push(DecalShape.Ring, h.x, h.y, h.r, h.r, 0, c, 0.8, h.alpha, 0, 1 - 0.14 / Math.max(0.6, h.r), 0.03 / Math.max(0.6, h.r * 0.5), 0.03, 0.6, i);
    for (let q = 0; q < 3; q++) {
      // every ring is followed by its own, fainter echo
      const u = (ctx.time * 0.22 + q / 3) % 1;
      const r = h.r * (0.12 + 0.88 * u);
      const a = h.alpha * Math.sin(Math.PI * Math.min(1, u * 1.1));
      D.push(DecalShape.Ring, h.x, h.y, r, r, 0, c, 0.75, a * 0.9, 0, 0.985, 0.03 / Math.max(0.6, r * 0.5), 0.032, 0.5, i + q);
      const r2 = r * 0.9;
      D.push(DecalShape.Ring, h.x, h.y, r2, r2, 0, c, 0.4, a * 0.55, 0, 0.988, 0.02 / Math.max(0.6, r2 * 0.5), 0.031, 0.3, i + q);
    }
    if (!k.lite) k.cards.push(Cell.Wave, h.x, h.y, 0.045, 0, -0.5, 0, -0.5, c, 0.8, 0.7 * h.alpha, 0.5);
  }

  private trap(ctx: VisualContext, k: FxKit, h: HazardView, i: number): void {
    if (h.state === HazardState.Warn) {
      this.warning(ctx, h, DANGER);
      return;
    }
    if (h.state === HazardState.On || this.asleep) {
      k.cards.push(Cell.Plate, h.x, h.y, 0.04, 0, -h.r, 0, -h.r, 0x7a7068, 0.5, this.asleep ? 0.55 : 0.8, 0.7, 0.4);
      return;
    }
    // a glimmer in the dust, now and then
    const wave = Math.max(0, Math.sin(ctx.time * 1.4 + i * 2.1));
    k.cards.push(Cell.Plate, h.x, h.y, 0.04, 0, -h.r, 0, -h.r, 0xb8d8c8, 0.6, 0.12 + h.look.idle * (0.4 + 0.6 * wave), 0.4);
    if (wave > 0.8) k.cards.push(Cell.StarThin, h.x + h.r * 0.4, h.y - h.r * 0.3, 0.1, 0, -0.06, 0.16, 0.16, 0xd8fff0, 1.3, (wave - 0.8) * 4, 0.6);
  }

  /** Water presses up through the joints wherever it will stand: rings that come faster and wider. */
  private tide(ctx: VisualContext, h: HazardView): void {
    const m = h.marks;
    if (!m || h.state !== HazardState.Warn) return;
    const f = Math.min(1, h.t / h.dur);
    let left = 110;
    for (let i = 0; i + 1 < m.length && left > 0; i += 2) {
      const x = m[i] as number;
      const y = m[i + 1] as number;
      if (!ctx.camera.sphereVisible(x, y, 0, 0.8)) continue;
      left--;
      const u = (h.t * (0.9 + 0.8 * f) + hash01(i * 1.7)) % 1;
      const r = (0.22 + 0.55 * u) * (0.7 + 0.5 * f);
      ctx.decals.push(DecalShape.Ring, x, y, r, r, 0, TIDE, 0.95, Math.min(1, h.t * 6) * Math.sin(Math.PI * Math.min(1, u * 1.05)), 0, 0.8, 0.07, 0.03, 0.5, i);
    }
  }

  private floor(ctx: VisualContext, h: HazardView, i: number): void {
    if (h.state !== HazardState.Warn) return;
    this.warning(ctx, h, 0xff3d6e);
    const f = Math.min(1, h.t / h.dur);
    const s = Math.min(h.r, h.inst.h ?? h.r);
    ctx.decals.push(DecalShape.Crack, h.x, h.y, s * (0.6 + 0.4 * f), s * (0.6 + 0.4 * f), i, 0xff5a80, 0.8 + f, 1, 0.4 + 0.6 * f, 0, 0.05, 0.05, 0.95, i * 1.7);
  }
}
