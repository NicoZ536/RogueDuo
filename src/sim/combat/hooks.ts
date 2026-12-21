/**
 * Additive hook points for class scripts (src/sim/scripts/**). Hooks are module-level functions registered once at
 * import time; they run in registration order and must not allocate per call.
 *
 *  - Cast terms: a bundle flag may change what the next cast costs (resource, cooldown, channel drain).
 *      `apply(p, ab, terms)` must be free of side effects — it is also asked every tick for the HUD / the
 *      "can I cast this" check. `commit(w, p, ab)` runs once when a cast that `apply` accepted is paid
 *      (effect moment, before the script fires and before onCast triggers).
 *  - Pre-death: called for a dying enemy while its statuses are still readable (killActor clears them afterwards).
 *      Do not deal damage or apply statuses directly from here (the kill is still being processed) — schedule it.
 *  - Incoming damage: a bundle flag may redirect or absorb a part of a hit on its player — after the player's own
 *      mitigation and `coop_damage_share_20`, before shields and hp. Returns the damage that remains.
 *  - Incoming damage: a bundle flag may redirect or absorb a part of a hit on its player — after the player's own
 *      mitigation and `coop_damage_share_20`, before shields and hp. Returns the damage that remains.
 *  - Heal: heals caused by a player actor (HealHook). `scale` changes the amount before healPower / healTaken;
 *      `after` runs once the heal is applied (`lastHeal` holds raw amount and overheal). Neither may heal directly.
 *  - Damage taken: `damageTakenHook` may reduce what a player loses after own mitigation, before shields.
 */
import type { ResolvedAbility } from '../build/ability';
import type { Actor } from '../core/entities';
import type { World } from '../core/world';
import type { PlayerState } from '../players/player';

export interface CastTerms {
  /** Resource cost of the cast (negative = generation). */
  cost: number;
  /** Multiplier of the cooldown this cast starts. */
  cdMul: number;
  /** Multiplier of `costPerSec` while the cast channels. */
  drainMul: number;
}

export interface CastTermsHook {
  /** Only asked for builds that carry this bundle flag. */
  flag: string;
  /** Returns true if the hook changed `terms`. */
  apply(p: PlayerState, ab: ResolvedAbility, terms: CastTerms): boolean;
  commit?(w: World, p: PlayerState, ab: ResolvedAbility): void;
}

export type PreDeathHook = (w: World, victim: Actor, killer: Actor | null) => void;

export interface HealHook {
  /** Only asked for builds that carry this bundle flag ('' = every build). */
  flag: string;
  /** Multiplier for a heal of `p` on `tgt`. */
  scale?(w: World, p: PlayerState, tgt: Actor): number;
  /** `quiet`: lifesteal, regeneration, potions, heals of trigger effects. */
  after?(w: World, p: PlayerState, tgt: Actor, quiet: boolean): void;
}

export interface DamageTakenHook {
  flag: string;
  /** Returns the damage the player still takes. */
  apply(w: World, p: PlayerState, amount: number): number;
}

export interface IncomingHook {
  /** Only asked for players whose build carries this bundle flag. */
  flag: string;
  /** `amount` > 0; return what is left of it. Do not call dealDamage from here (the outer hit is still running). */
  apply(w: World, p: PlayerState, amount: number, src: Actor | null, hf: number): number;
}

const incoming: IncomingHook[] = [];
export interface IncomingHook {
  /** Only asked for players whose build carries this bundle flag. */
  flag: string;
  /** `amount` > 0; return what is left of it. Do not call dealDamage from here (the outer hit is still running). */
  apply(w: World, p: PlayerState, amount: number, src: Actor | null, hf: number): number;
}

const incoming: IncomingHook[] = [];
const castHooks: CastTermsHook[] = [];
const healHooks: HealHook[] = [];
const takenHooks: DamageTakenHook[] = [];
const preDeath: PreDeathHook[] = [];
const terms: CastTerms = { cost: 0, cdMul: 1, drainMul: 1 };

export function registerCastTermsHook(hook: CastTermsHook): void {
  castHooks.push(hook);
}
export function registerPreDeathHook(fn: PreDeathHook): void {
  preDeath.push(fn);
}
/** Hooks run in registration order. */
export function registerIncomingHook(hook: IncomingHook): void {
  incoming.push(hook);
}

/** Damage pipeline: what a hit on a player still deals after the incoming hooks of the build. */
export function incomingDamage(w: World, p: PlayerState, amount: number, src: Actor | null, hf: number): number {
  for (let i = 0; i < incoming.length && amount > 0; i++) {
    if (p.build.hasFlag(incoming[i].flag)) amount = incoming[i].apply(w, p, amount, src, hf);
  }
  return amount > 0 ? amount : 0;
}
/** Hooks run in registration order. */
export function registerIncomingHook(hook: IncomingHook): void {
  incoming.push(hook);
}

/** Damage pipeline: what a hit on a player still deals after the incoming hooks of the build. */
export function incomingDamage(w: World, p: PlayerState, amount: number, src: Actor | null, hf: number): number {
  for (let i = 0; i < incoming.length && amount > 0; i++) {
    if (p.build.hasFlag(incoming[i].flag)) amount = incoming[i].apply(w, p, amount, src, hf);
  }
  return amount > 0 ? amount : 0;
}
export function registerHealHook(hook: HealHook): void {
  healHooks.push(hook);
}
export function registerDamageTakenHook(hook: DamageTakenHook): void {
  takenHooks.push(hook);
}

/** Terms of casting `ab` right now (shared object, valid until the next call). `w` given = pay: hooks commit. */
export function castTerms(p: PlayerState, ab: ResolvedAbility, w: World | null = null): CastTerms {
  terms.cost = ab.cost;
  terms.cdMul = 1;
  terms.drainMul = 1;
  for (let i = 0; i < castHooks.length; i++) {
    const h = castHooks[i];
    if (p.build.hasFlag(h.flag) && h.apply(p, ab, terms) && w !== null && h.commit) h.commit(w, p, ab);
  }
  return terms;
}

export function runPreDeathHooks(w: World, victim: Actor, killer: Actor | null): void {
  for (let i = 0; i < preDeath.length; i++) preDeath[i](w, victim, killer);
}

export function healScale(w: World, p: PlayerState, tgt: Actor): number {
  let m = 1;
  for (let i = 0; i < healHooks.length; i++) {
    const h = healHooks[i];
    if (h.scale && (h.flag === '' || p.build.hasFlag(h.flag))) m *= h.scale(w, p, tgt);
  }
  return m;
}
export function runHealHooks(w: World, p: PlayerState, tgt: Actor, quiet: boolean): void {
  for (let i = 0; i < healHooks.length; i++) {
    const h = healHooks[i];
    if (h.after && (h.flag === '' || p.build.hasFlag(h.flag))) h.after(w, p, tgt, quiet);
  }
}
export function damageAfterHooks(w: World, p: PlayerState, amount: number): number {
  for (let i = 0; i < takenHooks.length; i++) if (p.build.hasFlag(takenHooks[i].flag)) amount = takenHooks[i].apply(w, p, amount);
  return amount;
}
