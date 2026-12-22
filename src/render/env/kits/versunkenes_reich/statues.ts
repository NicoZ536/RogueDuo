/** Figures that do not move: the bronze kings on their plinths and the hollow court that never stopped bowing. */
import { tine, tufts } from '../../../models/anatomy';
import { radial } from '../../../models/compose';
import type { PartDef } from '../../../models/types';
import { pair } from '../shared/build';
import { VR } from './palette';

const B = 'root';
type P = PartDef;
type Look = { color: number; mat: P['mat'] };

/** Closed crown with `n` spikes, base at y = 0. */
export function crown(r: number, h: number, n: number, look: Look, tip?: number): P[] {
  return [
    { shape: 'lathe', bone: B, profile: [[r * 0.98, 0], [r * 1.04, 0.02], [r * 1.0, h * 0.34], [r * 0.9, h * 0.34], [r * 0.9, 0]], sides: 16, ...look },
    ...radial({ shape: 'extrude', bone: B, outline: [[-0.45 * r, 0], [0.45 * r, 0], [0.16 * r, h * 0.42], [0, h], [-0.16 * r, h * 0.42]], depth: 0.03, rot: [6, 0, 0], ...look }, n, r * 0.96, { y: h * 0.2 }),
    ...(tip === undefined ? [] : radial({ shape: 'crystal', bone: B, r: r * 0.16, h: h * 0.34, sides: 5, color: tip, emissive: 0.9, mat: 'crystal' } as P, n, r * 1.08, { y: h * 1.14 })),
  ];
}

/** A king of the house of Elar in bronze, 2.3 m, robe and mantle; variants: with sceptre, reading, sword lowered. */
export function bronzeKing(v: number, clean: boolean): P[] {
  const look: Look = { color: VR.verdi, mat: 'metal' };
  const dark: Look = { color: VR.verdiDark, mat: 'metal' };
  const warm: Look = { color: VR.bronzeLight, mat: 'metal' };
  const k = v % 3;
  const out: P[] = [
    // robe in deep folds, weight on the left leg
    { shape: 'lathe', bone: B, profile: [[0.46, 0], [0.47, 0.05], [0.36, 0.5], [0.27, 1.0], [0.24, 1.18], [0.3, 1.5], [0.31, 1.66], [0.12, 1.86]], sides: 26, lobes: 13, lobeDepth: 0.13, lobeFade: 0.95, lobeTwist: 14, squash: [1, 0.8], subdiv: 1, ...look },
    { shape: 'loft', bone: B, path: [[0.12, 0.02, 0.3, 0.1, 0.08], [0.13, 0.5, 0.29, 0.09, 0.07], [0.1, 0.86, 0.2, 0.06, 0.05]], sides: 7, subdiv: 1, ...look },
    // mantle over the shoulders, falling behind
    { shape: 'loft', bone: B, path: [[0, 0.06, -0.3, 0.52, 0.1], [0, 0.6, -0.27, 0.44, 0.12], [0, 1.2, -0.16, 0.38, 0.16], [0, 1.58, -0.04, 0.4, 0.2], [0, 1.72, 0.0, 0.26, 0.17]], sides: 14, power: 2.6, subdiv: 1, noise: [0.03, 5, v + 1], ...dark },
    tufts(B, [0, 1.66, 0.01], 0.3, 0.24, [{ y: 0, n: 18, len: 0.2, droop: 38, w: 0.42 }, { y: 0.07, k: 0.7, n: 13, len: 0.16, droop: 24, w: 0.42 }], { color: VR.verdiLight, mat: 'metal', seed: v + 5 }),
    { shape: 'torus', bone: B, r: 0.25, tube: 0.03, segs: 18, sides: 4, scale: [1, 1, 0.8], pos: [0, 1.16, 0], ...warm },
    // head, beard, crown
    { shape: 'loft', bone: B, path: [[0, 1.82, 0.02, 0.08, 0.08], [0, 1.92, 0.05, 0.11, 0.12], [0, 2.06, 0.03, 0.12, 0.135], [0, 2.17, 0.01, 0.08, 0.1]], sides: 10, subdiv: 1, ...look },
    { shape: 'loft', bone: B, path: [[0, 2.03, 0.14, 0.018, 0.02], [0, 1.97, 0.185, 0.026, 0.03], [0, 1.94, 0.16, 0.02, 0.02]], sides: 5, subdiv: 0, ...look },
    { shape: 'extrude', bone: B, outline: [[-0.1, 0.02], [0.1, 0.02], [0.1, 0.05], [-0.1, 0.05]], depth: 0.05, pos: [0, 1.98, 0.13], color: VR.black, mat: 'metal' },
    { shape: 'loft', bone: B, path: [[0, 1.92, 0.12, 0.09, 0.06], [0.01, 1.78, 0.17, 0.1, 0.06], [0.0, 1.6, 0.2, 0.06, 0.05], [0.02, 1.46, 0.2, 0.015, 0.015]], sides: 8, subdiv: 1, lobes: 4, ...dark } as P,
    ...crown(0.13, 0.24, 7, warm).map((p) => ({ ...p, pos: [p.pos?.[0] ?? 0, (p.pos?.[1] ?? 0) + 2.12, (p.pos?.[2] ?? 0) + 0.02] }) as P),
  ];
  const sleeve = (pts: [number, number, number, number][]): P => ({ shape: 'loft', bone: B, path: pts, sides: 8, subdiv: 1, ...look });
  const hand = (x: number, y: number, z: number): P => ({ shape: 'rbox', bone: B, size: [0.1, 0.12, 0.1], round: 0.7, segs: 0, pos: [x, y, z], ...look });
  if (k === 0) {
    out.push(sleeve([[-0.3, 1.6, 0, 0.1], [-0.44, 1.36, 0.06, 0.1], [-0.4, 1.28, 0.3, 0.11]]), hand(-0.38, 1.3, 0.38));
    out.push({ shape: 'loft', bone: B, path: [[-0.38, 0.04, 0.4, 0.028], [-0.38, 2.2, 0.4, 0.024]], sides: 6, subdiv: 0, ...warm }, { shape: 'sphere', bone: B, r: 0.11, detail: 1, pos: [-0.38, 2.28, 0.4], ...warm }, { shape: 'torus', bone: B, r: 0.15, tube: 0.02, segs: 12, sides: 4, pos: [-0.38, 2.28, 0.4], rot: [90, 0, 0], ...look });
    if (clean) out.push(sleeve([[0.3, 1.6, 0, 0.1], [0.42, 1.34, 0.04, 0.1], [0.24, 1.2, 0.26, 0.09]]), hand(0.18, 1.2, 0.3));
  } else if (k === 1) {
    out.push(...pair(sleeve([[0.3, 1.6, 0, 0.1], [0.4, 1.3, 0.08, 0.1], [0.16, 1.22, 0.34, 0.09]])), ...pair(hand(0.14, 1.22, 0.38)));
    out.push(...pair({ shape: 'rbox', bone: B, size: [0.24, 0.04, 0.34], round: 0.2, segs: 0, pos: [0.13, 1.31, 0.42], rot: [20, 0, 14], ...warm }));
  } else {
    out.push(sleeve([[-0.3, 1.6, 0, 0.1], [-0.42, 1.34, 0.06, 0.1], [-0.14, 1.16, 0.32, 0.09]]), sleeve([[0.3, 1.6, 0, 0.1], [0.42, 1.34, 0.06, 0.1], [0.08, 1.12, 0.34, 0.09]]), hand(-0.02, 1.12, 0.38));
    out.push({ shape: 'extrude', bone: B, outline: [[0, 0.02], [0.05, 0.12], [0.055, 0.98], [-0.055, 0.98], [-0.05, 0.12]], depth: 0.035, bevel: 0.012, pos: [-0.02, 0, 0.4], ...warm }, { shape: 'loft', bone: B, path: [[-0.2, 1.02, 0.4, 0.025], [0.16, 1.02, 0.4, 0.025]], sides: 5, subdiv: 0, ...dark });
  }
  return out;
}

/** The hollow court: coral-white shells of people, bowing; lord, lady, page. The faces are open. */
export function courtier(v: number): P[] {
  const chalk = [0x9aa6a2, 0xa69f98, 0x90a09c][v % 3] as number;
  const cloth: Look = { color: chalk, mat: 'cloth' };
  const trim: Look = { color: VR.verdi, mat: 'metal' };
  const k = v % 3;
  const s = k === 2 ? 0.74 : 1;
  const bow = k === 1 ? 0.1 : 0.34;
  const hy = k === 1 ? 1.42 : 1.36;
  const hz = bow + 0.16;
  const out: P[] = [];
  if (k === 1) {
    // lady: wide skirt in a curtsy, fan of coral as collar
    out.push({ shape: 'lathe', bone: B, profile: [[0.66, 0], [0.68, 0.04], [0.52, 0.34], [0.26, 0.72], [0.15, 0.92]], sides: 28, lobes: 11, lobeDepth: 0.13, lobeFade: 0.9, squash: [1.12, 0.86], subdiv: 1, ...cloth });
    out.push(...radial({ shape: 'extrude', bone: B, outline: [[-0.05, 0], [0.05, 0], [0.09, 0.26], [0, 0.4], [-0.09, 0.26]], depth: 0.02, rot: [-24, 0, 0], color: VR.coralLight, mat: 'bone' }, 7, 0.15, { startDeg: 105, arcDeg: 150 }).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1] + 1.2, p.pos![2] + 0.06] }) as P));
  } else {
    out.push({ shape: 'lathe', bone: B, profile: [[0.4, 0], [0.4, 0.05], [0.28, 0.44], [0.19, 0.86]], sides: 22, lobes: 9, lobeDepth: 0.12, lobeFade: 0.9, squash: [1, 0.84], subdiv: 1, ...cloth });
  }
  out.push({ shape: 'loft', bone: B, path: [[0, 0.8, 0, 0.17, 0.13], [0, 1.0, bow * 0.3, 0.17, 0.13], [0, 1.2, bow * 0.75, 0.24, 0.15], [0, 1.3, bow, 0.12, 0.1]], sides: 10, subdiv: 1, power: 2.4, ...cloth });
  // head: a mask with nothing behind it
  out.push(
    { shape: 'shell', bone: B, r: [0.115, 0.15, 0.13], az: [-150, 150], pol: [0, 150], thickness: 0.016, segs: [10, 5], pos: [0, hy, hz], rot: [k === 1 ? 24 : 42, 0, 0], color: VR.limeLight, mat: 'bone' },
    { shape: 'sphere', bone: B, r: 0.095, detail: 1, pos: [0, hy, hz], color: VR.black, mat: 'cloth' },
    ...pair({ shape: 'extrude', bone: B, outline: [[-0.03, -0.012], [0.03, -0.004], [0.026, 0.016], [-0.02, 0.014]], depth: 0.05, pos: [0.045, hy - 0.02, hz + 0.11], rot: [k === 1 ? 24 : 42, 14, 0], color: VR.black, mat: 'cloth' }),
  );
  const arm = (pts: [number, number, number, number][]): P => ({ shape: 'loft', bone: B, path: pts, sides: 7, subdiv: 1, ...cloth });
  if (k === 0) {
    out.push(arm([[-0.23, 1.2, bow * 0.7, 0.07], [-0.34, 0.98, 0.22, 0.07], [-0.1, 0.94, 0.4, 0.05]]), arm([[0.23, 1.2, bow * 0.7, 0.07], [0.5, 1.04, 0.1, 0.07], [0.74, 1.0, 0.0, 0.045]]));
    out.push({ shape: 'lathe', bone: B, profile: [[0.19, 0], [0.2, 0.03], [0.1, 0.06], [0.1, 0.16], [0, 0.18]], sides: 12, pos: [0.8, 0.98, 0], rot: [30, 0, -40], color: VR.cloth, mat: 'cloth' });
    out.push(tufts(B, [0, 1.26, bow * 0.86], 0.17, 0.13, [{ y: 0, n: 15, len: 0.15, droop: 20, w: 0.44 }], { color: VR.limeLight, mat: 'cloth', seed: 4 }));
  } else if (k === 1) {
    out.push(arm([[-0.2, 1.22, 0.06, 0.065], [-0.42, 0.98, 0.1, 0.07], [-0.56, 0.72, 0.16, 0.05]]), arm([[0.2, 1.22, 0.06, 0.065], [0.42, 0.98, 0.1, 0.07], [0.56, 0.72, 0.16, 0.05]]));
    out.push({ shape: 'loft', bone: B, path: [[0, hy + 0.08, hz - 0.06, 0.09], [0, hy + 0.26, hz - 0.12, 0.12], [0, hy + 0.4, hz - 0.1, 0.05]], sides: 9, subdiv: 1, noise: [0.02, 12, 2], ...cloth });
  } else {
    out.push(...pair(arm([[0.21, 1.2, bow * 0.7, 0.06], [0.3, 0.98, 0.3, 0.06], [0.1, 0.96, 0.52, 0.045]])));
    out.push({ shape: 'rbox', bone: B, size: [0.4, 0.09, 0.26], round: 0.4, segs: 0, pos: [0, 1.02, 0.58], color: VR.cloth, mat: 'cloth' }, ...crown(0.1, 0.14, 6, { color: VR.bronzeLight, mat: 'metal' }).map((p) => ({ ...p, pos: [p.pos?.[0] ?? 0, (p.pos?.[1] ?? 0) + 1.06, (p.pos?.[2] ?? 0) + 0.58] }) as P));
  }
  out.push({ shape: 'torus', bone: B, r: k === 1 ? 0.155 : 0.19, tube: 0.022, segs: 14, sides: 4, scale: [1, 1, 0.8], pos: [0, 0.88, 0.02], ...trim });
  // what the lake left on them
  out.push(tine(B, [[0.16, 1.24, bow * 0.6], [0.22, 1.42, bow * 0.4], [0.18, 1.56, bow * 0.3]], 0.035, { color: VR.coral, mat: 'bone', sides: 5, tip: 0.02 }));
  out.push(tine(B, [[0.2, 1.36, bow * 0.46], [0.32, 1.48, bow * 0.4]], 0.024, { color: VR.coralLight, mat: 'bone', sides: 4, subdiv: 0, tip: 0.016 }));
  return s === 1 ? out : out.map((p) => ({ ...p, pos: [(p.pos?.[0] ?? 0) * s, (p.pos?.[1] ?? 0) * s, (p.pos?.[2] ?? 0) * s], scale: s }) as P);
}
