/**
 * Hook points around single hits (additive, for class scripts; see also ./hooks.ts). Module-level functions, no
 * allocations per call.
 *
 *  - Player hits (`registerHitHook`): `before` may change a direct hit of the player actor right before the crit
 *      roll (procs included — check `hf`; avoided hits never get here); `after` runs once a direct, non-proc hit
 *      and all its triggers are done.
 *  - Damage watchers (`World.damageWatchers`, pushed by scripts while they need them): see every damage instance at
 *      the very end of dealDamage, DoT ticks and kills included. The list is emptied on room changes.
 */
import type { Actor } from '../core/entities';
import type { World } from '../core/world';
import type { PlayerState } from '../players/player';

/** What a `before` hook may change about the running hit (shared object, reset per hit). */
export interface HitMods {
  /** Extra damage multiplier. */
  mul: number;
  forceCrit: boolean;
  /** The hit neither profits from the attacker's stealth nor ends it. */
  keepStealth: boolean;
  /** Tags of the hit (trigger conditions, synergies). Replace the array, never mutate it. */
  tags: readonly string[] | null;
}

export interface HitHook {
  /** Only asked for builds that carry this bundle flag ('' = every build: rules of single enemies). */
  flag: string;
  before?(w: World, p: PlayerState, tgt: Actor, hf: number, abilityId: string | null, m: HitMods): void;
  after?(w: World, p: PlayerState, tgt: Actor, hf: number, abilityId: string | null): void;
}

export interface DamageWatcher {
  onDamage(w: World, src: Actor | null, tgt: Actor, amount: number, hf: number, killed: boolean): void;
}

const hooks: HitHook[] = [];
/** Result of the last `hitHooksBefore` call — copy what you need, nested hits overwrite it. */
export const hitMods: HitMods = { mul: 1, forceCrit: false, keepStealth: false, tags: null };

export function registerHitHook(hook: HitHook): void {
  hooks.push(hook);
}

/** Collect the `before` hooks of a direct player hit into `hitMods`. */
export function hitHooksBefore(w: World, p: PlayerState, tgt: Actor, hf: number, abilityId: string | null, tags: readonly string[] | null): void {
  hitMods.mul = 1;
  hitMods.forceCrit = false;
  hitMods.keepStealth = false;
  hitMods.tags = tags;
  for (let i = 0; i < hooks.length; i++) {
    const h = hooks[i];
    if (h.before && (h.flag === '' || p.build.hasFlag(h.flag))) h.before(w, p, tgt, hf, abilityId, hitMods);
  }
}

export function hitHooksAfter(w: World, p: PlayerState, tgt: Actor, hf: number, abilityId: string | null): void {
  for (let i = 0; i < hooks.length; i++) {
    const h = hooks[i];
    if (h.after && (h.flag === '' || p.build.hasFlag(h.flag))) h.after(w, p, tgt, hf, abilityId);
  }
}

/** Tell every active watcher about a finished damage instance (watchers may remove themselves while running). */
export function notifyDamageWatchers(w: World, src: Actor | null, tgt: Actor, amount: number, hf: number, killed: boolean): void {
  for (let i = w.damageWatchers.length - 1; i >= 0; i--) w.damageWatchers[i]?.onDamage(w, src, tgt, amount, hf, killed);
}
