/** Authoring helpers of the regional clip sets: two-bone IK arms, lunges and turns (shared with the Aschelande). */
import type { ArmKey, V3 } from '../../aschelande/clips/kit';

export { arms, brace, patch, rest, sink, strike, turn } from '../../aschelande/clips/kit';
export type { ArmKey, Figure, V3 } from '../../aschelande/clips/kit';

type E = 'in' | 'out' | 'lin';
/** Arm key: time, wrist target, orientation of the hand, ease, forward bend of the body at that moment. */
export const at = (t: number, x: number, y: number, z: number, hand: V3 = [0, 0, 0], e?: E | null, lean = 0, pole?: V3): ArmKey => [t, [x, y, z], hand, { ...(e ? { e } : {}), ...(pole ? { pole } : {}), lean }];
/** Straight legs for statues and stiff guards (heavy rigs use the same bone names). */
export const UP: V3 = [-90, 0, 0];
