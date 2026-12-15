/**
 * BasicArenaScene — the default 'expedition' scene until the world agent registers the real one:
 * one 30×20 room, three waves of simple enemies, then RunState.phase 'results' with a RunSummary.
 * Implements the full run frame: expedition RunState, co-op downed rules with revive tokens, failure when
 * all players are down, 'runEnd' event, and the return to the hub ('toHub') once the players are ready.
 */
import { DB } from '../../data/registry';
import type { EnemyDef } from '../../data/types';
import type { ExpeditionSetup, PlayerCommand } from '../api';
import { TE, fireTriggersAll } from '../combat/triggers';
import type { Actor } from '../core/entities';
import type { World } from '../core/world';
import { START_REVIVE_TOKENS } from '../coop/revive';
import { getAttackPattern, hasAiArchetype } from '../enemies/ai';
import { spawnEnemy } from '../enemies/spawn';
import { fillRect, randomFreeCell, simpleRoom } from '../world/grid';
import { Tile } from '../api';
import { basicDrops, beginScene, buildSummary, loadRoom, resetPlayersForRun, rewardMultiplier, setModifiers } from './common';
import { registerScene, type Scene, type SceneHost } from './scene';

export const ARENA_WAVES = 3;
export const ARENA_FALLBACK_ENEMIES = ['core_husk', 'core_spitter'] as const;
const INTRO_TIME = 1.5;
const WAVE_PAUSE = 1.5;

/** Enemy ids of a region that the current engine can run (archetype and all attack patterns registered). */
export function runnableRegionEnemies(regionId: string): string[] {
  const region = DB.regions.find(regionId);
  const out: string[] = [];
  if (!region) return out;
  for (const e of region.enemies) {
    const def = DB.enemies.find(e.id) as EnemyDef | undefined;
    if (!def || def.category === 'boss' || def.category === 'miniboss') continue;
    if (!hasAiArchetype(def.ai.archetype)) continue;
    if (!def.attacks.every((a) => !!getAttackPattern(a.pattern))) continue;
    out.push(def.id);
  }
  return out;
}

export class BasicArenaScene implements Scene {
  readonly id = 'expedition';
  private readonly w: World;
  private pool: string[] = [];
  private wave = 0;
  private timer = 0;
  private waiting = false;
  private done = false;
  private readonly abandon: [boolean, boolean] = [false, false];

  constructor(
    private readonly host: SceneHost,
    private readonly setup: ExpeditionSetup,
  ) {
    this.w = host.w;
  }

  enter(): void {
    const w = this.w;
    const setup = this.setup;
    beginScene(w, { downed: 'coop', aiEnabled: true, combat: true, loadoutChange: false });
    w.rng.spawn = w.rng.spawn.fork(setup.seed);
    w.difficultyId = setup.difficulty;
    w.ngPlus = setup.ngPlus;
    const region = DB.regions.find(setup.regionId);
    const story = region?.expeditions.find((e) => e.id === setup.expeditionId);
    let level = story ? story.enemyLevel : region ? region.levels[0] : 0;
    if (!level) {
      let sum = 0;
      let n = 0;
      for (let i = 0; i < 2; i++) {
        const p = w.players[i];
        if (p) {
          sum += p.loadout.level;
          n++;
        }
      }
      level = n > 0 ? Math.round(sum / n) : 1;
    }
    w.enemyLevel = level;
    w.reviveTokens = START_REVIVE_TOKENS;
    resetPlayersForRun(w, true);
    setModifiers(w, setup.modifiers);
    resetPlayersForRun(w, false);
    w.run.expedition = {
      setup,
      name: story ? story.name : 'Arena der Prüfung',
      map: { nodes: [{ id: 0, layer: 0, lane: 0, type: 'combat', next: [] }], current: 0, visited: [0], choices: [] },
      roomIndex: 0,
      roomType: 'combat',
      time: 0,
      shards: 0,
      keys: 0,
      rewardMul: rewardMultiplier(setup.modifiers),
      modifiers: w.modifiers.map((m) => m.def.id),
    };
    const layout = simpleRoom(30, 20, setup.regionId, 'combat', { theme: 'arena', seed: setup.seed });
    // four pillars for cover
    for (const [x, y] of [
      [8, 6],
      [21, 6],
      [8, 13],
      [21, 13],
    ]) fillRect(layout, x, y, 1, 1, Tile.Wall);
    layout.spawns = [
      { x: 14.1, y: 15.5 },
      { x: 15.9, y: 15.5 },
    ];
    loadRoom(w, layout);
    this.pool = runnableRegionEnemies(setup.regionId);
    if (this.pool.length === 0) this.pool = ARENA_FALLBACK_ENEMIES.filter((id) => DB.enemies.has(id));
    this.wave = 0;
    this.timer = INTRO_TIME;
    this.waiting = true;
    this.done = false;
    w.counters.rooms = 1;
    w.setPhase('intro');
    w.setObjective('Besiegt alle Gegner');
    w.setWave(0, ARENA_WAVES);
    w.emit({ t: 'announce', text: w.run.expedition.name, style: 'region' });
    w.emit({ t: 'progress', ev: { p: 'room', roomType: 'combat', region: setup.regionId } });
  }

  private spawnWave(): void {
    const w = this.w;
    this.wave++;
    w.setPhase('combat');
    w.setWave(this.wave, ARENA_WAVES);
    const players = Math.max(1, w.playerCount());
    const count = 3 + this.wave * 2 + (players > 1 ? 2 : 0);
    const avoid: { x: number; y: number; r: number }[] = [];
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (p) avoid.push({ x: p.actor.x, y: p.actor.y, r: 6 });
    }
    for (let i = 0; i < count; i++) {
      const id = this.pool[(i + this.wave) % this.pool.length];
      if (!id) break;
      const spot = randomFreeCell(w.layout, w.rng.spawn, { margin: 2, clearance: 0.8, avoid }) ?? { x: 15, y: 4 };
      spawnEnemy(w, id, spot.x, spot.y, { elite: this.wave === ARENA_WAVES && i === 0, how: 'portal', spawnDelay: 0.7 });
    }
  }

  step(dt: number): void {
    const w = this.w;
    const ex = w.run.expedition;
    if (!ex || this.done) return;
    ex.time += dt;
    if (this.waiting) {
      this.timer -= dt;
      if (this.timer > 0) return;
      this.waiting = false;
      if (this.wave < ARENA_WAVES) this.spawnWave();
      else this.finish(true);
      return;
    }
    if (w.run.phase === 'combat' && w.enemiesAlive === 0) {
      this.waiting = true;
      this.timer = WAVE_PAUSE;
      if (this.wave >= ARENA_WAVES) {
        w.setPhase('cleared');
        w.emit({ t: 'roomClear', roomId: w.layout.roomId });
        fireTriggersAll(w, TE.onRoomClear);
      }
    }
  }

  private finish(success: boolean): void {
    const w = this.w;
    const ex = w.run.expedition;
    if (this.done || !ex) return;
    this.done = true;
    const diff = DB.difficulties.find(this.setup.difficulty);
    const mul = ex.rewardMul;
    w.counters.xp = Math.round(w.counters.xp * mul * (success ? 1 : 0.5));
    w.counters.soulShards = Math.round(ex.shards * (success ? 1 : 0.5));
    const summary = buildSummary(w, this.setup, success, ex.time);
    w.rules.combat = false;
    w.rules.loadoutChange = true;
    w.run.ready[0] = w.run.ready[1] = false;
    w.setSummary(summary);
    w.setPhase(success ? 'results' : 'failed');
    w.setObjective(success ? 'Expedition abgeschlossen' : 'Expedition gescheitert');
    let downs = 0;
    for (const p of summary.players) downs += p.downs;
    w.emit({ t: 'grant', gid: w.nextGrantId(), player: -1, xp: summary.xp, soulShards: summary.soulShards, source: 'run_end' });
    w.emit({
      t: 'progress',
      ev: {
        p: 'expedition',
        region: this.setup.regionId,
        expedition: this.setup.expeditionId,
        difficulty: diff ? diff.order : 0,
        modifiers: ex.modifiers.length,
        downs,
        minutes: ex.time / 60,
        success,
        ngPlus: this.setup.ngPlus,
      },
    });
    w.emit({ t: 'announce', text: success ? 'Sieg' : 'Gescheitert', style: success ? 'success' : 'warning' });
    w.emit({ t: 'runEnd', summary });
  }

  onActorDeath(a: Actor): void {
    if (a.enemyDef && !a.passive) basicDrops(this.w, a);
  }

  onAllDown(): void {
    this.finish(false);
  }

  command(player: number, cmd: PlayerCommand): boolean {
    const w = this.w;
    if (cmd.c === 'ready') {
      if (!this.done) return true;
      w.run.ready[player] = cmd.ready;
      w.touchRun();
      let all = true;
      for (let i = 0; i < 2; i++) {
        const p = w.players[i];
        if (p && p.connected && !w.run.ready[i]) all = false;
      }
      if (all) {
        w.emit({ t: 'toHub' });
        this.host.enterHub();
      }
      return true;
    }
    if (cmd.c === 'abandon') {
      this.abandon[player] = true;
      let all = true;
      for (let i = 0; i < 2; i++) {
        const p = w.players[i];
        if (p && p.connected && !this.abandon[i]) all = false;
      }
      if (all) {
        if (!this.done) this.finish(false);
        w.emit({ t: 'toHub' });
        this.host.enterHub();
      }
      return true;
    }
    return false;
  }

  onPlayerJoined(): void {
    // a (re)joining partner switches the downed rules back to co-op automatically (isSolo checks connections)
  }
}

registerScene('expedition', (host, arg) => new BasicArenaScene(host, arg as ExpeditionSetup));
