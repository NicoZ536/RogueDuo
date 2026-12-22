/**
 * Creatures of the sunken kingdom — "Kupferstich" look. One file per creature or family; this file only registers
 * them. Final heights (recipe × EnemyDef.scale): crawler 0.9 m, infantry 1.9 to 2.6 m, colossus 4.2 m, the two seal
 * wardens 6.3 m, the King 7.4 m on his feet.
 */
import { registerModelRecipe } from '../../registry';
import './clips';
import { aalschatten, schlickkriecher } from './crawlers';
import { gezeitenweberin, laternenqualle } from './drifters';
import { gardist } from './gardist';
import { gezeitenwaechter } from './gezeitenwaechter';
import { glockenlaeuter } from './glockenlaeuter';
import { harpunier } from './harpunier';
import { hofdame } from './hofdame';
import { koenig } from './koenig';
import { korallenkoloss } from './korallenkoloss';
import { lean } from './lean';
import { muschelritter } from './muschelritter';

registerModelRecipe('vr_schlickkriecher', lean(schlickkriecher, 2));
registerModelRecipe('vr_ertrunkener_gardist', lean(gardist, 2));
registerModelRecipe('vr_muschelritter', lean(muschelritter, 2));
registerModelRecipe('vr_harpunier', lean(harpunier, 2));
registerModelRecipe('vr_laternenqualle', lean(laternenqualle, 2));
registerModelRecipe('vr_gezeitenweberin', lean(gezeitenweberin, 2));
registerModelRecipe('vr_glockenlaeuter', lean(glockenlaeuter, 2));
registerModelRecipe('vr_aalschatten', lean(aalschatten, 2));
registerModelRecipe('vr_korallenkoloss', lean(korallenkoloss, 1));
registerModelRecipe('vr_mb_gezeitenwaechter', lean(gezeitenwaechter, 1));
registerModelRecipe('vr_mb_ertrunkene_hofdame', lean(hofdame, 1));
registerModelRecipe('boss_letzter_koenig', koenig);
