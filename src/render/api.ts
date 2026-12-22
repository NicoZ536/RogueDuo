/**
 * RENDER CONTRACT — what the app layer needs from the Three.js renderer (src/render).
 *
 * The renderer is a pure consumer: it never reads simulation internals. Per frame it gets a FrameView
 * (interpolated entities) and, as they happen, SimEvents (VFX, telegraphs, deaths, environment changes).
 *
 * Visual id grammar (shared vocabulary between content data and the renderer)
 * ---------------------------------------------------------------------------
 * Content refers to visuals by string ids. The renderer must resolve EVERY id to something sensible:
 *   exact match in its library  →  else parse `<archetype>[_<element>][_<variant>]`  →  else a neutral default.
 *
 *  projectile visuals:  bolt | orb | arrow | shard | skull | wave | lob | blade | spear | seed | beam   + element
 *  zone visuals:        field | circle | cloud | storm | trap | aura | wall | rune | pool               + element
 *  vfx ids:             hit | explosion | cast | burst | nova | slash | pillar | beam | chain | aura |
 *                       spawn | death | heal | shield | levelup | pickup | teleport | shatter | ground_crack + element
 *  elements:            physical fire frost lightning poison shadow holy soul arcane nature (+ blood, void, sand, water, lava)
 *  Example: 'explosion_fire', 'bolt_arcane', 'cloud_poison', 'nova_holy_big'.
 *
 * Model ids (ClassDef.model, EnemyDef.model, SummonDef.model, NpcDef.model) refer to ModelRecipes registered in
 * src/render/models. Unknown model ids fall back to an archetype derived from the id prefix (never crash).
 */
import type { AnimId } from '../data/types';
import type { SceneId, WeaponFamilyId } from '../shared/ids';
import type { RoomLayout, SimEvent, SnapEntity } from '../sim/api';

/** Interpolated entity handed to the renderer. */
export interface ViewEntity extends SnapEntity {
  /** Seconds since the current action animation (animSeq) started, in presentation time. */
  animTime: number;
  /** Planar velocity estimate in m/s (for locomotion blending, leaning, trails). */
  vx: number;
  vy: number;
  /** True on the first frame this entity is visible. */
  isNew: boolean;
}

export interface FrameView {
  /** Presentation time in seconds (monotonic). */
  time: number;
  /** Optional, additive: simulation time shown right now (Snapshot.time); drives motion that follows a formula. */
  simTime?: number;
  roomId: number;
  count: number;
  /** Pooled; only [0, count) valid. */
  ents: ViewEntity[];
  /** Entity id of the local / partner player (0 when absent). */
  localEnt: number;
  partnerEnt: number;
  /** Ids that disappeared since the previous frame. */
  removed: number[];
  soulEnergy: number;
  bossHp: number;
}

export type ShadowQuality = 'off' | 'blob' | 'low' | 'high';

export interface QualitySettings {
  preset: 'low' | 'medium' | 'high' | 'ultra';
  /** Internal resolution = css size * min(devicePixelRatio, maxDpr) * renderScale. */
  renderScale: number;
  maxDpr: number;
  shadows: ShadowQuality;
  shadowMapSize: number;
  bloom: boolean;
  /** Post processing: tone mapping is always on; these are optional extras. */
  vignette: boolean;
  colorGrading: boolean;
  antialias: 'none' | 'fxaa' | 'msaa';
  /** 0..1 multiplier on particle counts. */
  particles: number;
  /** Maximum simultaneously shaded dynamic point lights. */
  maxLights: number;
  /** Height fog + animated fog cards. */
  fog: 'off' | 'simple' | 'volumetric';
  /** 0..1 decoration density. */
  envDetail: number;
  /** Animated water / lava shading quality. */
  liquids: 'simple' | 'full';
  /** Screen-space / baked ambient occlusion approximation. */
  ao: boolean;
  /** Weather particles. */
  weather: boolean;
  /** Update distant / off-screen animation at a lower rate. */
  animLod: boolean;
}

export interface RenderStats {
  fps: number;
  /** Frame time in ms: average, 1 % low. */
  frameMs: number;
  frameMsP99: number;
  /** CPU time spent in render() in ms. */
  cpuMs: number;
  /** GPU time in ms when the timer query extension is available, else -1. */
  gpuMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  programs: number;
  /** Visible / total entities with visuals. */
  visibleEnts: number;
  totalEnts: number;
  particles: number;
  lights: number;
  /** Current internal resolution. */
  width: number;
  height: number;
  /** Effective render scale after dynamic resolution. */
  scale: number;
  /** JS heap in MB when available (Chrome), else -1. */
  heapMb: number;
}

export interface CameraControl {
  /** User zoom preference (0.8..1.3). */
  setZoom(zoom: number): void;
  /** Cutscene override: move the camera focus to a point; returns when done. */
  moveTo(x: number, y: number, zoom: number, dur: number, ease?: 'linear' | 'inout' | 'out'): Promise<void>;
  /** Give control back to the follow camera. */
  release(dur?: number): void;
  shake(amount: number, dur: number): void;
  /** Project a world position to CSS pixels; returns false when behind the camera. */
  worldToScreen(x: number, y: number, z: number, out: { x: number; y: number }): boolean;
  /** Intersect a CSS pixel with the ground plane (z = 0). */
  screenToGround(sx: number, sy: number, out: { x: number; y: number }): boolean;
  /** Screen-space "up" in world coordinates, so input can map the stick to world axes. */
  readonly yaw: number;
}

export interface PortraitOptions {
  /** Square CSS size in px. */
  size: number;
  /** Idle animation plays when true (caller must keep calling update). */
  animated?: boolean;
  yaw?: number;
  /** Equipment / weapon family to display for class portraits. */
  weapon?: string;
  tint?: string;
}

/** One 'anim' step of a cutscene, see CutsceneStep. */
export interface StageCue {
  /** Mark of the figure: 'p1' | 'p2' | 'boss' | 'npc'. */
  tag: string;
  anim: AnimId;
  to?: { x: number; y: number } | { tag: string };
  who?: string;
}

/** Acting in cutscenes. Presentation only: the simulation keeps every figure where it is. */
export interface SceneStage {
  /**
   * A scene starts. `cues` = its 'anim' steps, so that a boss that has just fallen stays on the stage until it is
   * needed. `ambient`: the scene runs beside the fight, poses give way to the first action of the simulation.
   */
  begin(cues: readonly StageCue[], ambient?: boolean): void;
  cue(c: StageCue): void;
  /** The scene is over (also when skipped): poses are dropped, everybody returns to their place. */
  end(): void;
  /** Where the figure of a mark is drawn right now; false = the stage knows no such figure. */
  find(tag: string, out: { x: number; y: number }): boolean;
}

export interface GameRenderer {
  readonly canvas: HTMLCanvasElement;
  readonly camera: CameraControl;

  setQuality(q: QualitySettings): void;
  getQuality(): QualitySettings;
  /** Enable frame-time driven resolution scaling within the preset's limits. */
  setDynamicResolution(enabled: boolean, targetFps: number): void;
  setOptions(o: { damageNumbers: boolean; screenShake: number; reducedEffects: boolean; showHealthBars: boolean }): void;

  /** Build the environment for a room (disposes the previous one). Resolves when the first frame can be drawn. */
  setLayout(layout: RoomLayout): Promise<void>;
  /** Warm up shaders / geometry for a scene to avoid first-use hitches. */
  preload(scene: SceneId): Promise<void>;

  /** Feed a simulation event (VFX, telegraphs, damage numbers, deaths, env changes, tile changes). */
  handleEvent(e: SimEvent): void;
  /** Draw one frame. `dt` = presentation delta in seconds. */
  render(frame: FrameView, dt: number): void;
  /** Call on container resize / orientation change. */
  resize(cssWidth: number, cssHeight: number, devicePixelRatio: number): void;

  stats(): RenderStats;
  /** Pause rendering resources when the app is in the background / in a full-screen menu. */
  setActive(active: boolean): void;

  /**
   * Draw a model preview (class, enemy, npc, boss) into a 2D canvas for menus. Returns an updater to animate it
   * (call per frame while visible) and a dispose function.
   */
  createPortrait(kind: 'class' | 'enemy' | 'npc' | 'summon', id: string, target: HTMLCanvasElement, opts: PortraitOptions): { update(dt: number): void; dispose(): void };

  /**
   * OPTIONAL (added by the render agent): per-player presentation data that is not part of snapshots — the
   * equipped weapon family (selects the held-item variant of the class model) and a cosmetic accent tint
   * ('#rrggbb'). Call when a loadout changes; unknown values fall back to the class defaults.
   * `aura`, `trail` and `glow` are CosmeticDef.value strings (effect ids such as 'aura_kaltes_feuer', or a colour).
   */
  setPlayerAppearance?(
    player: number,
    appearance: { weapon?: WeaponFamilyId | null; tint?: string | null; aura?: string | null; trail?: string | null; glow?: string | null },
  ): void;

  /** OPTIONAL (additive): acting of the figures in cutscenes. */
  readonly stage?: SceneStage;

  dispose(): void;
}

/** Preset table implemented in src/render/quality.ts. */
export type QualityPresets = Record<QualitySettings['preset'], QualitySettings>;
