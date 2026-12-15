/**
 * Training hall: 26×18 room with target dummies and a live dps meter (RunState.training).
 * Commands ({ c: 'training', action, arg }):
 *   spawn <enemyId> | dummy   spawn an enemy (AI as toggled) or another dummy
 *   clear                     remove all enemies
 *   reset                     clear, restore the default dummies, reset meters / cooldowns / hp
 *   toggleAi                  enemy brains on / off
 *   godmode                   players take no damage on / off
 */
import { DB } from '../../data/registry';
import { Tile, type PlayerCommand } from '../api';
import { setDamageHook } from '../combat/damage';
import { TEAM_ENEMY, type Actor } from '../core/entities';
import type { World } from '../core/world';
import { spawnEnemy } from '../enemies/spawn';
import { spawnInteractable } from '../interact';
import { resetPlayerForRun } from '../players/player';
import { fillRect, simpleRoom } from '../world/grid';
import { beginScene, loadRoom } from './common';
import { registerScene, type Scene, type SceneHost } from './scene';

export const TRAINING_DUMMY = 'core_dummy';
const DUMMY_SPOTS: readonly (readonly [number, number])[] = [
  [13, 5],
  [9, 6.5],
  [17, 6.5],
];
const WINDOW = 5;

export class TrainingScene implements Scene {
  readonly id = 'training';
  private readonly w: World;
  private total = 0;
  private firstHit = -1;
  private lastHit = -1;
  private readonly buckets = new Float64Array(WINDOW);
  private bucketIdx = 0;
  private bucketT = 0;

  constructor(host: SceneHost) {
    this.w = host.w;
  }

  enter(): void {
    const w = this.w;
    beginScene(w, { downed: 'auto', aiEnabled: true, combat: true, godmode: false, loadoutChange: true });
    const layout = simpleRoom(26, 18, 'training', 'start', { theme: 'training_hall' });
    // decorative floor strip and two pillars to test line of sight
    fillRect(layout, 3, 8, 20, 2, Tile.FloorAlt);
    fillRect(layout, 6, 11, 1, 1, Tile.Wall);
    fillRect(layout, 19, 11, 1, 1, Tile.Wall);
    layout.spawns = [
      { x: 12, y: 13.5 },
      { x: 14, y: 13.5 },
    ];
    layout.tags.dummies = { x: 13, y: 6 };
    loadRoom(w, layout);
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (p) resetPlayerForRun(w, p);
    }
    this.spawnDummies();
    spawnInteractable(w, 'training_console', 13, 15.5);
    w.run.training = { dps: 0, total: 0, time: 0, ai: true, god: false };
    w.setObjective('Trainingshalle');
    w.touchRun();
    setDamageHook((_w, src, tgt, amount) => {
      if (_w !== w || !src || src.ownerPlayer < 0 || tgt.team !== TEAM_ENEMY) return;
      this.total += amount;
      this.buckets[this.bucketIdx] += amount;
      if (this.firstHit < 0) this.firstHit = w.time;
      this.lastHit = w.time;
    });
  }

  leave(): void {
    setDamageHook(null);
    this.w.run.training = null;
    this.w.rules.godmode = false;
    for (let i = 0; i < 2; i++) {
      const p = this.w.players[i];
      if (p) p.actor.godmode = false;
    }
  }

  private spawnDummies(): void {
    for (const [x, y] of DUMMY_SPOTS) this.spawnDummy(x, y);
  }
  private spawnDummy(x: number, y: number): Actor | null {
    const e = spawnEnemy(this.w, TRAINING_DUMMY, x, y, { passive: true, noAi: true, spawnDelay: 0, how: 'instant' });
    if (e) {
      e.immortal = true;
      e.kbFactor = 0;
    }
    return e;
  }
  private resetMeter(): void {
    this.total = 0;
    this.firstHit = -1;
    this.lastHit = -1;
    this.buckets.fill(0);
  }

  step(dt: number): void {
    const w = this.w;
    const tr = w.run.training;
    if (!tr) return;
    // dummies recover when left alone
    for (let i = 0; i < w.actors.length; i++) {
      const a = w.actors[i];
      if (a.immortal && a.alive && a.hp < a.maxHp && w.time - a.lastDamagedT > 3) a.hp = a.maxHp;
    }
    this.bucketT += dt;
    if (this.bucketT >= 1) {
      this.bucketT -= 1;
      this.bucketIdx = (this.bucketIdx + 1) % WINDOW;
      this.buckets[this.bucketIdx] = 0;
      let sum = 0;
      for (let i = 0; i < WINDOW; i++) sum += this.buckets[i];
      const dps = Math.round(sum / (WINDOW - 1));
      const time = this.firstHit < 0 ? 0 : Math.round(this.lastHit - this.firstHit);
      const total = Math.round(this.total);
      if (tr.dps !== dps || tr.total !== total || tr.time !== time) {
        tr.dps = dps;
        tr.total = total;
        tr.time = time;
        w.touchRun();
      }
    }
  }

  command(player: number, cmd: PlayerCommand): boolean {
    if (cmd.c !== 'training') return false;
    const w = this.w;
    const tr = w.run.training;
    if (!tr) return true;
    switch (cmd.action) {
      case 'spawn': {
        const p = w.players[player] ?? w.players[0];
        const fx = p ? p.actor.x + Math.cos(p.actor.facing) * 5 : 13;
        const fy = p ? p.actor.y + Math.sin(p.actor.facing) * 5 : 6;
        const x = Math.min(w.layout.w - 2, Math.max(2, fx));
        const y = Math.min(w.layout.h - 2, Math.max(2, fy));
        const id = !cmd.arg || cmd.arg === 'dummy' ? TRAINING_DUMMY : cmd.arg;
        if (id === TRAINING_DUMMY) this.spawnDummy(x, y);
        else if (DB.enemies.has(id)) spawnEnemy(w, id, x, y, { level: p ? p.loadout.level : 1 });
        break;
      }
      case 'clear':
        this.clearEnemies();
        break;
      case 'reset':
        this.clearEnemies();
        for (const p of w.projectiles) p.active = false;
        for (const z of w.zones) z.active = false;
        for (const p of w.pickups) p.active = false;
        this.spawnDummies();
        this.resetMeter();
        tr.dps = tr.total = tr.time = 0;
        for (let i = 0; i < 2; i++) {
          const p = w.players[i];
          if (p) resetPlayerForRun(w, p);
        }
        w.addSoulEnergy(-1000);
        break;
      case 'toggleAi':
        w.rules.aiEnabled = !w.rules.aiEnabled;
        tr.ai = w.rules.aiEnabled;
        break;
      case 'godmode':
        w.rules.godmode = !w.rules.godmode;
        tr.god = w.rules.godmode;
        break;
    }
    w.touchRun();
    return true;
  }

  private clearEnemies(): void {
    const w = this.w;
    for (let i = w.actors.length - 1; i >= 0; i--) {
      const a = w.actors[i];
      if (a.team === TEAM_ENEMY) {
        if (a.ai && a.ai.teleId) w.telegraphEnd(a.ai.teleId);
        w.despawnActor(a);
      }
    }
    w.enemiesAlive = 0;
  }
}

registerScene('training', (host) => new TrainingScene(host));
