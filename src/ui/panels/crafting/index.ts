/**
 * Hub building panels 'smith', 'alchemist' and 'artifact' (see docs/UI_GUIDE.md §5).
 * Importing this module registers the three panels; the app opens them with ui.openPanel('smith', { tab }).
 */
import './crafting.css';
import { registerPanel } from '../../core/registry';
import { AlchemistPanel } from './alchemist/panel';
import { ArtifactPanel } from './artifact/panel';
import { SmithPanel } from './smith/panel';

registerPanel('smith', (ctx, params) => new SmithPanel(ctx, params));
registerPanel('alchemist', (ctx, params) => new AlchemistPanel(ctx, params));
registerPanel('artifact', (ctx, params) => new ArtifactPanel(ctx, params));

export { SmithPanel, AlchemistPanel, ArtifactPanel };
export { CraftingPanel, UPGRADE_TAB, type TabSpec, type TabHost, type TabView } from './shared/panel';
export { ItemPicker, PAGE_SIZE, type ItemPickerOptions } from './shared/itemPicker';
export { collectItems, filterEntries, type PickerEntry, type PickerFilter } from './shared/model';
