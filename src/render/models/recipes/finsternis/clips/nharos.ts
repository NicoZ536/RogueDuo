/**
 * Five clip sets for five shapes on one skeleton. Every idle carries the scale tracks that fold away the bodies which
 * are not on stage (forms.ts adds the extra bones of the later forms), so the cross-fade is the metamorphosis itself.
 */
import { osc } from '../../../../anim/clip';
import type { ClipSrc, Key } from '../../../../anim/clip';
import { registerClipSet } from '../../../../anim/clipsets';
import { NHAROS } from '../nharos';
import { arms, patch, rest, sink, turn, type ArmKey, type Figure } from './kit';

type T = Record<string, Key[]>;
type E = 'in' | 'out';
const NONE = 0.001;
const hold = (v: number): Key[] => [[0, v, v, v]];
const form = (maw: number, wall: number, body: number, flesh = 1): T => ({ 'thigh_L.s': hold(maw), 'thigh_R.s': hold(wall), 'spine.s': hold(body), 'neck.s': hold(flesh), 'hand_L.s': hold(flesh), 'hand_R.s': hold(flesh) });
const scale = (keys: [number, number, E?][]): Key[] => keys.map(([t, v, e]) => [t, v, v, v, e ?? 'io']);

// ── I: the maw ─────────────────────────────────────────────────────────────────────────────────────────────
const F1 = form(1, NONE, NONE);
/** [t, foot, throat, sun, yaw, ease]; positive = bends forward. */
type N = [number, number, number, number, number?, E?];
const neck = (keys: N[]): T => ({
  thigh_L: keys.map(([t, a, , , y, e]) => [t, a, (y ?? 0) * 0.2, 0, e ?? 'io']),
  shin_L: keys.map(([t, , b, , y, e]) => [t, b, (y ?? 0) * 0.35, 0, e ?? 'io']),
  foot_L: keys.map(([t, , , c, y, e]) => [t, c, (y ?? 0) * 0.45, 0, e ?? 'io']),
});
const maw = (dur: number, impact: number, keys: N[], open: [number, number, E?][] = [], extra: T = {}, o: Partial<ClipSrc> = {}): ClipSrc => {
  const loose = o.hold === true || o.loopFrom !== undefined;
  return { dur, impact, ...o, tracks: { ...F1, ...neck([[0, 0, 0, 0], ...keys, ...(loose ? [] : [[dur, 0, 0, 0] as N])]), 'foot_L.s': scale([[0, 1], ...open, ...(loose ? [] : [[dur, 1] as [number, number]])]), ...extra } };
};
registerClipSet('fi_nharos_1', {
  death: patch('construct', 'death', F1),
  idle: { dur: 7, loop: true, tracks: { ...F1, ...neck([[0, 0, 0, 0], [1.8, 2, 4, -4, 14], [3.5, -2, -2, 5, 0], [5.2, 2, 4, -4, -16], [7, 0, 0, 0]]), 'foot_L.s': scale([[0, 1], [1.8, 1.05], [3.5, 0.98], [5.2, 1.05], [7, 1]]), 'shin_L.s': osc(7, [1, 1, 1], [0.025, 0.02, 0.025]) } },
  walk: { dur: 3, loop: true, stride: 1.4, tracks: { ...F1, thigh_L: osc(3, [4, 0, 0], [4, 5, 3]), shin_L: osc(3, [6, 0, 0], [3, 6, 0], 0.2), foot_L: osc(3, [-6, 0, 0], [4, 6, 0], 0.4) } },
  // the bite: rears back, comes down over a whole quarter of the court
  attack1: maw(2.0, 0.95, [[0.6, -16, -18, -10, -10, 'out'], [0.82, -18, -20, -12, -10], [0.95, 30, 34, 30, 6, 'in'], [1.1, 26, 32, 26, 6], [1.4, 28, 33, 28, 6]], [[0.82, 1.2], [0.95, 1.1, 'in'], [1.05, 0.84, 'in'], [1.4, 0.9]]),
  // breath: everything in front of him is outside
  special1: maw(2.8, 1.1, [[0.8, -14, -12, -16, 0, 'out'], [1.1, 14, 16, 18, -14, 'in'], [2.0, 14, 16, 18, 18]], [[0.8, 0.86], [1.1, 1.26, 'in'], [1.5, 1.2], [2.0, 1.28]]),
  // the throat stands open; hold as long as he inhales
  special2: maw(3.0, 0.9, [[0.9, 8, 12, 6, 0, 'out'], [1.6, 9, 14, 7, 6], [2.3, 9, 14, 7, -6], [3.0, 8, 12, 6, 0]], [[0.9, 1.34, 'out'], [1.6, 1.42], [2.3, 1.36], [3.0, 1.34]], {}, { loopFrom: 0.9 }),
  attack_heavy: maw(2.6, 1.3, [[0.8, -24, -22, -20, 0, 'out'], [1.14, -26, -24, -22, 0], [1.3, 48, 40, 34, 0, 'in'], [1.46, 42, 36, 30, 0, 'out'], [1.9, 46, 38, 32, 0]], [[1.14, 1.3], [1.3, 1.24, 'in'], [1.9, 1.1]], { 'thigh_L.p': sink([[0, 0, 0], [1.14, 0.08, -0.06, 'out'], [1.3, -0.1, 0.1, 'in'], [1.9, -0.08, 0.1], [2.6, 0, 0]]) }),
  // the pulse of the eclipse: draws itself together, then the ring runs out
  special3: maw(3.4, 3.0, [[1.4, 10, 20, -4, 0], [2.7, 12, 24, -6, 0], [3.0, -10, -16, -22, 0, 'in']], [[1.4, 0.7], [2.7, 0.6], [3.0, 1.4, 'in']], { 'shin_L.s': scale([[0, 1], [2.7, 0.84], [3.0, 1.12, 'in'], [3.4, 1]]) }),
  roar: maw(3.0, 1.3, [[0.8, 18, 26, 20, 0, 'out'], [1.3, -18, -20, -26, 0, 'in'], [1.7, -16, -18, -24, 10], [2.1, -18, -20, -26, -10], [2.5, -16, -18, -24, 6]], [[0.8, 0.8], [1.3, 1.44, 'in'], [2.5, 1.36]]),
  hit: maw(0.5, 0.05, [[0.1, -5, -8, -8, 6, 'out']]),
  stunned: { dur: 4, loop: true, tracks: { ...F1, ...neck([[0, 14, 30, 34, 0], [2, 16, 34, 38, 10], [4, 14, 30, 34, 0]]), 'foot_L.s': hold(0.86) } },
  spawn: { dur: 3.4, impact: 1.8, tracks: { ...F1, ...neck([[0, 0, 30, 40], [1.8, -14, -14, -24, 0, 'out'], [3.4, 0, 0, 0]]), 'thigh_L.p': sink([[0, -1.6, 0], [1.8, 0.1, 0, 'out'], [3.4, 0, 0]]), 'foot_L.s': scale([[0, 0.3], [1.8, 1.4, 'out'], [3.4, 1]]) } },
}, { base: 'construct', alias: { run: 'walk', attack2: 'attack1', attack3: 'attack1', cast1: 'special1', cast2: 'special1', channel: 'special2', cast_ground: 'attack_heavy', summon: 'roar', spin: 'special1', special4: 'roar' } });

// ── II: the wall ───────────────────────────────────────────────────────────────────────────────────────────
const F2 = form(NONE, 1, NONE);
/** [t, lean, sway, hands forward, face (rx), ease] */
type W = [number, number, number, number, number, E?];
const wall = (keys: W[]): T => ({
  thigh_R: keys.map(([t, a, y, , , e]) => [t, a, y, 0, e ?? 'io']),
  'shin_R.p': keys.map(([t, , , h, , e]) => [t, 0, h * 0.12, h, e ?? 'io']),
  foot_R: keys.map(([t, , y, , f, e]) => [t, f, y * 0.8, 0, e ?? 'io']),
});
const mur = (dur: number, impact: number, keys: W[], extra: T = {}, o: Partial<ClipSrc> = {}): ClipSrc => ({ dur, impact, ...o, tracks: { ...F2, ...wall([[0, 0, 0, 0, 0], ...keys, ...(o.loopFrom !== undefined ? [] : [[dur, 0, 0, 0, 0] as W])]), ...extra } });
registerClipSet('fi_nharos_2', {
  death: patch('construct', 'death', F2),
  idle: { dur: 6, loop: true, tracks: { ...F2, ...wall([[0, 0, 0, 0, 0], [1.5, 1.5, 3, 0.05, 6], [3, 0, 0, -0.03, -2], [4.5, 1.5, -3, 0.05, 6], [6, 0, 0, 0, 0]]), shin_R: osc(6, [0, 0, 0], [3, 2, 2]) } },
  walk: { dur: 3, loop: true, stride: 1.2, tracks: { ...F2, thigh_R: osc(3, [5, 0, 0], [2, 3, 2]), foot_R: osc(3, [4, 0, 0], [3, 4, 0], 0.2) } },
  // the words fall out of all the mouths at once
  cast2: mur(2.4, 1.1, [[0.6, -8, 0, -0.1, -18, 'out'], [1.1, 10, 0, 0.14, 16, 'in'], [1.7, 9, 0, 0.12, 14]]),
  channel: mur(3.2, 0.8, [[0.8, 4, 0, 0.16, 8, 'out'], [1.6, 6, 6, 0.24, 12], [2.4, 6, -6, 0.24, 12], [3.2, 4, 0, 0.16, 8]], { 'foot_R.s': scale([[0, 1], [0.8, 1.12, 'out'], [2, 1.18], [3.2, 1.12]]) }, { loopFrom: 0.8 }),
  // all hands to the ground
  cast_ground: mur(2.4, 1.1, [[0.7, -12, 0, 0.05, -14, 'out'], [1.1, 26, 0, 0.3, 22, 'in'], [1.7, 25, 0, 0.3, 22]], { shin_R: turn([[0, 0, 0, 0], [0.7, -30, 0, 0, 'out'], [1.1, 34, 0, 0, 'in'], [1.7, 32, 0, 0], [2.4, 0, 0, 0]]) }),
  summon: mur(2.8, 1.4, [[0.7, 8, 0, -0.14, 18], [1.4, -10, 0, 0.36, -16, 'in'], [2.2, -9, 0, 0.32, -14]], { 'shin_R.s': scale([[0, 1], [0.7, 0.9], [1.4, 1.14, 'in'], [2.8, 1]]) }),
  spin: { dur: 4, impact: 1, loopFrom: 0.8, tracks: { ...F2, thigh_R: turn([[0, 0, 0, 0], [0.8, 8, 0, 0], [1.6, 8, 12, 2], [2.4, 8, 0, 0], [3.2, 8, -12, -2], [4, 8, 0, 0]]), 'shin_R.p': sink([[0, 0, 0], [0.8, 0.03, 0.26], [4, 0.03, 0.26]]), foot_R: turn([[0, 0, 0, 0], [0.8, 10, 0, 0]]) } },
  special3: mur(3.4, 3.0, [[2.7, 8, 0, -0.16, 22], [3.0, -10, 0, 0.3, -20, 'in']], { 'foot_R.s': scale([[0, 1], [2.7, 0.8], [3.0, 1.3, 'in'], [3.4, 1]]) }),
  roar: mur(3.0, 1.4, [[0.8, 10, 0, -0.1, 20], [1.4, -12, 0, 0.3, -22, 'in'], [1.8, -11, 4, 0.26, -20], [2.2, -12, -4, 0.3, -22]], { 'foot_R.s': scale([[0, 1], [0.8, 0.9], [1.4, 1.34, 'in'], [2.2, 1.3], [3, 1]]) }),
  hit: mur(0.5, 0.05, [[0.1, -4, 3, -0.06, -8, 'out']]),
  stunned: { dur: 4, loop: true, tracks: { ...F2, ...wall([[0, 14, 0, -0.1, 24], [2, 16, 3, -0.12, 28], [4, 14, 0, -0.1, 24]]) } },
}, { base: 'construct', alias: { run: 'walk', attack1: 'cast_ground', attack2: 'cast_ground', attack3: 'cast_ground', attack_heavy: 'cast_ground', cast1: 'cast2', special1: 'cast2', special2: 'channel', special4: 'roar' } });

// ── III: the prisoner ──────────────────────────────────────────────────────────────────────────────────────
const F3 = form(NONE, NONE, 1);
const hung: Figure = { p: NHAROS, R: [0, [-0.8, 1.58, 0.02], [0, 0, 150], { pole: [-0.4, -1, -0.3] }], L: [0, [0.82, 1.52, 0.04], [0, 0, -146], { pole: [0.4, -1, -0.3] }] };
const hr = (t: number, x: number, y: number, z: number, h: [number, number, number] = [0, 0, 150], e?: E): ArmKey => [t, [x, y, z], h, { pole: [-0.4, -1, -0.3], ...(e ? { e } : {}) }];
const hl = (t: number, x: number, y: number, z: number, h: [number, number, number] = [0, 0, -146], e?: E): ArmKey => [t, [x, y, z], h, { pole: [0.4, -1, -0.3], ...(e ? { e } : {}) }];
/** [t, lift, forward, bend, yaw, head, ease] */
type C = [number, number, number, number, number, number, E?];
const C0: C = [0, 0, 0, 12, 0, 26];
const hang = (keys: C[]): T => ({
  'chest.p': keys.map(([t, y, z, , , , e]) => [t, 0, y, z, e ?? 'io']),
  chest: keys.map(([t, , , x, yw, , e]) => [t, x, yw, 0, e ?? 'io']),
  neck: keys.map(([t, , , x, , , e]) => [t, -x * 0.35, 0, 0, e ?? 'io']),
  head: keys.map(([t, , , , yw, hd, e]) => [t, hd, yw * 0.3, 0, e ?? 'io']),
});
const pull = (dur: number, impact: number, r: ArmKey[], l: ArmKey[], keys: C[], o: Partial<ClipSrc> = {}): ClipSrc => {
  const loose = o.loopFrom !== undefined || o.hold === true;
  return { dur, impact, ...o, tracks: { ...F3, ...hang([C0, ...keys, ...(loose ? [] : [[dur, 0, 0, 12, 0, 26] as C])]), ...arms(hung, [hung.R, ...r, ...(loose ? [] : [rest(hung.R, dur)])], [hung.L, ...l, ...(loose ? [] : [rest(hung.L, dur)])]) } };
};
registerClipSet('fi_nharos_3', {
  death: patch('construct', 'death', F3),
  idle: { dur: 6, loop: true, tracks: { ...F3, 'chest.p': osc(6, [0, 0, 0], [0.015, 0.02, 0.01]), chest: osc(6, [12, 0, 0], [2, 5, 2.5]), neck: turn([[0, -4, 0, 0]]), head: turn([[0, 26, 0, 6], [1.8, 30, 0, -4], [2.3, 4, 22, 0, 'out'], [3.6, 6, 20, 0], [4.4, 28, 0, 6], [6, 26, 0, 6]]), ...arms(hung, [hr(0, -0.8, 1.58, 0.02), hr(3, -0.81, 1.55, 0.04), hr(6, -0.8, 1.58, 0.02)], [hl(0, 0.82, 1.52, 0.04), hl(3, 0.82, 1.56, 0.02), hl(6, 0.82, 1.52, 0.04)]) } },
  walk: { dur: 3, loop: true, stride: 1, tracks: { ...F3, 'chest.p': osc(3, [0, 0, 0], [0.03, 0.03, 0]), chest: osc(3, [20, 0, 0], [3, 4, 4]), head: turn([[0, 10, 0, 0]]), ...arms(hung, [hung.R], [hung.L]) } },
  // tears one arm down, the chain with it
  attack2: pull(1.9, 0.9, [hr(0.5, -0.66, 1.8, -0.1, [-20, 0, 160], 'out'), hr(0.75, -0.66, 1.82, -0.14, [-20, 0, 160]), hr(0.9, -0.16, 0.72, 0.6, [-60, 20, 20], 'in'), hr(1.3, 0.1, 0.7, 0.54, [-60, 40, 20])], [], [[0.75, 0.05, -0.06, -8, -26, -4, 'out'], [0.9, -0.08, 0.14, 46, 24, -14, 'in'], [1.3, -0.08, 0.13, 44, 30, -12]]),
  cast1: pull(1.6, 0.8, [hr(0.5, -0.5, 1.3, 0.1, [-40, 0, 90], 'out'), hr(0.8, -0.44, 1.24, 0.58, [-90, 0, 0], 'in'), hr(1.1, -0.44, 1.22, 0.56, [-90, 0, 0])], [hl(0.5, 0.5, 1.26, 0.1, [-40, 0, -90], 'out'), hl(0.8, 0.44, 1.2, 0.58, [-90, 0, 0], 'in'), hl(1.1, 0.44, 1.18, 0.56, [-90, 0, 0])], [[0.5, 0.05, -0.06, -8, 0, 0], [0.8, 0, 0.08, 24, 0, -10, 'in'], [1.1, 0, 0.08, 22, 0, -8]]),
  // throws himself into the chains; they hold; this time not quite
  special4: pull(3.0, 1.5, [hr(0.7, -0.5, 1.5, 0.3, [-20, 0, 130]), hr(1.5, -0.52, 1.1, 0.42, [-60, 0, 60], 'in'), hr(1.8, -0.7, 1.5, 0.1, [0, 0, 140], 'out'), hr(2.3, -0.52, 1.08, 0.44, [-60, 0, 60], 'in')], [hl(0.7, 0.5, 1.46, 0.3, [-20, 0, -130]), hl(1.5, 0.52, 1.06, 0.42, [-60, 0, -60], 'in'), hl(1.8, 0.72, 1.46, 0.1, [0, 0, -140], 'out'), hl(2.3, 0.52, 1.04, 0.44, [-60, 0, -60], 'in')], [[0.7, 0.06, -0.12, -14, 0, 10, 'out'], [1.5, -0.04, 0.26, 40, 0, -28, 'in'], [1.8, 0.02, 0.0, 6, 0, 0, 'out'], [2.3, -0.06, 0.3, 46, 0, -34, 'in']]),
  cast2: pull(2.0, 1.0, [hr(1.0, -0.62, 1.84, 0.02, [0, 0, 170], 'in')], [hl(1.0, 0.64, 1.8, 0.02, [0, 0, -166], 'in')], [[0.5, -0.05, 0, 26, 0, 34], [1.0, 0.1, 0, -16, 0, -34, 'in'], [1.5, 0.1, 0, -16, 0, -34]]),
  channel: pull(3.0, 0.8, [hr(0.8, -0.9, 1.5, 0.1, [0, 0, 130]), hr(3.0, -0.9, 1.5, 0.1, [0, 0, 130])], [hl(0.8, 0.92, 1.46, 0.1, [0, 0, -128]), hl(3.0, 0.92, 1.46, 0.1, [0, 0, -128])], [[0.8, 0.08, 0, -10, 0, -26, 'out'], [1.9, 0.1, 0, -12, 6, -30], [3.0, 0.08, 0, -10, 0, -26]], { loopFrom: 0.8 }),
  cast_ground: pull(2.2, 1.0, [hr(0.6, -0.6, 1.84, -0.06, [0, 0, 170], 'out'), hr(1.0, -0.42, 0.66, 0.36, [-10, 0, 10], 'in'), hr(1.5, -0.42, 0.64, 0.36, [-10, 0, 10])], [hl(0.6, 0.62, 1.82, -0.06, [0, 0, -168], 'out'), hl(1.0, 0.42, 0.64, 0.36, [-10, 0, -10], 'in'), hl(1.5, 0.42, 0.62, 0.36, [-10, 0, -10])], [[0.6, 0.08, -0.04, -12, 0, -10, 'out'], [1.0, -0.12, 0.06, 34, 0, 10, 'in'], [1.5, -0.12, 0.06, 32, 0, 10]]),
  special3: pull(3.4, 3.0, [hr(2.7, -0.24, 1.1, 0.34, [-80, 40, 60]), hr(3.0, -0.92, 1.56, -0.04, [0, 0, 130], 'in')], [hl(2.7, 0.24, 1.06, 0.34, [-80, -40, -60]), hl(3.0, 0.94, 1.52, -0.04, [0, 0, -128], 'in')], [[2.7, -0.1, 0.02, 42, 0, 40], [3.0, 0.12, -0.04, -24, 0, -40, 'in']]),
  hit: pull(0.5, 0.05, [], [], [[0.1, 0.02, -0.04, 4, 8, 8, 'out']]),
  stunned: { dur: 3.4, loop: true, tracks: { ...F3, 'chest.p': osc(3.4, [0, -0.1, 0], [0.03, 0.01, 0]), chest: osc(3.4, [30, 0, 0], [2, 0, 5]), neck: turn([[0, -8, 0, 0]]), head: osc(3.4, [44, 0, 0], [4, 0, 9], 0.2), ...arms(hung, [hr(0, -0.7, 1.66, 0.0, [0, 0, 160])], [hl(0, 0.72, 1.62, 0.0, [0, 0, -158])]) } },
}, { base: 'construct', alias: { run: 'walk', attack1: 'attack2', attack3: 'attack2', attack_heavy: 'cast_ground', roar: 'special4', special1: 'cast1', special2: 'channel', summon: 'cast2', spin: 'channel' } });

// ── IV: the two. The arm bones are their feet, the forearms their weapon arms ──────────────────────────────
const F4 = form(NONE, NONE, 1, NONE);
/** One of them over time: [t, forward, sideways, lean, weapon (rx), ease]. */
type D = [number, number, number, number, number, E?];
const one = (s: 'L' | 'R', keys: D[]): T => ({
  ['upperarm_' + s + '.p']: keys.map(([t, z, x, , , e]) => [t, x, 0, z, e ?? 'io']),
  ['upperarm_' + s]: keys.map(([t, , x, l, , e]) => [t, -l * 0.35, x * 30, 0, e ?? 'io']),
  ['forearm_' + s]: keys.map(([t, , , , a, e]) => [t, a, 0, 0, e ?? 'io']),
});
const both = (dur: number, impact: number, l: D[], r: D[], extra: T = {}, o: Partial<ClipSrc> = {}): ClipSrc => {
  const z: D = [0, 0, 0, 0, 0];
  const end: D[] = o.loopFrom !== undefined ? [] : [[dur, 0, 0, 0, 0]];
  return { dur, impact, ...o, tracks: { ...F4, ...one('L', [z, ...l, ...end]), ...one('R', [z, ...r, ...end]), ...extra } };
};
registerClipSet('fi_nharos_4', {
  death: patch('construct', 'death', F4),
  idle: { dur: 5, loop: true, tracks: { ...F4, ...one('L', [[0, 0, 0, 0, 0], [2.5, 0.02, 0.02, 3, -6], [5, 0, 0, 0, 0]]), ...one('R', [[0, 0, 0, 0, 0], [1.6, 0.03, -0.02, 2, -8], [3.6, -0.02, 0.0, -2, 4], [5, 0, 0, 0, 0]]) } },
  walk: { dur: 1.4, loop: true, stride: 1.4, tracks: { ...F4, 'upperarm_L.p': osc(0.7, [0, 0.01, 0.02], [0, 0.02, 0.02]), 'upperarm_R.p': osc(0.7, [0, 0.01, 0.02], [0, 0.02, 0.02], 0.5), forearm_L: osc(1.4, [-10, 0, 0], [8, 0, 0]), forearm_R: osc(1.4, [-10, 0, 0], [8, 0, 0], 0.5) } },
  // twin blow: he strikes, she strikes, never at the same moment
  attack3: both(1.8, 0.7, [[0.45, -0.06, 0, -8, -120, 'out'], [0.6, -0.08, 0, -10, -126], [0.7, 0.22, -0.06, 16, 34, 'in'], [0.95, 0.2, -0.06, 14, 30]], [[0.7, -0.05, 0, -6, -70, 'out'], [0.95, -0.06, 0, -8, -80], [1.05, 0.2, 0.06, 14, 24, 'in'], [1.3, 0.18, 0.06, 12, 20]]),
  channel: both(3, 0.8, [[0.8, 0, -0.06, -4, -96, 'out'], [1.9, 0, -0.05, -5, -102], [3, 0, -0.06, -4, -96]], [[0.8, 0, 0.06, -4, -90, 'out'], [1.9, 0, 0.05, -5, -96], [3, 0, 0.06, -4, -90]], {}, { loopFrom: 0.8 }),
  special1: both(1.9, 0.9, [[0.6, -0.16, 0.06, -10, -60, 'out'], [0.9, 0.36, -0.1, 20, 20, 'in'], [1.3, 0.34, -0.1, 18, 16]], [[0.6, -0.16, -0.06, -10, -60, 'out'], [0.9, 0.36, 0.1, 20, 20, 'in'], [1.3, 0.34, 0.1, 18, 16]]),
  // change sides
  special2: both(2.0, 0.9, [[0.5, -0.1, 0.05, -6, -40, 'out'], [0.9, 0.24, -0.42, 14, 10, 'in'], [1.4, 0.22, -0.42, 8, 0]], [[0.5, -0.1, -0.05, -6, -40, 'out'], [0.9, -0.24, 0.42, 14, 10, 'in'], [1.4, -0.22, 0.42, 8, 0]]),
  special3: both(3.4, 3.0, [[2.7, -0.04, -0.16, 6, -20], [3.0, 0.04, 0.12, -14, -130, 'in']], [[2.7, -0.04, 0.16, 6, -20], [3.0, 0.04, -0.12, -14, -120, 'in']]),
  summon: both(2.2, 1.1, [[1.1, 0, 0, -8, -140, 'out'], [1.6, 0, 0, -8, -140]], [[1.1, 0, 0, -8, -130, 'out'], [1.6, 0, 0, -8, -130]]),
  hit: both(0.4, 0.05, [[0.08, -0.05, 0, -8, 10, 'out']], [[0.08, -0.05, 0, -8, 10, 'out']]),
  stunned: { dur: 3, loop: true, tracks: { ...F4, ...one('L', [[0, 0, 0, 14, 30], [1.5, 0, 0.02, 16, 34], [3, 0, 0, 14, 30]]), ...one('R', [[0, 0, 0, 14, 30], [1.5, 0, -0.02, 16, 34], [3, 0, 0, 14, 30]]) } },
}, { base: 'construct', alias: { run: 'walk', attack1: 'attack3', attack2: 'attack3', attack_heavy: 'special1', cast1: 'channel', cast2: 'summon', cast_ground: 'special1', spin: 'special2', special4: 'summon', roar: 'summon' } });

// ── V: the door ────────────────────────────────────────────────────────────────────────────────────────────
const F5 = form(NONE, NONE, NONE);
/** [t, width, height, ease] */
const door = (dur: number, impact: number, keys: [number, number, number, E?][], o: Partial<ClipSrc> = {}): ClipSrc => ({ dur, impact, ...o, tracks: { ...F5, 'hips.s': keys.map(([t, x, y, e]) => [t, x, y, x, e ?? 'io']) } });
registerClipSet('fi_nharos_5', {
  idle: door(6, 0, [[0, 1, 1], [3, 1.025, 1.012], [6, 1, 1]], { loop: true }),
  walk: door(4, 0, [[0, 1, 1], [2, 1.02, 1.01], [4, 1, 1]], { loop: true, stride: 1 }),
  // it breathes: every breath a little wider
  channel: door(4, 1, [[0, 1, 1], [1, 1.12, 1.05, 'out'], [2, 0.98, 1.0], [3, 1.16, 1.06], [4, 1.12, 1.05]], { loopFrom: 1 }),
  summon: door(2, 1, [[0, 1, 1], [0.5, 0.9, 1.02], [1, 1.22, 1.06, 'in'], [2, 1, 1]]),
  special4: door(3, 1.4, [[0, 1, 1], [1.0, 0.84, 0.98], [1.4, 1.3, 1.1, 'in'], [2.2, 1.24, 1.08], [3, 1, 1]]),
  special3: door(3.4, 3, [[0, 1, 1], [2.7, 0.8, 0.94], [3.0, 1.3, 1.1, 'in'], [3.4, 1, 1]]),
  hit: door(0.4, 0.05, [[0, 1, 1], [0.08, 1.05, 0.98, 'out'], [0.4, 1, 1]]),
  // closes: a line of light, then nothing
  death: door(4, 2.4, [[0, 1, 1], [1.0, 1.16, 1.06, 'out'], [2.4, 0.16, 1.1, 'in'], [3.0, 0.14, 1.12], [4, 0.01, 1.2, 'in']], { hold: true }),
}, { base: 'construct', alias: { run: 'walk', attack1: 'summon', attack2: 'summon', attack3: 'summon', attack_heavy: 'special4', cast1: 'summon', cast2: 'summon', cast_ground: 'special4', special1: 'summon', special2: 'channel', spin: 'channel', roar: 'special4', stunned: 'idle' } });
