/**
 * Game camera (CameraControl): pitched perspective follow camera.
 *
 * Coordinate mapping (renderer-wide): sim (x, y, z-height) → three (x, z-height→Y, y→Z). The camera sits south of
 * the focus (three +Z) looking north, so screen-up = sim −y and screen-right = sim +x at yaw 0.
 */
import { Frustum, Matrix4, PerspectiveCamera, Vector3 } from 'three';
import type { CameraControl } from '../api';
import { clamp, damp, easeInOutCubic, easeOutCubic } from '../../shared/math';

export const CAMERA_FOV = 35;
export const CAMERA_PITCH_DEG = 55;
/** Distance from the focus at zoom 1 (metres). */
export const CAMERA_DISTANCE = 15.5;
const FOCUS_HEIGHT = 0.7;
/**
 * Share of the half picture height: where a boss' head may reach (just under the boss bar with its subtitle) and how
 * low the hero may stand (between the thumbs, above the lower rim).
 */
const HEAD_LINE = 0.78;
const HERO_LINE = 0.62;
const FEET_LINE = 0.78;
const BOSS_ZOOM_MAX = 1.45;
/** Share of the half picture width a boss may fill: up to the rim on the left, up to the thumb buttons on the right. */
const BOSS_LEFT = 0.88;
const BOSS_RIGHT = 0.52;
/** The hero keeps this far inside both rims. */
const HERO_SIDE = 0.8;
const DEG = Math.PI / 180;

type Ease = 'linear' | 'inout' | 'out';

export class CameraRig implements CameraControl {
  readonly camera = new PerspectiveCamera(CAMERA_FOV, 2, 0.5, 140);
  readonly frustum = new Frustum();
  /** Current focus on the ground in sim coordinates (after smoothing, before shake). */
  focusX = 0;
  focusY = 0;
  /** Effective camera distance of this frame. */
  distance = CAMERA_DISTANCE;
  /** User option multiplier for shake. */
  shakeScale = 1;
  /** Optional room bounds (sim coords) used to keep the view inside large rooms. */
  boundsW = 0;
  boundsH = 0;
  /** Dev tooling only (look-dev harness): override the camera pitch in degrees; null = the game pitch. */
  devPitchDeg: number | null = null;

  private _yaw = 0;
  private userZoom = 1;
  private cssW = 1;
  private cssH = 1;
  private initialised = false;
  private lookX = 0;
  private lookY = 0;
  private pairZoom = 1;
  private pairShiftX = 0;
  private pairShiftY = 0;
  // boss framing: the big figure belongs into the picture, head included
  private bossOn = false;
  private bossX = 0;
  private bossY = 0;
  private bossTop = 0;
  private bossBlend = 0;
  // cutscene override
  private cutActive = false;
  private cutBlend = 0; // 0 = follow, 1 = cutscene
  private cutBlendFrom = 0;
  private cutBlendTo = 0;
  private cutBlendT = 1;
  private cutBlendDur = 0;
  private cutFromX = 0;
  private cutFromY = 0;
  private cutFromZoom = 1;
  private cutToX = 0;
  private cutToY = 0;
  private cutToZoom = 1;
  private cutX = 0;
  private cutY = 0;
  private cutZoom = 1;
  private cutT = 1;
  private cutDur = 0;
  private cutEase: Ease = 'inout';
  private cutResolve: (() => void) | null = null;
  // shake
  private trauma = 0;
  private traumaDecay = 1;
  private shakeTime = 0;
  // directional kick (metres on the ground) and zoom impulse, both spring back
  private kickX = 0;
  private kickY = 0;
  private punchAmount = 0;
  private punchT = 0;
  private punchDur = 1;
  // scratch
  private readonly v = new Vector3();
  private readonly v2 = new Vector3();
  private readonly m = new Matrix4();

  get yaw(): number {
    return this._yaw;
  }
  /** Renderer-internal: rotate the camera around the focus (radians). */
  setYaw(yaw: number): void {
    this._yaw = yaw;
  }

  setViewport(cssW: number, cssH: number): void {
    this.cssW = Math.max(1, cssW);
    this.cssH = Math.max(1, cssH);
    this.camera.aspect = this.cssW / this.cssH;
    this.camera.updateProjectionMatrix();
  }

  setZoom(zoom: number): void {
    this.userZoom = clamp(Number.isFinite(zoom) ? zoom : 1, 0.8, 1.3);
  }

  moveTo(x: number, y: number, zoom: number, dur: number, ease: Ease = 'inout'): Promise<void> {
    if (this.cutResolve) {
      this.cutResolve();
      this.cutResolve = null;
    }
    const startX = this.cutActive ? this.cutX : this.focusX;
    const startY = this.cutActive ? this.cutY : this.focusY;
    const startZoom = this.cutActive ? this.cutZoom : this.userZoom / this.pairZoom;
    this.cutFromX = startX;
    this.cutFromY = startY;
    this.cutFromZoom = startZoom;
    this.cutX = startX;
    this.cutY = startY;
    this.cutZoom = startZoom;
    this.cutToX = x;
    this.cutToY = y;
    this.cutToZoom = clamp(zoom || 1, 0.3, 6);
    this.cutT = 0;
    this.cutDur = Math.max(0, dur);
    this.cutEase = ease;
    this.cutActive = true;
    this.cutBlendFrom = this.cutBlend;
    this.cutBlendTo = 1;
    this.cutBlendT = 1;
    this.cutBlend = 1;
    return new Promise<void>((resolve) => {
      if (this.cutDur <= 0) {
        this.cutX = x;
        this.cutY = y;
        this.cutZoom = this.cutToZoom;
        this.cutT = 1;
        resolve();
      } else {
        this.cutResolve = resolve;
      }
    });
  }

  release(dur = 0.5): void {
    if (!this.cutActive) return;
    if (this.cutResolve) {
      this.cutResolve();
      this.cutResolve = null;
    }
    this.cutBlendFrom = this.cutBlend;
    this.cutBlendTo = 0;
    this.cutBlendT = dur > 0 ? 0 : 1;
    this.cutBlendDur = dur;
    if (dur <= 0) {
      this.cutBlend = 0;
      this.cutActive = false;
    }
  }

  shake(amount: number, dur: number): void {
    if (!(amount > 0)) return;
    this.trauma = Math.min(1, this.trauma + amount);
    this.traumaDecay = this.trauma / Math.max(0.05, dur);
  }

  /** Short push along a blow: `metres` (0.06-0.1 is plenty), springs back in about 0.12 s. Uses the shake option. */
  kick(dirX: number, dirY: number, metres: number): void {
    const l = Math.sqrt(dirX * dirX + dirY * dirY);
    if (!(l > 1e-6) || !(metres > 0)) return;
    this.kickX += (dirX / l) * metres;
    this.kickY += (dirY / l) * metres;
    const m = Math.sqrt(this.kickX * this.kickX + this.kickY * this.kickY);
    if (m > 0.16) {
      this.kickX *= 0.16 / m;
      this.kickY *= 0.16 / m;
    }
  }

  /** Zoom impulse: moves in by `amount` (0.05 = 5 %), holds for a breath and eases back within `dur`. */
  punch(amount: number, dur: number): void {
    if (!(amount > 0) || amount < this.punchNow()) return;
    this.punchAmount = Math.min(0.12, amount);
    this.punchT = 0;
    this.punchDur = Math.max(0.1, dur);
  }

  private punchNow(): number {
    if (this.punchAmount <= 0) return 0;
    const u = this.punchT / this.punchDur;
    if (u >= 1) return 0;
    const inn = Math.min(1, u / 0.16);
    const out = u < 0.3 ? 1 : 1 - (u - 0.3) / 0.7;
    return this.punchAmount * inn * (2 - inn) * out * out * (3 - 2 * out);
  }

  /** Boss or warden to keep in the picture this frame: ground position and height of the head (m); top 0 = none. */
  setBoss(x: number, y: number, top: number): void {
    this.bossOn = top > 0;
    if (!this.bossOn) return;
    this.bossX = x;
    this.bossY = y;
    this.bossTop = top;
  }

  /** Jump to a position without smoothing (room change, first frame). */
  snapTo(x: number, y: number): void {
    this.focusX = x;
    this.focusY = y;
    this.lookX = 0;
    this.lookY = 0;
    this.pairZoom = 1;
    this.pairShiftX = 0;
    this.pairShiftY = 0;
    this.bossOn = false;
    this.bossBlend = 0;
    this.initialised = true;
  }

  /**
   * Advance the camera. `hasLocal` false keeps the last focus. Velocities are m/s (look-ahead).
   */
  update(dt: number, hasLocal: boolean, lx: number, ly: number, lvx: number, lvy: number, hasPartner: boolean, px: number, py: number): void {
    const cam = this.camera;
    const tanV = Math.tan((CAMERA_FOV * DEG) / 2);
    // keep a minimum horizontal view on narrow screens by pulling back
    const aspect = cam.aspect;
    const aspectPull = aspect < 1.7 ? Math.min(1.9, 1.7 / Math.max(0.5, aspect)) : 1;
    let targetX = this.focusX;
    let targetY = this.focusY;

    if (hasLocal) {
      if (!this.initialised) this.snapTo(lx, ly);
      // velocity look-ahead (smoothed so direction flips do not jerk the camera)
      const la = 0.28;
      const lax = clamp(lvx * la, -1.6, 1.6);
      const lay = clamp(lvy * la, -1.2, 1.2);
      this.lookX = damp(this.lookX, lax, 3.2, dt);
      this.lookY = damp(this.lookY, lay, 3.2, dt);

      // partner framing: shift towards the midpoint and zoom out, both limited
      let shiftX = 0;
      let shiftY = 0;
      let wantPair = 1;
      if (hasPartner) {
        const dx = px - lx;
        const dy = py - ly;
        shiftX = clamp(dx * 0.5, -4.5, 4.5);
        shiftY = clamp(dy * 0.5, -3.2, 3.2);
        const d0 = (CAMERA_DISTANCE / this.userZoom) * aspectPull;
        const halfW = d0 * tanV * aspect * 0.78;
        const halfH = ((d0 * tanV) / Math.sin(CAMERA_PITCH_DEG * DEG)) * 0.7;
        const need = Math.max(Math.abs(dx - shiftX) / halfW, Math.abs(dy - shiftY) / halfH, (Math.abs(dx) * 0.5) / halfW, (Math.abs(dy) * 0.5) / halfH);
        wantPair = clamp(need, 1, 1.38);
      }
      if (this.bossOn) {
        const d0 = (CAMERA_DISTANCE / this.userZoom) * aspectPull;
        const dx = this.bossX - lx;
        const north = ly - this.bossY;
        // a boss far off (the hero runs away) must not drag the picture along
        const near = 1 - clamp((Math.hypot(dx, north) - 15) / 5, 0, 1);
        const sp = Math.sin(CAMERA_PITCH_DEG * DEG);
        const cp = Math.cos(CAMERA_PITCH_DEG * DEG);
        const hh = this.bossTop - FOCUS_HEIGHT;
        // Picture height of a point = up / (depth * tanV). Northern limit: the head stays below HEAD_LINE while the
        // hero stays above HERO_LINE; both are linear in the distance, so the smallest one that fits is exact.
        const t = HEAD_LINE * tanV;
        const b = HERO_LINE * tanV;
        const headK = sp - t * cp;
        const perDist = b / (sp + b * cp);
        const headFree = t / headK;
        const headCost = (hh * (cp + t * sp)) / headK;
        const needDist = (north + headCost) / (perDist + headFree);
        // sideways: the whole figure stands between the left rim and the thumb buttons, the hero beside it
        const body = clamp(this.bossTop * 0.36, 0.8, 2.6);
        const spanNeed = dx > 0 ? (dx + body) / (HERO_SIDE + BOSS_RIGHT) : (body - dx) / (HERO_SIDE + BOSS_LEFT);
        const needWide = spanNeed / (tanV * aspect);
        wantPair = Math.max(wantPair, clamp(1 + (Math.max(needDist, needWide) / d0 - 1) * near, 1, BOSS_ZOOM_MAX));
        const dist = d0 * wantPair;
        const maxNorth = perDist * dist;
        const minNorth = north + headCost - headFree * dist;
        const lo = Math.min(minNorth, maxNorth) * near;
        // a boss south of the hero: its feet stay above the lower edge
        const f = FEET_LINE * tanV;
        const hi = north + (f / (sp + f * cp)) * dist;
        shiftY = -clamp(-shiftY, lo, near > 0 ? Math.max(lo, hi) : Infinity);
        // no further than needed, so the picture rests while the hero circles the boss; the hero comes first
        const half = dist * tanV * aspect;
        const side = clamp(shiftX, dx + body - BOSS_RIGHT * half, Math.max(dx + body - BOSS_RIGHT * half, dx - body + BOSS_LEFT * half));
        shiftX += (clamp(side, -HERO_SIDE * half, HERO_SIDE * half) - shiftX) * near;
      }
      this.bossBlend = damp(this.bossBlend, this.bossOn ? 1 : 0, 2, dt);
      this.pairShiftX = damp(this.pairShiftX, shiftX, 2.6, dt);
      this.pairShiftY = damp(this.pairShiftY, shiftY, 2.6, dt);
      this.pairZoom = damp(this.pairZoom, wantPair, wantPair > this.pairZoom ? 2.4 : 1.2, dt);

      targetX = lx + this.lookX + this.pairShiftX;
      targetY = ly + this.lookY + this.pairShiftY;
      this.focusX = damp(this.focusX, targetX, 9, dt);
      this.focusY = damp(this.focusY, targetY, 9, dt);
    }

    let fx = this.focusX;
    let fy = this.focusY;
    let dist = ((CAMERA_DISTANCE * this.pairZoom) / this.userZoom) * aspectPull;

    // room bounds: keep the view centre inside rooms that are larger than the view
    if (this.boundsW > 0 && this.boundsH > 0) {
      const halfW = dist * tanV * aspect * 0.62;
      const halfH = ((dist * tanV) / Math.sin(CAMERA_PITCH_DEG * DEG)) * 0.55;
      // a boss at the eastern or western wall: the picture may follow it beyond the wall, as far as the figure needs
      const wide = dist * tanV * aspect;
      const body = clamp(this.bossTop * 0.36, 0.8, 2.6);
      const slack = this.bossBlend * halfW * 0.6;
      const west = halfW - clamp(halfW - (this.bossX - body + BOSS_LEFT * wide), 0, slack);
      const east = this.boundsW - halfW + clamp(this.bossX + body - BOSS_RIGHT * wide - (this.boundsW - halfW), 0, slack);
      fx = this.boundsW > halfW * 2 ? clamp(fx, west, east) : this.boundsW * 0.5;
      // a boss at the northern wall needs the air above the wall
      const north = halfH * (1 - 0.6 * this.bossBlend);
      fy = this.boundsH > halfH * 2 ? clamp(fy, north, this.boundsH - halfH) : fy;
    }

    // cutscene override
    if (this.cutActive) {
      if (this.cutT < 1) {
        this.cutT = Math.min(1, this.cutT + dt / Math.max(1e-3, this.cutDur));
        const k = this.cutEase === 'linear' ? this.cutT : this.cutEase === 'out' ? easeOutCubic(this.cutT) : easeInOutCubic(this.cutT);
        this.cutX = this.cutFromX + (this.cutToX - this.cutFromX) * k;
        this.cutY = this.cutFromY + (this.cutToY - this.cutFromY) * k;
        this.cutZoom = this.cutFromZoom + (this.cutToZoom - this.cutFromZoom) * k;
        if (this.cutT >= 1 && this.cutResolve) {
          const r = this.cutResolve;
          this.cutResolve = null;
          r();
        }
      }
      if (this.cutBlendT < 1) {
        this.cutBlendT = Math.min(1, this.cutBlendT + dt / Math.max(1e-3, this.cutBlendDur));
        this.cutBlend = this.cutBlendFrom + (this.cutBlendTo - this.cutBlendFrom) * easeInOutCubic(this.cutBlendT);
        if (this.cutBlendT >= 1 && this.cutBlendTo === 0) this.cutActive = false;
      }
      const b = this.cutBlend;
      const cutDist = (CAMERA_DISTANCE / this.cutZoom) * aspectPull;
      fx += (this.cutX - fx) * b;
      fy += (this.cutY - fy) * b;
      dist += (cutDist - dist) * b;
    }
    if (this.punchAmount > 0) {
      this.punchT += dt;
      dist *= 1 - this.punchNow() * Math.min(1, this.shakeScale);
      if (this.punchT >= this.punchDur) this.punchAmount = 0;
    }
    this.distance = dist;

    // directional kick first, then shake (trauma²), both scaled by the user option
    let sx = this.kickX * this.shakeScale;
    let sy = this.kickY * this.shakeScale;
    if (this.kickX !== 0 || this.kickY !== 0) {
      const k = Math.exp(-dt / 0.045);
      this.kickX *= k;
      this.kickY *= k;
      if (Math.abs(this.kickX) + Math.abs(this.kickY) < 1e-4) this.kickX = this.kickY = 0;
    }
    let roll = 0;
    if (this.trauma > 0) {
      this.shakeTime += dt;
      const t = this.shakeTime;
      const a = this.trauma * this.trauma * this.shakeScale;
      sx += (Math.sin(t * 61.3 + 1.7) + Math.sin(t * 37.1) * 0.6) * 0.22 * a;
      sy += (Math.sin(t * 53.9 + 4.1) + Math.sin(t * 29.3 + 2.2) * 0.6) * 0.22 * a;
      roll = Math.sin(t * 43.7 + 0.5) * 0.012 * a;
      this.trauma = Math.max(0, this.trauma - this.traumaDecay * dt);
    }

    const pitch = (this.devPitchDeg ?? CAMERA_PITCH_DEG) * DEG;
    const back = Math.cos(pitch) * dist;
    const up = Math.sin(pitch) * dist;
    const cy = Math.cos(this._yaw);
    const sn = Math.sin(this._yaw);
    const tx = fx + sx;
    const tz = fy + sy;
    cam.position.set(tx + sn * back, FOCUS_HEIGHT + up, tz + cy * back);
    this.v.set(tx, FOCUS_HEIGHT, tz);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.v);
    if (roll !== 0) cam.rotateZ(roll);
    cam.updateMatrixWorld(true);
    this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.m);
  }

  /** Radius (metres on the ground) that safely covers everything visible; used for shadow fitting / LOD. */
  get viewRadius(): number {
    const tanV = Math.tan((CAMERA_FOV * DEG) / 2);
    const halfW = this.distance * tanV * this.camera.aspect;
    const halfH = (this.distance * tanV) / Math.sin(CAMERA_PITCH_DEG * DEG);
    return Math.sqrt(halfW * halfW + halfH * halfH) * 1.08;
  }

  worldToScreen(x: number, y: number, z: number, out: { x: number; y: number }): boolean {
    const v = this.v2.set(x, z, y).applyMatrix4(this.camera.matrixWorldInverse);
    const behind = v.z > -this.camera.near;
    v.applyMatrix4(this.camera.projectionMatrix);
    out.x = (v.x * 0.5 + 0.5) * this.cssW;
    out.y = (-v.y * 0.5 + 0.5) * this.cssH;
    return !behind;
  }

  screenToGround(sx: number, sy: number, out: { x: number; y: number }): boolean {
    const cam = this.camera;
    const v = this.v2.set((sx / this.cssW) * 2 - 1, -((sy / this.cssH) * 2 - 1), 0.5).unproject(cam);
    const ox = cam.position.x;
    const oy = cam.position.y;
    const oz = cam.position.z;
    const dx = v.x - ox;
    const dy = v.y - oy;
    const dz = v.z - oz;
    if (dy >= -1e-6) return false;
    const t = -oy / dy;
    out.x = ox + dx * t;
    out.y = oz + dz * t;
    return true;
  }

  /** Sphere visibility test in sim coordinates. */
  sphereVisible(x: number, y: number, z: number, radius: number): boolean {
    const planes = this.frustum.planes;
    for (let i = 0; i < 6; i++) {
      const p = planes[i]!;
      if (p.normal.x * x + p.normal.y * z + p.normal.z * y + p.constant < -radius) return false;
    }
    return true;
  }
}
