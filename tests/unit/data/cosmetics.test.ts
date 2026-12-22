/** Every cosmetic handed out by the content exists and says how it is earned. */
import '../../../src/data/content';
import { describe, expect, it } from 'vitest';
import { DB, finalizeRegistry } from '../../../src/data/registry';
import { hasBannerArt } from '../../../src/ui/panels/codex/trophy/bannerArt';
import type { RewardDef } from '../../../src/data/types';

finalizeRegistry();

describe('cosmetics', () => {
  it('banners name an image the trophy hall can draw', () => {
    const banners = DB.cosmetics.all().filter((c) => c.kind === 'banner');
    expect(banners.length).toBeGreaterThan(4);
    expect(banners.filter((c) => !hasBannerArt(c.value)).map((c) => `${c.id}: ${c.value}`)).toEqual([]);
  });
  it('rewards only name registered cosmetics', () => {
    const missing = new Set<string>();
    const check = (r: RewardDef | undefined): void => {
      for (const id of r?.cosmetics ?? []) if (!DB.cosmetics.has(id)) missing.add(id);
    };
    for (const a of DB.achievements.all()) check(a.reward);
    for (const q of DB.quests.all()) check((q as { reward?: RewardDef; rewards?: RewardDef }).reward ?? (q as { rewards?: RewardDef }).rewards);
    expect([...missing]).toEqual([]);
  });
  it('have a name, a value and an unlock hint', () => {
    expect(DB.cosmetics.all().length).toBeGreaterThan(20);
    for (const c of DB.cosmetics.all()) {
      expect(c.name && c.unlockDesc, c.id).toBeTruthy();
      if (c.kind === 'title' || c.kind === 'banner') expect(c.value, c.id).toBeTruthy();
      else expect(c.value, `${c.id}: the renderer draws colours`).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });
});
