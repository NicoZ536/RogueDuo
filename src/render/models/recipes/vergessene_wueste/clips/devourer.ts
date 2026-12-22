/**
 * Clip sets of the sand devourer, one per phase. All three drive the same skeleton: every clip carries the scale
 * tracks that fold away the bodies which are not on stage, so a cross-fade between sets is the metamorphosis itself.
 */
import { osc } from '../../../../anim/clip';
import type { ClipSrc, Key } from '../../../../anim/clip';
import { registerClipSet } from '../../../../anim/clipsets';
import { arms, at, rest, sink, turn, type ArmKey, type Figure, type V3 } from '../../versunkenes_reich/clips/kit';
import { DEVOURER } from '../sandverschlinger';

type E = 'in' | 'out' | 'lin';
type T = Record<string, Key[]>;
const NONE = 0.001;
const hold = (v: number): Key[] => [[0, v, v, v]];
const FORM = { wurm: { 'spine.s': hold(NONE), 'thigh_R.s': hold(NONE), 'thigh_L.s': hold(1) }, archiv: { 'spine.s': hold(1), 'thigh_R.s': hold(NONE), 'thigh_L.s': hold(NONE) }, strudel: { 'spine.s': hold(1), 'thigh_R.s': hold(1), 'thigh_L.s': hold(NONE) } } as const;

// ── phase I: the worm ──────────────────────────────────────────────────────────────────────────────────────

/** Neck pose: [t, base, middle, mouth, yaw, ease]; positive = bends forward. The mouth faces ahead at 0. */
type N = [number, number, number, number, number?, E?];
const neck = (keys: N[]): T => ({
  thigh_L: keys.map(([t, a, , , y, e]) => [t, a, (y ?? 0) * 0.45, 0, e ?? 'io']),
  shin_L: keys.map(([t, , b, , y, e]) => [t, b, (y ?? 0) * 0.35, 0, e ?? 'io']),
  foot_L: keys.map(([t, , , c, y, e]) => [t, c, (y ?? 0) * 0.3, 0, e ?? 'io']),
});
/** Rest: an arch towards the prey. Upright, the mouth would stand above the picture for a hero at the south wall. */
const S0: N = [0, 6, 32, -44];
const hold3 = (x: number): Key[] => [[0, x, 0, 0]];
const home = (t: number): N => [t, S0[1], S0[2], S0[3]];
const worm = (dur: number, impact: number, keys: N[], extra: T = {}, o: Partial<ClipSrc> = {}): ClipSrc => ({ dur, impact, ...o, tracks: { ...FORM.wurm, ...neck([S0, ...keys, ...(o.hold || o.loopFrom !== undefined ? [] : [home(dur)])]), ...extra } });

registerClipSet('vw_sv_wurm', {
  idle: { dur: 5, loop: true, tracks: { ...FORM.wurm, ...neck([S0, [1.2, 10, 30, -46, 16], [2.5, 4, 36, -42, 0], [3.8, 10, 28, -44, -18], [5, S0[1], S0[2], S0[3]]]), 'root.p': osc(5, [0, 0, 0], [0, 0.03, 0]) } },
  walk: { dur: 1.6, loop: true, stride: 2.4, tracks: { ...FORM.wurm, thigh_L: osc(1.6, [10, 0, 0], [8, 10, 5]), shin_L: osc(1.6, [34, 0, 0], [6, 10, 0], 0.2), foot_L: osc(1.6, [-46, 0, 0], [6, 8, 0], 0.4), 'root.p': osc(0.8, [0, -0.06, 0], [0, 0.07, 0]) } },
  // surfaces: gone, a mound, then everything at once
  burrow: worm(2.6, 1.4, [[0.3, -34, 10, -20, 0, 'out'], [0.6, 40, 50, 30, 0, 'in'], [1.2, 20, 10, -30], [1.4, -8, -14, -58, 0, 'in'], [1.7, -20, 0, -36], [2.1, -8, 26, -20]], { 'root.p': sink([[0, 0, 0], [0.3, 0.16, -0.1, 'out'], [0.66, -2.2, 0.6, 'in'], [1.2, -2.4, 0], [1.4, 0.5, 0, 'in'], [1.7, 0.2, 0], [1.95, 0, 0, 'in'], [2.6, 0, 0]]) }),
  // maw: rears, opens, inhales; loops while it pulls
  special1: worm(3.2, 1.0, [[0.7, -22, 44, -50, 0, 'out'], [1.0, 30, 4, -44, 0, 'in'], [1.5, 27, 6, -42, 8], [2.1, 30, 4, -44, -8], [2.7, 27, 6, -42, 8], [3.2, 30, 4, -44, 0]], { 'foot_L.s': turn([[0, 1, 1, 1], [0.7, 0.92, 0.92, 0.92], [1.0, 1.26, 1.2, 1.26, 'in'], [2.1, 1.3, 1.22, 1.3], [3.2, 1.26, 1.2, 1.26]]) }, { loopFrom: 1.2 }),
  // swallows: the mouth comes down over whoever stands there
  special2: worm(2.0, 0.6, [[0.4, -20, 40, -58, 0, 'out'], [0.6, 62, 58, 46, 0, 'in'], [1.0, 60, 56, 44], [1.4, 4, 14, -56, 0, 'out'], [1.7, 2, 30, -36]], { 'foot_L.s': turn([[0, 1, 1, 1], [0.4, 1.3, 1.2, 1.3], [0.6, 1.3, 1.24, 1.3, 'in'], [0.72, 0.84, 0.9, 0.84, 'in'], [1.4, 0.94, 1, 0.94], [2.0, 1, 1, 1]]), 'shin_L.s': turn([[0, 1, 1, 1], [1.3, 1, 1, 1], [1.5, 1.22, 1, 1.22], [1.75, 1, 1, 1]]) }),
  // dune roll: lies down and throws the coil of its body
  special3: worm(2.6, 1.3, [[0.8, -14, 40, -20, -70, 'out'], [1.1, -12, 40, -20, -84], [1.3, 40, 30, -10, 10, 'in'], [1.7, 44, 34, -14, 60, 'out'], [2.1, 30, 30, 0, 50]], { root: [[0, 0, 0, 0, 'io'], [0.8, 0, -50, 0, 'out'], [1.1, 0, -60, 0, 'io'], [1.3, 0, 0, 0, 'in'], [1.7, 0, 60, 0, 'out'], [2.6, 0, 0, 0, 'io']], 'root.p': sink([[0, 0, 0], [1.1, -0.1, -0.1], [1.3, -0.2, 0.2, 'in'], [2.0, -0.2, 0.1], [2.6, 0, 0]]) }),
  // drops the whole neck: a wave runs through the sand
  attack_heavy: worm(2.2, 1.1, [[0.8, -24, 40, -62, 0, 'out'], [0.95, -26, 40, -62], [1.1, 78, 14, -22, 0, 'in'], [1.25, 70, 12, -16, 0, 'out'], [1.6, 76, 14, -20]], { 'root.p': sink([[0, 0, 0], [0.8, 0.12, -0.1], [1.1, -0.16, 0.2, 'in'], [1.6, -0.14, 0.16], [2.2, 0, 0]]) }),
  cast_ground: worm(2.0, 1.0, [[0.6, -14, 34, -56, 0, 'out'], [1.0, 44, 60, 60, 0, 'in'], [1.2, 44, 60, 60, 14], [1.4, 44, 60, 60, -14], [1.6, 40, 56, 56]]),
  // spits what it could not digest: glass
  cast1: worm(1.8, 0.9, [[0.6, -10, 50, 40, 0, 'out'], [0.9, -8, 28, -66, 0, 'in'], [1.05, -4, 32, -54], [1.2, -8, 28, -66], [1.4, -8, 30, -60]], { 'shin_L.s': turn([[0, 1, 1, 1], [0.6, 1.24, 0.94, 1.24], [0.9, 0.96, 1.05, 0.96, 'in'], [1.8, 1, 1, 1]]) }),
  roar: worm(2.6, 1.5, [[0.7, 10, 40, 40, 0, 'out'], [1.5, -4, 30, -64, 0, 'in'], [1.7, -2, 30, -62, 8], [1.9, -4, 30, -64, -8], [2.1, -2, 30, -62, 8]], { 'foot_L.s': turn([[0, 1, 1, 1], [0.7, 0.94, 0.94, 0.94], [1.5, 1.3, 1.2, 1.3, 'in'], [2.1, 1.3, 1.2, 1.3], [2.6, 1, 1, 1]]) }),
  hit: { dur: 0.4, impact: 0.05, tracks: { ...FORM.wurm, thigh_L: hold3(S0[1]), shin_L: hold3(S0[2]), foot_L: turn([[0, S0[3], 0, 0], [0.08, S0[3] - 14, 0, 10, 'out'], [0.4, S0[3], 0, 0]]) } },
  // holds still, mouth half closed, as if it had heard something
  stunned: { dur: 3, loop: true, tracks: { ...FORM.wurm, ...neck([[0, 12, 30, -14, 0], [1.5, 16, 34, -20, 14], [3, 12, 30, -14, 0]]), 'foot_L.s': hold(0.88) } },
  spawn: { dur: 2.8, impact: 1.4, tracks: { ...FORM.wurm, ...neck([[0, 10, 0, -40], [1.4, -6, -14, -58, 0, 'in'], [1.9, -20, 0, -30], [2.4, -14, 26, -24], home(2.8)]), 'root.p': sink([[0, -2.6, 0], [1.2, -2.4, 0], [1.4, 0.5, 0, 'in'], [1.8, 0, 0, 'in'], [2.8, 0, 0]]) } },
  death: { dur: 3, hold: true, tracks: { ...FORM.wurm, ...neck([S0, [0.6, -44, -10, -50, 0, 'out'], [1.3, 74, 20, -6, 20, 'in'], [1.5, 68, 18, 0, 20], [3, 78, 20, 4, 26]]), 'root.p': sink([[0, 0, 0], [1.3, -0.1, 0.1, 'in'], [3, -0.5, 0.1]]) } },
}, { base: 'heavy', alias: { run: 'walk', attack1: 'special2', attack2: 'cast1', cast2: 'roar', channel: 'special1' } });

// ── phases II and III: the archivist ───────────────────────────────────────────────────────────────────────

const OUT_R: V3 = [-1, 0.5, -0.5];
const OUT_L: V3 = [1, 0.5, -0.5];
type E3 = 'in' | 'out' | null;
/** Knuckles on the ground: he carries himself on his hands. */
const R = (t: number, x = -1.06, y = 0.56, z = 0.62, h: V3 = [66, 0, 0], e: E3 = null, lean = 8): ArmKey => at(t, x, y, z, h, e, lean, OUT_R);
const L = (t: number, x = 1.02, y = 0.6, z = 0.74, h: V3 = [66, 0, 0], e: E3 = null, lean = 8): ArmKey => at(t, x, y, z, h, e, lean, OUT_L);
const sv: Figure = { p: DEVOURER, R: R(0), L: L(0) };
type B = [number, number, number, number, E?];
/** Bend of the trunk [t, forward, turn, roll] split over spine and chest. */
const bend = (keys: B[]): T => ({ spine: keys.map(([t, x, y, z, e]) => [t, x * 0.4, y * 0.4, z * 0.4, e ?? 'io']), chest: keys.map(([t, x, y, z, e]) => [t, x * 0.6, y * 0.6, z * 0.6, e ?? 'io']) });

function archivist(form: T, down: number): Record<string, ClipSrc> {
  const rise = (keys: [number, number, number, E?][]): T => ({ 'spine.p': keys.map(([t, y, z, e]) => [t, 0, y - down, z, e ?? 'io']) });
  const base = (t = 0): T => rise([[t, 0, 0]]);
  const act = (dur: number, impact: number, r: ArmKey[], l: ArmKey[], b: B[], h: B[], extra: T = {}, o: Partial<ClipSrc> = {}): ClipSrc => {
    const open = o.hold === true || o.loopFrom !== undefined;
    const B0: B = [0, 8, 0, 0];
    const H0: B = [0, -20, 0, 0];
    return { dur, impact, ...o, tracks: { ...form, ...base(), ...bend([B0, ...b, ...(open ? [] : [[dur, 8, 0, 0] as B])]), head: turn([H0, ...h.map(([t, x, y, z, e]): B => [t, x - 18, y, z, e]), ...(open ? [] : [[dur, -20, 0, 0] as B])]), ...arms(sv, [rest(sv.R, 0), ...r, ...(open ? [] : [rest(sv.R, dur)])], [rest(sv.L, 0), ...l, ...(open ? [] : [rest(sv.L, dur)])]), ...extra } };
  };
  /** Hands at the frames of the glasses. */
  const specs = (t: number, e: E3 = null): [ArmKey, ArmKey] => [at(t, -0.44, 0.98, 1.0, [150, 0, -14], e, 20, OUT_R), at(t, 0.44, 0.98, 1.0, [150, 0, 14], e, 20, OUT_L)];
  return {
    idle: { dur: 6, loop: true, tracks: { ...form, ...base(), spine: osc(6, [3, 0, 0], [1, 4, 0.6]), chest: osc(6, [5, 0, 0], [1.6, 3, 1], 0.15), 'chest.s': osc(3, [1, 1, 1], [0.012, 0.014, 0.02]), head: turn([[0, -20, 0, 0], [1.4, -14, 18, 4], [2.4, -12, 14, 0], [3.4, -20, -16, -4], [4.6, -24, -10, 0], [6, -20, 0, 0]]), ...arms(sv, [R(0), R(2, -1.08, 0.58, 0.6), R(4, -1.04, 0.56, 0.66), R(6)], [L(0), L(2, 1.0, 0.6, 0.78), L(4, 1.06, 0.62, 0.7), L(6)]) } },
    walk: { dur: 2, loop: true, stride: 1.6, tracks: { ...form, ...base(), spine: osc(2, [8, 0, 0], [2, 8, 3]), chest: osc(2, [8, 0, 0], [2, 6, 4], 0.1), head: osc(2, [-26, 0, 0], [2, -8, -3]), ...arms(sv, [R(0, -1.06, 0.56, 0.96), R(1, -1.1, 0.56, 0.2), R(1.5, -1.16, 0.84, 0.66), R(2, -1.06, 0.56, 0.96)], [L(0, 1.1, 0.56, 0.2), L(0.5, 1.16, 0.84, 0.66), L(1, 1.06, 0.56, 0.96), L(2, 1.1, 0.56, 0.2)]) } },
    // slab: both fists high over the glasses, then the floor
    attack_heavy: act(2.3, 1.1, [R(0.8, -0.62, 2.2, 0.3, [-120, 0, 0], 'out', -14), R(0.98, -0.54, 2.26, 0.24, [-120, 0, 0], null, -16), R(1.1, -0.44, 0.42, 1.4, [50, 0, 0], 'in', 36), R(1.7, -0.44, 0.42, 1.38, [50, 0, 0], null, 36)], [L(0.8, 0.62, 2.2, 0.3, [-120, 0, 0], 'out', -14), L(0.98, 0.54, 2.26, 0.24, [-120, 0, 0], null, -16), L(1.1, 0.44, 0.42, 1.4, [50, 0, 0], 'in', 36), L(1.7, 0.44, 0.42, 1.38, [50, 0, 0], null, 36)], [[0.8, -20, 0, 0, 'out'], [0.98, -24, 0, 0], [1.1, 44, 0, 0, 'in'], [1.26, 36, 0, 0, 'out'], [1.7, 40, 0, 0]], [[0.98, 14, 0, 0], [1.1, -22, 0, 0, 'in'], [1.7, -18, 0, 0]], rise([[0, 0, 0], [0.98, 0.14, -0.1], [1.1, -0.1, 0.14, 'in'], [1.7, -0.08, 0.12], [2.3, 0, 0]])),
    // sweep: the right arm wipes the desk clean
    attack1: act(2.0, 1.0, [R(0.6, -1.7, 1.2, -0.5, [20, -120, 0], 'out', 0), R(0.86, -1.72, 1.22, -0.6, [20, -126, 0], null, 0), R(1.0, -0.4, 0.4, 1.66, [30, 0, 0], 'in', 26), R(1.15, 0.8, 0.44, 1.2, [30, 70, 0], 'out', 26), R(1.5, 0.86, 0.46, 1.1, [30, 80, 0], null, 24)], [L(0.6, 1.1, 0.5, 0.5), L(1.0, 1.24, 0.5, 0.2), L(1.5, 1.24, 0.5, 0.2)], [[0.6, 2, -34, 0, 'out'], [0.86, 2, -38, 0], [1.0, 28, 10, 0, 'in'], [1.15, 28, 40, 0, 'out'], [1.5, 26, 42, 0]], [[0.86, 0, 30, 0], [1.0, -10, 0, 0, 'in'], [1.5, -8, -30, 0]]),
    // throws a tablet he pulled from his own chest
    attack2: act(1.8, 0.8, [R(0.24, -0.1, 1.2, 0.72, [-60, 40, 0], 'out', 10), R(0.36, -0.12, 1.2, 0.7, [-60, 40, 0], null, 10), R(0.64, -1.2, 2.3, -0.6, [-140, 0, 0], 'out', -10), R(0.8, -0.5, 1.7, 1.5, [-10, 0, 0], 'in', 24), R(1.2, -0.1, 0.9, 1.4, [40, 20, 0], 'out', 26)], [L(0.6, 1.1, 0.6, 0.6), L(0.8, 1.24, 0.56, 0.3), L(1.2, 1.24, 0.56, 0.3)], [[0.36, 14, 16, 0], [0.64, -12, -30, 0, 'out'], [0.8, 24, 20, 0, 'in'], [1.2, 26, 28, 0]], [[0.36, 30, -10, 0], [0.64, 4, 26, 0], [0.8, -8, -12, 0, 'in'], [1.2, 0, -14, 0]]),
    // forgetting: takes the glasses' light between two fingers and wipes it over the hall
    cast2: act(2.6, 1.5, [specs(0.6, 'out')[0], specs(1.2)[0], R(1.5, -1.6, 1.9, 0.6, [-40, -50, 0], 'in', -10), R(2.0, -1.7, 1.8, 0.4, [-40, -60, 0], null, -10)], [specs(0.6, 'out')[1], specs(1.2)[1], L(1.5, 1.6, 1.9, 0.6, [-40, 50, 0], 'in', -10), L(2.0, 1.7, 1.8, 0.4, [-40, 60, 0], null, -10)], [[0.6, 20, 0, 0, 'out'], [1.2, 24, 0, 0], [1.5, -14, 0, 0, 'in'], [2.0, -16, 0, 0]], [[0.6, 16, 0, 0], [1.2, 20, 0, 0], [1.5, -16, 0, 0, 'in'], [2.0, -14, 0, 0]]),
    // presses a palm into the floor and stirs
    cast_ground: act(2.1, 1.0, [R(0.6, -0.6, 1.9, 0.6, [-80, 0, 0], 'out', -6), R(1.0, -0.3, 0.4, 1.5, [70, 0, 0], 'in', 34), R(1.2, -0.1, 0.4, 1.4, [70, 30, 0], null, 34), R(1.4, -0.3, 0.4, 1.3, [70, 60, 0], null, 34), R(1.6, -0.5, 0.4, 1.4, [70, 30, 0], null, 34)], [L(0.6, 1.1, 0.7, 0.4), L(1.6, 1.16, 0.6, 0.3)], [[0.6, -6, -14, 0, 'out'], [1.0, 34, 10, 0, 'in'], [1.6, 34, 6, 0]], [[0.6, 4, 10, 0], [1.0, 6, 0, 0], [1.6, 6, 0, 0]]),
    // glass rain: both hands up, fingers snap open
    cast1: act(1.9, 1.0, [R(0.6, -0.5, 1.2, 0.8, [-60, 0, 0], 'out', 14), R(1.0, -0.9, 2.9, 0.4, [-100, 0, -10], 'in', -14), R(1.4, -0.96, 2.86, 0.4, [-100, 0, -10], null, -14)], [L(0.6, 0.5, 1.2, 0.8, [-60, 0, 0], 'out', 14), L(1.0, 0.9, 2.9, 0.4, [-100, 0, 10], 'in', -14), L(1.4, 0.96, 2.86, 0.4, [-100, 0, 10], null, -14)], [[0.6, 20, 0, 0, 'out'], [1.0, -20, 0, 0, 'in'], [1.4, -20, 0, 0]], [[0.6, 20, 0, 0], [1.0, -24, 0, 0, 'in'], [1.4, -24, 0, 0]]),
    // storm of shelves: arms out like a man on a rope
    roar: act(2.6, 1.5, [R(0.7, -0.4, 1.0, 0.9, [-40, 0, 0], 'out', 26), R(1.2, -0.4, 1.0, 0.9, [-40, 0, 0], null, 28), R(1.5, -1.9, 1.9, 0.1, [-60, -80, 0], 'in', -16), R(2.1, -1.92, 1.96, 0.0, [-60, -80, 0], null, -16)], [L(0.7, 0.4, 1.0, 0.9, [-40, 0, 0], 'out', 26), L(1.2, 0.4, 1.0, 0.9, [-40, 0, 0], null, 28), L(1.5, 1.9, 1.9, 0.1, [-60, 80, 0], 'in', -16), L(2.1, 1.92, 1.96, 0.0, [-60, 80, 0], null, -16)], [[0.7, 36, 0, 0, 'out'], [1.2, 38, 0, 0], [1.5, -26, 0, 0, 'in'], [1.7, -24, 5, 0], [1.9, -26, -5, 0], [2.1, -24, 0, 0]], [[1.2, 24, 0, 0], [1.5, -34, 0, 0, 'in'], [2.1, -30, 0, 0]], rise([[0, 0, 0], [1.2, -0.12, 0], [1.5, 0.24, 0, 'in'], [2.1, 0.22, 0], [2.6, 0, 0]])),
    // the hall forgets everything: he conducts, faster and faster; loops
    channel: act(4.2, 1.0, [R(0.6, -1.2, 2.2, 0.6, [-80, 0, 0], 'out', -8), ...[1, 2, 3, 4].map((i) => R(0.6 + i * 0.9, i % 2 ? -1.5 : -1.0, i % 2 ? 1.5 : 2.4, i % 2 ? 0.9 : 0.4, [-60, i % 2 ? -30 : 0, 0], null, -8))], [L(0.6, 1.2, 1.5, 0.9, [-60, 0, 0], 'out', -8), ...[1, 2, 3, 4].map((i) => L(0.6 + i * 0.9, i % 2 ? 1.0 : 1.5, i % 2 ? 2.4 : 1.5, i % 2 ? 0.4 : 0.9, [-60, i % 2 ? 0 : 30, 0], null, -8))], [[0.6, -10, 0, 0], ...[1, 2, 3, 4].map((i): B => [0.6 + i * 0.9, -10, i % 2 ? 16 : -16, i % 2 ? 5 : -5])], [[0.6, -16, 0, 0], ...[1, 2, 3, 4].map((i): B => [0.6 + i * 0.9, -16, i % 2 ? -10 : 10, 0])], rise([[0, 0, 0], [0.6, 0.12, 0], [4.2, 0.12, 0]]), { loopFrom: 2.4 }),
    // the maw under him opens wide
    special1: act(3.2, 1.0, [R(0.7, -1.3, 1.4, 0.2, [0, -40, 0], 'out', 0), R(1.0, -1.5, 0.5, 0.5, [60, -40, 0], 'in', 16), R(3.2, -1.5, 0.5, 0.5, [60, -40, 0], null, 16)], [L(0.7, 1.3, 1.4, 0.2, [0, 40, 0], 'out', 0), L(1.0, 1.5, 0.5, 0.5, [60, 40, 0], 'in', 16), L(3.2, 1.5, 0.5, 0.5, [60, 40, 0], null, 16)], [[0.7, -12, 0, 0, 'out'], [1.0, 20, 0, 0, 'in'], [1.6, 20, 8, 0], [2.4, 20, -8, 0], [3.2, 20, 0, 0]], [[0.7, -10, 0, 0], [1.0, 10, 0, 0], [3.2, 10, 0, 0]], down > 0 ? { 'thigh_R.s': turn([[0, 1, 1, 1], [0.7, 0.86, 0.8, 0.86], [1.0, 1.2, 1.2, 1.2, 'in'], [3.2, 1.2, 1.2, 1.2]]) } : {}, { loopFrom: 1.2 }),
    special2: act(1.9, 0.6, [R(0.36, -0.7, 2.0, 0.5, [-60, 0, 0], 'out', -8), R(0.6, -0.2, 0.7, 1.7, [30, 10, 0], 'in', 30), R(1.0, -0.16, 1.2, 0.9, [-40, 20, 0], 'out', 6)], [L(0.36, 0.7, 2.0, 0.5, [-60, 0, 0], 'out', -8), L(0.6, 0.2, 0.7, 1.7, [30, -10, 0], 'in', 30), L(1.0, 0.16, 1.2, 0.9, [-40, -20, 0], 'out', 6)], [[0.36, -14, 0, 0, 'out'], [0.6, 40, 0, 0, 'in'], [1.0, 6, 0, 0, 'out']], [[0.6, -20, 0, 0], [1.0, 26, 0, 0]]),
    burrow: act(2.6, 1.4, [R(0.7, -0.8, 2.4, 0.2, [-90, 0, 0]), R(1.2, -0.8, 2.5, 0.2, [-90, 0, 0]), R(1.6, -1.3, 1.4, 0.6, [20, 0, 0], 'in')], [L(0.7, 0.8, 2.4, 0.2, [-90, 0, 0]), L(1.2, 0.8, 2.5, 0.2, [-90, 0, 0]), L(1.6, 1.3, 1.4, 0.6, [20, 0, 0], 'in')], [[0.7, 0, 0, 0], [1.4, -20, 0, 0, 'in']], [[0.7, 20, 0, 0], [1.4, -20, 0, 0, 'in']], { root: turn([[0, 0, 0, 0], [0.7, 0, 200, 0, 'in'], [1.2, 0, 360, 0, 'lin'], [1.5, 0, 540, 0, 'lin'], [2.0, 0, 720, 0, 'out'], [2.6, 0, 720, 0]]), 'root.p': sink([[0, 0, 0], [0.7, -2.4, 0, 'in'], [1.2, -2.6, 0], [1.4, 0.3, 0, 'in'], [1.7, 0, 0], [2.6, 0, 0]]) }),
    hit: { dur: 0.4, impact: 0.05, tracks: { ...form, ...base(), chest: turn([[0, 5, 0, 0], [0.08, -4, 6, 0, 'out'], [0.4, 5, 0, 0]]), head: turn([[0, -20, 0, 0], [0.08, -34, 0, 10, 'out'], [0.4, -20, 0, 0]]) } },
    // he hesitates: takes hold of the glasses, bows his head — somebody was here once
    stunned: { dur: 4, loop: true, tracks: { ...form, ...base(), ...bend([[0, 24, 0, 0], [2, 28, 3, 0], [4, 24, 0, 0]]), head: turn([[0, -22, 0, 6], [1.2, -16, 0, 8], [2.0, -16, 10, 4], [2.8, -18, -8, 6], [4, -22, 0, 6]]), ...arms(sv, [specs(0)[0], at(2, -0.42, 0.95, 1.02, [150, 0, -14], null, 20, OUT_R), specs(4)[0]], [specs(0)[1], at(2, 0.42, 0.97, 1.02, [150, 0, 14], null, 20, OUT_L), specs(4)[1]]) } },
    spawn: { dur: 2.8, impact: 1.5, tracks: { ...form, ...rise([[0, -2.2, 0], [1.5, 0.2, 0, 'out'], [2.1, 0, 0], [2.8, 0, 0]]), ...bend([[0, 40, 0, 0], [1.5, -20, 0, 0, 'in'], [2.8, 8, 0, 0]]), head: turn([[0, 40, 0, 0], [1.5, -24, 0, 0, 'in'], [2.8, -20, 0, 0]]), ...arms(sv, [at(0, -0.6, 2.4, 0.3, [-90, 0, 0], null, 0, OUT_R), R(1.5, -1.5, 1.6, 0.3, [0, 0, 0], 'in', -8), R(2.8)], [at(0, 0.6, 2.4, 0.3, [-90, 0, 0], null, 0, OUT_L), L(1.5, 1.5, 1.6, 0.3, [0, 0, 0], 'in', -8), L(2.8)]) } },
    // lays down the arms, looks at his hands, and runs out like an hourglass
    death: { dur: 5, hold: true, tracks: { ...form, ...(down > 0 ? { 'thigh_R.s': turn([[0, 1, 1, 1], [1.4, 1, 1, 1], [3.4, 0.7, 0.3, 0.7], [5, 0.5, 0.05, 0.5]]) } : {}), ...rise([[0, 0, 0], [0.5, 0.1, 0, 'out'], [1.4, 0, 0], [2.4, -0.1, 0], [5, -1.5, 0, 'in']]), ...bend([[0, 8, 0, 0], [0.5, -22, 0, 0, 'out'], [1.4, 20, 0, 0], [2.4, 24, 0, 0], [5, 40, 0, 10]]), 'chest.s': turn([[0, 1, 1, 1], [2.4, 1, 1, 1], [5, 1.12, 0.6, 1.12, 'in']]), head: turn([[0, -20, 0, 0], [0.5, -30, 0, 0, 'out'], [1.4, 30, 0, 0], [2.4, 34, 0, 0], [3.0, 10, 0, 0], [5, 40, 0, 14]]), ...arms(sv, [R(0), R(0.5, -1.7, 1.9, 0.1, [-60, -60, 0], 'out', -10), at(1.4, -0.3, 1.0, 1.0, [-60, 0, 90], null, 20, OUT_R), at(2.6, -0.3, 1.0, 1.0, [-60, 0, 90], null, 20, OUT_R), R(3.6, -0.9, 0.5, 0.9), R(5, -1.2, 1.6, 0.8, [40, 0, 0])], [L(0), L(0.5, 1.7, 1.9, 0.1, [-60, 60, 0], 'out', -10), at(1.4, 0.3, 1.0, 1.0, [-60, 0, -90], null, 20, OUT_L), at(2.6, 0.3, 1.0, 1.0, [-60, 0, -90], null, 20, OUT_L), L(3.6, 0.9, 0.5, 0.9), L(5, 1.2, 1.6, 0.8, [40, 0, 0])]) } },
  };
}
const ALIAS = { run: 'walk', special3: 'attack1', spin: 'attack1', shoot: 'attack2' } as const;
registerClipSet('vw_sv_archiv', archivist(FORM.archiv, 0), { base: 'heavy', alias: ALIAS });
registerClipSet('vw_sv_strudel', archivist(FORM.strudel, 0.34), { base: 'heavy', alias: ALIAS });
