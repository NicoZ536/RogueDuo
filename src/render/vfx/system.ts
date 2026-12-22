/**
 * VFX extension point + neutral defaults.
 *
 *   registerVfx(idOrArchetype, handler)   handler for 'vfx' events (grammar: exact id → archetype_element →
 *                                         archetype → neutral default)
 *   registerVfxLayer(factory)             a full sub-system (particles, trails, weather …) that gets every frame
 *                                         and every SimEvent
 *
 * The defaults are deliberately simple and cheap: short additive "pulses" (expanding ground ring + flash sprite +
 * transient light) and ground telegraphs, all drawn through the shared batches. They keep the game readable
 * until the VFX agent replaces them.
 */
import type { Object3D } from 'three';
import type { FrameView } from '../api';
import type { SimEvent, TelegraphShape } from '../../sim/api';
import { DecalShape } from '../entities/batches';
import type { VisualContext } from '../entities/registries';
import { ART, VFX_ARCHETYPES, VisualRegistry } from '../visualIds';
import type { ParsedVisualId } from '../visualIds';
import { PulseKind, drawPulse } from './inkPulses';

export { PulseKind } from './inkPulses';

export type VfxEvent = Extract<SimEvent, { t: 'vfx' }>;
export type VfxHandler = (e: VfxEvent, parsed: ParsedVisualId, sys: VfxSystem) => void;

export interface VfxLayer {
  /** Optional scene object (particle meshes); added to the VFX root. */
  readonly object?: Object3D | null;
  /** Every frame, before the batches are closed. Must not allocate. */
  update(dt: number, frame: FrameView, ctx: VisualContext): void;
  /** Every SimEvent; return true to mark a 'vfx' event as handled (suppresses the registry handler). */
  handleEvent?(e: SimEvent, ctx: VisualContext): boolean | void;
  /** Room change. */
  clear?(): void;
  dispose?(): void;
}
export type VfxLayerFactory = (ctx: VisualContext) => VfxLayer;

const layerFactories: VfxLayerFactory[] = [];
/** Register a VFX sub-system. Renderers created afterwards instantiate it. */
export function registerVfxLayer(factory: VfxLayerFactory): void {
  layerFactories.push(factory);
}

export interface Pulse {
  active: boolean;
  /** See PulseKind. */
  kind: number;
  x: number;
  y: number;
  z: number;
  x2: number;
  y2: number;
  dir: number;
  color: number;
  t: number;
  dur: number;
  r0: number;
  r1: number;
  intensity: number;
  /** Varies torn shapes and scatter patterns between pulses. */
  seed: number;
}

interface Telegraph {
  active: boolean;
  id: number;
  shape: TelegraphShape;
  x: number;
  y: number;
  dir: number;
  dur: number;
  t: number;
  follow: number;
  style: string;
  hostile: boolean;
  ending: number;
}

const MAX_PULSES = 96;
const MAX_TELEGRAPHS = 64;

function defaultHandler(e: VfxEvent, p: ParsedVisualId, sys: VfxSystem): void {
  const color = e.color ?? p.color;
  const s = (e.scale ?? 1) * p.size;
  const dur = e.dur && e.dur > 0 ? e.dur : 0;
  const K = PulseKind;
  const dir = e.dir ?? 0;
  /** What an element is made of when it breaks out: tongues of fire, splinters of ice, or drawn petals of light. */
  const matter = (x: number, y: number, r: number, t: number): void => {
    if (p.element === 'fire' || p.element === 'lava') sys.pulse(K.Flames, x, y, 0, color, t, r * 0.35, r, 1.5);
    else if (p.element === 'frost') sys.pulse(K.Shards, x, y, 0, color, t * 1.5, r * 0.3, r, 1.15);
    else sys.pulse(K.Petals, x, y, 0.1, color, t, r * 0.3, r, 1.7);
  };
  switch (p.archetype) {
    case 'hit':
      sys.pulse(K.Star, e.x, e.y, 0.95, color, dur || 0.13, 0.3 * s, 0.85 * s, 1.9, dir);
      sys.pulse(K.Sparks, e.x, e.y, 0.95, color, dur || 0.3, 0.2 * s, 1.5 * s, 2.0, dir);
      break;
    case 'explosion':
      sys.pulse(K.Splat, e.x, e.y, 0, color, dur || 0.5, 0.9 * s, 2.5 * s, 1.6);
      matter(e.x, e.y, 2.0 * s, dur || 0.6);
      sys.pulse(K.Ring, e.x, e.y, 0.05, color, dur || 0.36, 0.8 * s, 3.1 * s, 1.8);
      sys.pulse(K.Sparks, e.x, e.y, 0.5, color, dur || 0.5, 0.4 * s, 2.6 * s, 2.0, dir);
      sys.light(e.x, e.y, 1.0, color, 2.2 * s, 7 * Math.sqrt(s), 0.4);
      break;
    case 'nova':
    case 'burst':
    case 'shatter':
      matter(e.x, e.y, 2.0 * s, dur || 0.55);
      sys.pulse(K.Ring, e.x, e.y, 0.05, color, dur || 0.42, 0.4 * s, 2.7 * s, 1.7);
      if (p.element === 'frost') sys.pulse(K.Crack, e.x, e.y, 0, color, 1.1, 2.0 * s, 2.4 * s, 0.9);
      sys.light(e.x, e.y, 1.0, color, 1.4 * s, 6, 0.35);
      break;
    case 'slash':
      sys.pulse(K.Slash, e.x, e.y, 0.95, color, dur || 0.27, 2.3 * s, 2.45 * s, 1.7, dir);
      break;
    case 'pillar':
    case 'levelup':
    case 'teleport':
    case 'spawn':
      sys.pulse(K.Pillar, e.x, e.y, 0, color, dur || 0.5, 0.5 * s, 1.1 * s, 2.2);
      sys.pulse(K.Rune, e.x, e.y, 0.1, color, dur || 0.5, 0.8 * s, 1.4 * s, 1.4);
      break;
    case 'beam':
    case 'chain':
      sys.pulse(K.Line, e.x, e.y, 1.0, color, dur || 0.22, 0.25 * s, 0.25 * s, 2.6, 0, e.x2 ?? e.x, e.y2 ?? e.y);
      break;
    case 'heal': {
      const c = color === p.color && !p.hasElement ? 0x8fe36a : color;
      sys.pulse(K.Pillar, e.x, e.y, 0, c, dur || 0.6, 0.4 * s, 0.9 * s, 1.6);
      sys.pulse(K.Rune, e.x, e.y, 0, c, dur || 0.6, 1.0 * s, 1.3 * s, 1.4);
      break;
    }
    case 'shield':
    case 'aura':
    case 'cast':
      sys.pulse(K.Rune, e.x, e.y, 0, p.hasElement || e.color !== undefined ? color : ART.soulCyan, dur || 0.45, 0.8 * s, 1.25 * s, 1.5);
      break;
    case 'ground_crack':
      sys.pulse(K.Crack, e.x, e.y, 0, color, dur || 1.5, 2.1 * s, 2.3 * s, p.hasElement ? 1.6 : 0.5, dir);
      if (p.element === 'fire') sys.pulse(K.Flames, e.x, e.y, 0, color, 0.5, 0.4 * s, 1.5 * s, 1.4);
      break;
    case 'death':
      sys.pulse(K.Petals, e.x, e.y, 0.2, color, dur || 0.55, 0.3 * s, 1.5 * s, 1.3);
      sys.pulse(K.Sparks, e.x, e.y, 0.6, color, dur || 0.5, 0.2 * s, 1.6 * s, 1.5, dir);
      break;
    case 'pickup':
      sys.pulse(K.Star, e.x, e.y, 0.8, color, dur || 0.2, 0.1, 0.6 * s, 1.6);
      break;
    default:
      sys.pulse(K.Ring, e.x, e.y, 0.1, color, dur || 0.3, 0.2 * s, 1.4 * s, 1.8);
  }
}

export const vfxHandlers = new VisualRegistry<VfxHandler>('vfx', VFX_ARCHETYPES, 'burst', defaultHandler);

/** Register a handler for a vfx id or archetype (see the grammar in render/api.ts). */
export function registerVfx(idOrArchetype: string, handler: VfxHandler): void {
  vfxHandlers.register(idOrArchetype, handler);
}

const TELEGRAPH_COLORS: Record<string, [fill: number, intensity: number]> = {
  danger: [0xff3516, 1.25],
  boss: [0xff2a10, 1.5],
  hazard: [0xff7a1c, 1.2],
  heal: [0x8fe36a, 1.0],
  soul: [ART.soulCyan, 1.0],
};

export class VfxSystem {
  readonly layers: VfxLayer[] = [];
  private readonly pulses: Pulse[] = [];
  private readonly telegraphs: Telegraph[] = [];
  private pulseCursor = 0;

  constructor(
    readonly ctx: VisualContext,
    private readonly root: Object3D,
  ) {
    for (let i = 0; i < MAX_PULSES; i++) {
      this.pulses.push({ active: false, kind: 0, x: 0, y: 0, z: 0, x2: 0, y2: 0, dir: 0, color: 0, t: 0, dur: 1, r0: 0, r1: 1, intensity: 1, seed: 0 });
    }
    for (let i = 0; i < MAX_TELEGRAPHS; i++) {
      this.telegraphs.push({ active: false, id: 0, shape: { k: 'circle', r: 1 }, x: 0, y: 0, dir: 0, dur: 1, t: 0, follow: 0, style: 'danger', hostile: true, ending: -1 });
    }
    for (const f of layerFactories) {
      try {
        const layer = f(ctx);
        this.layers.push(layer);
        if (layer.object) root.add(layer.object);
      } catch (err) {
        console.warn('[render] vfx layer failed to initialise', err);
      }
    }
  }

  /** Spawn a default pulse (pooled; the oldest is recycled when full). */
  pulse(kind: number, x: number, y: number, z: number, color: number, dur: number, r0: number, r1: number, intensity: number, dir = 0, x2 = 0, y2 = 0): void {
    const p = this.pulses[this.pulseCursor] as Pulse;
    this.pulseCursor = (this.pulseCursor + 1) % MAX_PULSES;
    p.active = true;
    p.seed = this.pulseCursor * 1.618 + 0.37;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.z = z;
    p.x2 = x2;
    p.y2 = y2;
    p.dir = dir;
    p.color = color;
    p.t = 0;
    p.dur = Math.max(0.05, dur);
    p.r0 = r0;
    p.r1 = r1;
    p.intensity = this.ctx.reducedEffects ? intensity * 0.6 : intensity;
  }

  /** Short-lived point light (subject to the light pool's cap). */
  light(x: number, y: number, z: number, color: number, intensity: number, radius: number, dur: number): void {
    if (this.ctx.reducedEffects) return;
    this.ctx.lights.addTransient(x, y, z, color, intensity, radius, dur);
  }

  /** Route a SimEvent. Returns true when a layer consumed it. */
  handleEvent(e: SimEvent): void {
    let consumed = false;
    for (let i = 0; i < this.layers.length; i++) {
      const l = this.layers[i] as VfxLayer;
      if (l.handleEvent && l.handleEvent(e, this.ctx) === true) consumed = true;
    }
    if (consumed) return;
    switch (e.t) {
      case 'vfx': {
        const id = typeof e.fx === 'string' ? e.fx : '';
        try {
          vfxHandlers.resolve(id)(e, vfxHandlers.parse(id), this);
        } catch (err) {
          console.warn(`[render] vfx "${id}" failed`, err);
        }
        break;
      }
      case 'telegraph':
        this.addTelegraph(e);
        break;
      case 'telegraphEnd':
        for (let i = 0; i < MAX_TELEGRAPHS; i++) {
          const t = this.telegraphs[i] as Telegraph;
          if (t.active && t.id === e.id && t.ending < 0) t.ending = 0;
        }
        break;
      default:
        break;
    }
  }

  private addTelegraph(e: Extract<SimEvent, { t: 'telegraph' }>): void {
    let slot: Telegraph | null = null;
    for (let i = 0; i < MAX_TELEGRAPHS; i++) {
      const t = this.telegraphs[i] as Telegraph;
      if (t.active && t.id === e.id) {
        slot = t;
        break;
      }
      if (!t.active && !slot) slot = t;
    }
    if (!slot) return;
    slot.active = true;
    slot.id = e.id;
    slot.shape = e.shape;
    slot.x = e.x;
    slot.y = e.y;
    slot.dir = e.dir;
    slot.dur = Math.max(0.05, e.dur);
    slot.t = 0;
    slot.follow = e.follow ?? 0;
    slot.hostile = e.hostile;
    slot.style = e.style ?? (e.hostile ? 'danger' : 'soul');
    slot.ending = -1;
  }

  update(dt: number, frame: FrameView): void {
    const ctx = this.ctx;
    for (let i = 0; i < this.layers.length; i++) (this.layers[i] as VfxLayer).update(dt, frame, ctx);

    // telegraphs: fill towards the impact, bright edge, short flash at the end
    for (let i = 0; i < MAX_TELEGRAPHS; i++) {
      const t = this.telegraphs[i] as Telegraph;
      if (!t.active) continue;
      t.t += dt;
      if (t.ending < 0 && t.t >= t.dur) t.ending = 0;
      if (t.ending >= 0) {
        t.ending += dt;
        if (t.ending > 0.14) {
          t.active = false;
          continue;
        }
      }
      if (t.follow) {
        for (let k = 0; k < frame.count; k++) {
          const en = frame.ents[k]!;
          if (en.id === t.follow) {
            t.x = en.x;
            t.y = en.y;
            break;
          }
        }
      }
      const style = TELEGRAPH_COLORS[t.style] ?? (TELEGRAPH_COLORS.danger as [number, number]);
      const fill = Math.min(1, t.t / t.dur);
      const appear = Math.min(1, t.t * 10);
      let alpha = appear;
      let boost = 1 + fill * 0.5;
      if (t.ending >= 0) {
        const u = t.ending / 0.14;
        alpha = 1 - u;
        boost = 2.4;
      }
      // enemy shapes are thicker and brighter than allied ones (art direction)
      const edge = t.hostile ? 0.07 : 0.04;
      const intensity = style[1] * boost * (t.hostile ? 1 : 0.7);
      const sh = t.shape;
      switch (sh.k) {
        case 'circle':
          ctx.decals.push(DecalShape.Circle, t.x, t.y, sh.r, sh.r, 0, style[0], intensity, alpha, fill, 0, edge / Math.max(0.6, sh.r * 0.5), 0.032, t.hostile ? 0.9 : 0.35);
          break;
        case 'ring':
          ctx.decals.push(DecalShape.Ring, t.x, t.y, sh.r, sh.r, 0, style[0], intensity, alpha, fill, Math.min(0.95, sh.inner / Math.max(1e-3, sh.r)), edge / Math.max(0.6, sh.r * 0.5), 0.032, t.hostile ? 0.9 : 0.35);
          break;
        case 'cone':
          ctx.decals.push(DecalShape.Cone, t.x, t.y, sh.r, sh.r, t.dir, style[0], intensity, alpha, fill, sh.half, edge / Math.max(0.6, sh.r * 0.5), 0.032, t.hostile ? 0.9 : 0.35);
          break;
        case 'rect': {
          const hl = sh.len * 0.5;
          const cx = t.x + Math.cos(t.dir) * hl;
          const cy = t.y + Math.sin(t.dir) * hl;
          ctx.decals.push(DecalShape.Rect, cx, cy, sh.width * 0.5, hl, t.dir, style[0], intensity, alpha, fill, 0, edge / Math.max(0.4, sh.width * 0.5), 0.032, t.hostile ? 0.9 : 0.35);
          break;
        }
        default:
          break;
      }
    }

    // default pulses
    for (let i = 0; i < MAX_PULSES; i++) {
      const p = this.pulses[i] as Pulse;
      if (!p.active) continue;
      p.t += dt;
      if (p.t >= p.dur) {
        p.active = false;
        continue;
      }
      drawPulse(p, ctx);
    }
  }

  clear(): void {
    for (const p of this.pulses) p.active = false;
    for (const t of this.telegraphs) t.active = false;
    for (const l of this.layers) l.clear?.();
  }

  get activeCount(): number {
    let n = 0;
    for (let i = 0; i < MAX_PULSES; i++) if ((this.pulses[i] as Pulse).active) n++;
    return n;
  }

  dispose(): void {
    for (const l of this.layers) {
      if (l.object) this.root.remove(l.object);
      l.dispose?.();
    }
    this.layers.length = 0;
  }
}
