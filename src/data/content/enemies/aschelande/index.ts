/**
 * Aschelande (al) — enemies, seal wardens and the main boss, plus the projectiles / zones their attacks use.
 * Importing this module registers everything (nine regular enemies, two wardens, boss_malgrath).
 */
import { DB } from '../../../registry';
import type { BossDef, EnemyDef } from '../../../types';
import { BOSS_MALGRATH } from './malgrath';
import { AL_ROSTER_STAGE1 } from './roster_stage1';
import { AL_ROSTER_STAGE2 } from './roster_stage2';
import { AL_PROJECTILES, AL_ZONES } from './shared';
import { AL_WARDENS } from './wardens';

/** The nine regular enemies of the region (REGION_BRIEFS §2.3). */
export const AL_ENEMIES: EnemyDef[] = [...AL_ROSTER_STAGE1, ...AL_ROSTER_STAGE2];
/** Seal wardens followed by the main boss. */
export const AL_BOSSES: BossDef[] = [...AL_WARDENS, BOSS_MALGRATH];

export { AL_PROJECTILES, AL_ZONES, AL_WARDENS, BOSS_MALGRATH };

DB.projectiles.addAll(AL_PROJECTILES);
DB.zones.addAll(AL_ZONES);
DB.enemies.addAll(AL_ENEMIES);
DB.enemies.addAll(AL_BOSSES);
