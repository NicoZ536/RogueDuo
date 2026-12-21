/** Clip fragments shared by several creature sets. */
import type { ClipSrc, Key } from '../clip';

/** Sink into the ground while turning (burrow). */
export const sinkBurrow = (depth: number): ClipSrc => ({
  dur: 0.8,
  hold: true,
  tracks: {
    'root.p': [[0, 0, 0, 0], [0.18, 0, 0.05, 0], [0.8, 0, -depth, 0, 'in']],
    'root.s': [[0, 1, 1, 1], [0.8, 0.75, 1, 0.75]],
    root: [[0, 0, 0, 0], [0.8, 0, 150, 0, 'in']],
  },
});

export const fullTurn = (dur: number): Key[] => [
  [0, 0, 0, 0, 'lin'],
  [dur * 0.3, 0, 90, 0, 'lin'],
  [dur * 0.5, 0, 180, 0, 'lin'],
  [dur * 0.7, 0, 270, 0, 'lin'],
  [dur, 0, 360, 0, 'out'],
];
