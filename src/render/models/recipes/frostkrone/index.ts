/**
 * Frostkrone creatures. One file per creature, clip sets in clips/. Heights after EnemyDef.scale: frostling 0.5 m,
 * guards 1.8 to 2.1 m, glacier tusker 2.9 m, ice guard 5.8 m, frost wyrm 6 m at the raised head (14 m long), Ylvara 7.3 m.
 */
import { registerModelRecipe } from '../../registry';
import './clips';
import { eisblock } from './eisblock';
import { eisgardist } from './eisgardist';
import { firnschleicher } from './firnschleicher';
import { frostling } from './frostling';
import { frostwyrm } from './frostwyrm';
import { gletscherhauer } from './gletscherhauer';
import { gletscherschild } from './gletscherschild';
import { kaeltelicht } from './kaeltelicht';
import { klagefrau } from './klagefrau';
import { reifklinge } from './reifklinge';
import { schneeweberin } from './schneeweberin';
import { ylvara } from './ylvara';
import { zapfenschuetze } from './zapfenschuetze';

export { FM, FK_PALETTE } from './shared';

registerModelRecipe('fk_frostling', frostling);
registerModelRecipe('fk_reifklinge', reifklinge);
registerModelRecipe('fk_gletscherschild', gletscherschild);
registerModelRecipe('fk_zapfenschuetze', zapfenschuetze);
registerModelRecipe('fk_schneeweberin', schneeweberin);
registerModelRecipe('fk_klagefrau', klagefrau);
registerModelRecipe('fk_firnschleicher', firnschleicher);
registerModelRecipe('fk_gletscherhauer', gletscherhauer);
registerModelRecipe('fk_kaeltelicht', kaeltelicht);
registerModelRecipe('fk_mb_eisgardist', eisgardist);
registerModelRecipe('fk_mb_frostwyrm', frostwyrm);
registerModelRecipe('fk_eisblock', eisblock);
registerModelRecipe('boss_ylvara', ylvara);
