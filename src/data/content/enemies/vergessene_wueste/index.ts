/**
 * Content package: enemies of Die vergessene Wüste (vw) — nine regular enemies, the seal wardens
 * vw_mb_grabwaechter and vw_mb_skarabaeenmutter, the main boss boss_sandverschlinger, and the projectiles and
 * zones their attacks reference. Importing this module registers everything.
 *
 * Engine and art requirements: docs/regions/vergessene_wueste.md.
 */
import { DB } from '../../../registry';
import type { BossDef, EnemyDef } from '../../../types';
import { VW_ENEMIES_EARLY } from './enemies_early';
import { VW_ENEMIES_LATE } from './enemies_late';
import { VW_MB_GRABWAECHTER } from './grabwaechter';
import { VW_BOSS_MECHANICS } from './mechanics';
import { VW_PROJECTILES } from './projectiles';
import { BOSS_SANDVERSCHLINGER } from './sandverschlinger';
import { VW_MB_SKARABAEENMUTTER } from './skarabaeenmutter';
import { VW_ZONES } from './zones';

/** The nine regular enemies in roster order (REGION_BRIEFS §5.3). */
export const VW_ENEMIES: EnemyDef[] = [...VW_ENEMIES_EARLY, ...VW_ENEMIES_LATE];
/** Seal wardens (finale of vw_exp1 / vw_exp2). */
export const VW_MINIBOSSES: BossDef[] = [VW_MB_GRABWAECHTER, VW_MB_SKARABAEENMUTTER];
/** Main boss (finale of vw_exp3). */
export const VW_BOSS: BossDef = BOSS_SANDVERSCHLINGER;
/** Wardens and main boss. */
export const VW_BOSSES: BossDef[] = [...VW_MINIBOSSES, VW_BOSS];

export { VW_BOSS_MECHANICS, VW_PROJECTILES, VW_ZONES };
export type { VwMechanicSpec } from './mechanics';

DB.projectiles.addAll(VW_PROJECTILES);
DB.zones.addAll(VW_ZONES);
DB.enemies.addAll(VW_ENEMIES);
DB.enemies.addAll(VW_BOSSES);
