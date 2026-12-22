/** Das Reich der Finsternis: environment kit for all themes and arenas of the scene, and the props of the region. */
import { registerEnvironmentKit } from '../../environment';
import { registerArenaProps } from './arenaProps';
import { FiEnvironment } from './environment';
import { registerWays } from './masonry';
import { registerFinsternisProps } from './props';
import { registerTown } from './town';
import { registerWalls } from './walls';

registerFinsternisProps();
registerWalls();
registerWays();
registerTown();
registerArenaProps();
registerEnvironmentKit('finsternis', (layout, ctx) => new FiEnvironment(layout, ctx));
