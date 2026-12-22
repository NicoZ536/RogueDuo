/** Weapons of the Schatten: thin, curved, dark — one line of light along the edge. */
import { arcPoints, tine } from '../../../anatomy';
import { inHand } from '../../../weapons';
import { BLUED, GILT, STEEL, collars, haft, heroWeapon } from './common';
import type { P } from './common';

/** Curved single-edged blade from y0: centre line bends towards +X, `len` long, `w` wide, clipped point. */
function curvedBlade(y0: number, len: number, w: number, bend: number, n = 6): { blade: [number, number][]; edge: [number, number][]; spine: [number, number][] } {
  const cx = (t: number): number => bend * t * t;
  const wd = (t: number): number => w * (1 - 0.25 * t) * (t > 0.8 ? 1 - ((t - 0.8) / 0.2) ** 1.6 : 1);
  const right: [number, number][] = [];
  const left: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    right.push([cx(t) + wd(t) * 0.5, y0 + len * t]);
    left.push([cx(t) - wd(t) * 0.5, y0 + len * t]);
  }
  const at = (t: number, s: number): [number, number] => [cx(t) + wd(t) * s, y0 + len * t];
  const strip = (s0: number, s1: number): [number, number][] => {
    const a: [number, number][] = [];
    const b: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const t = 0.04 + (0.92 * i) / n;
      a.push(at(t, s1));
      b.push(at(t, s0));
    }
    return [...a, ...b.reverse()];
  };
  return { blade: [...right, ...left.reverse()], edge: strip(0.36, 0.56), spine: strip(-0.5, -0.12) };
}

heroWeapon('dolche', 'dual', () => {
  const dagger = (): P[] => {
    const b = curvedBlade(0.1, 0.56, 0.1, 0.12);
    return [
      haft([[-0.1, 0.021], [0, 0.026], [0.09, 0.022]], 'leather', 'dark', 6),
      tine('', [[0, -0.1, 0], [-0.03, -0.15, 0], [-0.08, -0.17, 0]], 0.022, { color: GILT, mat: 'metal', sides: 5, subdiv: 0 }),
      tine('', [[0, 0.09, 0], [0.06, 0.11, 0], [0.11, 0.17, 0]], 0.026, { color: GILT, mat: 'metal', sides: 5, subdiv: 0 }),
      tine('', [[0, 0.09, 0], [-0.05, 0.09, 0], [-0.1, 0.05, 0]], 0.026, { color: GILT, mat: 'metal', sides: 5, subdiv: 0 }),
      { shape: 'extrude', bone: '', outline: b.blade, depth: 0.026, bevel: 0.01, color: STEEL, mat: 'metal', gloss: 0.8, smooth: 20 },
      { shape: 'extrude', bone: '', outline: b.spine, depth: 0.034, color: BLUED, mat: 'metal', gloss: 0.4, smooth: 20 },
      { shape: 'extrude', bone: '', outline: b.edge, depth: 0.03, color: 'accent', emissive: 1, smooth: 0 },
    ];
  };
  return [...inHand(dagger(), 'R', 1.12), ...inHand(dagger(), 'L', 1.12)];
});

heroWeapon('katanas', 'dual', () => {
  const katana = (len: number): P[] => {
    const b = curvedBlade(0.2, len, 0.075, 0.15, 7);
    return [
      haft([[-0.16, 0.024], [0, 0.026], [0.18, 0.024]], 'leather', 'secondary', 6),
      ...[-0.09, -0.01, 0.07, 0.14].map((y): P => ({ shape: 'torus', bone: '', r: 0.024, tube: 0.008, segs: 6, sides: 3, pos: [0, y, 0], rot: [0, 0, 24], color: 'dark', mat: 'leather' })),
      { shape: 'cyl', bone: '', r: 0.072, h: 0.022, sides: 10, pos: [0, 0.19, 0], color: GILT, mat: 'metal', gloss: 0.8 },
      { shape: 'sphere', bone: '', r: 0.03, detail: 0, pos: [0, -0.17, 0], color: GILT, mat: 'metal', gloss: 0.8 },
      { shape: 'extrude', bone: '', outline: b.blade, depth: 0.024, bevel: 0.008, color: STEEL, mat: 'metal', gloss: 0.9, smooth: 20 },
      { shape: 'extrude', bone: '', outline: b.spine, depth: 0.032, color: BLUED, mat: 'metal', gloss: 0.5, smooth: 20 },
      { shape: 'extrude', bone: '', outline: b.edge, depth: 0.028, color: 'accent', emissive: 1, smooth: 0 },
    ];
  };
  return [...inHand(katana(1.06), 'R'), ...inHand(katana(0.84), 'L')];
});

heroWeapon('armbrust', 'crossbow', () => {
  // held like a rifle: grip at the origin, stock behind, prod across in front (weapon Z− is up while aiming)
  const limb: [number, number][] = [...arcPoints(0, 0.18, 0.46, 24, 90, 5), ...arcPoints(0, 0.2, 0.395, 24, 90, 5).reverse()];
  const limbL = limb.map(([x, y]): [number, number] => [-x, y]).reverse();
  const w: P[] = [
    { shape: 'loft', bone: '', path: [[0, -0.34, 0.03, 0.028, 0.055], [0, -0.2, 0.01, 0.026, 0.036], [0, 0.02, -0.03, 0.034, 0.036], [0, 0.35, -0.045, 0.036, 0.034], [0, 0.6, -0.045, 0.03, 0.028]], side: [1, 0, 0], sides: 7, power: 3, capStart: 'flat', capEnd: 'flat', color: 'dark', mat: 'wood', shade: 1.3 },
    { shape: 'extrude', bone: '', outline: limb, depth: 0.05, bevel: 0.012, pos: [0, 0, -0.05], color: BLUED, mat: 'metal', gloss: 0.6 },
    { shape: 'extrude', bone: '', outline: limbL, depth: 0.05, bevel: 0.012, pos: [0, 0, -0.05], color: BLUED, mat: 'metal', gloss: 0.6 },
    ...[-1, 1].map((s): P => tine('', [[s * 0.4, 0.38, -0.05], [s * 0.46, 0.33, -0.05], [s * 0.49, 0.25, -0.05]], 0.028, { color: GILT, mat: 'metal', sides: 5, subdiv: 0 })),
    ...[-1, 1].map((s): P => ({ shape: 'loft', bone: '', path: [[s * 0.44, 0.33, -0.05, 0.006], [s * 0.02, 0.14, -0.075, 0.006]], sides: 3, color: 'bone' })),
    { shape: 'box', bone: '', size: [0.055, 0.12, 0.05], pos: [0, 0.16, -0.075], color: GILT, mat: 'metal', gloss: 0.7 },
    { shape: 'box', bone: '', size: [0.075, 0.07, 0.07], pos: [0, 0.6, -0.045], color: GILT, mat: 'metal', gloss: 0.7 },
    { shape: 'loft', bone: '', path: [[0, 0.14, -0.088, 0.013], [0, 0.6, -0.088, 0.013], [0, 0.64, -0.088, 0.034], [0, 0.78, -0.088, 0.003]], sides: 5, color: 'accent', emissive: 1 },
    // drum with spare bolts on the side
    { shape: 'cyl', bone: '', r: 0.062, h: 0.05, sides: 10, pos: [0.055, 0.2, -0.03], rot: [0, 0, 90], color: STEEL, mat: 'metal', gloss: 0.6 },
    { shape: 'loft', bone: '', path: [[0, 0.02, 0.02, 0.014], [0, -0.03, 0.11, 0.016]], sides: 5, color: 'dark', mat: 'wood' },
    ...collars([], 0.03),
  ];
  return inHand(w, 'R', 1.1);
});
