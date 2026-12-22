/** Small helpers shared by the scripts of the Frostkrone. */
import { ANIM_IDS, type BossDef, type EnemyAttackDef, type EnemyDef } from '../../../data/types';
import { DB } from '../../../data/registry';
import { brainOf } from '../../ai/brain';
import { soulEchoDuration } from '../../coop/runflags';
import type { Actor } from '../../core/entities';
import type { World } from '../../core/world';
import { aiCancelAttack, getAiArchetype } from '../../enemies/ai';
import type { AiArchetypeImpl } from '../../enemies/types';
import type { PlayerState } from '../../players/player';

export const FK = 'frostkrone';
export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
const ANIM_STUNNED = ANIM_IDS.indexOf('stunned');

export function animIdx(id: (typeof ANIM_IDS)[number]): number {
  return ANIM_IDS.indexOf(id);
}
export function playAnim(e: Actor, anim: number, dur: number): void {
  e.anim = anim;
  e.animSeq = (e.animSeq + 1) & 0xffff;
  e.animDur = dur;
  e.animT = dur;
}

/** EnemyDef.ai.params with a default. */
export function aiParam(def: EnemyDef | BossDef | null, name: string, dflt: number): number {
  const v = def?.ai.params?.[name];
  return v === undefined ? dflt : v;
}
/** EnemyAttackDef.params with a default. */
export function ap(atk: EnemyAttackDef | null | undefined, name: string, dflt: number): number {
  const v = atk?.params[name];
  return v === undefined ? dflt : v;
}
export function attackOf(def: EnemyDef | BossDef, pattern: string): EnemyAttackDef | null {
  for (let i = 0; i < def.attacks.length; i++) if (def.attacks[i].pattern === pattern) return def.attacks[i];
  return null;
}
export function attackIndex(def: EnemyDef | BossDef, id: string): number {
  for (let i = 0; i < def.attacks.length; i++) if (def.attacks[i].id === id) return i;
  return -1;
}

/** Library archetype by id (all of them are registered before this module loads). */
export function lib(id: string): AiArchetypeImpl {
  const a = getAiArchetype(id);
  if (!a) throw new Error(`[fk] archetype ${id} is not registered`);
  return a;
}

/** Order of the current difficulty (0 = Wanderer). */
export function diffOrder(w: World): number {
  return DB.difficulties.find(w.difficultyId)?.order ?? 0;
}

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
  playAnim(e, ANIM_STUNNED, seconds);
}
/** Dazed by a crash, a broken song … (see `daze`). */
export function isDazed(w: World, e: Actor): boolean {
  const b = brainOf(e.ai);
  return !!b && w.time < b.exposedUntil;
}

/** Players that can act (connected, alive, on their feet). */
export function ablePlayers(w: World): number {
  let n = 0;
  for (let i = 0; i < 2; i++) if (able(w.players[i])) n++;
  return n;
}
export function able(p: PlayerState | null): p is PlayerState {
  return !!p && p.up && p.connected;
}
/** Echo time of solo pieces: the authored value or the team's (talent) echo, whichever is longer. */
export function echoTime(w: World, authored: number): number {
  return Math.max(authored, soulEchoDuration(w));
}

export function dist2(ax: number, ay: number, bx: number, by: number): number {
  return (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
}
export function angDiff(a: number, b: number): number {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  else if (d < -Math.PI) d += TAU;
  return d;
}

/** Nearest living player to a point (null when nobody stands). */
export function nearestPlayer(w: World, x: number, y: number): Actor | null {
  let best: Actor | null = null;
  let bd = Infinity;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p || !p.up) continue;
    const d = dist2(p.actor.x, p.actor.y, x, y);
    if (d < bd) {
      bd = d;
      best = p.actor;
    }
  }
  return best;
}

/** The weather of the room changes while people stand in it. */
export function setWeather(w: World, id: string): void {
  if (w.layout.weather === id) return;
  w.layout.weather = id;
  w.emit({ t: 'env', change: `weather_${id}` });
}

/** Param of an active expedition modifier of this script (dflt when it is not active). */
export function modParam(w: World, script: string, name: string, dflt: number): number {
  for (let i = 0; i < w.modifiers.length; i++) {
    const m = w.modifiers[i].def;
    if (m.script === script) return m.params?.[name] ?? dflt;
  }
  return dflt;
}

/** Direction limited to `max` radians away from `from`. */
export function turnBy(from: number, to: number, max: number): number {
  const d = angDiff(to, from);
  return from + (d > max ? max : d < -max ? -max : d);
}
