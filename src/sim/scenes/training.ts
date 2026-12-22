/**
 * Training hall: 26×18 room with target dummies and a live dps meter (RunState.training).
 * Commands ({ c: 'training', action, arg }):
 *   spawn <enemyId> | dummy   spawn an enemy (AI as toggled) or another dummy; `affixes` makes a regular enemy an elite
 *   clear                     remove all enemies
 *   reset                     clear, restore the default dummies, reset meters / cooldowns / hp
 *   toggleAi                  enemy brains on / off
 *   godmode                   players take no damage on / off
 * Kills in here report no progress (combat/damage.ts reportKill): summoned elites and bosses would fill every bounty.
 */
import { DB } from '../../data/registry';
import type { EliteAffixDef, EnemyDef } from '../../data/types';
import { affixesCompatible } from '../ai';
import type { PlayerCommand } from '../api';
import { TEAM_ENEMY, type Actor } from '../core/entities';
import type { World } from '../core/world';
import { spawnEnemy } from '../enemies/spawn';
import { spawnInteractable } from '../interact';
import { resetPlayerForRun } from '../players/player';
import { buildTrainingLayout } from '../world/training_layout';
import { beginScene, loadRoom } from './common';
import { registerScene, type Scene, type SceneHost } from './scene';

export const TRAINING_DUMMY = 'core_dummy';
const DUMMY_SPOTS: readonly (readonly [number, number])[] = [
  [13, 5],
  [9, 6.5],
  [17, 6.5],
];
const WINDOW = 5;

/**
 * Affixes a summoned enemy gets: known ones, each once, no forbidden pair, never more than the hardest difficulty
 * puts on an elite. The list comes from a client. Wardens and bosses carry none, as in the expeditions.
 */
function eliteAffixes(def: EnemyDef, wanted: unknown): string[] | undefined {
  if (!Array.isArray(wanted) || def.category === 'miniboss' || def.category === 'boss') return undefined;
  let max = 1;
  for (const d of DB.difficulties.all()) max = Math.max(max, d.eliteAffixes[1]);
  const out: EliteAffixDef[] = [];
  for (const id of wanted) {
    const affix = typeof id === 'string' ? DB.eliteAffixes.find(id) : undefined;
    if (affix && out.length < max && out.every((o) => affixesCompatible(o, affix))) out.push(affix);
  }
  return out.length > 0 ? out.map((a) => a.id) : undefined;
}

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
    const layout = buildTrainingLayout();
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
    w.damageHook = (src, tgt, amount) => {
      if (!src || src.ownerPlayer < 0 || tgt.team !== TEAM_ENEMY) return;
      this.total += amount;
      this.buckets[this.bucketIdx] += amount;
      if (this.firstHit < 0) this.firstHit = w.time;
      this.lastHit = w.time;
    };
  }

  leave(): void {
    this.w.damageHook = null;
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
        else {
          const def = DB.enemies.find(id);
          if (def) spawnEnemy(w, id, x, y, { level: p ? p.loadout.level : 1, affixes: eliteAffixes(def, cmd.affixes) });
        }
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
