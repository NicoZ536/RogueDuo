/**
 * Gravity shifts (`ab_gravity_shift` → hz_gravity_shift, the flip of the Stimme der Leere, the storm modifier): an
 * arrow on the ground for `warn` seconds, then everybody is dragged that way for `dur` seconds — over the rim if need
 * be. One shift at a time per world.
 */
import { registerEffectScript } from '../../combat/effects';
import { registerKnownFlags } from '../../combat/flags';
import type { World } from '../../core/world';
import { registerHazardScript } from '../../world/hazards';
import { abRoom, isVoidTile, type AbRoom } from './room';
import { dragActor } from './void';
import { able, isBossLike, modParam } from './util';

registerKnownFlags({
  gravity_resist: '[sim] gravity shifts and the pull of implosions move this player half as far (regions/abgrund/gravity, patterns)',
});

const ANNOUNCE = 'Die Schwerkraft kippt';

/** Announce a shift along `dir`. Returns false while another one runs or a broken pylon keeps the peace. */
export function startShift(w: World, dir: number, warn: number, dur: number, speed: number, flyFactor = 0.5, bossFactor = 0): boolean {
  const r = abRoom(w);
  if (r.gPhase !== 0 || w.time < r.gSuppressedUntil) return false;
  if (r.gLast === -100) w.emit({ t: 'announce', text: ANNOUNCE, style: 'warning' }); // once per room, then the arrow speaks
  r.gPhase = 1;
  r.gT = warn;
  r.gDur = dur;
  r.gDir = r.gLast = dir;
  r.gSpeed = speed * modParam(w, 'ab_mod_gravity_storm', 'pullSpeedMul', 1);
  r.gFlyFactor = flyFactor;
  r.gBossFactor = bossFactor;
  w.emit({ t: 'env', change: 'ab_gravity_warn', hold: 'gravity', dur: warn, dir });
  w.vfx('ab_gravity_arrow', w.layout.w / 2, w.layout.h / 2, dir, Math.min(w.layout.w, w.layout.h) / 2, undefined, warn);
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (able(p)) w.telegraph({ k: 'rect', len: 4.5, width: 0.7 }, p.actor.x, p.actor.y, dir, warn, false, p.actor.id, 'hazard');
  }
  return true;
}
export function endShift(w: World): void {
  const r = abRoom(w);
  if (r.gPhase === 0) return;
  r.gPhase = 0;
  r.gT = 0;
  w.emit({ t: 'env', change: 'ab_gravity_off', hold: 'gravity' });
}

/** Advance the running shift by one tick. */
export function stepShift(w: World, dt: number): void {
  const r = abRoom(w);
  if (r.gPhase === 0) return;
  r.gT -= dt;
  if (r.gPhase === 1) {
    if (r.gT > 0) return;
    r.gPhase = 2;
    r.gT = r.gDur;
    w.emit({ t: 'env', change: 'ab_gravity_on', hold: 'gravity', dur: r.gDur, dir: r.gDir });
    w.vfx('ab_gravity_pull', w.layout.w / 2, w.layout.h / 2, r.gDir, Math.min(w.layout.w, w.layout.h) / 2, undefined, r.gDur);
    return;
  }
  if (r.gT <= 0) return endShift(w);
  const cx = Math.cos(r.gDir) * r.gSpeed * dt;
  const cy = Math.sin(r.gDir) * r.gSpeed * dt;
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (!a.alive || a.downed || a.passive || a.baseSpeed <= 0) continue;
    let f = isBossLike(a) ? r.gBossFactor : a.flying ? r.gFlyFactor : 1;
    if (a.player && a.player.build.hasFlag('gravity_resist')) f *= 0.5;
    if (f > 0) dragActor(w, a, cx * f, cy * f, dt);
  }
}

/** Metres of firm floor from a point along a direction (stops at void). */
export function floorAhead(w: World, x: number, y: number, dir: number, max: number): number {
  const l = w.layout;
  const ux = Math.cos(dir);
  const uy = Math.sin(dir);
  for (let d = 0.5; d < max; d += 0.5) {
    const cx = Math.floor(x + ux * d);
    const cy = Math.floor(y + uy * d);
    if (cx < 0 || cy < 0 || cx >= l.w || cy >= l.h || isVoidTile(l.tiles[cy * l.w + cx])) return d;
  }
  return max;
}

/** One of `n` directions, never the last one: with chance `edgeBias` the one with the shortest way to the void. */
function pickDir(w: World, r: AbRoom, n: number, edgeBias: number): number {
  const step = (Math.PI * 2) / n;
  let mx = 0;
  let my = 0;
  let k = 0;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!able(p)) continue;
    mx += p.actor.x;
    my += p.actor.y;
    k++;
  }
  if (k > 0 && w.rng.world.next() < edgeBias) {
    let best = -1;
    let bd = Infinity;
    for (let i = 0; i < n; i++) {
      const d = i * step;
      if (Math.abs(d - r.gLast) < 0.01) continue;
      const len = floorAhead(w, mx / k, my / k, d, 40);
      if (len < bd) {
        bd = len;
        best = d;
      }
    }
    if (best >= 0) return best;
  }
  let d = w.rng.world.int(0, n - 1) * step;
  if (Math.abs(d - r.gLast) < 0.01) d = (d + step * w.rng.world.int(1, n - 1)) % (Math.PI * 2);
  return d;
}

registerHazardScript('ab_gravity_shift', {
  init(_w, h) {
    h.t = h.def.params.firstDelay ?? 10;
  },
  step(w, h, dt) {
    stepShift(w, dt);
    const r = abRoom(w);
    if (w.enemiesAlive === 0) {
      if (r.gPhase === 1) endShift(w);
      return;
    }
    if (r.gPhase !== 0 || w.time < r.gSuppressedUntil) return;
    h.t -= dt;
    if (h.t > 0) return;
    const p = h.def.params;
    startShift(w, pickDir(w, r, p.directions ?? 8, p.towardEdgeBias ?? 0.6), p.warn ?? 3, p.duration ?? 6, p.pullSpeed ?? 2.5, p.flyingFactor ?? 0.5, p.bossFactor ?? 0);
    const storm = w.layout.weather === 'gravity_storm' ? 0.5 : 1;
    h.t = w.rng.world.range(p.intervalMin ?? 18, p.intervalMax ?? 25) * storm * modParam(w, 'ab_mod_gravity_storm', 'intervalMul', 1);
  },
});

/** A gravity pylon breaks: the running pull ends at once and nothing new begins for a while. */
registerEffectScript('ab_pylon_suppress', (c, args) => {
  const w = c.w;
  endShift(w);
  abRoom(w).gSuppressedUntil = w.time + Number(args.duration ?? 10);
  w.emit({ t: 'announce', text: 'Der Schwerkraftanker bricht – einen Moment lang zieht nichts.', style: 'success' });
});
