/**
 * Pictures that stay after the event that placed them: courtiers along a lane, the soul echo that holds a plate for a
 * lone hero, the sun seal of a boss chained to its plates. Fixed pools, drawn through the shared batches.
 */
import { DB } from '../../../data/registry';
import { EntFlag, EntKind } from '../../../sim/api';
import { DecalShape } from '../../entities/decalShader';
import type { VisualContext } from '../../entities/registries';
import type { FrameView, ViewEntity } from '../../api';
import type { VfxEvent } from '../effects';
import { Cell } from '../atlas';
import { RibbonStyle } from '../ribbons';
import { hash01 } from '../util';
import { SOUL } from './data';

interface Courtier {
  on: boolean;
  x: number;
  y: number;
  /** Where it glides to and how much time it has for it. */
  toX: number;
  toY: number;
  left: number;
  dir: number;
  /** Seconds without news; the row dissolves when nobody renews it. */
  idle: number;
  fresh: boolean;
  alpha: number;
  seed: number;
}
interface EchoGhost {
  on: boolean;
  x: number;
  y: number;
  t: number;
  dur: number;
}

const MAX_COURT = 32;
const MAX_ECHO = 6;
/** The rows send their places twice a second. */
const GLIDE = 0.5;
const PATIENCE = 1.3;
const GHOST = 0x7fb4bc;
const SEAL = 0xffcf70;

export class Standing {
  readonly court: Courtier[] = [];
  readonly echoes: EchoGhost[] = [];
  /** Seal of a boss: entity, 0 open .. 1 closed, whether the sealed flag has been seen since. */
  readonly seal = { ent: 0, k: 0, held: false, t: 0, gone: 0, x: 0, y: 0, r: 2 };
  /** The simulation says that the boss is sealed: whoever comes too late to see it close finds it closed. */
  sealed = false;

  constructor() {
    for (let i = 0; i < MAX_COURT; i++) this.court.push({ on: false, x: 0, y: 0, toX: 0, toY: 0, left: 0, dir: 0, idle: 0, fresh: false, alpha: 0, seed: i });
    for (let i = 0; i < MAX_ECHO; i++) this.echoes.push({ on: false, x: 0, y: 0, t: 0, dur: 1 });
  }

  clear(): void {
    for (const c of this.court) c.on = false;
    for (const e of this.echoes) e.on = false;
    this.seal.ent = 0;
    this.seal.gone = 0;
    this.sealed = false;
  }

  // ── placing ────────────────────────────────────────────────────────────────────────────────────────────────

  /** One courtier of a row: the nearest figure that has no news yet glides there, else a new one appears. */
  courtier(e: VfxEvent): void {
    const dir = e.dir ?? 0;
    let best: Courtier | null = null;
    let bd = 3.2 * 3.2;
    let free: Courtier | null = null;
    for (const c of this.court) {
      if (!c.on) {
        free ??= c;
        continue;
      }
      if (c.fresh || Math.cos(c.dir - dir) < 0.5) continue;
      const d = (c.toX - e.x) ** 2 + (c.toY - e.y) ** 2;
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    const c = best ?? free;
    if (!c) return;
    if (!best) {
      c.on = true;
      c.x = e.x;
      c.y = e.y;
      c.alpha = 0;
    }
    c.toX = e.x;
    c.toY = e.y;
    c.left = GLIDE;
    c.dir = dir;
    c.idle = 0;
    c.fresh = true;
  }
  dismissCourt(): void {
    for (const c of this.court) c.idle = PATIENCE;
  }

  echo(e: VfxEvent): void {
    const dur = e.dur && e.dur > 0 ? e.dur : 6;
    let slot = this.echoes[0] as EchoGhost;
    for (const g of this.echoes) {
      if (g.on && Math.abs(g.x - e.x) + Math.abs(g.y - e.y) < 0.6) {
        slot = g;
        break;
      }
      if (!g.on) slot = g;
    }
    // renewed on the same spot: it does not step out of the ground again
    const again = slot.on && Math.abs(slot.x - e.x) + Math.abs(slot.y - e.y) < 0.6;
    slot.on = true;
    slot.x = e.x;
    slot.y = e.y;
    slot.t = again ? 0.4 : 0;
    slot.dur = dur + slot.t;
  }
  /** The echo that stands right now (the bond of a lone hero ends there). */
  get activeEcho(): EchoGhost | null {
    for (const g of this.echoes) if (g.on) return g;
    return null;
  }

  sealUp(e: VfxEvent): void {
    const s = this.seal;
    if (s.ent !== (e.ent ?? 0) || s.gone > 0) {
      s.k = 0;
      s.t = 0;
    }
    s.ent = e.ent ?? 0;
    s.held = false;
    s.gone = 0;
    s.x = e.x;
    s.y = e.y;
    s.r = Math.max(1.6, (e.scale ?? 4.5) * 0.62);
  }

  // ── drawing ────────────────────────────────────────────────────────────────────────────────────────────────

  update(ctx: VisualContext, frame: FrameView): void {
    if (!ctx.fx) return;
    this.drawCourt(ctx);
    this.drawEchoes(ctx);
    if (this.sealed && this.seal.ent === 0) this.findSealed(frame);
    if (this.seal.ent !== 0) this.drawSeal(ctx, frame);
  }

  private findSealed(frame: FrameView): void {
    const s = this.seal;
    for (let i = 0; i < frame.count; i++) {
      const e = frame.ents[i]!;
      if (e.kind !== EntKind.Enemy || (e.flags & EntFlag.Boss) === 0 || (e.flags & EntFlag.Shielded) === 0 || (e.flags & EntFlag.Dead) !== 0) continue;
      s.ent = e.id;
      s.k = 1;
      s.held = true;
      s.t = s.gone = 0;
      s.x = e.x;
      s.y = e.y;
      s.r = Math.max(1.6, (DB.enemies.byIndex(e.def)?.radius ?? 1) * 3 * 0.62);
      return;
    }
  }

  private drawCourt(ctx: VisualContext): void {
    const k = ctx.fx!;
    const dt = ctx.dt;
    for (let i = 0; i < MAX_COURT; i++) {
      const c = this.court[i] as Courtier;
      if (!c.on) continue;
      c.fresh = false;
      c.idle += dt;
      if (c.left > 0) {
        const f = Math.min(1, dt / c.left);
        c.x += (c.toX - c.x) * f;
        c.y += (c.toY - c.y) * f;
        c.left -= dt;
      }
      const going = c.idle >= PATIENCE;
      c.alpha += ((going ? 0 : 1) - c.alpha) * (1 - Math.exp(-dt * 5));
      if (going && c.alpha < 0.03) {
        c.on = false;
        continue;
      }
      // they bow to the lane, each in his own time
      const bow = 0.12 * Math.sin(ctx.time * 1.5 + c.seed * 1.9);
      const s = 0.98 + 0.12 * hash01(c.seed * 3.3);
      // who looks at the lane from the near side shows us her back
      const back = Math.sin(c.dir) < -0.35;
      const lean = Math.cos(c.dir) * 0.16;
      const up = 0.04 * Math.sin(ctx.time * 1.1 + c.seed * 2.3);
      k.face(back ? Cell.CourtierBack : Cell.Courtier, c.x, c.y, s * 0.98 + up, s, bow * 0.4 + lean, GHOST, 0.95, c.alpha * 0.8, 0.8, 0, 0.2);
      ctx.decals.push(DecalShape.Ring, c.x, c.y, 0.55, 0.55, 0, GHOST, 0.6, c.alpha * 0.7, 0, 0.86, 0.02, 0.03, 0.35, i);
    }
  }

  private drawEchoes(ctx: VisualContext): void {
    const k = ctx.fx!;
    for (let i = 0; i < MAX_ECHO; i++) {
      const g = this.echoes[i] as EchoGhost;
      if (!g.on) continue;
      if (g.t === 0) {
        // it steps out of the hero's own light
        for (let q = 0; q < 8; q++) {
          const a = (q / 8) * Math.PI * 2;
          const p = k.particles.spawn(Cell.Glint, g.x + Math.cos(a) * 1.1, g.y + Math.sin(a) * 1.1, 0.1, 0.4, 0.13, SOUL, 1.7);
          p.vx = -Math.cos(a) * 2.4;
          p.vy = -Math.sin(a) * 2.4;
          p.vz = 2.4;
        }
        k.light(g.x, g.y, 1.2, SOUL, 1.6, 5, 0.4);
      }
      g.t += ctx.dt;
      const left = g.dur - g.t;
      if (left <= 0) {
        g.on = false;
        for (let q = 0; q < 5; q++) {
          const p = k.particles.spawn(Cell.Glint, g.x + k.particles.range(-0.3, 0.3), g.y, k.particles.range(0.3, 1.6), 0.5, 0.12, SOUL, 1.6);
          p.vz = 1.4;
        }
        continue;
      }
      const rise = Math.min(1, g.t * 3);
      // in the last three seconds it flickers: time to come back
      const flick = left < 3 ? 0.55 + 0.45 * Math.sin(g.t * (left < 1 ? 26 : 13)) : 1;
      const s = 1.02 * (0.7 + 0.3 * rise);
      ctx.decals.push(DecalShape.Rune, g.x, g.y, 0.95, 0.95, 0, SOUL, 0.85, rise * 0.8, 1, 0, 0.04, 0.034, 0.6, i);
      ctx.decals.push(DecalShape.Gauge, g.x, g.y, 1.32, 1.32, Math.PI / 2, left < 3 ? 0xffc65c : SOUL, 1, rise, left / g.dur, 0.86, 0.03, 0.036, 0.75, i);
      k.face(Cell.Echo, g.x, g.y - 0.1, s * 0.95 + 0.04 * Math.sin(ctx.time * 2), s, 0, SOUL, 1.15, rise * (0.45 + 0.4 * flick), 0.8, 0, 0.1);
    }
  }

  private drawSeal(ctx: VisualContext, frame: FrameView): void {
    const k = ctx.fx!;
    const s = this.seal;
    let boss: ViewEntity | null = null;
    for (let i = 0; i < frame.count; i++) if (frame.ents[i]!.id === s.ent) boss = frame.ents[i]!;
    s.t += ctx.dt;
    if (boss && s.gone === 0) {
      s.x = boss.x;
      s.y = boss.y;
      const shut = (boss.flags & EntFlag.Shielded) !== 0 && (boss.flags & EntFlag.Dead) === 0;
      if (shut) s.held = true;
      else if (s.held || s.t > 6) this.breakSeal(ctx);
    } else if (!boss && s.gone === 0) this.breakSeal(ctx);
    if (s.gone > 0) {
      s.gone -= ctx.dt;
      if (s.gone <= 0) s.ent = 0;
      return;
    }
    // announced again: two seconds in which the sign draws itself shut
    s.k = Math.min(1, s.k + ctx.dt / (s.held ? 0.35 : 2));
    const open = s.k;
    const pulse = 0.94 + 0.06 * Math.sin(ctx.time * 2.4);
    ctx.decals.push(DecalShape.Sun, s.x, s.y, s.r * 1.25, s.r * 1.25, 0, SEAL, 1.05 * pulse, 0.95, open, 0, 0.05, 0.036, 0.85, 5);
    ctx.decals.push(DecalShape.Ring, s.x, s.y, s.r * 1.34, s.r * 1.34, 0, SEAL, 0.9, 0.9 * open, 0, 0.93, 0.03, 0.038, 0.7, 6);
    const spots = 8;
    for (let i = 0; i < spots; i++) {
      const a = (i / spots) * Math.PI * 2 + ctx.time * 0.12;
      const d = s.r * 1.02;
      const up = 0.62;
      if (i / spots > open) continue;
      k.cards.push(Cell.Spear, s.x + Math.cos(a) * d, s.y + Math.sin(a) * d - up * 0.3, up * 0.95, 0, -up * 0.36, up * 0.93, up * 0.22, SEAL, 1.15, 0.95, 1, 0, Math.sin(a) < 0 ? 0.6 : -0.1);
    }
    for (let i = 0; i < frame.count; i++) {
      const e = frame.ents[i]!;
      if (e.kind !== EntKind.Interactable || (e.flags & EntFlag.Highlight) === 0 || DB.interactables.byIndex(e.def)?.kind !== 'plate') continue;
      this.chain(ctx, s.x, s.y, 1.5, e.x, e.y, 0.1, open, (e.flags & EntFlag.Active) !== 0 ? 0xfff0c0 : SEAL);
    }
  }

  /** Links lying one behind the other, hanging through in the middle; `k` = how much of it is there. */
  private chain(ctx: VisualContext, ax: number, ay: number, az: number, bx: number, by: number, bz: number, part: number, color: number): void {
    const k = ctx.fx!;
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const n = Math.min(26, Math.round(len / 0.42));
    const hx = (dx / len) * 0.25;
    const hy = (dy / len) * 0.25;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      if (f > part) break;
      const sag = Math.sin(Math.PI * f) * 0.5;
      const z = Math.max(0.08, az + (bz - az) * f - sag + 0.03 * Math.sin(ctx.time * 3 + i));
      k.cards.push(Cell.Link, ax + dx * f, ay + dy * f, z, hx, hy, ((bz - az) / n) * 0.5, i % 2 ? 0.17 : 0.09, color, 1.1, 1, 1, 0, 0);
    }
    k.ribbons.line(RibbonStyle.Tail, ax, ay, az * 0.5, bx, by, bz, 0.05, color, 0.5, 0.4 * part, 0.4);
  }

  private breakSeal(ctx: VisualContext): void {
    const s = this.seal;
    const k = ctx.fx!;
    s.gone = 0.01;
    const P = k.particles;
    for (let i = 0; i < P.amount(16, 6); i++) {
      const a = (i / 16) * Math.PI * 2;
      const p = P.spawn(i % 2 ? Cell.LinkHalf : Cell.LeafGold, s.x + Math.cos(a) * s.r, s.y + Math.sin(a) * s.r, 0.8, P.range(0.6, 1), i % 2 ? 0.2 : 0.1, SEAL, 1.5);
      p.vx = Math.cos(a) * P.range(3, 6);
      p.vy = Math.sin(a) * P.range(3, 6);
      p.vz = P.range(2, 4.5);
      p.grav = 11;
      p.spin = P.range(-9, 9);
      p.rests = true;
    }
    const m = k.mark(DecalShape.Shock, s.x, s.y, s.r * 0.6, s.r * 2.1, 0.5, SEAL, 1.9, 0.7);
    m.mode = 1;
    k.light(s.x, s.y, 1.4, SEAL, 2.4, 9, 0.5);
  }
}
