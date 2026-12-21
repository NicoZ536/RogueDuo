/**
 * Trigger engine: evaluates the TriggerDefs of a player's compiled build for gameplay events.
 * Supports every TriggerEvent and TriggerCond field, chance, icd, everyNth and onInterval.
 *
 * Effects of a trigger run through the generic effect executor with the trigger's scale (talent rank / stacks)
 * and are flagged as procs: damage dealt by trigger effects never fires onHit-like triggers again, heals in them
 * never fire onHeal (HF.Quiet). Nested trigger firing stops at depth 3.
 *
 * Binding condition rules (docs/SIM_GUIDE.md "Verbindliche Semantik"):
 *  - `abilityTag` matches the tags of the causing hit (ability tags ∪ projectile tags ∪ damage-op tags, for minion
 *    events the SummonDef tags) OR the resolved tags of the ability named by the event's ability id.
 *  - `resourceAbove` / `resourceBelow` are fractions of the current maximum: above = resource / max >= x,
 *    below = resource / max < x. For onCast / onUltimate the resource BEFORE paying the cast's cost counts.
 *  - `hpBelow` / `hpAbove` / `targetHp*` are fractions; `partnerBeyond` also holds without a standing partner.
 */
import type { TriggerCond, TriggerDef, TriggerEvent } from '../../data/types';
import { DAMAGE_TYPES, STATUS_IDS } from '../../shared/ids';
import type { Actor } from '../core/entities';
import { TEAM_ENEMY } from '../core/entities';
import type { World } from '../core/world';
import type { PlayerState } from '../players/player';
import { S } from '../core/stats';
import { runEffects } from './effects';
import { HF } from './flags';

export const TRIGGER_EVENTS: readonly TriggerEvent[] = [
  'onHit',
  'onBasicHit',
  'onSkillHit',
  'onCrit',
  'onKill',
  'onEliteKill',
  'onDamaged',
  'onDodge',
  'onBlock',
  'onShieldBreak',
  'onDash',
  'onCast',
  'onUltimate',
  'onHeal',
  'onStatusApplied',
  'onLowHp',
  'onRoomStart',
  'onRoomClear',
  'onRevive',
  'onAllyDowned',
  'onSynergy',
  'onSoulAct',
  'onInterval',
  'onPotion',
  'onSummon',
  'onMinionDeath',
  'onPickup',
];
/** Trigger event -> index. */
export const TE = Object.freeze(
  TRIGGER_EVENTS.reduce(
    (acc, e, i) => {
      acc[e] = i;
      return acc;
    },
    {} as Record<TriggerEvent, number>,
  ),
);

export class TrigRt {
  readyAt = 0;
  count = 0;
  acc = 0;
  constructor(
    readonly def: TriggerDef,
    readonly id: string,
    public scale: number,
  ) {}
}

/** (Re)build the runtime trigger list of a player from its compiled build, keeping icd / counters of surviving triggers. */
export function buildTriggers(p: PlayerState): void {
  const old = p.triggers;
  const next: TrigRt[] = [];
  for (const ct of p.build.triggers) {
    const prev = old.find((o) => o.id === ct.id && o.def === ct.def);
    const rt = new TrigRt(ct.def, ct.id, ct.scale);
    if (prev) {
      rt.readyAt = prev.readyAt;
      rt.count = prev.count;
      rt.acc = prev.acc;
    }
    next.push(rt);
  }
  p.triggers = next;
  for (let i = 0; i < TRIGGER_EVENTS.length; i++) {
    const bucket = p.trigByEvent[i] ?? (p.trigByEvent[i] = []);
    bucket.length = 0;
  }
  for (const rt of next) {
    const i = TE[rt.def.on];
    if (i !== undefined) p.trigByEvent[i].push(rt);
  }
}

const near: Actor[] = [];
const NO_COND: TriggerCond = Object.freeze({});
let depth = 0;

function condOk(
  w: World,
  p: PlayerState,
  c: TriggerCond,
  ev: number,
  tgt: Actor | null,
  abilityId: string | null,
  tags: readonly string[] | null,
  dtype: number,
  statusIdx: number,
  synergyId: string | null,
  prevHp: number,
): boolean {
  const a = p.actor;
  if (c.abilityId !== undefined && c.abilityId !== abilityId) return false;
  if (c.abilityTag !== undefined && !(tags && tags.includes(c.abilityTag))) {
    const ab = abilityId ? p.build.ability(abilityId) : null;
    if (!ab || !ab.tags.includes(c.abilityTag)) return false;
  }
  if (c.dtype !== undefined && DAMAGE_TYPES[dtype] !== c.dtype) return false;
  if (c.status !== undefined && STATUS_IDS[statusIdx] !== c.status) return false;
  if (c.synergyId !== undefined && c.synergyId !== synergyId) return false;
  if (c.targetStatus !== undefined) {
    if (!tgt) return false;
    // killed actors have already lost their statuses: test the ones they died with
    const mask = ev === TE.onKill || ev === TE.onEliteKill || ev === TE.onMinionDeath ? tgt.deathStatusMask : tgt.statusMask;
    if ((mask & (1 << STATUS_IDS.indexOf(c.targetStatus))) === 0) return false;
  }
  if (c.selfStatus !== undefined && (a.statusMask & (1 << STATUS_IDS.indexOf(c.selfStatus))) === 0) return false;
  const hp = a.hp / a.maxHp;
  if (ev === TE.onLowHp) {
    const thr = c.hpBelow ?? 0.3;
    if (!(prevHp >= thr && hp < thr)) return false;
  } else if (c.hpBelow !== undefined && !(hp < c.hpBelow)) return false;
  if (c.hpAbove !== undefined && !(hp > c.hpAbove)) return false;
  if (c.targetHpBelow !== undefined && (!tgt || !(tgt.hp / tgt.maxHp < c.targetHpBelow))) return false;
  if (c.targetHpAbove !== undefined && (!tgt || !(tgt.hp / tgt.maxHp > c.targetHpAbove))) return false;
  if (c.targetIsElite !== undefined && (!tgt || tgt.elite !== c.targetIsElite)) return false;
  if (c.targetIsBoss !== undefined && (!tgt || (tgt.boss || tgt.miniboss) !== c.targetIsBoss)) return false;
  if (c.resourceAbove !== undefined || c.resourceBelow !== undefined) {
    const max = a.stats[S.resourceMax];
    const cur = (ev === TE.onCast || ev === TE.onUltimate) && p.castResource >= 0 ? p.castResource : p.resource;
    const frac = max > 0 ? cur / max : 0;
    if (c.resourceAbove !== undefined && !(frac >= c.resourceAbove - 1e-9)) return false;
    if (c.resourceBelow !== undefined && !(frac < c.resourceBelow)) return false;
  }
  if (c.partnerWithin !== undefined || c.partnerBeyond !== undefined || c.partnerDowned !== undefined) {
    const partner = w.partnerOf(p.index);
    const pa = partner ? partner.actor : null;
    const up = !!pa && pa.alive && !pa.downed;
    let d = Infinity;
    if (pa && up) {
      const dx = pa.x - a.x;
      const dy = pa.y - a.y;
      d = Math.sqrt(dx * dx + dy * dy);
    }
    if (c.partnerWithin !== undefined && !(d <= c.partnerWithin)) return false;
    if (c.partnerBeyond !== undefined && !(d > c.partnerBeyond)) return false;
    if (c.partnerDowned !== undefined && (!pa || pa.downed !== c.partnerDowned)) return false;
  }
  if (c.enemiesNear !== undefined && w.queryTargets(a.x, a.y, 6, TEAM_ENEMY, near) < c.enemiesNear) return false;
  return true;
}

function tryFire(
  w: World,
  p: PlayerState,
  rt: TrigRt,
  ev: number,
  tgt: Actor | null,
  abilityId: string | null,
  tags: readonly string[] | null,
  dtype: number,
  statusIdx: number,
  synergyId: string | null,
  prevHp: number,
  px: number,
  py: number,
): void {
  const def = rt.def;
  // onLowHp always needs the threshold-crossing check, even without an explicit cond
  const cond = def.cond ?? (ev === TE.onLowHp ? NO_COND : undefined);
  if (cond && !condOk(w, p, cond, ev, tgt, abilityId, tags, dtype, statusIdx, synergyId, prevHp)) return;
  if (def.cond && def.cond.everyNth !== undefined && def.cond.everyNth > 1) {
    rt.count++;
    if (rt.count % def.cond.everyNth !== 0) return;
  }
  if (w.time < rt.readyAt) return;
  if (def.chance !== undefined && def.chance < 1 && w.rng.combat.next() >= def.chance) return;
  if (def.icd) rt.readyAt = w.time + def.icd;
  const a = p.actor;
  const hasPos = px === px; // not NaN
  runEffects(w, def.effects, a, tgt, hasPos ? px : tgt ? tgt.x : a.x, hasPos ? py : tgt ? tgt.y : a.y, rt.scale, HF.Proc | HF.Quiet, abilityId);
}

/**
 * Fire all triggers of `p` listening to event index `ev` (use the TE table).
 * Optional context: ability id + tags of the causing ability, damage type index, status index (onStatusApplied),
 * synergy id (onSynergy), the owner's hp fraction before the event (onLowHp) and an event position used by
 * `at: 'target'` / 'aoeTarget' effects when there is no target actor (onSynergy).
 */
export function fireTriggers(
  w: World,
  p: PlayerState,
  ev: number,
  tgt: Actor | null,
  abilityId: string | null = null,
  tags: readonly string[] | null = null,
  dtype = -1,
  statusIdx = -1,
  synergyId: string | null = null,
  prevHp = 1,
  px = NaN,
  py = NaN,
): void {
  const list = p.trigByEvent[ev];
  if (!list || list.length === 0 || depth >= 3) return;
  depth++;
  try {
    for (let i = 0; i < list.length; i++) tryFire(w, p, list[i], ev, tgt, abilityId, tags, dtype, statusIdx, synergyId, prevHp, px, py);
  } finally {
    depth--;
  }
}

/**
 * Fire only those triggers of event `ev` that explicitly ask for `tag` (`cond.abilityTag === tag`). For class events
 * without a TriggerEvent of their own (e.g. "an enemy died near the Nekromant"): the ordinary triggers of the same
 * event stay silent, and the tagged ones never react to the ordinary event unless a hit carries the tag.
 */
export function fireTaggedTriggers(w: World, p: PlayerState, ev: number, tag: string, tgt: Actor | null, tags: readonly string[], dtype = -1): void {
  const list = p.trigByEvent[ev];
  if (!list || list.length === 0 || depth >= 3) return;
  depth++;
  try {
    for (let i = 0; i < list.length; i++) {
      const c = list[i].def.cond;
      if (c && c.abilityTag === tag) tryFire(w, p, list[i], ev, tgt, null, tags, dtype, -1, null, 1, NaN, NaN);
    }
  } finally {
    depth--;
  }
}

/**
 * Fire only those triggers of event `ev` that explicitly ask for `tag` (`cond.abilityTag === tag`). For class events
 * without a TriggerEvent of their own (e.g. "an enemy died near the Nekromant"): the ordinary triggers of the same
 * event stay silent, and the tagged ones never react to the ordinary event unless a hit carries the tag.
 */
export function fireTaggedTriggers(w: World, p: PlayerState, ev: number, tag: string, tgt: Actor | null, tags: readonly string[], dtype = -1): void {
  const list = p.trigByEvent[ev];
  if (!list || list.length === 0 || depth >= 3) return;
  depth++;
  try {
    for (let i = 0; i < list.length; i++) {
      const c = list[i].def.cond;
      if (c && c.abilityTag === tag) tryFire(w, p, list[i], ev, tgt, null, tags, dtype, -1, null, 1, NaN, NaN);
    }
  } finally {
    depth--;
  }
}

/** Fire an event for every present player (room start / clear). */
export function fireTriggersAll(w: World, ev: number): void {
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (p && p.actor.alive && !p.actor.downed) fireTriggers(w, p, ev, null);
  }
}

/** Advance onInterval triggers (call only while the player is in combat). */
export function tickIntervalTriggers(w: World, p: PlayerState, dt: number): void {
  const list = p.trigByEvent[TE.onInterval];
  if (!list || list.length === 0) return;
  for (let i = 0; i < list.length; i++) {
    const rt = list[i];
    rt.acc += dt;
    const interval = rt.def.interval ?? 1;
    if (rt.acc < interval) continue;
    rt.acc -= interval;
    depth++;
    try {
      tryFire(w, p, rt, TE.onInterval, null, null, null, -1, -1, null, 1, NaN, NaN);
    } finally {
      depth--;
    }
  }
}
