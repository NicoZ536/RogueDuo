/**
 * Run-level effects of the shared trees (character / permanent / co-op flags) and the query helpers the
 * expedition runtime needs. Everything here is called at well-defined moments, never per tick.
 *
 *  - `ensureRunInit(w)`         once per expedition: bonus revive tokens, start shards, map reveal range, shrine
 *                               rerolls, start boons. GameSim.startExpedition calls it after `scene.enter()`; an
 *                               expedition scene should call it itself right after it created `run.expedition`
 *                               and BEFORE loading the first room (then onRoomStart already sees the start boons).
 *  - shop / shrine / map / rest helpers: see docs/SIM_GUIDE.md "Für die Expeditions-Laufzeit".
 *
 * Numbers mirror PROGRESSION_FLAGS / COOP_ENGINE_FLAGS of the content modules (a test keeps them equal).
 */
import { DB } from '../../data/registry';
import type { BoonDef } from '../../data/types';
import type { Rarity } from '../../shared/ids';
import { healActor } from '../combat/damage';
import type { World } from '../core/world';
import { addBoon, type PlayerState } from '../players/player';
import { syncTeamState, teamFlagMax, teamFlagSum } from './teamflags';

/** Layers ahead of the current map node whose room types are visible without `map_reveal_layers_+1`. */
export const BASE_MAP_REVEAL_LAYERS = 2;
export const START_SHARDS_PER_FLAG = 25;
export const MERCHANT_DISCOUNT_PER_FLAG = 0.05;
export const REST_HEAL_PER_FLAG = 0.15;
export const SOUL_ECHO_DURATION = 20;
export const SOUL_ECHO_PER_FLAG = 10;
/** Options of a boon choice before `boon_options_+1`. */
export const BOON_OPTIONS = 3;
/** Rarities `start_boon_+1` may grant. */
export const START_BOON_RARITIES: readonly Rarity[] = ['common', 'uncommon'];
/** Relative weight of a boon by rarity when options are rolled. */
export const BOON_RARITY_WEIGHT: Readonly<Record<Rarity, number>> = { common: 100, uncommon: 60, rare: 30, epic: 12, legendary: 4, mythic: 1 };

/**
 * Apply the start-of-expedition flags exactly once per expedition (idempotent). Needs `w.run.expedition`.
 * Adds to what the scene already set (`w.reviveTokens`, `w.soloSparks`, `expedition.shards`).
 */
export function ensureRunInit(w: World): void {
  const ex = w.run.expedition;
  if (w.runInit || !ex) return;
  w.runInit = true;
  syncTeamState(w);
  // revive tokens: team_sum, shared co-op talents counted once; alone they are extra Letzte Funken (coop/revive)
  const sparks = teamFlagSum(w, 'revive_token_+1');
  w.reviveTokens += sparks;
  w.soloSparks += sparks;
  // start shards: team_sum; remembered so the end-of-run conversion can exclude them
  const start = START_SHARDS_PER_FLAG * teamFlagSum(w, 'start_shards_+25');
  w.startShards = start;
  ex.shards += start;
  ex.startShards = start;
  ex.revealLayers = mapRevealLayers(w);
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p) continue;
    p.boonRerolls = p.build.flagCount('shrine_reroll_+1');
    const n = p.build.flagCount('start_boon_+1');
    if (n > 0) {
      const boons = rollBoons(w, p, n, START_BOON_RARITIES);
      for (const id of boons) addBoon(w, p, id);
    }
  }
  w.run.rev++;
}

/** Run shards that may be converted into permanent shards at the end (start capital excluded). */
export function convertibleShards(w: World): number {
  const ex = w.run.expedition;
  if (!ex) return 0;
  const v = ex.shards - w.startShards;
  return v > 0 ? v : 0;
}

/** Visible map layers ahead of the current node: base + `map_reveal_layers_+1` (team_max). */
export function mapRevealLayers(w: World): number {
  return BASE_MAP_REVEAL_LAYERS + teamFlagMax(w, 'map_reveal_layers_+1');
}

/** Price the buying player pays: ⌈price × (1 − 5 % per `merchant_discount_+5`)⌉, at least 1. */
export function merchantPrice(w: World, player: number, price: number): number {
  const p = w.players[player];
  const n = p ? p.build.flagCount('merchant_discount_+5') : 0;
  if (n <= 0 || price <= 0) return price;
  const v = Math.ceil(price * Math.max(0, 1 - MERCHANT_DISCOUNT_PER_FLAG * n) - 1e-9);
  return v < 1 ? 1 : v;
}

/** Number of wares a merchant rolls: base + `merchant_offers_+1` (team_max). */
export function merchantOfferCount(w: World, base: number): number {
  return base + teamFlagMax(w, 'merchant_offers_+1');
}

/**
 * Rest rooms / fountains: heal the player by `basePct` of max hp plus 15 % per `rest_heal_+15` count.
 * Returns the hp restored.
 */
export function restHeal(w: World, p: PlayerState, basePct: number): number {
  const a = p.actor;
  return healActor(w, null, a, a.maxHp * (basePct + REST_HEAL_PER_FLAG * p.build.flagCount('rest_heal_+15')), true);
}

/** Lifetime of the solo soul echo on plates / barriers: 20 s + 10 s per `soul_echo_duration_+10` (team_max). */
export function soulEchoDuration(w: World): number {
  return SOUL_ECHO_DURATION + SOUL_ECHO_PER_FLAG * teamFlagMax(w, 'soul_echo_duration_+10');
}

/** Options of every boon choice of this player: 3 + `boon_options_+1`. */
export function boonOptionCount(w: World, player: number): number {
  const p = w.players[player];
  return BOON_OPTIONS + (p ? p.build.flagCount('boon_options_+1') : 0);
}

const pool: BoonDef[] = [];
const weights: number[] = [];
/**
 * Roll `count` distinct boons for a player from DB.boons (deterministic: `w.rng.loot`). Candidates match the
 * player's class, are below their max stacks and not in `exclude`; `rarities` restricts the rarity.
 * Boons that need a partner are left out for a player who runs alone. `shrine`: at a shrine the boons of the region
 * weigh more (RegionDef.shrineBoons). Returns fewer ids when the pool is too small.
 */
export function rollBoons(w: World, p: PlayerState, count: number, rarities: readonly Rarity[] | null = null, exclude: readonly string[] | null = null, shrine = false): string[] {
  pool.length = weights.length = 0;
  const alone = !w.players[0] || !w.players[1];
  const own = shrine && w.run.expedition ? DB.regions.find(w.run.expedition.setup.regionId)?.shrineBoons : undefined;
  for (const b of DB.boons.all()) {
    if (b.classes && !b.classes.includes(p.loadout.classId)) continue;
    if ((p.boons[b.id] ?? 0) >= (b.maxStacks ?? 1)) continue;
    if (rarities && !rarities.includes(b.rarity)) continue;
    if (exclude && exclude.includes(b.id)) continue;
    if (alone && b.needsPartner) continue;
    pool.push(b);
    weights.push((BOON_RARITY_WEIGHT[b.rarity] ?? 1) * (own && b.tags?.includes(own.tag) ? own.mul : 1));
  }
  const out: string[] = [];
  const rng = w.rng.loot;
  while (out.length < count && pool.length > 0) {
    let total = 0;
    for (let i = 0; i < pool.length; i++) total += weights[i];
    let r = rng.next() * total;
    let pick = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i];
      if (r < 0) {
        pick = i;
        break;
      }
    }
    out.push(pool[pick].id);
    pool.splice(pick, 1);
    weights.splice(pick, 1);
  }
  pool.length = 0;
  return out;
}

/**
 * Open a boon choice for a player (`RunState.boonChoice[player]`): 3 + `boon_options_+1` options; shrines also
 * expose the player's remaining rerolls. Returns false when no boon is available.
 */
export function openBoonChoice(w: World, player: number, source: 'shrine' | 'event' | 'reward', rarities: readonly Rarity[] | null = null): boolean {
  const p = w.players[player];
  if (!p) return false;
  const options = rollBoons(w, p, boonOptionCount(w, player), rarities, null, source === 'shrine');
  if (options.length === 0) return false;
  w.run.boonChoice[player] = { options, picked: -1, rerolls: source === 'shrine' ? p.boonRerolls : 0 };
  w.run.rev++;
  return true;
}

/**
 * `{ c: 'boonReroll' }`: replace all options of the player's pending choice with new ones (the shown options are
 * excluded). Needs `rerolls > 0` on the choice. Returns true if the options changed.
 */
export function rerollBoonChoice(w: World, player: number): boolean {
  const p = w.players[player];
  const ch = w.run.boonChoice[player];
  if (!p || !ch || ch.picked >= 0 || !((ch.rerolls ?? 0) > 0) || p.boonRerolls <= 0) return false;
  const options = rollBoons(w, p, ch.options.length, null, ch.options, true); // only shrines grant rerolls
  if (options.length === 0) return false;
  p.boonRerolls--;
  ch.options = options;
  ch.rerolls = p.boonRerolls;
  w.run.rev++;
  return true;
}

/**
 * `{ c: 'boonPick' }`: take option `option` of the pending choice (grants the boon, marks the choice as picked).
 * The scene clears `boonChoice[player]` when it continues. Returns the boon id or null.
 */
export function pickBoon(w: World, player: number, option: number): string | null {
  const p = w.players[player];
  const ch = w.run.boonChoice[player];
  if (!p || !ch || ch.picked >= 0 || option < 0 || option >= ch.options.length) return null;
  const id = ch.options[option];
  if (!addBoon(w, p, id)) return null;
  ch.picked = option;
  ch.rerolls = 0;
  w.run.rev++;
  return id;
}
