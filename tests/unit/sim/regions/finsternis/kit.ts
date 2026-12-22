/**
 * Test kit of the Finsternis: the AI kit plus the region's world content, arenas of the real generator and level-fit
 * characters. The bot that plays the region's rules lives in ./bot.
 */
import '../../../../../src/sim';
import '../../../../../src/data/content/world';
import { finalizeRegistry } from '../../../../../src/data/registry';
import type { BossDef, EnemyAttackDef } from '../../../../../src/data/types';
import type { PlayerLoadout, RoomLayout } from '../../../../../src/sim/api';
import { generateRoom, type RoomRequest } from '../../../../../src/sim/world/roomgen';
import { item } from '../../helpers';
import { DB, loadout } from '../../ai/kit';

finalizeRegistry();
export * from '../../ai/kit';

export const RICHTER = 'fi_mb_seelenrichter';
export const KOLOSS = 'fi_mb_knochenkoloss';
export const NHAROS = 'boss_nharos';
export const LEVEL: Record<string, number> = { [RICHTER]: 52, [KOLOSS]: 56, [NHAROS]: 60 };
export type ClassKey = 'vernichter' | 'arkanistin';

export function room(over: Partial<RoomRequest> = {}): RoomLayout {
  return generateRoom({ scene: 'finsternis', region: DB.regions.get('finsternis'), roomType: 'combat', roomId: 1, exits: 2, seed: 1, ...over });
}
export function arenaOf(bossId: string, seed = 3): RoomLayout {
  const def = DB.enemies.get(bossId) as BossDef;
  return room({ roomType: def.category === 'boss' ? 'boss' : 'miniboss', arena: def.arena, exits: 1, seed });
}
/** The attack definition of an enemy or boss. */
export function atkOf(enemyId: string, attackId: string): EnemyAttackDef {
  const a = DB.enemies.get(enemyId).attacks.find((q) => q.id === attackId);
  if (!a) throw new Error(`${enemyId}: ${attackId}`);
  return a;
}

/** Level-fit character after docs/BALANCE.md §3.2: weapon, damage growth, health and armour. No talents, no boons. */
export function fighter(classId: ClassKey, level: number): PlayerLoadout {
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
