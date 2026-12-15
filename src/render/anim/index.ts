/** Animation system entry: importing this module registers the built-in clip sets. */
import './clips/humanoid';
import './clips/creatures';

export * from './clip';
export * from './clipsets';
export { Animator, AnimMode, createAnimInput } from './animator';
export type { AnimInput } from './animator';
