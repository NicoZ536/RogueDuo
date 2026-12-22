/** Panel 'library' — Bibliothek (Archivarin Selma). Params: { tab?: 'chronik' | 'bestiarium' | 'zustaende' | 'gebiete' | 'sequenzen' | 'statistik' | 'ausbau' }. */
import type { HubBuildingId } from '@/shared/ids';
import { BuildingPanel, type TabSpec } from '../shared/base';
import { buildingTabSpec } from '../shared/buildingTab';
import { BestiaryTab } from './bestiaryTab';
import { CutscenesTab } from './cutscenesTab';
import { LoreTab } from './loreTab';
import { RegionsTab } from './regionsTab';
import { LibraryStatsTab } from './statsTab';
import { StatusTab } from './statusTab';

export class LibraryPanel extends BuildingPanel {
  override title = 'Bibliothek';
  protected readonly building: HubBuildingId = 'library';

  protected contentTabs(): TabSpec[] {
    return [
      { id: 'chronik', label: 'Chronik', icon: 'book', create: (host, scope) => new LoreTab(host, scope) },
      { id: 'bestiarium', label: 'Bestiarium', icon: 'skull', create: (host, scope) => new BestiaryTab(host, scope) },
      { id: 'zustaende', label: 'Zustände', icon: 'curse', create: (host, scope) => new StatusTab(host, scope) },
      { id: 'gebiete', label: 'Gebiete', icon: 'map', create: (host, scope) => new RegionsTab(host, scope) },
      { id: 'sequenzen', label: 'Sequenzen', icon: 'eye', create: (host, scope) => new CutscenesTab(host, scope) },
      { id: 'statistik', label: 'Statistik', icon: 'stats', create: (host, scope) => new LibraryStatsTab(host, scope) },
    ];
  }

  protected buildTab(): TabSpec {
    return buildingTabSpec();
  }
}
