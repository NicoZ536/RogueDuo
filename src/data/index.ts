/**
 * Content entry point. Importing this module registers all game content exactly once.
 * Content modules live in ./content/** and self-register through DB.<category>.add().
 * Each content area has an index file that is imported here.
 */
import { finalizeRegistry } from './registry';
import './content';

finalizeRegistry();

export { DB, isBossDef, contentFingerprint } from './registry';
export * from './types';
