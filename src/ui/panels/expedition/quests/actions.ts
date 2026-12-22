/**
 * Journal actions: claiming quest / achievement rewards through the meta layer, with reward reveal toasts and
 * the follow-ups the session needs (shared flags for the partner, a fresh loadout after level-ups).
 */
import type { AppContext } from '@/app/api';
import { DB } from '@/data/registry';
import { claimAchievement, claimDecision, claimQuest, owedDecisions } from '@/meta';
import type { RewardResult } from '@/meta';
import { entropyRng, noticeToasts, pushLoadout, rewardToasts, sessionInfo } from '../shared';
import { seenKey } from './model';

/** Rewards are handed out in the hub (or outside of a session), never in the middle of an expedition. */
export function canClaimNow(ctx: AppContext): boolean {
  return sessionInfo(ctx).inHub;
}

export const CLAIM_BLOCKED_TEXT = 'Belohnungen holt ihr in der Letzten Zuflucht ab – nach der Rückkehr von der Expedition.';

function afterClaim(ctx: AppContext, title: string, reward: RewardResult, flags: readonly string[], skipNoticeId: string, notices: Parameters<typeof noticeToasts>[0]): void {
  for (const t of rewardToasts(title, reward)) ctx.toast(t.text, t.style);
  for (const t of noticeToasts(notices, skipNoticeId).slice(0, 1)) ctx.toast(t.text, t.style);
  // flags and lore are shared campaign progress: mirror them to the partner
  const game = ctx.game;
  if (game) {
    const seen = new Set<string>();
    for (const flag of [...flags, ...reward.flags]) {
      if (seen.has(flag)) continue;
      seen.add(flag);
      game.reportProgress({ p: 'flag', flag });
    }
    for (const id of reward.lore) game.reportProgress({ p: 'lore', id });
  }
  // xp / talent points / items may have changed the character
  pushLoadout(ctx);
  void ctx.profile.flush();
}

/** Claim a quest reward. Returns true on success; failures are shown as toasts. */
export function claimQuestReward(ctx: AppContext, questId: string): boolean {
  if (!canClaimNow(ctx)) {
    ctx.toast(CLAIM_BLOCKED_TEXT, 'info');
    return false;
  }
  const info = sessionInfo(ctx);
  const def = DB.quests.find(questId);
  let res!: ReturnType<typeof claimQuest>;
  ctx.profile.update('all', (p) => {
    res = claimQuest(p, questId, entropyRng(), { classId: info.local?.classId ?? p.activeClass, coop: info.coop });
  });
  if (!res.ok) {
    ctx.toast(res.error, 'bad');
    return false;
  }
  afterClaim(ctx, `Quest abgeschlossen: ${def?.name ?? 'Quest'}`, res.reward, def?.completeFlags ?? [], questId, res.notices);
  return true;
}

export function claimAchievementReward(ctx: AppContext, achievementId: string): boolean {
  if (!canClaimNow(ctx)) {
    ctx.toast(CLAIM_BLOCKED_TEXT, 'info');
    return false;
  }
  const info = sessionInfo(ctx);
  const def = DB.achievements.find(achievementId);
  let res!: ReturnType<typeof claimAchievement>;
  ctx.profile.update('all', (p) => {
    res = claimAchievement(p, achievementId, entropyRng(), { classId: info.local?.classId ?? p.activeClass, coop: info.coop });
  });
  if (!res.ok) {
    ctx.toast(res.error, 'bad');
    return false;
  }
  afterClaim(ctx, `Erfolg: ${def?.name ?? 'Erfolg'}`, res.reward, [], achievementId, res.notices);
  return true;
}

/** Rewards of story decisions this player was not there for; paid on arrival in the refuge (src/meta/decisions.ts). */
export function claimOwedDecisions(ctx: AppContext): void {
  if (!canClaimNow(ctx)) return;
  const info = sessionInfo(ctx);
  for (const { id, choice } of owedDecisions(ctx.profile.profile)) {
    let reward: RewardResult | null = null;
    ctx.profile.update('all', (p) => {
      reward = claimDecision(p, id, entropyRng(), { classId: info.local?.classId ?? p.activeClass ?? undefined, coop: info.coop });
    });
    if (reward) afterClaim(ctx, `Eure Entscheidung: ${choice.text}`, reward, [], '', []);
  }
}

/** Remember that an active quest was opened in the journal (clears its "Neu" marker). */
export function markQuestSeen(ctx: AppContext, questId: string): void {
  const key = seenKey(questId);
  if (ctx.profile.profile.settings.gameplay.hints.includes(key)) return;
  ctx.profile.updateSettings((s) => {
    if (!s.gameplay.hints.includes(key)) s.gameplay.hints.push(key);
  });
}
