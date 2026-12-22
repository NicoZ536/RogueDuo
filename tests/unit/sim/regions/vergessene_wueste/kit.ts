/** Test kit of Die vergessene Wüste: the AI kit plus the region's world content, its real arenas and level-fit characters. */
import '../../../../../src/data/content/world';
import { finalizeRegistry } from '../../../../../src/data/registry';
import type { BossDef } from '../../../../../src/data/types';
import type { PlayerLoadout, RoomLayout } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import type { Actor } from '../../../../../src/sim/core/entities';
import { generateRoom, type RoomRequest } from '../../../../../src/sim/world/roomgen';
import { item } from '../../helpers';
import { DB, Recorder, loadout, mkRoom, spawn, type RoomOpts } from '../../ai/kit';

finalizeRegistry();

export * from '../../ai/kit';

export const VW = DB.regions.get('vergessene_wueste');
export function room(over: Partial<RoomRequest> = {}): RoomLayout {
  return generateRoom({ scene: VW.id, region: VW, roomType: 'combat', roomId: 1, exits: 2, seed: 1, ...over });
}
export function arenaOf(bossId: string, seed = 3): RoomLayout {
  const def = DB.enemies.get(bossId) as BossDef;
  return room({ roomType: bossId === 'boss_sandverschlinger' ? 'boss' : 'miniboss', arena: def.arena, exits: 1, seed });
}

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

export interface Stage {
  sim: GameSimImpl;
  boss: Actor;
  rec: Recorder;
}
/** A boss in his arena; the players stand where they came in. */
export function stage(bossId: string, team: PlayerLoadout[], o: RoomOpts & { arenaSeed?: number } = {}): Stage {
  const layout = arenaOf(bossId, o.arenaSeed ?? 3);
  const sim = mkRoom(team, layout, { downed: 'coop', seed: 11, ...o });
  const at = layout.tags.boss;
  const boss = spawn(sim.world, bossId, at.x, at.y);
  return { sim, boss, rec: new Recorder(sim) };
}
