/**
 * Finsternis (fi) — enemy content module. Importing this file once registers the region's projectiles, zones,
 * nine regular enemies, the two seal wardens and boss_nharos.
 */
import { DB } from '../../../registry';
import type { BossDef, EnemyDef } from '../../../types';
import { BOSS_NHAROS } from './boss_nharos';
import { FI_PROJECTILES, FI_ZONES } from './defs';
import { FI_HELPERS } from './helpers';
import { FI_REGULAR_A } from './regular_a';
import { FI_REGULAR_B } from './regular_b';
import { FI_WARDENS } from './wardens';

/** The nine regular enemies (roster of docs/REGION_BRIEFS.md §7.3). */
export const FI_ENEMIES: EnemyDef[] = [...FI_REGULAR_A, ...FI_REGULAR_B];
/** Seal wardens followed by the main boss. */
export const FI_BOSSES: BossDef[] = [...FI_WARDENS, BOSS_NHAROS];

DB.projectiles.addAll(FI_PROJECTILES);
DB.zones.addAll(FI_ZONES);
DB.enemies.addAll(FI_ENEMIES);
DB.enemies.addAll(FI_BOSSES);
DB.enemies.addAll(FI_HELPERS);

export { BOSS_NHAROS, FI_HELPERS, FI_PROJECTILES, FI_WARDENS, FI_ZONES };
export { NHAROS_ANCHORS, NHAROS_ATTACKS } from './nharos_attacks';
export { FI_CUSTOM_PATTERNS, FI_CUSTOM_VFX, FI_LIBRARY_PATTERNS, FI_MECHANICS, FI_PHASE_SCRIPTS } from './mechanics';
export type { FiMechanicSpec } from './mechanics';
