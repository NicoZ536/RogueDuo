/**
 * Region content: Der Abgrund (ab) — enemies, seal wardens, main boss, their projectiles and zones.
 * Importing this module registers everything in the DB (one import, no further calls needed).
 */
import { DB } from '../../../registry';
import type { BossDef, EnemyDef } from '../../../types';
import { BOSS_STIMME_DER_LEERE } from './boss';
import { AB_ENEMY_PROJECTILES, AB_ENEMY_ZONES } from './projectiles_zones';
import { AB_AUX_ENEMIES, AB_ROSTER_GRUBE } from './roster_grube';
import { AB_ROSTER_RAND } from './roster_rand';
import { AB_WARDENS } from './wardens';

/** The nine regular enemies of the region (docs/REGION_BRIEFS.md §6.3). */
export const AB_ENEMIES: EnemyDef[] = [...AB_ROSTER_RAND, ...AB_ROSTER_GRUBE];
export const AB_BOSSES: BossDef[] = [...AB_WARDENS, BOSS_STIMME_DER_LEERE];
/** Everything this module registers in DB.enemies. */
export const AB_ALL_ENEMY_DEFS: (EnemyDef | BossDef)[] = [...AB_ENEMIES, ...AB_AUX_ENEMIES, ...AB_BOSSES];

DB.projectiles.addAll(AB_ENEMY_PROJECTILES);
DB.zones.addAll(AB_ENEMY_ZONES);
DB.enemies.addAll(AB_ALL_ENEMY_DEFS);

export { AB_AUX_ENEMIES, AB_ENEMY_PROJECTILES, AB_ENEMY_ZONES, AB_WARDENS, BOSS_STIMME_DER_LEERE };
export * from './wiring';
