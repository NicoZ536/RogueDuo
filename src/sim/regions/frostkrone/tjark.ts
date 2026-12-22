/**
 * Hauptmann Tjark (warden of Hochfirn): brain, salute, shield front with an open back (`fk_shield_front`) and the
 * forced change of guard at the start of phase 2.
 */
import { ARCHETYPE_BASE } from '../../ai';
import { hold } from '../../ai/archetypes/basic';
import { commit } from '../../ai/brain';
import { attackUsable, pickAttack, startAttack } from '../../ai/select';
import { steerApproach } from '../../ai/steer';
import { mechState } from '../../bosses/framework';
import type { Actor } from '../../core/entities';
import { AI_IDLE } from '../../enemies/ai';
import { registerBossMechanic, registerBossPhaseScript } from '../../enemies/boss';
import { registerEnemyScript } from '../../enemies/scripts';
import type { AiArchetypeImpl } from '../../enemies/types';
import { shatterOnShield } from './enemies';
import { DEG, aiParam, animIdx, attackIndex, isDazed, playAnim } from './util';
import { bossInit, bossReady } from './wyrm';

export const FRONT = 'fk_shield_front';
const WAKE = 'fk_eisgardist_garde_wecken';
const PRISON = 'fk_eisgardist_eisgefaengnis';
const FORCED = 'fk_wachabloesung';
const ANIM_SALUTE = animIdx('interact');

const TJARK: AiArchetypeImpl = {
  ...ARCHETYPE_BASE,
  init: bossInit,
  think(c) {
    const b = bossReady(c, c.p('comboGap', 1));
    if (!b) return;
    const forced = mechState(c.e, FORCED);
    if (forced.step === 1 && c.ai.gcd <= 0) {
      // the guard is called before anything else happens in phase 2
      const i = attackIndex(c.def, WAKE);
      forced.step = 2;
      if (i >= 0 && attackUsable(c, i)) {
        startAttack(c, i);
        return hold(c, b);
      }
    }
    if (pickAttack(c)) return hold(c, b);
    const stop = c.e.radius + (c.target as Actor).radius + c.p('stop', 1);
    if (c.dist > stop + 0.2) steerApproach(c, stop);
    else c.ai.moveX = c.ai.moveY = 0;
    commit(c, b);
  },
};
registerEnemyScript('fk_mb_eisgardist', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = TJARK;
  },
  tick(w, e) {
    shatterOnShield(e, w);
  },
});

registerBossMechanic(FRONT, {
  onEnter(c) {
    const ai = c.boss.ai;
    if (!ai) return;
    ai.weakDir = Math.PI;
    ai.weakMul = aiParam(c.def, 'weakPointMul', 1.5);
    if (c.phaseIndex > 0) return;
    // the salute: nobody strikes, nobody is struck
    const t = aiParam(c.def, 'salute', 1.2);
    c.boss.invulnT = Math.max(c.boss.invulnT, t);
    if (ai.gcd < t) ai.gcd = t;
    playAnim(c.boss, ANIM_SALUTE, t);
  },
  tick(c) {
    const ai = c.boss.ai;
    if (!ai) return;
    const open = isDazed(c.w, c.boss);
    // the shield is only up while he does nothing else; a dazed captain is open on every side
    ai.guardHalf = !open && ai.state === AI_IDLE ? (aiParam(c.def, 'frontArc', 120) * DEG) / 2 : 0;
    ai.guardMul = aiParam(c.def, 'frontDamageMul', 0.5);
    ai.weakHalf = open ? Math.PI + 0.01 : (aiParam(c.def, 'weakPointArc', 120) * DEG) / 2;
  },
  onLeave(c) {
    const ai = c.boss.ai;
    if (ai) ai.guardHalf = ai.weakHalf = 0;
  },
});

registerBossPhaseScript('fk_eisgardist_p2_enter', (c) => {
  const ai = c.boss.ai;
  const s = mechState(c.boss, FORCED);
  s.reset(c.boss);
  s.step = 1;
  if (!ai) return;
  const wake = attackIndex(c.def, WAKE);
  const cell = attackIndex(c.def, PRISON);
  if (wake >= 0) ai.cds[wake] = 0;
  if (cell >= 0) ai.cds[cell] = 6;
});
