/**
 * Creatures of the forgotten desert — "Kupferstich" look. One file per creature; this file only registers them.
 */
import { registerModelRecipe } from '../../registry';
import './clips';
import { buchkaefer } from './buchkaefer';
import { duenenbrecher } from './duenenbrecher';
import { glasschuetze } from './glasschuetze';
import { grabwaechter } from './grabwaechter';
import { namenloser } from './namenloser';
import { sandlaeufer } from './sandlaeufer';
import { sandschreiber } from './sandschreiber';
import { sandverschlinger } from './sandverschlinger';
import { skarabaeenmutter } from './skarabaeenmutter';
import { stundenwaechter } from './stundenwaechter';
import { truggestalt } from './truggestalt';
import { urnenhueterin } from './urnenhueterin';

registerModelRecipe('vw_buchkaefer', buchkaefer);
registerModelRecipe('vw_sandlaeufer', sandlaeufer);
registerModelRecipe('vw_stundenwaechter', stundenwaechter);
registerModelRecipe('vw_glasschuetze', glasschuetze);
registerModelRecipe('vw_sandschreiber', sandschreiber);
registerModelRecipe('vw_urnenhueterin', urnenhueterin);
registerModelRecipe('vw_truggestalt', truggestalt);
registerModelRecipe('vw_duenenbrecher', duenenbrecher);
registerModelRecipe('vw_namenloser', namenloser);
registerModelRecipe('vw_mb_grabwaechter', grabwaechter);
registerModelRecipe('vw_mb_skarabaeenmutter', skarabaeenmutter);
registerModelRecipe('boss_sandverschlinger', sandverschlinger);
