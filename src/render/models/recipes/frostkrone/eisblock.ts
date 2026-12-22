/** fk_eisblock — the prison: a jagged block around whoever stands in it. Pale edges, a dark figure deep inside, cracks as wide as they are bright. */
import type { ModelRecipe, PartDef } from '../../types';
import { FK_PALETTE, FM, block, ice, seam, type P3 } from './shared';

const SHADOW: [number, number][] = [[-0.2, 0], [-0.04, 0], [0, 0.5], [0.06, 0], [0.2, 0.02], [0.2, 0.55], [0.17, 0.86], [0.36, 1.0], [0.42, 1.36], [0.34, 1.4], [0.25, 1.16], [0.2, 1.38], [0.08, 1.46], [0.1, 1.6], [0.05, 1.72], [-0.05, 1.72], [-0.1, 1.6], [-0.08, 1.46], [-0.24, 1.36], [-0.32, 1.02], [-0.3, 0.7], [-0.2, 0.72], [-0.18, 0.9], [-0.2, 0.5]];

export const eisblock: ModelRecipe = {
  archetype: 'construct',
  palette: { ...FK_PALETTE, base: 0xc8dbe6 },
  scale: 1,
  glow: 1.3,
  height: 2.4,
  shadowRadius: 1.0,
  anim: { set: 'fk_block', idleScale: 0, bob: 0 },
  parts: [
    block('root', [0, 1.05, 0], [1.6, 2.2, 1.45], [0, 12, 0], 3, 0xb4cfde, { sides: 8, top: 0.55 }),
    block('root', [0.62, 0.55, 0.22], [0.8, 1.3, 0.8], [0, 30, -9], 5, FM.ice), block('root', [-0.6, 0.62, 0.12], [0.82, 1.45, 0.86], [0, -26, 9], 6, 0xa9c8da), block('root', [0.1, 0.4, -0.62], [1.1, 1.0, 0.7], [8, 0, 0], 7, FM.iceMid), block('root', [0.6, 0.2, 0.66], [0.5, 0.44, 0.44], [-10, 14, 0], 8, FM.frost), block('root', [-0.56, 0.16, 0.72], [0.4, 0.36, 0.4], [6, 40, 0], 9, FM.ice),
    ice('root', [0.1, 1.9, -0.1], [0.24, 2.62, -0.2], 0.3, FM.white, { sides: 6 }), ice('root', [-0.3, 1.6, 0.0], [-0.56, 2.3, -0.1], 0.24, FM.ice, { sides: 6 }), ice('root', [0.5, 1.0, 0.1], [0.95, 1.7, 0.0], 0.2, FM.frost, { sides: 5 }), ice('root', [-0.62, 1.0, 0.15], [-1.05, 1.52, 0.1], 0.18, FM.white, { sides: 5 }),
    ...[0, 1, 2, 3, 4, 5, 6].map((i): PartDef => ice('root', [Math.sin(i * 0.9 + 0.3) * 0.86, -0.05, Math.cos(i * 0.9 + 0.3) * 0.8], [Math.sin(i * 0.9 + 0.3) * 1.18, 0.36 + (i % 3) * 0.14, Math.cos(i * 0.9 + 0.3) * 1.1], 0.17, i % 2 ? FM.ice : FM.white)),
    // whoever is inside
    { shape: 'extrude', bone: 'root', outline: SHADOW, depth: 0.03, pos: [0, 0.14, 0.7], rot: [-7, 6, 0], color: 0x466a82, mat: 'crystal', gloss: 0, smooth: 0 }, { shape: 'extrude', bone: 'root', outline: SHADOW, depth: 0.03, pos: [0, 0.14, -0.72], rot: [-6, 184, 0], color: 0x466a82, mat: 'crystal', gloss: 0, smooth: 0 },
    // cracks: hands and spine widen with every hit (clip `hit`, `attack1`): the light behind them grows
    ...[[[0.42, 0.5, 0.56], [0.3, 0.24, 0.72], [0.42, -0.02, 0.74], [0.3, -0.42, 0.78], [0.38, -0.72, 0.76]], [[0.3, 0.24, 0.72], [0.02, 0.3, 0.74], [-0.2, 0.16, 0.74]], [[0.42, -0.02, 0.74], [0.66, -0.12, 0.6]], [[-0.44, 0.3, 0.6], [-0.36, -0.02, 0.74], [-0.46, -0.4, 0.74]], [[-0.36, -0.02, 0.74], [-0.16, -0.14, 0.77]]].map((p) => seam('chest', p as P3[], 0.02)),
  ],
  portrait: { yaw: 20, center: 0.5, zoom: 0.9 },
};
