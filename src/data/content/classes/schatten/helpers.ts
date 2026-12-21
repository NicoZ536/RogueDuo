/** Small builders shared by the Schatten content modules (keeps the data tables compact and readable). */
import type {
  AbilityMod,
  EffectOp,
  StatId,
  StatMod,
  StatOp,
  TriggerCond,
  TriggerDef,
  TriggerEvent,
} from '../../../types';

/**
 * Operator conventions (same as the item content):
 *  - flat base stats (maxHp, armor, resourceMax, resourceRegen …): `add` (flat) or `inc` (percent)
 *  - fraction stats whose base is 0 (critChance, moveSpeed, dmg*, power, cdr, dodge …): always `add`
 *  - damageTaken: `more`
 */
export const add = (stat: StatId, value: number): StatMod => ({ stat, op: 'add', value });
export const inc = (stat: StatId, value: number): StatMod => ({ stat, op: 'inc', value });
export const more = (stat: StatId, value: number): StatMod => ({ stat, op: 'more', value });

/** Numeric ability parameter modification. */
export const amod = (ability: string, param: string, op: StatOp, value: number): AbilityMod => ({
  ability,
  param,
  op,
  value,
});
/** Behaviour flag on an ability (see docs/classes/schatten.md, "Engine-Anforderungen" (b)). */
export const aflag = (ability: string, flag: string): AbilityMod => ({ ability, flag });

interface TrigOpts {
  cond?: TriggerCond;
  chance?: number;
  icd?: number;
  interval?: number;
}
/** Trigger with a stable id (needed for internal cooldowns and everyNth counters). */
export function trig(id: string, on: TriggerEvent, effects: EffectOp[], opts: TrigOpts = {}): TriggerDef {
  const t: TriggerDef = { id, on, effects };
  if (opts.cond) t.cond = opts.cond;
  if (opts.chance !== undefined) t.chance = opts.chance;
  if (opts.icd !== undefined) t.icd = opts.icd;
  if (opts.interval !== undefined) t.interval = opts.interval;
  return t;
}

/** Buff id of the class mechanic "Hinterhalt" (consumed by the flag `sc_ambush`) and id of the script granting it. */
export const AMBUSH_BUFF_ID = 'sc_hinterhalt';
/** Hit tag the engine adds to ambush hits; talents react to it via `TriggerCond.abilityTag`. */
export const AMBUSH_TAG = 'ambush';

/**
 * "Prepare an ambush": the next direct hit is a guaranteed critical ambush hit. The effect script grants the buff
 * for `sc_dash.params.ambushWindow` seconds; crit and bonus damage are applied by the hit itself, not by a stat, so
 * procs, zones and summons never profit from a prepared ambush (src/sim/scripts/schatten/ambush.ts).
 */
export function ambushBuff(): EffectOp {
  return { op: 'script', id: AMBUSH_BUFF_ID };
}

/** Class levels of the ability nodes of a specialisation (binding: GAME_DESIGN §2) and of keystones. */
export const LEVEL_SKILL_1 = 4;
export const LEVEL_SKILL_2 = 8;
export const LEVEL_ULTIMATE = 12;
export const LEVEL_KEYSTONE = 30;

/** Ids referenced across modules. */
// Class-owned decoy def (the shared core def 'summon_doppelgaenger' is what items summon; ids must be unique).
export const SUMMON_DECOY = 'summon_sc_doppelgaenger';
export const SUMMON_CLONE = 'summon_schattenklon';
export const ZONE_TRAP = 'sc_schattenfalle';
export const ZONE_POISON_TRAP = 'sc_giftfalle';
export const ZONE_SHADOW_FIELD = 'sc_schattenfeld';
export const ZONE_POISON_CLOUD = 'sc_giftwolke';
export const ZONE_SMOKE = 'sc_rauchwolke';
export const ZONE_PLAGUE_STORM = 'sc_seuchensturm';
export const PROJ_BOLT = 'sc_bolzen';
export const PROJ_BOLT_EXPLOSIVE = 'sc_bolzen_explosiv';
export const PROJ_BLAST_BOLT = 'sc_sprengbolzen';
export const PROJ_KNIFE = 'sc_wurfmesser';
export const PROJ_POISON_FLASK = 'sc_giftflasche';
export const PROJ_SMOKE_BOMB = 'sc_rauchbombe';
