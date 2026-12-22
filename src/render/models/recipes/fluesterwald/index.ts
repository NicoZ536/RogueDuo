/**
 * Flüsterwald creatures — "Kupferstich" look. One file per creature or family; this file only registers them.
 * Recipe scales are chosen against EnemyDef.scale so that the heights of docs/lookdev/A/LOOK.md come out:
 * swarm about 1.4 m, regulars 1.8 to 2.4 m, the Old Stag and the wardens 2.9 to 3.5 m, the keeper almost 7 m.
 */
import { registerModelRecipe } from '../../registry';
import { dornenkoenigin } from './dornenkoenigin';
import { dornling } from './dornling';
import { irrlicht, sporenschuetze } from './fungi';
import { alterHirsch } from './hirsch';
import { hohlerRitter } from './hohlerRitter';
import { moderwolf } from './moderwolf';
import { nebelhexe } from './nebelhexe';
import { borkenwaechter, wurzelmutter } from './roots';
import { schattenpirscher } from './schattenpirscher';
import { waldhueter } from './waldhueter';

export { FW_PALETTE } from './shared';

registerModelRecipe('fw_dornling', dornling);
registerModelRecipe('fw_moderwolf', moderwolf);
registerModelRecipe('fw_sporenschuetze', sporenschuetze);
registerModelRecipe('fw_borkenwaechter', borkenwaechter);
registerModelRecipe('fw_irrlicht', irrlicht);
registerModelRecipe('fw_nebelhexe', nebelhexe);
registerModelRecipe('fw_wurzelmutter', wurzelmutter);
registerModelRecipe('fw_schattenpirscher', schattenpirscher);
registerModelRecipe('fw_alter_hirsch', alterHirsch);
registerModelRecipe('fw_mb_dornenkoenigin', dornenkoenigin);
registerModelRecipe('fw_mb_hohler_ritter', hohlerRitter);
registerModelRecipe('boss_waldhueter', waldhueter);
