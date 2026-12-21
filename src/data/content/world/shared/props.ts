/** Generic props usable in every region and in the hub (PropDef.id = visual). */
import type { PropDef } from '../../../types';

export const GENERIC_PROPS: PropDef[] = [
  { id: 'urn', visual: 'urn', radius: 0.35, destructible: { hp: 10, loot: 'loot_prop' } },
  { id: 'crate', visual: 'crate', radius: 0.5, destructible: { hp: 22, loot: 'loot_prop' } },
  { id: 'campfire', visual: 'campfire', radius: 0.5 },
  { id: 'banner', visual: 'banner', radius: 0 },
  { id: 'bones', visual: 'bones', radius: 0 },
  { id: 'tent', visual: 'tent', radius: 1.2 },
];
