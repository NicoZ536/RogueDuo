/** Das versunkene Königreich: environment kit for all themes and arenas of the scene, and the props of the region. */
import { registerEnvironmentKit } from '../../environment';
import { VrEnvironment } from './environment';
import { makeArena } from './arena';
import { registerArenaProps } from './arenaProps';
import { Hazards } from './hazards';
import { registerMasonry } from './masonry';
import { registerVersunkenesReichProps } from './props';
import { registerTown } from './town';
import { registerWalls } from './walls';

registerVersunkenesReichProps();
registerWalls();
registerTown();
registerMasonry();
registerArenaProps();
registerEnvironmentKit('versunkenes_reich', (layout, ctx) => new VrEnvironment(layout, ctx, { hazards: (l, light, arena) => (l.hazards.length > 0 || arena === 'koenig' ? new Hazards(l, light, arena) : null), arena: makeArena }));
