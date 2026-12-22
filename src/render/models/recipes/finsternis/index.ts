/**
 * Creatures of the realm of darkness — "Kupferstich" look. One file per creature; this file only registers them.
 * Final heights (recipe × EnemyDef.scale): shades 1.6 m, infantry 1.8 to 2.1 m, bone giant 3.6 m, the two wardens
 * 6 m, Nharos 5.5 to 9 m depending on the form he wears.
 */
import { registerModelRecipe } from '../../registry';
import './clips';
import { lean } from '../versunkenes_reich/lean';
import { kettenanker, laternenkern, partnerschatten } from './helpers';
import { knochenkoloss, kolossHaelfte } from './knochenkoloss';
import { beinpanzer } from './beinpanzer';
import { finsternispriester } from './priester';
import { gebeinriese } from './gebeinriese';
import { klageglocke } from './klageglocke';
import { nharos } from './nharos';
import { rippenschuetze } from './rippenschuetze';
import { schemen } from './schemen';
import { seelenhaescher } from './seelenhaescher';
import { seelenrichter } from './seelenrichter';
import { stadtwache } from './stadtwache';
import { totenrufer } from './totenrufer';

registerModelRecipe('fi_schemen', lean(schemen, 2));
registerModelRecipe('fi_stadtwache', lean(stadtwache, 2));
registerModelRecipe('fi_beinpanzer', lean(beinpanzer, 2));
registerModelRecipe('fi_rippenschuetze', lean(rippenschuetze, 2));
registerModelRecipe('fi_finsternispriester', lean(finsternispriester, 2));
registerModelRecipe('fi_totenrufer', lean(totenrufer, 2));
registerModelRecipe('fi_seelenhaescher', lean(seelenhaescher, 2));
registerModelRecipe('fi_gebeinriese', lean(gebeinriese, 2));
registerModelRecipe('fi_klageglocke', lean(klageglocke, 2));
registerModelRecipe('fi_mb_seelenrichter', lean(seelenrichter, 1));
registerModelRecipe('fi_mb_knochenkoloss', lean(knochenkoloss, 1));
registerModelRecipe('fi_koloss_haelfte', lean(kolossHaelfte, 1));
registerModelRecipe('boss_nharos', lean(nharos, 1));
registerModelRecipe('fi_laternenkern', lean(laternenkern, 1));
registerModelRecipe('fi_partnerschatten', lean(partnerschatten, 2));
registerModelRecipe('fi_kettenanker', lean(kettenanker, 1));
