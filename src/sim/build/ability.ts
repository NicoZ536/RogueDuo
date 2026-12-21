/**
 * Ability resolution: AbilityDef + all AbilityMods of a build → ResolvedAbility (final numbers, flags, tags).
 *
 * Param rules (binding — docs/SIM_GUIDE.md "Verbindliche Semantik")
 *  - Core params `cooldown`, `cost`, `windup`, `recover`, `range`, `charges` live on the AbilityDef itself;
 *    everything else is read from `AbilityDef.params` (missing entries start at 0, so mods can introduce params).
 *  - value = (base + Σadd) × (1 + Σinc) × Π(1 + more); `more: -1` yields 0. Built-in fields never drop below 0
 *    (`charges` never below 1); param-specific minimums are the reading script's business.
 *  - Counting params (see `isIntegerParam`) and `charges` are rounded to the nearest integer after the formula.
 *  - Cost: a negative base cost is resource *generation*. Mods that reach the ability through a group selector
 *    (`slot:` / `tag:`) never touch generation; mods addressed to the ability id apply and the result stays <= 0.
 *    Positive costs take every mod and never drop below 0.
 *  - `st_<statusId>` (chance 0..1), `st_<statusId>_dur` (seconds, 0 = default) and `st_<statusId>_stacks`
 *    describe statuses applied by every hit of the ability — talents can add them to any ability.
 *  - `self_<statusId>` (duration in seconds) applies a status to the caster when the ability fires,
 *    `ally_<statusId>` to the caster and the partner (`…_stacks` optional). Used by the buff / heal primitives.
 * Flag rules
 *  - plain flags are queried by ability scripts (`c.flag('meteor')`)
 *  - `tag:<tag>` adds a tag to the resolved ability (synergies, tag-based damage bonuses)
 *  - `dtype:<damageType>` converts the ability's damage type; a conversion addressed to the ability id beats one
 *    that reaches it through a group selector (`tag:` / `slot:`), otherwise the last source wins
 */
import type { AbilityDef, AbilityMod } from '../../data/types';
import { DAMAGE_TYPES, STATUS_IDS, type DamageType, type StatusId } from '../../shared/ids';
import type { StatusOnHit } from '../core/entities';
import { hitFlagsOf } from '../combat/flags';

export interface AbilityModEntry {
  mod: AbilityMod;
  /** Rank / stack multiplier for the numeric value. */
  mult: number;
}

export interface ResolvedAbility {
  readonly def: AbilityDef;
  readonly id: string;
  cooldown: number;
  cost: number;
  windup: number;
  recover: number;
  range: number;
  charges: number;
  moveFactor: number;
  ultCost: number;
  dtype: DamageType;
  params: Record<string, number>;
  flags: Set<string>;
  tags: string[];
  /** Hit flags derived from tags and slot (see combat/flags). */
  hf: number;
  statuses: StatusOnHit[];
  /** Statuses applied to the caster (`self_<status>` = duration) / to caster and partner (`ally_<status>`). */
  selfStatuses: StatusOnHit[];
  allyStatuses: StatusOnHit[];
  script: string;
}

const CORE = ['cooldown', 'cost', 'windup', 'recover', 'range', 'charges'] as const;

const INT_NAMES = new Set(['count', 'charges', 'chains', 'jumps', 'hits', 'cap', 'pierce', 'bounces', 'everyNth', 'nth', 'comboHits', 'stacks', 'maxStacks', 'maxTraps', 'maxMinions', 'maxDebuffs']);
const INT_SUFFIX = /(Count|Stacks|_stacks|Hits|Ticks|Targets|Jumps|Charges)$/;
const intCache = new Map<string, boolean>();
/**
 * Counting params are integers: `count`, `charges`, `chains`, `jumps`, `hits`, `cap`, `pierce`, `bounces`,
 * `everyNth`, `nth`, `comboHits`, `stacks`, `maxStacks`, `maxTraps`, `maxMinions`, `maxDebuffs` and every name
 * ending in `Count`, `Stacks`, `_stacks`, `Hits`, `Ticks`, `Targets`, `Jumps` or `Charges`.
 */
export function isIntegerParam(name: string): boolean {
  let v = intCache.get(name);
  if (v === undefined) {
    v = INT_NAMES.has(name) || INT_SUFFIX.test(name);
    intCache.set(name, v);
  }
  return v;
}
/** Round half up with a small epsilon so 2.9999999 becomes 3. */
function roundCount(v: number): number {
  return Math.floor(v + 0.5 + 1e-9);
}

export function abilityModMatches(mod: AbilityMod, def: AbilityDef): boolean {
  const sel = mod.ability;
  if (sel === def.id) return true;
  if (sel.startsWith('tag:')) return def.tags.includes(sel.slice(4));
  if (sel.startsWith('slot:')) return def.slot === sel.slice(5);
  return false;
}

interface Acc {
  add: number;
  inc: number;
  more: number;
}

export function resolveAbility(def: AbilityDef, mods: readonly AbilityModEntry[]): ResolvedAbility {
  const acc = new Map<string, Acc>();
  const flags = new Set<string>();
  const generates = def.cost < 0;
  let ownDtype = '';
  for (let i = 0; i < mods.length; i++) {
    const e = mods[i];
    const m = e.mod;
    if (!abilityModMatches(m, def)) continue;
    if (m.flag && e.mult > 0) {
      flags.add(m.flag);
      if (m.ability === def.id && m.flag.startsWith('dtype:')) ownDtype = m.flag.slice(6);
    }
    if (m.param) {
      // resource generation is not a cost: group selectors (slot:/tag:) leave it alone
      if (generates && m.param === 'cost' && m.ability !== def.id) continue;
      let a = acc.get(m.param);
      if (!a) {
        a = { add: 0, inc: 0, more: 1 };
        acc.set(m.param, a);
      }
      const v = (m.value ?? 0) * e.mult;
      const op = m.op ?? 'add';
      if (op === 'add') a.add += v;
      else if (op === 'inc') a.inc += v;
      else a.more *= Math.max(0, 1 + v);
    }
  }
  const val = (name: string, base: number): number => {
    const a = acc.get(name);
    const v = a ? (base + a.add) * (1 + a.inc) * a.more : base;
    return isIntegerParam(name) ? roundCount(v) : v;
  };
  const params: Record<string, number> = {};
  for (const k of Object.keys(def.params)) params[k] = val(k, def.params[k]);
  for (const k of acc.keys()) {
    if (k in params || (CORE as readonly string[]).includes(k)) continue;
    params[k] = val(k, 0);
  }

  const tags = def.tags.slice();
  let dtype: DamageType = def.dtype ?? 'physical';
  for (const f of flags) {
    if (f.startsWith('tag:')) {
      const t = f.slice(4);
      if (!tags.includes(t)) tags.push(t);
    } else if (f.startsWith('dtype:')) {
      const t = f.slice(6) as DamageType;
      if (DAMAGE_TYPES.includes(t)) dtype = t;
    }
  }
  if (ownDtype && DAMAGE_TYPES.includes(ownDtype as DamageType)) dtype = ownDtype as DamageType;

  const statuses: StatusOnHit[] = [];
  const selfStatuses: StatusOnHit[] = [];
  const allyStatuses: StatusOnHit[] = [];
  for (const k of Object.keys(params)) {
    const self = k.startsWith('self_');
    const ally = k.startsWith('ally_');
    if (!k.startsWith('st_') && !self && !ally) continue;
    const id = k.slice(self || ally ? 5 : 3) as StatusId;
    const idx = STATUS_IDS.indexOf(id);
    if (idx < 0) continue; // <prefix><id>_dur / _stacks or not a status param
    const v = params[k];
    if (v <= 0) continue;
    const stacks = Math.max(1, Math.round(params[`${k}_stacks`] ?? 1));
    if (self) selfStatuses.push({ status: id, idx, chance: 1, duration: v, stacks });
    else if (ally) allyStatuses.push({ status: id, idx, chance: 1, duration: v, stacks });
    else statuses.push({ status: id, idx, chance: v, duration: params[`${k}_dur`] ?? 0, stacks });
  }

  return {
    def,
    id: def.id,
    cooldown: Math.max(0, val('cooldown', def.cooldown)),
    cost: generates ? Math.min(0, val('cost', def.cost)) : Math.max(0, val('cost', def.cost)),
    windup: Math.max(0, val('windup', def.windup)),
    recover: Math.max(0, val('recover', def.recover)),
    range: Math.max(0, val('range', def.range)),
    charges: Math.max(1, val('charges', def.charges ?? 1)),
    moveFactor: def.moveFactor,
    ultCost: def.ultCost ?? 100,
    dtype,
    params,
    flags,
    tags,
    hf: hitFlagsOf(tags, def.slot),
    statuses,
    selfStatuses,
    allyStatuses,
    script: def.script ?? def.id,
  };
}
