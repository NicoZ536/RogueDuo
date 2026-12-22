/**
 * Deterministic stress scene for performance measurements: `load × 10` enemies chase moving bait targets and
 * attack them, while volleys of projectiles and short-lived zones are spawned periodically. Needs no player
 * (present players are parked in god mode). The same load + seed always produces the same simulation.
 */
import { DB } from '../../data/registry';
import { spawnProjectile } from '../abilities/projectiles';
import { spawnZone } from '../abilities/zones';
import { HF } from '../combat/flags';
import { TEAM_ENEMY, TEAM_PLAYER, type Actor } from '../core/entities';
import { S } from '../core/stats';
import type { World } from '../core/world';
import { spawnEnemy } from '../enemies/spawn';
import { simpleRoom } from '../world/grid';
import { beginScene, loadRoom, resetPlayersForRun } from './common';
import { registerScene, type Scene, type SceneHost } from './scene';

export const BENCH_ENEMIES = ['core_husk', 'core_spitter'] as const;
const BAIT_COUNT = 4;

export class BenchmarkScene implements Scene {
  readonly id = 'benchmark';
  private readonly w: World;
  private readonly bait: Actor[] = [];
  private volleyT = 0;
  private zoneT = 0;
  private respawnT = 0;
  private target = 0;

  constructor(
    host: SceneHost,
    private readonly load: number,
  ) {
    this.w = host.w;
  }

  enter(): void {
    const w = this.w;
    beginScene(w, { downed: 'auto', aiEnabled: true, combat: true, godmode: true, loadoutChange: false });
    const layout = simpleRoom(44, 30, 'benchmark', 'combat', { theme: 'benchmark' });
    loadRoom(w, layout, false);
    resetPlayersForRun(w, true);
    this.bait.length = 0;
    for (let i = 0; i < BAIT_COUNT; i++) {
      const b = spawnEnemy(w, 'core_dummy', 22, 15, { passive: true, noAi: true, spawnDelay: 0, how: 'instant' });
      if (!b) break;
      b.team = TEAM_PLAYER; // enemies hunt the bait
      b.immortal = true;
      this.bait.push(b);
    }
    this.target = Math.max(1, Math.round(this.load * 10));
    for (let i = 0; i < this.target; i++) this.spawnOne(i);
    w.setObjective(`Benchmark ×${this.load}`);
    w.setPhase('combat');
  }

  private spawnOne(i: number): void {
    const w = this.w;
    const x = 3 + w.rng.spawn.next() * (w.layout.w - 6);
    const y = 3 + w.rng.spawn.next() * (w.layout.h - 6);
    spawnEnemy(w, BENCH_ENEMIES[i % 3 === 2 ? 1 : 0], x, y, { spawnDelay: 0.2 });
  }

  step(dt: number): void {
    const w = this.w;
    // bait walks on Lissajous paths through the room
    for (let i = 0; i < this.bait.length; i++) {
      const b = this.bait[i];
      const t = w.time * (0.35 + i * 0.07) + i * 1.7;
      b.x = w.layout.w / 2 + Math.cos(t) * (w.layout.w / 2 - 6);
      b.y = w.layout.h / 2 + Math.sin(t * 1.3) * (w.layout.h / 2 - 5);
      b.hp = b.maxHp;
    }
    this.volleyT -= dt;
    if (this.volleyT <= 0) {
      this.volleyT = 0.5;
      const def = DB.projectiles.find('enemy_bolt');
      if (def) {
        const ox = 4 + w.rng.misc.next() * (w.layout.w - 8);
        const oy = 4 + w.rng.misc.next() * (w.layout.h - 8);
        const n = 8;
        const base = w.rng.misc.next() * Math.PI * 2;
        for (let i = 0; i < n; i++) {
          const p = spawnProjectile(w, def, null, ox, oy, base + (i / n) * Math.PI * 2, 5, 'shadow');
          p.team = TEAM_ENEMY;
          p.hf = HF.Ranged;
        }
      }
    }
    this.zoneT -= dt;
    if (this.zoneT <= 0) {
      this.zoneT = 1.5;
      const def = DB.zones.find('fire_field');
      if (def) {
        const z = spawnZone(w, def, null, 4 + w.rng.misc.next() * (w.layout.w - 8), 4 + w.rng.misc.next() * (w.layout.h - 8), 3, 4);
        z.team = TEAM_ENEMY;
        z.amount = 3;
        z.dtype = 'fire';
        z.hf = HF.Aoe | HF.Proc;
      }
    }
    // keep the population constant
    this.respawnT -= dt;
    if (this.respawnT <= 0) {
      this.respawnT = 0.5;
      for (let i = w.enemiesAlive; i < this.target; i++) this.spawnOne(i);
    }
    // enemies never die of old age here, but bait attackers should not kill each other's stats
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (p && p.actor.hp < p.actor.stats[S.maxHp]) p.actor.hp = p.actor.stats[S.maxHp];
    }
  }
}

registerScene('benchmark', (host, arg) => new BenchmarkScene(host, typeof arg === 'number' && arg > 0 ? arg : 6));
