/**
 * Fires that protect: a fire bowl, a lantern post, the lantern of a funeral procession. Variant 0 is out (cold ash,
 * dark glass), 1 burns. The circle on the floor and the crossed ring of a locked one are drawn by the entity layer
 * (StaticVisualDef.shelter).
 */
import { tine } from '../../../models/anatomy';
import { radial } from '../../../models/compose';
import { hash } from '../fluesterwald/growth';
import { at, B, beam, block, chain, flame, lamp, RK } from './build';
import type { P } from './build';

const ICE = 0xb6d6ea;

/** Broad iron bowl on a stone drum, rimmed with ice; burning it melts its own icicles. */
export const fireBowl = (v: number): P[] => {
  const lit = v === 1;
  const out: P[] = [
    block(0.86, 0.22, 0.86, 0, 0.11, 0, 41, { tone: RK.stoneDark }),
    { shape: 'cyl', bone: B, r: 0.3, r2: 0.24, h: 0.42, sides: 10, pos: [0, 0.42, 0], color: RK.stone, mat: 'stone', gloss: 0.055 },
    { shape: 'lathe', bone: B, profile: [[0.1, 0.6], [0.34, 0.66], [0.56, 0.86], [0.6, 0.95], [0.52, 0.94], [0.36, 0.84], [0.02, 0.82]], sides: 16, color: RK.iron, mat: 'metal', gloss: 0.5 },
    { shape: 'torus', bone: B, r: 0.58, tube: 0.03, segs: 20, sides: 5, pos: [0, 0.95, 0], color: RK.gilt, mat: 'metal', gloss: 0.7 },
    ...radial({ shape: 'crystal', bone: B, r: 0.05, h: 0.2, sides: 4, color: RK.gilt, mat: 'metal', gloss: 0.8 }, 6, 0.6, { y: 0.92 }),
  ];
  // coals
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const d = 0.12 + 0.24 * hash(i + 60);
    out.push({ shape: 'sphere', bone: B, r: 0.1 + 0.05 * hash(i), detail: 0, pos: [Math.cos(a) * d, 0.9, Math.sin(a) * d], rot: [hash(i + 2) * 90, hash(i + 3) * 90, 0], color: lit ? (i % 2 ? 0xe0521c : 0xffa040) : 0x3b3640, emissive: lit ? 1 : undefined, mat: lit ? undefined : 'stone' });
  }
  if (lit) out.push(...flame(0, 0.9, 0, 0.98, 3), ...at(flame(0, 0, 0, 0.62, 7), [0.24, 0.9, 0.08], 50), ...at(flame(0, 0, 0, 0.56, 9), [-0.24, 0.9, 0.04], 130), ...at(flame(0, 0, 0, 0.44, 12), [0.02, 0.9, 0.24], 20));
  else {
    // snow lies in it, icicles hang from the rim
    out.push({ shape: 'sphere', bone: B, r: 0.4, detail: 1, squash: [1, 0.24, 0.9], pos: [0.06, 0.92, -0.05], noise: [0.04, 6, 2], color: 0xe4eef6, mat: 'skin' });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.2;
      out.push({ shape: 'cone', bone: B, r: 0.045, h: 0.2 + 0.2 * hash(i + 9), sides: 5, pos: [Math.cos(a) * 0.56, 0.88, Math.sin(a) * 0.56], rot: [180, 0, 0], color: ICE, mat: 'crystal', gloss: 0.7 });
    }
  }
  return out;
};

/** Tall post with a crook and a caged sun; out, the cage hangs open and black. */
export const lanternPost = (v: number): P[] => {
  const lit = v === 1;
  const out: P[] = [
    block(0.62, 0.2, 0.62, 0, 0.1, 0, 77, { tone: RK.stoneDark }),
    block(0.42, 0.18, 0.42, 0, 0.29, 0, 78),
    beam([0, 0.3, 0], [0, 2.5, 0], 0.055, 5, { color: RK.iron, mat: 'metal', round: true }),
    tine(B, [[0, 2.4, 0], [0.04, 2.85, 0], [0.34, 3.0, 0.05], [0.56, 2.78, 0.1]], 0.05, { color: RK.iron, mat: 'metal', sides: 6, tip: 0.03 }),
    { shape: 'torus', bone: B, r: 0.09, tube: 0.02, segs: 12, sides: 4, pos: [0, 1.5, 0], rot: [0, 0, 0], color: RK.gilt, mat: 'metal', gloss: 0.7 },
    ...chain([0.56, 2.76, 0.1], [0.56, 2.56, 0.1], 0, 2, 0.045),
    // cage
    { shape: 'lathe', bone: B, profile: [[0.02, 2.6], [0.1, 2.5], [0.17, 2.42], [0.14, 2.4]], sides: 8, pos: [0.56, 0, 0.1], color: RK.iron, mat: 'metal', gloss: 0.5, smooth: 0 },
    { shape: 'cyl', bone: B, r: 0.24, r2: 0.2, h: 0.07, sides: 8, pos: [0.56, 1.86, 0.1], color: RK.iron, mat: 'metal', gloss: 0.5 },
    ...[0, 1, 2, 3, 4, 5].map((i): P => ({ shape: 'box', bone: B, size: [0.028, 0.5, 0.028], pos: [0.56 + Math.cos(i * 1.047) * 0.23, 2.13, 0.1 + Math.sin(i * 1.047) * 0.23], color: RK.iron, mat: 'metal' })),
  ];
  if (lit) out.push({ shape: 'sphere', bone: B, r: 0.2, detail: 2, pos: [0.56, 2.14, 0.1], color: 0xffd98a, emissive: 1 }, ...radial({ shape: 'crystal', bone: B, r: 0.03, h: 0.2, sides: 4, color: 0xffb84a, emissive: 1 }, 10, 0.27, { y: 2.14, tiltDeg: 90 }).map((p): P => ({ ...p, pos: [(p.pos?.[0] ?? 0) + 0.56, p.pos?.[1] ?? 0, (p.pos?.[2] ?? 0) + 0.1] })));
  else out.push({ shape: 'sphere', bone: B, r: 0.13, detail: 1, pos: [0.56, 2.05, 0.1], color: 0x1c1822, mat: 'stone', gloss: 0.1 });
  return out;
};

/** Lantern on a carried pole, driven into the snow; the glass is blue with frost while it is out. */
export const processionLantern = (v: number): P[] => {
  const lit = v === 1;
  const out: P[] = [
    { shape: 'sphere', bone: B, r: 0.42, detail: 1, squash: [1.1, 0.3, 0.95], pos: [0, 0.04, 0], noise: [0.05, 5, 3], color: 0xdfe9f2, mat: 'skin' },
    beam([0.04, 0, 0], [-0.08, 2.15, 0], 0.045, 8, { color: RK.woodDark, round: true }),
    beam([-0.08, 2.0, 0], [0.44, 2.12, 0.06], 0.034, 9, { color: RK.woodDark, round: true }),
    { shape: 'extrude', bone: B, outline: [[-0.14, 0], [0.14, 0], [0.12, -0.62], [0.02, -0.5], [-0.1, -0.7]], depth: 0.02, pos: [-0.06, 1.9, 0.05], color: 0x5a6a8c, mat: 'cloth' },
  ];
  out.push(...(lit ? lamp([0.42, 2.1, 0.06], 1.5, 0xffc264) : lamp([0.42, 2.1, 0.06], 1.5, 0x39445a).map((p): P => (p.emissive ? { ...p, emissive: undefined, mat: 'crystal', gloss: 0.5 } : p))));
  return out;
};
