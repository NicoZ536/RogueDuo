/**
 * Shared SummonDefs that belong to no class (ids per docs/CONTENT_IDS.md): 'summon_doppelgaenger' is summoned by
 * items. Class companions are defined in the class's own defs.ts, never here as well. Classes summon them through ability scripts or
 * `{ op: 'summon' }` effects. Stats are fractions of the owner's stats (see src/sim/abilities/summons.ts).
 */
import { DB } from '../../registry';
import type { SummonDef } from '../../types';

const SUMMONS: SummonDef[] = [
  {
    id: 'summon_doppelgaenger',
    name: 'Doppelgänger',
    model: 'summon_doppelgaenger',
    radius: 0.45,
    hpPct: 0.5,
    damageCoeff: 0,
    speed: 0,
    duration: 6,
    cap: 1,
    ai: 'decoy',
    attack: { range: 0, cooldown: 99, windup: 0, dtype: 'shadow' },
    tags: ['summon', 'decoy'],
    taunt: true,
    onDeath: [
      { op: 'damage', coeff: 1.2, dtype: 'shadow', target: 'aoeTarget', radius: 3, tags: ['aoe', 'explosive'] },
      { op: 'vfx', fx: 'explosion_shadow', at: 'target', scale: 3 },
    ],
  },
];

DB.summons.addAll(SUMMONS);
