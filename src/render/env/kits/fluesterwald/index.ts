/**
 * Flüsterwald environment kit: haunted ancient forest with temple ruins, mist and bioluminescent plants. The look
 * tables live in look.ts, moods in moods.ts, pieces in props.ts; the engine is ../../ink.
 */
import { registerEnvironmentKit } from '../../environment';
import { InkEnvironment } from '../../ink/inkEnvironment';
import { registerFluesterwaldProps } from './props';
import { fluesterwaldLook } from './look';

for (const scene of ['fluesterwald', 'benchmark']) {
  registerEnvironmentKit(scene, (layout, ctx) => {
    registerFluesterwaldProps();
    return new InkEnvironment(layout, ctx, fluesterwaldLook(layout));
  });
}
