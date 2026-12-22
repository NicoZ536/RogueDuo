/** Das versunkene Königreich: environment kit for all themes and arenas of the scene, and the props of the region. */
import { registerEnvironmentKit } from '../../environment';
import { VrEnvironment } from './environment';
import { registerMasonry } from './masonry';
import { registerVersunkenesReichProps } from './props';
import { registerTown } from './town';
import { registerWalls } from './walls';

registerVersunkenesReichProps();
registerWalls();
registerTown();
registerMasonry();
registerEnvironmentKit('versunkenes_reich', (layout, ctx) => new VrEnvironment(layout, ctx, { hazards: () => null, arena: () => null }));
