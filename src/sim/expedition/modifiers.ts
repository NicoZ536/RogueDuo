/**
 * Scripts of the shared expedition modifiers (src/data/content/world/shared/modifiers.ts) and the helpers the
 * ExpeditionScene uses to read scene-level modifier parameters.
 *
 * Scene-read parameters (looked up by script id over all active modifiers):
 *   mod_elite_rate     eliteChanceMul (×), extraElites (+), extraAffixes (+)
 *   mod_budget         budgetMul (×)
 *   mod_no_orbs        (presence) no health orbs from loot tables
 *   mod_cursed_chests  (presence) every chest triggers an ambush and uses the rich table
 *   mod_prices         priceMul (×)
 *   mod_boss_guards    guards (+ elite guards next to wardens / bosses), bossHpMul (×)
 *   mod_revenant       chance, hpMul — a slain regular enemy rises again once as an elite
 *   mod_boss_gate      levels — wardens and bosses use the attacks (`minDifficulty`) of that many of their next steps,
 *                      a step being a higher difficulty on which they have something new (read by enemies/ai.aiAttackAllowed); attackSpeed (+) for the pace of their attacks
 * Scripts with behaviour of their own: mod_death_explosion, mod_darkness, mod_random_strikes, mod_enrage_timer,
 * mod_fewer_sparks, mod_soul_burn.
 */
import { DB } from '../../data/registry';
import type { StatMod } from '../../data/types';
import { EntKind } from '../api';
import { addBuff } from '../combat/buffs';
import { dealDamage, PROP_HIT } from '../combat/damage';
import { HF } from '../combat/flags';
import { TEAM_ENEMY, TEAM_PLAYER, type Actor, type Delayed } from '../core/entities';
import { DTYPE_INDEX } from '../core/stats';
import type { World } from '../core/world';
import { registerModifierScript } from '../enemies/modifiers';
import { enemyDmgLevelMul } from '../enemies/scaling';
import { getHazardScript, type HazardRuntime } from '../world/hazards';
import type { ExpeditionScene } from './scene';

/** First value of `param` among active modifiers with this script (or the fallback). */
export function modNumber(w: World, script: string, param: string, fallback: number): number {
  for (let i = 0; i < w.modifiers.length; i++) {
    const d = w.modifiers[i].def;
    if (d.script === script && d.params && d.params[param] !== undefined) return d.params[param];
  }
  return fallback;
}
/** Product of `param` over all active modifiers with this script (1 when none). */
export function modProduct(w: World, script: string, param: string): number {
  let v = 1;
  for (let i = 0; i < w.modifiers.length; i++) {
    const d = w.modifiers[i].def;
    if (d.script === script && d.params && d.params[param] !== undefined) v *= d.params[param];
  }
  return v;
}
/** Sum of `param` over all active modifiers with this script; a modifier without the param counts `presence`. */
export function modSum(w: World, script: string, param: string, presence: number): number {
  let v = 0;
  for (let i = 0; i < w.modifiers.length; i++) {
    const d = w.modifiers[i].def;
    if (d.script !== script) continue;
    v += d.params && d.params[param] !== undefined ? d.params[param] : presence;
  }
  return v;
}
export function modActive(w: World, script: string): boolean {
  for (let i = 0; i < w.modifiers.length; i++) if (w.modifiers[i].def.script === script) return true;
  return false;
}

// presence / parameter-only scripts (registered so that every referenced script id resolves)
for (const id of ['mod_elite_rate', 'mod_budget', 'mod_no_orbs', 'mod_cursed_chests', 'mod_prices', 'mod_boss_guards', 'mod_revenant', 'mod_death_explosion']) registerModifierScript(id, {});

registerModifierScript('mod_darkness', {
  onRoomStart(w) {
    // a room may be dark by itself: that is its mood, this is a rule (World.emit keeps both in the layout)
    if (w.layout.scene !== 'hub' && w.layout.limitedSight !== 1) w.emit({ t: 'env', change: 'darkness_100' });
  },
});

const gateStats = new Map<number, StatMod[]>();
registerModifierScript('mod_boss_gate', {
  onEnemySpawn(_w, def, e) {
    const pace = def.params?.attackSpeed ?? 0;
    if ((!e.boss && !e.miniboss) || pace === 0) return;
    let stats = gateStats.get(pace);
    if (!stats) gateStats.set(pace, (stats = [{ stat: 'attackSpeed', op: 'add', value: pace }]));
    addBuff(e, 'mod_boss_gate', def.name, def.icon, stats, 0, 1);
  },
});

registerModifierScript('mod_fewer_sparks', {
  onStart(w, def) {
    const n = def.params?.sparks ?? 1;
    w.reviveTokens = Math.max(0, w.reviveTokens - n);
    w.soloSparks = Math.max(0, w.soloSparks - n);
  },
});

// room-wide random strikes: a hazard runtime without a layout instance (the def is 'hz_mod_blitz')
registerModifierScript('mod_random_strikes', {
  onRoomStart(w) {
    const def = DB.hazards.find('hz_mod_blitz');
    const script = def ? getHazardScript(def.script) : undefined;
    if (!def || !script) return;
    const h: HazardRuntime = { inst: { id: 9000, def: def.id, shape: 'circle', x: w.layout.w / 2, y: w.layout.h / 2, r: 0 }, def, script, t: 0, state: 0, acc: 0, n: new Float64Array(4) };
    w.hazards.push(h);
    if (script.init) script.init(w, h);
  },
});

const enrageStats = new Map<number, StatMod[]>();
registerModifierScript('mod_enrage_timer', {
  onRoomStart(w) {
    timers.set(w, 0);
  },
  tick(w, def, dt) {
    if (w.run.phase !== 'combat' || w.enemiesAlive === 0) {
      if (w.enemiesAlive === 0) timers.set(w, 0);
      return;
    }
    const before = timers.get(w) ?? 0;
    const limit = def.params?.time ?? 45;
    const t = before + dt;
    timers.set(w, t);
    if (t < limit) return;
    // from now on every living enemy is enraged (re-applied each second so late spawns join in)
    if (Math.floor(t) === Math.floor(before) && before >= limit) return;
    if (before < limit) w.emit({ t: 'announce', text: 'Raserei', sub: 'Die Zeit ist abgelaufen', style: 'warning' });
    const dmg = def.params?.dmgBonus ?? 0.5;
    let stats = enrageStats.get(dmg);
    if (!stats) {
      stats = [
        { stat: 'power', op: 'more', value: dmg },
        { stat: 'moveSpeed', op: 'more', value: def.params?.speedBonus ?? 0.25 },
      ];
      enrageStats.set(dmg, stats);
    }
    for (let i = 0; i < w.actors.length; i++) {
      const a = w.actors[i];
      if (a.alive && a.team === TEAM_ENEMY && a.kind === EntKind.Enemy) addBuff(a, 'mod_enrage', 'Raserei', 'rage:blood', stats, 2.5, 1);
    }
  },
});
const timers = new WeakMap<World, number>();

registerModifierScript('mod_soul_burn', {
  tick(w, def, dt) {
    if (w.run.phase !== 'combat' || w.enemiesAlive === 0) return;
    const pct = def.params?.pctPerSec ?? 0.01;
    const floor = def.params?.floorPct ?? 0.1;
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (!p || !p.up) continue;
      const a = p.actor;
      const min = a.maxHp * floor;
      if (a.hp > min) a.hp = Math.max(min, a.hp - a.maxHp * pct * dt);
    }
  },
});

function explode(w: World, d: Delayed): void {
  w.vfx('explosion_shadow', d.x, d.y, undefined, d.radius);
  const out: Actor[] = scratch;
  const n = w.queryTargets(d.x, d.y, d.radius, TEAM_PLAYER, out);
  for (let i = 0; i < n; i++) dealDamage(w, null, out[i], d.amount, DTYPE_INDEX.shadow, HF.Proc | HF.NoReact | HF.Aoe, null, null);
}
const scratch: Actor[] = [];

/** Scene hook: modifier reactions to a slain enemy (death explosions, revenants). */
export function onEnemyKilled(s: ExpeditionScene, a: Actor): void {
  const w = s.w;
  if (w.modifiers.length === 0 || !a.enemyDef) return;
  if (modActive(w, 'mod_death_explosion') && !a.boss) {
    const radius = modNumber(w, 'mod_death_explosion', 'radius', 2.4);
    const delay = modNumber(w, 'mod_death_explosion', 'delay', 0.9);
    const d = w.schedule(delay, explode);
    d.x = a.x;
    d.y = a.y;
    d.radius = radius;
    d.amount = modNumber(w, 'mod_death_explosion', 'dmg', 1.2) * PROP_HIT * enemyDmgLevelMul(w.enemyLevel);
    w.telegraph({ k: 'circle', r: radius }, a.x, a.y, 0, delay, true, undefined, 'danger');
  }
  if (modActive(w, 'mod_revenant') && !a.elite && !a.boss && !a.miniboss && a.spawnedBy === 0 && w.rng.spawn.next() < modNumber(w, 'mod_revenant', 'chance', 0.15)) {
    // rises once: revenants are elites, which never rise again
    s.enc.spawn(a.enemyDef.id, { x: a.x, y: a.y }, { elite: true, level: s.level, hpMul: modNumber(w, 'mod_revenant', 'hpMul', 0.6), how: 'burrow', spawnDelay: 0.6 }, 0.6);
  }
}
