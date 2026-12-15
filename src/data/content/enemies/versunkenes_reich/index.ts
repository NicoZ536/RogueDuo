/**
 * Das versunkene Königreich (vr) — enemy content: nine regular enemies, two seal wardens, the main boss and the
 * projectiles / zones their attacks reference. Importing this module registers everything in the DB.
 *
 * Engine and art requirements: docs/regions/versunkenes_reich.md.
 */
import { DB } from '../../../registry';
import type { BossDef, EnemyDef } from '../../../types';
import { BOSS_LETZTER_KOENIG } from './boss';
import { VR_ENEMIES_STAGE1 } from './enemies_stage1';
import { VR_ENEMIES_STAGE2 } from './enemies_stage2';
import { VR_PROJECTILES, VR_ZONES } from './projectiles';
import { VR_WARDENS } from './wardens';

/** The nine regular enemies of the region (roster order of docs/REGION_BRIEFS.md §3.3). */
export const VR_ENEMIES: EnemyDef[] = [...VR_ENEMIES_STAGE1, ...VR_ENEMIES_STAGE2];
/** Seal wardens followed by the main boss. */
export const VR_BOSSES: BossDef[] = [...VR_WARDENS, BOSS_LETZTER_KOENIG];

DB.projectiles.addAll(VR_PROJECTILES);
DB.zones.addAll(VR_ZONES);
DB.enemies.addAll(VR_ENEMIES);
DB.enemies.addAll(VR_BOSSES);

export { BOSS_LETZTER_KOENIG, VR_PROJECTILES, VR_WARDENS, VR_ZONES };
