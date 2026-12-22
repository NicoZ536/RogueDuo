/**
 * Small helpers shared by the scripts of the Abgrund. The generic ones (params, daze, echo time …) already exist for
 * the Frostkrone and are re-exported so that every script of this region has one import.
 */
import type { EnemyDef, BossDef } from '../../../data/types';
import { TEAM_ENEMY, TEAM_PLAYER, type Actor } from '../../core/entities';
import type { World } from '../../core/world';

export { DEG, TAU, able, ablePlayers, aiParam, angDiff, animIdx, ap, attackIndex, attackOf, daze, diffOrder, dist2, echoTime, isDazed, lib, modParam, nearestPlayer, playAnim, setWeather } from '../frostkrone/util';

export const AB = 'abgrund';

/** Player actor `i` when it stands on its feet, else null. */
export function standing(w: World, i: number): Actor | null {
  const p = w.players[i];
  return p && p.up ? p.actor : null;
}
/** The player who is hurt by / owns this source (summons count for their owner), -1 = nobody. */
export function sidePlayer(src: Actor | null): number {
  if (!src) return -1;
  return src.player ? src.player.index : src.ownerPlayer;
}
/** The other standing player, or null. */
export function partnerOf(w: World, player: number): Actor | null {
  return player < 0 ? null : standing(w, 1 - player);
}
export function enemyTeam(team: number): number {
  return team === TEAM_PLAYER ? TEAM_ENEMY : TEAM_PLAYER;
}
export function isBossLike(e: Actor): boolean {
  return e.boss || e.miniboss;
}
export function defOf(e: Actor): EnemyDef | BossDef | null {
  return e.enemyDef;
}
/** Turn an attack off for `seconds` (never shortens a running cooldown). */
export function lockAttack(e: Actor, idx: number, seconds: number): void {
  const ai = e.ai;
  if (ai && idx >= 0 && idx < ai.cds.length && ai.cds[idx] < seconds) ai.cds[idx] = seconds;
}
