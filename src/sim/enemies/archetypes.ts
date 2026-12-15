/**
 * Built-in AI archetypes: 'chaser' (run at the target, melee) and 'kiter' (keep distance, shoot).
 * Params (EnemyDef.ai.params): chaser — `stop` (extra stop distance); kiter — `min`, `max` (preferred band).
 */
import { aiApproach, aiKeepDistance, aiTryAttack, registerAiArchetype } from './ai';

registerAiArchetype('chaser', {
  think(c) {
    const t = c.target;
    if (!t) return;
    if (aiTryAttack(c)) return;
    aiApproach(c, c.e.radius + t.radius + c.p('stop', 0.35));
  },
});

registerAiArchetype('kiter', {
  think(c) {
    if (!c.target) return;
    if (aiTryAttack(c)) return;
    aiKeepDistance(c, c.p('min', 5), c.p('max', 9));
  },
});
