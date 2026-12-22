/**
 * Light rig: one shadow casting 'eclipse' key light with a texel-snapped frustum fitted around the camera focus,
 * hemisphere ambient, a coloured back light, and a fixed-size pool of point lights fed from any number of light
 * sources (nearest / strongest N win, with fades instead of pops).
 *
 * The number of THREE lights never changes at runtime (only on quality changes) — changing it would recompile
 * every lit material.
 */
import { Color, DirectionalLight, FogExp2, HemisphereLight, Object3D, PCFShadowMap, PointLight, Vector3 } from 'three';
import type { Scene, WebGLRenderer } from 'three';
import type { QualitySettings } from '../api';
import type { InkSharedUniforms } from '../ink/shared';
import { MAX_POINT_LIGHTS } from '../quality';
import type { LightProfile, LightState } from './profile';
import { createLightState, lerpLightState, profileToState } from './profile';

/** A light request. Coordinates are sim space (x, y on the plane, z = height). */
export interface LightSource {
  active: boolean;
  x: number;
  y: number;
  z: number;
  color: Color;
  intensity: number;
  radius: number;
  /** 0..1 flicker amount. */
  flicker: number;
  phase: number;
  /** Remaining life in seconds; < 0 = until released. */
  life: number;
  /** Total life for the fade-out envelope (transients). */
  lifeMax: number;
  /** Priority multiplier (player effects > ambience). */
  priority: number;
  /** Internal: assigned pool slot or -1. */
  slot: number;
  /** Internal: selection score / rank of the current frame. */
  score: number;
  rank: number;
}

const MAX_SOURCES = 96;
/** Empirical conversion from authoring intensity (1 = a normal torch) to candela for a light of radius r. */
const CANDELA_PER_UNIT = 0.55;

export class LightRig {
  readonly key = new DirectionalLight(0xffffff, 1);
  readonly rim = new DirectionalLight(0xffffff, 1);
  readonly hemi = new HemisphereLight(0xffffff, 0x000000, 1);
  readonly fog = new FogExp2(0x000000, 0.02);
  /** Blended state of the current frame (the renderer feeds it to the composite pass and the rim uniforms). */
  readonly state: LightState = createLightState();
  /** Half extent of the shadow frustum in metres (set by the renderer from the camera's view size). */
  shadowExtent = 16;

  private readonly from = createLightState();
  private readonly to = createLightState();
  private blendT = 1;
  private blendDur = 0;
  private readonly points: PointLight[] = [];
  private readonly slotFade: number[] = [];
  private readonly slotSource: (LightSource | null)[] = [];
  private readonly sources: LightSource[] = [];
  private activeLights = 0;
  private shadowMapSize = 1024;
  private shadowsOn = false;
  private readonly rimTarget = new Object3D();
  private readonly tmpRight = new Vector3();
  private readonly tmpUp = new Vector3();
  private readonly tmpPos = new Vector3();
  private time = 0;

  constructor(
    private readonly scene: Scene,
    private readonly renderer: WebGLRenderer | null,
  ) {
    scene.add(this.hemi, this.key, this.key.target, this.rim, this.rimTarget);
    this.rim.target = this.rimTarget;
    scene.fog = this.fog;
    const cam = this.key.shadow.camera;
    cam.near = 1;
    cam.far = 120;
    this.key.shadow.bias = -0.0012;
    this.key.shadow.normalBias = 0.06;
    for (let i = 0; i < MAX_SOURCES; i++) {
      this.sources.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        color: new Color(),
        intensity: 0,
        radius: 1,
        flicker: 0,
        phase: 0,
        life: -1,
        lifeMax: 0,
        priority: 1,
        slot: -1,
        score: 0,
        rank: 9999,
      });
    }
  }

  applyQuality(q: QualitySettings): void {
    const wantShadows = q.shadows === 'low' || q.shadows === 'high';
    this.shadowsOn = wantShadows;
    this.key.castShadow = wantShadows;
    if (this.renderer) {
      this.renderer.shadowMap.enabled = wantShadows;
      this.renderer.shadowMap.type = PCFShadowMap;
    }
    const size = q.shadows === 'low' ? Math.min(q.shadowMapSize, 1024) : q.shadowMapSize;
    if (size !== this.shadowMapSize) {
      this.shadowMapSize = size;
      this.key.shadow.mapSize.set(size, size);
      if (this.key.shadow.map) {
        this.key.shadow.map.dispose();
        this.key.shadow.map = null;
      }
    }
    this.key.shadow.radius = q.shadows === 'high' ? 1.6 : 1;
    const n = Math.min(MAX_POINT_LIGHTS, Math.max(0, q.maxLights));
    while (this.points.length < n) {
      const p = new PointLight(0xffffff, 0, 8, 2);
      p.castShadow = false;
      this.points.push(p);
      this.slotFade.push(0);
      this.slotSource.push(null);
      this.scene.add(p);
    }
    while (this.points.length > n) {
      const p = this.points.pop()!;
      this.scene.remove(p);
      p.dispose();
      const s = this.slotSource.pop();
      if (s) s.slot = -1;
      this.slotFade.pop();
    }
  }

  /** Switch to a profile, optionally blending over `seconds`. */
  setProfile(p: LightProfile, seconds = 0): void {
    if (seconds <= 0) {
      profileToState(p, this.to);
      profileToState(p, this.from);
      profileToState(p, this.state);
      this.blendT = 1;
      this.blendDur = 0;
    } else {
      lerpLightState(this.state, this.state, 0, this.from);
      profileToState(p, this.to);
      this.blendT = 0;
      this.blendDur = seconds;
    }
  }

  // ── light sources ──────────────────────────────────────────────────────────────────────────────────────

  /** Acquire a persistent source (release with releaseLight). Returns null when the table is full. */
  acquireLight(): LightSource | null {
    for (let i = 0; i < this.sources.length; i++) {
      const s = this.sources[i]!;
      if (!s.active) {
        s.active = true;
        s.life = -1;
        s.lifeMax = 0;
        s.flicker = 0;
        s.priority = 1;
        s.intensity = 0;
        s.phase = i * 1.713;
        s.slot = -1;
        return s;
      }
    }
    return null;
  }
  releaseLight(s: LightSource | null): void {
    if (!s) return;
    s.active = false;
    if (s.slot >= 0) {
      this.slotSource[s.slot] = null;
      s.slot = -1;
    }
  }
  /** Short-lived light (explosions, impacts); fades out over its life. */
  addTransient(x: number, y: number, z: number, color: number, intensity: number, radius: number, dur: number, priority = 1.5): void {
    const s = this.acquireLight();
    if (!s) return;
    s.x = x;
    s.y = y;
    s.z = z;
    s.color.setHex(color);
    s.intensity = intensity;
    s.radius = radius;
    s.life = dur;
    s.lifeMax = dur;
    s.priority = priority;
  }
  /** Drop every source (room change). */
  clearLights(): void {
    for (const s of this.sources) this.releaseLight(s);
  }

  get lightCount(): number {
    return this.activeLights;
  }

  /** Per-frame update. Focus is in sim coordinates. */
  update(dt: number, focusX: number, focusY: number): void {
    this.time += dt;
    if (this.blendT < 1) {
      this.blendT = Math.min(1, this.blendT + dt / Math.max(1e-3, this.blendDur));
      const t = this.blendT * this.blendT * (3 - 2 * this.blendT);
      lerpLightState(this.from, this.to, t, this.state);
    }
    const st = this.state;
    this.key.color.copy(st.keyColor);
    this.key.intensity = st.keyIntensity;
    this.rim.color.copy(st.rimColor);
    this.rim.intensity = st.rimIntensity;
    this.hemi.color.copy(st.skyColor);
    this.hemi.groundColor.copy(st.groundColor);
    this.hemi.intensity = st.ambientIntensity;
    this.fog.color.copy(st.fogColor);
    this.fog.density = st.fogDensity;
    this.key.shadow.intensity = st.shadowStrength;

    this.fitShadow(focusX, focusY);
    this.rimTarget.position.set(focusX, 0, focusY);
    this.rim.position.set(focusX + st.rimDir.x * 30, st.rimDir.y * 30, focusY + st.rimDir.z * 30);

    this.updatePoints(dt, focusX, focusY);
  }

  /** Stable, texel-snapped orthographic shadow frustum around the focus. */
  private fitShadow(focusX: number, focusY: number): void {
    const dir = this.state.keyDir;
    const ext = this.shadowExtent;
    const cam = this.key.shadow.camera;
    if (cam.right !== ext) {
      cam.left = -ext;
      cam.right = ext;
      cam.top = ext;
      cam.bottom = -ext;
      cam.updateProjectionMatrix();
    }
    // light-space basis
    const right = this.tmpRight.set(dir.z, 0, -dir.x);
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
    right.normalize();
    const up = this.tmpUp.crossVectors(dir, right).normalize();
    const texel = (ext * 2) / this.shadowMapSize;
    const fx = focusX;
    const fz = focusY;
    let a = fx * right.x + fz * right.z;
    let b = fx * up.x + fz * up.z;
    a = Math.round(a / texel) * texel;
    b = Math.round(b / texel) * texel;
    // snapped centre on the plane spanned by right/up through the origin
    const cx = right.x * a + up.x * b;
    const cy = right.y * a + up.y * b;
    const cz = right.z * a + up.z * b;
    const p = this.tmpPos.set(cx + dir.x * 60, cy + dir.y * 60, cz + dir.z * 60);
    this.key.position.copy(p);
    this.key.target.position.set(cx, cy, cz);
  }

  private updatePoints(dt: number, focusX: number, focusY: number): void {
    const n = this.points.length;
    const sources = this.sources;
    // score
    for (let i = 0; i < sources.length; i++) {
      const s = sources[i]!;
      if (!s.active) continue;
      if (s.life >= 0) {
        s.life -= dt;
        if (s.life <= 0) {
          this.releaseLight(s);
          continue;
        }
      }
      const dx = s.x - focusX;
      const dy = s.y - focusY;
      const d2 = dx * dx + dy * dy;
      const reach = 22 + s.radius;
      s.score = d2 > reach * reach ? 0 : (s.intensity * s.radius * s.priority) / (16 + d2);
      if (s.intensity <= 0) s.score = 0;
    }
    // rank every scoring source (number of sources with a better score); the best n keep / get a slot
    let chosen = 0;
    for (let i = 0; i < sources.length; i++) {
      const s = sources[i]!;
      s.rank = 9999;
      if (!s.active || s.score <= 0) continue;
      let rank = 0;
      for (let j = 0; j < sources.length; j++) {
        const o = sources[j]!;
        if (o.active && (o.score > s.score || (o.score === s.score && j < i))) rank++;
      }
      s.rank = rank;
    }
    for (let i = 0; i < sources.length; i++) {
      const s = sources[i]!;
      if (s.rank < n) chosen++;
      else if (s.slot >= 0) {
        this.slotSource[s.slot] = null;
        s.slot = -1;
      }
    }
    for (let i = 0; i < sources.length; i++) {
      const s = sources[i]!;
      if (s.rank >= n || s.slot >= 0) continue;
      for (let k = 0; k < n; k++) {
        if (this.slotSource[k] === null) {
          this.slotSource[k] = s;
          s.slot = k;
          this.slotFade[k] = 0;
          break;
        }
      }
    }
    const scale = this.state.pointLightScale * CANDELA_PER_UNIT;
    for (let k = 0; k < n; k++) {
      const light = this.points[k]!;
      const s = this.slotSource[k];
      if (!s) {
        light.intensity = 0;
        continue;
      }
      const fade = (this.slotFade[k] = Math.min(1, this.slotFade[k]! + dt * 7));
      let env = 1;
      if (s.lifeMax > 0) {
        const f = Math.max(0, s.life / s.lifeMax);
        env = f * f;
      }
      let fl = 1;
      if (s.flicker > 0) {
        const t = this.time;
        fl = 1 - s.flicker * (0.5 + 0.25 * Math.sin(t * 11.3 + s.phase) + 0.25 * Math.sin(t * 23.7 + s.phase * 2.1));
      }
      light.color.copy(s.color);
      light.position.set(s.x, s.z, s.y);
      light.distance = s.radius;
      light.intensity = s.intensity * s.radius * s.radius * scale * fade * env * fl;
    }
    this.activeLights = chosen;
  }

  /**
   * Write the blended ink state into the shared shader block. `pixelScale` = device pixels of the scene target per
   * CSS pixel (the hatch spacing is authored in CSS pixels so it reads the same on every display density).
   */
  applyInk(shared: InkSharedUniforms, pixelScale: number): void {
    const st = this.state;
    shared.uInk.value.copy(st.inkColor);
    shared.uCorona.value.set(st.coronaColor.r, st.coronaColor.g, st.coronaColor.b, st.coronaStrength);
    const period = Math.max(2.2, st.hatchPeriod * Math.max(0.5, pixelScale));
    // ground hatching runs along the eclipse rays: the lines' normal is perpendicular to the light azimuth
    const az = Math.atan2(st.keyDir.z, st.keyDir.x);
    shared.uHatch.value.set(period, st.hatch, az + Math.PI / 2, st.stipple);
    shared.uGlowA.value.copy(st.glowA);
    shared.uGlowB.value.copy(st.glowB);
    shared.uEclipseDirW.value.copy(st.keyDir);
    shared.uRimColor.value.copy(st.charRimColor);
    shared.uRimStrength.value = st.charRimStrength;
  }

  get shadowsEnabled(): boolean {
    return this.shadowsOn;
  }

  dispose(): void {
    this.scene.remove(this.hemi, this.key, this.key.target, this.rim, this.rimTarget);
    for (const p of this.points) {
      this.scene.remove(p);
      p.dispose();
    }
    this.points.length = 0;
    this.key.shadow.map?.dispose();
    this.key.dispose();
    this.rim.dispose();
    this.hemi.dispose();
  }
}
