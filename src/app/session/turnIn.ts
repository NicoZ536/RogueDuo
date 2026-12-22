/**
 * The main story hands itself in: as soon as this player stands in the refuge, every fulfilled main quest pays its
 * reward and sets its flags. Those flags open the next region, so the campaign must never wait for a visit to the
 * journal. Side quests, co-op quests and bounties are still collected by hand there.
 *
 * Every hand-in, automatic or by hand, is then answered by the giver (watchQuestReports).
 */
import type { AppContext, GameClient } from '../api';
import { DB } from '../../data/registry';
import { questClaimable } from '../../meta';
import { getUi } from '../../ui/core/ui';
import type { UiRoot } from '../../ui/core/types';

/** Fulfilled main quests in story order. */
export function readyMainQuests(ctx: Pick<AppContext, 'profile'>): string[] {
  const profile = ctx.profile.profile;
  return DB.quests
    .all()
    .filter((q) => q.kind === 'main' && questClaimable(profile, q.id))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((q) => q.id);
}

/**
 * `claim` pays one quest and reports success (journal/actions.ts: rewards, toasts, flags for the partner);
 * `claimDecisions` pays the story decisions this player missed.
 */
export function watchMainQuests(ctx: AppContext, game: GameClient, claim: (ctx: AppContext, questId: string) => boolean, claimDecisions?: (ctx: AppContext) => void): () => void {
  let busy = false;
  let queued = false;
  let gone = false;
  /** Set by an arrival only: right after a vote its own reward is still on the way. */
  let arrived = true;
  const turnIn = (): void => {
    queued = false;
    if (gone || busy || game.run.scene !== 'hub') return;
    busy = true;
    // one reward can fulfil the next quest; a quest that refuses to be paid must not hold the loop
    const refused = new Set<string>();
    const next = (): string | undefined => readyMainQuests(ctx).find((id) => !refused.has(id));
    for (let id = next(); id !== undefined; id = next()) if (!claim(ctx, id)) refused.add(id);
    if (arrived) claimDecisions?.(ctx);
    arrived = false;
    busy = false;
  };
  const queue = (): void => {
    if (queued || busy) return;
    queued = true;
    queueMicrotask(turnIn);
  };
  let scene = '';
  const offs = [
    game.on('run', (run) => {
      if (run.scene === scene) return;
      scene = run.scene;
      arrived = scene === 'hub';
      if (arrived) queue();
    }),
    // a conversation in the refuge can fulfil a quest as well
    game.on('notice', (n) => {
      if (n.kind === 'quest') queue();
    }),
    // so can the partner's campaign, which is merged in without a message
    ctx.profile.on('change', (c) => {
      if (c.what !== 'settings' && game.run.scene === 'hub') queue();
    }),
  ];
  offs.push(watchQuestReports(ctx, game));
  queue();
  return () => {
    gone = true;
    for (const off of offs) off();
  };
}

/** How long the host may take to open a reported dialog. Reports it does not play (heard before) give way then. */
export const REPORT_WAIT_MS = 4000;

/**
 * The giver answers a hand-in (QuestDef.completeDialog). `Profile.questClaims` grows with every reward paid on this
 * device, whichever screen paid it; each growth sends one 'questReport' to the host. They go out one at a time and
 * only in the refuge, with no panel open and no conversation, cutscene or vote running; until then they wait, also
 * through an expedition that starts in between.
 */
export function watchQuestReports(ctx: Pick<AppContext, 'profile'>, game: GameClient, ui: Pick<UiRoot, 'topPanel' | 'on'> | null = getUi()): () => void {
  let source = ctx.profile.profile;
  let claims = { ...source.questClaims };
  const waiting: string[] = [];
  /** Quest the host was asked about and whose dialog it has not opened yet. */
  let asked = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  const dialogOf = (quest: string): string => DB.quests.find(quest)?.completeDialog ?? '';

  const release = (): void => {
    asked = '';
    clearTimeout(timer);
  };
  const send = (): void => {
    const run = game.run;
    // the partner may have reported the same quest: what is on screen needs no second telling
    const open = run.dialog?.id;
    if (open) {
      if (open === dialogOf(asked)) release();
      for (let i = waiting.length - 1; i >= 0; i--) if (dialogOf(waiting[i] as string) === open) waiting.splice(i, 1);
      return;
    }
    if (run.scene !== 'hub' && asked) {
      waiting.unshift(asked); // they left before the giver could speak
      release();
    }
    if (asked || waiting.length === 0 || run.scene !== 'hub' || run.cutscene || run.phase === 'dialog' || run.phase === 'cutscene') return;
    if (ui && ui.topPanel !== null) return;
    const quest = waiting.shift() as string;
    asked = quest;
    timer = setTimeout(() => {
      asked = '';
      send();
    }, REPORT_WAIT_MS);
    game.command({ c: 'questReport', quest });
  };
  const offs = [
    ctx.profile.on('change', () => {
      const p = ctx.profile.profile;
      if (p !== source) {
        // another save was loaded: its hand-ins are old news
        source = p;
        claims = { ...p.questClaims };
        waiting.length = 0;
        return;
      }
      for (const id in p.questClaims) {
        const n = p.questClaims[id] ?? 0;
        if (n <= (claims[id] ?? 0)) continue;
        claims[id] = n;
        const dialog = dialogOf(id);
        if (dialog && !waiting.includes(id) && (DB.quests.find(id)?.repeatable || !p.campaign.seenEvents.includes(dialog))) waiting.push(id);
      }
      if (waiting.length > 0) queueMicrotask(send);
    }),
    game.on('run', send),
  ];
  if (ui) offs.push(ui.on('panel', send));
  return () => {
    waiting.length = 0;
    release();
    for (const off of offs) off();
  };
}
