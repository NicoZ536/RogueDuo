/**
 * Small builders shared by the Arkanistin talent trees (keeps the node tables compact and readable).
 *
 * Operator conventions (engine semantics: docs/SIM_GUIDE.md §2)
 *  - standard stats with a base (maxHp, armor, resourceRegen): `inc` for percentages, `more` only for keystone
 *    multipliers; flat values (resourceMax, resourceRegen) and base-0 fractions (critChance, critDamage, cdr,
 *    dashCdr, resAll, dodge): `add`
 *  - multiplier stats (power, dmg*, castSpeed, moveSpeed, statusChance, statusDuration, areaSize, shieldPower,
 *    ultCharge, potionPower, reviveSpeed …): `add` (add / inc are equivalent there); `more` for real multipliers
 *    (damageTaken ±x, keystone power, movement penalties)
 *
 * Talent conventions used by every Arkanistin tree
 *  - `perRank` only ever holds `stats` and `abilityMods` (numeric values scale with the rank);
 *  - triggers, flags and granted abilities live in `atRank1` (or `atMax`) and never scale with the rank;
 *  - `descValues` are display numbers (percent as whole numbers: 0.04 → 4), one entry per rank.
 *
 * Ability params that are not listed in an AbilityDef start at 0 (build/ability.ts). `count`, `ally_barrier_stacks`
 * and `self_fortify_stacks` are therefore set with `add <final value>` where the def has no entry.
 */
import type {
  AbilityMod,
  EffectOp,
  ModBundle,
  StatId,
  StatMod,
  StatOp,
  TalentKind,
  TalentNode,
  TalentTreeDef,
  TriggerCond,
  TriggerDef,
  TriggerEvent,
} from '../../../types';

export const add = (stat: StatId, value: number): StatMod => ({ stat, op: 'add', value });
export const inc = (stat: StatId, value: number): StatMod => ({ stat, op: 'inc', value });
export const more = (stat: StatId, value: number): StatMod => ({ stat, op: 'more', value });

/** Numeric ability parameter modification. */
export const pmod = (ability: string, param: string, op: StatOp, value: number): AbilityMod => ({ ability, param, op, value });
/** Behaviour flag on an ability (checked by the ability script; `dtype:<type>` / `tag:<tag>` are engine-generic). */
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

const round4 = (n: number): number => Math.round(n * 10000) / 10000;
/** Display values growing linearly with the rank: rk(3, 3) → [3, 6, 9]. */
export const rk = (perRank: number, maxRank: number): number[] => Array.from({ length: maxRank }, (_, i) => round4(perRank * (i + 1)));
/** Display value that is the same on every rank: ck(4, 3) → [4, 4, 4]. */
export const ck = (value: number, maxRank: number): number[] => Array.from({ length: maxRank }, () => value);

export interface NodeOpts {
  requires?: string[];
  requiresAny?: boolean;
  /** Overrides the tier default of the tree. */
  requiredPoints?: number;
  requiredLevel?: number;
  exclusiveGroup?: string;
  v?: Record<string, number[]>;
  perRank?: ModBundle;
  atRank1?: ModBundle;
  atMax?: ModBundle;
  previewAbility?: string;
}

/** Compact talent node constructor: node(id, name, kind, maxRank, [x, y], icon, desc, opts). */
export function node(
  id: string,
  name: string,
  kind: TalentKind,
  maxRank: number,
  pos: [number, number],
  icon: string,
  desc: string,
  o: NodeOpts = {},
): TalentNode {
  const n: TalentNode = { id, name, desc, icon, kind, maxRank, pos: { x: pos[0], y: pos[1] } };
  if (o.v) n.descValues = o.v;
  if (o.requires) n.requires = o.requires;
  if (o.requiresAny) n.requiresAny = true;
  if (o.requiredPoints !== undefined) n.requiredPoints = o.requiredPoints;
  if (o.requiredLevel !== undefined) n.requiredLevel = o.requiredLevel;
  if (o.exclusiveGroup) n.exclusiveGroup = o.exclusiveGroup;
  if (o.perRank) n.perRank = o.perRank;
  if (o.atRank1) n.atRank1 = o.atRank1;
  if (o.atMax) n.atMax = o.atMax;
  if (o.previewAbility) n.previewAbility = o.previewAbility;
  return n;
}

/**
 * Finishes a tree: every node without an explicit `requiredPoints` gets the gate of its tier
 * (`tierPoints[pos.y]` = points that must already be spent in this tree).
 */
export function tree(def: Omit<TalentTreeDef, 'nodes' | 'pool' | 'classId'>, tierPoints: readonly number[], nodes: TalentNode[]): TalentTreeDef {
  for (const n of nodes) {
    if (n.requiredPoints === undefined) n.requiredPoints = tierPoints[n.pos.y] ?? 0;
  }
  return { ...def, classId: 'arkanistin', pool: 'class', nodes };
}

/** Class colour (arcane violet) shared by the class def and its general trees. */
export const ARKANISTIN_COLOR = '#d06bff';

/** Points that must be spent in a specialisation tree before a node of tier y becomes available. */
export const SPEC_TIERS: readonly number[] = [0, 2, 4, 7, 10, 13, 16, 20];

/**
 * ProjectileDef fired by the "Arkane Geschosse" triggers. It is the wand bolt of the class kit (straight flight);
 * docs/classes/arkanistin.md asks for a dedicated homing def — swap the id here once it exists.
 */
export const MISSILE_PROJ = 'ar_basic_zauberstab';
