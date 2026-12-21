/**
 * Shared runtime of the Schatten scripts: per-player state, hits / areas / zones placed outside of a cast context
 * (projectile landings, traps, delayed detonations), small cooldown and vfx helpers.
 */
import { DB } from '../../../data/registry';
import type { DamageType } from '../../../shared/ids';
import { STATUS_IDS } from '../../../shared/ids';
import { projDef, zoneDef } from '../../abilities/prims';
import { spawnZone } from '../../abilities/zones';
import type { ResolvedAbility } from '../../build/ability';
import { damageProp, dealDamage, hitOpt } from '../../combat/damage';
import { HF } from '../../combat/flags';
import type { DamageWatcher } from '../../combat/hitHooks';
import { applyHitStatuses } from '../../combat/hits';
import { knockback } from '../../core/collision';
import { TEAM_ENEMY, type Actor, type Zone } from '../../core/entities';
import { DTYPE_INDEX, S } from '../../core/stats';
import type { World } from '../../core/world';
import { synergyOnAbilityAt } from '../../coop/synergy';
import type { PlayerState } from '../../players/player';

export const DEG = Math.PI / 180;
export const ROOT = STATUS_IDS.indexOf('root');
export const SLOW = STATUS_IDS.indexOf('slow');
export const MARK = STATUS_IDS.indexOf('mark');
export const POISON = STATUS_IDS.indexOf('poison');
export const WEAKEN = STATUS_IDS.indexOf('weaken');
export const CONFUSE = STATUS_IDS.indexOf('confuse');
export const STEALTH = STATUS_IDS.indexOf('stealth');
const DEBUFF_STACK_CAP = 16;

/** Stored damage of one Todeszeichen (watches every damage instance on its target while active). */
export interface DeathMark extends DamageWatcher {
  active: boolean;
  /** Incremented per mark: stale timers of an older mark are ignored. */
  seq: number;
  targetId: number;
  stored: number;
  cap: number;
}

export class ShadowState {
  /** Room this state belongs to; everything below is reset in a new room. */
  layout: unknown = null;
  // Hinterhalt
  ambushTick = -1;
  ambushAbility: string | null = null;
  // Bolzenschuss
  shots = 0;
  // Klingenfächer: enemies already hit by the current volley
  readonly volley: number[] = [];
  // Kettenschritt: enemies already struck by the current activation
  readonly chain: number[] = [];
  // Sprengbolzen: enemies hit by the current activation, bolts still in flight / ticking
  boltSeq = 0;
  boltOpen = 0;
  readonly boltHits: number[] = [];
  // Schattenwechsel mark
  recallUntil = -1;
  recallAt = -1;
  recallX = 0;
  recallY = 0;
  // Todestanz
  dancing = false;
  readonly dance: number[] = [];
  // Giftklingen: recent targets (at most one bonus per target and activation)
  readonly coatId = new Uint16Array(DEBUFF_STACK_CAP);
  readonly coatT = new Float64Array(DEBUFF_STACK_CAP);
  coatAt = 0;
  mark: DeathMark | null = null;

  reset(layout: unknown): void {
    this.layout = layout;
    this.ambushTick = -1;
    this.ambushAbility = null;
    this.shots = 0;
    this.volley.length = 0;
    this.chain.length = 0;
    this.boltOpen = 0;
    this.boltHits.length = 0;
    this.recallUntil = -1;
    this.recallAt = -1;
    this.dancing = false;
    this.dance.length = 0;
    this.coatId.fill(0);
    if (this.mark) this.mark.active = false;
  }
}

const states = new WeakMap<PlayerState, ShadowState>();
export function shadow(w: World, p: PlayerState): ShadowState {
  let s = states.get(p);
  if (!s) {
    s = new ShadowState();
    states.set(p, s);
  }
  if (s.layout !== w.layout) s.reset(w.layout);
  return s;
}

/**
 * True while a delayed hit (trap, detonation, chain jump …) is dealt: such hits never consume an ambush or the
 * stealth of the player. Always reset by the setter's owner.
 */
export const delayed = { on: false };

const pools: Actor[][] = [[], [], [], [], []];
let depth = 0;

/** Same tags plus `extra` (cached per tag list). */
const tagCache = new WeakMap<readonly string[], Map<string, readonly string[]>>();
export function withTag(tags: readonly string[], extra: string): readonly string[] {
  if (tags.includes(extra)) return tags;
  let m = tagCache.get(tags);
  if (!m) {
    m = new Map();
    tagCache.set(tags, m);
  }
  let r = m.get(extra);
  if (!r) {
    r = tags.concat(extra);
    m.set(extra, r);
  }
  return r;
}

export function areaOf(a: Actor, radius: number): number {
  return radius * (1 + a.stats[S.areaSize]);
}
export function param(ab: ResolvedAbility, name: string, dflt = 0): number {
  const v = ab.params[name];
  return v === undefined ? dflt : v;
}

/** One hit of `ab` on `t` outside of a cast context: crit params, on-hit statuses and knockback apply. */
export function strike(w: World, p: PlayerState, ab: ResolvedAbility, t: Actor, amount: number, dtype: DamageType, hf: number, tags: readonly string[]): number {
  const pr = ab.params;
  hitOpt.critBonus = pr.critBonus ?? 0;
  hitOpt.critDmgBonus = pr.critDmgBonus ?? 0;
  hitOpt.armorPen = pr.armorPen ?? 0;
  const dealt = dealDamage(w, p.actor, t, amount, DTYPE_INDEX[dtype], hf, ab.id, tags);
  if (t.alive && ab.statuses.length > 0) applyHitStatuses(w, p.actor, t, ab.statuses);
  return dealt;
}

/** Called for every enemy an `areaHit` reached (also when the hit was dodged). */
export type AreaFn = (w: World, p: PlayerState, t: Actor) => void;

/**
 * Hit every enemy in a circle with `amount` base damage, damage props and check zone synergies (`tags` = ability
 * half). Returns the number of enemies reached.
 */
export function areaHit(w: World, p: PlayerState, ab: ResolvedAbility, x: number, y: number, r: number, amount: number, dtype: DamageType, hf: number, tags: readonly string[], each: AreaFn | null = null): number {
  const list = pools[depth < pools.length ? depth : pools.length - 1];
  depth++;
  let n = 0;
  try {
    n = w.queryTargets(x, y, r, TEAM_ENEMY, list);
    const kb = ab.params.knockback ?? 0;
    for (let i = 0; i < n; i++) {
      const t = list[i];
      strike(w, p, ab, t, amount, dtype, hf | HF.Aoe, tags);
      if (kb > 0 && t.alive) knockback(t, x, y, kb);
      if (each) each(w, p, t);
    }
  } finally {
    depth--;
  }
  for (let i = 0; i < w.props.length; i++) {
    const pr = w.props[i];
    if (!pr.active) continue;
    const dx = pr.x - x;
    const dy = pr.y - y;
    if (dx * dx + dy * dy <= (r + pr.radius) * (r + pr.radius)) damageProp(w, pr, amount, p.actor);
  }
  if (w.zones.length > 0) synergyOnAbilityAt(w, p.index, p.actor, tags, x, y, r, null, ab.id);
  return n;
}

/** Zone of `ab` placed outside of a cast. `tickCoeff` 0 = numbers of the ZoneDef; `radius` / `duration` 0 = def. */
export function placeZone(w: World, p: PlayerState, ab: ResolvedAbility, defId: string, x: number, y: number, radius: number, duration: number, tickCoeff: number, dtype: DamageType): Zone | null {
  const def = zoneDef(defId);
  if (!def) return null;
  const a = p.actor;
  const z = spawnZone(w, def, a, x, y, radius, duration);
  z.amount = tickCoeff > 0 ? a.stats[S.weaponDamage] * tickCoeff : -1;
  z.dtype = dtype;
  z.hf = (ab.hf & ~(HF.Basic | HF.Melee)) | HF.Aoe | HF.Proc;
  z.abilityId = ab.id;
  return z;
}

export function sfx(w: World, id: string | undefined, x: number, y: number): void {
  if (id && !w.eventsSaturated) w.emit({ t: 'sfx', id, x, y });
}
/** vfx attached to an entity (0 = to the ground) for `dur` seconds. */
export function aura(w: World, fx: string, a: { x: number; y: number }, ent: number, dur: number): void {
  if (!w.eventsSaturated) w.emit({ t: 'vfx', fx, x: a.x, y: a.y, ent: ent || undefined, dur });
}
export function streak(w: World, fx: string, x: number, y: number, x2: number, y2: number, scale = 1): void {
  if (!w.eventsSaturated) w.emit({ t: 'vfx', fx, x, y, dir: Math.atan2(y2 - y, x2 - x), x2, y2, scale });
}

/** Give back `pct` of the full cooldown of the slot holding ability `id`. */
export function refundCooldown(p: PlayerState, id: string, pct: number): void {
  for (let i = 0; i < p.slots.length; i++) {
    const s = p.slots[i];
    if (!s.ab || s.ab.id !== id || s.cd <= 0) continue;
    s.cd = Math.max(0.001, s.cd - s.cdMax * pct);
  }
}
/** The running cast found nothing to act on: return cost and charge. */
export function refundCast(p: PlayerState, slot: number): void {
  const s = p.slots[slot];
  if (!s || !s.ab) return;
  p.resource = Math.min(p.actor.stats[S.resourceMax], p.resource + s.ab.cost);
  if (s.charges < s.maxCharges) s.charges++;
  if (s.charges >= s.maxCharges) s.cd = 0;
}

export { projDef, DB };
