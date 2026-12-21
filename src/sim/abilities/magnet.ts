/**
 * Target magnetism: melee basic attacks and lunging skills glide towards their auto-target while they wind up, so a
 * swing that starts slightly out of reach connects instead of whiffing (docs/GAME_FEEL.md §2).
 *
 *  - reach: up to 1.5 m (`params.magnet` overrides it per ability, 0 switches it off); without a target the ability's
 *    own `lunge` metres forward.
 *  - stops at a stand distance that keeps the weapon's reach readable (35 % of the range, 0.3–0.9 m between the
 *    bodies) and never enters or passes the target; an enemy that comes closer meanwhile ends the glide.
 *  - moves with normal collision (`moveActor`): never through walls, blocking props or over pits.
 *  - a player who pushes the stick away from the target keeps control: no glide.
 */
import { angleDiff } from '../../shared/math';
import type { ResolvedAbility } from '../build/ability';
import { HF } from '../combat/flags';
import { moveActor } from '../core/collision';
import { CC, CC_NO_MOVE, type Actor } from '../core/entities';
import type { World } from '../core/world';
import type { PlayerState } from '../players/player';
import { CAST_WINDUP, type CastState } from './types';

export const MAGNET_REACH = 1.5;
/** The glide is over after this time at the latest (heavy weapons slide in early and strike from a stand). */
export const GLIDE_MAX_TIME = 0.16;
/** Windups shorter than this cannot carry a glide: the script's own lunge applies. */
const GLIDE_MIN_TIME = 0.03;
/** Stick further than this from the target direction = the player wants to get away (radians). */
const AWAY_ANGLE = 1.75;

/** Metres an ability may glide to its target (0 = none). */
export function magnetReach(ab: ResolvedAbility): number {
  const own = ab.params.magnet;
  if (own !== undefined) return own > 0 ? own : 0;
  if ((ab.hf & HF.Melee) === 0 || ab.def.targeting !== 'enemy') return 0;
  return ab.def.slot === 'basic' || (ab.params.lunge ?? 0) > 0 ? MAGNET_REACH : 0;
}

/** Free space the attacker keeps between its body and the target's. */
export function standGap(ab: ResolvedAbility): number {
  const g = ab.range * 0.35;
  return g < 0.3 ? 0.3 : g > 0.9 ? 0.9 : g;
}

function gapTo(a: Actor, t: Actor): number {
  const dx = t.x - a.x;
  const dy = t.y - a.y;
  return Math.sqrt(dx * dx + dy * dy) - a.radius - t.radius;
}

/** Plan the glide of a cast that just started its windup. */
export function startGlide(p: PlayerState, cs: CastState, ab: ResolvedAbility, windup: number): void {
  cs.glideT = cs.glideDur = cs.glideDist = cs.glideRest = 0;
  cs.glided = false;
  const reach = magnetReach(ab);
  if (reach <= 0 || windup < GLIDE_MIN_TIME) return;
  cs.glided = true;
  const a = p.actor;
  if (a.downed || (a.cc & (CC_NO_MOVE | CC.Fear)) !== 0) return;
  const c = p.ctx;
  const t = c.target;
  let d: number;
  if (t) {
    const inp = p.input;
    if (inp.mx * inp.mx + inp.my * inp.my > 0.04) {
      let stick = Math.atan2(inp.my, inp.mx);
      if ((a.cc & CC.Confuse) !== 0) stick += Math.PI;
      if (Math.abs(angleDiff(c.dir, stick)) > AWAY_ANGLE) return;
    }
    d = gapTo(a, t) - standGap(ab);
    cs.glideRest = Math.max(0, reach - Math.max(0, d));
  } else d = ab.params.lunge ?? 0;
  if (d > reach) d = reach;
  if (d <= 0.02) return;
  cs.glideDist = d;
  cs.glideDur = cs.glideT = Math.min(windup, GLIDE_MAX_TIME);
}

/** Advance the glide by one tick (ease-out: most of the way in the first frames). */
export function stepGlide(w: World, p: PlayerState, dt: number): void {
  const cs = p.cast;
  if (cs.glideT <= 0 || cs.state !== CAST_WINDUP) return;
  const a = p.actor;
  if ((a.cc & CC_NO_MOVE) !== 0) {
    cs.glideT = 0;
    return;
  }
  const u0 = 1 - cs.glideT / cs.glideDur;
  cs.glideT = Math.max(0, cs.glideT - dt);
  const u1 = 1 - cs.glideT / cs.glideDur;
  let step = cs.glideDist * ((1 - u0) * (1 - u0) - (1 - u1) * (1 - u1));
  const c = p.ctx;
  const t = c.target;
  let dir = c.dir;
  if (t && t.targetable) {
    const room = gapTo(a, t) - standGap(c.ab);
    if (room <= 0) return;
    if (step > room) step = room;
    dir = Math.atan2(t.y - a.y, t.x - a.x);
  }
  moveActor(w, a, Math.cos(dir) * step, Math.sin(dir) * step);
}
