/**
 * MovePredictor — client-side prediction of the local player's movement.
 *
 * The client applies its own inputs immediately with the same `stepMovement` the host simulation uses, remembers
 * every applied step, and corrects itself whenever a snapshot reports the authoritative position together with
 * the last input the host has processed (`Snapshot.ackSeq`):
 *
 *   error  < 2 cm    nothing to do
 *   error  < 0.25 m  the predicted path is nudged towards the host (25 % per snapshot) — absorbs the unavoidable
 *                    ±1 tick ambiguity of "which input was active for how many host ticks"
 *   larger           rewind to the authoritative position and replay the still unacknowledged inputs; the visual
 *                    position blends over ~100 ms, or snaps when it is further than `snapDistance` away
 *
 * Only tiles and props are predicted (what stepMovement knows). Knock-backs, roots, pushes by other units and
 * ability movement come from the host and show up as corrections. `forceMove` lets the app predict a dash.
 */
import type { PlayerHud, PlayerInput, RoomLayout, Snapshot } from '../../sim/api';
import { circleBlocked, moveCircle, stepMovement, type MoveParams, type MoveState, type PropRadiusFn } from '../../sim/movement';

export interface PredictorOptions {
  /** Collision radius per PropDef id (from the data registry). Without it props are ignored. */
  propRadius?: PropRadiusFn;
  /** Fixed prediction step in seconds (default 1/60 = the simulation step). */
  simDt?: number;
  /** Corrections are blended over roughly this many seconds (default 0.1). */
  smoothTime?: number;
  /** Corrections larger than this snap immediately (default 3 m). */
  snapDistance?: number;
  /** Errors below this are handled by gentle nudging instead of a replay (default 0.25 m). */
  softTolerance?: number;
}

const HISTORY = 256;
const FLAG_INVERTED = 1;
const FLAG_FLYING = 2;
const FLAG_FORCED = 4;
const FLAG_FORCED_END = 8;
/** The forced movement was a teleport (one tick): no speed is left afterwards. */
const FLAG_TELEPORT = 16;
/** Grip override of the ground (MoveParams.slip). */
const FLAG_SLICK = 32;
const FLAG_SURE = 64;
/** Share of the dash velocity that is left when it ends (same as the host, players/control.ts). */
const FORCE_EXIT = 0.25;

export class MovePredictor {
  /** Position / velocity to render (prediction + correction blending). */
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  /** Diagnostics. */
  readonly stats = { ticks: 0, replays: 0, nudges: 0, snaps: 0, lastError: 0, pending: 0 };

  private readonly dt: number;
  private readonly smoothTime: number;
  private readonly snapDistance: number;
  private readonly softTolerance: number;
  private readonly propRadius: PropRadiusFn | undefined;
  private layout: RoomLayout | null = null;
  private deadProps: ReadonlySet<number> | undefined;

  private readonly state: MoveState = { x: 0, y: 0, vx: 0, vy: 0 };
  private prevX = 0;
  private prevY = 0;
  private readonly params: MoveParams = { speed: 0, radius: 0.45, flying: false, inverted: false };
  private readonly replayState: MoveState = { x: 0, y: 0, vx: 0, vy: 0 };
  private initialised = false;

  // history ring of applied steps (one entry per tick)
  private readonly hSeq = new Float64Array(HISTORY);
  private readonly hMx = new Float32Array(HISTORY);
  private readonly hMy = new Float32Array(HISTORY);
  private readonly hSpeed = new Float32Array(HISTORY);
  private readonly hRadius = new Float32Array(HISTORY);
  private readonly hFlags = new Uint8Array(HISTORY);
  // state after the step
  private readonly hX = new Float64Array(HISTORY);
  private readonly hY = new Float64Array(HISTORY);
  private readonly hVx = new Float32Array(HISTORY);
  private readonly hVy = new Float32Array(HISTORY);
  private head = 0; // next write index
  private count = 0;

  // visual correction offset (render = state + offset), decays to zero
  private offX = 0;
  private offY = 0;
  private lastTick = -1;

  // forced movement (dash prediction)
  private forceTicks = 0;
  private forceVx = 0;
  private forceVy = 0;
  private forceFlying = false;
  private forceTeleport = false;

  constructor(opts: PredictorOptions = {}) {
    this.dt = opts.simDt ?? 1 / 60;
    this.smoothTime = opts.smoothTime ?? 0.1;
    this.snapDistance = opts.snapDistance ?? 3;
    this.softTolerance = opts.softTolerance ?? 0.25;
    this.propRadius = opts.propRadius;
  }

  /** Set the room (null disables collision → prediction is paused until a layout is known). */
  setLayout(layout: RoomLayout | null, deadProps?: ReadonlySet<number>): void {
    this.layout = layout;
    this.deadProps = deadProps;
    this.count = 0;
    this.initialised = false;
    this.lastTick = -1;
  }

  /** Hard set (spawn, room change, teleport). */
  reset(x: number, y: number): void {
    this.state.x = this.prevX = this.x = x;
    this.state.y = this.prevY = this.y = y;
    this.state.vx = this.state.vy = this.vx = this.vy = 0;
    this.offX = this.offY = 0;
    this.count = 0;
    this.forceTicks = 0;
    this.initialised = true;
  }

  get ready(): boolean {
    return this.initialised && this.layout !== null;
  }

  /**
   * Predict an ability movement: for `duration` seconds the player moves with (vx, vy) regardless of the stick
   * (e.g. a dash). Recorded in the history, so reconciliation replays it.
   */
  forceMove(vx: number, vy: number, duration: number, flying = false): void {
    this.forceTicks = Math.max(1, Math.round(duration / this.dt));
    this.forceVx = vx;
    this.forceVy = vy;
    this.forceFlying = flying;
    this.forceTeleport = this.forceTicks === 1;
  }

  /**
   * Apply one fixed step with the input that is sent to the host (call once per simulation tick; keep sending
   * the same `input.seq` for several ticks if inputs are produced at a lower rate). `hud` supplies the current
   * move speed, radius and move flags.
   */
  tick(input: PlayerInput, hud: Pick<PlayerHud, 'moveSpeed' | 'radius' | 'moveFlags'>): void {
    const layout = this.layout;
    if (!layout || !this.initialised) return;
    // exactly the values the host decodes (see inputCodec.quantizeInput)
    let mx = Math.round(input.mx * 127);
    let my = Math.round(input.my * 127);
    mx = (mx < -127 ? -127 : mx > 127 ? 127 : mx) / 127;
    my = (my < -127 ? -127 : my > 127 ? 127 : my) / 127;

    const slip = hud.moveFlags.slip ?? 0;
    let flags = (hud.moveFlags.inverted ? FLAG_INVERTED : 0) | (hud.moveFlags.flying ? FLAG_FLYING : 0) | (slip > 0 ? FLAG_SLICK : slip < 0 ? FLAG_SURE : 0);
    let speed = hud.moveSpeed;
    if (this.forceTicks > 0) {
      this.forceTicks--;
      flags = FLAG_FORCED | (this.forceFlying ? FLAG_FLYING : 0) | (this.forceTicks === 0 ? FLAG_FORCED_END : 0) | (this.forceTeleport ? FLAG_TELEPORT : 0);
      mx = this.forceVx;
      my = this.forceVy;
      speed = 0;
    }
    const s = this.state;
    this.prevX = s.x;
    this.prevY = s.y;
    this.step(s, mx, my, speed, hud.radius, flags, layout);

    const i = this.head;
    this.hSeq[i] = input.seq;
    this.hMx[i] = mx;
    this.hMy[i] = my;
    this.hSpeed[i] = speed;
    this.hRadius[i] = hud.radius;
    this.hFlags[i] = flags;
    this.hX[i] = s.x;
    this.hY[i] = s.y;
    this.hVx[i] = s.vx;
    this.hVy[i] = s.vy;
    this.head = (i + 1) % HISTORY;
    if (this.count < HISTORY) this.count++;
    this.stats.ticks++;
    this.stats.pending = this.count;
  }

  private step(s: MoveState, mx: number, my: number, speed: number, radius: number, flags: number, layout: RoomLayout): void {
    const p = this.params;
    p.radius = radius;
    p.flying = (flags & FLAG_FLYING) !== 0;
    if (flags & FLAG_FORCED) {
      // like the host's dash: straight through props, stopped by walls only
      moveCircle(s, mx * this.dt, my * this.dt, radius, layout, p.flying);
      const keep = flags & FLAG_TELEPORT ? 0 : flags & FLAG_FORCED_END ? FORCE_EXIT : 1;
      s.vx = mx * keep;
      s.vy = my * keep;
      return;
    }
    p.speed = speed;
    p.inverted = (flags & FLAG_INVERTED) !== 0;
    p.slip = flags & FLAG_SLICK ? 1 : flags & FLAG_SURE ? -1 : 0;
    stepMovement(s, mx, my, p, layout, this.dt, this.propRadius, this.deadProps);
  }

  /**
   * Compare with the authoritative state in a (possibly partial) snapshot. Ignored when the snapshot does not
   * contain the local player or is not newer than the last one used.
   */
  reconcile(snap: Snapshot, localPlayer: number): void {
    const ent = snap.playerEnt[localPlayer as 0 | 1];
    if (!ent || snap.tick <= this.lastTick) return;
    const ents = snap.ents;
    for (let i = 0; i < snap.count; i++) {
      const e = ents[i]!;
      if (e.id === ent) {
        this.lastTick = snap.tick;
        this.reconcileAt(snap.ackSeq[localPlayer as 0 | 1], e.x, e.y);
        return;
      }
    }
  }

  /** Reconcile against an authoritative position that reflects all inputs up to and including `ackSeq`. */
  reconcileAt(ackSeq: number, ax: number, ay: number): void {
    const layout = this.layout;
    if (!layout) return;
    if (!this.initialised) {
      this.reset(ax, ay);
      return;
    }
    // drop acknowledged history, remember the newest acknowledged entry
    let ackIdx = -1;
    while (this.count > 0) {
      const oldest = (this.head - this.count + HISTORY) % HISTORY;
      if (this.hSeq[oldest]! > ackSeq) break;
      ackIdx = oldest;
      this.count--;
    }
    this.stats.pending = this.count;

    // what we predicted for the moment the host is reporting
    let px: number;
    let py: number;
    let pvx: number;
    let pvy: number;
    if (ackIdx >= 0) {
      px = this.hX[ackIdx]!;
      py = this.hY[ackIdx]!;
      pvx = this.hVx[ackIdx]!;
      pvy = this.hVy[ackIdx]!;
    } else if (this.count === 0) {
      // nothing pending and nothing newly acknowledged: we are standing where the host should have us
      px = this.state.x;
      py = this.state.y;
      pvx = this.state.vx;
      pvy = this.state.vy;
    } else {
      return; // the host has not processed anything new since the last reconciliation
    }
    const ex = ax - px;
    const ey = ay - py;
    const err = Math.sqrt(ex * ex + ey * ey);
    this.stats.lastError = err;
    if (err < 0.02) return;

    const beforeX = this.state.x;
    const beforeY = this.state.y;
    if (err < this.softTolerance) {
      // gentle convergence: shift the whole predicted path a little
      const k = 0.25;
      const sx = ex * k;
      const sy = ey * k;
      // never nudge into a wall (the host position is valid, but the blend of two valid positions may not be)
      if (circleBlocked(layout, this.state.x + sx, this.state.y + sy, this.params.radius, !!this.params.flying)) return;
      this.state.x += sx;
      this.state.y += sy;
      this.prevX += sx;
      this.prevY += sy;
      for (let j = 0; j < this.count; j++) {
        const idx = (this.head - 1 - j + HISTORY) % HISTORY;
        this.hX[idx] = this.hX[idx]! + sx;
        this.hY[idx] = this.hY[idx]! + sy;
      }
      this.stats.nudges++;
    } else {
      // rewind + replay
      const r = this.replayState;
      r.x = ax;
      r.y = ay;
      r.vx = pvx;
      r.vy = pvy;
      for (let j = this.count - 1; j >= 0; j--) {
        const idx = (this.head - 1 - j + HISTORY) % HISTORY;
        this.step(r, this.hMx[idx]!, this.hMy[idx]!, this.hSpeed[idx]!, this.hRadius[idx]!, this.hFlags[idx]!, layout);
        this.hX[idx] = r.x;
        this.hY[idx] = r.y;
        this.hVx[idx] = r.vx;
        this.hVy[idx] = r.vy;
      }
      const s = this.state;
      s.x = r.x;
      s.y = r.y;
      s.vx = r.vx;
      s.vy = r.vy;
      this.prevX = r.x;
      this.prevY = r.y;
      this.stats.replays++;
    }
    // keep the rendered position continuous: whatever the state moved by is added to the decaying offset
    this.offX += beforeX - this.state.x;
    this.offY += beforeY - this.state.y;
    if (this.offX * this.offX + this.offY * this.offY > this.snapDistance * this.snapDistance) {
      this.offX = 0;
      this.offY = 0;
      this.stats.snaps++;
    }
  }

  /**
   * Update the render position. Call once per rendered frame.
   * @param frameDt seconds since the previous frame
   * @param alpha   fraction of the current fixed step that has elapsed (accumulator / simDt), 0..1
   */
  present(frameDt: number, alpha = 1): void {
    if (!this.initialised) return;
    // exponential decay: ~86 % of a correction is gone after `smoothTime`, ~98 % after twice that
    const keep = frameDt > 0 ? Math.exp((-2 * frameDt) / this.smoothTime) : 1;
    this.offX *= keep;
    this.offY *= keep;
    if (this.offX * this.offX + this.offY * this.offY < 1e-8) {
      this.offX = 0;
      this.offY = 0;
    }
    const a = alpha < 0 ? 0 : alpha > 1 ? 1 : alpha;
    this.x = this.prevX + (this.state.x - this.prevX) * a + this.offX;
    this.y = this.prevY + (this.state.y - this.prevY) * a + this.offY;
    this.vx = this.state.vx;
    this.vy = this.state.vy;
  }

  /** Raw predicted position (without correction blending). */
  get predictedX(): number {
    return this.state.x;
  }
  get predictedY(): number {
    return this.state.y;
  }
}
