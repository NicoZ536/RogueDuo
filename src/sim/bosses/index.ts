/**
 * Boss framework: transition handling, enrage timer, mechanic helpers and the reusable co-op mechanics.
 * Importing this module registers everything (src/sim/index.ts does). See docs/ENEMY_GUIDE.md.
 */
import './framework';
import './mechanics';

export { mp, mechCarrier, mechState, MechState, setBossSpecial, enrageBoss, bossFightTime, ENRAGE_WARNING } from './framework';
export { RUNE_TAGS } from './mechanics';
