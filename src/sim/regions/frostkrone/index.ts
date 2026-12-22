/**
 * Region Frostkrone: everything the simulation needs beyond the shared engine. Importing this module registers the
 * hazard scripts, attack patterns, enemy behaviour, boss mechanics, effects, modifiers, the soul puzzle and the room
 * generator. Requirements and file references: docs/regions/frostkrone.md.
 */
import './hazards';
import './collapse';
import './props';
import './patterns';
import './patterns_boss';
import './patterns_ylvara';
import './enemies';
import './arena_state';
import './prison';
import './tjark';
import './ylvara';
import './modifiers';
import './puzzle';
import './gen/build';
import './gen/arenas';
