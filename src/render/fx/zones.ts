/**
 * Zones: lasting signs on the ground. The archetype decides the drawing (puddle, seal, maelstrom, drifting cloud, wall
 * of standing bodies), the element decides the matter that stands or drifts in it. All placement is a pure function of
 * the entity id, so nothing jumps between frames and nothing is allocated.
 *
 * Reading order: allied zones are thin and let the floor through; hostile zones carry the red danger rim. Standing
 * bodies are pushed back in depth, so figures inside a burning field stay in front of the flames.
 */
import { DB } from '../../data/registry';
import { EntFlag } from '../../sim/api';
import type { ViewEntity } from '../api';
import type { ElementId, ParsedVisualId } from '../visualIds';
import { DecalShape } from '../entities/decalShader';
import type { EntityVisual, VisualContext } from '../entities/registries';
import { Cell } from './atlas';
import type { FxKit } from './kit';
import { TONES } from './matter';
import { Orient } from './particles';
import { RibbonStyle } from './ribbons';
import { hash01, mixHex } from './util';

const TAU = Math.PI * 2;
const DANGER = 0xff2f14;

/** Ground sign of a zone. */
export type ZoneSign = 'pool' | 'seal' | 'sun' | 'vortex' | 'edge' | 'corona';
/** Bodies in it: standing on the floor, drifting as clouds, circling the eye. */
export type ZoneBody = 'stand' | 'drift' | 'orbit' | 'none';

export interface ZoneLook {
  sign: ZoneSign;
  body: ZoneBody;
  el: ElementId;
  color: number;
  /** Colour of the ground sign. */
  floor: number;
  /** Plate of the bodies. */
  cell: number;
  frames: number;
  size: number;
  wide: number;
  dark: number;
  /** Bodies per square metre (stand / drift). */
  per: number;
  glow: number;
  boil: number;
  /** Plate laid flat into the middle of a seal (-1 = none). */
  crest: number;
  /** Loose matter that rises from it (-1 = none). */
  mote: number;
  /** A trap: thin and closing while it arms (EntFlag.Active missing), crest and full strength once it is armed. */
  trap: boolean;
}

const STAND: Record<ElementId, [cell: number, frames: number, size: number, wide: number, dark: number, glow: number]> = {
  physical: [Cell.RockB, 1, 0.2, 0.9, 0, 0.8],
  fire: [Cell.Flame, 4, 0.42, 0.72, 0, 1.3],
  lava: [Cell.Flame, 4, 0.36, 0.72, 0, 1.3],
  frost: [Cell.IceSplinter, 1, 0.34, 0.42, 0, 1.05],
  lightning: [Cell.Bolt, 4, 0.5, 0.34, 0, 1.7],
  poison: [Cell.Bubble, 1, 0.14, 1, 0, 1],
  shadow: [Cell.Flame, 4, 0.4, 0.75, 0.8, 1.4],
  void: [Cell.Tear, 1, 0.42, 0.4, 0.6, 1.4],
  holy: [Cell.Spear, 1, 0.5, 0.2, 0, 1.2],
  soul: [Cell.Wisp, 3, 0.4, 0.6, 0, 1.2],
  arcane: [Cell.Glass, 1, 0.34, 0.5, 0, 1.2],
  nature: [Cell.Thorn, 1, 0.46, 0.72, 0, 0.95],
  blood: [Cell.Thorn, 1, 0.36, 0.45, 0, 1],
  sand: [Cell.Smoke, 4, 0.34, 1, 0, 0.9],
  water: [Cell.Splash, 3, 0.34, 1.1, 0, 1],
};
const MOTE: Record<ElementId, number> = {
  physical: -1, fire: Cell.Ember, lava: Cell.Ember, frost: Cell.IceChip, lightning: Cell.StarThin, poison: Cell.Bubble, shadow: Cell.Petal, void: Cell.Petal,
  holy: Cell.LeafGold, soul: Cell.Wisp, arcane: Cell.StarThin, nature: Cell.Leaf, blood: Cell.Droplet, sand: -1, water: Cell.Bubble,
};
/** Bodies carried round by a storm. */
const ORBIT: Partial<Record<ElementId, number>> = { frost: Cell.IceSplinter, fire: Cell.Ember, nature: Cell.Leaf, sand: Cell.RockB, poison: Cell.Bubble, lightning: Cell.Bolt, shadow: Cell.Petal, void: Cell.Petal, physical: Cell.Feather };

/** Description of a zone id. Pure, unit tested. */
export function zoneLook(p: ParsedVisualId): ZoneLook {
  const words = p.id.toLowerCase().split(/[^a-z0-9]+/);
  const has = (w: string): boolean => words.includes(w);
  let el: ElementId = p.element;
  if (!p.hasElement && has('wind')) el = 'physical';
  const st = STAND[el];
  let arch = p.archetype;
  if (!p.matched) arch = has('trail') ? 'field' : has('rift') ? 'rift' : 'circle';
  const l: ZoneLook = { sign: 'edge', body: 'none', el, color: TONES[el].main, floor: TONES[el].main, cell: st[0], frames: st[1], size: st[2], wide: st[3], dark: st[4], per: 0.95, glow: st[5], boil: 0.25, crest: -1, mote: MOTE[el], trap: arch === 'trap' };
  // the floor of a fire is embers, not red: red belongs to the danger signs
  if (el === 'fire') l.floor = 0xff9a34;
  switch (arch) {
    case 'pool':
      l.sign = has('whirl') ? 'vortex' : 'pool';
      l.boil = has('still') ? 0.05 : el === 'lava' || el === 'poison' ? 0.8 : el === 'void' ? 0.6 : 0.3;
      if (el === 'void') l.sign = 'vortex';
      break;
    case 'field':
      l.sign = el === 'void' ? 'vortex' : has('hourglass') ? 'seal' : 'pool';
      l.boil = has('still') ? 0.05 : 0.4;
      l.body = has('still') || has('hourglass') || el === 'void' ? 'none' : 'stand';
      if (has('water')) l.floor = TONES.water.main;
      break;
    case 'cloud':
      l.body = 'drift';
      l.cell = Cell.Smoke;
      l.frames = 4;
      l.size = 0.72;
      l.per = 0.45;
      l.dark = 0;
      l.glow = 0.9;
      l.color = mixHex(l.color, el === 'shadow' ? 0x2c2440 : 0xcfc8a8, 0.42);
      break;
    case 'storm':
      l.sign = 'vortex';
      l.body = 'orbit';
      l.cell = ORBIT[el] ?? Cell.StarThin;
      l.frames = el === 'lightning' ? 4 : 1;
      l.size = 0.2;
      l.wide = 0.55;
      if (el === 'physical') l.color = l.floor = 0xd8e6e2;
      break;
    case 'trap':
      l.sign = 'seal';
      l.crest = has('blade') ? Cell.Crescent : has('arrows') ? Cell.Arrow : has('floor') ? Cell.Plate : el === 'nature' ? Cell.Thorn : Cell.Claw;
      l.mote = -1;
      break;
    case 'aura':
      l.sign = 'corona';
      break;
    case 'wall':
      l.body = 'stand';
      l.size *= 1.45;
      if (has('rail')) l.body = 'none';
      break;
    case 'rune':
      l.sign = 'seal';
      l.crest = Cell.Glyph + (Math.floor(hash01(p.id.length * 3.1 + el.length) * 4) % 4);
      break;
    case 'rift':
      l.sign = 'vortex';
      l.body = 'none';
      break;
    default:
      l.sign = el === 'holy' ? 'sun' : 'seal';
      if (el === 'nature') l.crest = Cell.Leaf;
      if (has('sanctuary')) l.crest = Cell.Cross;
  }
  // what the variant puts into it
  if (has('thorns')) body(l, Cell.Thorn, 0.52, 0.72);
  if (has('bloom')) body(l, Cell.Petal, 0.2, 0.8);
  if (has('glass')) body(l, Cell.Glass, 0.3, 0.6);
  if (has('hourglass')) l.crest = Cell.Swirl;
  if (has('beetles')) {
    l.body = 'orbit';
    l.cell = Cell.Beetle;
    l.frames = 1;
    l.size = 0.13;
    l.wide = 0.9;
  }
  return l;
}

function body(l: ZoneLook, cell: number, size: number, wide: number): void {
  l.body = 'stand';
  l.cell = cell;
  l.frames = 1;
  l.size = size;
  l.wide = wide;
  l.dark = 0;
}

const MAX_STAND = 15;
const MAX_DRIFT = 8;
const MAX_ORBIT = 11;

export class ZoneVisual implements EntityVisual {
  private readonly look: ZoneLook;
  private age = 0;
  private next = 0;
  private x = 0;
  private y = 0;
  private r = 1;
  /** rect: half width; cone: half angle; ring: inner radius (as in the simulation). */
  private halfW = 1;
  private facing = 0;
  private shape: 'circle' | 'ring' | 'rect' | 'cone' = 'circle';
  private id = 0;
  private hostile = false;
  private left = 0;
  /** Traps: 0 while arming .. 1 armed, and seconds since it snapped. */
  private armed = 1;
  private snapT = 1;

  constructor(parsed: ParsedVisualId) {
    this.look = zoneLook(parsed);
  }

  /** Colour of the ground sign. */
  get floor(): number {
    return this.look.floor;
  }

  spawn(): void {
    this.age = 0;
    this.next = 0;
    this.armed = 0;
    this.snapT = 1;
  }

  /** Draw a lasting place of the room (a hazard) instead of an entity. rect: `r` = half length along `facing`. */
  place(ctx: VisualContext, id: number, shape: 'circle' | 'rect', x: number, y: number, r: number, halfW: number, facing: number, hostile: boolean, open: number, alpha: number): void {
    if (!ctx.fx || r <= 0.05) return;
    this.shape = shape;
    this.x = x;
    this.y = y;
    this.r = r;
    this.halfW = halfW;
    this.facing = facing;
    this.id = id % 997;
    this.hostile = hostile;
    this.armed = 1;
    this.snapT = 1;
    this.draw(ctx, ctx.fx, open, alpha);
  }

  update(e: ViewEntity, ctx: VisualContext): void {
    if (e.flags & EntFlag.Hidden || !ctx.fx) return;
    this.age += ctx.dt;
    const def = DB.zones.byIndex(e.def);
    this.shape = def?.shape ?? 'circle';
    this.r = e.scale > 0 ? e.scale : (def?.radius ?? 1.5);
    this.halfW = def?.width || (this.shape === 'ring' ? 0 : this.shape === 'cone' ? Math.PI / 4 : 1);
    this.x = e.x;
    this.y = e.y;
    this.id = e.id % 997;
    this.facing = e.facing;
    this.hostile = (e.flags & EntFlag.Hostile) !== 0;
    const life = e.extra > 0 ? e.extra / 255 : 1;
    const open = Math.min(1, this.age * 5);
    if (this.look.trap) this.arm(e, ctx);
    this.draw(ctx, ctx.fx, 1 - (1 - open) * (1 - open), Math.min(1, life * 7));
  }

  /** The crest snaps in with one glint when the trap is armed. */
  private arm(e: ViewEntity, ctx: VisualContext): void {
    const now = (e.flags & EntFlag.Active) !== 0;
    this.snapT += ctx.dt;
    if (now && this.armed < 1) {
      this.armed = 1;
      this.snapT = 0;
      if (this.age > 0.1) ctx.fx?.particles.spawn(Cell.StarThin, e.x, e.y, 0.35, 0.22, 0.5, this.hostile ? 0xffc0a0 : TONES[this.look.el].hot, 2.1);
    } else if (!now) this.armed = Math.min(0.92, this.age / 0.8);
  }

  despawn(): boolean {
    this.left = 1;
    return true;
  }

  outro(ctx: VisualContext): boolean {
    this.left -= ctx.dt * 4;
    if (this.left <= 0 || !ctx.fx) return false;
    this.draw(ctx, ctx.fx, 1, this.left);
    return true;
  }

  private draw(ctx: VisualContext, k: FxKit, open: number, alpha: number): void {
    const l = this.look;
    const r = this.r * (0.55 + 0.45 * open);
    if (l.trap && this.armed < 1) {
      // not yet dangerous: two thin rings that run together
      const c = this.hostile ? DANGER : l.floor;
      const far = r * (1.45 - 0.45 * this.armed);
      ctx.decals.push(DecalShape.Ring, this.x, this.y, far, far, 0, c, 0.7, alpha * 0.8, 0, 0.93, 0.02, 0.034, 0.35, this.id);
      ctx.decals.push(DecalShape.Gauge, this.x, this.y, r, r, Math.PI / 2, c, 0.6, alpha * 0.8, this.armed, 0.93, 0.02, 0.032, 0.35, this.id);
      return;
    }
    this.ground(ctx, r, alpha * open);
    if (l.body !== 'none') this.bodies(ctx, k, r, open, alpha);
    this.motes(k, r, alpha);
  }

  private ground(ctx: VisualContext, r: number, alpha: number): void {
    const l = this.look;
    const D = ctx.decals;
    const { x, y, id } = this;
    const seed = id * 0.37;
    // allied signs stay quiet; hostile ones cover the floor
    const cover = this.hostile ? 0.62 : 0.36;
    const g = (this.hostile ? 0.95 : 0.85) * (0.94 + 0.06 * Math.sin(ctx.time * 3 + id));
    const rim = this.hostile ? DANGER : l.floor;
    if (this.shape === 'rect') {
      D.push(DecalShape.Rect, x, y, this.halfW, r, this.facing, rim, this.hostile ? 0.8 : g * 0.9, alpha, 0, 0, 0.07, 0.036, cover, seed);
      return;
    }
    if (this.shape === 'cone') {
      D.push(DecalShape.Cone, x, y, r, r, this.facing, rim, this.hostile ? 0.8 : g * 0.9, alpha, 0, this.halfW, 0.05 / Math.max(0.6, r * 0.5), 0.036, cover, seed);
      return;
    }
    if (this.shape === 'ring') {
      D.push(DecalShape.Ring, x, y, r, r, 0, rim, this.hostile ? 0.8 : g * 0.9, alpha, 0, Math.min(0.95, this.halfW / this.r), 0.05 / Math.max(0.6, r * 0.5), 0.036, cover, seed);
      return;
    }
    const inner = this.hostile ? r * 0.97 : r;
    switch (l.sign) {
      case 'pool':
        D.push(DecalShape.Pool, x, y, inner, inner, 0, l.floor, g, alpha, 1, l.boil, 0.05, 0.03, l.el === 'physical' ? 0.3 : cover + 0.2, seed);
        break;
      case 'vortex':
        D.push(DecalShape.Vortex, x, y, inner, inner, 0, l.floor, g, alpha, 1, l.el === 'void' ? 0.12 : 0.28, 0.05, 0.03, cover + 0.15, seed);
        break;
      case 'sun':
        D.push(DecalShape.Rune, x, y, inner, inner, 0, l.floor, g * 1.05, alpha, 1, 0, 0.04, 0.032, cover + 0.15, seed);
        D.push(DecalShape.Sun, x, y, inner * 0.34, inner * 0.34, 0, l.floor, g, alpha, 1, 0, 0.05, 0.03, 0.8, seed);
        break;
      case 'seal':
        D.push(DecalShape.Rune, x, y, inner, inner, 0, l.floor, g * 1.05, alpha, 1, 0, 0.04, 0.032, cover + 0.15, seed);
        break;
      case 'corona':
        D.push(DecalShape.Corona, x, y, inner * 1.15, inner * 1.15, 0, l.floor, g, alpha, 1, 0, 0.03, 0.03, cover + 0.25, seed);
        break;
      default:
        D.push(DecalShape.Circle, x, y, inner, inner, 0, l.floor, g * 0.8, alpha, 0, 0, 0.03 / Math.max(0.6, r * 0.5), 0.03, cover, seed);
    }
    if (l.crest >= 0) {
      const s = Math.min(1.1, r * 0.46) * (this.snapT < 0.12 ? 1.8 - 6.7 * this.snapT : 1);
      const a = -Math.PI / 2;
      ctx.fx?.cards.push(l.crest, x, y, 0.045, Math.cos(a) * s, Math.sin(a) * s, 0, -s * (l.crest === Cell.Arrow ? 0.35 : 0.9), l.trap && this.hostile ? 0xff7a50 : l.floor, g * (l.trap ? 1.15 : 0.9), alpha * (l.trap ? 1 : 0.85), l.trap ? 0.85 : 0.6);
    }
    if (this.hostile) D.push(DecalShape.Circle, x, y, r, r, 0, DANGER, 0.72, alpha, 0, 0, 0.045 / Math.max(0.6, r * 0.5), 0.038, 0.85, seed);
  }

  private bodies(ctx: VisualContext, k: FxKit, r: number, open: number, alpha: number): void {
    const l = this.look;
    const t = ctx.time;
    const lite = k.lite ? 0.55 : 1;
    const wall = this.shape === 'rect' || this.shape === 'ring';
    const C = k.cards;
    if (l.body === 'orbit') {
      const n = Math.max(3, Math.round(Math.min(MAX_ORBIT, 4 + r * 2) * lite));
      for (let i = 0; i < n; i++) {
        const h = hash01(this.id + i * 3.7);
        const d = r * (0.3 + 0.62 * h);
        const w = (2.6 / (0.6 + h)) * (l.cell === Cell.Beetle ? 0.7 : 1);
        const a = t * w + (i / n) * TAU;
        const z = 0.25 + 0.9 * hash01(this.id + i * 9.1) + 0.12 * Math.sin(t * 5 + i);
        const s = l.size * (0.7 + 0.7 * hash01(i + this.id * 1.7)) * open;
        const f = l.frames > 1 ? Math.floor(t * 14 + i) % l.frames : 0;
        C.push(l.cell + f, this.x + Math.cos(a) * d, this.y + Math.sin(a) * d, z, -Math.sin(a) * s, Math.cos(a) * s, 0.15 * s, s * l.wide, l.color, 1.15, alpha * 0.95, 1, l.dark, 0.4);
        if (i % 3 === 0) {
          // wind strokes: short pen lines chasing round the eye
          k.ribbons.begin(RibbonStyle.Tail, l.color, 0.95, h);
          for (let q = 0; q <= 6; q++) {
            const b = a - q * 0.17;
            const c = Math.cos(b);
            const sn = Math.sin(b);
            const ro = d * 1.04;
            k.ribbons.section(this.x + c * (ro - 0.07), this.y + sn * (ro - 0.07), z * 0.8 + 0.05, this.x + c * (ro + 0.07), this.y + sn * (ro + 0.07), z * 0.8, q / 6, alpha * 0.75);
          }
        }
      }
      return;
    }
    if (l.body === 'drift') {
      const n = Math.max(2, Math.round(Math.min(MAX_DRIFT, 2 + r * r * l.per) * lite));
      for (let i = 0; i < n; i++) {
        const h = hash01(this.id + i * 5.3);
        // each cloud lives its own slow life: swells, dries out and starts again elsewhere
        const cyc = t * 0.42 + h * 7 + i / n;
        const turn = Math.floor(cyc);
        const u = cyc - turn;
        const a = hash01(turn * 2.3 + i * 1.7 + this.id) * TAU + u * 0.5;
        const d = r * Math.sqrt(hash01(turn * 4.1 + i * 2.9 + this.id)) * 0.8;
        const s = l.size * (0.75 + 0.5 * h) * (0.7 + 0.55 * u) * open;
        const f = u < 0.16 ? 0 : u < 0.72 ? 1 : u < 0.88 ? 2 : 3;
        k.face(l.cell + f, this.x + Math.cos(a) * d, this.y + Math.sin(a) * d, 0.3 + 0.35 * u, s, (h - 0.5) * 0.5, l.color, l.glow, alpha * 0.62, 0.85, l.dark, 0.8 + r * 0.6);
      }
      return;
    }
    // standing bodies
    let n: number;
    if (this.shape === 'rect') n = Math.min(MAX_STAND, Math.ceil((r * 2) / (l.size * 1.15)));
    else if (this.shape === 'ring') n = Math.min(MAX_STAND * 2, Math.ceil((TAU * r) / (l.size * 2.2)));
    else n = Math.min(MAX_STAND, Math.round(3 + r * r * l.per));
    n = Math.max(3, Math.round(n * (wall ? 1 : lite)));
    const fc = Math.cos(this.facing);
    const fs = Math.sin(this.facing);
    for (let i = 0; i < n; i++) {
      const h = hash01(this.id + i * 7.7);
      const h2 = hash01(this.id * 1.3 + i * 3.1);
      let px: number;
      let py: number;
      if (this.shape === 'rect') {
        const f = ((i + 0.5) / n) * 2 - 1;
        const side = (h - 0.5) * this.halfW * 0.9;
        px = this.x + fc * f * r - fs * side;
        py = this.y + fs * f * r + fc * side;
      } else if (this.shape === 'ring') {
        const a = (i / n) * TAU;
        const mid = (r + (this.halfW * r) / this.r) * 0.5;
        px = this.x + Math.cos(a) * mid;
        py = this.y + Math.sin(a) * mid;
      } else {
        // sunflower placement: even, never regular; the middle stays free for the fight
        const d = r * Math.sqrt(0.14 + (0.74 * (i + 0.5)) / n);
        const a = i * 2.39996 + this.id;
        px = this.x + Math.cos(a) * d + (h - 0.5) * 0.25;
        py = this.y + Math.sin(a) * d + (h2 - 0.5) * 0.25;
      }
      const grown = Math.min(1, Math.max(0, open * 1.6 - h * 0.6));
      const s = l.size * (0.7 + 0.6 * h2) * grown;
      if (s < 0.02) continue;
      let f = 0;
      let lean = (h - 0.5) * 0.35;
      let shown = 1;
      if (l.frames === 4) {
        // fire on twos: only the two full plates alternate, each flame with its own beat
        f = 1 + (Math.floor(t * 9 + h * 13) % 2);
        lean += Math.sin(t * 6 + i * 2) * 0.1;
        if (l.cell === Cell.Bolt) {
          f = Math.floor(t * 12 + i * 5) % 4;
          shown = hash01(Math.floor(t * 5) + i * 11 + this.id) > 0.62 ? 1 : 0;
        }
      } else if (l.frames === 3) f = Math.floor(t * 8 + h * 9) % 3;
      if (!shown) continue;
      const flick = l.frames > 1 ? 0.92 + 0.12 * Math.sin(t * 11 + i * 1.9) : 1;
      C.push(l.cell + f, px, py - s * 0.34, s * 0.92 * flick, lean * s, -s * 0.36, s * 0.92 * flick, s * l.wide, l.color, l.glow, alpha, 1, l.dark, 0.35 + (wall ? 0.1 : r * 0.35), h > 0.5 ? 1 : -1);
    }
  }

  private motes(k: FxKit, r: number, alpha: number): void {
    const l = this.look;
    if (l.mote < 0 || k.lite || alpha < 0.5) return;
    this.next -= k.ctx.dt;
    if (this.next > 0) return;
    const P = k.particles;
    this.next = (0.34 / Math.max(0.35, P.density)) / Math.min(2, 0.5 + r * 0.35) * (P.used > P.capacity * 0.5 ? 3 : 1);
    const a = P.rand() * TAU;
    const d = r * Math.sqrt(P.rand()) * 0.9;
    let px = this.x + Math.cos(a) * d;
    let py = this.y + Math.sin(a) * d;
    if (this.shape === 'rect') {
      const f = P.range(-1, 1) * r;
      px = this.x + Math.cos(this.facing) * f;
      py = this.y + Math.sin(this.facing) * f;
    }
    const wisp = l.mote === Cell.Wisp;
    const p = P.spawn(l.mote, px, py, 0.1, P.range(0.7, 1.2), wisp ? 0.16 : P.range(0.05, 0.1), P.rand() > 0.5 ? l.color : TONES[l.el].hot, 1.35);
    p.vz = P.range(0.5, 1.1);
    p.vx = P.range(-0.2, 0.2);
    p.frames = wisp ? 3 : 1;
    if (wisp) p.orient = Orient.Stand;
    p.rot = wisp ? 0 : P.rand() * TAU;
    p.spin = wisp ? 0 : P.range(-3, 3);
    p.pop = 0.18;
    p.bias = 0.3;
    p.dark = l.dark;
  }
}
