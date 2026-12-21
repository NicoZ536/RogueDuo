/**
 * Flüsterwald (fw) — the nine regular enemies, the two seal wardens and the main boss, plus the projectiles and
 * zones their attacks use. Importing this module registers everything.
 */
import { DB } from '../../../registry';
import type { BossDef, EnemyDef } from '../../../types';
import { BOSS_WALDHUETER } from './boss';
import { FW_ROSTER_A } from './roster_a';
import { FW_ROSTER_B } from './roster_b';
import { FW_PROJECTILES, FW_ZONES } from './shared';
import { FW_MB_DORNENKOENIGIN, FW_MB_HOHLER_RITTER, FW_WARDENS } from './wardens';

/** The nine regular enemies of the region (docs/CONTENT_IDS.md). */
export const FW_ENEMIES: EnemyDef[] = [...FW_ROSTER_A, ...FW_ROSTER_B];
/** Seal wardens followed by the main boss. */
export const FW_BOSSES: BossDef[] = [...FW_WARDENS, BOSS_WALDHUETER];

export { FW_PROJECTILES, FW_ZONES, FW_WARDENS, FW_MB_DORNENKOENIGIN, FW_MB_HOHLER_RITTER, BOSS_WALDHUETER };

DB.projectiles.addAll(FW_PROJECTILES);
DB.zones.addAll(FW_ZONES);
DB.enemies.addAll(FW_ENEMIES);
DB.enemies.addAll(FW_BOSSES);
