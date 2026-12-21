/**
 * Hinterhalt (class passive, bundle flag `sc_ambush`): the next direct hit after a dash, out of stealth or prepared
 * by a script is a guaranteed crit with bonus damage and carries the tag `ambush`. All hits of the same ability in
 * the same sim tick share the ambush; later hits of the activation are normal ones.
 *
 * The same hook keeps the player's own procs, zone ticks and delayed detonations from ending stealth, applies the
 * reduced repeat hits of Klingenfächer and the poison coating of Giftklingen.
 */
import type { StatMod } from '../../../data/types';
import { registerEffectScript } from '../../combat/effects';
import { addBuff, findBuff, removeBuff } from '../../combat/buffs';
import { dealDamage } from '../../combat/damage';
import { HF, registerKnownFlags } from '../../combat/flags';
import { registerHitHook } from '../../combat/hitHooks';
import { applyStatus } from '../../combat/status';
import { CC, type Actor } from '../../core/entities';
import { DTYPE_INDEX, S } from '../../core/stats';
import type { World } from '../../core/world';
import type { PlayerState } from '../../players/player';
import { POISON, delayed, param, shadow, withTag } from './common';

export const AMBUSH_BUFF = 'sc_hinterhalt';
export const VANISH_BUFF = 'sc_verschwinden';
export const COAT_BUFF = 'sc_giftklingen';
const KNIVES = 'sc_klingenfaecher';
const NO_STATS: readonly StatMod[] = [];
const NO_TAGS: readonly string[] = [];
/** Window in which repeated hits of one activation on the same target do not coat again. */
const COAT_ICD = 0.2;

/** Prepare an ambush for `sc_dash.params.ambushWindow` seconds. */
export function readyAmbush(p: PlayerState): void {
  const dash = p.build.ability('sc_dash');
  addBuff(p.actor, AMBUSH_BUFF, 'Hinterhalt', 'stealth:shadow', NO_STATS, dash ? param(dash, 'ambushWindow', 3) : 3, 1);
}
registerEffectScript('sc_hinterhalt', (c) => {
  if (c.src && c.src.player) readyAmbush(c.src.player);
});

function coat(w: World, p: PlayerState, tgt: Actor, hf: number): void {
  const a = p.actor;
  if (!tgt.alive || !findBuff(a, COAT_BUFF)) return;
  const st = shadow(w, p);
  for (let i = 0; i < st.coatId.length; i++) if (st.coatId[i] === tgt.id && w.time - st.coatT[i] < COAT_ICD) return;
  st.coatId[st.coatAt] = tgt.id;
  st.coatT[st.coatAt] = w.time;
  st.coatAt = (st.coatAt + 1) % st.coatId.length;
  const ab = p.build.ability('sc_giftklingen');
  if (!ab) return;
  const stacks = param(ab, (hf & HF.Basic) !== 0 ? 'stacksPerHit' : 'skillStacks', 1);
  dealDamage(w, a, tgt, a.stats[S.weaponDamage] * param(ab, 'bonusCoeff', 0.15), DTYPE_INDEX.poison, HF.Proc | HF.NoCrit | HF.NoLifesteal, ab.id, ab.tags);
  if (tgt.alive && stacks > 0) applyStatus(w, tgt, POISON, stacks, 0, a);
}

registerHitHook({
  flag: 'sc_ambush',
  before(w, p, tgt, hf, abilityId, m) {
    const st = shadow(w, p);
    if ((hf & HF.Proc) === 0 && abilityId === KNIVES) {
      if (st.volley.includes(tgt.id)) m.mul *= param(p.build.ability(KNIVES)!, 'multiHitMul', 1);
      else st.volley.push(tgt.id);
    }
    if ((hf & HF.Proc) !== 0 || delayed.on) {
      m.keepStealth = true;
      return;
    }
    // the flag alone is not enough: a scene reset drops the cast without calling the script's `end`
    const dancing = st.dancing && p.cast.ab !== null && p.cast.ab.id === 'sc_todestanz';
    if (dancing) m.keepStealth = true;
    if (st.ambushTick !== w.tick || st.ambushAbility !== abilityId) {
      const a = p.actor;
      const hidden = !dancing && (a.cc & CC.Stealth) !== 0;
      const ready = removeBuff(a, AMBUSH_BUFF);
      if (hidden) removeBuff(a, VANISH_BUFF);
      if (!hidden && !ready) return;
      st.ambushTick = w.tick;
      st.ambushAbility = abilityId;
    }
    const dash = p.build.ability('sc_dash');
    m.mul *= 1 + (dash ? param(dash, 'ambushBonus', 0.2) : 0.2);
    m.forceCrit = true;
    m.tags = withTag(m.tags ?? NO_TAGS, 'ambush');
  },
  after(w, p, tgt, hf) {
    coat(w, p, tgt, hf);
  },
});

registerKnownFlags({
  sc_ambush: '[sim] Hinterhalt: buff sc_hinterhalt / stealth makes the next direct hit an ambush (scripts/schatten/ambush)',
});
