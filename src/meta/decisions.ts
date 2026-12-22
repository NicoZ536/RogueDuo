/**
 * Rewards of story decisions. The vote pays everybody who is present (grant event with `decision`). A profile that was
 * away, or whose campaign learned the answer from a partner, is owed the reward of the answer that counts
 * (CampaignState.decisions). Every decision pays a profile once, whichever way (Profile.decisionClaims).
 */
import { DB } from '../data/registry';
import type { DialogChoice } from '../data/types';
import type { Profile } from '../save/schema';
import type { Rng } from '../shared/rng';
import { applyReward, emptyRewardResult, type RewardOptions, type RewardResult } from './rewards';

export function noteDecisionPaid(profile: Profile, decision: string): void {
  const claims = (profile.decisionClaims ??= []);
  if (!claims.includes(decision)) claims.push(decision);
}

export interface OwedDecision {
  id: string;
  choice: DialogChoice;
}

/** Answered decisions with a reward this profile has not received, in a stable order. */
export function owedDecisions(profile: Profile): OwedDecision[] {
  const out: OwedDecision[] = [];
  for (const id of Object.keys(profile.campaign.decisions).sort()) {
    if (profile.decisionClaims?.includes(id)) continue;
    const option = profile.campaign.decisions[id];
    const choice = DB.dialogs.find(id)?.choices?.find((c) => c.setFlags?.[0] === option);
    if (choice?.reward) out.push({ id, choice });
  }
  return out;
}

/** Pays one owed decision. Null when there is nothing to pay. */
export function claimDecision(profile: Profile, id: string, rng: Rng, opts: RewardOptions): RewardResult | null {
  const owed = owedDecisions(profile).find((d) => d.id === id);
  if (!owed?.choice.reward) return null;
  noteDecisionPaid(profile, id);
  const result = emptyRewardResult();
  applyReward(profile, owed.choice.reward, rng, opts, result);
  return result;
}
