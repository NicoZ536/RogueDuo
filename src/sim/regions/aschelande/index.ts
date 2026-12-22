/**
 * Aschelande (al): enemy scripts, attack patterns, boss mechanics, hazards, modifiers, room generator and arenas.
 * Importing this module registers everything; src/sim/index.ts does so after the shared engine parts.
 * Specification and status of every item: docs/regions/aschelande.md.
 */
import '../../ai';
import '../../bosses';
import '../../world';
import './hazards';
import './enemies';
import './patterns';
import './malgrath_patterns';
import './malgrath_pyre';
import './wardens';
import './malgrath';
import './modifiers';
import './generator';
import './arenas';

export { AL_THEMES } from './generator';
