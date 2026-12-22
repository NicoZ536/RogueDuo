/** Set pieces of the three arenas (authored facing +Z, waterline at y = 0). */
import { arcPoints } from '../../../models/anatomy';
import { radial } from '../../../models/compose';
import { registerPropVisual } from '../../props';
import { pair } from '../shared/build';
import { VR } from './palette';
import { crown } from './statues';
import { B, archRing, barnacles, coping, coral, hash, lunette, panel, pilaster, pipe, shell, stone, weed } from './stone';
import type { P } from './stone';

const at = (ps: P[], x: number, y: number, z: number, k = 1): P[] => ps.map((p) => ({ ...p, pos: [(p.pos?.[0] ?? 0) * k + x, (p.pos?.[1] ?? 0) * k + y, (p.pos?.[2] ?? 0) * k + z], scale: k === 1 ? p.scale : k }) as P);
const metal = (color: number): { color: number; mat: 'metal' } => ({ color, mat: 'metal' });

/** The crown of Elar as a flat badge, w wide. */
function badge(x: number, y: number, z: number, w: number, h: number): P {
  const n = 5;
  const o: [number, number][] = [[-w / 2, 0], [w / 2, 0]];
  for (let i = 0; i < n; i++) {
    const k = w / 2 - (i + 0.5) * (w / n);
    o.push([k + w / n / 2 - 0.001, h * 0.5], [k, h * (i === 2 ? 1.12 : 0.92)]);
  }
  o.push([-w / 2, h * 0.5]);
  return { shape: 'extrude', bone: B, outline: o, depth: 0.09, bevel: 0.025, pos: [x, y, z], ...metal(VR.crest) };
}

/** The throne of Elar: a shell of lime and bronze, six metres high, seat at 2 m. */
function throne(): P[] {
  const out: P[] = [
    // steps in laid slabs, their edges hollowed by two hundred years of kneeling
    ...[-1.75, 0, 1.75].map((x, i) => stone([1.72, 0.3 - (i === 1 ? 0.04 : 0), 4.4], [x, 0.15, 0.2], 1 + i, { color: VR.limeDark, round: 0.2 })),
    ...[-1.1, 1.1].map((x, i) => stone([2.17, 0.32, 3.6], [x, 0.46, 0.05], 5 + i, { color: VR.lime, round: 0.2 })),
    stone([3.3, 1.3, 2.2], [0, 1.24, -0.3], 3, { color: VR.petrol, round: 0.1, taper: 0.97 }),
    // front: two carved posts, a sill and a frieze field between them
    ...pair(stone([0.46, 1.36, 2.5], [1.6, 1.26, -0.2], 8, { color: VR.lime, round: 0.16 })),
    stone([2.8, 0.26, 0.3], [0, 0.76, 0.9], 9, { color: VR.limeLight, round: 0.3 }),
    stone([3.8, 0.24, 2.6], [0, 1.96, -0.2], 4, { color: VR.limeLight, round: 0.35 }),
    coping(3.86, 1.88, 1.06, 0.13, 0.12, VR.crest, 'metal'),
    // faded cushion, still pressed in where he sat, with its cord and tassels
    { shape: 'loft', bone: B, path: [[-1.34, 2.2, -0.06, 0.1, 0.86], [-1.12, 2.26, -0.06, 0.24, 0.98], [-0.5, 2.18, -0.02, 0.17, 1.02], [0.1, 2.14, 0, 0.14, 1.03], [0.7, 2.2, -0.02, 0.19, 1.01], [1.16, 2.27, -0.06, 0.24, 0.97], [1.34, 2.2, -0.06, 0.1, 0.84]], side: [0, 1, 0], sides: 10, power: 2.6, subdiv: 1, color: VR.cloth, mat: 'cloth' },
    { shape: 'loft', bone: B, path: [[-1.36, 2.2, 0.8, 0.045, 0.045], [-0.5, 2.13, 1.02, 0.045, 0.045], [0.3, 2.1, 1.04, 0.045, 0.045], [1.36, 2.2, 0.8, 0.045, 0.045]], sides: 5, subdiv: 2, ...metal(VR.crest) },
    // embroidery: the running wave of the house along the front hem
    { shape: 'loft', bone: B, path: Array.from({ length: 17 }, (_, i): [number, number, number, number, number] => {
      const x = -1.12 + i * 0.14;
      return [x, 2.31 + x * x * 0.17, 0.62 + (i % 2 ? 0.07 : -0.07), 0.035, 0.04];
    }), sides: 4, subdiv: 1, color: VR.crest, mat: 'cloth' },
    ...pair({ shape: 'lathe', bone: B, sides: 6, pos: [1.4, 2.2, 0.86], rot: [28, 0, 0], profile: [[0.02, 0], [0.09, -0.05], [0.07, -0.14], [0.13, -0.42], [0, -0.42]], ...metal(VR.crest) }),
    // back slab with thick flanks: it must read from the side
    { shape: 'loft', bone: B, path: [[0, 1.7, -1.3, 1.95, 0.42], [0, 3.6, -1.46, 1.9, 0.38], [0, 4.7, -1.6, 1.5, 0.3], [0, 5.3, -1.7, 0.8, 0.22]], sides: 14, power: 3.4, subdiv: 1, color: VR.lime, mat: 'stone' },
  ];
  // scallop: nine ribs that run out in points of bronze
  for (let i = 0; i < 9; i++) {
    const a = ((-64 + i * 16) * Math.PI) / 180;
    const l = 3.4 - Math.abs(i - 4) * 0.16;
    const p = (k: number): [number, number, number] => [Math.sin(a) * l * k, 2.3 + Math.cos(a) * l * k, -0.72 - 0.62 * Math.sin(k * 1.6)];
    out.push({ shape: 'loft', bone: B, path: [[...p(0.06), 0.07, 0.1], [...p(0.5), 0.2, 0.16], [...p(0.88), 0.3, 0.16], [...p(1.0), 0.24, 0.12]], side: [Math.cos(a), -Math.sin(a), 0], sides: 6, subdiv: 1, color: i % 2 === 0 ? VR.limeLight : VR.verdiLight, shade: 0.96, mat: i % 2 === 0 ? 'stone' : 'metal' });
    if (i % 2 === 0) out.push({ shape: 'crystal', bone: B, r: 0.13, h: 0.62, sides: 5, pos: [...p(1.1)], rot: [0, 0, (-a * 180) / Math.PI], ...metal(VR.bronzeLight) });
  }
  // arms: a stone cheek, on it a breaking wave of bronze that rolls up under the hand of a giant
  out.push(...pair(stone([0.42, 0.62, 1.7], [1.62, 2.38, -0.3], 11, { color: VR.lime, round: 0.22, taper: [0.9, 0.94] })));
  const roll: [number, number, number, number, number][] = [[1.62, 2.72, -1.15, 0.24, 0.12], [1.62, 2.86, -0.5, 0.25, 0.13], [1.62, 3.0, 0.2, 0.27, 0.13]];
  for (let i = 0; i <= 8; i++) {
    const t = (90 - i * 52) * (Math.PI / 180);
    const r = 0.44 - i * 0.043;
    roll.push([1.62, 2.58 + Math.sin(t) * r, 0.62 + Math.cos(t) * r, 0.28 - i * 0.008, 0.1 - i * 0.006]);
  }
  out.push(...pair({ shape: 'loft', bone: B, path: roll, side: [1, 0, 0], sides: 6, power: 3, subdiv: 0, ...metal(VR.verdi) }));
  // two chased lines follow the wave, as foam does
  for (const dx of [-0.13, 0.13]) out.push(...pair({ shape: 'loft', bone: B, path: roll.slice(0, 7).map(([x, y, z, , d], i): [number, number, number, number, number] => {
    const a = (90 - Math.max(0, i - 3) * 52) * (Math.PI / 180);
    return [x + dx, y + Math.sin(a) * d, z + Math.cos(a) * d, 0.03, 0.03];
  }), side: [1, 0, 0], sides: 4, subdiv: 0, ...metal(VR.verdiDark) }));
  out.push(...pair({ shape: 'sphere', bone: B, r: 0.1, detail: 1, pos: [1.93, 2.58, 0.62], ...metal(VR.bronzeLight) }));
  // the field under the seat: crown of the house over three running waves
  out.push(badge(0, 1.36, 0.84, 1.0, 0.42));
  for (let r = 0; r < 2; r++) {
    const y = 0.98 + r * 0.2;
    const path: [number, number, number, number, number][] = [];
    for (let i = 0; i <= 10; i++) path.push([-1.3 + i * 0.26, y + (((i + r) % 2) - 0.5) * 0.13, 0.84, 0.05, 0.05]);
    out.push({ shape: 'loft', bone: B, path, sides: 5, subdiv: 1, ...metal(r ? VR.crest : VR.verdiLight) });
  }
  out.push(...pair(shell(0.2, [1.6, 1.36, 1.06], [0, 0, 0], VR.verdiLight, 3, 7, false)));
  // what a hundred years under water did to it
  out.push(...coral(-1.9, 0.5, 1.1, 1.6, 3, { arms: 6, r: 0.1, fork: 2 }), ...coral(1.7, 3.4, -1.2, 1.1, 5, { arms: 4, r: 0.08 }), ...coral(2.1, 0.4, -0.6, 1.0, 9, { arms: 5, r: 0.09, color: VR.coralLight }));
  out.push(weed(1.2, 0.5, 1.4, 7, 1.3, 4, { spread: 0.5, w: 0.08 }), weed(-1.0, 4.6, -1.0, 7, 1.7, 6, { spread: 0.5, hang: true, w: 0.09 }), ...barnacles([0.8, 0.9, 1.2], [2, 0.8, 0.1], 10, 5, 0.1));
  return out;
}

/** The small chair beside the throne: oak, a child's cushion, a wooden boat left on the floor. */
function chair(): P[] {
  const wood = { color: 0x94714c, mat: 'wood' as const };
  const leg = (x: number, z: number, h: number): P => ({ shape: 'loft', bone: B, path: [[x * 1.06, 0, z * 1.06, 0.03], [x, h, z, 0.036]], sides: 5, subdiv: 0, ...wood });
  return [
    { shape: 'cyl', bone: B, r: 0.95, h: 0.07, sides: 22, pos: [0, 0.03, 0.05], color: 0x7c4a48, mat: 'cloth' },
    { shape: 'torus', bone: B, r: 0.88, tube: 0.03, segs: 24, sides: 4, pos: [0, 0.07, 0.05], ...metal(VR.crest) },
    leg(-0.26, 0.24, 0.44),
    leg(0.26, 0.24, 0.44),
    leg(-0.26, -0.24, 1.08),
    leg(0.26, -0.24, 1.08),
    { shape: 'rbox', bone: B, segs: 0, size: [0.64, 0.07, 0.58], pos: [0, 0.45, 0], round: 0.4, ...wood },
    { shape: 'rbox', bone: B, segs: 0, size: [0.52, 0.12, 0.46], pos: [0, 0.53, 0.01], round: 0.8, color: 0xa86a58, mat: 'cloth' },
    { shape: 'extrude', bone: B, outline: [[-0.28, 0], [0.28, 0], [0.3, 0.3], [0.16, 0.36], [0, 0.46], [-0.16, 0.36], [-0.3, 0.3]], depth: 0.05, bevel: 0.015, pos: [0, 0.68, -0.25], rot: [-6, 0, 0], ...wood },
    { shape: 'crystal', bone: B, r: 0.05, h: 0.12, sides: 5, pos: [0, 0.94, -0.21], color: VR.glass, emissive: 0.9 },
    // toy boat
    { shape: 'loft', bone: B, path: [[0.6, 0.12, 0.32, 0.03, 0.04], [0.66, 0.11, 0.48, 0.08, 0.06], [0.74, 0.12, 0.66, 0.02, 0.05]], sides: 6, subdiv: 1, color: 0x86604a, mat: 'wood' },
    { shape: 'extrude', bone: B, outline: [[0, 0], [0.16, 0.02], [0.02, 0.26]], depth: 0.015, pos: [0.66, 0.18, 0.48], rot: [0, -60, 0], color: VR.clothPale, mat: 'cloth' },
  ];
}

/** Crown of the Last King, resting on the small chair (fourth phase). */
function crownProp(): P[] {
  return at([...crown(0.62, 0.95, 8, metal(VR.verdi), VR.glass)], 0, 0, 0);
}

/** Bronze gate of the hall, 3 × 3 m, sunk into the wall. */
function gate(): P[] {
  const out: P[] = [];
  for (let r = 0; r < 5; r++) out.push({ shape: 'rbox', bone: B, segs: 0, size: [2.5, 0.52, 0.18], pos: [0, 0.28 + r * 0.55, 0.12], round: 0.22, color: r % 2 === 0 ? VR.verdi : VR.verdiDark, shade: 0.9 + hash(r + 3) * 0.2, mat: 'metal', smooth: 20 });
  for (const x of [-0.9, 0, 0.9]) out.push({ shape: 'rbox', bone: B, segs: 0, size: [0.16, 2.8, 0.14], pos: [x, 1.4, 0.26], round: 0.3, ...metal(VR.bronze) });
  out.push({ shape: 'torus', bone: B, r: 0.52, tube: 0.07, segs: 20, sides: 5, pos: [0, 1.5, 0.36], rot: [90, 0, 0], ...metal(VR.crest) }, ...barnacles([0, 0.5, 0.26], [2, 0.7, 0.08], 9, 4, 0.08), weed(0.8, 2.6, 0.3, 6, 1.2, 8, { spread: 0.3, hang: true }));
  for (const k of [-0.18, 0.06]) out.push({ shape: 'loft', bone: B, path: arcPoints(0, 1.5 + k, 0.3, 200, 340, 5).map(([x, y]) => [x, y, 0.36, 0.035] as [number, number, number, number]), sides: 5, subdiv: 1, ...metal(VR.crest) });
  return out;
}
function gateFrame(): P[] {
  return [
    ...pair(stone([0.6, 3.1, 0.8], [1.62, 1.55, 0.2], 3, { color: VR.limeLight, round: 0.1 })),
    ...pair(stone([0.8, 0.3, 1.0], [1.62, 3.2, 0.24], 5, { color: VR.lime, round: 0.3 })),
    stone([4.0, 0.5, 0.8], [0, 3.55, 0.2], 6, { color: VR.lime, round: 0.15 }),
    lunette(0, 0.0, 2.9, 0.01, 0.0, VR.petrolDark),
    { shape: 'box', bone: B, size: [2.8, 3.1, 0.05], pos: [0, 1.55, 0.0], color: VR.black, mat: 'stone' },
    badge(0, 3.34, 0.64, 0.9, 0.5),
    ...coral(-1.6, 3.4, 0.3, 0.9, 7, { arms: 5 }),
  ];
}

/** Rose window of the ball room; the glass is a separate piece (it goes out when she sings). */
function rose(): P[] {
  const R = 2.5;
  return [
    panel({ w: 7.4, y0: -0.3, y1: 5.8, z: -0.1, seed: 4, course: 0.55, bond: 1.0, color: 0x8f9694, holes: [[-2.3, 0.9, 2.3, 5.5]] }),
    archRing(0, 3.2, 0.0, R, 0.5, 0.34, 20, 3, VR.limeLight, 0, 360),
    archRing(0, 3.2, 0.06, 0.62, 0.2, 0.24, 10, 5, VR.verdi, 0, 360, 'metal'),
    ...Array.from({ length: 10 }, (_, i): P => {
      const a = (i / 10) * Math.PI * 2;
      return { shape: 'loft', bone: B, path: [[Math.cos(a) * 0.75, 3.2 + Math.sin(a) * 0.75, 0.12, 0.09], [Math.cos(a) * 2.5, 3.2 + Math.sin(a) * 2.5, 0.12, 0.12]], sides: 5, subdiv: 0, ...metal(VR.verdi) };
    }),
    ...Array.from({ length: 10 }, (_, i): P => {
      const a = ((i + 0.5) / 10) * 360;
      const x = Math.cos((a * Math.PI) / 180) * 1.95;
      const y = 3.2 + Math.sin((a * Math.PI) / 180) * 1.95;
      return archRing(x, y, 0.06, 0.42, 0.09, 0.12, 6, i, VR.limeLight, a - 100, a + 100);
    }),
    ...pilaster(-3.3, 0.1, -0.2, 5.8, 0.32),
    ...pilaster(3.3, 0.1, -0.2, 5.8, 0.32),
    coping(7.8, 5.8, 0.0, 0.34, 0.9, VR.limeLight),
    ...radial(stone([0.36, 0.8, 0.3], [0, 6.4, 0], 3, { color: VR.lime }), 1, 0),
    ...coral(2.6, 6.0, 0.1, 1.2, 4, { arms: 5, r: 0.08 }),
    weed(-2.4, 5.8, 0.4, 8, 1.8, 4, { spread: 0.6, hang: true, w: 0.09 }),
  ];
}
function roseGlass(lit: boolean): P[] {
  const c = lit ? VR.glass : 0x6fa6c8;
  return [
    lunette(0, 3.2, 3.2, 2.5, 0.0, c, 'crystal', lit ? 0.7 : 0.4, 18),
    { ...lunette(0, 0, 0, 2.5, 0, c, 'crystal', lit ? 0.7 : 0.4, 18), rot: [0, 0, 180], pos: [0, 3.2, 0] } as P,
  ];
}

/** Level gauge of the lock chamber: a bronze board with three marks and three lamps (lamps are separate). */
function gauge(): P[] {
  const out: P[] = [
    stone([1.5, 3.9, 0.5], [0, 1.9, 0.1], 3, { color: VR.limeLight, round: 0.08 }),
    { shape: 'rbox', bone: B, segs: 0, size: [0.95, 3.4, 0.14], pos: [0, 1.95, 0.4], round: 0.15, ...metal(VR.verdiDark) },
    stone([1.9, 0.3, 0.8], [0, 3.95, 0.14], 5, { color: VR.lime }),
    badge(0, 4.12, 0.3, 1.1, 0.6),
  ];
  for (let i = 0; i < 3; i++) {
    const y = 0.75 + i * 1.1;
    out.push({ shape: 'torus', bone: B, r: 0.27, tube: 0.05, segs: 16, sides: 5, pos: [0.12, y, 0.5], rot: [90, 0, 0], ...metal(VR.crest) }, { shape: 'box', bone: B, size: [0.3, 0.06, 0.06], pos: [-0.36, y, 0.5], ...metal(VR.crest) });
    for (let k = 1; k < 4 && i < 2; k++) out.push({ shape: 'box', bone: B, size: [k === 2 ? 0.2 : 0.12, 0.035, 0.05], pos: [-0.38, y + k * 0.275, 0.49], ...metal(VR.bronzeLight) });
  }
  return out;
}

/** Mouth of a canal lane: bronze throat in a stone collar. */
function outlet(): P[] {
  return [
    archRing(0, 0.75, -0.3, 0.95, 0.42, 0.7, 14, 3, VR.lime, 0, 360),
    { shape: 'torus', bone: B, r: 0.92, tube: 0.12, segs: 22, sides: 6, pos: [0, 0.75, 0.42], rot: [90, 0, 0], ...metal(VR.verdi) },
    { shape: 'cyl', bone: B, r: 0.92, h: 0.06, sides: 18, pos: [0, 0.75, 0.1], rot: [90, 0, 0], color: VR.black, mat: 'metal' },
    ...[-0.5, 0, 0.5].map((x): P => ({ shape: 'cyl', bone: B, r: 0.05, h: 1.7 - Math.abs(x) * 0.6, sides: 5, pos: [x, 0.75, 0.3], ...metal(VR.bronze) })),
    ...radial({ shape: 'sphere', bone: B, r: 0.06, detail: 0, ...metal(VR.bronzeLight) } as P, 1, 0),
    weed(0.7, 0.2, 0.5, 6, 0.8, 3, { spread: 0.4 }),
    ...pipe([[1.2, 0, 0.0], [1.2, 1.9, 0.0], [0.6, 2.2, -0.1]], 0.13, { color: VR.bronze }),
  ];
}
function gaugeLamp(): P[] {
  return [{ shape: 'sphere', bone: B, r: 0.23, detail: 2, pos: [0.12, 0, 0.48], squash: [1, 1, 0.5], color: VR.glass, emissive: 0.95 }];
}

export const SET = { throne: 'vra_throne', chair: 'vra_chair', crown: 'vra_crown', gate: 'vra_gate', frame: 'vra_gateframe', rose: 'vra_rose', roseLit: 'vra_rose_lit', roseBlue: 'vra_rose_blue', gauge: 'vra_gauge', lamp: 'vra_gauge_lamp', outlet: 'vra_outlet' } as const;
let done = false;
export function registerArenaProps(): void {
  if (done) return;
  done = true;
  const reg = (id: string, parts: () => P[], height: number): void => registerPropVisual(id, { parts, castShadow: false, height });
  reg(SET.throne, throne, 6);
  reg(SET.chair, chair, 1.1);
  reg(SET.crown, crownProp, 1);
  reg(SET.gate, gate, 2.8);
  reg(SET.frame, gateFrame, 3.8);
  reg(SET.rose, rose, 6);
  reg(SET.roseLit, () => roseGlass(true), 6);
  reg(SET.roseBlue, () => roseGlass(false), 6);
  reg(SET.gauge, gauge, 4.4);
  reg(SET.lamp, gaugeLamp, 1);
  reg(SET.outlet, outlet, 2.2);
}
