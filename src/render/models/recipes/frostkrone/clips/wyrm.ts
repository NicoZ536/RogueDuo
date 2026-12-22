/** Clip set of the frost wyrm. Front half: body spine_0 spine_1 neck head jaw; tail_0..3 lead a five-link chain that follows by itself. */
import type { Key } from '../../../../anim/clip';
import { osc } from '../../../../anim/clip';
import { registerClipSet } from '../../../../anim/clipsets';
import { turn } from '../../aschelande/clips/kit';

const wave = (dur: number, amp: number, lag: number): Record<string, Key[]> => ({
  body: osc(dur, [0, 0, 0], [0, amp * 0.5, 0], 0), spine_0: osc(dur, [0, 0, 0], [0, -amp * 0.6, 0], lag), spine_1: osc(dur, [0, 0, 0], [0, -amp * 0.5, 0], lag * 2), neck: osc(dur, [0, 0, 0], [0, amp * 0.4, 0], lag * 3),
  tail_0: osc(dur, [0, 0, 0], [0, amp, 0], -lag), tail_1: osc(dur, [0, 0, 0], [0, amp * 1.3, 0], -lag * 2), tail_2: osc(dur, [0, 0, 0], [0, amp * 1.4, 0], -lag * 3), tail_3: osc(dur, [0, 0, 0], [0, amp * 1.4, 0], -lag * 4),
});
/** The tail lies in a wide S while the front half acts. */
const COIL: Record<string, Key[]> = { tail_0: turn([[0, 0, 26, 0]]), tail_1: turn([[0, 0, 34, 0]]), tail_2: turn([[0, 0, -20, 0]]), tail_3: turn([[0, 0, -44, 0]]) };
/** Pose of the front half: pitch of spine_0, spine_1, neck, head and the opening of the jaw, with a side turn spread over the neck. */
type Front = [t: number, s0: number, s1: number, n: number, h: number, jaw: number, side?: number, e?: 'in' | 'out'];
const REST: Front = [0, 0, 0, 0, 6, 6];
const front = (...keys: Front[]): Record<string, Key[]> => {
  const k = (f: (q: Front) => [number, number, number]): Key[] => keys.map((q) => [q[0], ...f(q), q[7] ?? 'io']);
  return { spine_0: k((q) => [q[1], (q[6] ?? 0) * 0.2, 0]), spine_1: k((q) => [q[2], (q[6] ?? 0) * 0.3, 0]), neck: k((q) => [q[3], (q[6] ?? 0) * 0.3, 0]), head: k((q) => [q[4], (q[6] ?? 0) * 0.3, 0]), jaw: k((q) => [q[5], 0, 0]) };
};
const back = (t: number): Front => [t, 0, 0, 0, 6, 6];

registerClipSet('fk_wyrm', {
  idle: { dur: 5, loop: true, tracks: { ...wave(5, 9, 0.12), ...COIL, tail_0: osc(5, [0, 26, 0], [0, 7, 0]), tail_1: osc(5, [0, 34, 0], [0, 8, 0], 0.15), tail_2: osc(5, [0, -20, 0], [0, 9, 0], 0.3), tail_3: osc(5, [0, -44, 0], [0, 10, 0], 0.45), head: turn([[0, 6, 0, 0], [1.4, 2, 16, 6], [2.8, 10, -4, 0], [3.8, 2, -18, -6], [5, 6, 0, 0]]), jaw: osc(5, [8, 0, 0], [5, 0, 0]) } },
  walk: { dur: 1.6, loop: true, stride: 2.4, tracks: { ...wave(1.6, 24, 0.16), head: osc(1.6, [6, 0, 0], [2, -14, 0], 0.5) } },
  attack1: { dur: 0.95, impact: 0.42, tracks: { ...COIL, 'body.p': turn([[0, 0, 0, 0], [0.28, 0, 0, -0.24, 'out'], [0.42, 0, 0, 0.42, 'in'], [0.62, 0, 0, 0.34], [0.95, 0, 0, 0]]), ...front(REST, [0.28, -18, -26, -20, 34, 44, 0, 'out'], [0.38, -18, -26, -18, 26, 50], [0.42, 20, 40, 26, -56, 46, 0, 'in'], [0.48, 20, 40, 26, -60, 0, 0, 'in'], [0.62, 16, 34, 22, -48, 2], back(0.95)) } },
  // breath: draws half the storm in, then the head travels low from side to side with the light in its throat
  special1: { dur: 2.6, impact: 0.8, tracks: { ...COIL, ...front(REST, [0.6, -20, -28, -24, 44, 16, 46, 'out'], [0.7, -20, -30, -26, 46, 10, 50], [0.8, 14, 26, 16, -30, 52, 54, 'in'], [1.5, 14, 28, 18, -34, 54, 0], [2.1, 14, 26, 16, -30, 52, -54], [2.6, 0, 0, 0, 6, 6]), 'body.p': turn([[0, 0, 0, 0], [0.7, 0, 0, -0.2], [0.8, 0, 0, 0.16, 'in'], [2.1, 0, 0, 0.1], [2.6, 0, 0, 0]]) } },
  // the tail: coils the wrong way round, then one full circle at ground level
  spin: { dur: 1.3, impact: 0.55, tracks: { body: turn([[0, 0, 0, 0], [0.38, 0, -46, 0, 'out'], [0.55, 0, 100, 0, 'in'], [0.95, 0, 350, 0, 'out'], [1.3, 0, 360, 0]]), ...front(REST, [0.38, 14, 20, 10, -24, 4, -30], [0.6, 20, 24, 12, -28, 30, 20], [0.95, 10, 14, 8, -14, 20], back(1.3)), tail_0: turn([[0, 0, 26, 0], [0.38, 0, 40, 0], [0.6, 0, -8, 0], [1.3, 0, 26, 0]]), tail_1: turn([[0, 0, 34, 0], [0.38, 0, 44, 0], [0.6, 0, -10, 0], [1.3, 0, 34, 0]]), tail_2: turn([[0, 0, -20, 0], [0.38, 0, 30, 0], [0.6, 0, -12, 0], [1.3, 0, -20, 0]]), tail_3: turn([[0, 0, -44, 0], [0.38, 0, 20, 0], [0.6, 0, -14, 0], [1.3, 0, -44, 0]]) } },
  // arches, dives head first; the body follows through the same hole
  burrow: { dur: 1.5, hold: true, tracks: { ...front(REST, [0.4, -24, -20, -10, 30, 30, 0, 'out'], [0.75, 36, 56, 40, 10, 10, 0, 'in'], [1.5, 40, 50, 30, 0, 0]), body: turn([[0, 0, 0, 0], [0.4, -14, 0, 0], [0.8, 30, 0, 0, 'in'], [1.5, 66, 0, 0]]), 'root.p': turn([[0, 0, 0, 0], [0.4, 0, 0.16, -0.1], [0.75, 0, -0.2, 0.3, 'in'], [1.5, 0, -3.4, 0.2]]), tail_0: turn([[0, 0, 26, 0], [0.8, -10, 0, 0], [1.5, -10, 0, 0]]), tail_1: turn([[0, 0, 34, 0], [0.8, -14, 0, 0]]), tail_2: turn([[0, 0, -20, 0], [0.8, -14, 0, 0]]), tail_3: turn([[0, 0, -44, 0], [0.8, -10, 0, 0]]) } },
  spawn: { dur: 1.5, impact: 0.7, tracks: { 'root.p': turn([[0, 0, -3.4, 0], [0.7, 0, 0.34, 0, 'out'], [1.0, 0, -0.06, 0, 'in'], [1.5, 0, 0, 0]]), body: turn([[0, -60, 0, 0], [0.7, -26, 0, 0, 'out'], [1.0, 4, 0, 0, 'in'], [1.5, 0, 0, 0]]), ...front([0, -10, 0, 0, 0, 0], [0.6, -22, -22, -18, 20, 54, 0, 'out'], [1.0, 10, 14, 8, -20, 50], back(1.5)), tail_0: turn([[0, 30, 0, 0], [1.0, 6, 20, 0], [1.5, 0, 26, 0]]), tail_1: turn([[0, 20, 0, 0], [1.5, 0, 34, 0]]), tail_2: turn([[0, 0, 0, 0], [1.5, 0, -20, 0]]), tail_3: turn([[0, 0, 0, 0], [1.5, 0, -44, 0]]) } },
  // it swims through the snow of the air: lifts off, two wide turns overhead, comes down where it left
  special2: { dur: 4.2, impact: 1.0, tracks: { 'root.p': turn([[0, 0, 0, 0], [0.5, 0, -0.1, 0], [1.1, 0, 1.7, 0.2, 'out'], [2.0, 0.5, 1.9, 0.4], [2.8, -0.5, 1.8, 0.4], [3.5, 0, 1.6, 0.2], [4.0, 0, -0.04, 0, 'in'], [4.2, 0, 0, 0]]), root: turn([[0, 0, 0, 0], [0.5, 0, -14, 0], [1.1, -14, 60, 16], [2.0, 0, 270, 20], [2.8, 0, 470, 20], [3.5, 10, 660, 8], [4.0, 0, 720, 0, 'in'], [4.2, 0, 720, 0]]), ...front(REST, [0.5, 14, 20, 10, -30, 6], [1.1, 26, 34, 14, -50, 30], [2.0, 34, 36, 10, -58, 16, 24], [2.8, 34, 36, 10, -58, 20, 24], [3.5, 28, 30, 10, -50, 40], [4.0, 0, 4, 0, 0, 50, 0, 'in'], back(4.2)), tail_0: osc(1.05, [0, 20, 0], [0, 20, 0]), tail_1: osc(1.05, [0, 24, 0], [0, 24, 0], 0.2), tail_2: osc(1.05, [0, 20, 0], [0, 26, 0], 0.4), tail_3: osc(1.05, [0, 10, 0], [0, 28, 0], 0.6) } },
  roar: { dur: 2.0, impact: 0.8, tracks: { ...COIL, ...front(REST, [0.55, 10, 16, 12, -10, 0, 0, 'out'], [0.8, -22, -26, -14, 26, 60, 0, 'in'], [0.95, -22, -26, -14, 22, 58, 8], [1.1, -22, -26, -14, 26, 62, -8], [1.25, -22, -26, -14, 22, 58, 8], [1.5, -20, -24, -12, 24, 60], back(2.0)), 'body.p': turn([[0, 0, 0, 0], [0.8, 0, 0.06, -0.06, 'in'], [2, 0, 0, 0]]) } },
  // the whole neck lies on the ground, only the antler still moves
  stunned: { dur: 2.4, loop: true, tracks: { ...COIL, spine_0: turn([[0, 44, 0, 0]]), spine_1: osc(2.4, [26, 0, 0], [0, 3, 0]), neck: osc(2.4, [-2, 0, 0], [0, 6, 0], 0.15), head: osc(2.4, [-62, 0, 0], [2, 6, 10], 0.3), jaw: turn([[0, 14, 0, 0]]) } },
  hit: { dur: 0.4, impact: 0.05, tracks: front(REST, [0.07, -8, -10, -12, 10, 26, 14, 'out'], back(0.4)) },
  // lies down across the way it kept, like a dog before a door
  death: { dur: 3.2, hold: true, tracks: { root: turn([[0, 0, 0, 0], [1.0, 0, 24, 0], [2.2, 0, 90, 0], [3.2, 0, 90, 0]]), 'root.p': turn([[0, 0, 0, 0], [0.4, 0, 0.1, -0.1], [2.2, -0.5, 0, 0]]), ...front(REST, [0.4, -22, -28, -20, 20, 60, 20, 'out'], [1.1, -6, -4, 0, 10, 30, -20], [2.2, 44, 26, -2, -60, 14, 10, 'in'], [2.4, 42, 24, -2, -56, 10, 10], [3.2, 44, 26, -2, -66, 2, 26]), tail_0: turn([[0, 0, 26, 0], [2.2, 0, 4, 0]]), tail_1: turn([[0, 0, 34, 0], [2.2, 0, 8, 0]]), tail_2: turn([[0, 0, -20, 0], [2.2, 0, 20, 0]]), tail_3: turn([[0, 0, -44, 0], [2.2, 0, 36, 0]]) } },
}, { base: 'serpent', alias: { cast1: 'special1', cast2: 'special1', attack_heavy: 'attack1', cast_ground: 'burrow', summon: 'roar' } });
