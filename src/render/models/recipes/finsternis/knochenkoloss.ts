/**
 * fi_mb_knochenkoloss — a hill made of the dead that got up. It has no head: the two lanterns of Auren burn in its
 * shoulders, and the hundreds it consists of hold on to each other. fi_koloss_haelfte is what remains of one side.
 */
import { boot, leg, tine } from '../../anatomy';
import { place } from '../../compose';
import type { ModelRecipe, PartDef, Proportions, Vec3Tuple } from '../../types';
import { FI_PALETTE, FM, claws, ribs, rng, skull } from './shared';

export const KOLOSS: Proportions = { hipY: 0.72, hipW: 0.27, spineY: 0.92, chestY: 1.18, chestZ: 0.04, neckY: 1.62, headY: 1.66, headZ: 0.06, shoulderW: 0.7, shoulderY: 1.5, upperArm: 0.62, foreArm: 0.6, thigh: 0.34, shin: 0.3 };

/** One of the hundreds: a torso, a head, an arm that reaches for the next one. Stands along +Y, about 0.3 high. */
function soul(seed: number, reach: boolean): PartDef[] {
  const r = rng(seed);
  const c = [FM.boneMid, FM.bone, FM.boneOld, 0xc9bb9d][Math.floor(r() * 4)] as number;
  const out: PartDef[] = [
    { shape: 'loft', bone: '', path: [[0, -0.12, 0, 0.03, 0.026], [0, 0.07, 0.004, 0.06, 0.04], [0, 0.13, 0, 0.022, 0.022]], sides: 4, subdiv: 0, capStart: 'none', capEnd: 'none', color: c, mat: 'bone' },
    { shape: 'loft', bone: '', path: [[0, 0.128, 0.02, 0.02, 0.022], [0, 0.185, 0.012, 0.043, 0.05], [0, 0.232, 0.004, 0.026, 0.03]], sides: 4, subdiv: 0, capStart: 'none', capEnd: 'flat', color: c, mat: 'bone', shade: 1.06 },
  ];
  if (reach) out.push({ shape: 'loft', bone: '', path: [[0.05, 0.09, 0, 0.018], [0.11, 0.15, 0.02, 0.015], [0.1, 0.27, 0.03, 0.013]], sides: 3, subdiv: 0, capStart: 'none', color: c, mat: 'bone' });
  else out.push({ shape: 'loft', bone: '', path: [[-0.05, 0.09, 0, 0.018], [-0.1, 0.0, 0.03, 0.015], [-0.06, -0.1, 0.05, 0.013]], sides: 3, subdiv: 0, capStart: 'none', color: c, mat: 'bone' });
  return out;
}

/** Bodies packed onto an ellipsoid (half axes a) around `at`. */
function crowd(bone: string, at: Vec3Tuple, a: Vec3Tuple, n: number, scale: number, seed: number, arc: [number, number] = [0, 360]): PartDef[] {
  const r = rng(seed);
  const out: PartDef[] = [];
  for (let i = 0; i < n; i++) {
    const v = 0.86 - (1.72 * (i + 0.5)) / n;
    const az = ((arc[0] + ((i * 137.5) % (arc[1] - arc[0]))) * Math.PI) / 180;
    const q = Math.sqrt(1 - v * v);
    const x = Math.sin(az) * q;
    const z = Math.cos(az) * q;
    const yaw = (Math.atan2(x, z) * 180) / Math.PI;
    out.push(...place(soul(seed * 31 + i, r() < 0.55), { bone, pos: [at[0] + x * a[0], at[1] + v * a[1], at[2] + z * a[2]], rot: [-v * 40 + (r() - 0.5) * 30, yaw, (r() - 0.5) * 100], scale: scale * (0.85 + r() * 0.35) }));
  }
  return out;
}

/** What lies between the bones: nearly black, so that every bone stands out against it. */
const GAP = 0x352c38;
const TONES = [FM.bone, FM.boneMid, 0xc9bb9d, FM.boneOld, FM.boneMid] as const;

/** Long bones laid along a limb like the strands of a muscle, slightly twisted. `prof` = [y, radius] from top to bottom. */
function strands(bone: string, prof: readonly [number, number][], n: number, seed: number, o: { at?: [number, number]; twist?: number; r?: number; flat?: number; mirror?: boolean } = {}): PartDef[] {
  const rnd = rng(seed);
  const [cx, cz] = o.at ?? [0, 0];
  const top = prof[0]![0];
  const len = prof[prof.length - 1]![0] - top;
  const radius = (y: number): number => {
    for (let i = 1; i < prof.length; i++) {
      const [a, b] = [prof[i - 1]!, prof[i]!];
      if (y >= b[0]) return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]);
    }
    return prof[prof.length - 1]![1];
  };
  return Array.from({ length: n }, (_, i): PartDef => {
    const az = ((i + (rnd() - 0.5) * 0.3) / n) * Math.PI * 2;
    const tw = (o.twist ?? 0.5) * (0.6 + rnd() * 0.8);
    const from = rnd() * 0.14 - 0.04;
    const to = 1.04 - rnd() * 0.16;
    const w = (o.r ?? 0.055) * (0.85 + rnd() * 0.35);
    const st = (t: number, k: number, lift: number): [number, number, number, number] => {
      const y = top + len * t;
      const q = radius(y) + lift;
      return [cx + Math.sin(az + tw * t) * q, y, cz + Math.cos(az + tw * t) * q * (o.flat ?? 1), w * k];
    };
    return { shape: 'loft', bone, path: [st(from, 1.6, 0.014), st(from + 0.16, 0.8, 0), st(to - 0.16, 0.74, 0), st(to, 1.65, 0.014)], sides: 4, subdiv: 0, capStart: 'flat', capEnd: 'flat', color: TONES[Math.floor(rnd() * TONES.length)] as number, mat: 'bone', shade: 0.92 + rnd() * 0.14, mirror: o.mirror };
  });
}
/** A skull the size of a fist in a mass of thousands: five sides, two holes. Looks along `yaw`, tilted up by `pitch`. */
function head(bone: string, pos: Vec3Tuple, s: number, yaw: number, pitch = -25, roll = 0, lit = false): PartDef[] {
  const eye = (x: number): PartDef => ({ shape: 'crystal', bone: '', r: 0.15, h: 0.3, sides: 4, mid: 0.5, pos: [x, 0.0, 0.37], ...(lit ? { color: 'accent', emissive: 1 } : { color: FM.void }) }) as PartDef;
  return place([
    { shape: 'loft', bone: '', path: [[0, -0.46, 0.16, 0.2, 0.18], [0, -0.06, 0.06, 0.36, 0.38], [0, 0.3, -0.05, 0.4, 0.46], [0, 0.52, -0.06, 0.18, 0.22]], sides: 6, subdiv: 0, capStart: 'flat', capEnd: 'flat', color: lit ? 'bone' : TONES[Math.floor(s * 97) % 3] as number, mat: 'bone', shade: 1.04 },
    eye(-0.17), eye(0.17),
  ], { bone, pos, rot: [pitch, yaw, roll], scale: s });
}

/** A lantern of Auren between fingers of bone. */
function lantern(bone: string, x: number, s: 1 | -1): PartDef[] {
  const out: PartDef[] = [
    { shape: 'crystal', bone, r: 0.07, h: 0.2, sides: 6, mid: 0.35, pos: [x, 0.15, 0.05], color: FM.corona, emissive: 0.4 },
    { shape: 'lathe', bone, sides: 6, profile: [[0.09, 0.0], [0.13, 0.1], [0.125, 0.24]], capStart: 'none', capEnd: 'none', pos: [x, 0.02, 0.05], color: 0x54402a, mat: 'metal' } as PartDef,
    { shape: 'sphere', bone, r: 0.21, detail: 0, squash: [1.05, 0.7, 1.0], pos: [x, -0.02, 0.0], color: FM.boneDark, mat: 'bone' },
    { shape: 'torus', bone, r: 0.15, tube: 0.02, segs: 12, sides: 3, pos: [x, 0.13, 0.05], rot: [0, 0, 0], color: FM.goldLight, mat: 'metal' },
    { shape: 'cone', bone, r: 0.1, h: 0.12, sides: 6, pos: [x, 0.31, 0.05], color: FM.gold, mat: 'metal' },
  ];
  for (const d of [20, 110, 200, 290]) {
    const a = (d * Math.PI) / 180;
    const c = Math.sin(a);
    const k = Math.cos(a);
    out.push(tine(bone, [[x + c * 0.19, -0.02, 0.05 + k * 0.19], [x + c * 0.24, 0.16, 0.05 + k * 0.24], [x + c * 0.12 + s * 0.02, 0.33, 0.05 + k * 0.12]], 0.036, { sides: 4, subdiv: 0 }));
  }
  return out;
}

const armOf = (side: 'L' | 'R', seed: number): PartDef[] => {
  const m = side === 'L' ? 1 : -1;
  return [
    { shape: 'loft', bone: 'upperarm_' + side, path: [[0, 0.06, 0, 0.18], [0, -0.16, 0, 0.17], [0, -0.62, 0, 0.1]], sides: 7, subdiv: 0, color: GAP, mat: 'bone' },
    { shape: 'loft', bone: 'forearm_' + side, path: [[0, 0.08, 0, 0.11], [0, -0.2, 0, 0.17], [0, -0.6, 0.02, 0.14]], sides: 7, subdiv: 0, color: GAP, mat: 'bone' },
    ...strands('upperarm_' + side, [[0.02, 0.17], [-0.16, 0.17], [-0.6, 0.1]], 7, seed, { twist: 0.7 * m }),
    ...strands('forearm_' + side, [[0.1, 0.1], [-0.22, 0.18], [-0.62, 0.15]], 9, seed + 3, { at: [0, 0.01], twist: -0.6 * m, r: 0.06 }),
    ...head('upperarm_' + side, [m * 0.17, -0.2, 0.08], 0.21, m * 60, -20, 12),
    ...head('forearm_' + side, [m * 0.1, -0.06, 0.13], 0.23, m * 24, -34, -10 * m),
    ...head('forearm_' + side, [m * 0.18, -0.34, 0.04], 0.2, m * 80, -14, 20),
    { shape: 'rbox', bone: 'hand_' + side, segs: 0, size: [0.3, 0.24, 0.24], round: 0.5, pos: [0, -0.06, 0.03], color: FM.boneMid, mat: 'bone' },
    ...claws('hand_' + side, [0, -0.14, 0.05], 5, 0.28, 0.058, 0.36, { curl: 0.55, sides: 4 }),
    ...skull('hand_' + side, [0, 0.0, 0.14], 0.2, [-20, 0, 8], { sides: 6 }),
  ];
};

const trunk = (half: 0 | 1): PartDef[] => [
  { shape: 'loft', bone: 'spine', path: [[0, -0.34, 0, 0.21, 0.17], [0, -0.12, 0, 0.26, 0.21], [0, 0.12, 0, 0.33, 0.25]], sides: 8, subdiv: 0, color: GAP, mat: 'bone' },
  { shape: 'loft', bone: 'chest', path: [[0, -0.2, 0, 0.32, 0.24], [0, 0.08, 0, 0.46, 0.29], [half ? 0.12 : 0, 0.3, -0.02, half ? 0.38 : 0.52, 0.27], [half ? 0.16 : 0, 0.42, -0.02, 0.26, 0.17]], sides: 9, subdiv: 0, color: GAP, mat: 'bone' },
  ...strands('spine', [[0.14, 0.33], [-0.1, 0.27], [-0.34, 0.21]], 9, 57, { flat: 0.8, r: 0.062, twist: 0.35 }),
  // a rib cage of giants, open in front: what they are huddled around burns in there
  ...ribs('chest', 3, 0.2, 0.15, 0.5, 0.38, 0.05, { gap: 0.3, sides: 4 }),
  { shape: 'sphere', bone: 'chest', r: 0.15, detail: 1, squash: [0.85, 1.2, 0.9], pos: [0, 0.04, 0.24], color: 'accent', emissive: 0.7 },
  // the shoulders seen from above: a rampart of long bones and faces
  ...([[-0.5, 0.36, 0.1, -0.06, 0.47, 0.16], [-0.46, 0.4, -0.1, 0.06, 0.5, -0.06], [-0.5, 0.33, -0.26, 0.1, 0.42, -0.24], [0.5, 0.36, 0.12, 0.08, 0.46, 0.17], [0.48, 0.41, -0.08, 0.0, 0.48, 0.05], [0.52, 0.34, -0.24, -0.04, 0.4, -0.28]] as const)
    .filter((q) => !half || q[0] > 0)
    .map((q, i): PartDef => ({ shape: 'loft', bone: 'chest', path: [[q[0], q[1], q[2], 0.095], [q[0] * 0.8 + q[3] * 0.2, q[1] + 0.03, q[2] * 0.8 + q[5] * 0.2, 0.06], [q[3] * 0.8 + q[0] * 0.2, q[4] + 0.01, q[5] * 0.8 + q[2] * 0.2, 0.058], [q[3], q[4], q[5], 0.09]], sides: 5, subdiv: 0, color: TONES[i % 5] as number, mat: 'bone' })),
  ...head('chest', [0.3, 0.33, 0.24], 0.25, 24, -34, 8), ...head('chest', [0.46, 0.14, 0.2], 0.22, 48, -16, -14), ...head('chest', [0.26, 0.44, -0.2], 0.23, 150, -30, 0),
  ...(half ? [] : [...head('chest', [-0.28, 0.34, 0.25], 0.23, -20, -36, -12), ...head('chest', [-0.47, 0.12, 0.2], 0.24, -52, -14, 10), ...head('chest', [-0.24, 0.43, -0.22], 0.25, 200, -28, 8)]),
  // and those who have not let go yet
  ...crowd('chest', [0, 0.02, 0], [0.46, 0.34, 0.34], half ? 3 : 7, 1.35, 41),
  ...crowd('spine', [0, -0.1, 0], [0.31, 0.2, 0.26], half ? 2 : 4, 1.2, 57),
];
/** Where a head should be: a ring of raised arms. */
const crown: PartDef[] = [
  { shape: 'lathe', bone: 'neck', profile: [[0.2, -0.08], [0.17, 0.04], [0.1, 0.02], [0, -0.02]], sides: 9, color: FM.boneMid, mat: 'bone' },
  { shape: 'sphere', bone: 'neck', r: 0.1, detail: 0, squash: [1, 0.4, 1], pos: [0, 0.02, 0], color: FM.void },
  ...[10, 70, 130, 195, 250, 310].map((d, i): PartDef => {
    const a = (d * Math.PI) / 180;
    const c = Math.sin(a);
    const k = Math.cos(a);
    return tine('neck', [[c * 0.15, -0.02, k * 0.15], [c * 0.22, 0.14 + (i % 3) * 0.04, k * 0.2], [c * (0.12 + (i % 2) * 0.12), 0.28 + (i % 3) * 0.06, k * 0.16]], 0.034, { sides: 4, subdiv: 0, color: i % 2 ? 'bone' : FM.boneMid });
  }),
];
const legs: PartDef[] = [
  { shape: 'loft', bone: 'hips', path: [[-0.3, 0.02, 0, 0.13, 0.17], [0, 0.06, 0.02, 0.18, 0.2], [0.3, 0.02, 0, 0.13, 0.17]], sides: 7, subdiv: 0, color: FM.boneMid, mat: 'bone' },
  leg(0.34, 0.3, [0.19, 0.17, 0.12, 0.15, 0.13], { color: GAP, mat: 'bone', sides: 7, fwd: 0.03 }),
  ...strands('thigh_L', [[0.05, 0.2], [-0.14, 0.18], [-0.34, 0.13]], 5, 71, { r: 0.058, mirror: true }),
  ...strands('shin_L', [[0.06, 0.13], [-0.14, 0.16], [-0.32, 0.14]], 5, 75, { at: [0, 0.02], r: 0.052, twist: -0.3, mirror: true }),
  boot(0.42, 0.17, 0.16, { color: FM.boneMid, mat: 'bone', sides: 7 }),
  ...claws('foot_L', [0, 0.04, 0.24], 4, 0.02, 0.06, 0.3, { mirror: true, curl: 8, sides: 3 }),
];

export const knochenkoloss: ModelRecipe = {
  archetype: 'heavy',
  proportions: KOLOSS,
  palette: FI_PALETTE,
  height: 1.95,
  scale: 1,
  glow: 1.7,
  shadowRadius: 1.05,
  anim: { set: 'fi_koloss', phases: ['fi_koloss', 'fi_koloss_bruch'], walkSpeed: 0.7, runSpeed: 2.0, lean: 3, tempo: 0.62 },
  parts: [...trunk(0), ...crown, ...legs, ...armOf('L', 11), ...armOf('R', 23), ...lantern('upperarm_L', 0.04, 1), ...lantern('upperarm_R', -0.04, -1)],
  portrait: { yaw: 24, center: 0.66, zoom: 0.95 },
};

/** One side of him: a single arm, a single lantern, the torn edge still reaching for the other half. */
export const kolossHaelfte: ModelRecipe = {
  ...knochenkoloss,
  shadowRadius: 0.9,
  anim: { set: 'fi_koloss_halb', walkSpeed: 0.8, runSpeed: 2.6, lean: 6, tempo: 0.8 },
  parts: [
    ...trunk(1), ...legs, ...armOf('L', 11), ...lantern('upperarm_L', 0.04, 1),
    // the break: ribs and hands that hold on to nothing
    ...[0.34, 0.2, 0.06, -0.08, -0.2].map((y, i): PartDef => tine(i < 3 ? 'chest' : 'spine', [[-0.28, i < 3 ? y : y + 0.24, 0.1 - i * 0.05], [-0.5 - (i % 2) * 0.1, (i < 3 ? y : y + 0.24) + 0.07, 0.12 - i * 0.05], [-0.68 - (i % 2) * 0.12, (i < 3 ? y : y + 0.24) - 0.05, 0.16 - i * 0.05]], 0.05, { sides: 5, subdiv: 0, color: i % 2 ? FM.boneMid : 'bone' })),
    { shape: 'loft', bone: 'chest', path: [[-0.3, 0.32, 0.05, 0.03, 0.07], [-0.37, 0.08, 0.04, 0.035, 0.12], [-0.3, -0.18, 0.03, 0.02, 0.06]], sides: 4, subdiv: 0, color: 'accent', emissive: 0.8 },
  ],
};
