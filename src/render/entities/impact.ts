/**
 * When does a blow land? The snapshot carries the whole length of an action (wind-up + channel + recovery) in
 * `animDur`; animations, hit stops and trails need the moment of contact. Heroes: the 'cast' event tells the wind-up.
 * Enemies and summons: their attack definition does. Anything else (roars, stuns, channels of bosses) keeps `animDur`.
 */
import { DB } from '../../data/registry';
import type { EnemyAttackDef } from '../../data/types';
import { ANIM_IDS } from '../../data/types';
import { EntKind } from '../../sim/api';

/** Share of the wind-up in a hero's action when the cast event was missed (average of the basic attacks). */
const HERO_SHARE = 0.46;
/** Recovery the simulation adds to every summon attack. */
const SUMMON_RECOVER = 0.25;
const A_DASH = ANIM_IDS.indexOf('dash');
const A_HIT = ANIM_IDS.indexOf('hit');
const A_FIRST_ACTION = ANIM_IDS.indexOf('run') + 1;

/** Seconds from the start of the action to its contact, without help from an event. No allocations. */
export function impactTime(kind: number, def: number, anim: number, animDur: number): number {
  if (animDur <= 0 || anim < A_FIRST_ACTION) return animDur;
  if (anim === A_DASH || anim === A_HIT) return Math.min(animDur, 0.05);
  if (kind === EntKind.Player) return animDur * HERO_SHARE;
  if (kind === EntKind.Summon) return animDur > SUMMON_RECOVER + 0.02 ? animDur - SUMMON_RECOVER : animDur;
  if (kind !== EntKind.Enemy) return animDur;
  const attacks: readonly EnemyAttackDef[] | undefined = DB.enemies.byIndex(def)?.attacks;
  if (!attacks) return animDur;
  // several attacks may share a clip: the one whose length fits best is the one being played
  let best = 0.25;
  let share = 1;
  for (let i = 0; i < attacks.length; i++) {
    const a = attacks[i] as EnemyAttackDef;
    const total = a.windup + a.recover;
    if (total <= 0 || ANIM_IDS.indexOf(a.anim) !== anim) continue;
    const off = Math.abs(total - animDur) / total;
    if (off < best) {
      best = off;
      share = a.windup / total;
    }
  }
  return animDur * share;
}

/** Recovery that belongs to a cast event, at the same attack speed as its wind-up; negative = unknown ability. */
export function castRecover(ability: string, windup: number): number {
  const def = DB.abilities.find(ability);
  return def && def.windup > 0 ? (def.recover * windup) / def.windup : -1;
}

/** A finisher may lengthen its wind-up after the event was sent; anything beyond this is a channel. */
const STRETCH = 0.3;

/** Contact from the event, corrected by the real length of the action in the snapshot. */
function eventImpact(windup: number, recover: number, animDur: number): number {
  if (recover < 0) return windup;
  const over = animDur - windup - recover;
  return over > 0.015 && over < STRETCH ? windup + over : windup;
}

/** Tracks the wind-up of one actor from cast events, which may arrive just before or just after the snapshot. */
export class ImpactClock {
  /** Contact of the current action in seconds after its start. */
  impact = 0;
  private seq = -1;
  private seqAge = 0;
  private fromEvent = false;
  private pending = -1;
  private recover = -1;
  private dur = 0;
  private pendingAge = 0;

  reset(): void {
    this.impact = 0;
    this.seq = -1;
    this.seqAge = 0;
    this.fromEvent = false;
    this.pending = -1;
  }

  cast(windup: number, recover = -1): void {
    this.recover = recover;
    if (!this.fromEvent && this.seqAge < 0.12) {
      this.impact = eventImpact(windup, recover, this.dur);
      this.fromEvent = true;
    } else {
      this.pending = windup;
      this.pendingAge = 0;
    }
  }

  step(dt: number, kind: number, def: number, anim: number, animSeq: number, animDur: number): number {
    this.dur = animDur;
    if (animSeq !== this.seq) {
      this.seq = animSeq;
      this.seqAge = 0;
      const known = this.pending >= 0 && this.pendingAge < 0.25 && anim >= A_FIRST_ACTION && anim !== A_HIT;
      this.fromEvent = known;
      this.impact = known ? eventImpact(this.pending, this.recover, animDur) : impactTime(kind, def, anim, animDur);
      if (known) this.pending = -1;
    } else this.seqAge += dt;
    this.pendingAge += dt;
    return this.impact;
  }
}
