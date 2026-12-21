/**
 * Renderer entry point (contract: ./api.ts).
 *
 *   createGameRenderer(canvas, { quality })  → GameRenderer
 *
 * Everything else exported here is the extension surface for the model / environment / VFX agents and for dev
 * tooling. See docs/RENDER_GUIDE.md.
 */
import type { GameRenderer, QualitySettings } from './api';
import { Renderer } from './core/renderer';
import type { GameRendererInternals } from './core/renderer';

export function createGameRenderer(canvas: HTMLCanvasElement, opts?: { quality?: QualitySettings }): GameRenderer {
  return new Renderer(canvas, opts);
}
/** Same instance type with the non-contract tooling surface (perf module, harness). */
export function createGameRendererWithInternals(canvas: HTMLCanvasElement, opts?: { quality?: QualitySettings }): GameRendererInternals {
  return new Renderer(canvas, opts);
}

export type * from './api';
export type { GameRendererInternals } from './core/renderer';
export { QUALITY_PRESETS, MAX_POINT_LIGHTS, cloneQuality, sanitizeQuality, dynamicScaleRange } from './quality';
export { DynamicResolution } from './core/dynres';

// visual id grammar
export { parseVisualId, parseProjectileId, parseZoneId, parseVfxId, elementColor, ELEMENT_COLORS, ELEMENTS, ART, VisualRegistry, PROJECTILE_ARCHETYPES, ZONE_ARCHETYPES, VFX_ARCHETYPES } from './visualIds';
export type { ParsedVisualId, ElementId } from './visualIds';

// ModelKit + animation
export * from './models';
export { registerClipSet, registerGripPose, getClipSrc, hasOwnClip, clipSetNames, GENERIC_ALIASES } from './anim/clipsets';
export { mirrorClip, retime, withTracks, osc, compileClip, sampleClip } from './anim/clip';
export type { ClipSrc, ClipSet, Key, Ease, CompiledClip } from './anim/clip';

// entity visuals
export { registerProjectileVisual, registerZoneVisual, projectileVisuals, zoneVisuals } from './entities/registries';
export type { EntityVisual, EntityVisualFactory, VisualContext } from './entities/registries';
export { DecalShape, SolidShape } from './entities/batches';
export type { DecalBatch, GlowBatch, ShapeBatch } from './entities/batches';
export { registerPropVisual, registerInteractableVisual, propVisuals, interactableVisuals } from './env/props';
export type { StaticVisualDef, StaticLight } from './env/props';

// VFX
export { registerVfx, registerVfxLayer, vfxHandlers, PulseKind } from './vfx/system';
export type { VfxHandler, VfxLayer, VfxLayerFactory, VfxEvent, VfxSystem } from './vfx/system';

// environment + lighting
export { registerEnvironmentKit, getDefaultEnvironmentKit, hasEnvironmentKit } from './env/environment';
export type { EnvironmentKit, EnvironmentInstance, EnvContext } from './env/environment';
export { registerTilePalette } from './env/tilePalettes';
export type { TilePalette } from './env/tilePalettes';
export { registerLightProfile, deriveLightProfile, getLightProfile, hasLightProfile, baseLightProfile } from './lighting/profile';
export type { LightProfile, LightProfilePatch } from './lighting/profile';
export type { LightRig, LightSource } from './lighting/rig';
export type { CameraRig } from './camera/cameraRig';
