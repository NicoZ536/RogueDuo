/** Hub buildings: upgrade rules, feature keys and passive bundles. */
import type { HubBuildingId } from '../shared/ids';
import { DB } from '../data/registry';
import type { HubBuildingDef, HubBuildingLevel, ModBundle } from '../data/types';
import type { CampaignState, Profile } from '../save/schema';
import type { ProgressEvent } from '../sim/api';
import { hasFlag } from './campaign';
import { costError, payCost } from './costs';
import { applyProgress } from './quests';
import type { QuestNotice } from './quests';
import { fail, ok } from './result';
import type { Result } from './result';

export { FEATURE, HUB_MAX_LEVEL, HUB_START_LEVELS } from '../data/content/hub/config';
export { hasFeature, featureLevel, unlockedFeatures } from './features';

export function buildingLevel(campaign: CampaignState, id: HubBuildingId): number {
  return campaign.hubLevels[id] ?? 0;
}

/** Definition of the next level, or null at the maximum. */
export function nextBuildingLevel(campaign: CampaignState, id: HubBuildingId): HubBuildingLevel | null {
  const def = DB.hubBuildings.find(id);
  if (!def) return null;
  const next = buildingLevel(campaign, id) + 1;
  return def.levels.find((l) => l.level === next) ?? null;
}

export function canUpgradeBuilding(profile: Profile, id: HubBuildingId): Result<{ next: HubBuildingLevel }> {
  const def = DB.hubBuildings.find(id);
  if (!def) return fail('Unbekanntes Gebäude.');
  const next = nextBuildingLevel(profile.campaign, id);
  if (!next) return fail('Dieses Gebäude ist bereits vollständig ausgebaut.');
  if (next.requiresFlag && !hasFlag(profile.campaign, next.requiresFlag)) return fail('Dafür müsst ihr in der Geschichte weiter voranschreiten.');
  const err = costError(profile, next.cost);
  if (err) return fail(err);
  return ok({ next });
}

/**
 * Pay for and build the next level. Returns the ProgressEvent to forward to the session
 * (GameClient.reportHubUpgrade / reportProgress) so the partner's campaign follows; quests are already updated
 * locally.
 */
export function upgradeBuilding(profile: Profile, id: HubBuildingId): Result<{ level: number; progress: ProgressEvent; notices: QuestNotice[] }> {
  const check = canUpgradeBuilding(profile, id);
  if (!check.ok) return check;
  payCost(profile, check.next.cost);
  const progress: ProgressEvent = { p: 'hub', building: id, level: check.next.level };
  const notices = applyProgress(profile, progress);
  return ok({ level: check.next.level, progress, notices });
}

/** Apply a building level reported by the partner (no cost; never lowers a level). */
export function applyHubLevel(profile: Profile, id: HubBuildingId, level: number): QuestNotice[] {
  return applyProgress(profile, { p: 'hub', building: id, level });
}

/** Passive bundles of all reached building levels (level bundles are cumulative). */
export function activeHubBundles(campaign: CampaignState): ModBundle[] {
  const out: ModBundle[] = [];
  for (const b of DB.hubBuildings.all()) {
    const level = buildingLevel(campaign, b.id);
    for (const l of b.levels) if (l.level <= level && l.bundle) out.push(l.bundle);
  }
  return out;
}

export interface BuildingView {
  def: HubBuildingDef;
  level: number;
  current: HubBuildingLevel | null;
  next: HubBuildingLevel | null;
  canUpgrade: boolean;
  /** German reason when the upgrade is not possible. */
  blocked?: string;
}

export function buildingViews(profile: Profile): BuildingView[] {
  return DB.hubBuildings.all().map((def) => {
    const level = buildingLevel(profile.campaign, def.id);
    const can = canUpgradeBuilding(profile, def.id);
    const view: BuildingView = {
      def,
      level,
      current: def.levels.find((l) => l.level === level) ?? null,
      next: nextBuildingLevel(profile.campaign, def.id),
      canUpgrade: can.ok,
    };
    if (!can.ok) view.blocked = can.error;
    return view;
  });
}
