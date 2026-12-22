/** Hub feature queries (see src/data/content/hub/config.ts for the key list). */
import { hubLadder } from '../data/hub';
import { DB } from '../data/registry';
import type { CampaignState } from '../save/schema';

/** All feature keys unlocked by the current building levels. */
export function unlockedFeatures(campaign: CampaignState): Set<string> {
  const out = new Set<string>();
  for (const b of DB.hubBuildings.all()) {
    const level = campaign.hubLevels[b.id] ?? 0;
    for (const l of b.levels) if (l.level <= level) for (const key of l.unlocks) out.add(key);
  }
  return out;
}

export function hasFeature(campaign: CampaignState, key: string): boolean {
  for (const b of DB.hubBuildings.all()) {
    const level = campaign.hubLevels[b.id] ?? 0;
    for (const l of b.levels) if (l.level <= level && l.unlocks.includes(key)) return true;
  }
  return false;
}

/**
 * Highest unlocked step of a numeric ladder: featureLevel(c, 'smith.upgrade') is 7 when 'smith.upgrade.7' is the
 * highest unlocked key of that ladder. Returns `fallback` when no step is unlocked.
 */
export function featureLevel(campaign: CampaignState, ladder: string, fallback = 0): number {
  return hubLadder(campaign.hubLevels, ladder, fallback);
}
