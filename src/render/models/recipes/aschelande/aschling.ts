/** al_aschling — a knee-high heap of ash clods that will not stay down: two stubs of arms, two embers for eyes. */
import { tine, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { crust } from './crust';
import { AL, AL_PALETTE, chunk } from './shared';

export const aschling: ModelRecipe = {
  archetype: 'blob',
  proportions: { radius: 0.42 },
  palette: { ...AL_PALETTE, base: AL.ash },
  // EnemyDef.scale is 0.7: the heap comes out at about 0.6 m
  scale: 1.2,
  glow: 1.7,
  height: 0.74,
  shadowRadius: 0.46,
  anim: { set: 'al_asche', walkSpeed: 1.4, runSpeed: 3.6, lean: 10, idleScale: 1.3 },
  parts: [
    // body: clods that slid against each other, the biggest one leaning forward
    ...crust('body', [0, -0.03, 0.0], [0.33, 0.27, 0.3], { n: 20, seed: 3, colors: [AL.ash, AL.ashDark], gap: 0.022, lift: 0.03, floor: -0.3, gloss: 0, hollow: true, hot: [{ d: [0.2, 0.8, -0.5], a: 58 }] }),
    { shape: 'sphere', bone: 'body', r: 1, detail: 1, squash: [0.29, 0.24, 0.27], pos: [0, -0.03, 0], color: AL.soot, mat: 'stone' },
    chunk('core', [0.04, 0.05, 0.02], [0.23, 0.19, 0.2], [10, 50, -14], 8, AL.ash, { gloss: 0, shade: 1.12 }),
    chunk('core', [-0.1, 0.16, -0.06], [0.14, 0.12, 0.14], [0, 0, 24], 13, AL.ashDark, { gloss: 0 }),
    chunk('lobe_0', [-0.05, -0.05, -0.05], [0.19, 0.15, 0.18], [0, 30, 0], 21, AL.ashDark, { gloss: 0 }),
    chunk('lobe_1', [0.04, -0.06, -0.04], [0.21, 0.17, 0.17], [0, 70, 0], 34, AL.ash, { gloss: 0, shade: 0.92 }),
    chunk('lobe_2', [-0.06, -0.06, 0.06], [0.2, 0.15, 0.2], [0, 10, 12], 40, AL.ashDark, { gloss: 0 }),
    chunk('lobe_3', [0.06, -0.05, 0.06], [0.18, 0.14, 0.19], [0, 100, 0], 47, AL.ashDeep, { gloss: 0 }),
    // two stubs that would like to be arms
    ...([['lobe_0', 1], ['lobe_1', -1]] as const).map(([b, s]): PartDef => ({ shape: 'loft', bone: b, path: [[s * -0.04, 0.06, -0.06, 0.09], [s * 0.1, 0.13, 0.04, 0.075], [s * 0.15, 0.1, 0.2, 0.06], [s * 0.1, 0.03, 0.28, 0.03]], sides: 6, subdiv: 0, noise: [0.02, 10, 5], smooth: 20, color: AL.ashDark, mat: 'stone' })),
    ...([-0.05, 0.0, 0.05] as const).map((x): PartDef => tine('lobe_0', [[0.09 + x, 0.04, 0.24], [0.1 + x * 1.5, 0.0, 0.33], [0.09 + x * 1.5, -0.06, 0.36]], 0.024, { color: AL.ashDeep, mat: 'stone', sides: 4, subdiv: 0 })),
    ...([-0.05, 0.0, 0.05] as const).map((x): PartDef => tine('lobe_1', [[-0.09 + x, 0.04, 0.24], [-0.1 + x * 1.5, 0.0, 0.33], [-0.09 + x * 1.5, -0.06, 0.36]], 0.024, { color: AL.ashDeep, mat: 'stone', sides: 4, subdiv: 0 })),
    // sockets with an ember in each, one higher than the other
    ...([[0.12, 0.135, 0.185, 1.12], [-0.065, 0.105, 0.2, 0.95]] as const).flatMap(([x, y, z, k]): PartDef[] => [
      { shape: 'sphere', bone: 'core', r: 0.066 * k, detail: 0, squash: [1.15, 0.85, 0.7], pos: [x, y, z], color: AL.black, mat: 'cloth' },
      { shape: 'sphere', bone: 'core', r: 0.045 * k, detail: 0, squash: [1.1, 0.8, 0.8], pos: [x, y, z + 0.028], color: 'accent', emissive: 0.75 },
    ]),
    // ash that keeps trickling off
    tufts('body', [0, -0.12, 0], 0.32, 0.3, [{ y: -0.02, n: 15, len: 0.16, droop: 34, w: 0.42 }], { color: AL.ashDeep, mat: 'fur', seed: 6, vary: 0.5 }),
    tufts('core', [-0.02, 0.17, -0.03], 0.1, 0.1, [{ y: 0, n: 6, len: 0.13, droop: -40, w: 0.24 }], { color: AL.ashDark, mat: 'fur', seed: 2, vary: 0.5 }),
  ],
  portrait: { yaw: 14, center: 0.5, zoom: 1.0 },
};
