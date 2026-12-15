/** Panel 'smith' — Schmiede (NPC from HubBuildingDef.npc). Params: `tab` (aufwerten | herstellen | verzaubern | mods | zerlegen | material | ausbau). */
import { FEATURE } from '@/meta';
import { buildingTab } from '../shared/buildingTab';
import { materialsTab } from '../shared/materialsTab';
import { CraftingPanel, UPGRADE_TAB, type TabSpec } from '../shared/panel';
import { recipesTab } from '../shared/recipesTab';
import { enchantTab } from './enchantTab';
import { modsTab } from './modsTab';
import { salvageTab } from './salvageTab';
import { upgradeTab } from './upgradeTab';

export class SmithPanel extends CraftingPanel {
  override title = 'Schmiede';
  protected readonly building = 'smith' as const;

  protected tabSpecs(): TabSpec[] {
    return [
      { id: 'aufwerten', label: 'Aufwerten', icon: 'upgrade', feature: `${FEATURE.SMITH_UPGRADE}.3`, what: 'Aufwerten', build: upgradeTab },
      {
        id: 'herstellen',
        label: 'Herstellen',
        icon: 'anvil',
        feature: FEATURE.SMITH_CRAFT,
        what: 'Schmiedearbeiten',
        build: (host) =>
          recipesTab(host, {
            groups: ['gear', 'master'],
            verb: 'Schmieden',
            revealTitle: 'Frisch geschmiedet',
            segments: [
              { id: 'uncommon', label: 'Ungewöhnlich', match: (v) => v.group === 'gear' && v.rarity === 'uncommon' },
              { id: 'rare', label: 'Selten', match: (v) => v.group === 'gear' && v.rarity === 'rare' },
              { id: 'epic', label: 'Episch', match: (v) => v.group === 'gear' && v.rarity === 'epic' },
              { id: 'master', label: 'Meisterstücke', match: (v) => v.group === 'master' },
            ],
            empty: { icon: 'anvil', title: 'Keine Rezepte', text: 'In dieser Auswahl gibt es derzeit nichts zu schmieden.' },
          }),
      },
      { id: 'verzaubern', label: 'Verzaubern', icon: 'rune3', feature: FEATURE.SMITH_ENCHANT, what: 'Verzauberungen', build: enchantTab },
      { id: 'mods', label: 'Waffenmods', icon: 'gear', feature: FEATURE.SMITH_WEAPONMODS, what: 'Waffenmods', build: modsTab },
      { id: 'zerlegen', label: 'Zerlegen', icon: 'trash', feature: FEATURE.SMITH_SALVAGE, what: 'Zerlegen', build: salvageTab },
      {
        id: 'material',
        label: 'Material',
        icon: 'ingot',
        build: (host) => materialsTab(host, { convertLabel: 'Verarbeiten', verb: 'Verarbeiten', emptyRecipes: { icon: 'ingot', title: 'Keine Verarbeitung', text: 'Der Schmied kennt noch keine Wege, Materialien zu veredeln.' } }),
      },
      { id: UPGRADE_TAB, label: 'Ausbau', icon: 'tower', build: buildingTab },
    ];
  }
}
