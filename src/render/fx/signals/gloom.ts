/**
 * Limited sight. The ink shader of every lit surface darkens with hatching beyond the reach of the two heroes
 * (`uGloom`, ink/glsl.ts); figures keep a readable part of their light, and everything unlit (telegraphs, zones,
 * shots) stays as bright as ever. A second term closes a ring of darkness over the whole room.
 */
import type { Vector4 } from 'three';

/** Metres of clear sight at full and at the slightest darkness. */
const NEAR = 4.4;
const FAR = 10.5;

export class Gloom {
  /** Wanted darkness of the room, 0..1 (RoomLayout.darkness). */
  room = 0;
  private now = 0;
  private ringT = -1;
  private ringDur = 3;
  private strike = 0;
  /** Darkness of the ring; fades after a warning that struck nowhere. */
  private ring = 0;
  /** Middle and half size of the room, and of the ring that is closing. */
  private readonly at = { x: 0, y: 0, r: 20 };
  private readonly to = { x: 0, y: 0, r: 20 };

  begin(darkness: number, cx: number, cy: number, r: number): void {
    this.room = this.now = darkness;
    this.at.x = cx;
    this.at.y = cy;
    this.at.r = r;
    this.ringT = -1;
    this.strike = this.ring = 0;
    this.aim(cx, cy, r, 3);
  }
  close(seconds: number): void {
    this.ringT = 0;
    this.aim(this.at.x, this.at.y, this.at.r, seconds);
  }
  /** Does a ring of this radius cover the room? A smaller one is shown by its telegraph alone: outside it is safe. */
  covers(r: number): boolean {
    return r >= this.at.r * 0.6;
  }
  /** Where the warning that has just begun is drawn, how far it reaches and how long it lasts. */
  aim(x: number, y: number, r: number, seconds: number): void {
    this.to.x = x;
    this.to.y = y;
    this.to.r = r;
    this.ringDur = seconds;
  }
  /** Called off. */
  open(): void {
    this.ringT = -1;
  }
  hit(): void {
    this.ringT = -1;
    this.strike = 1;
  }

  /** `more` = darkness on top of the room's own (a storm). Writes x amount, y clear radius / ring centre x, y, radius, amount. */
  update(dt: number, more: number, sight: Vector4, ring: Vector4): void {
    const want = Math.min(1, this.room + more * (1 - this.room));
    this.now += (want - this.now) * (1 - Math.exp(-dt * 1.6));
    const d = this.now;
    sight.x = d < 0.02 ? 0 : 0.92 * Math.pow(d, 0.75);
    sight.y = FAR + (NEAR - FAR) * d;
    this.strike = Math.max(0, this.strike - dt / 0.7);
    ring.x = this.to.x;
    ring.y = this.to.y;
    if (this.ringT >= 0) {
      this.ringT += dt;
      const f = Math.min(1, this.ringT / this.ringDur);
      // it never shuts completely: the fight goes on inside
      ring.z = this.to.r + (Math.min(4.5, this.to.r * 0.5) - this.to.r) * f;
      ring.w = this.ring = Math.min(0.66, f * 3);
      if (this.ringT > this.ringDur + 0.25) this.ringT = -1;
    } else if (this.strike > 0) {
      this.ring = 0;
      ring.z = 0;
      ring.w = this.strike * 0.7;
    } else {
      this.ring = Math.max(0, this.ring - dt * 2.5);
      ring.w = this.ring;
    }
  }
}
