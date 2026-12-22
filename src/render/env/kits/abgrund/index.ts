/**
 * Environment kit of the abyss: plates of crystal and palace that hang over nothing, and under everything the black
 * sun, held by six chains.
 *
 *   look.ts    themes: plate, contact shadows, haze       stage.ts      edges, mirrors, what hangs around the room
 *   moods.ts   light profiles and arena phases            floors.ts     laid floors and inlaid rings
 *   layer.ts / layerShader.ts / cells.ts  the drop, decks of chain, glass, cracks
 *   drifters.ts  everything that floats                   weather.ts    dust that rises, drops that fall upwards
 *   arena.ts   organ, chains, stars in the mirrors        props.ts      registration of every piece
 *   environment.ts  the live room
 */
import { registerEnvironmentKit } from '../../environment';
import { AbgrundEnvironment } from './environment';
import { registerAbgrundProps } from './props';

registerAbgrundProps();
registerEnvironmentKit('abgrund', (layout, ctx) => new AbgrundEnvironment(layout, ctx));
