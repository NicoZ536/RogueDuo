/**
 * Projectiles as drawn objects in flight: one engraved plate for the body, one pen stroke as its tail and a little of
 * the element's matter left behind. Everything goes through the shared card / ribbon batches, so the number of
 * projectiles never changes the number of draw calls.
 *
 * Reading order in a fight: hostile shots are ALWAYS framed in signal red (a larger red plate behind the body) and
 * cast a blood-red shadow; allied shots keep their element colour only.
 */
import { DB } from '../../data/registry';
import { EntFlag } from '../../sim/api';
import type { ViewEntity } from '../api';
import type { LightSource } from '../lighting/rig';
import type { ElementId, ParsedVisualId } from '../visualIds';
import { DecalShape } from '../entities/decalShader';
import type { EntityVisual, VisualContext } from '../entities/registries';
import { Cell } from './atlas';
import type { FxKit } from './kit';
import { TONES } from './matter';
import { Orient } from './particles';
import { RibbonStyle } from './ribbons';

const HOSTILE = 0xff2f14;
const TAU = Math.PI * 2;

export interface ShotLook {
  cell: number;
  frames: number;
  /** Half length of the drawing in metres and its relative width. */
  len: number;
  wide: number;
  /** Tail length in seconds of flight and half width in metres (0 = none). */
  tail: number;
  tailW: number;
  /** Turns per second around the view axis (thrown blades, cogs, pages). */
  spin: number;
  /** How far the body lies back towards the ground plane: true = spun flat like a disc. */
  flat: boolean;
  light: number;
  glow: number;
}

const look = (cell: number, len: number, wide: number, tail: number, tailW: number, o: Partial<ShotLook> = {}): ShotLook => ({ cell, frames: 1, len, wide, tail, tailW, spin: 0, flat: false, light: 0, glow: 1.35, ...o });

const ARCHETYPES: Record<string, ShotLook> = {
  bolt: look(Cell.Comet, 0.52, 0.62, 0.085, 0.17, { glow: 1.5 }),
  orb: look(Cell.Orb, 0.38, 1, 0.07, 0.24, { light: 0.7, glow: 1.4 }),
  arrow: look(Cell.Arrow, 0.6, 0.36, 0.05, 0.035, { glow: 1.1 }),
  shard: look(Cell.IceSplinter, 0.42, 0.5, 0.055, 0.08, { glow: 1.25 }),
  skull: look(Cell.Skull, 0.36, 0.95, 0.085, 0.24, { light: 0.5, glow: 1.25 }),
  wave: look(Cell.Wave, 0.62, 1.35, 0.05, 0.4, { glow: 1.3 }),
  lob: look(Cell.Urn, 0.3, 0.9, 0.06, 0.1, { spin: 1.1, glow: 1.15 }),
  blade: look(Cell.Crescent, 0.46, 1, 0.045, 0.2, { spin: 3.2, flat: true, glow: 1.3 }),
  spear: look(Cell.Spear, 0.85, 0.26, 0.065, 0.07, { glow: 1.35 }),
  seed: look(Cell.Seed, 0.24, 0.7, 0.05, 0.05, { glow: 1.15 }),
  beam: look(Cell.Needle, 0.9, 0.2, 0.09, 0.12, { light: 0.5, glow: 1.8 }),
};

/** Words in the id that change WHAT flies (first match wins). */
const VARIANTS: [string, Partial<ShotLook>][] = [
  ['harpoon', { cell: Cell.Harpoon, len: 0.8, wide: 0.24 }],
  ['page', { cell: Cell.Page, len: 0.32, wide: 0.8, spin: 1.5, flat: false, tailW: 0.06 }],
  ['cog', { cell: Cell.Cog, len: 0.42, wide: 1, spin: 1.8 }],
  ['hammer', { cell: Cell.Hammer, len: 0.5, wide: 0.9, spin: 1.9 }],
  ['shield', { cell: Cell.Shield, len: 0.42, wide: 0.9, spin: 1.4 }],
  ['glass', { cell: Cell.Glass, wide: 0.7 }],
  ['sunglass', { cell: Cell.Glass, wide: 0.7 }],
  ['bone', { cell: Cell.Bone, len: 0.34, wide: 0.5, spin: 1.7 }],
  ['thorn', { cell: Cell.Thorn, len: 0.42, wide: 0.4 }],
  ['crown', { cell: Cell.Spear, len: 0.55, wide: 0.22 }],
  ['lance', { cell: Cell.Spear, len: 1, wide: 0.2, tail: 0.09, tailW: 0.1, glow: 1.8 }],
  ['feather', { cell: Cell.Feather, len: 0.42, wide: 0.4 }],
  ['coral', { cell: Cell.Rock, len: 0.28, wide: 1 }],
  ['net', { cell: Cell.Link, len: 0.36, wide: 1, spin: 0.8 }],
  ['missile', { cell: Cell.Comet, len: 0.4, wide: 0.55, tail: 0.12 }],
  ['orb', ARCHETYPES.orb as ShotLook],
];

/** What an element makes of an archetype: a frost lob is a lump of ice, a fire lob a burning ember. */
const LOB_CELL: Partial<Record<ElementId, number>> = { frost: Cell.IceChip, fire: Cell.Ember, lava: Cell.Ember, nature: Cell.Seed, arcane: Cell.Orb, shadow: Cell.Orb, void: Cell.Orb, physical: Cell.Rock, sand: Cell.Urn, poison: Cell.Urn };
const SHARD_CELL: Partial<Record<ElementId, number>> = { physical: Cell.RockB, nature: Cell.Thorn, shadow: Cell.Glass, soul: Cell.Glass, arcane: Cell.Glass, holy: Cell.Feather };

export function shotLook(p: ParsedVisualId): ShotLook {
  const l: ShotLook = { ...(ARCHETYPES[p.archetype] ?? (ARCHETYPES.bolt as ShotLook)) };
  if (p.archetype === 'lob') l.cell = LOB_CELL[p.element] ?? l.cell;
  if (p.archetype === 'shard') l.cell = SHARD_CELL[p.element] ?? l.cell;
  const tokens = p.id.toLowerCase().split(/[^a-z0-9]+/);
  for (const [word, o] of VARIANTS) {
    if (tokens.includes(word)) {
      Object.assign(l, o);
      break;
    }
  }
  l.len *= p.size;
  l.tailW *= p.size;
  return l;
}

/** Ids without an element token still belong to one. */
export function shotElement(p: ParsedVisualId): ElementId {
  if (p.hasElement) return p.element;
  const id = p.id;
  if (id.includes('thorn')) return 'nature';
  if (id.includes('light')) return 'holy';
  return 'physical';
}

interface Crumb {
  cell: number;
  frames: number;
  size: number;
  life: number;
  rise: number;
  glow: number;
  dark: number;
  every: number;
}
const crumb = (cell: number, size: number, life: number, rise: number, every: number, o: Partial<Crumb> = {}): Crumb => ({ cell, frames: 1, size, life, rise, glow: 1.2, dark: 0, every, ...o });
/** Matter lost in flight. */
const CRUMBS: Partial<Record<ElementId, Crumb>> = {
  fire: crumb(Cell.Flame, 0.19, 0.24, 0.7, 0.036, { frames: 4, glow: 1.4 }),
  lava: crumb(Cell.Ember, 0.07, 0.4, -1.5, 0.05, { glow: 1.7 }),
  frost: crumb(Cell.IceChip, 0.07, 0.4, -0.8, 0.07),
  lightning: crumb(Cell.Bolt, 0.24, 0.12, 0, 0.06, { frames: 4, glow: 1.8 }),
  poison: crumb(Cell.Bubble, 0.07, 0.45, 0.5, 0.07),
  shadow: crumb(Cell.Flame, 0.19, 0.26, 0.6, 0.04, { frames: 4, dark: 0.8, glow: 1.5 }),
  void: crumb(Cell.Petal, 0.08, 0.35, 0, 0.07, { dark: 0.7, glow: 1.5 }),
  holy: crumb(Cell.LeafGold, 0.07, 0.45, -0.3, 0.07, { glow: 1.5 }),
  soul: crumb(Cell.Wisp, 0.14, 0.34, 0.5, 0.07, { frames: 3, glow: 1.3 }),
  arcane: crumb(Cell.StarThin, 0.12, 0.3, 0, 0.065, { glow: 1.6 }),
  nature: crumb(Cell.Leaf, 0.09, 0.5, -0.6, 0.09, { glow: 1 }),
  blood: crumb(Cell.Droplet, 0.07, 0.35, -1.5, 0.06),
  water: crumb(Cell.Droplet, 0.07, 0.35, -1.2, 0.06),
  sand: crumb(Cell.Smoke, 0.13, 0.35, 0.2, 0.08, { frames: 4, glow: 0.9 }),
};

const GOLDEN: ReadonlySet<number> = new Set([Cell.Crescent, Cell.Cog, Cell.Hammer, Cell.Shield, Cell.Spear]);

const HISTORY = 8;

export class ShotVisual implements EntityVisual {
  private readonly look: ShotLook;
  private readonly el: ElementId;
  private readonly color: number;
  private readonly dark: number;
  private readonly crumb: Crumb | undefined;
  /** Flown path (x, y, z), newest first; only kept for curved flights. */
  private readonly path = new Float32Array(HISTORY * 3);
  private pathN = 0;
  private pathT = 0;
  private curved = false;
  private dir = 0;
  private climb = 0;
  private lastX = 0;
  private lastY = 0;
  private lastZ = 0;
  private next = 0;
  private age = 0;
  private scale = 1;
  private light: LightSource | null = null;

  constructor(parsed: ParsedVisualId) {
    this.look = shotLook(parsed);
    this.el = shotElement(parsed);
    this.color = TONES[this.el].main;
    // steel and brass of the heroes are drawn in gold: pale metal would vanish on pale stone
    if (this.el === 'physical' && GOLDEN.has(this.look.cell)) this.color = 0xffb850;
    this.dark = this.el === 'shadow' || this.el === 'void' ? 0.55 : 0;
    this.crumb = CRUMBS[this.el];
  }

  spawn(e: ViewEntity, ctx: VisualContext): void {
    const def = DB.projectiles.byIndex(e.def);
    this.curved = !!(def?.lobbed || def?.homing || def?.returns);
    this.dir = e.facing;
    this.climb = 0;
    this.pathN = 0;
    this.pathT = 0;
    this.next = 0;
    this.age = 0;
    this.lastX = e.x;
    this.lastY = e.y;
    this.lastZ = e.z + 0.9;
    if (this.look.light > 0 && !ctx.reducedEffects) {
      this.light = ctx.lights.acquireLight();
      if (this.light) {
        this.light.color.setHex(TONES[this.el].light);
        this.light.radius = 4.5;
        this.light.priority = 0.6;
      }
    }
  }

  update(e: ViewEntity, ctx: VisualContext): void {
    const k = ctx.fx;
    if (e.flags & EntFlag.Hidden || !k) return;
    const l = this.look;
    const dt = ctx.dt;
    this.age += dt;
    const speed = Math.sqrt(e.vx * e.vx + e.vy * e.vy);
    if (speed > 0.5) this.dir = Math.atan2(e.vy, e.vx);
    const s = e.scale > 0 ? e.scale : 1;
    this.scale = s;
    const x = e.x;
    const y = e.y;
    const z = e.z + 0.9;
    if (dt > 1e-4) this.climb += (Math.max(-9, Math.min(9, (z - this.lastZ) / dt)) - this.climb) * Math.min(1, dt * 14);
    const c = Math.cos(this.dir);
    const sn = Math.sin(this.dir);
    const hostile = (e.flags & EntFlag.Hostile) !== 0;
    const born = Math.min(1, 0.45 + this.age * 9);
    const len = l.len * s * born;
    const seed = (e.id * 0.618) % 1;

    if (l.tail > 0 && speed > 1) this.tail(k, x, y, z, c, sn, speed, s, hostile, seed);

    // the body
    let ax: number;
    let ay: number;
    let az: number;
    let hw = len * l.wide;
    if (l.spin !== 0) {
      const a = (ctx.time * l.spin + seed) * TAU * (hostile ? -1 : 1);
      const ca = Math.cos(a) * len;
      const sa = Math.sin(a) * len;
      if (l.flat) {
        ax = ca;
        ay = sa;
        az = 0;
        hw = -hw;
      } else {
        ax = k.right.x * sa + k.up.x * ca;
        ay = k.right.y * sa + k.up.y * ca;
        az = k.right.z * sa + k.up.z * ca;
      }
    } else {
      const v = Math.max(1, Math.sqrt(speed * speed + this.climb * this.climb));
      const h = speed > 0.5 ? speed / v : 1;
      ax = c * len * h;
      ay = sn * len * h;
      az = (speed > 0.5 ? this.climb / v : 0) * len;
    }
    const beat = 1 + 0.1 * Math.sin(ctx.time * 21 + e.id);
    if (hostile) {
      const g = 1.24 + 0.05 * beat;
      const pad = 0.07 / Math.max(0.2, len);
      const gl = 1 + pad;
      k.cards.push(l.cell, x, y, z, ax * gl, ay * gl, az * gl, hw * g + (hw < 0 ? -0.05 : 0.05), HOSTILE, 1.5 * beat, 1, 1, 0, 0.06);
    }
    k.cards.push(l.cell, x, y, z, ax, ay, az, hw, this.color, l.glow * beat, 1, 1, this.dark, 0);
    // contact with the ground: shadow, plus the red spot of hostile shots
    const sh = (0.16 + 0.1 * len) * (1 + e.z * 0.15);
    ctx.shadows.push(DecalShape.Blob, x, y, sh * (hostile ? 1.7 : 1.2), Math.max(sh, len * 0.7) * (hostile ? 1.3 : 1), this.dir, hostile ? 0x8c0f06 : 0x000000, 1, (hostile ? 0.85 : 0.5) / (1 + e.z * 0.25));

    this.shed(k, x, y, z, c, sn, speed, dt);
    if (this.light) {
      this.light.x = x;
      this.light.y = y;
      this.light.z = z;
      this.light.intensity = l.light * s;
    }
    this.lastX = x;
    this.lastY = y;
    this.lastZ = z;
  }

  private tail(k: FxKit, x: number, y: number, z: number, c: number, sn: number, speed: number, s: number, hostile: boolean, seed: number): void {
    const l = this.look;
    const color = hostile ? HOSTILE : this.color;
    const w = l.tailW * s;
    const glow = hostile ? 1.2 : 1.3;
    if (!this.curved) {
      const d = Math.min(1.9, Math.max(0.35, speed * l.tail)) * Math.min(1, this.age * 8);
      k.ribbons.line(RibbonStyle.Tail, x, y, z, x - c * d, y - sn * d, z, w, color, glow, 0.85, seed, 1);
      return;
    }
    // curved flight: draw the path itself
    const p = this.path;
    this.pathT += k.ctx.dt;
    if (this.pathN === 0 || this.pathT > (l.tail * 2.2) / HISTORY) {
      this.pathT = 0;
      for (let i = Math.min(HISTORY - 1, this.pathN); i > 0; i--) {
        p[i * 3] = p[i * 3 - 3] as number;
        p[i * 3 + 1] = p[i * 3 - 2] as number;
        p[i * 3 + 2] = p[i * 3 - 1] as number;
      }
      if (this.pathN < HISTORY) this.pathN++;
    }
    p[0] = x;
    p[1] = y;
    p[2] = z;
    if (this.pathN < 3) return;
    k.ribbons.begin(RibbonStyle.Tail, color, glow, seed);
    const n = this.pathN;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1) * 3;
      const b = Math.min(n - 1, i + 1) * 3;
      const o = i * 3;
      // across the path on screen: perpendicular in the camera plane
      const dx = (p[a] as number) - (p[b] as number);
      const dy = (p[a + 1] as number) - (p[b + 1] as number);
      const dz = (p[a + 2] as number) - (p[b + 2] as number);
      const u = dx * k.right.x + dy * k.right.y + dz * k.right.z;
      const v = dx * k.up.x + dy * k.up.y + dz * k.up.z;
      const m = Math.sqrt(u * u + v * v) || 1;
      const px = ((-v * k.right.x + u * k.up.x) / m) * w;
      const py = ((-v * k.right.y + u * k.up.y) / m) * w;
      const pz = ((-v * k.right.z + u * k.up.z) / m) * w;
      const ox = p[o] as number;
      const oy = p[o + 1] as number;
      const oz = p[o + 2] as number;
      k.ribbons.section(ox - px, oy - py, oz - pz, ox + px, oy + py, oz + pz, i / (n - 1), 0.85);
    }
  }

  private shed(k: FxKit, x: number, y: number, z: number, c: number, sn: number, speed: number, dt: number): void {
    const m = this.crumb;
    if (!m || k.lite || speed < 1) return;
    this.next -= dt;
    if (this.next > 0) return;
    const P = k.particles;
    this.next = m.every * (P.used > P.capacity * 0.6 ? 3 : 1) / Math.max(0.35, P.density);
    const p = P.spawn(m.cell, x - c * 0.2 + P.range(-0.08, 0.08), y - sn * 0.2 + P.range(-0.08, 0.08), z + P.range(-0.08, 0.08), m.life * P.range(0.8, 1.2), m.size * this.scale * P.range(0.75, 1.25), this.color, m.glow);
    p.frames = m.frames;
    p.vx = c * speed * 0.12;
    p.vy = sn * speed * 0.12;
    p.vz = m.rise;
    p.dark = m.dark;
    p.bias = 0.12;
    p.rot = m.frames > 1 ? P.range(-0.4, 0.4) : P.rand() * TAU;
    p.spin = m.frames > 1 ? 0 : P.range(-6, 6);
    p.s1 = p.s0 * 0.7;
  }

  despawn(ctx: VisualContext): boolean {
    if (this.light) {
      ctx.lights.releaseLight(this.light);
      this.light = null;
    }
    // the impact event draws the real hit; the body itself bursts into two or three chips
    const k = ctx.fx;
    if (k) {
      const P = k.particles;
      const n = P.amount(2);
      for (let i = 0; i < n; i++) {
        const p = P.spawn(Cell.Needle, this.lastX, this.lastY, this.lastZ, 0.18, 0.13 * this.look.len + 0.08, TONES[this.el].hot, 1.6);
        p.orient = Orient.Fly;
        p.wide = 0.26;
        const a = this.dir + P.range(-0.9, 0.9);
        p.vx = Math.cos(a) * 3.5;
        p.vy = Math.sin(a) * 3.5;
        p.vz = P.range(-1, 2);
        p.pop = 0;
      }
    }
    return false;
  }
}
