/** Per-entity state of the SnapshotInterpolator: a short ring of samples plus presentation state (pooled). */
import { createSnapEntity, type SnapEntity } from '../../sim/api';

/** Samples kept per entity. */
export const RING = 8;

export interface Track {
  id: number;
  kind: number;
  def: number;
  samples: SnapEntity[];
  times: Float64Array;
  /** Index of the newest sample in the ring. */
  head: number;
  count: number;
  /** Sim time at which the entity disappears (-1 = alive). */
  removeAt: number;
  shown: boolean;
  touch: number;
  animSeq: number;
  animStart: number;
  vx: number;
  vy: number;
  /** Displayed − real position, decaying (see EASE_RATE). */
  easeX: number;
  easeY: number;
  /** The last frame showed a guess: based on the sample of `guessTime`, at (guessX, guessY), moving with (guessVx, guessVy). */
  guessing: boolean;
  guessTime: number;
  guessX: number;
  guessY: number;
  guessVx: number;
  guessVy: number;
}

export function createTrack(): Track {
  const samples: SnapEntity[] = [];
  for (let i = 0; i < RING; i++) samples.push(createSnapEntity());
  return { id: 0, kind: 0, def: 0, samples, times: new Float64Array(RING), head: 0, count: 0, removeAt: -1, shown: false, touch: 0, animSeq: -1, animStart: 0, vx: 0, vy: 0, easeX: 0, easeY: 0, guessing: false, guessTime: 0, guessX: 0, guessY: 0, guessVx: 0, guessVy: 0 };
}
