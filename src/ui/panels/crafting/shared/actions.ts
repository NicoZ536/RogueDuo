/** Glue between the crafting tabs and the app: profile mutations with error toasts, session sync, quest notices. */
import type { AppContext, ProfileStoreEvents } from '@/app/api';
import type { Profile } from '@/save/schema';
import { Rng, hashString, randomId } from '@/shared/rng';
import type { QuestNotice, Result } from '@/meta';

type What = ProfileStoreEvents['change']['what'];

/**
 * Run a meta function inside `profile.update` and show its German error as a toast when it refuses.
 * The meta functions do not touch the profile when they fail.
 */
export function runMeta<T extends object>(ctx: AppContext, what: What, fn: (p: Profile) => Result<T>): Result<T> {
  const box: { res: Result<T> } = { res: { ok: false, error: 'Die Aktion konnte nicht ausgeführt werden.' } };
  ctx.profile.update(what, (p) => {
    box.res = fn(p);
  });
  if (!box.res.ok) ctx.toast(box.res.error, 'bad');
  return box.res;
}

/** Tell the running session about the changed character (gear, potion, elixirs, level). */
export function syncLoadout(ctx: AppContext): void {
  const classId = ctx.profile.profile.activeClass;
  if (classId && ctx.game) ctx.game.updateLoadout(ctx.profile.buildLoadout(classId));
}

/** Fresh random generator for actions that roll (crafting, scrolls). */
export function newRng(): Rng {
  return new Rng(hashString(randomId()));
}

/** Quest / achievement notices produced by a hub action, as toasts. */
export function showNotices(ctx: AppContext, notices: readonly QuestNotice[]): void {
  for (const n of notices) {
    if (n.kind === 'activated') ctx.toast(`Neuer Auftrag: ${n.name}`, 'info');
    else if (n.kind === 'ready') ctx.toast(`Auftrag erfüllt: ${n.name} – Belohnung abholbereit.`, 'good');
    else if (n.kind === 'done') ctx.toast(`Auftrag abgeschlossen: ${n.name}`, 'good');
    else if (n.kind === 'achievement') ctx.toast(`Erfolg errungen: ${n.name}`, 'loot');
  }
}

/** "3 × Runenstaub, 1 × Seelenessenz" */
export function listAmounts(amounts: readonly { name: string; count: number }[]): string {
  return amounts.map((a) => `${a.count} × ${a.name}`).join(', ');
}
