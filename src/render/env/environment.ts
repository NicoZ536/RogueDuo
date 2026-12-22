/**
 * Environment extension point. An EnvironmentKit turns a RoomLayout into scene content; the renderer owns exactly
 * one EnvironmentInstance at a time (setLayout disposes the previous one).
 *
 * Kits are registered per scene id or '<scene>/<theme>'; lookup: '<scene>/<theme>' → '<scene>' → default kit
 * (flat ground + rock walls from the tile grid, instanced generic props — see defaultKit.ts).
 */
import type { BufferGeometry, Object3D, WebGLRenderer } from 'three';
import type { QualitySettings } from '../api';
import type { StepRunner } from '../core/steps';
import type { RoomLayout } from '../../sim/api';
import type { CameraRig } from '../camera/cameraRig';
import type { LightProfile } from '../lighting/profile';
import type { LightRig } from '../lighting/rig';

export interface EnvContext {
  quality: QualitySettings;
  lights: LightRig;
  camera: CameraRig;
  /** Decoration density and friends are derived from the quality; kits must respect `quality.envDetail`. */
  reducedEffects: boolean;
  /**
   * Set when the room is built behind the transition fade: queue long work here (`steps.run(generator)`) instead of
   * doing it in the kit. The room is shown once the queue is empty; it is cancelled when the room is left. Absent in
   * tests and tools — then build synchronously. InkEnvironment already does both.
   */
  steps?: StepRunner;
  /** GPU access for streaming uploads (absent without a WebGL context). */
  gpu?: { renderer: WebGLRenderer; uploadGeometry(g: BufferGeometry): void };
}

/**
 * What a kit draws itself, so that the shared layers (fx/signals) leave it alone. Defaults: a kit that implements
 * `handleHazard` draws all its hazards, its weather and the matter in its storms, a kit without it none.
 */
export interface EnvOwned {
  /** true / false for all, or a test by HazardDef id. */
  hazards?: boolean | ((def: string) => boolean);
  /** The air of the room (RoomLayout.weather, env 'weather_<id>'). */
  weather?: boolean;
  /** Matter that a storm carries through the air. The arrows and strokes on the ground stay with the shared layer. */
  wind?: boolean;
  /**
   * Share (0..1, default 1) of the room's own darkness (RoomLayout.darkness) that the shared limited sight still adds.
   * For kits whose mood already draws the night in colour. Sight limited as a rule (RoomLayout.limitedSight, env
   * 'darkness_<n>') counts in full.
   */
  sight?: number;
}

export interface EnvironmentInstance {
  /** Root object; the renderer adds / removes it from the scene. */
  readonly group: Object3D;
  readonly owns?: EnvOwned;
  /** Optional mood override for this room (else the registered profile of scene / theme is used). */
  readonly lightProfile?: LightProfile;
  /** Per-frame animation (water, fog cards, flicker …). Must not allocate. Focus is in sim coordinates. */
  update(dt: number, time: number, focusX: number, focusY: number): void;
  /** Dynamic tile change ('tile' event). */
  setTile(index: number, tile: number): void;
  /** Environment change ('env' event). Return true when handled (suppresses the default profile blend). */
  handleEnv(change: string): boolean;
  /** Hazard state change ('hazard' event). `dir`: new direction of a hazard that turned (currents, storms). */
  handleHazard?(id: number, state: 'warn' | 'on' | 'off', dur: number, dir?: number): void;
  /** A force blows over the whole room from now on (storm, tipping gravity): direction in radians, sim axes. */
  handleWind?(dir: number): void;
  /** A prop of the layout was moved ('propMove'). Entities follow the snapshots by themselves; this is for kits that draw props. */
  handlePropMove?(index: number, x: number, y: number, rot: number): void;
  /** Quality changed while the room is alive (optional; default = rebuild through setLayout). */
  setQuality?(q: QualitySettings): void;
  dispose(): void;
}

export type EnvironmentKit = (layout: RoomLayout, ctx: EnvContext) => EnvironmentInstance | Promise<EnvironmentInstance>;

const kits = new Map<string, EnvironmentKit>();
let defaultKit: EnvironmentKit | null = null;

/** Register a kit for a scene id ('fluesterwald') or a scene + theme ('fluesterwald/ruins'). */
export function registerEnvironmentKit(key: string, kit: EnvironmentKit): void {
  kits.set(key, kit);
}
export function setDefaultEnvironmentKit(kit: EnvironmentKit): void {
  defaultKit = kit;
}
export function hasEnvironmentKit(key: string): boolean {
  return kits.has(key);
}
export function resolveEnvironmentKit(scene: string, theme: string): EnvironmentKit {
  const kit = kits.get(scene + '/' + theme) ?? kits.get(scene) ?? defaultKit;
  if (!kit) throw new Error('[render] no default environment kit registered');
  return kit;
}
/** The built-in kit (useful as a fallback inside custom kits). */
export function getDefaultEnvironmentKit(): EnvironmentKit {
  if (!defaultKit) throw new Error('[render] no default environment kit registered');
  return defaultKit;
}
