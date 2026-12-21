/**
 * Test kit for the enemy AI / boss tests: registers the enemy content, a bare test scene and helpers to build
 * rooms, drive players and record telegraphs / damage.
 */
import '../../../../src/data/content/enemies';
import { DB, campaign, drain, loadout, lootStub, setInput } from '../helpers';
import { finalizeRegistry } from '../../../../src/data/registry';
import type { BossDef, EnemyAttackDef, EnemyDef } from '../../../../src/data/types';
import { Tile, type PlayerLoadout, type RoomLayout, type SimEvent, type TelegraphShape } from '../../../../src/sim/api';
import { GameSimImpl } from '../../../../src/sim';
import { refreshStats } from '../../../../src/sim/combat/status';
import { TEAM_ENEMY, TEAM_PLAYER, type Actor } from '../../../../src/sim/core/entities';
import { S } from '../../../../src/sim/core/stats';
import type { World } from '../../../../src/sim/core/world';
import { spawnEnemy, type SpawnOpts } from '../../../../src/sim/enemies/spawn';
import { beginScene, loadRoom } from '../../../../src/sim/scenes/common';
import { registerScene, type Scene, type SceneHost } from '../../../../src/sim/scenes/scene';
import { fillRect, simpleRoom } from '../../../../src/sim/world/grid';

if (!DB.props.has('t_pillar')) DB.props.add({ id: 't_pillar', visual: 't_pillar', radius: 0.8, tall: true });
if (!DB.difficulties.has('wanderer')) {
  const base = { desc: '', lootQuality: 0, xpMul: 1, goldMul: 1, eliteAffixes: [1, 1] as [number, number], eliteChance: 0, modifierSlots: 0, forcedModifiers: 0, color: '#ffffff' };
  DB.difficulties.addAll([
    { ...base, id: 'wanderer', order: 0, name: 'Wanderer', enemyHp: 1, enemyDmg: 1, enemyLevelBonus: 0 },
    { ...base, id: 'veteran', order: 1, name: 'Veteran', enemyHp: 1.45, enemyDmg: 1.3, enemyLevelBonus: 2 },
    { ...base, id: 'albtraum', order: 2, name: 'Albtraum', enemyHp: 2.1, enemyDmg: 1.7, enemyLevelBonus: 4 },
    { ...base, id: 'verdammnis', order: 3, name: 'Verdammnis', enemyHp: 3, enemyDmg: 2.2, enemyLevelBonus: 6 },
  ]);
}
finalizeRegistry();

export { DB, drain, loadout, setInput };

export interface RoomOpts {
  level?: number;
  difficulty?: string;
  ngPlus?: boolean;
  downed?: 'coop' | 'auto';
  seed?: number;
}
interface SceneArg {
  layout: RoomLayout;
  opts: RoomOpts;
}

class AiTestScene implements Scene {
  readonly id = 'ai_test';
  constructor(
    private readonly host: SceneHost,
    private readonly arg: SceneArg,
  ) {}
  enter(): void {
    const w = this.host.w;
    beginScene(w, { downed: this.arg.opts.downed ?? 'auto', aiEnabled: true, combat: true, godmode: false, loadoutChange: false });
    w.enemyLevel = this.arg.opts.level ?? 1;
    w.difficultyId = this.arg.opts.difficulty ?? 'wanderer';
    w.ngPlus = !!this.arg.opts.ngPlus;
    loadRoom(w, this.arg.layout, false);
    w.setPhase('combat');
  }
  step(): void {
    /* nothing: the tests drive everything */
  }
}
registerScene('ai_test', (host, arg) => new AiTestScene(host, arg as SceneArg));

/** A sim whose players stand in the given room (test scene: AI on, no waves, no objectives). */
export function mkRoom(players: PlayerLoadout[], layout: RoomLayout, opts: RoomOpts = {}): GameSimImpl {
  const sim = new GameSimImpl({ seed: opts.seed ?? 4711, players, campaign: campaign(), loot: lootStub });
  (sim as unknown as { switchScene(kind: string, arg: unknown): void }).switchScene('ai_test', { layout, opts });
  return sim;
}

/** Open room without obstacles. */
export function openRoom(w = 40, h = 30): RoomLayout {
  return simpleRoom(w, h, 'fluesterwald', 'combat', { theme: 'test' });
}

/**
 * 34×22 room with obstacles: a wall splits it (passage at the bottom), a pit pool lies behind the passage and
 * three pillars stand in the eastern half.
 */
export function obstacleRoom(): RoomLayout {
  const l = simpleRoom(34, 22, 'fluesterwald', 'combat', { theme: 'test' });
  fillRect(l, 16, 1, 2, 14, Tile.Wall);
  fillRect(l, 20, 16, 3, 3, Tile.Pit);
  l.props.push({ def: 't_pillar', x: 23.5, y: 8.5, rot: 0, scale: 1, variant: 0, ent: 0 });
  l.props.push({ def: 't_pillar', x: 28.5, y: 4.5, rot: 0, scale: 1, variant: 0, ent: 0 });
  l.props.push({ def: 't_pillar', x: 27.5, y: 13.5, rot: 0, scale: 1, variant: 0, ent: 0 });
  l.spawns = [
    { x: 26, y: 6 },
    { x: 27, y: 6 },
  ];
  return l;
}

/** Circular arena (radius r) with the tags the Waldhüter arena provides: center, boss, rune1..rune4. */
export function circleArena(r = 15): RoomLayout {
  const size = r * 2 + 4;
  const l = simpleRoom(size, size, 'fluesterwald', 'boss', { theme: 'arena_test', fill: Tile.Wall });
  const c = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      if (dx * dx + dy * dy <= r * r) l.tiles[y * size + x] = Tile.Floor;
    }
  }
  l.tags.center = { x: c, y: c };
  l.tags.boss = { x: c, y: c - 4 };
  const rr = r * 0.55;
  l.tags.rune1 = { x: c - rr, y: c - rr };
  l.tags.rune2 = { x: c + rr, y: c - rr };
  l.tags.rune3 = { x: c + rr, y: c + rr };
  l.tags.rune4 = { x: c - rr, y: c + rr };
  l.spawns = [
    { x: c - 1.5, y: c + r - 3 },
    { x: c + 1.5, y: c + r - 3 },
  ];
  return l;
}

export function put(sim: GameSimImpl, player: number, x: number, y: number, facing = 0): Actor {
  const a = sim.world.players[player]!.actor;
  a.x = x;
  a.y = y;
  a.vx = a.vy = a.kx = a.ky = 0;
  a.facing = facing;
  sim.world.hash.rebuild(sim.world.actors);
  return a;
}

/** Make a player practically unkillable without godmode (damage events keep flowing). */
export function sturdy(sim: GameSimImpl, player: number, hp = 1e7): Actor {
  const a = sim.world.players[player]!.actor;
  a.base.add[S.maxHp] = hp;
  a.base.add[S.dodge] = 0;
  a.base.add[S.hpRegen] = 0;
  refreshStats(a);
  a.hp = a.maxHp;
  return a;
}

export function spawn(w: World, id: string, x: number, y: number, opts?: SpawnOpts): Actor {
  const e = spawnEnemy(w, id, x, y, { spawnDelay: 0, ...opts });
  if (!e) throw new Error(`unknown enemy ${id}`);
  w.hash.rebuild(w.actors);
  return e;
}

/** A passive, brainless, immortal probe on the players' team (hit by enemy attacks like a player). */
export function probe(w: World, x: number, y: number): Actor {
  const e = spawnEnemy(w, 'core_dummy', x, y, { passive: true, noAi: true, spawnDelay: 0, how: 'instant' });
  if (!e) throw new Error('core_dummy missing');
  e.team = TEAM_PLAYER;
  e.immortal = true;
  e.x = x;
  e.y = y;
  e.radius = 0.4;
  w.hash.rebuild(w.actors);
  return e;
}

/** Walk a player towards a point with the given stick strength; returns true when it arrived. */
export function walkTo(sim: GameSimImpl, player: number, x: number, y: number, stick = 1, buttons = 0): boolean {
  const a = sim.world.players[player]!.actor;
  const dx = x - a.x;
  const dy = y - a.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.25) {
    setInput(sim, player, 0, 0, buttons);
    return true;
  }
  setInput(sim, player, (dx / d) * stick, (dy / d) * stick, buttons);
  return false;
}

// ── test enemy definitions ───────────────────────────────────────────────────────────────────────────────────

export function attack(id: string, pattern: string, over: Partial<EnemyAttackDef> = {}): EnemyAttackDef {
  return { id, pattern, cooldown: 2, range: [0, 2], windup: 0.5, recover: 0.4, dmg: 1, dtype: 'physical', params: {}, anim: 'attack1', ...over };
}

export function enemy(id: string, archetype: string, attacks: EnemyAttackDef[], over: Partial<EnemyDef> = {}): EnemyDef {
  const def: EnemyDef = {
    id,
    name: id,
    region: 'any',
    category: 'melee',
    desc: '',
    weakness: '',
    model: id,
    scale: 1,
    radius: 0.45,
    hp: 80,
    damage: 10,
    speed: 4,
    armor: 0,
    xp: 5,
    threat: 1,
    ai: { archetype: archetype as EnemyDef['ai']['archetype'] },
    attacks,
    ...over,
  };
  if (!DB.enemies.has(id)) DB.enemies.add(def);
  return DB.enemies.get(id) as EnemyDef;
}

export function bossDef(def: BossDef): BossDef {
  if (!DB.enemies.has(def.id)) DB.enemies.add(def);
  return DB.enemies.get(def.id) as BossDef;
}

// ── telegraph / damage recording ─────────────────────────────────────────────────────────────────────────────

export interface TeleRec {
  id: number;
  shape: TelegraphShape;
  x: number;
  y: number;
  dir: number;
  dur: number;
  t: number;
  follow: number;
  hostile: boolean;
  style: string;
  /** Sim time of the telegraphEnd event (Infinity while running). */
  end: number;
}
export interface DamageRec {
  t: number;
  target: number;
  source: number;
  amount: number;
  x: number;
  y: number;
  dot: boolean;
  /** Inside a living hostile zone at that moment (its ticks need no telegraph, the zone is visible). */
  inZone: boolean;
}

/** Is the point (with padding) inside the telegraph shape anchored at (ox, oy)? */
export function shapeContains(shape: TelegraphShape, ox: number, oy: number, dir: number, px: number, py: number, pad: number): boolean {
  const dx = px - ox;
  const dy = py - oy;
  const d = Math.sqrt(dx * dx + dy * dy);
  switch (shape.k) {
    case 'circle':
      return d <= shape.r + pad;
    case 'ring':
      return d <= shape.r + pad && d >= shape.inner - pad;
    case 'cone': {
      if (d > shape.r + pad) return false;
      if (d < pad + 0.05) return true;
      let rel = Math.atan2(dy, dx) - dir;
      rel = Math.abs(((rel + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      return rel <= shape.half + Math.asin(Math.min(1, pad / d));
    }
    case 'rect': {
      const c = Math.cos(dir);
      const s = Math.sin(dir);
      const along = dx * c + dy * s;
      const lat = -dx * s + dy * c;
      return along >= -pad && along <= shape.len + pad && Math.abs(lat) <= shape.width / 2 + pad;
    }
  }
  return false;
}

/** Collects telegraph and damage events over time (call `feed` after every step). */
export class Recorder {
  readonly teles: TeleRec[] = [];
  readonly damage: DamageRec[] = [];
  readonly events: SimEvent[] = [];
  private readonly buf: SimEvent[] = [];
  constructor(private readonly sim: GameSimImpl) {}

  feed(): void {
    this.buf.length = 0;
    this.sim.drainEvents(this.buf);
    const t = this.sim.time;
    for (const ev of this.buf) {
      this.events.push(ev);
      if (ev.t === 'telegraph') this.teles.push({ id: ev.id, shape: ev.shape, x: ev.x, y: ev.y, dir: ev.dir, dur: ev.dur, t, follow: ev.follow ?? 0, hostile: ev.hostile, style: ev.style ?? 'danger', end: Infinity });
      else if (ev.t === 'telegraphEnd') {
        for (let i = this.teles.length - 1; i >= 0; i--) {
          if (this.teles[i].id !== ev.id) continue;
          this.teles[i].end = t;
          break;
        }
      }      else if (ev.t === 'damage') this.damage.push({ t, target: ev.target, source: ev.source, amount: ev.amount, x: ev.x, y: ev.y, dot: !!ev.dot, inZone: this.sim.world.zones.some((z) => z.active && z.team === TEAM_ENEMY && Math.hypot(z.x - ev.x, z.y - ev.y) <= z.radius + 0.6) });
    }
  }
  run(seconds: number, each?: () => void): void {
    const n = Math.round(seconds * 60);
    for (let i = 0; i < n; i++) {
      if (each) each();
      this.sim.step();
      this.feed();
    }
  }
  /**
   * Was the damage announced? True if a hostile telegraph that started at least `lead` seconds earlier (and has
   * not been over for more than `grace` seconds — projectiles keep flying after their lane fades) contains the
   * victim's position. Follow telegraphs are also tested at the follower's current position.
   */
  announced(d: DamageRec, pad: number, lead = 0.2, grace = 3): boolean {
    const w = this.sim.world;
    for (const tl of this.teles) {
      if (!tl.hostile || tl.t > d.t - lead || d.t > tl.t + tl.dur + grace) continue;
      if (shapeContains(tl.shape, tl.x, tl.y, tl.dir, d.x, d.y, pad)) return true;
      if (tl.follow) {
        const f = w.getActor(tl.follow);
        if (f && shapeContains(tl.shape, f.x, f.y, tl.dir, d.x, d.y, pad)) return true;
      }
    }
    return false;
  }
}
