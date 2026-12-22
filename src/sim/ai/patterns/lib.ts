/**
 * Building blocks of the attack pattern library (on top of enemies/patterns.ts):
 *   - param helpers with aliases, cached status lists
 *   - telegraphed delayed blasts / line strikes that are independent of the attacker's state machine
 *     (pooled `Delayed` timers, module-level callbacks, no closures)
 *   - "bound" timers: scheduled during a windup and cancelled when the windup is interrupted
 *   - expanding shock waves, target prediction, room clamping, player enumeration
 */
import { DB } from '../../../data/registry';
import type { EnemyAttackDef, ProjectileDef, ZoneDef } from '../../../data/types';
import { SIM_DT, STATUS_IDS } from '../../../shared/ids';
import { distToSegment } from '../../../shared/math';
import { EntKind, type TelegraphShape } from '../../api';
import { spawnZone } from '../../abilities/zones';
import { dealDamage, lastHit } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { landHit } from '../../combat/hits';
import { knockback, moveActor } from '../../core/collision';
import { TEAM_ENEMY, TEAM_PLAYER, type Actor, type AiState, type Delayed, type StatusOnHit, type Zone } from '../../core/entities';
import { DTYPE_INDEX, S } from '../../core/stats';
import type { World } from '../../core/world';
import { enemyHitTeam, enemyStrike, enemyTelegraph } from '../../enemies/patterns';
import type { AttackCtx } from '../../enemies/types';

export const DEG = Math.PI / 180;
const scratch: Actor[] = [];

// ── params ───────────────────────────────────────────────────────────────────────────────────────────────────
// Library patterns read their numbers through P / pp, which apply two data conventions on top of the raw
// EnemyAttackDef.params:
//   <name>_p<n>   replaces <name> from boss phase n on (1-based; later phases win), e.g. `count_p3`
//   <name>Coop    replaces <name> while two players are alive in the session, e.g. `countCoop`
// The resolved variants are cached per attack, phase and co-op state — no allocations at attack time.

const variantCache = new Map<EnemyAttackDef, (Record<string, number> | undefined)[]>();
const PHASE_KEY = /^(.+)_p(\d+)$/;

/** Number of players that are alive and not downed. */
export function livingPlayers(w: World): number {
  let n = 0;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (p && p.actor.alive && !p.actor.downed) n++;
  }
  return n;
}

function buildVariant(atk: EnemyAttackDef, phase: number, coop: boolean): Record<string, number> {
  const out: Record<string, number> = {};
  const src = atk.params;
  for (const k of Object.keys(src)) if (!PHASE_KEY.test(k)) out[k] = src[k];
  for (let n = 2; n <= phase + 1; n++) {
    for (const k of Object.keys(src)) {
      const m = PHASE_KEY.exec(k);
      if (m && Number(m[2]) === n) out[m[1]] = src[k];
    }
  }
  if (coop) {
    for (const k of Object.keys(out)) {
      if (k.length > 4 && k.endsWith('Coop')) out[k.slice(0, -4)] = out[k];
    }
  }
  return out;
}

/** The attack's params with phase / co-op variants applied (cached; do not mutate). */
export function resolvedParams(w: World, atk: EnemyAttackDef, phase: number): Record<string, number> {
  const ph = phase > 0 ? phase : 0;
  const coop = livingPlayers(w) >= 2;
  const key = ph * 2 + (coop ? 1 : 0);
  let list = variantCache.get(atk);
  if (!list) {
    list = [];
    variantCache.set(atk, list);
  }
  let r = list[key];
  if (!r) {
    r = buildVariant(atk, ph, coop);
    list[key] = r;
  }
  return r;
}

/** Param of the running attack (phase / co-op variants applied) with a default. */
export function P(c: AttackCtx, name: string, dflt = 0): number {
  const v = resolvedParams(c.w, c.atk, c.ai.phase)[name];
  return v === undefined ? dflt : v;
}

/** Param with one alias (content written against slightly different names keeps working). */
export function pp(c: AttackCtx, name: string, alias: string, dflt: number): number {
  const p = resolvedParams(c.w, c.atk, c.ai.phase);
  const v = p[name];
  if (v !== undefined) return v;
  const a = p[alias];
  return a === undefined ? dflt : a;
}

const statusCache = new Map<EnemyAttackDef, readonly StatusOnHit[] | null>();
/** EnemyAttackDef.status as a (cached) StatusOnHit list for projectiles, zones and delayed blasts. */
export function atkStatuses(atk: EnemyAttackDef): readonly StatusOnHit[] | null {
  let st = statusCache.get(atk);
  if (st === undefined) {
    const s = atk.status;
    st = s ? [{ status: s.id, idx: STATUS_IDS.indexOf(s.id), chance: s.chance, duration: s.duration ?? 0, stacks: s.stacks ?? 1 }] : null;
    statusCache.set(atk, st);
  }
  return st;
}

/** Telegraph style of an attacker. */
export function teleStyle(e: Actor): 'danger' | 'boss' {
  return e.boss || e.miniboss ? 'boss' : 'danger';
}

/** Emit a hostile telegraph that is NOT tracked in ai.teleId (the caller ends it). 0 when suppressed. */
export function freeTelegraph(c: AttackCtx, shape: TelegraphShape, x: number, y: number, dir: number, dur: number, follow = 0): number {
  if (c.atk.telegraph === 'none') return 0;
  return c.w.telegraph(shape, x, y, dir, dur, true, follow || undefined, teleStyle(c.e));
}

/** Keep a ground point inside the room (one cell away from the border). */
export function clampX(w: World, x: number): number {
  return x < 1.2 ? 1.2 : x > w.layout.w - 1.2 ? w.layout.w - 1.2 : x;
}
export function clampY(w: World, y: number): number {
  return y < 1.2 ? 1.2 : y > w.layout.h - 1.2 ? w.layout.h - 1.2 : y;
}

/** Living, targetable player actors (not summons). Returns the count; `out` is overwritten. */
export function playerTargets(w: World, out: Actor[]): number {
  let n = 0;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (p && p.actor.alive && !p.actor.downed && p.actor.targetable) out[n++] = p.actor;
  }
  out.length = n;
  return n;
}

/** Length of a ray from (x, y) along `dir` until it hits a shot blocker (at most `max`). */
export function rayLen(w: World, x: number, y: number, dir: number, max: number): number {
  const cx = Math.cos(dir);
  const cy = Math.sin(dir);
  for (let d = 0.4; d < max; d += 0.4) if (w.shotBlocked(x + cx * d, y + cy * d)) return d;
  return max;
}

// ── delayed blasts ───────────────────────────────────────────────────────────────────────────────────────────

/** Marker for timers that belong to a running windup (Delayed.tags). */
const BOUND: readonly string[] = Object.freeze(['windup']);

function blastFire(w: World, d: Delayed): void {
  if (d.teleId) w.telegraphEnd(d.teleId);
  const src = w.getAlive(d.srcId);
  if (!src) return; // the attacker fell: pending strikes fizzle
  if (d.amount > 0) {
    const n = w.queryTargets(d.x, d.y, d.radius, d.team, scratch);
    const dt = DTYPE_INDEX[d.dtype];
    for (let i = 0; i < n; i++) {
      const t = scratch[i];
      if (t === src) continue;
      dealDamage(w, src, t, d.amount, dt, d.hf, d.abilityId, null);
      landHit(w, src, t, d.statuses, d.knockback, d.x, d.y);
    }
  }
  if (d.vfx) w.vfx(d.vfx, d.x, d.y, 0, d.radius);
  const zd = d.ref as ZoneDef | null;
  if (zd) {
    const z = spawnZone(w, zd, src, d.x, d.y, d.n2, d.n1);
    z.team = TEAM_ENEMY;
    if (d.n0 > 0) z.amount = d.n0;
    z.dtype = d.dtype;
    z.hf = HF.Aoe | HF.Proc;
    z.abilityId = d.abilityId;
  }
}

function fillBlast(c: AttackCtx, d: Delayed, x: number, y: number, r: number, mul: number, hf: number): void {
  const e = c.e;
  const atk = c.atk;
  d.srcId = e.id;
  d.team = enemyHitTeam(e);
  d.x = x;
  d.y = y;
  d.radius = r;
  d.amount = c.amount * mul;
  d.dtype = atk.dtype;
  d.hf = hf;
  d.abilityId = atk.id;
  d.statuses = atkStatuses(atk);
  d.vfx = atk.vfx ?? `explosion_${atk.dtype}`;
  d.knockback = P(c, 'knockback', 0);
}

/**
 * Telegraphed circle that explodes after `delay` seconds — independent of the attacker's state (it only fizzles
 * if the attacker dies). `mul` scales the attack damage (0 = no hit, e.g. for pure zone drops).
 * `zone`: the blast leaves EnemyAttackDef.zone behind (params zoneDmg × attacker damage per tick, zoneDuration,
 * zoneRadius). `bound`: cancelled if the attacker's windup is interrupted (see cancelBound).
 */
export function scheduleBlast(c: AttackCtx, delay: number, x: number, y: number, r: number, mul = 1, bound = false, zone = false): Delayed {
  const d = c.w.schedule(delay, blastFire);
  fillBlast(c, d, x, y, r, mul, HF.Aoe);
  d.teleId = freeTelegraph(c, { k: 'circle', r }, x, y, 0, delay);
  if (bound) d.tags = BOUND;
  const zd = zone ? DB.zones.find(c.atk.zone) : undefined;
  if (zd) {
    d.ref = zd;
    d.n0 = c.e.stats[S.weaponDamage] * pp(c, 'zoneDmg', 'tickMul', 0.3);
    d.n1 = P(c, 'zoneDuration', 0);
    d.n2 = P(c, 'zoneRadius', 0);
  }
  return d;
}

function linesFire(w: World, d: Delayed): void {
  if (d.teleId) w.telegraphEnd(d.teleId);
  const src = w.getAlive(d.srcId);
  if (!src) return;
  const len = d.n0;
  const arms = Math.max(1, d.n1);
  const half = d.radius;
  // the arms are rounded at their ends: these lie inside the drawn strips, not beyond them
  const cut = Math.min(half, len / 2);
  const from = arms > 1 ? 0 : cut;
  const n = w.queryTargets(d.x, d.y, len + half, d.team, scratch);
  const dt = DTYPE_INDEX[d.dtype];
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    if (t === src) continue;
    let inside = false;
    for (let k = 0; k < arms && !inside; k++) {
      const a = d.dir + (k * Math.PI * 2) / arms;
      inside = distToSegment(t.x, t.y, d.x + Math.cos(a) * from, d.y + Math.sin(a) * from, d.x + Math.cos(a) * (len - cut), d.y + Math.sin(a) * (len - cut)) <= half + t.radius;
    }
    if (!inside) continue;
    dealDamage(w, src, t, d.amount, dt, d.hf, d.abilityId, null);
    landHit(w, src, t, d.statuses, d.knockback, d.x, d.y);
  }
  if (d.vfx) for (let k = 0; k < arms; k++) w.vfx(d.vfx, d.x, d.y, d.dir + (k * Math.PI * 2) / arms, len);
}

/**
 * Telegraphed line strike(s) after `delay`: `arms` lines of `len` × `width` starting at (x, y), the first along
 * `dir`, the others evenly rotated (arms = 2 → a line through the point, 4 → a cross).
 */
export function scheduleLines(c: AttackCtx, delay: number, x: number, y: number, dir: number, len: number, width: number, arms = 1, mul = 1, bound = false): Delayed {
  const d = c.w.schedule(delay, linesFire);
  fillBlast(c, d, x, y, width / 2, mul, HF.Aoe);
  d.vfx = c.atk.vfx ?? `line_${c.atk.dtype}`;
  d.dir = dir;
  d.n0 = len;
  d.n1 = arms;
  if (c.atk.telegraph !== 'none') {
    // one telegraph per arm; the first id is ended by the timer, the others simply run out
    for (let k = 0; k < arms; k++) {
      const id = c.w.telegraph({ k: 'rect', len, width }, x, y, dir + (k * Math.PI * 2) / arms, delay, true, undefined, teleStyle(c.e));
      if (k === 0) d.teleId = id;
    }
  }
  if (bound) d.tags = BOUND;
  return d;
}

/** Cancel the bound timers of an interrupted windup (removes their telegraphs). */
export function cancelBound(c: AttackCtx): void {
  const list = c.w.delayed;
  const id = c.e.id;
  for (let i = 0; i < list.length; i++) {
    const d = list[i];
    if (!d.fn || d.srcId !== id || d.tags !== BOUND) continue;
    if (d.teleId) c.w.telegraphEnd(d.teleId);
    d.fn = null;
  }
}

/** Release the bound timers at the hit moment: from now on they only fizzle if the attacker dies. */
export function unbind(c: AttackCtx): void {
  const list = c.w.delayed;
  const id = c.e.id;
  for (let i = 0; i < list.length; i++) {
    const d = list[i];
    if (d.fn && d.srcId === id && d.tags === BOUND) d.tags = null;
  }
}

/** Shared `end` handler for patterns that schedule bound timers in `begin`. */
export function endBound(c: AttackCtx, interrupted: boolean): void {
  if (interrupted) cancelBound(c);
}

// ── expanding shock waves ────────────────────────────────────────────────────────────────────────────────────

function waveStep(w: World, d: Delayed): void {
  const src = w.getAlive(d.srcId);
  if (!src) return;
  const prev = d.n0;
  const cur = prev + d.n1 * SIM_DT;
  const n = w.queryTargets(d.x, d.y, cur + 0.5, d.team, scratch);
  const dt = DTYPE_INDEX[d.dtype];
  const gaps = d.scale;
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    if (t === src) continue;
    const dx = t.x - d.x;
    const dy = t.y - d.y;
    // the front reaches the near edge of the target exactly once
    const edge = Math.sqrt(dx * dx + dy * dy) - t.radius;
    if (edge <= prev || edge > cur) continue;
    if (gaps > 0) {
      // safe wedges: `gaps` openings of width d.n3 (rad), the first centred on d.dir
      const step = (Math.PI * 2) / gaps;
      let rel = (Math.atan2(dy, dx) - d.dir) % step;
      if (rel < 0) rel += step;
      if (rel > step / 2) rel = step - rel;
      if (rel <= d.n3 / 2) continue;
    }
    if (t.player) {
      // whoever runs along with the front meets it again every tick: once is enough (waves have no telegraph of
      // their own, the field holds the players already hit)
      const bit = 1 << t.player.index;
      if (d.teleId & bit) continue;
      d.teleId |= bit;
    }
    dealDamage(w, src, t, d.amount, dt, d.hf, d.abilityId, null);
    landHit(w, src, t, d.statuses, d.knockback, d.x, d.y);
  }
  d.n0 = cur;
  if (cur < d.n2) {
    // re-arm: the timer stays in the world's list and fires again next tick
    d.fn = waveStep;
    d.t = 0;
  }
}

/**
 * Start a shock wave: a ring front expanding from `inner` to `radius` at `speed` m/s. Every target is hit
 * once, at the moment the front reaches it — invulnerability frames (a dash) at that moment avoid it.
 * `gaps` > 0 leaves that many safe wedges of `gapRad` radians (the first one centred on `gapDir`).
 */
export function startWave(c: AttackCtx, x: number, y: number, inner: number, radius: number, speed: number, delay = 0, mul = 1, gaps = 0, gapRad = 0, gapDir = 0): Delayed {
  const d = c.w.schedule(delay, waveStep);
  fillBlast(c, d, x, y, radius, mul, HF.Aoe);
  d.vfx = null;
  d.dir = gapDir;
  d.n0 = inner;
  d.n1 = speed;
  d.n2 = radius;
  d.n3 = gapRad;
  d.scale = gaps;
  return d;
}

/** Hostile zone bookkeeping: number of living zones of a def owned by an actor. */
export function countZones(w: World, ownerId: number, def: ZoneDef): number {
  let n = 0;
  for (let i = 0; i < w.zones.length; i++) {
    const z: Zone = w.zones[i];
    if (z.active && z.ownerId === ownerId && z.def === def) n++;
  }
  return n;
}

/** Zone def of an attack (EnemyAttackDef.zone) or a fallback id; undefined when neither is registered. */
export function atkZone(atk: EnemyAttackDef, fallback: string): ZoneDef | undefined {
  return DB.zones.find(atk.zone) ?? DB.zones.find(fallback);
}

/** Living enemies spawned by `owner` (EnemyDef summons). */
export function countAdds(w: World, ownerId: number): number {
  let n = 0;
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (a.alive && a.kind === EntKind.Enemy && a.spawnedBy === ownerId) n++;
  }
  return n;
}

export { TEAM_PLAYER };

// ── per-enemy pattern memory ─────────────────────────────────────────────────────────────────────────────────

/** Hit list (each target once per sweep / charge) and extra telegraph ids of the running attack. */
class PatternMem {
  readonly hits = new Uint16Array(24);
  hitN = 0;
  readonly teles = new Int32Array(8);
  teleN = 0;
  /** Where the figure dug itself in (`plant`). */
  standX = 0;
  standY = 0;
}
// AiState objects are pooled with their actors: one PatternMem per pooled enemy slot, allocated on first use.
const mems = new WeakMap<AiState, PatternMem>();
function mem(ai: AiState): PatternMem {
  let m = mems.get(ai);
  if (!m) {
    m = new PatternMem();
    mems.set(ai, m);
  }
  return m;
}
/** Forget the hit list (call at the start of every sweep / charge / multi-hit). */
export function hitsClear(c: AttackCtx): void {
  mem(c.ai).hitN = 0;
}
/** Returns true the first time `id` is seen since hitsClear (and remembers it). */
export function hitOnce(c: AttackCtx, id: number): boolean {
  const m = mem(c.ai);
  const n = m.hitN < m.hits.length ? m.hitN : m.hits.length;
  for (let i = 0; i < n; i++) if (m.hits[i] === id) return false;
  m.hits[m.hitN % m.hits.length] = id;
  m.hitN++;
  return true;
}
export function hitCount(c: AttackCtx): number {
  return mem(c.ai).hitN;
}

/**
 * Additional telegraph of the running attack (beyond the one tracked in ai.teleId): remembered so that
 * `telesEnd` can remove it when the attack fires early or is interrupted.
 */
export function teleExtra(c: AttackCtx, shape: TelegraphShape, x: number, y: number, dir: number, dur: number, follow = false): number {
  const id = freeTelegraph(c, shape, x, y, dir, dur, follow ? c.e.id : 0);
  if (id) {
    const m = mem(c.ai);
    if (m.teleN < m.teles.length) m.teles[m.teleN++] = id;
  }
  return id;
}
/** End every extra telegraph of the running attack. */
export function telesEnd(c: AttackCtx): void {
  const m = mem(c.ai);
  for (let i = 0; i < m.teleN; i++) c.w.telegraphEnd(m.teles[i]);
  m.teleN = 0;
}
/** Forget the extra telegraphs without ending them (they run out on their own). */
export function telesForget(c: AttackCtx): void {
  mem(c.ai).teleN = 0;
}
const STAND_SLACK = 0.25;
/**
 * Before a run along a fixed lane: the figure digs itself in where the lane was drawn. Call `plant` when the lane is
 * final and `stand` on every windup tick after that — rafts, pulls and blows no longer carry it off its warning.
 */
export function plant(c: AttackCtx): void {
  const m = mem(c.ai);
  m.standX = c.e.x;
  m.standY = c.e.y;
}
export function stand(c: AttackCtx): void {
  const m = mem(c.ai);
  const e = c.e;
  const dx = m.standX - e.x;
  const dy = m.standY - e.y;
  // (the jostling of a crowd is less than anybody sees)
  if (dx * dx + dy * dy <= STAND_SLACK * STAND_SLACK) return;
  e.kx = e.ky = 0;
  moveActor(c.w, e, dx, dy);
}
/** Replace the tracked windup telegraph (aim changed). */
export function retele(c: AttackCtx, shape: TelegraphShape, x: number, y: number, dir: number, dur: number, follow = false): number {
  if (c.ai.teleId) {
    c.w.telegraphEnd(c.ai.teleId);
    c.ai.teleId = 0;
  }
  return enemyTelegraph(c, shape, x, y, dir, dur, follow);
}

// ── aiming ───────────────────────────────────────────────────────────────────────────────────────────────────

/** Result of `predict`. */
export const aim = { x: 0, y: 0 };
/** Where `t` will be in `lead` seconds if it keeps its velocity (kept inside the room). Writes `aim`. */
export function predict(w: World, t: Actor, lead: number): void {
  aim.x = clampX(w, t.x + t.vx * lead);
  aim.y = clampY(w, t.y + t.vy * lead);
}

/** Flight distance of a projectile def. */
export function projReach(def: ProjectileDef | undefined, dflt = 12): number {
  return def ? Math.min(40, def.speed * def.lifetime) : dflt;
}

/** Leave EnemyAttackDef.zone at a point (params zoneDmg | tickMul × attacker damage per tick, zoneDuration, zoneRadius). */
export function dropZone(c: AttackCtx, x: number, y: number, dfltDmg = 0.3): Zone | null {
  const def = DB.zones.find(c.atk.zone);
  if (!def) return null;
  const z = spawnZone(c.w, def, c.e, x, y, P(c, 'zoneRadius', 0), P(c, 'zoneDuration', 0));
  z.team = TEAM_ENEMY;
  z.amount = c.e.stats[S.weaponDamage] * pp(c, 'zoneDmg', 'tickMul', dfltDmg);
  z.dtype = c.atk.dtype;
  z.hf = HF.Aoe | HF.Proc;
  z.abilityId = c.atk.id;
  return z;
}

// ── travelling line waves ────────────────────────────────────────────────────────────────────────────────────

function lineWaveStep(w: World, d: Delayed): void {
  const src = w.getAlive(d.srcId);
  if (!src) return;
  const prev = d.n0;
  const cur = prev + d.n1 * SIM_DT;
  const cx = Math.cos(d.dir);
  const cy = Math.sin(d.dir);
  const half = d.radius;
  const mx = d.x + cx * cur;
  const my = d.y + cy * cur;
  const n = w.queryTargets(mx, my, half + 1.5, d.team, scratch);
  const dt = DTYPE_INDEX[d.dtype];
  const gaps = d.scale;
  const shift = typeof d.ref === 'number' ? d.ref : 0;
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    if (t === src) continue;
    const rx = t.x - d.x;
    const ry = t.y - d.y;
    const along = rx * cx + ry * cy - t.radius;
    if (along <= prev || along > cur) continue;
    const lat = -rx * cy + ry * cx;
    if (Math.abs(lat) > half + t.radius) continue;
    if (gaps > 0) {
      // `gaps` safe lanes of width d.n3, one per equal segment of the wave's width, shifted sideways by `shift`
      const lane = (half * 2) / gaps;
      let rel = (lat + half + shift) % lane;
      if (rel < 0) rel += lane;
      if (Math.abs(rel - lane / 2) <= d.n3 / 2) continue;
    }
    dealDamage(w, src, t, d.amount, dt, d.hf, d.abilityId, null);
    landHit(w, src, t, d.statuses, d.knockback, t.x - cx, t.y - cy);
  }
  d.n0 = cur;
  if (cur < d.n2) {
    d.fn = lineWaveStep;
    d.t = 0;
  }
}

/**
 * Start a travelling wave front: a wall `width` metres wide that starts at (x, y) and moves `length` metres
 * along `dir` at `speed` m/s. Every target is hit once, when the front reaches it (dash i-frames avoid it).
 * `gaps` > 0 leaves that many safe lanes of `gapWidth` metres (one per equal segment, shifted by `gapShift`).
 */
export function startLineWave(c: AttackCtx, x: number, y: number, dir: number, length: number, width: number, speed: number, delay = 0, mul = 1, gaps = 0, gapWidth = 0, gapShift = 0): Delayed {
  const d = c.w.schedule(delay, lineWaveStep);
  fillBlast(c, d, x, y, width / 2, mul, HF.Aoe);
  d.vfx = null;
  d.dir = dir;
  d.n0 = 0;
  d.n1 = speed;
  d.n2 = length;
  d.n3 = gapWidth;
  d.scale = gaps;
  d.ref = gapShift;
  return d;
}

// ── raw delayed blasts (no AttackCtx at fire time: marks, mines, mechanics, affixes) ─────────────────────────

function rawBlastFire(w: World, d: Delayed): void {
  if (d.teleId) w.telegraphEnd(d.teleId);
  const src = d.srcId ? w.getAlive(d.srcId) : null;
  if (d.n0 > 0 && !src) return; // n0 = 1: fizzles without its source
  const n = w.queryTargets(d.x, d.y, d.radius, d.team, scratch);
  const dt = DTYPE_INDEX[d.dtype];
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    if (t === src) continue;
    dealDamage(w, src, t, d.amount, dt, d.hf, d.abilityId, null);
    landHit(w, src, t, d.statuses, d.knockback, d.x, d.y);
  }
  if (d.vfx) w.vfx(d.vfx, d.x, d.y, 0, d.radius);
  const zd = d.ref as ZoneDef | null;
  if (zd) {
    // optional leftover zone: ref = ZoneDef, n1 = tick damage, n2 = duration, n3 = radius (0 = def values)
    const z = spawnZone(w, zd, src, d.x, d.y, d.n3, d.n2);
    z.team = World_enemyTeam(d.team);
    if (d.n1 > 0) z.amount = d.n1;
    z.dtype = d.dtype;
    z.hf = HF.Aoe | HF.Proc;
    z.abilityId = d.abilityId;
  }
}

/** The team whose attacks hit `team` (zones are owned by the attacker's side). */
function World_enemyTeam(team: number): number {
  return team === TEAM_PLAYER ? TEAM_ENEMY : TEAM_PLAYER;
}

/**
 * Telegraphed circle blast described by plain values. `amount` is the base damage (source bonuses still apply
 * if the source is alive). `needsSrc`: the blast fizzles when the source died in the meantime.
 */
export function rawBlast(
  w: World,
  delay: number,
  src: Actor | null,
  team: number,
  x: number,
  y: number,
  r: number,
  amount: number,
  dtype: Delayed['dtype'],
  abilityId: string | null,
  statuses: readonly StatusOnHit[] | null,
  vfx: string | null,
  style: 'danger' | 'boss' | 'soul' | 'hazard' = 'danger',
  needsSrc = false,
): Delayed {
  const d = w.schedule(delay, rawBlastFire);
  d.srcId = src ? src.id : 0;
  d.team = team;
  d.x = x;
  d.y = y;
  d.radius = r;
  d.amount = amount;
  d.dtype = dtype;
  d.hf = HF.Aoe;
  d.abilityId = abilityId;
  d.statuses = statuses;
  d.vfx = vfx;
  d.n0 = needsSrc ? 1 : 0;
  d.teleId = w.telegraph({ k: 'circle', r }, x, y, 0, delay, true, undefined, style);
  return d;
}

const atkById = new Map<string, EnemyAttackDef>();
/** Remember an attack def so that zone / timer callbacks can find it again by `abilityId`. */
export function rememberAtk(atk: EnemyAttackDef): void {
  if (!atkById.has(atk.id)) atkById.set(atk.id, atk);
}
export function recallAtk(id: string | null): EnemyAttackDef | undefined {
  return id ? atkById.get(id) : undefined;
}

/**
 * Strike everything inside the rectangle that starts at (x, y) and extends `len` along `dir` (half width `half`).
 * Unlike a capsule test this does not reach behind the origin — it matches a 'rect' telegraph exactly.
 * Returns the number of targets struck.
 */
export function hitRect(c: AttackCtx, x: number, y: number, dir: number, len: number, half: number, mul = 1, hf: number = HF.Aoe, kb = 0): number {
  const cx = Math.cos(dir);
  const cy = Math.sin(dir);
  const n = c.w.queryTargets(x + (cx * len) / 2, y + (cy * len) / 2, len / 2 + half, enemyHitTeam(c.e), scratch);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    if (t === c.e) continue;
    const rx = t.x - x;
    const ry = t.y - y;
    const along = rx * cx + ry * cy;
    if (along < -t.radius || along > len + t.radius) continue;
    if (Math.abs(-rx * cy + ry * cx) > half + t.radius) continue;
    enemyStrike(c, t, mul, hf);
    if (kb > 0 && !lastHit.avoided) knockback(t, x, y, kb);
    k++;
  }
  return k;
}

/** Adds never appear closer than this to a player. */
export const ADD_CLEARANCE = 2.5;
/** Result of `addSpot`. */
export const spot = { x: 0, y: 0 };
/**
 * Spawn point for an add `radius` metres around (x, y), starting at angle `a`: turns on in 45° steps until the
 * point keeps ADD_CLEARANCE to every player, otherwise takes the farthest candidate. Writes `spot`.
 */
export function addSpot(w: World, x: number, y: number, a: number, radius: number): void {
  let best = -1;
  for (let k = 0; k < 8; k++) {
    const ang = a + (k * Math.PI) / 4;
    const px = clampX(w, x + Math.cos(ang) * radius);
    const py = clampY(w, y + Math.sin(ang) * radius);
    let near = Infinity;
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (!p || !p.actor.alive) continue;
      const d = (p.actor.x - px) * (p.actor.x - px) + (p.actor.y - py) * (p.actor.y - py);
      if (d < near) near = d;
    }
    if (near > best) {
      best = near;
      spot.x = px;
      spot.y = py;
    }
    if (near >= ADD_CLEARANCE * ADD_CLEARANCE) return;
  }
}
