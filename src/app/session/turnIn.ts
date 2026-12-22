/**
 * The main story hands itself in: as soon as this player stands in the refuge, every fulfilled main quest pays its
 * reward and sets its flags. Those flags open the next region, so the campaign must never wait for a visit to the
 * journal. Side quests, co-op quests and bounties are still collected by hand there.
 */
import type { AppContext, GameClient } from '../api';
import { DB } from '../../data/registry';
import { questClaimable } from '../../meta';

/** Fulfilled main quests in story order. */
export function readyMainQuests(ctx: Pick<AppContext, 'profile'>): string[] {
  const profile = ctx.profile.profile;
  return DB.quests
    .all()
    .filter((q) => q.kind === 'main' && questClaimable(profile, q.id))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((q) => q.id);
}

/** `claim` pays one quest and reports success (journal/actions.ts: rewards, toasts, flags for the partner). */
export function watchMainQuests(ctx: AppContext, game: GameClient, claim: (ctx: AppContext, questId: string) => boolean): () => void {
  let busy = false;
  let queued = false;
  let gone = false;
  const turnIn = (): void => {
    queued = false;
    if (gone || busy || game.run.scene !== 'hub') return;
    busy = true;
    // one reward can fulfil the next quest; a quest that refuses to be paid must not hold the loop
    const refused = new Set<string>();
    const next = (): string | undefined => readyMainQuests(ctx).find((id) => !refused.has(id));
    for (let id = next(); id !== undefined; id = next()) if (!claim(ctx, id)) refused.add(id);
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
      if (scene === 'hub') queue();
    }),
    // a conversation in the refuge can fulfil a quest as well
    game.on('notice', (n) => {
      if (n.kind === 'quest') queue();
    }),
  ];
  queue();
  return () => {
    gone = true;
    for (const off of offs) off();
  };
}
