/**
 * Enemy AI library: archetypes, attack patterns and elite affix scripts on top of the engine in src/sim/enemies.
 * Importing this module registers everything (src/sim/index.ts does). See docs/ENEMY_GUIDE.md.
 */
import './archetypes/basic';
import './archetypes/special';
import './patterns/melee';
import './patterns/area';
import './patterns/ranged';
import './patterns/channel';
import './patterns/mobility';
import './patterns/support';
import './affixes';

export { Brain, brainOf, initBrain, aiBegin, aiDamaged, replan, commit, setMode, threatPick, PICK_DEFAULT, PICK_ASSASSIN, PICK_FAR, PLAN_INTERVAL } from './brain';
export { NavField, navField, pathDirection, clearPath, NAV_INTERVAL, WIDE_RADIUS } from './nav';
export {
  pickAttack,
  startAttack,
  attackUsable,
  findAttack,
  findAttackWhere,
  maxAttackRange,
  countAllies,
  registerPatternCondition,
  isMeleeAttack,
  isRangedAttack,
  isChargeAttack,
  isSupportAttack,
  type AttackFilter,
  type PatternCondition,
} from './select';
export { maySwing, noteSwing, BASE_TOKENS, START_GAP } from './director';
export { steerTo, steerApproach, steerSurround, steerAway, steerOrbit, steerBand, steerHide, allyCentroid, packCentroid } from './steer';
export { BASE as ARCHETYPE_BASE, meleeMove } from './archetypes/basic';
export { isBurrowed } from './archetypes/special';
export * as patternLib from './patterns/lib';
export { applyEnrage } from './patterns/support';
export { rollEliteAffixes, affixAllowed, affixesCompatible } from './affixes';
