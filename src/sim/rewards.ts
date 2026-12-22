/**
 * Reward helpers: where the stats `xpGain`, `goldFind` and `magicFind` enter grants and loot rolls.
 *
 * Binding rules (docs/SIM_GUIDE.md "Verbindliche Semantik"):
 *  - xp:   every player receives `base × (1 + own xpGain)` — one grant per player (`grantXp`).
 *  - gold: gold picked up from the ground uses the collector's goldFind and goes to both (interact.ts); gold from
 *          chests / events / run end uses each receiver's own goldFind (`grantGold`).
 *  - loot: an item rolled for a player uses that player's current `magicFind` stat (buffs included) and the
 *          quality of the run (`lootQualityOf`: 1 = neutral, the difficulty's bonus and the risk of the active
 *          modifiers raise it); `difficulty` is the 0-based DifficultyDef.order (`lootRollOptions`). `minDifficulty`
 *          in content compares against that order.
 * Stats are read from the actor (live values incl. buffs / boons), never from the loadout.
 */
import { DB } from '../data/registry';
import type { DifficultyDef } from '../data/types';
import type { Rarity } from '../shared/ids';
import type { LootRollOptions, SimEvent } from './api';
import { S } from './core/stats';
import type { World } from './core/world';

type GrantSource = Extract<SimEvent, { t: 'grant' }>['source'];

function stat(w: World, player: number, index: number): number {
  const p = w.players[player];
  if (!p) return 0;
  const v = p.actor.stats[index];
  return v > -1 ? v : -1;
}

/** XP a player receives for `base` xp (rounded). */
export function xpFor(w: World, player: number, base: number): number {
  return Math.round(base * (1 + stat(w, player, S.xpGain)));
}

/** Gold a player receives for `base` gold (rounded). */
export function goldFor(w: World, player: number, base: number): number {
  return Math.round(base * (1 + stat(w, player, S.goldFind)));
}

/** Current magic find of a player (0 for an empty slot). */
export function magicFindOf(w: World, player: number): number {
  return stat(w, player, S.magicFind);
}

/** Emit one xp grant per present player, each scaled by the receiver's xpGain. Returns the unscaled base. */
export function grantXp(w: World, base: number, source: GrantSource): number {
  if (!(base > 0)) return 0;
  for (let i = 0; i < 2; i++) {
    if (!w.players[i]) continue;
    w.emit({ t: 'grant', gid: w.nextGrantId(), player: i, xp: xpFor(w, i, base), source });
  }
  return base;
}

/** Emit one gold grant per present player, each scaled by the receiver's goldFind; counts the base for the summary. */
export function grantGold(w: World, base: number, source: GrantSource): number {
  if (!(base > 0)) return 0;
  w.counters.gold += Math.round(base);
  for (let i = 0; i < 2; i++) {
    if (!w.players[i]) continue;
    w.emit({ t: 'grant', gid: w.nextGrantId(), player: i, gold: goldFor(w, i, base), source });
  }
  return base;
}

/** Σ risk of the active modifiers, curses picked up on the way included. */
export function modifierRisk(w: World): number {
  let sum = 0;
  for (let i = 0; i < w.modifiers.length; i++) sum += w.modifiers[i].def.risk;
  return sum;
}

/**
 * Loot quality multiplier: (1 + difficulty bonus) × (1 + modifier risk) — the value the portal shows as "Beute".
 * `DifficultyDef.lootQuality` is the bonus alone (Wanderer 0, Veteran 0.25 …).
 */
export function lootQualityOf(diff: DifficultyDef | null | undefined, risk: number): number {
  return (1 + Math.max(0, diff ? diff.lootQuality : 0)) * (1 + Math.max(0, risk));
}

/**
 * Options for `LootService.rollItem` for an item rolled for `player`: class, the player's magic find, the
 * run's loot quality, the difficulty's order, New Game Plus. Extend the result with kind / minRarity / unique / boss.
 */
export function lootRollOptions(w: World, player: number, ilvl: number, rarityWeights: Partial<Record<Rarity, number>>): LootRollOptions {
  const p = w.players[player];
  const diff = DB.difficulties.find(w.difficultyId);
  return {
    classId: p ? p.loadout.classId : DB.classes.all()[0].id,
    ilvl,
    rarityWeights,
    magicFind: magicFindOf(w, player),
    lootQuality: lootQualityOf(diff, modifierRisk(w)),
    difficulty: diff ? diff.order : 0,
    ngPlus: w.ngPlus,
  };
}
