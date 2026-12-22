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
  private readonly at = { x: 0, y: 0, r: 20 };

  begin(darkness: number, cx: number, cy: number, r: number): void {
    this.room = this.now = darkness;
    this.at.x = cx;
    this.at.y = cy;
    this.at.r = r;
    this.ringT = -1;
    this.strike = 0;
  }
  close(seconds: number): void {
    this.ringT = 0;
    this.ringDur = seconds;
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
    ring.x = this.at.x;
    ring.y = this.at.y;
    if (this.ringT >= 0) {
      this.ringT += dt;
      const f = Math.min(1, this.ringT / this.ringDur);
      // it never shuts completely: the fight goes on inside
      ring.z = this.at.r + (4.5 - this.at.r) * f;
      ring.w = Math.min(0.66, f * 3);
      if (this.ringT > this.ringDur + 0.8) this.ringT = -1;
    } else {
      ring.z = 0;
      ring.w = this.strike * 0.7;
    }
  }
}
