/**
 * Frostkrone environment kit: the pass above the mist, the road of the procession, the glacier, the steel fortress
 * and the silent hall under it.
 *
 *   look.ts    themes: plate, contact shadows, haze       stage.ts        walls, rims, mountains, arena dressing
 *   moods.ts   light profiles and arena phases            floors.ts       snow washes and laid floors
 *   layer.ts / layerShader.ts  chasms, ice, cracks, rime  weather.ts      hanging snow, blizzard, diamond dust
 *   ice / field / fortress / beyond.ts  generators        props.ts        registration of every piece
 *   environment.ts  the live room
 */
import { registerEnvironmentKit } from '../../environment';
import { FrostkroneEnvironment } from './environment';
import { registerFrostkroneProps } from './props';

registerFrostkroneProps();
registerEnvironmentKit('frostkrone', (layout, ctx) => new FrostkroneEnvironment(layout, ctx));
