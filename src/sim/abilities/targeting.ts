/**
 * Auto-targeting per Targeting kind (GAME_DESIGN §1):
 *  - 'enemy'  : best enemy in range, preferring enemies near the preferred direction (stick / facing)
 *  - 'ground' : centre of the densest enemy cluster in range
 *  - 'ally'   : partner in range, else self
 *  - 'self'   : the caster
 *  - 'dir'    : preferred direction
 * A manual aim (direction or ground offset from the cast command / dragged button) always overrides.
 */
import { angleDiff } from '../../shared/math';
import type { ResolvedAbility } from '../build/ability';
import { hasLos } from '../core/collision';
import { BLIND_SIGHT, CC, type Actor } from '../core/entities';
import { S } from '../core/stats';
import { World } from '../core/world';
import { magnetReach } from './magnet';

export interface Aim {
  dir: number;
  x: number;
  y: number;
  target: Actor | null;
}

const scratch: Actor[] = [];
const cluster: Actor[] = [];

/** Ability range including the caster's range stat (melee abilities are not extended). */
export function effectiveRange(a: Actor, ab: ResolvedAbility): number {
  return ab.tags.includes('melee') ? ab.range : ab.range * (1 + a.stats[S.range]);
}

/**
 * Factor on an enemy's aiming score for this caster: 1 = as usual, above 1 = the aim assist prefers others (bosses
 * with rules about who should strike whom). Only the automatic choice changes; manual aim hits whatever it hits.
 */
export type AimBiasHook = (w: World, a: Actor, e: Actor) => number;
const biases: AimBiasHook[] = [];
export function registerAimBias(fn: AimBiasHook): void {
  biases.push(fn);
}
function aimBias(w: World, a: Actor, e: Actor): number {
  let m = 1;
  for (let i = 0; i < biases.length; i++) m *= biases[i](w, a, e);
  return m;
}

/** How far the automatic aim looks: a blinded player only finds what is right in front of them. */
function sight(a: Actor, range: number): number {
  return a.player && (a.cc & CC.Blind) !== 0 && range > BLIND_SIGHT ? BLIND_SIGHT : range;
}

/** Stealthed enemies give themselves away to the automatic aim only up close (metres to their edge); area hits find them anyway. */
export const STEALTH_NOTICE = 4;
function hidden(a: Actor, e: Actor): boolean {
  if ((e.cc & CC.Stealth) === 0) return false;
  const dx = e.x - a.x;
  const dy = e.y - a.y;
  const r = STEALTH_NOTICE + e.radius;
  return dx * dx + dy * dy > r * r;
}

/** Best enemy for single-target aiming, or null. */
export function pickEnemy(w: World, a: Actor, range: number, prefDir: number, needLos: boolean): Actor | null {
  const n = w.queryTargets(a.x, a.y, sight(a, range), World.enemyTeam(a.team), scratch);
  let best: Actor | null = null;
  let bs = Infinity;
  for (let i = 0; i < n; i++) {
    const e = scratch[i];
    if (hidden(a, e)) continue;
    const dx = e.x - a.x;
    const dy = e.y - a.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const ang = d > 0.01 ? Math.abs(angleDiff(prefDir, Math.atan2(dy, dx))) : 0;
    let score = d * (1 + (ang / Math.PI) * 1.2) + ang * 0.5;
    if (needLos && !hasLos(w, a.x, a.y, e.x, e.y)) score += 8;
    if (e.taunt > 0) score /= 1 + e.taunt; // things that want to be hit first (the ice block around a partner)
    score *= aimBias(w, a, e);
    if (score < bs || (score === bs && best !== null && e.id < best.id)) {
      bs = score;
      best = e;
    }
  }
  return best;
}

/** Enemy whose surroundings (within `radius`) contain the most enemies; ties go to the nearest. */
export function pickCluster(w: World, a: Actor, range: number, radius: number): Actor | null {
  const team = World.enemyTeam(a.team);
  const n = w.queryTargets(a.x, a.y, sight(a, range), team, cluster);
  if (n === 0) return null;
  let best: Actor | null = null;
  let bc = -1;
  let bd = Infinity;
  const r2 = radius * radius;
  for (let i = 0; i < n; i++) {
    const e = cluster[i];
    if (hidden(a, e)) continue;
    let c = 0;
    for (let k = 0; k < n; k++) {
      const o = cluster[k];
      const dx = o.x - e.x;
      const dy = o.y - e.y;
      if (dx * dx + dy * dy <= r2) c += o.elite || o.boss ? 2 : 1;
    }
    const dx = e.x - a.x;
    const dy = e.y - a.y;
    const d = dx * dx + dy * dy;
    c /= aimBias(w, a, e);
    if (c > bc || (c === bc && (d < bd || (d === bd && best !== null && e.id < best.id)))) {
      bc = c;
      bd = d;
      best = e;
    }
  }
  return best;
}

/**
 * Resolve the aim of a cast into `out`.
 * @param prefDir preferred direction (stick direction while moving, else facing)
 * @param manual  manual aim given
 * @param ax,ay   manual aim: unit direction, or (with `ground`) an offset from the caster in metres
 */
export function resolveAim(w: World, a: Actor, ab: ResolvedAbility, prefDir: number, manual: boolean, ax: number, ay: number, ground: boolean, out: Aim): void {
  const range = effectiveRange(a, ab);
  const kind = ab.def.targeting;
  out.target = null;
  if (kind === 'self') {
    out.dir = manual ? Math.atan2(ay, ax) : a.facing;
    out.x = a.x;
    out.y = a.y;
    return;
  }
  if (kind === 'ally') {
    const partner = a.ownerPlayer >= 0 ? w.partnerOf(a.ownerPlayer) : null;
    const pa = partner ? partner.actor : null;
    if (pa && pa.alive && !pa.downed) {
      const dx = pa.x - a.x;
      const dy = pa.y - a.y;
      if (dx * dx + dy * dy <= range * range) {
        out.target = pa;
        out.x = pa.x;
        out.y = pa.y;
        out.dir = dx !== 0 || dy !== 0 ? Math.atan2(dy, dx) : a.facing;
        return;
      }
    }
    out.target = a;
    out.x = a.x;
    out.y = a.y;
    out.dir = a.facing;
    return;
  }
  if (manual) {
    if (ground) {
      let d = Math.sqrt(ax * ax + ay * ay);
      let ox = ax;
      let oy = ay;
      if (d > range && d > 0) {
        ox = (ax / d) * range;
        oy = (ay / d) * range;
        d = range;
      }
      out.x = a.x + ox;
      out.y = a.y + oy;
      out.dir = d > 0.01 ? Math.atan2(oy, ox) : a.facing;
    } else {
      out.dir = Math.atan2(ay, ax);
      const reach = kind === 'ground' ? range * 0.75 : range;
      out.x = a.x + Math.cos(out.dir) * reach;
      out.y = a.y + Math.sin(out.dir) * reach;
    }
    return;
  }
  if (kind === 'enemy') {
    const melee = ab.tags.includes('melee');
    // melee attacks that glide to their target (abilities/magnet) look correspondingly further
    const e = pickEnemy(w, a, range + (melee ? Math.max(1.2, magnetReach(ab) + a.radius) : 1.5), prefDir, true);
    if (e) {
      out.target = e;
      out.x = e.x;
      out.y = e.y;
      out.dir = Math.atan2(e.y - a.y, e.x - a.x);
      return;
    }
  } else if (kind === 'ground') {
    const e = pickCluster(w, a, range, ab.params.radius ?? 3);
    if (e) {
      out.target = e;
      out.x = e.x;
      out.y = e.y;
      out.dir = e.x !== a.x || e.y !== a.y ? Math.atan2(e.y - a.y, e.x - a.x) : a.facing;
      return;
    }
    out.dir = prefDir;
    const reach = Math.min(range, 4);
    out.x = a.x + Math.cos(prefDir) * reach;
    out.y = a.y + Math.sin(prefDir) * reach;
    return;
  }
  out.dir = prefDir;
  out.x = a.x + Math.cos(prefDir) * range;
  out.y = a.y + Math.sin(prefDir) * range;
}
