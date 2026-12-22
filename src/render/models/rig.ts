/**
 * Skeleton templates per archetype and the allocation-free pose → bone-matrix evaluation.
 *
 * A Rig is a flat description (parent indices + rest translations, identity rest rotations). Instances own a pose
 * buffer (POSE_STRIDE floats per bone: quaternion xyzw, position offset xyz, scale xyz) and a world-matrix buffer;
 * no THREE.Bone objects are involved.
 *
 * Bone order is stable per archetype: base bones first (identical for every recipe of that archetype, so compiled
 * clips are shared), then recipe chains, then recipe spinners.
 */
import type { Archetype, ChainDef, Proportions, RopeDef, SpinnerDef, Vec3Tuple } from './types';

export const POSE_STRIDE = 10;
export const WORLD_STRIDE = 12;

type BoneSpec = [name: string, parent: string | null, x: number, y: number, z: number];

export interface RigChain {
  name: string;
  /** Bone indices from the attachment outwards. */
  bones: number[];
  stiffness: number;
  damping: number;
  drag: number;
  sag: number;
  sway: number;
  /** Unit rest direction of the chain in model space. */
  dir: Vec3Tuple;
  /** Bone the chain hangs from, gravity / lag response, free rope (see ChainDef). */
  parent: number;
  hang: number;
  rope: RopeDef | null;
  segLen: number;
  /** True for chains that are part of the archetype (tails) and may also be keyframed. */
  builtin: boolean;
}

export interface RigSpinner {
  bone: number;
  spin: number;
  bob: number;
  bobHz: number;
  tiltX: number;
  tiltZ: number;
  phase: number;
}

/** Indices of semantically important bones (-1 when the archetype has none). */
export interface RigSemantics {
  root: number;
  /** Main body bone that carries hover / bob / squash (hips, body, stem_0 …). */
  body: number;
  chest: number;
  head: number;
  handR: number;
  handL: number;
}

export interface Rig {
  archetype: Archetype;
  count: number;
  /** Number of base (archetype) bones; clips only address these. */
  baseCount: number;
  names: string[];
  index: Map<string, number>;
  parent: Int16Array;
  restLocal: Float32Array;
  restWorld: Float32Array;
  chains: RigChain[];
  spinners: RigSpinner[];
  sem: RigSemantics;
}

function num(p: Proportions | undefined, key: string, def: number): number {
  const v = p ? p[key] : undefined;
  return typeof v === 'number' && Number.isFinite(v) ? v : def;
}

function sides(out: BoneSpec[], name: string, parent: string, x: number, y: number, z: number): void {
  out.push([name.replace('#', 'L'), parent.replace('#', 'L'), x, y, z]);
  out.push([name.replace('#', 'R'), parent.replace('#', 'R'), -x, y, z]);
}

/** Shared biped layout used by humanoid / heavy / construct (and the upper half by floater). */
function biped(p: Proportions | undefined, d: Record<string, number>): BoneSpec[] {
  const g = (k: string): number => num(p, k, d[k] as number);
  const hipY = g('hipY');
  const out: BoneSpec[] = [
    ['root', null, 0, 0, 0],
    ['hips', 'root', 0, hipY, g('hipZ')],
    ['spine', 'hips', 0, g('spineY'), g('hipZ')],
    ['chest', 'spine', 0, g('chestY'), g('chestZ')],
    ['neck', 'chest', 0, g('neckY'), g('headZ')],
    ['head', 'neck', 0, g('headY'), g('headZ')],
  ];
  const sw = g('shoulderW');
  const sy = g('shoulderY');
  const ua = g('upperArm');
  const fa = g('foreArm');
  const az = g('chestZ');
  sides(out, 'upperarm_#', 'chest', sw, sy, az);
  sides(out, 'forearm_#', 'upperarm_#', sw, sy - ua, az);
  sides(out, 'hand_#', 'forearm_#', sw, sy - ua - fa, az);
  const hw = g('hipW');
  const th = g('thigh');
  const sh = g('shin');
  const legTop = hipY - 0.03;
  sides(out, 'thigh_#', 'hips', hw, legTop, g('hipZ'));
  sides(out, 'shin_#', 'thigh_#', hw, legTop - th, g('hipZ'));
  sides(out, 'foot_#', 'shin_#', hw, Math.max(0.05, legTop - th - sh), g('hipZ'));
  return out;
}

const HUMANOID_DEFAULTS = {
  hipY: 0.86,
  hipZ: 0,
  hipW: 0.11,
  spineY: 1.0,
  chestY: 1.2,
  chestZ: 0,
  neckY: 1.44,
  headY: 1.52,
  headZ: 0,
  shoulderW: 0.24,
  shoulderY: 1.38,
  upperArm: 0.27,
  foreArm: 0.25,
  thigh: 0.4,
  shin: 0.36,
};
const HEAVY_DEFAULTS = {
  hipY: 0.82,
  hipZ: 0,
  hipW: 0.2,
  spineY: 1.02,
  chestY: 1.34,
  chestZ: 0.04,
  neckY: 1.66,
  headY: 1.7,
  headZ: 0.12,
  shoulderW: 0.5,
  shoulderY: 1.56,
  upperArm: 0.44,
  foreArm: 0.44,
  thigh: 0.38,
  shin: 0.34,
};
const CONSTRUCT_DEFAULTS = {
  hipY: 0.9,
  hipZ: 0,
  hipW: 0.2,
  spineY: 1.08,
  chestY: 1.36,
  chestZ: 0,
  neckY: 1.7,
  headY: 1.76,
  headZ: 0.04,
  shoulderW: 0.46,
  shoulderY: 1.58,
  upperArm: 0.4,
  foreArm: 0.42,
  thigh: 0.42,
  shin: 0.38,
};

const BUILDERS: Record<Archetype, (p: Proportions | undefined) => BoneSpec[]> = {
  humanoid: (p) => biped(p, HUMANOID_DEFAULTS),
  heavy: (p) => biped(p, HEAVY_DEFAULTS),
  construct: (p) => biped(p, CONSTRUCT_DEFAULTS),

  floater: (p) => {
    const hipY = num(p, 'hipY', 0.92);
    const chestY = num(p, 'chestY', 1.2);
    const sw = num(p, 'shoulderW', 0.2);
    const sy = num(p, 'shoulderY', 1.36);
    const ua = num(p, 'upperArm', 0.26);
    const fa = num(p, 'foreArm', 0.24);
    const out: BoneSpec[] = [
      ['root', null, 0, 0, 0],
      ['hips', 'root', 0, hipY, 0],
      ['chest', 'hips', 0, chestY, 0],
      ['neck', 'chest', 0, num(p, 'neckY', 1.42), 0],
      ['head', 'neck', 0, num(p, 'headY', 1.5), 0],
    ];
    sides(out, 'upperarm_#', 'chest', sw, sy, 0);
    sides(out, 'forearm_#', 'upperarm_#', sw, sy - ua, 0);
    sides(out, 'hand_#', 'forearm_#', sw, sy - ua - fa, 0);
    const seg = num(p, 'tailSeg', 0.26);
    out.push(['tail_0', 'hips', 0, hipY - 0.1, -0.02]);
    out.push(['tail_1', 'tail_0', 0, hipY - 0.1 - seg, -0.06]);
    out.push(['tail_2', 'tail_1', 0, hipY - 0.1 - seg * 2, -0.12]);
    return out;
  },

  quadruped: (p) => {
    const h = num(p, 'bodyY', 0.74);
    const half = num(p, 'bodyLen', 0.86) * 0.5;
    const legW = num(p, 'legW', 0.16);
    const upper = num(p, 'upperLeg', 0.32);
    const lower = num(p, 'lowerLeg', 0.3);
    const neck = num(p, 'neckLen', 0.26);
    const headY = h + num(p, 'headRise', 0.2);
    const tailSeg = num(p, 'tailSeg', 0.22);
    const out: BoneSpec[] = [
      ['root', null, 0, 0, 0],
      ['body', 'root', 0, h, 0],
      ['hips', 'body', 0, h - 0.02, -half],
      ['chest', 'body', 0, h + 0.02, half * 0.75],
      ['neck', 'chest', 0, h + 0.1, half + 0.05],
      ['head', 'neck', 0, headY, half + neck],
      ['jaw', 'head', 0, headY - 0.06, half + neck + 0.06],
    ];
    const fz = half * 0.8;
    const bz = -half - 0.02;
    const top = h - 0.08;
    sides(out, 'leg_F#_0', 'chest', legW, top, fz);
    sides(out, 'leg_F#_1', 'leg_F#_0', legW, top - upper, fz - 0.03);
    sides(out, 'leg_F#_2', 'leg_F#_1', legW, Math.max(0.05, top - upper - lower), fz + 0.02);
    sides(out, 'leg_B#_0', 'hips', legW * 0.95, top, bz);
    sides(out, 'leg_B#_1', 'leg_B#_0', legW * 0.95, top - upper, bz - 0.08);
    sides(out, 'leg_B#_2', 'leg_B#_1', legW * 0.95, Math.max(0.05, top - upper - lower), bz - 0.02);
    out.push(['tail_0', 'hips', 0, h + 0.02, -half - 0.12]);
    out.push(['tail_1', 'tail_0', 0, h - 0.02, -half - 0.12 - tailSeg]);
    out.push(['tail_2', 'tail_1', 0, h - 0.08, -half - 0.12 - tailSeg * 2]);
    // a long beast stands behind the point its enemies walk up to: its head must not hang over them
    const z = num(p, 'bodyZ', 0);
    if (z !== 0) for (const b of out) if (b[1] !== null) b[4] += z;
    return out;
  },

  serpent: (p) => {
    const seg = num(p, 'seg', 0.36);
    const rise = num(p, 'rise', 0.95);
    const y = num(p, 'bodyY', 0.24);
    const out: BoneSpec[] = [
      ['root', null, 0, 0, 0],
      ['body', 'root', 0, y, 0],
      ['spine_0', 'body', 0, y + 0.04, seg * 0.6],
      ['spine_1', 'spine_0', 0, y + rise * 0.35, seg * 1.25],
      ['neck', 'spine_1', 0, y + rise * 0.72, seg * 1.5],
      ['head', 'neck', 0, y + rise, seg * 1.75],
      ['jaw', 'head', 0, y + rise - 0.07, seg * 1.9],
      ['tail_0', 'body', 0, y, -seg * 0.6],
      ['tail_1', 'tail_0', 0, y, -seg * 1.6],
      ['tail_2', 'tail_1', 0, y - 0.03, -seg * 2.5],
      ['tail_3', 'tail_2', 0, y - 0.06, -seg * 3.3],
    ];
    // bodyZ: a long worm trails behind the point its enemies walk up to, so that its head stands on that point
    const z = num(p, 'bodyZ', 0);
    if (z !== 0) for (const b of out) if (b[1] !== null) b[4] += z;
    return out;
  },

  insectoid: (p) => {
    const y = num(p, 'bodyY', 0.46);
    const reach = num(p, 'legReach', 0.34);
    const w = num(p, 'bodyW', 0.2);
    const out: BoneSpec[] = [
      ['root', null, 0, 0, 0],
      ['body', 'root', 0, y, 0],
      ['abdomen', 'body', 0, y + 0.04, -0.3],
      ['head', 'body', 0, y - 0.03, 0.34],
    ];
    sides(out, 'mandible_#', 'head', 0.09, y - 0.08, 0.48);
    const zs = [0.24, 0, -0.22];
    const spread = [0.28, 0.02, -0.24];
    for (let i = 0; i < 3; i++) {
      sides(out, `leg_#${i}_0`, 'body', w, y - 0.02, zs[i] as number);
      sides(out, `leg_#${i}_1`, `leg_#${i}_0`, w + reach, y + 0.2, (zs[i] as number) + (spread[i] as number) * 0.6);
    }
    // hinges of a pair of wing cases (unused by spiders)
    sides(out, 'elytron_#', 'body', num(p, 'elytronX', 0.04), y + num(p, 'elytronY', 0.2), num(p, 'elytronZ', 0.05));
    return out;
  },

  plant: (p) => {
    const h = num(p, 'height', 1.15);
    const out: BoneSpec[] = [
      ['root', null, 0, 0, 0],
      ['stem_0', 'root', 0, 0.08, 0],
      ['stem_1', 'stem_0', 0, h * 0.36, 0],
      ['stem_2', 'stem_1', 0, h * 0.68, 0.04],
      ['head', 'stem_2', 0, h, 0.12],
      ['jaw', 'head', 0, h - 0.06, 0.22],
    ];
    sides(out, 'vine_#_0', 'stem_0', 0.22, 0.16, 0.02);
    sides(out, 'vine_#_1', 'vine_#_0', 0.46, 0.5, 0.06);
    return out;
  },

  blob: (p) => {
    const r = num(p, 'radius', 0.42);
    return [
      ['root', null, 0, 0, 0],
      ['body', 'root', 0, r * 0.75, 0],
      ['core', 'body', 0, r * 1.05, 0],
      ['lobe_0', 'body', r * 0.75, r * 0.55, r * 0.55],
      ['lobe_1', 'body', -r * 0.75, r * 0.55, r * 0.55],
      ['lobe_2', 'body', r * 0.75, r * 0.55, -r * 0.55],
      ['lobe_3', 'body', -r * 0.75, r * 0.55, -r * 0.55],
    ];
  },

  winged: (p) => {
    const y = num(p, 'bodyY', 1.05);
    const span = num(p, 'wingSpan', 0.5);
    const out: BoneSpec[] = [
      ['root', null, 0, 0, 0],
      ['body', 'root', 0, y, 0],
      ['head', 'body', 0, y + 0.1, 0.24],
    ];
    sides(out, 'wing_#_0', 'body', 0.1, y + 0.08, 0);
    sides(out, 'wing_#_1', 'wing_#_0', 0.1 + span, y + 0.1, -0.02);
    sides(out, 'leg_#', 'body', 0.07, y - 0.14, -0.02);
    out.push(['tail_0', 'body', 0, y - 0.02, -0.24]);
    out.push(['tail_1', 'tail_0', 0, y - 0.06, -0.46]);
    return out;
  },
};

/** Archetype built-in spring chains (bone name prefix, params). */
const BUILTIN_CHAINS: Partial<Record<Archetype, { name: string; n: number; stiffness: number; damping: number; drag: number; sway: number }[]>> = {
  quadruped: [{ name: 'tail', n: 3, stiffness: 70, damping: 8, drag: 0.9, sway: 4 }],
  floater: [{ name: 'tail', n: 3, stiffness: 26, damping: 5, drag: 1.5, sway: 5 }],
  serpent: [{ name: 'tail', n: 4, stiffness: 50, damping: 7, drag: 0.6, sway: 2 }],
  winged: [{ name: 'tail', n: 2, stiffness: 50, damping: 7, drag: 1, sway: 3 }],
};

const BODY_BONE: Record<Archetype, string> = {
  humanoid: 'hips',
  heavy: 'hips',
  construct: 'hips',
  floater: 'hips',
  quadruped: 'body',
  serpent: 'body',
  insectoid: 'body',
  plant: 'stem_0',
  blob: 'body',
  winged: 'body',
};

/** Swap the side marker of a bone name: hand_L ↔ hand_R, leg_FL_0 ↔ leg_FR_0, leg_L1_0 ↔ leg_R1_0. */
export function mirrorBoneName(name: string): string {
  return name.replace(/(_[FB]?)(L|R)(?=$|_|\d)/, (_m, pre: string, side: string) => pre + (side === 'L' ? 'R' : 'L'));
}

/** Names of the base bones of an archetype (stable order). */
export function baseBoneNames(archetype: Archetype): string[] {
  return BUILDERS[archetype](undefined).map((b) => b[0]);
}

export function buildRig(archetype: Archetype, proportions?: Proportions, chains?: readonly ChainDef[], spinners?: readonly SpinnerDef[]): Rig {
  const specs = (BUILDERS[archetype] ?? BUILDERS.humanoid)(proportions);
  const baseCount = specs.length;
  const names: string[] = [];
  const index = new Map<string, number>();
  const parents: number[] = [];
  const world: number[] = [];
  const add = (name: string, parent: number, x: number, y: number, z: number): number => {
    const i = names.length;
    names.push(name);
    index.set(name, i);
    parents.push(parent);
    world.push(x, y, z);
    return i;
  };
  for (const [name, parent, x, y, z] of specs) add(name, parent === null ? -1 : (index.get(parent) ?? 0), x, y, z);

  const rigChains: RigChain[] = [];
  for (const b of BUILTIN_CHAINS[archetype] ?? []) {
    const bones: number[] = [];
    for (let i = 0; i < b.n; i++) {
      const bi = index.get(`${b.name}_${i}`);
      if (bi !== undefined) bones.push(bi);
    }
    if (bones.length === 0) continue;
    const first = bones[0] as number;
    const last = bones[bones.length - 1] as number;
    const dir = normalize3([
      (world[last * 3] as number) - (world[first * 3] as number),
      (world[last * 3 + 1] as number) - (world[first * 3 + 1] as number),
      (world[last * 3 + 2] as number) - (world[first * 3 + 2] as number),
    ]);
    rigChains.push({ name: b.name, bones, stiffness: b.stiffness, damping: b.damping, drag: b.drag, sag: 0, sway: b.sway, dir: bones.length > 1 ? dir : [0, -1, 0], parent: 0, hang: 0, rope: null, segLen: 0, builtin: true });
  }
  for (const c of chains ?? []) {
    const pi = index.get(c.bone) ?? 0;
    const dir = normalize3(c.dir);
    let x = (world[pi * 3] as number) + c.pos[0];
    let y = (world[pi * 3 + 1] as number) + c.pos[1];
    let z = (world[pi * 3 + 2] as number) + c.pos[2];
    let parent = pi;
    const bones: number[] = [];
    const n = Math.max(1, Math.min(8, Math.round(c.segments)));
    for (let i = 0; i < n; i++) {
      const bi = add(`${c.name}_${i}`, parent, x, y, z);
      bones.push(bi);
      parent = bi;
      x += dir[0] * c.segLen;
      y += dir[1] * c.segLen;
      z += dir[2] * c.segLen;
    }
    rigChains.push({
      name: c.name,
      bones,
      stiffness: c.stiffness ?? 60,
      damping: c.damping ?? 9,
      drag: c.drag ?? 1,
      sag: c.sag ?? 0,
      sway: c.sway ?? 2,
      dir,
      parent: pi,
      hang: c.hang ?? 0,
      rope: c.rope ?? null,
      segLen: c.segLen,
      builtin: false,
    });
  }
  const rigSpinners: RigSpinner[] = [];
  let si = 0;
  for (const s of spinners ?? []) {
    const pi = index.get(s.bone) ?? 0;
    const bi = add(s.name, pi, (world[pi * 3] as number) + s.pos[0], (world[pi * 3 + 1] as number) + s.pos[1], (world[pi * 3 + 2] as number) + s.pos[2]);
    rigSpinners.push({ bone: bi, spin: s.spin, bob: s.bob ?? 0, bobHz: s.bobHz ?? 0.5, tiltX: s.tilt ? s.tilt[0] : 0, tiltZ: s.tilt ? s.tilt[1] : 0, phase: si++ * 2.399 });
  }

  const count = names.length;
  const parent = new Int16Array(count);
  const restWorld = new Float32Array(count * 3);
  const restLocal = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const p = parents[i] as number;
    parent[i] = p;
    for (let k = 0; k < 3; k++) {
      const w = world[i * 3 + k] as number;
      restWorld[i * 3 + k] = w;
      restLocal[i * 3 + k] = p >= 0 ? w - (world[p * 3 + k] as number) : w;
    }
  }
  const find = (n: string): number => index.get(n) ?? -1;
  const sem: RigSemantics = {
    root: 0,
    body: find(BODY_BONE[archetype] ?? 'hips'),
    chest: find('chest'),
    head: find('head'),
    handR: find('hand_R'),
    handL: find('hand_L'),
  };
  if (sem.body < 0) sem.body = 0;
  return { archetype, count, baseCount, names, index, parent, restLocal, restWorld, chains: rigChains, spinners: rigSpinners, sem };
}

function normalize3(v: readonly number[]): Vec3Tuple {
  const x = v[0] as number;
  const y = v[1] as number;
  const z = v[2] as number;
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

/** Reset a pose buffer to the bind pose (identity rotations, zero offsets, unit scale). */
export function resetPose(pose: Float32Array, count: number): void {
  for (let i = 0, o = 0; i < count; i++, o += POSE_STRIDE) {
    pose[o] = 0;
    pose[o + 1] = 0;
    pose[o + 2] = 0;
    pose[o + 3] = 1;
    pose[o + 4] = 0;
    pose[o + 5] = 0;
    pose[o + 6] = 0;
    pose[o + 7] = 1;
    pose[o + 8] = 1;
    pose[o + 9] = 1;
  }
}

/**
 * Evaluate the hierarchy: pose (local TRS relative to the rest translation) → model-space 3x4 matrices
 * (column-major: 3 basis columns + translation).
 */
export function computeWorld(rig: Rig, pose: Float32Array, world: Float32Array): void {
  const parent = rig.parent;
  const rest = rig.restLocal;
  for (let i = 0, po = 0, wo = 0, ro = 0; i < rig.count; i++, po += POSE_STRIDE, wo += WORLD_STRIDE, ro += 3) {
    const x = pose[po] as number;
    const y = pose[po + 1] as number;
    const z = pose[po + 2] as number;
    const w = pose[po + 3] as number;
    const x2 = x + x;
    const y2 = y + y;
    const z2 = z + z;
    const xx = x * x2;
    const xy = x * y2;
    const xz = x * z2;
    const yy = y * y2;
    const yz = y * z2;
    const zz = z * z2;
    const wx = w * x2;
    const wy = w * y2;
    const wz = w * z2;
    const sx = pose[po + 7] as number;
    const sy = pose[po + 8] as number;
    const sz = pose[po + 9] as number;
    // local columns
    const l00 = (1 - (yy + zz)) * sx;
    const l10 = (xy + wz) * sx;
    const l20 = (xz - wy) * sx;
    const l01 = (xy - wz) * sy;
    const l11 = (1 - (xx + zz)) * sy;
    const l21 = (yz + wx) * sy;
    const l02 = (xz + wy) * sz;
    const l12 = (yz - wx) * sz;
    const l22 = (1 - (xx + yy)) * sz;
    const tx = (rest[ro] as number) + (pose[po + 4] as number);
    const ty = (rest[ro + 1] as number) + (pose[po + 5] as number);
    const tz = (rest[ro + 2] as number) + (pose[po + 6] as number);
    const p = parent[i] as number;
    if (p < 0) {
      world[wo] = l00;
      world[wo + 1] = l10;
      world[wo + 2] = l20;
      world[wo + 3] = l01;
      world[wo + 4] = l11;
      world[wo + 5] = l21;
      world[wo + 6] = l02;
      world[wo + 7] = l12;
      world[wo + 8] = l22;
      world[wo + 9] = tx;
      world[wo + 10] = ty;
      world[wo + 11] = tz;
    } else {
      const q = p * WORLD_STRIDE;
      const p00 = world[q] as number;
      const p10 = world[q + 1] as number;
      const p20 = world[q + 2] as number;
      const p01 = world[q + 3] as number;
      const p11 = world[q + 4] as number;
      const p21 = world[q + 5] as number;
      const p02 = world[q + 6] as number;
      const p12 = world[q + 7] as number;
      const p22 = world[q + 8] as number;
      world[wo] = p00 * l00 + p01 * l10 + p02 * l20;
      world[wo + 1] = p10 * l00 + p11 * l10 + p12 * l20;
      world[wo + 2] = p20 * l00 + p21 * l10 + p22 * l20;
      world[wo + 3] = p00 * l01 + p01 * l11 + p02 * l21;
      world[wo + 4] = p10 * l01 + p11 * l11 + p12 * l21;
      world[wo + 5] = p20 * l01 + p21 * l11 + p22 * l21;
      world[wo + 6] = p00 * l02 + p01 * l12 + p02 * l22;
      world[wo + 7] = p10 * l02 + p11 * l12 + p12 * l22;
      world[wo + 8] = p20 * l02 + p21 * l12 + p22 * l22;
      world[wo + 9] = p00 * tx + p01 * ty + p02 * tz + (world[q + 9] as number);
      world[wo + 10] = p10 * tx + p11 * ty + p12 * tz + (world[q + 10] as number);
      world[wo + 11] = p20 * tx + p21 * ty + p22 * tz + (world[q + 11] as number);
    }
  }
}

/** world × inverse-bind (a pure translation) → column-major mat4 array as the skinning shader expects. */
export function writeBoneMatrices(rig: Rig, world: Float32Array, out: Float32Array): void {
  const rw = rig.restWorld;
  for (let i = 0, wo = 0, oo = 0, ro = 0; i < rig.count; i++, wo += WORLD_STRIDE, oo += 16, ro += 3) {
    const m00 = world[wo] as number;
    const m10 = world[wo + 1] as number;
    const m20 = world[wo + 2] as number;
    const m01 = world[wo + 3] as number;
    const m11 = world[wo + 4] as number;
    const m21 = world[wo + 5] as number;
    const m02 = world[wo + 6] as number;
    const m12 = world[wo + 7] as number;
    const m22 = world[wo + 8] as number;
    const rx = rw[ro] as number;
    const ry = rw[ro + 1] as number;
    const rz = rw[ro + 2] as number;
    out[oo] = m00;
    out[oo + 1] = m10;
    out[oo + 2] = m20;
    out[oo + 3] = 0;
    out[oo + 4] = m01;
    out[oo + 5] = m11;
    out[oo + 6] = m21;
    out[oo + 7] = 0;
    out[oo + 8] = m02;
    out[oo + 9] = m12;
    out[oo + 10] = m22;
    out[oo + 11] = 0;
    out[oo + 12] = (world[wo + 9] as number) - (m00 * rx + m01 * ry + m02 * rz);
    out[oo + 13] = (world[wo + 10] as number) - (m10 * rx + m11 * ry + m12 * rz);
    out[oo + 14] = (world[wo + 11] as number) - (m20 * rx + m21 * ry + m22 * rz);
    out[oo + 15] = 1;
  }
}
