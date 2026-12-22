// @vitest-environment happy-dom
/** Crafting in the hub counts once for quests and achievements, with a running session and without. */
import { describe, expect, it } from 'vitest';
import '@/data';
import { DB } from '@/data/registry';
import type { AppContext } from '@/app/api';
import { HostGame } from '@/app/session/hostGame';
import { refreshQuests } from '@/meta';
import type { UiRoot } from '@/ui/core/types';
import { recipeViews } from '@/ui/panels/crafting/shared/recipeModel';
import { craftRecipe } from '@/ui/panels/crafting/shared/recipesTab';
import { makeCtx } from '../ui/panels/crafting/fixtures';

function craftOnce(ctx: AppContext): void {
  const views = recipeViews(ctx.profile.profile, 'smith', ['material']);
  const v = views.find((x) => x.craftable && x.recipe.output.t === 'material');
  expect(v).toBeDefined();
  expect(craftRecipe(ctx, {} as UiRoot, v!, '')).toBe(true);
}

describe('craft progress', () => {
  const achievement = DB.achievements.all().find((a) => a.objective.t === 'craft' && (a.objective.count ?? 1) > 2)!;
  const count = (ctx: AppContext): number => ctx.profile.profile.achievements[achievement.id]?.progress ?? 0;

  it('is booked by the session when one is running', async () => {
    const ctx = await makeCtx('rich', false);
    ctx.profile.update('campaign', (p) => void refreshQuests(p));
    const classId = ctx.profile.profile.activeClass!;
    const game = new HostGame({ profile: ctx.profile, classId, session: null, sessionId: 's', seed: 1 });
    (ctx as { game: unknown }).game = game;
    const before = count(ctx);
    craftOnce(ctx);
    craftOnce(ctx);
    expect(count(ctx)).toBe(before + 2);
    game.leave('left');
  });

  it('is booked by the panel without a session', async () => {
    const ctx = await makeCtx('rich', false);
    const before = count(ctx);
    craftOnce(ctx);
    expect(count(ctx)).toBe(before + 1);
  });
});
