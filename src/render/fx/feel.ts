/**
 * CombatFeel: the clock of the presentation. The simulation never stops and never slows down; what a blow feels like
 * is made here, locally on each device (docs/GAME_FEEL.md §7.3):
 *   hit stop     only attacker and targets freeze; overlapping stops take the maximum
 *   slow motion  animations, particles and camera run at `scale` for `dur` real seconds, then catch up (max 1.5x)
 *   stagger      state of the stagger bars, fed by 'stagger' events
 * Pure logic without Three.js; unit tested in tests/unit/render/feel.test.ts.
 */
import type { SimEvent } from '../../sim/api';

/** Longest freeze the renderer accepts, in seconds. */
export const MAX_HITSTOP = 0.12;
/** A lagging animation clock runs at most this much faster while it catches up. */
export const CATCH_UP = 0.5;

const SLOTS = 32;

interface Frozen {
  ent: number;
  left: number;
}
export interface Stagger {
  ent: number;
  value: number;
  /** Seconds the bar stays open (> 0 = broken). */
  open: number;
  /** Total open time, for the draining bar. */
  openDur: number;
  /** 1 → 0 flash after a change. */
  flash: number;
}

export class CombatFeel {
  /** "Reduce effects": no hit stop, no slow motion. */
  reduced = false;
  /** Speed of effects, animations and camera this frame (1 = real time). */
  worldRate = 1;
  private readonly frozen: Frozen[] = [];
  private readonly staggers: Stagger[] = [];
  private allLeft = 0;
  private slowLeft = 0;
  private slowScale = 1;

  constructor() {
    for (let i = 0; i < SLOTS; i++) {
      this.frozen.push({ ent: 0, left: 0 });
      this.staggers.push({ ent: 0, value: 0, open: 0, openDur: 1, flash: 0 });
    }
  }

  /** Feed an event. `localPlayer` = own player index (-1 unknown). */
  handle(e: SimEvent, localPlayer: number): void {
    switch (e.t) {
      case 'hitstop': {
        if (this.reduced || (e.player !== undefined && localPlayer >= 0 && e.player !== localPlayer)) return;
        const s = Math.min(MAX_HITSTOP, Math.max(0, e.ms) / 1000);
        if (e.ent === undefined && e.targets === undefined) {
          this.allLeft = Math.max(this.allLeft, s);
          return;
        }
        if (e.ent) this.freeze(e.ent, s);
        if (e.targets) for (let i = 0; i < e.targets.length; i++) this.freeze(e.targets[i] as number, s);
        break;
      }
      case 'slowmo':
        if (this.reduced) return;
        this.slowLeft = Math.max(this.slowLeft, Math.min(0.6, e.dur));
        this.slowScale = Math.max(0.05, Math.min(1, e.scale));
        break;
      case 'stagger':
        this.stagger(e.ent, e.state, e.value, e.dur ?? 1.5);
        break;
      case 'death':
        this.dropStagger(e.ent);
        break;
      default:
        break;
    }
  }

  private freeze(ent: number, s: number): void {
    let slot: Frozen | null = null;
    for (let i = 0; i < SLOTS; i++) {
      const f = this.frozen[i] as Frozen;
      if (f.left > 0 && f.ent === ent) {
        f.left = Math.max(f.left, s);
        return;
      }
      if (f.left <= 0 && !slot) slot = f;
    }
    if (slot) {
      slot.ent = ent;
      slot.left = s;
    }
  }

  /** Advance by real time. Call once per frame before anything asks for rates. */
  step(dt: number): void {
    this.allLeft = Math.max(0, this.allLeft - dt);
    for (let i = 0; i < SLOTS; i++) {
      const f = this.frozen[i] as Frozen;
      if (f.left > 0) f.left -= dt;
      const s = this.staggers[i] as Stagger;
      if (s.ent !== 0) {
        s.flash = Math.max(0, s.flash - dt * 5);
        if (s.open !== 0) {
          s.open -= dt;
          if (s.open === 0) s.open = -1e-6;
          if (s.open < 0) s.value = 0;
          // the 'end' event normally clears it; a lost event must not leave a bar behind
          if (s.open < -0.5) s.ent = 0;
        }
      }
    }
    if (this.slowLeft > 0) {
      this.slowLeft -= dt;
      this.worldRate = this.slowScale;
    } else this.worldRate = 1;
  }

  /** 0 = frozen by a hit stop, else the world rate. */
  rateOf(ent: number): number {
    if (this.allLeft > 0) return 0;
    for (let i = 0; i < SLOTS; i++) {
      const f = this.frozen[i] as Frozen;
      if (f.left > 0 && f.ent === ent) return 0;
    }
    return this.worldRate;
  }

  private stagger(ent: number, state: 'fill' | 'break' | 'end', value: number, dur: number): void {
    let slot: Stagger | null = null;
    let free: Stagger | null = null;
    for (let i = 0; i < SLOTS; i++) {
      const s = this.staggers[i] as Stagger;
      if (s.ent === ent) {
        slot = s;
        break;
      }
      if (s.ent === 0 && !free) free = s;
    }
    if (state === 'end') {
      if (slot) slot.ent = 0;
      return;
    }
    if (state === 'fill' && value <= 0.001) {
      if (slot && slot.open <= 0) slot.ent = 0;
      return;
    }
    slot ??= free;
    if (!slot) return;
    if (slot.ent !== ent) {
      slot.ent = ent;
      slot.value = 0;
      slot.open = 0;
      slot.flash = 0;
    }
    if (state === 'break') {
      slot.open = Math.max(0.1, dur);
      slot.openDur = slot.open;
      slot.value = 1;
      slot.flash = 1;
    } else if (slot.open <= 0) {
      if (value > slot.value) slot.flash = 0.7;
      slot.open = 0;
      slot.value = Math.min(1, value);
    }
  }

  private dropStagger(ent: number): void {
    for (let i = 0; i < SLOTS; i++) {
      const s = this.staggers[i] as Stagger;
      if (s.ent === ent) s.ent = 0;
    }
  }

  /** Stagger state of an entity, null when its bar is empty. */
  staggerOf(ent: number): Stagger | null {
    for (let i = 0; i < SLOTS; i++) {
      const s = this.staggers[i] as Stagger;
      if (s.ent === ent) return s;
    }
    return null;
  }

  clear(): void {
    this.allLeft = 0;
    this.slowLeft = 0;
    this.worldRate = 1;
    for (let i = 0; i < SLOTS; i++) {
      (this.frozen[i] as Frozen).left = 0;
      (this.staggers[i] as Stagger).ent = 0;
    }
  }
}

/**
 * The drawn clock and place of one actor: lags behind the snapshot while its time is stopped or slowed, then catches
 * up. One per ActorVisual, no allocations.
 */
export class ActorClock {
  /** Seconds the shown action clock is behind. */
  lag = 0;
  /** Drawn position minus snapshot position. */
  offX = 0;
  offY = 0;
  /** Playback rate for this frame (0 .. 1.5). */
  rate = 1;
  private lastX = 0;
  private lastY = 0;
  private seq = -1;
  private started = false;

  reset(): void {
    this.lag = 0;
    this.offX = 0;
    this.offY = 0;
    this.rate = 1;
    this.seq = -1;
    this.started = false;
  }

  /** `want` = rate from CombatFeel.rateOf, `dt` = real time. */
  step(want: number, x: number, y: number, seq: number, dt: number): void {
    if (!this.started) {
      this.started = true;
      this.lastX = x;
      this.lastY = y;
      this.seq = seq;
    }
    const dx = x - this.lastX;
    const dy = y - this.lastY;
    this.lastX = x;
    this.lastY = y;
    // a new action starts at its own beginning, not in the backlog of the old one
    if (seq !== this.seq) {
      this.seq = seq;
      this.lag = 0;
    }
    if (dx * dx + dy * dy > 4) {
      // teleport
      this.offX = 0;
      this.offY = 0;
    } else if (want < 0.999) {
      this.offX -= dx * (1 - want);
      this.offY -= dy * (1 - want);
    } else if (this.offX !== 0 || this.offY !== 0) {
      const k = Math.exp(-dt / 0.028);
      this.offX *= k;
      this.offY *= k;
      if (this.offX * this.offX + this.offY * this.offY < 1e-5) this.offX = this.offY = 0;
    }
    if (want < 0.999) {
      this.rate = want;
      this.lag += dt * (1 - want);
    } else if (this.lag > 0) {
      const back = Math.min(this.lag, dt * CATCH_UP);
      this.lag -= back;
      this.rate = dt > 0 ? 1 + back / dt : 1;
    } else this.rate = 1;
  }
}

/** Height of a body thrown `force` metres, `t` seconds after the blow (0.3 s arc, 0.25 x force high). */
export function throwArc(t: number, force: number): number {
  const u = t / 0.3;
  if (u <= 0 || u >= 1) return 0;
  return 4 * 0.25 * force * u * (1 - u);
}
