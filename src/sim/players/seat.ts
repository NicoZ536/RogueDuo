/**
 * What a player who left a running expedition finds again when they take their seat back: boons, wounds, potions,
 * ultimate charge and rerolls. Leaving and returning is therefore neither a loss nor a free heal.
 */
import type { World } from '../core/world';
import { recompilePlayer, type PlayerState } from './player';

export interface SeatState {
  name: string;
  classId: string;
  boons: Record<string, number>;
  boonRerolls: number;
  hpFraction: number;
  ultCharge: number;
  potions: number;
}

/** Someone who left while downed or dead comes back on their feet, but only just. */
const RETURN_HP_MIN = 0.3;

export function saveSeat(p: PlayerState): SeatState {
  const a = p.actor;
  return {
    name: p.loadout.name,
    classId: p.loadout.classId,
    boons: { ...p.boons },
    boonRerolls: p.boonRerolls,
    hpFraction: p.up && a.maxHp > 0 ? a.hp / a.maxHp : 0,
    ultCharge: p.ultCharge,
    potions: p.potions,
  };
}

/** Returns false (nothing changed) when somebody else, or another class, sits down. */
export function restoreSeat(w: World, p: PlayerState, seat: SeatState): boolean {
  if (seat.name !== p.loadout.name || seat.classId !== p.loadout.classId) return false;
  p.boons = { ...seat.boons };
  p.boonRerolls = seat.boonRerolls;
  recompilePlayer(w, p);
  p.actor.hp = p.actor.maxHp * Math.min(p.healCap, Math.max(RETURN_HP_MIN, seat.hpFraction));
  p.ultCharge = seat.ultCharge;
  p.potions = Math.min(p.potionsMax, seat.potions);
  return true;
}
