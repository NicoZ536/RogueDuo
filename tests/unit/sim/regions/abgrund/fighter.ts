import { DB } from '../../ai/kit';
import type { PlayerLoadout } from '../../../../../src/sim/api';
import { item } from '../../helpers';
import { loadout } from '../../ai/kit';

/**
 * Level-fit character after docs/BALANCE.md §3.2: weapon, damage growth, +80 % health until level 60 and the armour of
 * its item slots. No talents, no resistances, no boons.
 */
export function fighter(classId: 'vernichter' | 'arkanistin', level: number): PlayerLoadout {
  const family = DB.classes.get(classId).weapons[0];
  const base = `t_weapon_${family}`;
  if (!DB.itemBases.has(base)) DB.itemBases.add({ id: base, name: base, kind: 'weapon', weaponFamily: family, implicit: [], icon: '' });
  return loadout(classId, {
    level,
    items: [
      item(base, {
        ilvl: level,
        implicit: [
          { stat: 'weaponDamage', op: 'add', value: 8 + 2.75 * (level - 1) },
          { stat: 'power', op: 'add', value: 0.022 * (level - 1) },
          { stat: 'maxHp', op: 'more', value: (0.8 / 59) * (level - 1) },
          { stat: 'armor', op: 'add', value: 2 * (level - 1) },
          { stat: 'potionCharges', op: 'add', value: 3 },
        ],
      }),
    ],
  });
}
