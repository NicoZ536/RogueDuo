/** Small builders shared by the Nekromant content modules (keeps the data tables compact and readable). */
import type {
  AbilityMod,
  EffectOp,
  ModBundle,
  StatId,
  StatMod,
  StatOp,
  TalentKind,
  TalentNode,
  TriggerCond,
  TriggerDef,
  TriggerEvent,
} from '../../../types';

/**
 * Operator conventions (same as the item content):
 *  - flat base stats (maxHp, armor, resourceMax …): `add` (flat) or `inc` (percent)
 *  - fraction stats whose base is 0 (power, dmg_*, minionDamage, cdr, critChance …): always `add`
 *  - damageTaken: `more` (negative = damage reduction)
 */
export const add = (stat: StatId, value: number): StatMod => ({ stat, op: 'add', value });
export const inc = (stat: StatId, value: number): StatMod => ({ stat, op: 'inc', value });
export const more = (stat: StatId, value: number): StatMod => ({ stat, op: 'more', value });

/** Numeric ability parameter modification (default op: add). */
export function pm(ability: string, param: string, value: number, op: StatOp = 'add'): AbilityMod {
  return { ability, param, op, value };
}
/** Behaviour flag on an ability (checked by the ability script). */
export function fl(ability: string, flag: string): AbilityMod {
  return { ability, flag };
}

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

const round = (v: number): number => Math.round(v * 1000) / 1000;
/** descValues for a value that grows linearly per rank: ranks(3, 5) -> [5, 10, 15]. */
export const ranks = (maxRank: number, perRank: number): number[] =>
  Array.from({ length: maxRank }, (_, i) => round((i + 1) * perRank));
/** descValues for a value that is the same on every rank (atRank1 / atMax numbers). */
export const flat = (maxRank: number, value: number): number[] => Array.from({ length: maxRank }, () => value);

export interface NodeOpts {
  requires?: string[];
  requiresAny?: boolean;
  /** Overrides the tier gate (points already spent in the tree). */
  pts?: number;
  level?: number;
  group?: string;
  perRank?: ModBundle;
  atRank1?: ModBundle;
  atMax?: ModBundle;
  preview?: string;
  /** descValues: placeholder -> value per rank. */
  dv?: Record<string, number[]>;
}

/**
 * Returns a node builder for one tree. `gates[y]` is the number of points that must already be spent in the
 * tree before a node on tier y can be bought.
 */
export function treeBuilder(gates: readonly number[]) {
  return function node(
    id: string,
    name: string,
    kind: TalentKind,
    maxRank: number,
    x: number,
    y: number,
    icon: string,
    desc: string,
    o: NodeOpts = {},
  ): TalentNode {
    const n: TalentNode = { id, name, desc, icon, kind, maxRank, pos: { x, y } };
    if (o.dv) n.descValues = o.dv;
    if (o.requires) n.requires = o.requires;
    if (o.requiresAny) n.requiresAny = true;
    const pts = o.pts ?? gates[y] ?? 0;
    if (pts > 0) n.requiredPoints = pts;
    if (o.level !== undefined) n.requiredLevel = o.level;
    if (o.group) n.exclusiveGroup = o.group;
    if (o.perRank) n.perRank = o.perRank;
    if (o.atRank1) n.atRank1 = o.atRank1;
    if (o.atMax) n.atMax = o.atMax;
    if (o.preview) n.previewAbility = o.preview;
    return n;
  };
}
