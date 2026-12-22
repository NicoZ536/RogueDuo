/**
 * What is on its way to a marked spot while its telegraph fills (effect 'omen_<element>': place, reach in `scale`,
 * seconds in `dur`, sender in `ent`): something burrows through the ground from the sender to the spot, there the
 * floor breaks open further and further and its matter comes through. The blow itself is the business of the blast.
 * Fixed pool, drawn through the shared batches.
 */
import type { VisualContext } from '../../entities/registries';
import type { FrameView } from '../../api';
import { DecalShape } from '../../entities/decalShader';
import { ELEMENTS } from '../../visualIds';
import type { ElementId } from '../../visualIds';
import { Cell } from '../atlas';
import type { VfxEvent } from '../effects';
import type { FxKit } from '../kit';
import { TONES } from '../matter';
import { RibbonStyle } from '../ribbons';
import { hash01 } from '../util';

const PREFIX = 'omen_';
const MAX = 16;
/** Share of the time it is on its way; the rest it works at the spot. */
const WAY = 0.5;
/** Length of the visible trail behind the head, and of one of its pieces. */
const TRAIL = 3.6;
const PIECES = 4;

/** Cell of the matter that comes through, per element (default: stones). */
const MATTER: Partial<Record<ElementId, number>> = { nature: Cell.Thorn, fire: Cell.Ember, lava: Cell.Ember, frost: Cell.IceSplinter, poison: Cell.Droplet, water: Cell.Droplet, shadow: Cell.Wisp, void: Cell.Wisp, soul: Cell.Wisp };
const GLOWS: ReadonlySet<ElementId> = new Set<ElementId>(['fire', 'lava', 'lightning', 'holy', 'soul', 'arcane']);

export interface Omen {
  on: boolean;
  el: ElementId;
  /** Sender (0 = none), its place is looked up on the first frame. */
  ent: number;
  fromX: number;
  fromY: number;
  away: boolean;
  x: number;
  y: number;
  r: number;
  t: number;
  dur: number;
  next: number;
}

/** Element of an omen effect, or null when the id is something else. */
export function omenElement(id: string): ElementId | null {
  if (!id.startsWith(PREFIX)) return null;
  const el = id.slice(PREFIX.length) as ElementId;
  return ELEMENTS.includes(el) ? el : 'physical';
}

export class Omens {
  readonly list: Omen[] = [];
  constructor() {
    for (let i = 0; i < MAX; i++) this.list.push({ on: false, el: 'physical', ent: 0, fromX: 0, fromY: 0, away: false, x: 0, y: 0, r: 1, t: 0, dur: 1, next: 0 });
  }
  clear(): void {
    for (const o of this.list) o.on = false;
  }
  get live(): number {
    let n = 0;
    for (let i = 0; i < MAX; i++) if ((this.list[i] as Omen).on) n++;
    return n;
  }

  add(el: ElementId, e: VfxEvent): void {
    let o = this.list[0] as Omen;
    for (let i = 0; i < MAX; i++) {
      const q = this.list[i] as Omen;
      if (!q.on) {
        o = q;
        break;
      }
      if (q.dur - q.t < o.dur - o.t) o = q;
    }
    o.on = true;
    o.el = el;
    o.ent = e.ent ?? 0;
    o.fromX = o.x = e.x;
    o.fromY = o.y = e.y;
    o.away = false;
    o.r = e.scale && e.scale > 0 ? e.scale : 2;
    o.t = 0;
    o.dur = e.dur && e.dur > 0 ? e.dur : 1.5;
    o.next = 0;
  }

  /** `sdt` = seconds of the simulation. */
  update(ctx: VisualContext, sdt: number, frame: FrameView): void {
    const k = ctx.fx;
    if (!k) return;
    for (let i = 0; i < MAX; i++) {
      const o = this.list[i] as Omen;
      if (!o.on) continue;
      if (o.ent > 0) {
        for (let q = 0; q < frame.count; q++) {
          const e = frame.ents[q];
          if (!e || e.id !== o.ent) continue;
          o.fromX = e.x;
          o.fromY = e.y;
          o.away = true;
          break;
        }
        o.ent = 0;
      }
      o.t += sdt;
      if (o.t >= o.dur) {
        o.on = false;
        continue;
      }
      const f = o.t / o.dur;
      if (o.away && f < WAY + 0.12) this.burrow(ctx, k, o, f / WAY, i);
      // without a sender it works from below the whole time
      const at = o.away ? (f - WAY) / (1 - WAY) : f;
      if (at > 0) this.rise(ctx, k, o, at, i);
    }
  }

  /** `f` = way of the head, 0 at the sender .. 1 at the spot; beyond that the trail closes. */
  private burrow(ctx: VisualContext, k: FxKit, o: Omen, f: number, i: number): void {
    const dx = o.x - o.fromX;
    const dy = o.y - o.fromY;
    const len = Math.hypot(dx, dy);
    if (len < 1.2) return;
    const ux = dx / len;
    const uy = dy / len;
    const head = Math.min(1, f) * len;
    const tail = Math.max(0, f * len - TRAIL);
    if (head - tail < 0.2) return;
    const tone = TONES[o.el];
    const glows = GLOWS.has(o.el);
    // a torn line that swerves a little: its bends are fixed in the ground
    const bend = (d: number): number => Math.sin(d * 1.9 + i * 2.3) * 0.22 + Math.sin(d * 0.7 + i) * 0.2;
    let px = 0;
    let py = 0;
    for (let q = 0; q <= PIECES; q++) {
      const d = tail + ((head - tail) * q) / PIECES;
      const off = d > len - 0.4 ? 0 : bend(d);
      const x = o.fromX + ux * d - uy * off;
      const y = o.fromY + uy * d + ux * off;
      if (q > 0) {
        const a = q / PIECES;
        k.ribbons.line(RibbonStyle.Brush, x, y, 0.05, px, py, 0.05, 0.1 + 0.12 * a, 0x1c1512, 0.5, 0.35 + 0.5 * a, i * 0.17 + q);
        k.ribbons.line(RibbonStyle.Tether, x, y, 0.06, px, py, 0.06, 0.05 + 0.05 * a, tone.main, glows ? 1.5 : 0.9, 0.3 + 0.6 * a, i * 0.31 + q);
      }
      px = x;
      py = y;
    }
    if (f >= 1) return;
    // the ground heaves over the head
    const hop = 0.08 + 0.06 * Math.sin(o.t * 26);
    k.face(Cell.Rock, px + uy * 0.16, py - ux * 0.16, 0.16 + hop, 0.17, o.t * 3, 0x9a8c7c, 1, 0.95);
    k.face(Cell.RockB, px - uy * 0.2, py + ux * 0.2, 0.13 + hop * 0.7, 0.14, -o.t * 4, 0x857868, 1, 0.95);
    o.next -= ctx.dt;
    if (o.next > 0) return;
    o.next = k.lite ? 0.2 : 0.09;
    const p = k.particles.spawn(Cell.Smoke, px, py, 0.12, 0.5, 0.16, 0x8a7c6c, 0.8);
    p.s1 = 0.4;
    p.vz = 0.5;
    p.alpha = 0.55;
    p.frames = 4;
    p.fps = 9;
  }

  /** `f` 0..1: the spot breaks open. */
  private rise(ctx: VisualContext, k: FxKit, o: Omen, f: number, i: number): void {
    const tone = TONES[o.el];
    const glows = GLOWS.has(o.el);
    const r = o.r * (0.35 + 0.6 * Math.sqrt(f));
    ctx.decals.push(DecalShape.Crack, o.x, o.y, r, r, i * 1.7, glows ? tone.main : 0x3a2c22, glows ? 0.8 + f : 0.4, Math.min(1, f * 5), 0.4 + 0.6 * f, 0, 0.05, 0.036, 0.9, i * 1.3);
    // it comes through point by point and trembles
    const cell = MATTER[o.el] ?? Cell.Rock;
    const n = k.lite ? 4 : 8;
    for (let q = 0; q < n; q++) {
      const up = Math.min(1, Math.max(0, (f - (q / n) * 0.55) * 3.2));
      if (up <= 0) continue;
      const a = (q / n) * Math.PI * 2 + hash01(q * 3.3 + i) * 0.7;
      const d = o.r * (0.25 + 0.6 * hash01(q * 7.1 + i * 2.9));
      const s = (0.2 + 0.14 * hash01(q * 1.9 + i)) * up;
      const shake = Math.sin(o.t * 40 + q * 2) * 0.03 * f;
      k.face(cell, o.x + Math.cos(a) * d + shake, o.y + Math.sin(a) * d, s * 0.8, s, Math.cos(a) * -0.5, glows ? tone.hot : tone.main, glows ? 1.5 : 1, 0.95, 1, glows ? 0 : 0.25);
    }
  }
}
