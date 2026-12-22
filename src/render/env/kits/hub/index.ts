/**
 * Hub kit "Die Letzte Zuflucht". The layout (sim/world/hub_layout.ts) says where things are, dressing.ts adds the keep
 * around them (ramparts, towers, contact shadows, small life), buildings/ grows the seven workshops over their levels.
 */
import { registerEnvironmentKit } from '../../environment';
import { InkEnvironment } from '../../ink/inkEnvironment';
import '../shared';
import { registerHubBuildings } from './buildings';
import { dressRefuge, registerHubProps } from './dressing';
import { refugeLook } from './look';

registerHubBuildings();
registerHubProps();
registerEnvironmentKit('hub', (layout, ctx) => new InkEnvironment(dressRefuge(layout), ctx, refugeLook(layout)));
