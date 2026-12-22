/**
 * Moments that are not 'vfx' events: heavy contact, stagger break, end of a wave, ping, synergy and soul act, revive.
 */
import { DecalShape } from '../entities/decalShader';
import type { ElementId } from '../visualIds';
import { Cell } from './atlas';
import { playFx } from './effects';
import type { FxKit } from './kit';
import { FillMode } from './marks';
import { TONES, fling, scatter } from './matter';
import type { Blast } from './matter';
import { lowDust, rays, star } from './strokes';

const S = DecalShape;
const PI = Math.PI;
const TAU = PI * 2;

/** A heavy blow connected: the ground answers under the contact point. */
export function impactDust(k: FxKit, x: number, y: number, dir: number, hits: number): void {
  const m = k.mark(S.Crack, x, y, 0.55, 0.85 + 0.12 * Math.min(4, hits), 0.9, 0xffb45a, 0.22, 0.9);
  m.mode = FillMode.Cool;
  m.grow = 0.12;
  m.dir = dir;
  lowDust(k, x, y, 0.3, k.particles.amount(5), 3.6, 0.17, dir, 1.1);
}

/** Stagger bar broken: a flash and stars that circle the head. */
export function staggerBreak(k: FxKit, x: number, y: number, height: number): void {
  star(k, x, y, height * 0.6, 0.62, 0xffdc92, 1.9, 0.18, false);
  rays(k, x, y, 1.35, 0.22, 0xffb84a, 1.15);
  const P = k.particles;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const p = P.spawn(Cell.StarThin, x, y, height * 0.8, P.range(0.5, 0.75), 0.17, 0xffd58a, 1.9);
    p.vx = Math.cos(a) * 4;
    p.vy = Math.sin(a) * 4;
    p.vz = 2.4;
    p.drag = 2.6;
    p.grav = 6;
    p.spin = 6;
  }
  k.light(x, y, height, 0xffc870, 1.3, 4.5, 0.3);
}

/** End of a wave / warden: the light stands still for a moment. */
export function lastLight(k: FxKit, x: number, y: number, big: boolean): void {
  const r = big ? 4 : 2.5;
  rays(k, x, y, r * 0.8, 0.3, 0xffb84a, 1.1);
  const m = k.mark(S.Sun, x, y, r * 0.3, r * 0.62, big ? 1.2 : 0.8, 0xffbe55, 1.15, 0.8);
  m.mode = FillMode.Sweep;
  m.grow = 0.4;
  star(k, x, y, 0.8, big ? 1.1 : 0.7, 0xffdc92, 1.9, 0.2, false, 0.3);
  k.light(x, y, 1.4, 0xffc870, big ? 1.8 : 1.3, big ? 8 : 5.5, 0.5);
}

export function pingMark(k: FxKit, x: number, y: number): void {
  const m = k.mark(S.Corona, x, y, 1.7, 0.75, 1.5, 0xffd58a, 1.6, 0.8);
  m.grow = 0.16;
  m.hold = 0.8;
  const P = k.particles;
  const p = P.spawn(Cell.Droplet, x, y, 1.1, 1.4, 0.32, 0xffcf70, 1.5);
  p.rot = PI;
  p.mirror = 1;
  p.wide = 0.75;
  p.pop = 0.12;
  const q = P.spawn(Cell.Sun, x, y, 1.75, 1.4, 0.24, 0xffd58a, 1.6);
  q.spin = 0.8;
  q.pop = 0.12;
}

/** Two players did something together: gold and turquoise meet. */
export function togetherFx(k: FxKit, x: number, y: number, el: ElementId, big: boolean): void {
  const r = big ? 4 : 2.6;
  const s = k.mark(S.Sun, x, y, r * 0.3, r * 0.75, 0.9, 0x44e6cf, 1.7, 0.85);
  s.mode = FillMode.Sweep;
  s.grow = 0.35;
  const g = k.mark(S.Shock, x, y, r * 0.3, r, 0.5, 0xffd58a, 1.9, 0.6);
  g.mode = FillMode.Age;
  const h = k.mark(S.Shock, x, y, r * 0.2, r * 0.82, 0.5, 0x44e6cf, 1.6, 0.5);
  h.mode = FillMode.Age;
  h.delay = 0.07;
  const b: Blast = { x, y, z: 0, r: r * 0.6, rich: 1.1, color: TONES.soul.main, hot: TONES.soul.hot, dir: 0, half: PI, delay: 0 };
  scatter(k, 'soul', b);
  fling(k, b, Cell.LeafGold, k.particles.amount(8), 0.09, 0xffcf70, 1.8, 3.4, 4, 2, 0.9);
  if (el !== 'soul') scatter(k, el, { ...b, color: TONES[el].main, hot: TONES[el].hot, rich: 0.8 });
  star(k, x, y, 0.9, big ? 1.1 : 0.7, 0xeafff6, 2.2, 0.17, false, 0.3);
  k.light(x, y, 1.3, 0x44e6cf, 1.1, 5, 0.45);
}

/** A hero stands up again. */
export function reviveFx(k: FxKit, x: number, y: number): void {
  playFx(k, { t: 'vfx', fx: 'levelup', x, y, scale: 1.5 });
  scatter(k, 'soul', { x, y, z: 0, r: 1.4, rich: 1.2, color: TONES.soul.main, hot: TONES.soul.hot, dir: 0, half: PI, delay: 0.05 });
}
