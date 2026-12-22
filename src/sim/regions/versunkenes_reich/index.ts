/**
 * Das versunkene Königreich — everything the simulation needs for region 'versunkenes_reich'. Importing this module
 * registers hazard / effect / modifier scripts, enemy behaviour, attack patterns, boss mechanics, the room generator
 * and the arenas. Requirements and rules: docs/regions/versunkenes_reich.md.
 */
import './hazards';
import './effects';
import './patterns';
import './patterns_wardens';
import './patterns_boss';
import './enemies';
import './boss_ai';
import './mechanics';
import './puzzle';
import './gen/build';
import './gen/arenas';
