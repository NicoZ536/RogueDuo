/**
 * Soul tether (`coop_tether`, co-op tree "Seelenstrang"): while both players stand within range a damaging link
 * spans between them. Numbers mirror COOP_ENGINE_FLAGS (a test keeps them equal).
 *
 *  - exists while both players are up and at most 14 m (+6 m per `coop_tether_range_+6`) apart
 *  - every 0.5 s: a `vfx` event `fx_soul_tether` (x/y → x2/y2, dur = one interval) for the renderer
 *  - in combat, every 0.5 s: each enemy whose circle touches the segment (half width 0.6 m) takes two soul hits,
 *    one per player (0.15 × that player's attack damage, HF.Proc | HF.Aoe | HF.NoCrit)
 *  - `coop_tether_root`: additionally roots for 1 s, at most every 6 s per enemy (normal CC rules apply)
 */
import { STATUS_IDS } from '../../shared/ids';
import { distToSegment } from '../../shared/math';
import { dealDamage } from '../combat/damage';
import { HF } from '../combat/flags';
import { applyStatus } from '../combat/status';
import { TEAM_ENEMY, type Actor } from '../core/entities';
import { DTYPE_INDEX, S } from '../core/stats';
import type { World } from '../core/world';

export const TETHER_TICK = 0.5;
export const TETHER_COEFF = 0.15;
export const TETHER_HALF_WIDTH = 0.6;
export const TETHER_ROOT_DURATION = 1;
export const TETHER_ROOT_ICD = 6;
export const TETHER_FX = 'fx_soul_tether';
export const TETHER_ABILITY_ID = 'coop_tether';

const SOUL = DTYPE_INDEX.soul;
const ROOT = STATUS_IDS.indexOf('root');
const HIT = HF.Proc | HF.Aoe | HF.NoCrit;
const scratch: Actor[] = [];
const hits: Actor[] = [];

/** Is the tether currently spanning between the two players? */
export function tetherActive(w: World): boolean {
  if (!w.team.tether) return false;
  const p0 = w.players[0];
  const p1 = w.players[1];
  if (!p0 || !p1 || !p0.up || !p1.up) return false;
  const dx = p0.actor.x - p1.actor.x;
  const dy = p0.actor.y - p1.actor.y;
  const r = w.team.tetherRange;
  return dx * dx + dy * dy <= r * r;
}

export function stepTether(w: World, dt: number): void {
  const t = w.team;
  if (!t.tether) return;
  t.tetherT -= dt;
  if (t.tetherT > 0) return;
  t.tetherT += TETHER_TICK;
  if (t.tetherT < 0) t.tetherT = 0;
  if (!tetherActive(w)) return;
  const p0 = w.players[0]!;
  const p1 = w.players[1]!;
  const a = p0.actor;
  const b = p1.actor;
  if (!w.eventsSaturated) w.emit({ t: 'vfx', fx: TETHER_FX, x: a.x, y: a.y, x2: b.x, y2: b.y, dur: TETHER_TICK + 0.05, ent: a.id });
  if (w.enemiesAlive <= 0 || !w.rules.combat) return;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const half = Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)) / 2;
  const n = w.queryTargets(mx, my, half + TETHER_HALF_WIDTH, TEAM_ENEMY, scratch);
  // copy: dealDamage may run effects that reuse query scratch arrays
  hits.length = 0;
  for (let i = 0; i < n; i++) {
    const e = scratch[i];
    if (distToSegment(e.x, e.y, a.x, a.y, b.x, b.y) <= TETHER_HALF_WIDTH + e.radius) hits.push(e);
  }
  for (let i = 0; i < hits.length; i++) {
    const e = hits[i];
    dealDamage(w, a, e, a.stats[S.weaponDamage] * TETHER_COEFF, SOUL, HIT, TETHER_ABILITY_ID, null);
    if (e.alive) dealDamage(w, b, e, b.stats[S.weaponDamage] * TETHER_COEFF, SOUL, HIT, TETHER_ABILITY_ID, null);
    if (t.tetherRoot && e.alive && w.time >= e.tetherRootAt) {
      e.tetherRootAt = w.time + TETHER_ROOT_ICD;
      applyStatus(w, e, ROOT, 1, TETHER_ROOT_DURATION, a);
    }
  }
  hits.length = 0;
}
