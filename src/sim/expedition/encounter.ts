/**
 * Encounter: spawn-budget waves for combat, elite, ambush and challenge fights.
 *
 * A budget (threat points) is split over waves; every wave buys enemies from the region pool by weight
 * (EnemyDef.threat = cost). Spawns are telegraphed (ground circle, then the enemy fades in) at the room's
 * prepared enemy spawn points that are at least 6 m away from every player. Elite packs carry affixes rolled
 * for the difficulty (DifficultyDef.eliteAffixes).
 *
 * Flow (docs/GAME_FEEL.md §3): a wave arrives as two or three packs from different sides, a moment apart, and the
 * next wave already comes in when only a quarter of the current one (at most three) is left standing.
 *
 * Budget = base(room type, layer) × difficulty × players × modifiers:
 *   base      25 + 3·layer (capped at 64) for combat; other kinds scale it (see BUDGET_FACTOR)
 *   difficulty  1 + 0.15 · DifficultyDef.order
 *   players     ×1.5 with two players
 */
import { DB } from '../../data/registry';
import type { EnemyDef, RegionDef } from '../../data/types';
import type { Rng } from '../../shared/rng';
import { rollEliteAffixes } from '../ai/affixes';
import type { RoomLayout } from '../api';
import type { Actor, Delayed } from '../core/entities';
import type { World } from '../core/world';
import { getAttackPattern, hasAiArchetype } from '../enemies/ai';
import { spawnEnemy, type SpawnOpts } from '../enemies/spawn';
import { randomFreeCell, type Point } from '../world/grid';

export const SPAWN_TELEGRAPH = 0.8;
export const SPAWN_FADE = 0.4;
/** Breather before the next wave; shorter when it overlaps with survivors of the last one. */
export const WAVE_PAUSE = 0.9;
export const OVERLAP_PAUSE = 0.35;
/** Delay between the packs of one wave. */
const PACK_DELAY = 0.7;
export const MAX_WAVE_ENEMIES = 16;
export const MIN_SPAWN_DIST = 6;
/** Engine enemies used when a region has no runnable enemies (content not loaded). */
export const FALLBACK_ENEMIES = ['core_husk', 'core_spitter'] as const;

export type EncounterKind = 'combat' | 'elite' | 'ambush' | 'challenge' | 'guards';
const BUDGET_FACTOR: Record<EncounterKind, number> = { combat: 1, elite: 0.6, ambush: 0.7, challenge: 1.15, guards: 0 };

export interface PoolEntry {
  def: EnemyDef;
  weight: number;
}

export interface EnemyPool {
  entries: PoolEntry[];
  /** Region enemies that exist but cannot run yet (missing archetype / pattern) or are not registered. */
  warnings: string[];
}

function runnable(def: EnemyDef): boolean {
  if (!hasAiArchetype(def.ai.archetype) && !hasAiArchetype('chaser')) return false;
  for (const a of def.attacks) if (!getAttackPattern(a.pattern)) return false;
  return true;
}

/** Enemy pool of a region for a story stage (1..3; EnemyDef.minStage). Falls back to the engine enemies. */
export function buildEnemyPool(region: RegionDef | null | undefined, stage: number): EnemyPool {
  const out: EnemyPool = { entries: [], warnings: [] };
  if (region) {
    for (const e of region.enemies) {
      const def = DB.enemies.find(e.id);
      if (!def) {
        out.warnings.push(`enemy "${e.id}" of region ${region.id} is not registered`);
        continue;
      }
      if (def.category === 'boss' || def.category === 'miniboss') continue;
      if ((def.minStage ?? 1) > stage) continue;
      if (!runnable(def)) {
        out.warnings.push(`enemy "${e.id}" uses an attack pattern that is not registered`);
        continue;
      }
      out.entries.push({ def, weight: e.weight });
    }
  }
  if (out.entries.length === 0) {
    for (const id of FALLBACK_ENEMIES) {
      const def = DB.enemies.find(id);
      if (def) out.entries.push({ def, weight: 1 });
    }
    if (region) out.warnings.push(`region ${region.id} has no runnable enemies — using the engine fallback enemies`);
  }
  return out;
}

export function encounterBudget(w: World, kind: EncounterKind, layer: number, mul = 1): number {
  const diff = DB.difficulties.find(w.difficultyId);
  const base = Math.min(64, 25 + 3 * layer);
  return base * BUDGET_FACTOR[kind] * (1 + 0.15 * (diff ? diff.order : 0)) * (w.playerCount() > 1 ? 1.5 : 1) * mul;
}

/**
 * Placement rules of single enemies (regional specialities: divers need water, supports need company …), registered
 * by region scripts. All parts are optional. How many of a kind may come is data: EnemyDef.spawnLimit.
 */
export interface SpawnRule {
  /** May this enemy appear in the current room at all? Asked once per encounter. */
  allowed?(w: World): boolean;
  /** Only bought when the wave already holds this many other enemies. */
  minOthers?: number;
  /** Move the entry point; must stay ≥ MIN_SPAWN_DIST from the players. `points` = prepared points of the room. */
  place?(w: World, at: Point, points: readonly Point[]): Point;
}
const spawnRules = new Map<string, SpawnRule>();
export function registerSpawnRule(enemyId: string, rule: SpawnRule): void {
  spawnRules.set(enemyId, rule);
}

interface SpawnJob {
  enc: Encounter;
  id: string;
  opts: SpawnOpts;
  serial: number;
}

function spawnJob(w: World, d: Delayed): void {
  const job = d.ref as SpawnJob;
  const enc = job.enc;
  if (enc.serial !== job.serial) return; // encounter was replaced
  enc.pending--;
  const e = spawnEnemy(w, job.id, d.x, d.y, job.opts);
  if (e) enc.onSpawn?.(e);
}

const WAVE_SHARE: readonly (readonly number[])[] = [[1], [0.45, 0.55], [0.28, 0.34, 0.38], [0.2, 0.24, 0.27, 0.29]];

export class Encounter {
  active = false;
  wave = 0;
  waves = 0;
  /** Scheduled spawns that have not appeared yet. */
  pending = 0;
  /** Bumped on every start / stop so stale spawn jobs are ignored. */
  serial = 0;
  onSpawn: ((e: Actor) => void) | null = null;
  private budget = 0;
  private elites = 0;
  private extraAffixes = 0;
  private eliteChance = 0;
  private level = 1;
  private pool: PoolEntry[] = [];
  private points: readonly Point[] = [];
  private pause = 0;
  private grace = 0;
  private readonly affixScratch: string[] = [];
  private readonly far: Point[] = [];
  /** Enemies already bought for the running wave (SpawnRule.minOthers). */
  private placed = 0;
  /** … and how many of each kind, elites included (SpawnLimit.perWave). */
  private readonly bought = new Map<string, number>();
  /** The same for the whole room (SpawnLimit.perRoom); starts over with the next layout. */
  private readonly inRoom = new Map<string, number>();
  private room: RoomLayout | null = null;
  /** Kinds chosen for an introductory room (RegionDef.earlyRooms). */
  private readonly kinds: string[] = [];
  private lateChallenge = false;
  /** Survivors of the current wave at which the next one starts. */
  private overlap = 0;
  /** Directions the packs of the current wave come from. */
  private readonly fronts: Point[] = [];

  constructor(
    private readonly w: World,
    private readonly rng: Rng,
  ) {}

  start(cfg: { budget: number; waves: number; elites?: number; extraAffixes?: number; eliteChance?: number; pool: PoolEntry[]; level: number; points: readonly Point[]; showWaves?: boolean; /** At most this many kinds of enemies. */ kinds?: number; /** Challenge room of the last stage. */ lateChallenge?: boolean }): void {
    this.serial++;
    this.active = true;
    this.wave = 0;
    this.waves = Math.max(1, Math.min(4, cfg.waves));
    this.pending = 0;
    this.budget = cfg.budget;
    this.elites = cfg.elites ?? 0;
    this.extraAffixes = cfg.extraAffixes ?? 0;
    this.eliteChance = cfg.eliteChance ?? 0;
    this.level = cfg.level;
    this.pool = cfg.pool.filter((e) => spawnRules.get(e.def.id)?.allowed?.(this.w) ?? true);
    if (this.pool.length === 0) this.pool = cfg.pool;
    if (this.room !== this.w.layout) {
      this.room = this.w.layout;
      this.inRoom.clear();
      this.kinds.length = 0;
    }
    this.lateChallenge = cfg.lateChallenge === true;
    if (cfg.kinds !== undefined) this.pool = this.fewKinds(this.pool, cfg.kinds);
    this.points = cfg.points;
    this.pause = 0;
    this.grace = 0;
    if (cfg.showWaves !== false) this.w.setWave(0, this.waves);
    this.nextWave();
  }

  stop(): void {
    this.serial++;
    this.active = false;
    this.pending = 0;
  }

  /** Advance; returns true on the tick the last wave has been defeated. */
  step(dt: number): boolean {
    if (!this.active) return false;
    const w = this.w;
    if (this.grace > 0) this.grace -= dt;
    if (this.pending > 0 || this.grace > 0) return false;
    if (this.wave >= this.waves) {
      if (w.enemiesAlive > 0) return false;
      this.active = false;
      return true;
    }
    if (w.enemiesAlive > this.overlap) return false;
    if (w.enemiesAlive > 0 && this.pause > OVERLAP_PAUSE) this.pause = OVERLAP_PAUSE;
    this.pause -= dt;
    if (this.pause > 0) return false;
    this.nextWave();
    return false;
  }

  /** A free spawn point ≥ MIN_SPAWN_DIST from every player (prepared points first, then any free cell). */
  spawnPoint(minDist = MIN_SPAWN_DIST): Point {
    const w = this.w;
    const far = this.far;
    far.length = 0;
    for (const p of this.points) {
      let ok = true;
      for (let i = 0; i < 2; i++) {
        const pl = w.players[i];
        if (!pl) continue;
        const dx = pl.actor.x - p.x;
        const dy = pl.actor.y - p.y;
        if (dx * dx + dy * dy < minDist * minDist) ok = false;
      }
      if (ok) far.push(p);
    }
    if (far.length > 0) return far[this.rng.int(0, far.length - 1)];
    const avoid: { x: number; y: number; r: number }[] = [];
    for (let i = 0; i < 2; i++) {
      const pl = w.players[i];
      if (pl) avoid.push({ x: pl.actor.x, y: pl.actor.y, r: minDist });
    }
    return randomFreeCell(w.layout, this.rng, { margin: 2, clearance: 0.8, avoid, tries: 80 }) ?? randomFreeCell(w.layout, this.rng, { margin: 2, clearance: 0.6 }) ?? w.layout.tags.center;
  }

  /** Choose up to three entry points that lie far apart for the packs of a wave. */
  private pickFronts(count: number): void {
    const f = this.fronts;
    f.length = 0;
    f.push(this.spawnPoint());
    while (f.length < count) {
      let best: Point | null = null;
      let bd = 36;
      for (let t = 0; t < 8; t++) {
        const p = this.spawnPoint();
        let d = Infinity;
        for (const o of f) d = Math.min(d, (p.x - o.x) * (p.x - o.x) + (p.y - o.y) * (p.y - o.y));
        if (d > bd) {
          bd = d;
          best = p;
        }
      }
      if (!best) return;
      f.push(best);
    }
  }
  /** The n-th place of a pack: the entry point first, then prepared points around it. */
  private packPoint(front: Point, n: number): Point {
    if (n === 0) return front;
    const w = this.w;
    const near = randomFreeCell(w.layout, this.rng, { margin: 2, clearance: 0.7, area: { x: front.x - 2.6, y: front.y - 2.6, w: 5.2, h: 5.2 }, tries: 12 });
    if (!near) return front;
    for (let i = 0; i < 2; i++) {
      const pl = w.players[i];
      if (pl && (pl.actor.x - near.x) * (pl.actor.x - near.x) + (pl.actor.y - near.y) * (pl.actor.y - near.y) < MIN_SPAWN_DIST * MIN_SPAWN_DIST) return front;
    }
    return near;
  }

  /** Schedule one telegraphed spawn. */
  spawn(id: string, at: Point | null, opts: SpawnOpts, delay = 0): void {
    const w = this.w;
    const p = at ?? this.spawnPoint();
    const jx = at ? 0 : this.rng.range(-0.4, 0.4);
    const jy = at ? 0 : this.rng.range(-0.4, 0.4);
    const d = w.schedule(delay + SPAWN_TELEGRAPH, spawnJob);
    d.x = p.x + jx;
    d.y = p.y + jy;
    d.ref = { enc: this, id, opts, serial: this.serial } satisfies SpawnJob;
    this.pending++;
    w.telegraph({ k: 'circle', r: opts.elite ? 1.4 : 0.9 }, d.x, d.y, 0, delay + SPAWN_TELEGRAPH, true, undefined, 'danger');
  }

  /** The kinds this room shows: the first one can always be sent, whatever the others need. One choice per room. */
  private fewKinds(pool: PoolEntry[], max: number): PoolEntry[] {
    const kinds = this.kinds;
    while (kinds.length < Math.min(max, pool.length)) {
      const plain = kinds.length > 0 ? [] : pool.filter((e) => !e.def.spawnLimit && !spawnRules.get(e.def.id)?.minOthers);
      const from = plain.length > 0 ? plain : pool.filter((e) => !kinds.includes(e.def.id));
      const next = this.rng.weighted(from, (e) => e.weight);
      if (!next) break;
      kinds.push(next.def.id);
    }
    const out = pool.filter((e) => kinds.includes(e.def.id));
    return out.length > 0 ? out : pool;
  }

  /** Does the kind still fit into this wave, this room and among those alive (EnemyDef.spawnLimit)? */
  private fits(def: EnemyDef): boolean {
    const l = def.spawnLimit;
    if (!l) return true;
    const wave = this.bought.get(def.id) ?? 0;
    if (l.perWave !== undefined && wave >= l.perWave) return false;
    const room = this.lateChallenge ? (l.perRoomLateChallenge ?? l.perRoom) : l.perRoom;
    if (room !== undefined && (this.inRoom.get(def.id) ?? 0) >= room) return false;
    const alive = this.w.playerCount() < 2 ? (l.aliveSolo ?? l.alive) : l.alive;
    if (alive === undefined) return true;
    let n = wave;
    for (const a of this.w.actors) if (a.alive && a.enemyDef === def) n++;
    return n < alive;
  }
  private count(def: EnemyDef): void {
    this.bought.set(def.id, (this.bought.get(def.id) ?? 0) + 1);
    this.inRoom.set(def.id, (this.inRoom.get(def.id) ?? 0) + 1);
  }

  private affordable(e: PoolEntry, maxCost: number): boolean {
    const rule = spawnRules.get(e.def.id);
    return Math.max(0.5, e.def.threat) <= maxCost && (rule?.minOthers ?? 0) <= this.placed && this.fits(e.def);
  }
  private pick(maxCost: number): EnemyDef | null {
    let total = 0;
    for (const e of this.pool) if (this.affordable(e, maxCost)) total += e.weight;
    if (total <= 0) return null;
    let r = this.rng.next() * total;
    for (const e of this.pool) {
      if (!this.affordable(e, maxCost)) continue;
      r -= e.weight;
      if (r < 0) return e.def;
    }
    return null;
  }

  private nextWave(): void {
    const w = this.w;
    this.wave++;
    this.pause = WAVE_PAUSE;
    this.grace = 0.2;
    w.setWave(this.wave, this.waves);
    if (this.pool.length === 0) return;
    const diff = DB.difficulties.find(w.difficultyId);
    const share = (WAVE_SHARE[this.waves - 1] ?? WAVE_SHARE[0])[this.wave - 1] ?? 1 / this.waves;
    let budget = this.budget * share;
    let count = 0;
    this.placed = 0;
    this.bought.clear();
    this.pickFronts(budget > 7 ? 3 : 2);
    // elite pack: in the last wave
    if (this.elites > 0 && this.wave === this.waves) {
      const range = diff ? diff.eliteAffixes : ([1, 1] as const);
      for (let i = 0; i < this.elites; i++) {
        // prefer sturdier enemies as elites
        let def: EnemyDef | null = null;
        for (let tries = 0; tries < 4; tries++) {
          const c = this.pick(Infinity);
          if (c && (!def || c.threat > def.threat)) def = c;
        }
        if (!def) break;
        const affixes = rollEliteAffixes(w, this.rng, this.rng.int(range[0], range[1]) + this.extraAffixes, this.affixScratch).slice();
        this.spawn(def.id, null, { elite: true, affixes, level: this.level, how: 'portal', spawnDelay: SPAWN_FADE }, 0.4 + i * 0.3);
        this.count(def);
        count++;
      }
    }
    let guard = 0;
    let packed = 0;
    while (budget > 0.25 && count < MAX_WAVE_ENEMIES && guard++ < 64) {
      // the wave always contains at least one enemy, even when the budget is tiny
      const def = this.pick(count === 0 ? Infinity : budget + 0.5) ?? null;
      if (!def) break;
      budget -= Math.max(0.5, def.threat);
      const elite = this.eliteChance > 0 && this.rng.next() < this.eliteChance;
      const opts: SpawnOpts = { level: this.level, how: 'fade', spawnDelay: SPAWN_FADE };
      if (elite) {
        const range = diff ? diff.eliteAffixes : ([1, 1] as const);
        opts.elite = true;
        opts.affixes = rollEliteAffixes(w, this.rng, range[0] + this.extraAffixes, this.affixScratch).slice();
      }
      const pack = packed % this.fronts.length;
      const entry = this.packPoint(this.fronts[pack], (packed / this.fronts.length) | 0);
      const at = spawnRules.get(def.id)?.place?.(w, entry, this.points) ?? entry;
      this.spawn(def.id, at, opts, pack * PACK_DELAY + ((packed / this.fronts.length) | 0) * 0.08);
      packed++;
      count++;
      this.placed++;
      this.count(def);
    }
    this.overlap = this.wave < this.waves ? Math.min(3, Math.floor(count * 0.25)) : 0;
  }
}
