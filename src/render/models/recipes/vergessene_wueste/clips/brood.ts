/** Clip sets of the scarab mother: closed (phase I) and with her wing cases open for good (phase II). */
import { osc } from '../../../../anim/clip';
import type { ClipSrc, Key } from '../../../../anim/clip';
import { registerClipSet } from '../../../../anim/clipsets';
import { patch, sink, turn } from '../../versunkenes_reich/clips/kit';

type E = 'in' | 'out' | 'lin';
type A = [number, number, E?];
/** Wing cases lift, sweep back and roll outwards; `k` 0 = closed, 1 = fully open. */
const cases = (keys: A[], base: number): Record<string, Key[]> => {
  const v = (k: number, s: number): [number, number, number] => { const q = Math.min(1.3, Math.max(0, base + k)); return [-16 * q, -s * 24 * q, s * 54 * q]; };
  return { elytron_L: keys.map(([t, k, e]) => { const a = v(k, 1); return [t, a[0], a[1], a[2], e ?? 'io']; }), elytron_R: keys.map(([t, k, e]) => { const a = v(k, -1); return [t, a[0], a[1], a[2], e ?? 'io']; }) };
};
const jaws = (keys: A[]): Record<string, Key[]> => ({ mandible_L: keys.map(([t, a, e]) => [t, 0, a, 0, e ?? 'io']), mandible_R: keys.map(([t, a, e]) => [t, 0, -a, 0, e ?? 'io']) });
/** All legs together: swing (yaw, forward +) and lift (roll, up +); front pair may differ. */
const legs = (keys: [number, number, number, number?][]): Record<string, Key[]> => {
  const out: Record<string, Key[]> = {};
  for (let i = 0; i < 3; i++) for (const s of ['L', 'R'] as const) { const g = s === 'L' ? 1 : -1; out[`leg_${s}${i}_0`] = keys.map(([t, yaw, lift, front]) => [t, 0, -g * yaw, g * (i === 0 ? front ?? lift : lift), 'io']); }
  return out;
};
const rattle = (t0: number, t1: number, n: number, lo: number, hi: number): A[] => Array.from({ length: n * 2 + 1 }, (_, i): A => [t0 + ((t1 - t0) * i) / (n * 2), i % 2 ? hi : lo, 'lin']);

function set(o: number): Partial<Record<string, ClipSrc>> {
  // with the cases open every stroke is heavier and the abdomen shivers
  const C = (keys: A[]): Record<string, Key[]> => cases(keys, o);
  return {
    idle: patch('insectoid', 'idle', { body: osc(3.4, [o ? -4 : 0, 0, 0], [1.4, 0, 1]), ...C([[0, 0], [1.2, o ? 0.12 : 0.02], [1.7, 0], [2.4, o ? 0.1 : 0.05], [3.4, 0]]), ...jaws([[0, 4], [1.5, 12], [1.8, 2, 'in'], [3.4, 4]]) }, { dur: 3.4 }),
    walk: patch('insectoid', 'walk', { body: osc(0.9, [o ? -3 : 0, 0, 0], [0, 3, 3.5]), ...C([[0, 0], [0.22, 0.05], [0.45, 0], [0.68, 0.05], [0.9, 0]]), ...jaws([[0, 8], [0.45, 16], [0.9, 8]]) }, { dur: 0.9, stride: 1.0 }),
    // pincers: wide open like a gate, then shut
    attack1: { dur: 1.4, impact: 0.7, tracks: { 'body.p': sink([[0, 0, 0], [0.5, -0.04, -0.2, 'out'], [0.7, 0.03, 0.3, 'in'], [1.0, 0, 0.26], [1.4, 0, 0]]), body: turn([[0, 0, 0, 0], [0.5, -9, 0, 0, 'out'], [0.7, 8, 0, 0, 'in'], [1.0, 6, 0, 0], [1.4, 0, 0, 0]]), head: turn([[0, 0, 0, 0], [0.5, -16, 0, 0], [0.7, 6, 0, 0, 'in'], [0.84, -14, 0, 0, 'out'], [1.4, 0, 0, 0]]), ...jaws([[0, 4], [0.5, 52, 'out'], [0.6, 54], [0.7, -14, 'in'], [1.0, -12], [1.4, 4]]), ...C([[0, 0], [0.5, 0.3], [0.7, 0, 'in'], [1.4, 0]]) } },
    // charge: digs in, lowers the shield and goes; loops while running
    special2: { dur: 2.3, impact: 1.1, loopFrom: 1.3, tracks: { 'body.p': sink([[0, 0, 0], [0.5, -0.1, -0.24, 'out'], [0.95, -0.12, -0.28], [1.1, -0.04, 0.2, 'in'], [1.3, -0.04, 0.1], [2.3, -0.04, 0.1]]), body: turn([[0, 0, 0, 0], [0.5, 10, 0, 0], [0.62, 10, 5, 0], [0.74, 10, -5, 0], [0.86, 11, 5, 0], [0.95, 12, 0, 0], [1.1, 7, 0, 0, 'in'], ...[0, 1, 2, 3, 4, 5].map((i) => [1.3 + i * 0.2, 7, 0, i % 2 ? 4 : -4, 'lin'] as [number, number, number, number, 'lin'])]), head: turn([[0, 0, 0, 0], [0.95, 18, 0, 0], [2.3, 14, 0, 0]]), ...jaws([[0, 4], [0.95, 34], [1.1, 24], [2.3, 24]]), ...C([[0, 0], [0.95, 0.16], [1.1, 0, 'in'], ...rattle(1.3, 2.3, 5, 0, 0.07)]), ...Object.fromEntries(([0, 1, 2] as const).flatMap((i) => (['L', 'R'] as const).map((s) => { const g = s === 'L' ? 1 : -1; const p = (i + (s === 'L' ? 0 : 1)) % 2; return [`leg_${s}${i}_0`, [[0, 0, 0, 0], [0.95, 0, g * 14, 0], [1.1, 0, -g * 20, 0], ...[0, 1, 2, 3, 4, 5].map((k) => [1.3 + k * 0.2, 0, g * ((k + p) % 2 ? 26 : -26), g * ((k + p) % 2 ? 0 : 14), 'lin'])] as Key[]]; }))) } },
    // breath of pages: rears, the cases clap, everything loose flies forward
    special1: { dur: 2.2, impact: 0.9, loopFrom: 1.0, tracks: { 'body.p': sink([[0, 0, 0], [0.7, 0.16, -0.2, 'out'], [0.9, 0.04, 0.14, 'in'], [2.2, 0.04, 0.14]]), body: turn([[0, 0, 0, 0], [0.7, -26, 0, 0, 'out'], [0.9, -4, 0, 0, 'in'], [1.0, -4, 10, 0], [1.6, -4, -10, 0], [2.2, -4, 10, 0]]), head: turn([[0, 0, 0, 0], [0.7, -24, 0, 0], [0.9, -6, 0, 0, 'in'], [2.2, -6, 0, 0]]), ...jaws([[0, 4], [0.7, 20], [0.9, 58, 'in'], [2.2, 56]]), ...C([[0, 0], [0.7, 0.5, 'out'], [0.9, 1, 'in'], ...rattle(1.0, 2.2, 6, 0.95, 0.74)]), ...legs([[0, 0, 0], [0.7, 0, -8, 40], [0.9, 0, -4, 0], [2.2, 0, -4, 0]]) } },
    // ring: a full turn of the storm, cases beating
    special3: { dur: 2.2, impact: 1.0, tracks: { 'root.p': sink([[0, 0, 0], [0.7, 0, 0], [1.0, 0.1, 0, 'in'], [1.8, 0.06, 0], [2.2, 0, 0]]), root: turn([[0, 0, 0, 0], [0.7, 0, -24, 0], [1.0, 0, 40, 0, 'in'], [1.7, 0, 360, 0, 'out'], [2.2, 0, 360, 0]]), body: turn([[0, 0, 0, 0], [0.7, 8, 0, 0], [1.0, -12, 0, 0, 'in'], [1.8, -8, 0, 0], [2.2, 0, 0, 0]]), ...C([[0, 0], [0.7, 0], [1.0, 1.05, 'in'], ...rattle(1.1, 1.8, 4, 1, 0.7), [2.2, 0]]), ...jaws([[0, 4], [1.0, 44], [1.8, 40], [2.2, 4]]) } },
    // calls the brood: flat on the floor, then up on the hind legs
    roar: { dur: 2.2, impact: 1.0, tracks: { 'body.p': sink([[0, 0, 0], [0.6, -0.14, -0.06, 'out'], [1.0, 0.34, -0.2, 'in'], [1.7, 0.3, -0.2], [2.2, 0, 0]]), body: turn([[0, 0, 0, 0], [0.6, 10, 0, 0], [1.0, -44, 0, 0, 'in'], [1.2, -40, 0, 0], [1.7, -44, 0, 0], [2.2, 0, 0, 0]]), head: turn([[0, 0, 0, 0], [0.6, 14, 0, 0], [1.0, 10, 0, 0, 'in'], [1.7, 14, 0, 0], [2.2, 0, 0, 0]]), ...jaws([[0, 4], [0.6, -8], [1.0, 56, 'in'], ...rattle(1.1, 1.7, 3, 54, 38), [2.2, 4]]), ...C([[0, 0], [0.6, 0], [1.0, 0.9, 'in'], ...rattle(1.1, 1.7, 3, 0.9, 0.7), [2.2, 0]]), ...legs([[0, 0, 0], [0.6, 0, 20], [1.0, -10, -18, 58], [1.7, -10, -18, 50], [2.2, 0, 0]]) } },
    // digs in head first and comes up elsewhere
    burrow: { dur: 2.6, impact: 1.6, tracks: { 'root.p': sink([[0, 0, 0], [0.4, 0.1, -0.14, 'out'], [0.8, -0.9, 0.5, 'in'], [1.4, -1.3, -0.3], [1.6, 0.4, 0.1, 'in'], [1.85, 0, 0, 'in'], [2.6, 0, 0]]), body: turn([[0, 0, 0, 0], [0.4, -16, 0, 0, 'out'], [0.8, 56, 0, 0, 'in'], [1.4, -56, 0, 0], [1.6, -40, 0, 0], [1.85, 6, 0, 0, 'in'], [2.1, 0, 0, 0]]), ...jaws([[0, 4], [0.4, 40], [0.8, 10], [1.6, 50], [1.85, 0, 'in'], [2.6, 4]]), ...C([[0, 0], [0.8, -o], [1.5, -o], [1.7, 0.4, 'out'], [2.0, 0, 'in'], [2.6, 0]]), ...legs([[0, 0, 0], [0.4, 10, 30], [0.8, -24, -10], [1.4, 0, 40], [1.85, 0, -8], [2.6, 0, 0]]) } },
    // presses the script out of her shell into the floor
    cast_ground: { dur: 2.0, impact: 1.2, tracks: { 'body.p': sink([[0, 0, 0], [0.8, 0.2, 0, 'out'], [1.2, -0.2, 0, 'in'], [1.6, -0.18, 0], [2.0, 0, 0]]), body: turn([[0, 0, 0, 0], [0.8, 0, 0, 0], [1.2, 6, 0, 0, 'in'], [2.0, 0, 0, 0]]), head: turn([[0, 0, 0, 0], [1.2, 16, 0, 0], [2.0, 0, 0, 0]]), ...C([[0, 0], [0.8, 0.35], [1.2, 0.8, 'in'], [1.6, 0.76], [2.0, 0]]), ...jaws([[0, 4], [1.2, 30], [2.0, 4]]), ...legs([[0, 0, 0], [0.8, 0, -18], [1.2, 0, 26], [1.6, 0, 24], [2.0, 0, 0]]) } },
    // turns the open pages on somebody
    cast2: { dur: 1.9, impact: 1.0, tracks: { 'body.p': sink([[0, 0, 0], [1.0, -0.02, 0.12], [1.5, -0.02, 0.12], [1.9, 0, 0]]), body: turn([[0, 0, 0, 0], [0.7, -10, 0, 0], [1.0, 24, 0, 0, 'in'], [1.5, 22, 0, 0], [1.9, 0, 0, 0]]), head: turn([[0, 0, 0, 0], [1.0, -20, 0, 0], [1.9, 0, 0, 0]]), ...C([[0, 0], [0.7, 0.2], [1.0, 1.1, 'in'], [1.5, 1.05], [1.9, 0]]), ...jaws([[0, 4], [1.0, -6], [1.9, 4]]), ...legs([[0, 0, 0], [1.0, 0, 14, 34], [1.5, 0, 14, 34], [1.9, 0, 0]]) } },
    // driven into a pillar: on her belly, legs scratching, lines of writing exposed
    stunned: { dur: 1.6, loop: true, tracks: { 'body.p': turn([[0, 0, -0.2, 0]]), body: osc(1.6, [4, 0, 6], [2, 3, 5]), head: osc(1.6, [16, 8, 0], [4, 10, 6]), ...jaws([[0, 24], [0.8, 8], [1.6, 24]]), ...C([[0, 0.7], [0.4, 0.78], [0.8, 0.68], [1.2, 0.76], [1.6, 0.7]]), ...Object.fromEntries([0, 1, 2].flatMap((i) => (['L', 'R'] as const).map((s) => [`leg_${s}${i}_0`, osc(0.8, [0, 0, (s === 'L' ? 1 : -1) * 30], [0, 16, 8], i * 0.27 + (s === 'L' ? 0 : 0.4))]))) } },
    hit: { dur: 0.35, impact: 0.05, tracks: { body: turn([[0, 0, 0, 0], [0.08, -5, 4, 0, 'out'], [0.35, 0, 0, 0]]), ...C([[0, 0], [0.08, 0.12, 'out'], [0.35, 0]]) } },
    spawn: { dur: 2.0, impact: 1.2, tracks: { 'root.p': sink([[0, -1.4, -0.3], [0.9, -0.9, -0.1], [1.2, 0.36, 0.1, 'out'], [1.45, 0, 0, 'in'], [2.0, 0, 0]]), body: turn([[0, -60, 0, 0], [1.2, -34, 0, 0], [1.45, 6, 0, 0, 'in'], [2.0, 0, 0, 0]]), ...jaws([[0, 0], [1.2, 54], [1.45, 0, 'in'], [2.0, 4]]), ...C([[0, -o], [1.2, 0.5], [1.5, 0, 'in'], [2.0, 0]]), ...legs([[0, 0, 40], [1.2, 0, 34], [1.45, 0, -6], [2.0, 0, 0]]) } },
    // the shell falls apart to both sides; what lies there is an open book
    death: { dur: 2.6, hold: true, tracks: { 'body.p': sink([[0, 0, 0], [0.5, 0.3, -0.1, 'out'], [1.1, -0.26, 0, 'in'], [2.6, -0.3, 0]]), body: turn([[0, 0, 0, 0], [0.5, -30, 0, 8, 'out'], [1.1, 6, 0, 0, 'in'], [1.3, 2, 0, 3], [2.6, 4, 0, 4]]), head: turn([[0, 0, 0, 0], [0.5, -20, 0, 0], [1.1, 22, 0, 0, 'in'], [2.6, 28, 12, 0]]), ...jaws([[0, 4], [0.5, 56], [1.1, 30], [2.6, 44]]), ...C([[0, 0], [0.5, 0.3], [1.1, 0.5, 'in'], [1.7, 1.5 - o, 'in'], [1.85, 1.4 - o], [2.6, 1.5 - o]]), ...legs([[0, 0, 0], [0.5, 0, 40], [1.1, 10, 26], [1.8, 20, 46], [2.6, 24, 52]]) } },
  };
}
registerClipSet('vw_mutter', set(0) as Record<string, ClipSrc>, { base: 'insectoid', alias: { run: 'walk', attack2: 'attack1', attack_heavy: 'roar', cast1: 'cast2', leap: 'burrow' } });
registerClipSet('vw_mutter_offen', set(0.95) as Record<string, ClipSrc>, { base: 'insectoid', alias: { run: 'walk', attack2: 'attack1', attack_heavy: 'roar', cast1: 'cast2', leap: 'burrow' } });
