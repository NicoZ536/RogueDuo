/** Panel 'training' — Trainingshalle (Hauptmann Reva). Params: { tab?: 'halle' | 'gegner' | 'ausbau' }. */
import type { HubBuildingId } from '@/shared/ids';
import { BuildingPanel, type TabSpec } from '../shared/base';
import { buildingTabSpec } from '../shared/buildingTab';
import { ArenaTab } from './arenaTab';
import { SpawnTab } from './spawnTab';

export class TrainingPanel extends BuildingPanel {
  override title = 'Trainingshalle';
  protected readonly building: HubBuildingId = 'training';

  protected contentTabs(): TabSpec[] {
    return [
      { id: 'halle', label: 'Übungsplatz', icon: 'training', create: (host, scope) => new ArenaTab(host, scope) },
      { id: 'gegner', label: 'Gegner', icon: 'skull', create: (host, scope) => new SpawnTab(host, scope) },
    ];
  }

  protected buildTab(): TabSpec {
    return buildingTabSpec();
  }
}
