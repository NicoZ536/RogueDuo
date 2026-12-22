/** Helpers shared by the region's attack patterns, wardens and the king. */
import { ANIM_IDS, type BossDef, type EnemyDef } from '../../../data/types';
import { Slot } from '../../api';
import { CAST_IDLE } from '../../abilities/types';
import { brainOf } from '../../ai/brain';
import type { Actor, Interactable, InteractFn } from '../../core/entities';
import type { World } from '../../core/world';
import { soulEchoDuration } from '../../coop/runflags';
import { aiCancelAttack } from '../../enemies/ai';
import { spawnInteractable } from '../../interact';
import type { PlayerState } from '../../players/player';

const ANIM_STUNNED = ANIM_IDS.indexOf('stunned');

/** Mechanic number of a boss: EnemyDef.ai.params['<prefix>_<name>']. */
export function bossParam(def: EnemyDef | BossDef, name: string, dflt: number): number {
  const v = def.ai.params?.[name];
  return v === undefined ? dflt : v;
}

export function playAnim(e: Actor, anim: number, dur: number): void {
  e.anim = anim;
  e.animSeq = (e.animSeq + 1) & 0xffff;
  e.animDur = dur;
  e.animT = dur;
}

/** The boss reels for `seconds`: its attack breaks off, it neither moves nor strikes. Works through stun immunity. */
export function stunBoss(w: World, boss: Actor, seconds: number, cancel = true): void {
  if (cancel) aiCancelAttack(w, boss);
  const ai = boss.ai;
  if (ai) {
    const b = brainOf(ai);
    if (b) {
      b.staggerUntil = Math.max(b.staggerUntil, w.time + seconds);
      b.exposedUntil = Math.max(b.exposedUntil, w.time + seconds);
    }
    if (ai.gcd < seconds) ai.gcd = seconds;
    ai.moveX = ai.moveY = 0;
  }
  playAnim(boss, ANIM_STUNNED, seconds);
}

/** Players that can act (connected, alive, on their feet). */
export function ablePlayers(w: World): number {
  let n = 0;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (p && p.up && p.connected) n++;
  }
  return n;
}
/** Echo time of solo co-op pieces: the authored value or the team's (talent) echo, whichever is longer. */
export function echoTime(w: World, authored: number): number {
  return Math.max(authored, soulEchoDuration(w));
}

/**
 * Interactable of the arena by its tag. The expedition scene spawns the pieces of the layout; bare test rooms and
 * free-standing fights do not — then the piece is created at the layout tag.
 */
export function piece(w: World, tag: string, def: string): Interactable | null {
  for (let i = 0; i < w.interactables.length; i++) {
    const it = w.interactables[i];
    if (it.active && it.tag === tag) return it;
  }
  const at = w.layout.tags[tag];
  return at ? spawnInteractable(w, def, at.x, at.y, null, tag) : null;
}
export function arm(it: Interactable | null, usable: boolean, onUse: InteractFn | null, prompt = ''): void {
  if (!it) return;
  it.usable = usable;
  it.highlight = usable;
  it.onUse = onUse;
  if (prompt) it.prompt = prompt;
}

/** Is a player on his feet within `r` metres of the point? Returns the player index or -1. */
export function playerOn(w: World, x: number, y: number, r: number, except = -1): number {
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (i === except || !p || !p.up) continue;
    const dx = p.actor.x - x;
    const dy = p.actor.y - y;
    if (dx * dx + dy * dy <= r * r) return i;
  }
  return -1;
}

/** Closest point of the segment a→b to p (writes `hit`). Returns the distance. */
const hit = { x: 0, y: 0 };
export function segmentDistance(ax: number, ay: number, bx: number, by: number, px: number, py: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  let t = l2 > 1e-6 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  hit.x = ax + dx * t;
  hit.y = ay + dy * t;
  return Math.sqrt((px - hit.x) * (px - hit.x) + (py - hit.y) * (py - hit.y));
}

/** Does this player's current action cross the rope a→b (a swing in reach, a dash through it, one of his shots)? */
export function strikesRope(w: World, p: PlayerState, ax: number, ay: number, bx: number, by: number): boolean {
  if (!p.up) return false;
  const a = p.actor;
  const d = segmentDistance(ax, ay, bx, by, a.x, a.y);
  if (p.dashT > 0 && d < 0.8) return true;
  const c = p.cast;
  if (c.state !== CAST_IDLE && c.ab && c.slot !== Slot.Dash) {
    const reach = c.ab.tags.includes('melee') ? Math.max(2.4, c.ab.range) : 1.6;
    if (d < 0.7) return true;
    if (d <= reach + 0.3) {
      let diff = Math.atan2(hit.y - a.y, hit.x - a.x) - a.facing;
      diff = Math.abs(((diff + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (diff < 1.3) return true;
    }
  }
  for (let i = 0; i < w.projectiles.length; i++) {
    const pr = w.projectiles[i];
    if (pr.active && pr.ownerPlayer === p.index && segmentDistance(ax, ay, bx, by, pr.x, pr.y) < pr.radius + 0.45) return true;
  }
  return false;
}

/**
 * The small chair of the throne hall: nothing the king does is aimed at it. Moves a target point out of the
 * forbidden circle (`chair_avoidRadius` + `pad`). Rooms without a tag 'chair' are unaffected.
 */
export function clearOfChair(w: World, def: EnemyDef | BossDef, p: { x: number; y: number }, pad = 0): void {
  const c = w.layout.tags.chair;
  if (!c) return;
  const min = bossParam(def, 'chair_avoidRadius', 0) + pad;
  if (min <= 0) return;
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d >= min) return;
  const m = w.layout.tags.center;
  // straight out; from the chair itself towards the middle of the hall
  const ux = d > 0.05 ? dx / d : (m.x - c.x) / (Math.hypot(m.x - c.x, m.y - c.y) || 1);
  const uy = d > 0.05 ? dy / d : (m.y - c.y) / (Math.hypot(m.x - c.x, m.y - c.y) || 1);
  p.x = c.x + ux * min;
  p.y = c.y + uy * min;
}
/** Angle between the direction `dir` from the boss and the chair (π when there is no chair). */
export function chairAngle(w: World, e: Actor, dir: number): number {
  const c = w.layout.tags.chair;
  if (!c) return Math.PI;
  const a = Math.atan2(c.y - e.y, c.x - e.x) - dir;
  return Math.abs(((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
}
