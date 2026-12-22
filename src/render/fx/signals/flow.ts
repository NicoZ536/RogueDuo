/**
 * Forces that grip the whole room in one direction: a storm, tipping gravity. While one is announced, broad arrows lie
 * on the open floor and fill up; while it runs, drawn strokes and loose matter move that way until it is over. The
 * direction is never a guess of the player: it is on the ground wherever he looks.
 */
import { Tile } from '../../../sim/api';
import type { RoomLayout } from '../../../sim/api';
import { DecalShape } from '../../entities/decalShader';
import type { VisualContext } from '../../entities/registries';
import { Cell } from '../atlas';
import { hash01 } from '../util';
import type { FlowLook } from './data';
import { flowLook } from './data';

/** Metres between two arrows of the grid. */
const STEP_ALONG = 5.4;
const STEP_ACROSS = 4.6;
/** Longest time a force runs without being told to stop. */
const MAX_RUN = 14;

export class Flow {
  look: FlowLook | null = null;
  phase: 'off' | 'warn' | 'run' = 'off';
  dir = 0;
  /** Seconds in this phase, planned seconds. */
  t = 0;
  dur = 0;
  /** Strength of the arrows and of the drift, follow the phase. */
  arrows = 0;
  drift = 0;
  private layout: RoomLayout | null = null;

  begin(layout: RoomLayout): void {
    this.layout = layout;
    this.stop();
    this.look = null;
    this.arrows = this.drift = 0;
  }

  /** `dir` undefined keeps the direction that was announced. */
  set(id: string, phase: 'warn' | 'run' | 'stop', dir: number | undefined, dur: number | undefined): void {
    if (phase === 'stop') {
      if (!this.look || this.look.id === id) this.stop();
      return;
    }
    const look = flowLook(id);
    if (!look) return;
    // the same news twice (effect and environment change): keep the clock, take what is new
    const again = this.phase === phase && this.look === look && this.t < 0.3;
    this.look = look;
    this.phase = phase;
    if (dir !== undefined) this.dir = dir;
    if (!again) {
      this.t = 0;
      this.dur = 0;
    }
    if (dur !== undefined && dur > 0) this.dur = dur;
    else if (this.dur === 0) this.dur = phase === 'warn' ? 3 : MAX_RUN;
  }

  stop(): void {
    this.phase = 'off';
    this.t = 0;
  }

  /** Is a force blowing or falling right now? (mirages lose their shadow in it) */
  get running(): boolean {
    return this.phase === 'run';
  }
  /** Sight that is lost to it, 0..1. */
  get gloom(): number {
    return this.look ? this.look.gloom * this.drift : 0;
  }

  private open(x: number, y: number): boolean {
    const l = this.layout;
    if (!l) return false;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (cx < 0 || cy < 0 || cx >= l.w || cy >= l.h) return false;
    const t = l.tiles[cy * l.w + cx];
    return t !== Tile.Wall && t !== Tile.Void && t !== Tile.Pit;
  }

  /** `sdt` = seconds of the simulation, `fx`, `fy` = middle of the picture. `air`: draw the matter in the air (a kit may have its own storm). */
  update(ctx: VisualContext, sdt: number, fx: number, fy: number, air: boolean): void {
    const dt = ctx.dt;
    if (this.phase !== 'off') {
      this.t += sdt;
      // the announcement is over but nobody told us about the force itself: let it run out quietly
      if (this.t > this.dur + (this.phase === 'warn' ? 0.6 : 0.4)) this.stop();
    }
    const k1 = 1 - Math.exp(-dt * 7);
    this.arrows += ((this.phase === 'warn' ? 1 : this.phase === 'run' ? 0.34 : 0) - this.arrows) * k1;
    this.drift += ((this.phase === 'run' ? 1 : this.phase === 'warn' ? 0.22 : 0) - this.drift) * k1;
    const look = this.look;
    if (!look || (this.arrows < 0.02 && this.drift < 0.02)) return;
    const c = Math.cos(this.dir);
    const s = Math.sin(this.dir);
    const D = ctx.decals;
    // one great sheet of strokes under everything
    D.push(DecalShape.Stream, fx, fy, 19, 19, this.dir, look.stroke, 0.75, Math.min(1, this.drift * 1.05), 1, look.speed * (this.phase === 'warn' ? 0.35 : 1), 0.05, 0.027, 0.62, 3.7);
    if (this.arrows > 0.03) {
      const fill = this.phase === 'warn' ? Math.min(1, this.t / Math.max(0.1, this.dur)) : 1;
      const late = this.phase === 'warn' && fill > 0.72 ? 0.35 * (0.5 + 0.5 * Math.sin(this.t * 30)) : 0;
      // a grid that is fixed in the world, laid out along the direction
      const u0 = Math.round((fx * c + fy * s) / STEP_ALONG);
      const v0 = Math.round((-fx * s + fy * c) / STEP_ACROSS);
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
        const v = (v0 + j) * STEP_ACROSS;
        const u = (u0 + i + (((v0 + j) % 2) + 2) % 2 * 0.5) * STEP_ALONG;
        const x = u * c - v * s;
        const y = u * s + v * c;
        if (Math.abs(x - fx) > 16 || Math.abs(y - fy) > 10) continue;
        if (!this.open(x, y) || !this.open(x + c * 0.9, y + s * 0.9) || !this.open(x - c * 0.9, y - s * 0.9)) continue;
        D.push(DecalShape.Arrow, x, y, 0.62, 1.35, this.dir, look.color, 1.05 + late, this.arrows * 0.95, fill, 0, 0.05, 0.04, 0.85, i * 7 + j);
      }
    }
    const k = ctx.fx;
    if (!k || !air || this.drift < 0.3) return;
    // stones and sand that go along
    const n = k.lite ? 5 : 16;
    for (let i = 0; i < n; i++) {
      const h1 = hash01(i * 3.7 + 1);
      const h2 = hash01(i * 8.3 + 2);
      const h3 = hash01(i * 5.1 + 3);
      const run = ((ctx.time * look.speed * (0.6 + 0.5 * h3)) / 26 + h1) % 1;
      const along = (run - 0.5) * 26;
      const across = (h2 - 0.5) * 17;
      const x = fx + along * c - across * s;
      const y = fy + along * s + across * c;
      const fade = Math.sin(Math.PI * run) * this.drift;
      const hop = 0.25 + 0.5 * Math.abs(Math.sin(run * 30 + h1 * 9));
      if (look.matter === 'stone') {
        const size = 0.09 + 0.13 * h3;
        k.face(i % 3 ? Cell.Rock : Cell.RockB, x, y, 0.4 + 1.5 * h1 + 0.2 * Math.sin(ctx.time * 2 + i), size, ctx.time * (h2 - 0.5) * 5, 0xa49ab8, 1, fade, 1, 0, 0.2);
      } else {
        const w = 0.5 + 0.5 * h3;
        k.cards.push(Cell.Smoke + 1, x, y, hop, c * w, s * w, 0, w * 0.42, 0xd9bf88, 0.9, fade * 0.45, 0.7, 0, 1.2);
      }
    }
  }
}
