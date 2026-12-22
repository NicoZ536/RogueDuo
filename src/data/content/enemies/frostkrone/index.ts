/**
 * Frostkrone (region 4, prefix `fk`) — enemies, seal wardens, main boss and the projectiles / zones their
 * attacks reference. Importing this module registers everything exactly once.
 * Engine and art requirements: docs/regions/frostkrone.md.
 */
import { DB } from '../../../registry';
import type { BossDef, EnemyDef } from '../../../types';
import { FK_MB_EISGARDIST } from './eisgardist';
import { FK_MB_FROSTWYRM } from './frostwyrm';
import { FK_EISBLOCK } from './helpers';
import { FK_PROJECTILES } from './projectiles';
import { FK_REGULARS_STAGE1 } from './regulars_stage1';
import { FK_REGULARS_STAGE2 } from './regulars_stage2';
import { BOSS_YLVARA } from './ylvara';
import { FK_ZONES } from './zones';

/** The nine regular enemies of the region (order = bestiary order). */
export const FK_ENEMIES: readonly EnemyDef[] = [...FK_REGULARS_STAGE1, ...FK_REGULARS_STAGE2];
/** Seal wardens in story order (finale of fk_exp1, fk_exp2). */
export const FK_WARDENS: readonly BossDef[] = [FK_MB_FROSTWYRM, FK_MB_EISGARDIST];
export const FK_BOSS: BossDef = BOSS_YLVARA;
export const FK_ALL_ENEMIES: readonly (EnemyDef | BossDef)[] = [...FK_ENEMIES, ...FK_WARDENS, FK_BOSS];

export { FK_PROJECTILES, FK_ZONES };

DB.projectiles.addAll(FK_PROJECTILES);
DB.zones.addAll(FK_ZONES);
DB.enemies.addAll(FK_ALL_ENEMIES);
DB.enemies.addAll([FK_EISBLOCK]);
