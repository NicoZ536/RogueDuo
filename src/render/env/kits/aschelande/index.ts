/**
 * Aschelande environment kit: ash plain, lava gorge, foundries, chain forge, fortress of the pyres.
 *
 *   look.ts    themes: bank, species, contact shadows, haze    stage.ts   walls, backdrop, arena dressing
 *   moods.ts   light profiles and arena phases                 floors.ts  ground plates and laid floors
 *   lava.ts    melt, cracks, embers      weather.ts  ash, sparks, heat, smoke      environment.ts  the live room
 *   rocks / field / forge / fortress.ts  generators            props.ts   registration of every piece
 */
import { registerEnvironmentKit } from '../../environment';
import { AschelandeEnvironment } from './environment';
import { registerAschelandeProps } from './props';

registerAschelandeProps();
registerEnvironmentKit('aschelande', (layout, ctx) => new AschelandeEnvironment(layout, ctx));
