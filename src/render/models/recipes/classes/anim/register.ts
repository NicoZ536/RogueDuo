/** Turns a move set (pose clips) into a lazily baked clip set. */
import type { AnimId } from '../../../../../data/types';
import type { ClipSet, ClipSrc } from '../../../../anim/clip';
import { registerClipSet } from '../../../../anim/clipsets';
import type { Proportions } from '../../../types';
import { bake, bodyOf } from './pose';
import type { MoveSet } from './actions';
import type { Stance } from './loco';
import { idleClip, runClip, walkClip } from './loco';

/**
 * Register `<name>` with idle / walk / run from the stance plus the given moves. Baking happens on first use and is
 * kept, so the start-up cost of 18 move sets is close to zero. Falls back to the 'humanoid' set for anything missing.
 */
export function registerMoves(name: string, proportions: Proportions, st: Stance, moves: MoveSet): string {
  const body = bodyOf(proportions);
  const clips: ClipSet = {};
  const lazy = (id: AnimId, make: () => ClipSrc): void => {
    let memo: ClipSrc | null = null;
    Object.defineProperty(clips, id, { enumerable: true, configurable: true, get: () => (memo ??= make()) });
  };
  lazy('idle', () => bake(idleClip(st), body, st.mode));
  lazy('walk', () => bake(walkClip(st), body, st.mode));
  lazy('run', () => bake(runClip(st), body, st.mode));
  for (const id of Object.keys(moves) as AnimId[]) {
    const clip = moves[id];
    if (clip) lazy(id, () => bake(clip, body, st.mode));
  }
  registerClipSet(name, clips, { base: 'humanoid' });
  return name;
}
