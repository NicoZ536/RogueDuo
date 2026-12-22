/** Panel 'trophy' — Trophäenhalle (Chronist Fenn). Params: { tab?: 'trophaeen' | 'sammlung' | 'erfolge' | 'zierwerk' | 'kopfgelder' | 'chronik' | 'ausbau' }. */
import type { HubBuildingId } from '@/shared/ids';
import { BuildingPanel, type TabSpec } from '../shared/base';
import { buildingTabSpec } from '../shared/buildingTab';
import { AchievementsTab } from './achievementsTab';
import { BountyTab } from './bountyTab';
import { CollectionTab } from './collectionTab';
import { CosmeticsTab } from './cosmeticsTab';
import { TrophyStatsTab } from './statsTab';
import { WallTab } from './wallTab';

export class TrophyPanel extends BuildingPanel {
  override title = 'Trophäenhalle';
  protected readonly building: HubBuildingId = 'trophy';

  protected contentTabs(): TabSpec[] {
    return [
      { id: 'trophaeen', label: 'Trophäen', icon: 'trophy', create: (host, scope) => new WallTab(host, scope) },
      { id: 'sammlung', label: 'Sammlung', icon: 'chest', create: (host, scope) => new CollectionTab(host, scope) },
      { id: 'erfolge', label: 'Erfolge', icon: 'star', create: (host, scope) => new AchievementsTab(host, scope) },
      { id: 'zierwerk', label: 'Zierwerk', icon: 'aura', create: (host, scope) => new CosmeticsTab(host, scope) },
      { id: 'kopfgelder', label: 'Kopfgelder', icon: 'quest', create: (host, scope) => new BountyTab(host, scope) },
      { id: 'chronik', label: 'Chronik', icon: 'stats', create: (host, scope) => new TrophyStatsTab(host, scope) },
    ];
  }

  protected buildTab(): TabSpec {
    return buildingTabSpec();
  }
}
