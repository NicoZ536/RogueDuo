/**
 * Team view of gameplay flags (`ModBundle.flags` → `CompiledBuild.flags`).
 *
 * Counting rules (binding, docs/SIM_GUIDE.md "Verbindliche Semantik"):
 *  - player   `playerFlagCount(p, flag)`   the build of one player (sources × rank).
 *  - team_max `teamFlagMax(w, flag)`       the higher count of the present players applies to the shared run.
 *  - team_sum `teamFlagSum(w, flag)`       counts of both players add up — but sources from the shared co-op tree
 *                                          sit in BOTH builds and are counted once:
 *                                          Σ flagCount − (players − 1) × co-op share.
 * "Present" = a player slot is filled (disconnected players still count: their unlocks stay with the run).
 *
 * `syncTeamState` mirrors the flag-driven shared state (maximum soul energy, secret reveal, the Seelenfunken the
 * next run starts with) into the World / RunState whenever a build changes or a player joins / leaves.
 */
import { FEATURE } from '../../data/content/hub/config';
import { hubLadder } from '../../data/hub';
import { SOUL_ENERGY_MAX, type World } from '../core/world';
import type { PlayerState } from '../players/player';

/** Soul energy per `soul_energy_max_+25` count. */
export const SOUL_ENERGY_PER_FLAG = 25;
/** Soul tether (`coop_tether`): base range and metres per `coop_tether_range_+6` count. */
export const TETHER_RANGE = 14;
export const TETHER_RANGE_PER_FLAG = 6;
/** Seconds per `resonance_window_+1` count. */
export const RESONANCE_PER_FLAG = 1;
/** Seelenfunken of a run before portal levels and talents. */
export const START_REVIVE_TOKENS = 2;

/** Seelenfunken the portal grants a run of two (talents and modifiers come on top). */
export function portalSparks(w: World): number {
  return hubLadder(w.campaign.hubLevels, FEATURE.PORTAL_SPARKS, START_REVIVE_TOKENS);
}

export function playerFlagCount(p: PlayerState | null, flag: string): number {
  return p ? p.build.flagCount(flag) : 0;
}

/** Count of `flag` in the build of player `index` (0 when the slot is empty). Alias used by the expedition runtime. */
export function accountFlagCount(w: World, index: number, flag: string): number {
  return playerFlagCount(w.players[index] ?? null, flag);
}

/** team_max: the higher count of the present players. */
export function teamFlagMax(w: World, flag: string): number {
  let m = 0;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p) continue;
    const c = p.build.flagCount(flag);
    if (c > m) m = c;
  }
  return m;
}

/** team_sum: counts of all present players, shared co-op tree sources counted once. */
export function teamFlagSum(w: World, flag: string): number {
  let sum = 0;
  let coop = 0;
  let n = 0;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p) continue;
    n++;
    sum += p.build.flagCount(flag);
    const c = p.build.coopFlags.get(flag) ?? 0;
    if (c > coop) coop = c;
  }
  return n > 1 ? sum - (n - 1) * coop : sum;
}

/** True if any present player carries the flag. */
export function teamHasFlag(w: World, flag: string): boolean {
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (p && p.build.hasFlag(flag)) return true;
  }
  return false;
}

/** Recompute flag-driven shared state. Cheap; called by applyBuild and when players join / leave. */
export function syncTeamState(w: World): void {
  const max = SOUL_ENERGY_MAX + SOUL_ENERGY_PER_FLAG * teamFlagMax(w, 'soul_energy_max_+25');
  const reveal = teamHasFlag(w, 'reveal_room_secrets');
  const run = w.run;
  w.soulEnergyMax = max;
  if (w.soulEnergy > max) w.soulEnergy = max;
  const t = w.team;
  t.syncKill = teamHasFlag(w, 'coop_sync_kill');
  t.tether = teamHasFlag(w, 'coop_tether');
  t.tetherRange = TETHER_RANGE + TETHER_RANGE_PER_FLAG * teamFlagMax(w, 'coop_tether_range_+6');
  t.tetherRoot = teamHasFlag(w, 'coop_tether_root');
  t.resonanceBonus = RESONANCE_PER_FLAG * teamFlagMax(w, 'resonance_window_+1');
  const sparks = portalSparks(w) + teamFlagSum(w, 'revive_token_+1');
  if (run.soulEnergyMax !== max || run.revealSecrets !== reveal || run.startSparks?.coop !== sparks) {
    run.soulEnergyMax = max;
    run.revealSecrets = reveal;
    run.startSparks = { coop: sparks, solo: sparks - 1 };
    run.rev++;
  }
}
