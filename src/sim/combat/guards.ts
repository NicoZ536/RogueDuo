/**
 * Additive hook points on the RECEIVING side of combat plus a per-tick class step. Companion to combat/hooks.ts
 * (cast terms, heals, pre-death). A class script registers one `ClassGuard` per class; `applyBuild` binds it to
 * the player (`PlayerState.guard`), classes without a guard cost nothing.
 *
 * Hooks are module-level functions, must not allocate and never keep references to their arguments.
 *
 * Order of a direct hit on a player:
 *   negate (both players' guards) → dodge / barrier → own mitigation → damage share → redirect (both players' guards)
 *   → shields → hp → lethal (after cheat_death_per_room / coop_life_pledge) → taken → onDamaged / onBlock …
 *   → shieldBroken for every keyed shield (ShieldInst.key) that was used up
 */
import type { ClassId } from '../../shared/ids';
import type { Actor } from '../core/entities';
import type { World } from '../core/world';
import type { PlayerState } from '../players/player';

/** A shield about to be added; `shieldGiven` may change every field. */
export interface ShieldRequest {
  amount: number;
  duration: number;
  /** '' = anonymous. Keyed shields have one slot per caster: re-applying adds to it (or replaces it) and refreshes the time. */
  key: string;
  /** Upper limit for the total of a keyed shield (0 = none). */
  cap: number;
}

export interface ClassGuard {
  classId: ClassId;
  /** The build was (re)compiled. */
  applied?(w: World, p: PlayerState): void;
  /** New run (`room` = false) or new room (`room` = true): drop timers and references to entities. */
  reset?(w: World, p: PlayerState, room: boolean): void;
  /** Every tick before statuses, buffs and actions — also while the player is downed. */
  step?(w: World, p: PlayerState, dt: number): void;
  /** True = the slot cannot be used right now (castBlockReason 'state'). */
  blocks?(p: PlayerState, slot: number): boolean;
  /** True = show the slot as active in the HUD although no cast is running. */
  slotActive?(p: PlayerState, slot: number): boolean;
  /** `p` = guard owner, `victim` = the player actor being hit directly (may be the partner). True = the hit is negated. */
  negate?(w: World, p: PlayerState, victim: Actor, src: Actor | null, base: number, hf: number, abilityId: string | null): boolean;
  /** `p` = guard owner, `victim` = damaged player actor (own or partner). Returns the damage the victim still takes. */
  redirect?(w: World, p: PlayerState, victim: Actor, src: Actor | null, amount: number, hf: number): number;
  /** `p` was damaged (`amount` = shield + hp damage, DoT ticks included — see HF.Dot). */
  taken?(w: World, p: PlayerState, src: Actor | null, amount: number, hpDamage: number, hf: number): void;
  /** `p` would go down now. True = saved (the hook has set the hp). */
  lethal?(w: World, p: PlayerState): boolean;
  /** `p` receives a shield of `amount` (after shieldPower). Returns the amount that becomes a shield (0 = none). */
  shieldReceived?(w: World, p: PlayerState, amount: number): number;
  /** `p` grants a shield to `tgt`. */
  shieldGiven?(w: World, p: PlayerState, tgt: Actor, req: ShieldRequest): void;
  /** A keyed shield granted by `p` was used up by damage on `holder`. */
  shieldBroken?(w: World, p: PlayerState, holder: Actor, key: string): void;
}

const guards = new Map<ClassId, ClassGuard>();

export function registerClassGuard(g: ClassGuard): void {
  guards.set(g.classId, g);
}
export function classGuard(id: ClassId): ClassGuard | null {
  return guards.get(id) ?? null;
}

export function hitNegated(w: World, victim: Actor, src: Actor | null, base: number, hf: number, abilityId: string | null): boolean {
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (p && p.guard && p.guard.negate && p.guard.negate(w, p, victim, src, base, hf, abilityId)) return true;
  }
  return false;
}

export function redirected(w: World, victim: Actor, src: Actor | null, amount: number, hf: number): number {
  for (let i = 0; i < 2 && amount > 0; i++) {
    const p = w.players[i];
    if (p && p.guard && p.guard.redirect) amount = p.guard.redirect(w, p, victim, src, amount, hf);
  }
  return amount;
}

/** Report keyed shields on `holder` that damage used up (`ShieldInst.broke`) to the player who granted them. */
export function reportBrokenShields(w: World, holder: Actor): void {
  for (let i = 0; i < holder.shields.length; i++) {
    const sh = holder.shields[i];
    if (!sh.broke) continue;
    const key = sh.key;
    const p = sh.by >= 0 ? w.players[sh.by] : null;
    sh.broke = false;
    sh.key = '';
    if (p && p.guard && p.guard.shieldBroken) p.guard.shieldBroken(w, p, holder, key);
  }
}
