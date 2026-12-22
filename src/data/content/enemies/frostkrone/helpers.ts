/**
 * Frostkrone — bodies that belong to a mechanic instead of the bestiary: the block of ice around a caught player
 * (mechanic fk_ice_prison). It never acts, gives nothing and appears in no spawn pool.
 */
import type { EnemyDef } from '../../../types';

export const FK_EISBLOCK: EnemyDef = {
  id: 'fk_eisblock',
  name: 'Eisblock',
  region: 'frostkrone',
  category: 'turret',
  desc: 'Eis, das sich um einen Lebenden geschlossen hat. Darin schlägt noch etwas.',
  weakness: 'Feuer schmilzt ihn doppelt so schnell.',
  model: 'fk_eisblock',
  scale: 1,
  radius: 1,
  hp: 100, // replaced by blockHpPctBossHp of the attack
  damage: 0,
  speed: 0,
  armor: 0,
  // the region adds +0.5 frost / −0.25 fire: fire ends up doubled, frost neutral
  resist: { fire: -0.75, frost: -0.5 },
  ccResist: 1,
  statusImmune: ['chill', 'freeze', 'burn', 'bleed', 'poison', 'fear', 'confuse', 'root', 'stun', 'slow'],
  xp: 0,
  threat: 0,
  ai: { archetype: 'turret', params: {} },
  attacks: [],
  tags: ['ice', 'helper'],
};
