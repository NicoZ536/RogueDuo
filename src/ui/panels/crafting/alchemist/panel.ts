/** Panel 'alchemist' — Alchemielabor. Params: `tab` (traenke | elixiere | schriftrollen | material | ausbau). */
import { FEATURE } from '@/meta';
import { buildingTab } from '../shared/buildingTab';
import { materialsTab } from '../shared/materialsTab';
import { CraftingPanel, UPGRADE_TAB, type TabSpec } from '../shared/panel';
import { scrollsTab } from './scrollsTab';
import { elixirsTab, potionsTab } from './tabs';

export class AlchemistPanel extends CraftingPanel {
  override title = 'Alchemielabor';
  protected readonly building = 'alchemist' as const;

  protected tabSpecs(): TabSpec[] {
    return [
      { id: 'traenke', label: 'Tränke', icon: 'potion', feature: FEATURE.ALCH_POTIONS, what: 'Tränke', lockedHint: 'Den Heiltrank habt ihr auch ohne Labor immer dabei.', build: potionsTab },
      { id: 'elixiere', label: 'Elixiere', icon: 'elixir', feature: FEATURE.ALCH_ELIXIRS, what: 'Elixiere', lockedHint: 'Elixiere wirken während einer ganzen Expedition.', build: elixirsTab },
      { id: 'schriftrollen', label: 'Schriftrollen', icon: 'scroll', feature: FEATURE.ALCH_SCROLLS, what: 'Schriftrollen', lockedHint: 'Gefundene Schriftrollen lassen sich erst mit dem Laboratorium anwenden und nachschreiben.', build: scrollsTab },
      {
        id: 'material',
        label: 'Material',
        icon: 'herb',
        build: (host) =>
          materialsTab(host, {
            convertLabel: 'Umwandeln',
            verb: 'Umwandeln',
            convertFeature: FEATURE.ALCH_TRANSMUTE,
            convertWhat: 'Materialien umwandeln',
            emptyRecipes: { icon: 'herb', title: 'Keine Umwandlung', text: 'Die Alchemistin kennt noch keine Umwandlungen.' },
          }),
      },
      { id: UPGRADE_TAB, label: 'Ausbau', icon: 'tower', build: buildingTab },
    ];
  }
}
