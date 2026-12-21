/** Panel 'artifact' — Artefaktkammer. Params: `tab` (identifizieren | verbessern | resonanzen | fuegen | ausbau). */
import { ECONOMY } from '@/data/content/items/economy';
import { FEATURE } from '@/meta';
import { buildingTab } from '../shared/buildingTab';
import { CraftingPanel, UPGRADE_TAB, type TabSpec } from '../shared/panel';
import { recipesTab } from '../shared/recipesTab';
import { identifyTab, improveTab, resonanceTab } from './tabs';

export class ArtifactPanel extends CraftingPanel {
  override title = 'Artefaktkammer';
  protected readonly building = 'artifact' as const;

  protected tabSpecs(): TabSpec[] {
    return [
      {
        id: 'identifizieren',
        label: 'Identifizieren',
        icon: 'eye',
        feature: FEATURE.ART_IDENTIFY,
        what: 'Artefakte identifizieren',
        lockedHint: 'Eine Schriftrolle der Identifikation wirkt auch ohne die Kammer.',
        // a scroll of identification works without the building
        bypass: (p) => (p.consumables[ECONOMY.identifyScroll] ?? 0) > 0,
        build: identifyTab,
      },
      { id: 'verbessern', label: 'Verbessern', icon: 'upgrade', feature: `${FEATURE.ART_UPGRADE}.1`, what: 'Artefakte verstärken', build: improveTab },
      { id: 'resonanzen', label: 'Resonanzen', icon: 'link', feature: FEATURE.ART_RESONANCE, what: 'Resonanzen einsehen', lockedHint: 'Resonanzen wirken auch unerkannt – die Kammer macht sie nur sichtbar.', build: resonanceTab },
      {
        id: 'fuegen',
        label: 'Fügen',
        icon: 'relic',
        build: (host) =>
          recipesTab(host, {
            groups: ['artifact', 'material'],
            verb: 'Fügen',
            revealTitle: 'Neu gefügt',
            empty: { icon: 'relic', title: 'Keine Rezepte', text: 'Der Artefaktmeister kennt noch keine Fügungen.' },
          }),
      },
      { id: UPGRADE_TAB, label: 'Ausbau', icon: 'tower', build: buildingTab },
    ];
  }
}
