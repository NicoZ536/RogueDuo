/**
 * Class guard of the paladin: per-tick step, reactive defence (parry, mirror shield, redirected damage, Letzter Eid),
 * shield rules (Unzerbrechlich, Fleischgewordener Zorn), and the bundle flags that change what a cast costs.
 */
import type { StatMod } from '../../../data/types';
import { Slot } from '../../api';
import { addBuff, findBuff } from '../../combat/buffs';
import { addShield, lastHeal } from '../../combat/damage';
import { HF, registerKnownFlags } from '../../combat/flags';
import { registerClassGuard } from '../../combat/guards';
import { registerCastTermsHook, registerHealHook } from '../../combat/hooks';
import { redirectDamage } from '../../coop/pact';
import { S } from '../../core/stats';
import { angelShare } from './guardian';
import { domeStep } from './protection';
import { parry } from './retribution';
import { aegisLink, aegisShare, holyShieldBurst, mirrorBurn, mirrorShot } from './shield';
import { ID, PaState, SHIELD, dist2, healNesting, link, payLife, sfx, stateOf, variant } from './state';
import { auraCounter, auraStep, dropAura, dropStorm, endLeap, leapStep, stormStep } from './wrath';

/** Taunt weight of Herausforderung: library enemies divide their distance score by 1 + 2 × taunt → doubled threat. */
const THREAT = 0.5;
// Schutzgelübde
const LINK_RANGE = 6;
const LINK_SHARE = 0.15;
// Letzter Eid
const OATH_INVULN = 2;
// Pfad der Gnade
const OVERHEAL_TIME = 6;
const OVERHEAL_CAP = 0.1;
// Unzerbrechlich
const LASTING = 1e9;
const LASTING_CAP = 0.4;
// Fleischgewordener Zorn
const WRATH_BUFF = 'pa_zorn';
const WRATH_TIME = 8;
const WRATH_CAP = 0.4;
const WRATH: readonly StatMod[] = [{ stat: 'power', op: 'add', value: 1 }];
// Opfergabe, Sonnenkern
const LIFE_PER_FAITH = 0.004;
const LIFE_PER_CAST = 0.06;

registerClassGuard({
  classId: 'paladin',

  applied(_w, p) {
    p.resourceAlways = p.build.hasFlag('pa_fervor_always');
    p.actor.taunt = p.build.hasFlag('pa_threat_up') ? THREAT : 0;
  },

  reset(_w, p) {
    const st = stateOf(p);
    endLeap(p);
    dropAura(p);
    dropStorm(p);
    st.clear();
  },

  step(w, p, dt) {
    healNesting();
    const st = stateOf(p);
    st.now = w.time;
    domeStep(w, p);
    if (!p.up) {
      if (st.auraUntil >= 0) dropAura(p);
      if (st.stormUntil >= 0) dropStorm(p);
      if (st.leapUntil >= 0) endLeap(p);
      st.parryUntil = -1;
      return;
    }
    leapStep(w, p, dt);
    auraStep(w, p);
    stormStep(w, p, dt);
    aegisLink(w, p);
  },

  blocks(p, slot) {
    return slot !== Slot.Dash && stateOf(p).stormUntil >= 0;
  },
  slotActive(p, slot) {
    const ab = p.slots[slot].ab;
    if (!ab) return false;
    const st = stateOf(p);
    return (ab.id === ID.aura && st.auraUntil >= 0) || (ab.id === ID.sturm && st.stormUntil >= 0);
  },

  negate(w, p, victim, src, base, hf, abilityId) {
    if (victim === p.actor && parry(w, p, src, base, hf, abilityId)) return true;
    return mirrorShot(w, p, victim, src, hf);
  },

  redirect(w, p, victim, src, amount, hf) {
    if (src) mirrorBurn(w, p, victim, src, hf);
    amount = aegisShare(w, p, victim, amount);
    const a = p.actor;
    if (victim !== a && p.up && amount > 0 && p.build.hasFlag('pa_guard_link') && dist2(a, victim) <= LINK_RANGE * LINK_RANGE) {
      const share = amount * LINK_SHARE;
      amount -= share;
      const own = share * Math.max(0.05, (1 + a.statAdd[S.damageTaken]) * a.statMul[S.damageTaken]);
      const st = stateOf(p);
      st.log(w.time, own);
      redirectDamage(w, a, own, src);
      if (w.time >= st.linkFxAt) {
        st.linkFxAt = w.time + 0.5;
        link(w, 'chain_holy', a.x, a.y, victim.x, victim.y, 0.4);
      }
    }
    return angelShare(w, p, victim, src, amount);
  },

  taken(w, p, src, amount, _hpDamage, hf) {
    const st = stateOf(p);
    st.log(w.time, amount);
    if ((hf & (HF.Dot | HF.Thorns)) !== 0) return;
    st.lastHitT = w.time;
    auraCounter(w, p, src);
  },

  lethal(w, p) {
    const st = stateOf(p);
    if (st.oathUsed || !p.build.hasFlag('pa_cheat_death')) return false;
    st.oathUsed = true;
    const a = p.actor;
    a.hp = 1;
    if (a.invulnT < OATH_INVULN) a.invulnT = OATH_INVULN;
    p.resource = 0;
    p.hudRev++;
    w.vfx('shield_holy_big', a.x, a.y, undefined, undefined, a.id);
    sfx(w, 'sfx_last_oath', a.x, a.y);
    w.emit({ t: 'float', text: 'Letzter Eid', x: a.x, y: a.y, style: 'good' });
    return true;
  },

  shieldReceived(w, p, amount) {
    if (!p.build.hasFlag('pa_shield_to_wrath')) return amount;
    const a = p.actor;
    const cur = findBuff(a, WRATH_BUFF);
    const total = Math.min(WRATH_CAP, (cur ? cur.scale : 0) + amount / a.maxHp);
    addBuff(a, WRATH_BUFF, 'Zorn', 'rage:fire', WRATH, WRATH_TIME, 1, total);
    w.vfx('burst_holy_small', a.x, a.y, undefined, undefined, a.id);
    return 0;
  },
  shieldGiven(_w, p, tgt, req) {
    if (!p.build.hasFlag('pa_shields_persist')) return;
    req.duration = LASTING;
    if (req.key === '') req.key = SHIELD.lasting;
    // all shields of this paladin on the bearer together
    let others = 0;
    for (let i = 0; i < tgt.shields.length; i++) {
      const s = tgt.shields[i];
      if (s.amount > 0 && s.by === p.index && s.key !== req.key) others += s.amount;
    }
    const room = tgt.maxHp * LASTING_CAP - others;
    if (room <= 0) req.amount = 0;
    else req.cap = req.cap > 0 ? Math.min(req.cap, room) : room;
  },
  shieldBroken(w, p, holder, key) {
    if (key === SHIELD.holy) holyShieldBurst(w, p, holder);
  },
});

// ── heals ────────────────────────────────────────────────────────────────────
registerHealHook({
  flag: 'pa_overheal_shield',
  after(w, p, tgt, quiet) {
    if (quiet || !(lastHeal.overheal > 0)) return;
    addShield(w, p.actor, tgt, lastHeal.overheal, OVERHEAL_TIME, SHIELD.overheal, tgt.maxHp * OVERHEAL_CAP);
  },
});

// ── cast costs (registration order matters: free leap → life instead of faith → missing faith) ───────────────
registerCastTermsHook({
  flag: '',
  apply(p, ab, terms) {
    if (ab.id !== ID.hammer || !(terms.cost > 0) || !(p.guardState instanceof PaState)) return false;
    if (p.guardState.freeLeapUntil <= p.guardState.now || !variant(p, ID.hammer, 'zwilling')) return false;
    terms.cost = 0;
    return true;
  },
  commit(_w, p) {
    stateOf(p).leapFree = true;
  },
});
registerCastTermsHook({
  flag: 'pa_sonnenkern',
  apply(_p, ab, terms) {
    if (ab.def.slot !== 'skill' || !(terms.cost > 0) || !ab.tags.includes('holy')) return false;
    terms.cost = 0;
    return true;
  },
  commit(w, p) {
    payLife(w, p, LIFE_PER_CAST);
  },
});
registerCastTermsHook({
  flag: 'pa_overdraw',
  apply(p, ab, terms) {
    if (ab.def.slot !== 'skill' || !(terms.cost > p.resource) || !(p.guardState instanceof PaState)) return false;
    p.guardState.missing = terms.cost - p.resource;
    terms.cost = p.resource;
    return true;
  },
  commit(w, p) {
    payLife(w, p, stateOf(p).missing * LIFE_PER_FAITH);
  },
});

registerKnownFlags({
  pa_fervor_always: '[sim+ui] every resourceAbove condition of this player counts as met (PlayerState.resourceAlways)',
  pa_overdraw: '[sim] skills can be cast without enough faith: 0.4 % max hp per missing point (scripts/paladin/guard)',
  pa_cheat_death: '[sim] once per room a lethal hit leaves 1 hp, 2 s invulnerable, faith drops to 0 (scripts/paladin/guard)',
  pa_overheal_shield: '[sim] overheal of own abilities becomes a shield, 6 s, at most 10 % max hp (scripts/paladin/guard)',
  pa_sonnenkern: '[sim] holy skills cost 6 % max hp instead of faith (scripts/paladin/guard)',
  pa_guard_link: '[sim] 15 % of the damage of a partner within 6 m is redirected to the paladin (scripts/paladin/guard)',
  pa_threat_up: '[sim] enemies prefer the paladin: doubled threat (Actor.taunt)',
  pa_shields_persist: '[sim] shields granted by the paladin never expire, together at most 40 % max hp per bearer (scripts/paladin/guard)',
  pa_shield_to_wrath: '[sim] shields the paladin would receive become damage: +1 % per 1 % max hp, at most +40 %, 8 s (scripts/paladin/guard)',
});
