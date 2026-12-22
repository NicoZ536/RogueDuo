/** Helpers shared by all scripts of the Finsternis (fi). No state, no allocations per tick. */
import { DB } from '../../../data/registry';
import { FI_MECHANICS } from '../../../data/content/enemies/finsternis/mechanics';
import { ANIM_IDS, type AnimId, type BossDef, type EnemyAttackDef, type EnemyDef } from '../../../data/types';
import { STATUS_IDS, type StatusId } from '../../../shared/ids';
import { Tile } from '../../api';
import { brainOf } from '../../ai/brain';
import { bossFightTime } from '../../bosses/framework';
import { dealDamage } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { applyStatus } from '../../combat/status';
import { findFreeSpot, teleportActor } from '../../core/collision';
import { type Actor, type Interactable, type InteractFn } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { soulEchoDuration } from '../../coop/runflags';
import { aiCancelAttack } from '../../enemies/ai';
import { spawnInteractable } from '../../interact';
import type { PlayerState } from '../../players/player';
import type { Point } from '../../world/grid';

export const FI = 'finsternis';
/** Scripts of the two expedition modifiers. */
export const DEEP_SUN = 'fi_mod_deep_sun';
export const HUNGRY = 'fi_mod_hungry_threshold';
export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
export const dist2 = (ax: number, ay: number, bx: number, by: number): number => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
/** Smallest unsigned angle between two directions. */
export function angDiff(a: number, b: number): number {
  return Math.abs(((((a - b + Math.PI) % TAU) + TAU) % TAU) - Math.PI);
}
/** Signed angle from `a` to `b`, −π … π. */
export function angTo(a: number, b: number): number {
  return ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
}
export const animIdx = (id: AnimId): number => ANIM_IDS.indexOf(id);
export const statusIdx = (id: StatusId): number => STATUS_IDS.indexOf(id);

/** Number of a boss mechanic (data/content/enemies/finsternis/mechanics.ts); resolve once at module load. */
export function mechNum(boss: string, mechanic: string, name: string): number {
  const m = FI_MECHANICS.find((q) => q.boss === boss && q.mechanic === mechanic);
  const v = m?.params[name];
  if (v === undefined) throw new Error(`FI_MECHANICS: ${boss}/${mechanic}.${name} fehlt`);
  return v;
}
/** Param of an attack of a boss or enemy (also outside of its own pattern). */
export function attackParam(def: EnemyDef | BossDef | null, id: string, name: string, dflt: number): number {
  const a = def?.attacks.find((q) => q.id === id);
  const v = a?.params[name];
  return v === undefined ? dflt : v;
}
export function attackIndex(def: EnemyDef | BossDef, id: string): number {
  for (let i = 0; i < def.attacks.length; i++) if (def.attacks[i].id === id) return i;
  return -1;
}
/** Is the enemy inside this attack right now? */
export function running(e: Actor, id: string): boolean {
  const ai = e.ai;
  if (!ai || ai.state === 0 || !e.enemyDef) return false;
  const a: EnemyAttackDef | undefined = e.enemyDef.attacks[ai.atkIdx];
  return !!a && a.id === id;
}
/** 0 Wanderer, 1 Veteran, 2 Albtraum, 3 Verdammnis, 4 Ewige Finsternis. */
export function diffOrder(w: World): number {
  return DB.difficulties.find(w.difficultyId)?.order ?? 0;
}
/** Param of an active expedition modifier of this script (dflt when it is not active). */
export function modParam(w: World, script: string, name: string, dflt: number): number {
  for (let i = 0; i < w.modifiers.length; i++) {
    const m = w.modifiers[i].def;
    if (m.script === script) return m.params?.[name] ?? dflt;
  }
  return dflt;
}

export function playAnim(e: Actor, anim: number, dur: number): void {
  e.anim = anim;
  e.animSeq = (e.animSeq + 1) & 0xffff;
  e.animDur = dur;
  e.animT = dur;
}
const STUNNED = animIdx('stunned');
/** The enemy reels for `seconds`: its attack breaks off, it neither moves nor strikes. Works through stun immunity. */
export function daze(w: World, e: Actor, seconds: number): void {
  aiCancelAttack(w, e);
  const ai = e.ai;
  if (ai) {
    const b = brainOf(ai);
    if (b) {
      b.staggerUntil = Math.max(b.staggerUntil, w.time + seconds);
      b.exposedUntil = Math.max(b.exposedUntil, w.time + seconds);
    }
    if (ai.gcd < seconds) ai.gcd = seconds;
    ai.moveX = ai.moveY = 0;
  }
  playAnim(e, STUNNED, seconds);
}

/** A player who can act: connected, on his feet, part of the fight. */
export function able(p: PlayerState | null): p is PlayerState {
  return !!p && p.up && p.connected && p.actor.alive && !p.actor.downed;
}
export function ablePlayers(w: World): number {
  return (able(w.players[0]) ? 1 : 0) + (able(w.players[1]) ? 1 : 0);
}
/** The co-op pieces are played alone: one player in the session, or the partner is down. */
export function alone(w: World): boolean {
  return ablePlayers(w) < 2;
}
export function partnerActor(w: World, i: number): Actor | null {
  const q = w.players[i === 0 ? 1 : 0];
  return able(q) ? q.actor : null;
}
/** Echo time of solo co-op pieces: the authored value or the player's (talent) echo, whichever is longer. */
export function echoTime(w: World, authored: number): number {
  return Math.max(authored, soulEchoDuration(w));
}
export function hpPct(a: Actor): number {
  return a.maxHp > 0 ? a.hp / a.maxHp : 0;
}

/** Interactable of an arena by its tag; bare fights without a scene get it at the layout tag. */
export function piece(w: World, tag: string, def: string): Interactable | null {
  for (let i = 0; i < w.interactables.length; i++) {
    const it = w.interactables[i];
    if (it.active && it.tag === tag) return it;
  }
  const at = w.layout.tags[tag];
  return at ? spawnInteractable(w, def, at.x, at.y, null, tag) : null;
}
export function arm(it: Interactable | null, usable: boolean, onUse: InteractFn | null): void {
  if (!it) return;
  it.usable = usable;
  it.highlight = usable;
  it.onUse = onUse;
}

const HARD = HF.Unavoidable | HF.NoReact | HF.Aoe | HF.Proc;
/**
 * Arena spells ("Raumzauber"): the i-frames of a dash do not help, only being in the right place does. Real
 * invulnerability (spat out, revived, swapped) still holds, because it is longer than a dash.
 */
export function roomSpell(w: World, src: Actor | null, a: Actor, amount: number, dtype: 'shadow' | 'soul', abilityId: string | null): number {
  const p = a.player;
  const dash = !!p && p.dashT > 0 && a.invulnT <= 0.5;
  const keep = a.invulnT;
  if (dash) a.invulnT = 0;
  const dealt = dealDamage(w, src, a, amount, DTYPE_INDEX[dtype], HARD, abilityId, null);
  if (dash && a.alive) a.invulnT = keep;
  return dealt;
}
export function addStatus(w: World, a: Actor, id: StatusId, stacks: number, dur: number, src: Actor | null): void {
  if (a.alive) applyStatus(w, a, statusIdx(id), stacks, dur, src);
}

/** Closest point of the segment a→b to p is written to `seg`. Returns the distance. */
export const seg = { x: 0, y: 0, t: 0 };
export function segmentDistance(ax: number, ay: number, bx: number, by: number, px: number, py: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  let t = l2 > 1e-6 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  seg.t = t;
  seg.x = ax + dx * t;
  seg.y = ay + dy * t;
  return Math.sqrt(dist2(px, py, seg.x, seg.y));
}

export function solid(w: World, x: number, y: number): boolean {
  const t = w.tile(x, y);
  return t !== Tile.Wall && t !== Tile.Pit && t !== Tile.Void;
}
/** Put somebody at `dist` metres from (x, y) along `dir`, as far as the ground allows. */
export function putInFront(w: World, a: Actor, x: number, y: number, dir: number, dist: number): void {
  for (let d = dist; d > 1; d -= 0.5) {
    const px = x + Math.cos(dir) * d;
    const py = y + Math.sin(dir) * d;
    if (!solid(w, px, py)) continue;
    const f = findFreeSpot(w, px, py, a.radius, 2);
    if (!solid(w, f.x, f.y)) continue;
    teleportActor(w, a, f.x, f.y);
    return;
  }
  const c = centerOf(w);
  const f = findFreeSpot(w, c.x, c.y, a.radius, 8);
  teleportActor(w, a, f.x, f.y);
}
const mid: Point = { x: 0, y: 0 };
export function centerOf(w: World): Point {
  const c = w.layout.tags.center;
  mid.x = c ? c.x : w.layout.w / 2;
  mid.y = c ? c.y : w.layout.h / 2;
  return mid;
}
/** The sky held its breath until the fight began: from its first second on the arena has the air of its place. */
export function breakSilence(w: World, boss: Actor, id: string): void {
  if (w.layout.weather === 'silence' && bossFightTime(boss) > 0.3) setWeather(w, id);
}
export function setWeather(w: World, id: string): void {
  if (w.layout.weather === id) return;
  w.layout.weather = id;
  w.emit({ t: 'env', change: `weather_${id}` });
}
export function say(w: World, text: string, sub: string, style: 'warning' | 'phase' | 'success' = 'warning'): void {
  w.emit({ t: 'announce', text, sub, style });
}
