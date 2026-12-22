/**
 * Aschelande creatures. One file per creature, clip sets in clips/. Heights after EnemyDef.scale: swarm 0.6 m,
 * soldiers 1.8 to 2 m, magma colossus almost 5 m, slag beast over 5 m at the ridge, ash priest 4.1 m, Malgrath 7.4 m.
 */
import { registerModelRecipe } from '../../registry';
import { aschenseherin } from './aschenseherin';
import { aschepriester } from './aschepriester';
import { aschling } from './aschling';
import './clips';
import { funkenschleuderer } from './funkenschleuderer';
import { glutrufer } from './glutrufer';
import { glutsoldat } from './glutsoldat';
import { magmakoloss } from './magmakoloss';
import { malgrath } from './malgrath';
import { russklinge } from './russklinge';
import { schlackenbestie } from './schlackenbestie';
import { schlackenschild } from './schlackenschild';
import { zundertraeger } from './zundertraeger';

export { AL, AL_PALETTE } from './shared';

registerModelRecipe('al_aschling', aschling);
registerModelRecipe('al_glutsoldat', glutsoldat);
registerModelRecipe('al_schlackenschild', schlackenschild);
registerModelRecipe('al_funkenschleuderer', funkenschleuderer);
registerModelRecipe('al_aschenseherin', aschenseherin);
registerModelRecipe('al_glutrufer', glutrufer);
registerModelRecipe('al_russklinge', russklinge);
registerModelRecipe('al_magmakoloss', magmakoloss);
registerModelRecipe('al_zundertraeger', zundertraeger);
registerModelRecipe('al_mb_schlackenbestie', schlackenbestie);
registerModelRecipe('al_mb_aschepriester', aschepriester);
registerModelRecipe('boss_malgrath', malgrath);
