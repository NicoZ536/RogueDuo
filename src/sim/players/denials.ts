/**
 * Things an enemy can take from a player for a while (additive engine extension): an ability slot ("vergessen"),
 * one run boon ("gestrichen") or the soul act. Cooldowns keep running, nothing is lost for good.
 *
 * Every denial is announced by the `denied` event, so that both devices can show what the partner is missing, and
 * is visible in PlayerHud (SlotHud.locked, boonStruck, soulActLock). Dropped by a full run reset.
 */
import { DB } from '../../data/registry';
import type { World } from '../core/world';
import { recompilePlayer, type PlayerState } from './player';

/** Lock an ability slot for `seconds` (a longer running lock stays). */
export function lockSlot(w: World, p: PlayerState, slot: number, seconds: number): void {
  const until = w.time + seconds;
  if (p.lockUntil[slot] >= until) return;
  p.lockUntil[slot] = until;
  const ab = p.slots[slot].ab;
  w.emit({ t: 'denied', player: p.index, kind: 'skill', id: ab ? ab.id : '', slot, dur: seconds });
}

export function lockSoulAct(w: World, p: PlayerState, seconds: number): void {
  p.soulActLock = Math.max(p.soulActLock, w.time + seconds);
  w.emit({ t: 'denied', player: p.index, kind: 'soulAct', id: p.soulAct ? p.soulAct.id : '', dur: seconds });
}

/** Strike a run boon out of the build for `seconds`. At most one per player at a time; false = nothing happened. */
export function strikeBoon(w: World, p: PlayerState, boon: string, seconds: number): boolean {
  if (p.struckBoon !== '' || !(p.boons[boon] > 0) || !DB.boons.has(boon)) return false;
  p.struckBoon = boon;
  p.struckUntil = w.time + seconds;
  recompilePlayer(w, p);
  w.emit({ t: 'denied', player: p.index, kind: 'boon', id: boon, dur: seconds });
  return true;
}

/** Give a struck boon back once its time is over (called by stepPlayer). */
export function restoreBoon(w: World, p: PlayerState): void {
  p.struckBoon = '';
  p.struckUntil = 0;
  recompilePlayer(w, p);
}
