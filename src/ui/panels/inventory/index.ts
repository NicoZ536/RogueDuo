/**
 * Panels 'inventory' and 'character' (see docs/UI_GUIDE.md §5). Importing this module registers both panels.
 *
 *   import '@/ui/panels/inventory';
 *   ui.openPanel('inventory', { tab: 'supplies' });
 *   ui.openPanel('character', { tab: 'stats' });
 */
import './inventory.css';
import './character.css';
import { registerPanel } from '../../core/registry';
import { CharacterPanel } from './characterPanel';
import { InventoryPanel } from './inventoryPanel';

registerPanel('inventory', (ctx, params) => new InventoryPanel(ctx, params));
registerPanel('character', (ctx, params) => new CharacterPanel(ctx, params));

export { InventoryPanel } from './inventoryPanel';
export { CharacterPanel, type CharacterTab } from './characterPanel';
export { InventoryActions } from './actions';
export { equipBlockReason, EQUIP_BLOCKED_TEXT, type InventoryTab } from './model';
export { equipCosmetic, unequipCosmetic, equippedCosmetic, cosmeticGroups, COSMETIC_SLOT, type CosmeticKind } from './cosmetics';
