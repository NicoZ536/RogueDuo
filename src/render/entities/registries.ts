/**
 * Extension points of the entity presentation layer.
 *
 *   registerProjectileVisual(idOrArchetype, factory)   ProjectileDef.visual
 *   registerZoneVisual(idOrArchetype, factory)         ZoneDef.visual
 *   (props / interactables are static meshes: see env/props.ts — registerPropVisual / registerInteractableVisual)
 *
 * Resolution follows the visual id grammar (render/api.ts): exact id → '<archetype>_<element>' → '<archetype>'
 * → built-in default. Factories create pooled, reusable EntityVisual objects; the built-in ones draw through the
 * shared instanced batches in VisualContext (no scene objects, no draw calls of their own).
 */
import type { Object3D } from 'three';
import type { QualitySettings, ViewEntity } from '../api';
import type { CameraRig } from '../camera/cameraRig';
import type { LightRig } from '../lighting/rig';
import { PROJECTILE_ARCHETYPES, VisualRegistry, ZONE_ARCHETYPES } from '../visualIds';
import type { ParsedVisualId } from '../visualIds';
import type { DecalBatch, GlowBatch, ShapeBatch } from './batches';
import type { CombatFeel } from '../fx/feel';
import type { FxKit } from '../fx/kit';
import type { RoomSignals } from '../fx/signals';
import type { MotionTrails } from '../fx/trails';
import type { RelicBatch } from './relics';

/** Everything a visual may use while drawing a frame. Shared, never allocate per call. */
export interface VisualContext {
  /** Presentation time in seconds and the frame delta. */
  time: number;
  dt: number;
  /** Additive ground decals (zones, telegraphs, rings) and darkening decals (blob shadows). */
  decals: DecalBatch;
  shadows: DecalBatch;
  /** Additive soft sprites / beams. */
  glows: GlowBatch;
  /** Unlit HDR solids. */
  shapes: ShapeBatch;
  /** Pickup objects (lit, inked, instanced per kind). */
  relics?: RelicBatch;
  /** Effect toolbox: cards, ribbons, particles, marks (set by the VfxSystem before the first frame). */
  fx?: FxKit;
  /** Presentation clock: hit stop, slow motion, stagger bars. */
  feel?: CombatFeel;
  /** Weapon strokes and afterimages, fed by the actor visuals. */
  trails?: MotionTrails;
  /** Signs of the room (storm, weather, hazards): visuals may ask what is going on. */
  signals?: RoomSignals;
  lights: LightRig;
  camera: CameraRig;
  quality: QualitySettings;
  reducedEffects: boolean;
  /** Parent for visuals that own scene objects. */
  root: Object3D;
}

export interface EntityVisual {
  /** Optional scene object owned by the visual; the layer adds it on spawn and removes it on release. */
  readonly object?: Object3D | null;
  /** Called when the visual is (re)used for an entity (first frame the entity is visible). */
  spawn(e: ViewEntity, ctx: VisualContext): void;
  /** Called every frame while the entity exists. Must not allocate. */
  update(e: ViewEntity, ctx: VisualContext): void;
  /**
   * The entity disappeared. Return true to keep the visual alive for an outro: `outro` is then called every
   * frame until it returns false.
   */
  despawn(ctx: VisualContext): boolean | void;
  outro?(ctx: VisualContext): boolean;
  /** Free GPU resources (renderer dispose). */
  dispose?(): void;
}

export type EntityVisualFactory = (id: string, parsed: ParsedVisualId) => EntityVisual;

const NULL_VISUAL: EntityVisualFactory = () => ({
  spawn() {},
  update() {},
  despawn() {},
});

export const projectileVisuals = new VisualRegistry<EntityVisualFactory>('projectile', PROJECTILE_ARCHETYPES, 'bolt', NULL_VISUAL);
export const zoneVisuals = new VisualRegistry<EntityVisualFactory>('zone', ZONE_ARCHETYPES, 'circle', NULL_VISUAL);

export function registerProjectileVisual(idOrArchetype: string, factory: EntityVisualFactory): void {
  projectileVisuals.register(idOrArchetype, factory);
}
export function registerZoneVisual(idOrArchetype: string, factory: EntityVisualFactory): void {
  zoneVisuals.register(idOrArchetype, factory);
}
