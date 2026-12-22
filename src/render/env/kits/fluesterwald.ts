/**
 * Flüsterwald environment kit: haunted ancient forest with temple ruins, mist and bioluminescent plants. The look
 * tables live in fw/look.ts, moods in fw/moods.ts, pieces in fluesterwaldProps.ts; the engine is ../ink.
 */
import { registerEnvironmentKit } from '../environment';
import { InkEnvironment } from '../ink/inkEnvironment';
import { registerFluesterwaldProps } from './fluesterwaldProps';
import { fluesterwaldLook } from './fw/look';

for (const scene of ['fluesterwald', 'benchmark']) {
  registerEnvironmentKit(scene, (layout, ctx) => {
    registerFluesterwaldProps();
    return new InkEnvironment(layout, ctx, fluesterwaldLook(layout));
  });
}
