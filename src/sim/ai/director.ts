/**
 * Attack director: keeps large groups readable. Only a few enemies may be in the middle of an attack on the same
 * player at once (melee and ranged are counted separately), and two attacks on one player never start in the same
 * instant. Everybody else keeps moving — circling, repositioning — until a slot is free, so a pack presses the
 * players in a steady flow instead of one unavoidable wall of hits.
 *
 * Free of the limit: elites, wardens and bosses, combo chains, attacks without damage (heals, summons) and
 * attacks flagged `params.noToken` or `params.suicide` (bombers).
 */
import { DB } from '../../data/registry';
import type { EnemyAttackDef } from '../../data/types';
import { TEAM_ENEMY, type Actor } from '../core/entities';
import type { World } from '../core/world';
import { AI_ACTIVE, AI_WINDUP } from '../enemies/ai';

/** Simultaneous attackers per player and kind (melee / ranged) on the lowest difficulty. */
export const BASE_TOKENS = 3;
/** Rooms with more enemies than this get one more slot. */
const CROWD = 9;
/** Smallest gap between two attack starts on the same player in seconds. */
export const START_GAP = 0.12;
const MELEE_RANGE = 4;

class DirectorState {
  tick = -1;
  limit = BASE_TOKENS;
  /** Running attacks: [player 0 melee, player 0 ranged, player 1 melee, player 1 ranged]. */
  readonly busy = new Int32Array(4);
  readonly lastStart = new Float64Array(2).fill(-100);
}
const states = new WeakMap<World, DirectorState>();

function kindOf(atk: EnemyAttackDef): number {
  return atk.range[1] > MELEE_RANGE ? 1 : 0;
}
function limited(e: Actor, atk: EnemyAttackDef): boolean {
  return !e.elite && !e.boss && !e.miniboss && atk.dmg > 0 && !(atk.params.noToken > 0) && !(atk.params.suicide > 0);
}

function sync(w: World): DirectorState {
  let s = states.get(w);
  if (!s) {
    s = new DirectorState();
    states.set(w, s);
  }
  if (s.tick === w.tick) return s;
  s.tick = w.tick;
  // the clock restarts with every scene
  if (s.lastStart[0] > w.time) s.lastStart[0] = -100;
  if (s.lastStart[1] > w.time) s.lastStart[1] = -100;
  const diff = DB.difficulties.find(w.difficultyId);
  s.limit = BASE_TOKENS + ((diff ? diff.order : 0) >> 1) + (w.enemiesAlive > CROWD ? 1 : 0);
  s.busy.fill(0);
  const actors = w.actors;
  for (let i = 0; i < actors.length; i++) {
    const a = actors[i];
    const ai = a.ai;
    if (!a.alive || a.team !== TEAM_ENEMY || !ai || !a.enemyDef || (ai.state !== AI_WINDUP && ai.state !== AI_ACTIVE)) continue;
    const atk = a.enemyDef.attacks[ai.atkIdx];
    if (!atk || !limited(a, atk)) continue;
    const t = ai.targetId ? w.getAlive(ai.targetId) : null;
    if (t && t.ownerPlayer >= 0) s.busy[t.ownerPlayer * 2 + kindOf(atk)]++;
  }
  return s;
}

/** May this enemy start `atk` on `target` now? */
export function maySwing(w: World, e: Actor, target: Actor, atk: EnemyAttackDef): boolean {
  if (target.ownerPlayer < 0 || !limited(e, atk)) return true;
  const s = sync(w);
  if (w.time - s.lastStart[target.ownerPlayer] < START_GAP) return false;
  return s.busy[target.ownerPlayer * 2 + kindOf(atk)] < s.limit;
}

/** An attack started: take a slot. */
export function noteSwing(w: World, e: Actor, target: Actor | null, atk: EnemyAttackDef): void {
  if (!target || target.ownerPlayer < 0 || !limited(e, atk)) return;
  const s = sync(w);
  s.busy[target.ownerPlayer * 2 + kindOf(atk)]++;
  s.lastStart[target.ownerPlayer] = w.time;
}
