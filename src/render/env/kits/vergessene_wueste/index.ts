/** Die vergessene Wüste: environment kit for all themes and arenas of the scene, and the props of the region. */
import { registerEnvironmentKit } from '../../environment';
import { registerArenaProps } from './arena';
import { registerSignalProps } from './signals';
import { VwEnvironment } from './environment';
import { registerVergesseneWuesteProps } from './props';
import { registerRocks } from './rocks';
import { registerWalls } from './walls';

registerVergesseneWuesteProps();
registerWalls();
registerRocks();
registerArenaProps();
registerSignalProps();
registerEnvironmentKit('vergessene_wueste', (layout, ctx) => new VwEnvironment(layout, ctx));
