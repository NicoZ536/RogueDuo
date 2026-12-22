/**
 * Progression entry points: xp curves / level-ups (./xp), rewards (./rewards) and loot grants from the
 * simulation with de-duplication.
 *
 * Grant de-duplication: grants carry a monotonic `gid` per session. `profile.appliedGrants[sessionId]` stores
 * the highest gid seen; anything at or below it is ignored (re-sent grants after a reconnect). Grants arrive on
 * the reliable ordered channel, so "highest seen" is sufficient.
 */
import type { ClassId } from '../shared/ids';
import { Rng, hashString } from '../shared/rng';
import type { ItemInstance } from '../data/types';
import type { Profile } from '../save/schema';
import type { LootService, SimEvent } from '../sim/api';
import { addConsumables, addMaterials } from './costs';
import { shardConversionFactor } from './flags';
import { refreshQuests } from './quests';
import type { QuestNotice } from './quests';
import { noteDecisionPaid } from './decisions';
import { applyReward, combineXp, emptyRewardResult, storeItem } from './rewards';
import type { RewardResult } from './rewards';
import { addXp } from './xp';

export * from './xp';
export { applyReward, emptyRewardResult, grantClassPoints } from './rewards';
export type { RewardResult, RewardOptions } from './rewards';

export type GrantEvent = Extract<SimEvent, { t: 'grant' }>;

export interface GrantOptions {
  /** This device's player index; grants addressed to the other player are skipped (but still marked as seen). */
  localPlayer?: number;
  /** Class that receives xp / reward items (default: active class). */
  classId?: ClassId | null;
  /** Two players are in the session (pact xp at 100 %). */
  coop?: boolean;
  /** Rng for RewardDef items; default: derived from session id and gid (deterministic). */
  rng?: Rng;
  loot?: LootService;
}

export interface GrantResult extends RewardResult {
  applied: boolean;
  /** Why nothing was applied. */
  skipped?: 'duplicate' | 'other_player';
  notices: QuestNotice[];
}

/** How many sessions are remembered in appliedGrants. */
const MAX_TRACKED_SESSIONS = 16;

function rememberGrant(profile: Profile, sessionId: string, gid: number): void {
  // re-insert so the most recent session is last, then drop the oldest ones
  delete profile.appliedGrants[sessionId];
  profile.appliedGrants[sessionId] = gid;
  const keys = Object.keys(profile.appliedGrants);
  for (let i = 0; i < keys.length - MAX_TRACKED_SESSIONS; i++) delete profile.appliedGrants[keys[i] as string];
}

/** True when this grant id was already applied (or skipped) for the session. */
export function grantSeen(profile: Profile, sessionId: string, gid: number): boolean {
  const last = profile.appliedGrants[sessionId];
  return last !== undefined && gid <= last;
}

/** Apply a 'grant' event from the simulation to the local profile exactly once. */
export function applyGrant(profile: Profile, ev: GrantEvent, sessionId: string, opts: GrantOptions = {}): GrantResult {
  const result: GrantResult = { ...emptyRewardResult(), applied: false, notices: [] };
  if (grantSeen(profile, sessionId, ev.gid)) {
    result.skipped = 'duplicate';
    return result;
  }
  rememberGrant(profile, sessionId, ev.gid);
  if (ev.player !== -1 && opts.localPlayer !== undefined && ev.player !== opts.localPlayer) {
    result.skipped = 'other_player';
    return result;
  }
  result.applied = true;
  if (ev.decision) noteDecisionPaid(profile, ev.decision);
  const classId = opts.classId ?? profile.activeClass;
  if (ev.items) {
    for (const it of ev.items) storeItem(profile, JSON.parse(JSON.stringify(it)) as ItemInstance, result);
  }
  if (ev.gold) {
    // event costs hit both players: one who cannot pay in full pays what is there, never into debt
    const before = profile.gold;
    profile.gold = Math.max(0, before + ev.gold);
    result.gold += profile.gold - before;
  }
  if (ev.soulShards) {
    // run shards converted at the end of an expedition profit from the 'shard_conversion' unlocks
    const shards = ev.source === 'run_end' ? Math.floor(ev.soulShards * shardConversionFactor(profile)) : ev.soulShards;
    profile.soulShards += shards;
    result.soulShards += shards;
  }
  if (ev.xp) {
    const xp = addXp(profile, ev.xp, { classId, coop: opts.coop });
    result.xp = result.xp ? combineXp(result.xp, xp) : xp;
  }
  if (ev.materials) {
    addMaterials(profile, ev.materials);
    for (const id of Object.keys(ev.materials)) result.materials[id] = (result.materials[id] ?? 0) + (ev.materials[id] as number);
  }
  if (ev.consumables) {
    addConsumables(profile, ev.consumables);
    for (const id of Object.keys(ev.consumables)) result.consumables[id] = (result.consumables[id] ?? 0) + (ev.consumables[id] as number);
  }
  if (ev.reward) {
    const rng = opts.rng ?? new Rng((hashString(sessionId) ^ Math.imul(ev.gid + 1, 0x9e3779b1)) >>> 0);
    applyReward(profile, ev.reward, rng, { classId, coop: opts.coop, loot: opts.loot }, result);
    if (result.flags.length > 0 || result.lore.length > 0) result.notices = refreshQuests(profile);
  }
  return result;
}
