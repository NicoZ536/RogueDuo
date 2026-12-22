/**
 * Paladin runtime state (one per player, outlives casts) and the small helpers shared by the ability scripts.
 * All times are sim times; the class guard clears the state when a run or a room starts.
 */
import { STATUS_IDS, type StatusId } from '../../../shared/ids';
import { inCone } from '../../../shared/math';
import { hitCircle } from '../../abilities/prims';
import { CastCtx } from '../../abilities/types';
import type { ResolvedAbility } from '../../build/ability';
import { HF } from '../../combat/flags';
import type { Actor, ShieldInst } from '../../core/entities';
import { S } from '../../core/stats';
import { World } from '../../core/world';
import type { PlayerState } from '../../players/player';

export const ID = {
  dash: 'pa_dash',
  schild: 'pa_heiliger_schild',
  lanze: 'pa_lichtlanze',
  schlag: 'pa_vergeltungsschlag',
  richtspruch: 'pa_richtspruch',
  weihe: 'pa_weihe',
  wurf: 'pa_schildwurf',
  waechter: 'pa_lichtwaechter',
  schutz: 'pa_goettlicher_schutz',
  hammer: 'pa_hammer_des_zorns',
  aura: 'pa_aura_der_vergeltung',
  sturm: 'pa_heiliger_sturm',
} as const;

/** Keys of the shields the paladin grants (ShieldInst.key). */
export const SHIELD = {
  holy: 'pa_heiliger_schild',
  bash: 'pa_bash_shield',
  throw: 'pa_schildwurf',
  guardian: 'pa_lichtwaechter',
  overheal: 'pa_overheal',
  /** Pool of all other shields under Unzerbrechlich (they have no time limit, so they must not fill the slots). */
  lasting: 'pa_unzerbrechlich',
} as const;

const st = (id: StatusId): number => STATUS_IDS.indexOf(id);
export const STATUS = {
  stun: st('stun'),
  slow: st('slow'),
  bleed: st('bleed'),
  blind: st('blind'),
  weaken: st('weaken'),
  mark: st('mark'),
  blessed: st('blessed'),
  invulnerable: st('invulnerable'),
  unstoppable: st('unstoppable'),
} as const;

export const DEG = Math.PI / 180;
/** `knockback` force (m/s) that pushes an enemy about one metre (core/collision: distance ≈ force / 9). */
export const PUSH_PER_METRE = 9;
const LOG_SIZE = 64;

export class PaState {
  /** Sim time of the last step (hooks without a World argument compare against it). */
  now = 0;

  // damage log (Vergeltungsschlag)
  readonly logT = new Float64Array(LOG_SIZE);
  readonly logA = new Float64Array(LOG_SIZE);
  logI = 0;
  lastHitT = -100;

  // Parade
  parryUntil = -1;
  parried = false;

  // Heiliger Schild
  shieldAt = -100;
  linkFxAt = 0;
  readonly thornId = new Uint16Array(8);
  readonly thornT = new Float64Array(8);
  thornI = 0;

  // Aura der Vergeltung
  auraUntil = -1;
  auraCount = 0;
  auraReady = 0;

  // Heiliger Sturm
  stormUntil = -1;
  stormAcc = 0;
  stormTicks = 0;

  // Hammer des Zorns
  leapUntil = -1;
  /** Number of the last leap: the landing timer of a cancelled leap must not end the next one. Never reset. */
  leapSeq = 0;
  leapSteer = 0;
  sky = false;
  freeLeapUntil = -1;
  leapFree = false;

  /** Opfergabe: faith missing for the cast that is being paid. */
  missing = 0;
  /** Letzter Eid already used in this room. */
  oathUsed = false;
  domeId = 0;

  // Lichtwächter
  guardId = 0;
  /** Racheengel: enemy that hit the ward last. */
  wardFoe = 0;

  // Schildwurf: how often each enemy was hit by the running throw, allies already served
  readonly throwIds = new Uint16Array(24);
  readonly throwHits = new Uint8Array(24);
  throwN = 0;
  throwAllies = 0;

  constructor() {
    this.clear();
  }

  clear(): void {
    this.now = 0;
    this.logT.fill(-100);
    this.logA.fill(0);
    this.logI = 0;
    this.lastHitT = -100;
    this.parryUntil = -1;
    this.parried = false;
    this.shieldAt = -100;
    this.linkFxAt = 0;
    this.thornId.fill(0);
    this.thornT.fill(-100);
    this.auraUntil = this.stormUntil = this.leapUntil = this.freeLeapUntil = -1;
    this.auraCount = 0;
    this.auraReady = 0;
    this.sky = false;
    this.leapFree = false;
    this.missing = 0;
    this.oathUsed = false;
    this.domeId = 0;
    this.guardId = 0;
    this.wardFoe = 0;
    this.throwN = 0;
    this.throwAllies = 0;
  }

  /** Remember damage taken (hp and shields). */
  log(t: number, amount: number): void {
    this.logT[this.logI] = t;
    this.logA[this.logI] = amount;
    this.logI = (this.logI + 1) % LOG_SIZE;
  }
  /** Damage taken within the last `window` seconds. */
  logged(t: number, window: number): number {
    let sum = 0;
    for (let i = 0; i < LOG_SIZE; i++) if (this.logT[i] >= t - window) sum += this.logA[i];
    return sum;
  }
}

export function stateOf(p: PlayerState): PaState {
  if (p.guardState instanceof PaState) return p.guardState;
  const s = new PaState();
  p.guardState = s;
  return s;
}

// ── contexts for effects outside of a running cast ───────────────────────────
// Effects can nest (a shield bursts while an aura counter is dealing damage), hence one context per depth.
const lates = [new CastCtx(), new CastCtx(), new CastCtx(), new CastCtx(), new CastCtx(), new CastCtx()];
let lateDepth = 0;

/** Context of an ability effect that happens after / without its cast. Pair with `releaseCtx`. Null = too deep. */
export function acquireCtx(w: World, p: PlayerState, abilityId: string, x: number, y: number): CastCtx | null {
  const ab = p.build.ability(abilityId);
  if (!ab || lateDepth >= lates.length) return null;
  const c = lates[lateDepth++];
  c.w = w;
  c.actor = p.actor;
  c.player = p;
  c.ab = ab;
  c.cast = null;
  c.slot = -1;
  c.dir = p.actor.facing;
  c.tx = x;
  c.ty = y;
  c.target = null;
  c.manual = false;
  c.step = 0;
  c.scale = 1;
  return c;
}
export function releaseCtx(): void {
  if (lateDepth > 0) lateDepth--;
}
/** Called once per step: heals the nesting counters after an exception. */
export function healNesting(): void {
  lateDepth = 0;
  listDepth = 0;
}

/** Area hit of an ability outside of its cast, by default as a proc (no onHit-like triggers). */
export function burst(w: World, p: PlayerState, abilityId: string, x: number, y: number, radius: number, coeff: number, hf: number = HF.Proc | HF.Aoe): number {
  const c = acquireCtx(w, p, abilityId, x, y);
  if (!c) return 0;
  try {
    return hitCircle(c, x, y, c.area(radius), coeff, hf);
  } finally {
    releaseCtx();
  }
}

// ── target lists (hits can trigger effects that collect targets again) ───────
const lists: Actor[][] = [[], [], [], [], [], [], [], []];
let listDepth = 0;
export function grabList(): Actor[] {
  const l = lists[listDepth < lists.length ? listDepth : lists.length - 1];
  listDepth++;
  return l;
}
export function dropList(): void {
  if (listDepth > 0) listDepth--;
}

/** Enemies of the players inside a circle. */
export function foesIn(w: World, x: number, y: number, r: number, out: Actor[]): number {
  return w.queryTargets(x, y, r, World.enemyTeam(0), out);
}
/** Enemies inside a cone; overlapping ones always count (same rule as prims.hitArc). */
export function foesInArc(w: World, x: number, y: number, dir: number, r: number, half: number, out: Actor[]): number {
  const n = foesIn(w, x, y, r, out);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const e = out[i];
    const dx = e.x - x;
    const dy = e.y - y;
    const close = e.radius + 0.3;
    if (dx * dx + dy * dy > close * close && !inCone(x, y, dir, half, r, e.x, e.y, e.radius)) continue;
    out[k++] = e;
  }
  out.length = k;
  return k;
}

// ── small helpers ────────────────────────────────────────────────────────────
export function dist2(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

export function gainFaith(p: PlayerState, amount: number): void {
  if (!(amount > 0)) return;
  const max = p.actor.stats[S.resourceMax];
  p.resource = p.resource + amount > max ? max : p.resource + amount;
}

/** Pay with hp (Opfergabe, Sonnenkern): ignores shields and mitigation, fires no triggers, never kills. */
export function payLife(w: World, p: PlayerState, fraction: number): void {
  const a = p.actor;
  const cost = Math.min(a.maxHp * fraction, a.hp - 1);
  if (!(cost > 0)) return;
  a.hp -= cost;
  if (!w.eventsSaturated) w.emit({ t: 'damage', target: a.id, source: a.id, amount: cost, dtype: 'holy', crit: false, kill: false, x: a.x, y: a.y, dot: true });
}

/** The partner if standing, else null. */
export function partnerUp(w: World, p: PlayerState): PlayerState | null {
  const o = w.partnerOf(p.index);
  return o && o.up ? o : null;
}

/** The running shield `key` on `a` that player `by` granted. */
export function shieldOf(a: Actor, key: string, by: number): ShieldInst | null {
  for (let i = 0; i < a.shields.length; i++) {
    const s = a.shields[i];
    if (s.amount > 0 && s.key === key && s.by === by) return s;
  }
  return null;
}

/** Take up to `amount` from one shield only. Returns what it absorbed (a used up shield is flagged `broke`). */
export function drainShield(a: Actor, sh: ShieldInst, amount: number): number {
  const take = sh.amount < amount ? sh.amount : amount;
  sh.amount -= take;
  if (sh.amount <= 0) sh.broke = true;
  let total = 0;
  for (let i = 0; i < a.shields.length; i++) if (a.shields[i].amount > 0) total += a.shields[i].amount;
  a.shield = total;
  return take;
}

export function sfx(w: World, id: string | undefined, x: number, y: number): void {
  if (id && !w.eventsSaturated) w.emit({ t: 'sfx', id, x, y });
}
/** Two-point effect (chains, beams). */
export function link(w: World, fx: string, x: number, y: number, x2: number, y2: number, dur?: number): void {
  if (!w.eventsSaturated) w.emit({ t: 'vfx', fx, x, y, x2, y2, dur });
}
export function shake(w: World, amount: number, dur: number): void {
  if (!w.eventsSaturated) w.emit({ t: 'shake', amount, dur });
}

/** Resolved ability with a flag, or null (variant checks in hooks). */
export function variant(p: PlayerState, abilityId: string, flag: string): ResolvedAbility | null {
  const ab = p.build.ability(abilityId);
  return ab && ab.flags.has(flag) ? ab : null;
}
