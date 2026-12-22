/**
 * Flüsterwald environment kit: haunted ancient forest with temple ruins, mist and bioluminescent plants.
 *
 *   look.ts    themes: species, bank, light pools, haze        stage.ts   framing pieces added to a layout
 *   moods.ts   light profiles and ground plates                props.ts   registration of every kit piece
 *   growth / trees / flora / ruins / gates / camp.ts           generators
 *
 * The engine is ../../ink (docs/lookdev/A/LOOK.md).
 */
import { registerEnvironmentKit } from '../../environment';
import { InkEnvironment } from '../../ink/inkEnvironment';
import { fluesterwaldLook } from './look';
import { registerFluesterwaldProps } from './props';
import { stageLayout } from './stage';

for (const scene of ['fluesterwald', 'benchmark']) {
  registerEnvironmentKit(scene, (layout, ctx) => {
    registerFluesterwaldProps();
    return new InkEnvironment(stageLayout(layout), ctx, fluesterwaldLook(layout));
  });
}
