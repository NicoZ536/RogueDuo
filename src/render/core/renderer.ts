/**
 * GameRenderer implementation: owns the WebGL renderer, the scene and every sub-system.
 *
 * Frame order (render()):
 *   camera → entity layer (visuals push into the shared batches) → VFX (pulses, telegraphs, layers) →
 *   close batches → environment → lights (shadow fit, point light pool) → scene pass into the HDR target →
 *   bloom + composite to the canvas.
 */
import { Color, LinearSRGBColorSpace, NoToneMapping, Scene, WebGLRenderer } from 'three';
import { DB } from '../../data/registry';
import type { SceneId } from '../../shared/ids';
import { EntKind } from '../../sim/api';
import type { RoomLayout, SimEvent } from '../../sim/api';
import type { CameraControl, FrameView, GameRenderer, PortraitOptions, QualitySettings, RenderStats, SceneStage, ViewEntity } from '../api';
import { CameraRig } from '../camera/cameraRig';
import { EntityLayer } from '../entities/layer';
import type { PlayerAppearance } from '../entities/layer';
import '../env/defaultKit';
import '../env/kits/fluesterwald';
import '../env/kits/generic';
import '../env/kits/aschelande';
import '../env/kits/shared';
import '../env/kits/hub';
import '../env/kits/training';
import '../env/kits/versunkenes_reich';
import '../env/kits/vergessene_wueste';
import '../env/kits/frostkrone';
import '../env/kits/abgrund';
import '../env/kits/finsternis';
import { resolveEnvironmentKit } from '../env/environment';
import type { EnvContext, EnvironmentInstance } from '../env/environment';
import { lastingEvents } from '../fx/signals';
import { MoodDirector } from '../lighting/moods';
import { getLightProfile } from '../lighting/profile';
import { LightRig } from '../lighting/rig';
import '../models';
import { getCharacterDepthMaterial, getInstancedPropMaterial, getPropMaterial, getCutPropMaterial, getTallPropMaterial, sharedCharacterUniforms } from '../models/material';
import { PortraitStudio } from '../portrait/studio';
import { QUALITY_PRESETS, cloneQuality, dynamicScaleRange, sanitizeQuality } from '../quality';
import { VfxSystem } from '../vfx/system';
import { ART, elementColor } from '../visualIds';
import { DynamicResolution } from './dynres';
import { PostPipeline } from './post';
import { FrameStats } from './stats';
import { StepRunner, StepsCancelled } from './steps';
import type { Steps } from './steps';
import { GeometryUploader } from './upload';
import { Warmup } from './warmup';

/** Seconds in which a finished room fades in. */
const FADE_IN = 0.35;
/** Main thread time per frame that building a room may take (ms). */
const BUILD_BUDGET_MS = 6;

export interface RendererOptions {
  quality?: QualitySettings;
}

/** Extra, non-contract surface for tooling (perf module, harness). */
export interface GameRendererInternals extends GameRenderer {
  setPlayerAppearance(player: number, appearance: PlayerAppearance): void;
  /** True from setLayout() until the new room can be drawn; the canvas shows the fade colour meanwhile. */
  readonly buildingRoom: boolean;
  /** Longest main thread slice (ms) and number of slices of the last room build. */
  readonly buildStats: { longestSlice: number; slices: number };
  /** Underlying objects for dev tools; do not use from game code. */
  readonly debug: { three: WebGLRenderer; scene: Scene; post: PostPipeline; lights: LightRig; cameraRig: CameraRig; entities: EntityLayer; vfx: VfxSystem };
}

export class Renderer implements GameRendererInternals {
  readonly canvas: HTMLCanvasElement;
  readonly camera: CameraControl;
  readonly debug: GameRendererInternals['debug'];

  private readonly three: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly post: PostPipeline;
  private readonly lights: LightRig;
  private readonly rig = new CameraRig();
  private readonly entities: EntityLayer;
  private readonly vfx: VfxSystem;
  private readonly moods = new MoodDirector();
  private readonly dynres = new DynamicResolution();
  private readonly frameStats = new FrameStats();
  private readonly background = new Color();
  private portraits: PortraitStudio | null = null;
  private readonly uploader: GeometryUploader;
  private warmup: Warmup | null = null;
  /** Build queue of the current room (first build and later refreshes). */
  private roomSteps: StepRunner | null = null;
  private building = false;
  /** Tile / hazard / mood events that arrive while the room is built; replayed when it stands. */
  private readonly deferred: SimEvent[] = [];
  private readonly warmed = new Set<string>();
  /** Keep showing the last frame while new shader variants compile (quality change). */
  private holdFrames = false;
  readonly buildStats = { longestSlice: 0, slices: 0 };
  private env: EnvironmentInstance | null = null;
  private layout: RoomLayout | null = null;
  private layoutToken = 0;
  private quality: QualitySettings;
  private options = { damageNumbers: true, screenShake: 1, reducedEffects: false, showHealthBars: true };
  private cssW = 1;
  private cssH = 1;
  private dpr = 1;
  private active = true;
  private contextLost = false;
  private disposed = false;
  private lastFrame: FrameView | null = null;
  private lastRenderAt = 0;
  private time = 0;
  private readonly onLost: (ev: Event) => void;
  private readonly onRestored: () => void;

  constructor(canvas: HTMLCanvasElement, opts?: RendererOptions) {
    this.canvas = canvas;
    this.quality = sanitizeQuality(cloneQuality(opts?.quality ?? QUALITY_PRESETS.high));
    this.three = new WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    const three = this.three;
    three.setPixelRatio(1);
    three.autoClear = true;
    three.info.autoReset = false;
    // the composite pass does tone mapping and the sRGB transfer itself: keep one program variant everywhere
    three.outputColorSpace = LinearSRGBColorSpace;
    three.toneMapping = NoToneMapping;
    three.sortObjects = true;

    this.post = new PostPipeline(three);
    this.uploader = new GeometryUploader(three);
    this.lights = new LightRig(this.scene, three);
    this.scene.background = this.background;
    this.scene.matrixWorldAutoUpdate = true;
    this.entities = new EntityLayer(this.lights, this.rig, this.quality);
    this.scene.add(this.entities.root);
    this.vfx = new VfxSystem(this.entities.context, this.entities.root);
    this.camera = this.rig;
    this.debug = { three, scene: this.scene, post: this.post, lights: this.lights, cameraRig: this.rig, entities: this.entities, vfx: this.vfx };

    this.lights.setProfile(getLightProfile('hub'));
    this.applyQuality();
    this.resize(canvas.clientWidth || canvas.width || 1, canvas.clientHeight || canvas.height || 1, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);

    this.onLost = (ev: Event) => {
      ev.preventDefault();
      this.contextLost = true;
    };
    this.onRestored = () => {
      this.contextLost = false;
      // three re-creates GPU objects lazily; sizes and shadow maps need a nudge
      this.applyQuality();
      this.resize(this.cssW, this.cssH, this.dpr);
      this.frameStats.reset();
      if (this.layout) void this.setLayout(this.layout);
    };
    canvas.addEventListener('webglcontextlost', this.onLost, false);
    canvas.addEventListener('webglcontextrestored', this.onRestored, false);
  }

  // ── settings ────────────────────────────────────────────────────────────────────────────────────────

  private applyQuality(): boolean {
    const q = this.quality;
    const variant = (q.shadows === 'low' || q.shadows === 'high' ? 's' : '-') + q.maxLights;
    const variantChanged = variant !== this.litVariant;
    this.litVariant = variant;
    this.lights.applyQuality(q);
    // 'ao' = the drawn stand-in for ambient occlusion: crease lines and diagonal contours
    const postChanged = this.post.setOptions({ bloom: q.bloom, fxaa: q.antialias === 'fxaa', vignette: q.vignette, grading: q.colorGrading, msaa: q.antialias === 'msaa', outline: q.ao ? 'full' : 'lite' });
    sharedCharacterUniforms.uDetail.value.x = q.liquids === 'full' ? 1 : 0;
    const range = dynamicScaleRange(q);
    this.dynres.configure(range.min, range.max);
    this.entities.setQuality(q);
    if (variantChanged) {
      // light counts / shadow toggles select other variants of the lit programs
      getPropMaterial().needsUpdate = true;
      getInstancedPropMaterial().needsUpdate = true;
      getTallPropMaterial().needsUpdate = true;
      getCutPropMaterial().needsUpdate = true;
      getCharacterDepthMaterial().needsUpdate = true;
    }
    return variantChanged || postChanged;
  }
  private litVariant = '';

  setQuality(q: QualitySettings): void {
    const prev = this.quality;
    this.quality = sanitizeQuality(cloneQuality(q));
    const variantChanged = this.applyQuality();
    this.resize(this.cssW, this.cssH, this.dpr);
    if (this.building) return this.requeueRoom(prev);
    if (variantChanged && this.env) this.holdForPrograms();
    if (this.env) {
      if (this.env.setQuality) this.env.setQuality(this.quality);
      else if (this.layout && (prev.envDetail !== this.quality.envDetail || prev.fog !== this.quality.fog || prev.liquids !== this.quality.liquids || prev.weather !== this.quality.weather)) {
        void this.setLayout(this.layout);
      }
    }
  }

  /** Settings changed while a room is being built: it was started with the old ones. */
  private requeueRoom(prev: QualitySettings): void {
    const q = this.quality;
    const same = prev.preset === q.preset && prev.envDetail === q.envDetail && prev.fog === q.fog && prev.liquids === q.liquids && prev.weather === q.weather && prev.particles === q.particles;
    if (!same) this.lateQuality = true;
  }
  private lateQuality = false;

  /** New program variants are compiled off the main thread; the last picture stays on screen until they are ready. */
  private holdForPrograms(): void {
    this.holdFrames = true;
    void this.compile().then(() => {
      this.holdFrames = false;
    });
  }

  getQuality(): QualitySettings {
    return cloneQuality(this.quality);
  }

  setDynamicResolution(enabled: boolean, targetFps: number): void {
    this.dynres.setEnabled(enabled, targetFps);
    this.post.setScale(this.dynres.value);
  }

  setOptions(o: { damageNumbers: boolean; screenShake: number; reducedEffects: boolean; showHealthBars: boolean }): void {
    this.options = { ...o };
    this.rig.shakeScale = Math.max(0, Math.min(2, o.screenShake)) * (o.reducedEffects ? 0.3 : 1);
    this.entities.setOptions(o.showHealthBars, o.reducedEffects);
  }

  get stage(): SceneStage {
    return this.entities.stage;
  }

  setPlayerAppearance(player: number, appearance: PlayerAppearance): void {
    this.entities.setPlayerAppearance(player, appearance);
  }

  resize(cssWidth: number, cssHeight: number, devicePixelRatio: number): void {
    this.cssW = Math.max(1, cssWidth);
    this.cssH = Math.max(1, cssHeight);
    this.dpr = devicePixelRatio > 0 ? devicePixelRatio : 1;
    const pr = Math.min(this.dpr, this.quality.maxDpr);
    const w = Math.max(1, Math.floor(this.cssW * pr));
    const h = Math.max(1, Math.floor(this.cssH * pr));
    if (this.canvas.width !== w || this.canvas.height !== h) this.three.setSize(w, h, false);
    this.post.setSize(w, h, this.quality.renderScale);
    this.post.setScale(this.dynres.value);
    this.rig.setViewport(this.cssW, this.cssH);
  }

  // ── content ─────────────────────────────────────────────────────────────────────────────────────────

  get buildingRoom(): boolean {
    return this.building;
  }

  /**
   * Leave the current room and build the next one behind the fade. The work is spread over frames (≤ 6 ms each); the
   * promise resolves when the room, its actors and all shader programs are ready to be drawn. render() may be called
   * meanwhile, it shows the fade colour. A newer setLayout() supersedes an unfinished one, whose promise resolves
   * without effect.
   */
  async setLayout(layout: RoomLayout): Promise<void> {
    const token = ++this.layoutToken;
    this.layout = layout;
    this.building = true;
    // what has happened to the room so far; the layout lives on while it is built, and those changes arrive as events
    const lasting = lastingEvents(layout);
    this.post.fade = 1;
    // everything that referenced the old room goes first
    this.roomSteps?.cancel();
    this.deferred.length = 0;
    this.entities.clear();
    this.vfx.clear();
    this.dropRoom();
    this.lights.clearLights();
    this.entities.setNpcSpots(layout.tags);
    this.entities.stage.enter(layout);
    const steps = new StepRunner({ budgetMs: BUILD_BUDGET_MS });
    this.roomSteps = steps;
    const alive = (): boolean => token === this.layoutToken && !this.disposed;
    const ctx: EnvContext = {
      quality: cloneQuality(this.quality),
      lights: this.lights,
      camera: this.rig,
      reducedEffects: this.options.reducedEffects,
      steps,
      gpu: this.contextLost ? undefined : { renderer: this.three, uploadGeometry: (g) => this.uploader.upload(g) },
    };
    this.lateQuality = false;
    let env: EnvironmentInstance | null = null;
    try {
      env = await resolveEnvironmentKit(layout.scene, layout.theme)(layout, ctx);
      await steps.idle();
    } catch (err) {
      env?.dispose();
      env = null;
      if (!alive() || err instanceof StepsCancelled) return;
      console.warn(`[render] environment kit for "${layout.scene}/${layout.theme}" failed, using the default kit`, err);
      this.lights.clearLights();
      env = await resolveEnvironmentKit('', '')(layout, ctx);
    }
    if (!alive()) {
      env.dispose(); // superseded by a newer layout
      return;
    }
    this.env = env;
    this.scene.add(env.group);
    const profile = env.lightProfile ?? getLightProfile(layout.scene, layout.theme);
    this.lights.setProfile(profile);
    this.moods.begin(profile, layout.scene, layout.theme);
    this.vfx.enterRoom(layout, env);
    this.rig.boundsW = layout.w;
    this.rig.boundsH = layout.h;
    const spawn = layout.spawns[0];
    if (spawn) this.rig.snapTo(spawn.x, spawn.y);
    else this.rig.snapTo(layout.w / 2, layout.h / 2);
    try {
      await steps.run(this.warmActors(layout.scene));
    } catch (err) {
      if (!(err instanceof StepsCancelled)) console.warn('[render] preparing actors failed', err);
    }
    if (!alive()) return;
    await this.compile();
    if (!alive()) return;
    this.buildStats.longestSlice = steps.longestSlice;
    this.buildStats.slices = steps.slices;
    this.building = false;
    this.lastRenderAt = 0;
    if (this.lateQuality) {
      this.lateQuality = false;
      if (env.setQuality) env.setQuality(this.quality);
      else return this.setLayout(layout);
    }
    // first what has happened to the room before it was built (late join, restored renderer), then what is new
    for (const e of lasting) this.handleEvent(e);
    const late = this.deferred.splice(0);
    for (const e of late) this.handleEvent(e);
  }

  private dropRoom(): void {
    if (!this.env) return;
    this.scene.remove(this.env.group);
    this.env.dispose();
    this.env = null;
  }

  async preload(scene: SceneId): Promise<void> {
    const steps = new StepRunner({ budgetMs: BUILD_BUDGET_MS });
    await steps.run(this.warmActors(scene));
    await this.compile();
  }

  /** Fill the instance pools with the heroes and the scene's enemies, one model per step (first visit only). */
  private *warmActors(scene: SceneId): Steps {
    if (!this.warmed.has('classes')) {
      for (const c of DB.classes.all()) {
        yield* this.entities.prewarmSteps(c.model, 1, null, { kind: 'class', color: c.color });
      }
      this.warmed.add('classes'); // only when complete: a superseded room stops half way
    }
    const region = DB.regions.find(scene);
    if (!region || this.warmed.has(scene)) return;
    const ids = [...region.enemies.map((e) => e.id), ...region.minibosses, region.boss];
    for (const id of ids) {
      const def = DB.enemies.find(id);
      if (!def) continue;
      yield* this.entities.prewarmSteps(def.model ?? id, def.category === 'swarmer' ? 6 : 2, null, { kind: 'enemy', category: def.category, flying: def.flying });
    }
    this.warmed.add(scene);
  }

  private async compile(): Promise<void> {
    if (this.contextLost || this.disposed) return;
    try {
      this.warmup ??= new Warmup();
      this.scene.add(this.warmup.group);
      this.three.setRenderTarget(this.post.sceneTarget);
      const ready = this.three.compileAsync(this.scene, this.rig.camera);
      this.three.setRenderTarget(null);
      const post = this.post.compile();
      this.scene.remove(this.warmup.group);
      await Promise.all([ready, post]);
      if (this.disposed || this.contextLost) return;
      // draw every specimen once: drivers finish pipelines (and the shadow pass programs) only at the first draw
      this.scene.add(this.warmup.group);
      this.three.setRenderTarget(this.post.sceneTarget);
      this.three.render(this.scene, this.rig.camera);
    } catch {
      /* compilation happens lazily on first use instead */
    } finally {
      if (this.warmup) this.scene.remove(this.warmup.group);
      if (!this.disposed) this.three.setRenderTarget(null);
    }
  }

  // ── events ──────────────────────────────────────────────────────────────────────────────────────────

  private findEntity(id: number): ViewEntity | null {
    const f = this.lastFrame;
    if (!f || !id) return null;
    for (let i = 0; i < f.count; i++) {
      const e = f.ents[i]!;
      if (e.id === id) return e;
    }
    return null;
  }

  handleEvent(e: SimEvent): void {
    if (this.disposed) return;
    if (this.building) {
      // nothing to play an effect on yet, but the room must not miss a change (events are pooled: copy)
      if (e.t === 'tile' || e.t === 'hazard' || e.t === 'env' || e.t === 'propMove') this.deferred.push({ ...e });
      return;
    }
    this.vfx.handleEvent(e);
    switch (e.t) {
      case 'damage': {
        const src = this.findEntity(e.source);
        this.entities.onDamage(e.target, src ? src.x : e.x, src ? src.y : e.y, e.amount, e.crit);
        if (this.options.damageNumbers && e.amount >= 1) {
          const target = this.findEntity(e.target);
          const onPlayer = target !== null && target.kind === EntKind.Player;
          let color: number = e.dtype === 'physical' ? ART.bone : elementColor(e.dtype);
          if (onPlayer) color = 0xff5a52;
          else if (e.shielded) color = ART.soulCyan;
          else if (e.crit) color = 0xffd66a;
          const size = e.crit ? 0.56 : e.dot ? 0.3 : 0.4;
          this.entities.numbers.spawn(e.amount, e.x, e.y, 2.55, color, size, 0, e.crit, e.dir);
        }
        break;
      }
      case 'heal':
        if (this.options.damageNumbers && e.amount >= 1) this.entities.numbers.spawn(e.amount, e.x, e.y, 2, 0xa6ec6a, 0.4, 1, false);
        break;
      case 'death':
        this.entities.onDeath(e.ent, e.dir, e.force);
        break;
      case 'spawn':
        this.entities.onSpawn(e.ent, e.how);
        break;
      case 'vfx':
        this.entities.onVfx(e.fx, e.ent);
        break;
      case 'revived':
        this.entities.onRevived(e.player, this.lastFrame);
        break;
      case 'shake':
        this.feelShake(e);
        break;
      case 'cast':
        this.entities.onCast(e.ent, e.windup, e.ability);
        // the camera leans in when somebody unleashes an ultimate
        if (DB.abilities.find(e.ability)?.slot === 'ultimate') this.rig.punch(e.ent === this.lastFrame?.localEnt ? 0.06 : 0.03, 0.45);
        break;
      case 'slowmo':
        if (!this.options.reducedEffects) this.rig.punch(e.reason === 'boss' ? 0.09 : 0.05, e.dur + 0.35);
        break;
      case 'tile':
        this.env?.setTile(e.index, e.tile);
        break;
      case 'hazard':
        this.env?.handleHazard?.(e.id, e.state, e.dur ?? 0, e.dir);
        break;
      case 'propMove':
        this.env?.handlePropMove?.(e.index, e.x, e.y, e.rot);
        break;
      case 'env': {
        if (this.env && this.env.handleEnv(e.change)) break;
        const next = this.moods.change(e.change, e.cut);
        if (next) this.lights.setProfile(next.profile, next.seconds);
        break;
      }
      default:
        break;
    }
  }

  /** Camera answer to a blow: kick along its direction, then the shake. Foreign players' hits are ignored. */
  private feelShake(e: Extract<SimEvent, { t: 'shake' }>): void {
    const own = this.vfx.localPlayer;
    if (e.player !== undefined && own >= 0 && e.player !== own) return;
    let amount = e.amount;
    if (e.x !== undefined && e.y !== undefined && e.player === undefined) {
      const dx = e.x - this.rig.focusX;
      const dy = e.y - this.rig.focusY;
      amount *= Math.max(0.15, Math.min(1, 1.35 - Math.sqrt(dx * dx + dy * dy) / 16));
    }
    if (e.dir !== undefined) this.rig.kick(Math.cos(e.dir), Math.sin(e.dir), 0.05 + 0.05 * Math.min(1, amount / 0.35));
    this.rig.shake(amount, e.dur);
    if (e.hurt === true && this.lastFrame) this.entities.onHurt(this.lastFrame.localEnt);
  }

  /** The corona's light travels with the two heroes (see ink/glsl.ts, uHero). */
  private lightHeroes(local: ViewEntity | null, partner: ViewEntity | null, dt: number): void {
    const slots = sharedCharacterUniforms.uHero.value;
    const k = 1 - Math.exp(-6 * dt);
    for (let i = 0; i < 2; i++) {
      const e = i === 0 ? local : partner;
      const v = slots[i as 0 | 1];
      if (e) {
        v.x = e.x;
        v.y = e.y;
        v.z = i === 0 ? 3.6 : 3.0;
      }
      v.w += ((e ? 1 : 0) - v.w) * k;
    }
  }

  // ── frame ───────────────────────────────────────────────────────────────────────────────────────────

  render(frame: FrameView, dt: number): void {
    if (!this.active || this.contextLost || this.disposed || this.holdFrames) return;
    if (this.building) {
      this.lastFrame = frame;
      this.post.clearToFade();
      return;
    }
    const now = performance.now();
    const interval = this.lastRenderAt > 0 ? now - this.lastRenderAt : 0;
    this.lastRenderAt = now;
    const step = dt > 0 && dt < 0.25 ? dt : dt > 0 ? 0.25 : 0;
    this.time += step;
    this.lastFrame = frame;
    if (this.post.fade > 0) this.post.fade = Math.max(0, this.post.fade - step / FADE_IN);

    // dynamic resolution (viewport only, no reallocation)
    const scale = this.dynres.update(interval, step);
    if (scale !== this.post.currentScale) this.post.setScale(scale);

    // camera follows the local player, frames the partner
    let local: ViewEntity | null = null;
    let partner: ViewEntity | null = null;
    for (let i = 0; i < frame.count; i++) {
      const e = frame.ents[i]!;
      if (e.id === frame.localEnt && frame.localEnt !== 0) local = e;
      else if (e.id === frame.partnerEnt && frame.partnerEnt !== 0) partner = e;
    }
    const rig = this.rig;
    // slow motion scales what is only presentation; positions keep following the simulation
    const shown = this.vfx.beginFrame(step, frame);
    this.entities.frameBoss(rig);
    rig.update(shown, local !== null, local ? local.x : 0, local ? local.y : 0, local ? local.vx : 0, local ? local.vy : 0, partner !== null, partner ? partner.x : 0, partner ? partner.y : 0);

    const shadowRange = rig.viewRadius;
    this.lights.shadowExtent = Math.min(34, Math.max(12, Math.ceil(shadowRange)));
    this.entities.update(frame, step, rig.focusX, rig.focusY, this.lights.shadowExtent);
    this.vfx.update(shown, frame, step);
    this.entities.finish();
    this.env?.update(step, this.time, rig.focusX, rig.focusY);
    const back = this.moods.update(step);
    if (back) this.lights.setProfile(back.profile, back.seconds);
    this.lights.update(step, rig.focusX, rig.focusY);

    const st = this.lights.state;
    this.background.copy(st.background);
    sharedCharacterUniforms.uRimColor.value.copy(st.charRimColor);
    sharedCharacterUniforms.uRimStrength.value = st.charRimStrength;
    sharedCharacterUniforms.uTime.value = this.time % 1000;
    this.lightHeroes(local, partner, step);
    this.lights.applyInk(sharedCharacterUniforms, Math.min(this.dpr, this.quality.maxDpr) * this.post.currentScale);
    sharedCharacterUniforms.uDetail.value.y = this.post.sceneHeight;
    this.post.near = rig.camera.near;
    this.post.far = rig.camera.far;

    const three = this.three;
    three.info.reset();
    this.frameStats.beginGpu(three);
    three.setRenderTarget(this.post.sceneTarget);
    three.render(this.scene, rig.camera);
    this.post.render(st.grade, this.time, null);
    this.frameStats.endGpu(three);

    this.frameStats.frame(interval, performance.now() - now, three.info.render.calls, three.info.render.triangles);
  }

  stats(): RenderStats {
    const s = this.frameStats.snapshot;
    const info = this.three.info;
    const es = this.entities.stats;
    s.geometries = info.memory.geometries;
    s.textures = info.memory.textures;
    s.programs = info.programs ? info.programs.length : 0;
    s.visibleEnts = es.visible;
    s.totalEnts = es.total;
    s.particles = this.vfx.kit.particles.used + this.vfx.kit.cards.used + this.entities.glows.used + this.entities.decals.used;
    s.lights = this.lights.lightCount;
    s.width = this.post.sceneWidth;
    s.height = this.post.sceneHeight;
    s.scale = this.post.currentScale;
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    s.heapMb = mem ? mem.usedJSHeapSize / 1048576 : -1;
    return s;
  }

  setActive(active: boolean): void {
    if (this.active === active) return;
    this.active = active;
    this.lastRenderAt = 0;
    this.frameStats.reset();
  }

  createPortrait(kind: 'class' | 'enemy' | 'npc' | 'summon', id: string, target: HTMLCanvasElement, opts: PortraitOptions): { update(dt: number): void; dispose(): void } {
    if (!this.portraits) this.portraits = new PortraitStudio(this.three, this.post);
    try {
      return this.portraits.create(kind, id, target, opts);
    } catch (err) {
      console.warn(`[render] portrait "${kind}:${id}" failed`, err);
      return { update() {}, dispose() {} };
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.roomSteps?.cancel();
    this.canvas.removeEventListener('webglcontextlost', this.onLost, false);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored, false);
    this.portraits?.dispose();
    this.dropRoom();
    this.warmup?.dispose();
    this.uploader.dispose();
    this.vfx.dispose();
    this.entities.dispose();
    this.lights.dispose();
    this.post.dispose();
    this.frameStats.dispose(this.three);
    this.three.dispose();
  }
}
