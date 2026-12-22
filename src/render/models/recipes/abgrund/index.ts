/**
 * Creatures of the abyss — "Kupferstich" look: broken black crystal, palace stone and chain steel, one magenta light
 * from inside. One file per creature (or pair); this file only registers them.
 */
import { registerModelRecipe } from '../../registry';
import { lean } from '../versunkenes_reich/lean';
import './clips';
import { echoschuetze } from './echoschuetze';
import { implosionskeim, schwerkraftweber } from './floaters';
import { kettenschlepper } from './kettenschlepper';
import { kristallhueter } from './kristallhueter';
import { leerenklinge } from './leerenklinge';
import { nachbild } from './nachbild';
import { risswandler } from './risswandler';
import { sereth } from './sereth';
import { spiegelzwilling } from './spiegelzwilling';
import { resonanzkristall, spaltriss } from './rifts';
import { spaltrufer } from './spaltrufer';
import { splitterling } from './splitterling';

registerModelRecipe('ab_splitterling', lean(splitterling, 2));
registerModelRecipe('ab_leerenklinge', lean(leerenklinge, 2));
registerModelRecipe('ab_kristallhueter', lean(kristallhueter, 2));
registerModelRecipe('ab_echoschuetze', lean(echoschuetze, 2));
registerModelRecipe('ab_implosionskeim', lean(implosionskeim, 2));
registerModelRecipe('ab_schwerkraftweber', lean(schwerkraftweber, 2));
registerModelRecipe('ab_spaltrufer', lean(spaltrufer, 2));
registerModelRecipe('ab_spaltriss', lean(spaltriss, 2));
registerModelRecipe('ab_nachbild', lean(nachbild, 2));
registerModelRecipe('ab_kettenschlepper', lean(kettenschlepper, 1));
registerModelRecipe('ab_resonanzkristall', lean(resonanzkristall, 2));
registerModelRecipe('ab_mb_risswandler', lean(risswandler, 1));
registerModelRecipe('ab_mb_spiegelzwilling', lean(spiegelzwilling, 1));
registerModelRecipe('boss_stimme_der_leere', lean(sereth, 1));
