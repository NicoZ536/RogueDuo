/** Ability script interface and the per-cast context handed to scripts. */
import type { ResolvedAbility } from '../build/ability';
import type { Actor } from '../core/entities';
import { S } from '../core/stats';
import type { World } from '../core/world';
import type { PlayerState } from '../players/player';

/** State of an ongoing cast (one per player). */
export class CastState {
  /** 0 idle, 1 windup, 2 channel, 3 recover. */
  state = 0;
  slot = -1;
  ab: ResolvedAbility | null = null;
  script: AbilityScript | null = null;
  /** Seconds left in the current state. */
  t = 0;
  /** Seconds spent channeling. */
  elapsed = 0;
  /** Accumulator for channel ticks (scripts). */
  acc = 0;
  /** Button (Btn flag) that must stay held for hold-to-channel abilities (0 = none). */
  holdBtn = 0;
  /** Multiplier of `costPerSec` for this cast (combat/hooks: cast terms). */
  drainMul = 1;
  /** Weight class of this cast's hits incl. the combo finisher (combat/weight). */
  weight = 0;
  /** Glide towards the target during the windup (abilities/magnet): seconds left, duration, metres. */
  glideT = 0;
  glideDur = 0;
  glideDist = 0;
  /** Metres the script's own lunge may still close at the hit moment (glide + lunge never exceed the magnet's reach). */
  glideRest = 0;
  /** The magnet handles the approach of this cast (lib.lunge then only closes what is left). */
  glided = false;
  /** Free scratch numbers for scripts (reset on every cast start). */
  n0 = 0;
  n1 = 0;
  n2 = 0;
  n3 = 0;
}

export const CAST_IDLE = 0;
export const CAST_WINDUP = 1;
export const CAST_CHANNEL = 2;
export const CAST_RECOVER = 3;

/**
 * Everything a script needs for one cast. One instance per caster is reused for all its casts
 * (never keep a reference across ticks — copy what you need into Delayed / Projectile / Zone fields).
 */
export class CastCtx {
  w!: World;
  actor!: Actor;
  player: PlayerState | null = null;
  ab!: ResolvedAbility;
  cast: CastState | null = null;
  slot = -1;
  /** Aim direction (radians) and aim point. */
  dir = 0;
  tx = 0;
  ty = 0;
  /** Auto-target chosen at cast start (may have died since). */
  target: Actor | null = null;
  /** True when the player aimed manually. */
  manual = false;
  /** Basic attack combo step 0..2. */
  step = 0;
  /** Effect scale (1 normally; soul acts / echoes may cast at reduced power). */
  scale = 1;

  /** Resolved numeric param (talent-modified) with a default. */
  p(name: string, dflt = 0): number {
    const v = this.ab.params[name];
    return v === undefined ? dflt : v;
  }
  flag(name: string): boolean {
    return this.ab.flags.has(name);
  }
  /** Caster's attack damage (weaponDamage stat) × cast scale: multiply with a coeff to get a hit's base damage. */
  get wd(): number {
    return this.actor.stats[S.weaponDamage] * this.scale;
  }
  /** Radius scaled by the caster's areaSize stat. */
  area(radius: number): number {
    return radius * (1 + this.actor.stats[S.areaSize]);
  }
  /** Duration scaled by the caster's duration stat. */
  dur(seconds: number): number {
    return seconds * (1 + this.actor.stats[S.duration]);
  }
}

export interface AbilityScript {
  /** Pick the implementation for a resolved ability (behaviour variants by flag). Asked once per build application. */
  select?(ab: ResolvedAbility): AbilityScript;
  /** Pressing the slot again does something else right now (detonate …): `recast` runs instead of a cast, free of cost and cooldown. */
  recastReady?(w: World, p: PlayerState): boolean;
  recast?(w: World, p: PlayerState): void;
  /** Windup starts (telegraphs, pre-cast vfx). */
  begin?(c: CastCtx): void;
  /** The effect moment (end of the windup). */
  fire(c: CastCtx): void;
  /**
   * Channel tick. Present = the ability channels after `fire` for `params.channel` seconds.
   * Return false to end the channel early.
   */
  tick?(c: CastCtx, dt: number): boolean | void;
  /** Cast finished (channel over) or was interrupted (hard CC, dash cancel, death). */
  end?(c: CastCtx, interrupted: boolean): void;
}
