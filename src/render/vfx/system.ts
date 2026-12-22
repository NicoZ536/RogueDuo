/**
 * VFX entry point: routes SimEvents to the effect recipes (src/render/fx) and owns the shared toolbox.
 *
 *   registerVfx(idOrArchetype, handler)   overrides an id / archetype (grammar: exact id → archetype_element →
 *                                         archetype → built-in recipe of fx/effects.ts)
 *   registerVfxLayer(factory)             a full sub-system (weather, region mechanics …) that gets every frame
 *                                         and every SimEvent
 *
 * Everything is drawn through pooled, preallocated batches: ground marks (DecalBatch), cards and ribbons (FxKit).
 */
import type { Object3D } from 'three';
import type { FrameView } from '../api';
import type { SimEvent } from '../../sim/api';
import type { VisualContext } from '../entities/registries';
import type { EnvironmentInstance } from '../env/environment';
import type { RoomLayout } from '../../sim/api';
import { playFx } from '../fx/effects';
import type { VfxEvent } from '../fx/effects';
import { RoomSignals } from '../fx/signals';
import { impactDust, lastLight, pingMark, reviveFx, staggerBreak, togetherFx } from '../fx/moments';
import { CombatFeel } from '../fx/feel';
import { FxKit } from '../fx/kit';
import { Telegraphs } from '../fx/telegraphs';
import { MotionTrails } from '../fx/trails';
import { EntKind } from '../../sim/api';
import { VFX_ARCHETYPES, VisualRegistry } from '../visualIds';
import type { ElementId, ParsedVisualId } from '../visualIds';

export type { VfxEvent } from '../fx/effects';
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

export const vfxHandlers = new VisualRegistry<VfxHandler>('vfx', VFX_ARCHETYPES, 'burst', (e, _parsed, sys) => playFx(sys.kit, e));

/** Register a handler for a vfx id or archetype (see the grammar in render/api.ts). */
export function registerVfx(idOrArchetype: string, handler: VfxHandler): void {
  vfxHandlers.register(idOrArchetype, handler);
}

/** Element shown together with the soul when two players act as one. */
const TOGETHER: Record<string, ElementId> = {
  doppelte_explosion: 'fire',
  seelenuebertragung: 'nature',
  vereinte_macht: 'holy',
  synchronschlag: 'physical',
};

export class VfxSystem {
  readonly layers: VfxLayer[] = [];
  readonly kit: FxKit;
  readonly feel = new CombatFeel();
  readonly trails: MotionTrails;
  /** Signs of the room itself: hazards, storms, weather, sight, the bond (fx/signals). */
  readonly signals = new RoomSignals();
  private readonly telegraphs = new Telegraphs();
  private frame: FrameView | null = null;

  constructor(
    readonly ctx: VisualContext,
    private readonly root: Object3D,
  ) {
    this.kit = new FxKit(ctx);
    this.trails = new MotionTrails(this.kit, root);
    ctx.fx = this.kit;
    ctx.feel = this.feel;
    ctx.trails = this.trails;
    root.add(this.kit.cards.mesh, this.kit.ribbons.mesh, this.signals.object);
    ctx.signals = this.signals;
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

  /** Index of the local player (0 / 1), -1 while unknown. */
  get localPlayer(): number {
    const f = this.frame;
    if (!f || f.localEnt === 0) return -1;
    for (let i = 0; i < f.count; i++) {
      const e = f.ents[i]!;
      if (e.id === f.localEnt) return e.extra;
    }
    return -1;
  }

  /** The room is ready to be shown. */
  enterRoom(layout: RoomLayout, env: EnvironmentInstance | null): void {
    this.signals.begin(layout, env);
  }

  handleEvent(e: SimEvent): void {
    let consumed = this.signals.handleEvent(e);
    for (let i = 0; i < this.layers.length; i++) {
      const l = this.layers[i] as VfxLayer;
      if (l.handleEvent && l.handleEvent(e, this.ctx) === true) consumed = true;
    }
    if (consumed) return;
    const k = this.kit;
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
        this.telegraphs.add(e);
        break;
      case 'telegraphEnd':
        this.telegraphs.end(e.id);
        break;
      case 'impact':
        if (e.weight === 2 && e.melee) impactDust(k, e.x, e.y, e.dir, e.hits);
        break;
      case 'hitstop':
        this.feel.handle(e, this.localPlayer);
        break;
      case 'stagger':
        this.feel.handle(e, -1);
        if (e.state === 'break') {
          const en = this.entity(e.ent);
          if (en) staggerBreak(k, en.x, en.y, 1.9 * Math.max(0.8, en.scale));
        }
        break;
      case 'slowmo':
        this.feel.handle(e, -1);
        lastLight(k, e.x, e.y, e.reason === 'boss');
        break;
      case 'death':
        this.feel.handle(e, -1);
        // the figure itself tears apart in ink (ActorVisual); here only its soul leaves
        if (e.kind === EntKind.Enemy) playFx(k, { t: 'vfx', fx: 'death', x: e.x, y: e.y, x2: e.x + Math.cos(e.dir ?? 0) * (e.force ?? 0), y2: e.y + Math.sin(e.dir ?? 0) * (e.force ?? 0), scale: e.boss ? 2.6 : e.elite ? 1.4 : 0.8 });
        break;
      case 'synergy':
        togetherFx(k, e.x, e.y, 'soul', false);
        break;
      case 'soulAct':
        togetherFx(k, e.x, e.y, TOGETHER[e.id] ?? 'soul', e.resonance);
        break;
      case 'ping':
        pingMark(k, e.x, e.y);
        break;
      case 'revived': {
        const p = this.player(e.player);
        if (p) reviveFx(k, p.x, p.y);
        break;
      }
      case 'pickup':
        playFx(k, { t: 'vfx', fx: 'pickup', x: e.x, y: e.y });
        break;
      default:
        break;
    }
  }

  private entity(id: number): FrameView['ents'][number] | null {
    const f = this.frame;
    if (!f) return null;
    for (let i = 0; i < f.count; i++) if (f.ents[i]!.id === id) return f.ents[i]!;
    return null;
  }
  private player(index: number): FrameView['ents'][number] | null {
    const f = this.frame;
    if (!f) return null;
    for (let i = 0; i < f.count; i++) {
      const e = f.ents[i]!;
      if (e.kind === EntKind.Player && e.extra === index) return e;
    }
    return null;
  }

  /**
   * Advance the presentation clock by real time; returns the delta that effects, animations and camera should use this
   * frame. Call before the entity layer updates.
   */
  beginFrame(dt: number, frame: FrameView): number {
    this.frame = frame;
    this.feel.reduced = this.ctx.reducedEffects;
    this.feel.step(dt);
    return dt * this.feel.worldRate;
  }

  /** `dt` = scaled delta from beginFrame, `realDt` = wall clock (warnings never slow down). */
  update(dt: number, frame: FrameView, realDt = dt): void {
    this.frame = frame;
    const ctx = this.ctx;
    for (let i = 0; i < this.layers.length; i++) (this.layers[i] as VfxLayer).update(dt, frame, ctx);
    this.signals.update(dt, frame, ctx, ctx.camera.focusX, ctx.camera.focusY);
    this.trails.crowd = frame.count;
    this.trails.update(dt);
    this.kit.update(dt);
    // last, so that warnings lie on top of every other ground sign
    this.telegraphs.update(realDt, frame, ctx.decals);
    this.kit.commit(ctx.time);
  }

  clear(): void {
    this.kit.clear();
    this.trails.clear();
    this.telegraphs.clear();
    this.signals.clear();
    this.feel.clear();
    for (const l of this.layers) l.clear?.();
  }

  /** Live particles and marks. */
  get activeCount(): number {
    return this.kit.particles.used + this.kit.marks.used;
  }

  dispose(): void {
    for (const l of this.layers) {
      if (l.object) this.root.remove(l.object);
      l.dispose?.();
    }
    this.layers.length = 0;
    this.trails.dispose();
    this.root.remove(this.kit.cards.mesh, this.kit.ribbons.mesh, this.signals.object);
    this.signals.dispose();
    this.kit.dispose();
  }
}
