/**
 * Lichtwächter: guardian of light with three forms.
 *   default     taunts, fights near the paladin, shields both players every pulseInterval seconds
 *   banner      untargetable standard: no attacks, damage reduction and healing around it, plus the shield pulses
 *   racheengel  accompanies the partner (alone: the paladin), takes a share of the ward's damage, hits harder
 */
import type { StatMod, SummonDef } from '../../../data/types';
import { ANIM_IDS } from '../../../data/types';
import { DB } from '../../../data/registry';
import { hitCircle } from '../../abilities/prims';
import { registerAbilityScript } from '../../abilities/registry';
import { expireSummon, notifySummoned, registerSummonBrain, spawnSummon } from '../../abilities/summons';
import type { ResolvedAbility } from '../../build/ability';
import { addBuff } from '../../combat/buffs';
import { addShield, dealDamage, healActor } from '../../combat/damage';
import { HF, hitFlagsOf, registerAbilityFlags } from '../../combat/flags';
import { moveActor, separate, teleportActor } from '../../core/collision';
import { CC_NO_MOVE, type Actor } from '../../core/entities';
import { DTYPE_INDEX, S } from '../../core/stats';
import type { World } from '../../core/world';
import type { PlayerState } from '../../players/player';
import { ID, SHIELD, dist2, dropList, foesIn, grabList, link, partnerUp, stateOf, variant } from './state';

const DEF = 'summon_lichtwaechter';
const HOLY = DTYPE_INDEX.holy;
const ANIM_ATTACK = ANIM_IDS.indexOf('attack1');
const FOLLOW = 10;
const LEASH = 18;
const SIGHT = 12;
/** Racheengel: distance kept to the ward, radius in which it fights for them. */
const WARD_NEAR = 2.5;
const WARD_FIGHT = 5;
const BANNER: readonly StatMod[] = [{ stat: 'damageTaken', op: 'more', value: -1 }];

/** Timers of one guardian (kept per pooled actor, reset on spawn). */
class GuardRt {
  pulseT = 0;
  auraT = 0;
  linkAt = 0;
}
const runtimes = new WeakMap<Actor, GuardRt>();
function rtOf(a: Actor): GuardRt {
  let r = runtimes.get(a);
  if (!r) {
    r = new GuardRt();
    runtimes.set(a, r);
  }
  return r;
}

registerAbilityScript(ID.waechter, {
  fire(c) {
    const w = c.w;
    const def = DB.summons.find(DEF);
    const p = c.player;
    if (!def || !p) return;
    const m = spawnSummon(w, def, c.actor, c.tx, c.ty, c.p('duration', 14));
    const rt = rtOf(m);
    rt.pulseT = c.p('pulseInterval', 3);
    rt.auraT = 0;
    rt.linkAt = 0;
    stateOf(p).guardId = m.id;
    if (c.flag('banner')) {
      m.targetable = false;
      m.baseSpeed = 0;
      m.kbFactor = 0;
      m.taunt = 0;
    } else if (c.flag('racheengel')) {
      m.taunt = 0;
      m.dmgCoeffMul *= 1 + c.p('guardDamageBonus', 0.4);
    }
    const r = c.area(c.p('spawnRadius', 3));
    hitCircle(c, m.x, m.y, r, c.p('spawnCoeff', 1));
    w.vfx(c.ab.def.vfx?.impact ?? 'spawn_holy', m.x, m.y, 0, r);
    w.vfx(c.ab.def.vfx?.cast ?? 'cast_holy', c.actor.x, c.actor.y, c.dir, 1, c.actor.id);
    notifySummoned(w, c.actor, m);
  },
});
registerAbilityFlags(ID.waechter, {
  banner: 'untargetable standard: allies within pulseRadius take bannerDr less damage and heal bannerHealPct per second',
  racheengel: 'accompanies the partner (alone: the paladin), takes redirectPct of their damage, + guardDamageBonus damage',
});

function shieldPulse(w: World, a: Actor, p: PlayerState, ab: ResolvedAbility): void {
  const r = (ab.params.pulseRadius ?? 5) * (1 + p.actor.stats[S.areaSize]);
  const pct = ab.params.guardShieldPct ?? 0.05;
  const amount = p.actor.maxHp * pct;
  let any = false;
  for (let i = 0; i < 2; i++) {
    const o = w.players[i];
    if (!o || !o.up || dist2(o.actor, a) > r * r) continue;
    any = true;
    addShield(w, p.actor, o.actor, amount, ab.params.guardShieldDuration ?? 4, SHIELD.guardian, amount * 2);
    w.vfx('shield_holy_small', o.actor.x, o.actor.y, undefined, undefined, o.actor.id);
  }
  if (any) w.vfx('nova_holy_small', a.x, a.y, 0, r, a.id);
}

function bannerAura(w: World, a: Actor, p: PlayerState, ab: ResolvedAbility): void {
  const r = (ab.params.pulseRadius ?? 5) * (1 + p.actor.stats[S.areaSize]);
  for (let i = 0; i < 2; i++) {
    const o = w.players[i];
    if (!o || !o.up || dist2(o.actor, a) > r * r) continue;
    addBuff(o.actor, 'pa_banner', 'Banner des Lichts', 'banner:holy', BANNER, 1.5, 1, ab.params.bannerDr ?? 0.1);
    healActor(w, p.actor, o.actor, o.actor.maxHp * (ab.params.bannerHealPct ?? 0.015), false, true);
  }
}

function strikeAt(w: World, a: Actor, def: SummonDef, t: Actor): void {
  const r = def.attack.radius ?? 2;
  const amount = a.stats[S.weaponDamage] * def.damageCoeff * a.dmgCoeffMul;
  const list = grabList();
  const n = foesIn(w, t.x, t.y, r, list);
  for (let i = 0; i < n; i++) dealDamage(w, a, list[i], amount, HOLY, hitFlagsOf(def.tags) | HF.Melee | HF.Aoe | HF.Proc, def.id, def.tags);
  dropList();
  w.vfx('slash_holy_wide', a.x, a.y, a.facing, r, a.id);
}

function walk(w: World, a: Actor, x: number, y: number, dt: number, stop: number): void {
  const dx = x - a.x;
  const dy = y - a.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d <= stop || d < 1e-4 || (a.cc & CC_NO_MOVE) !== 0) return;
  const step = Math.min(a.baseSpeed * (1 + a.stats[S.moveSpeed]) * dt, d - stop);
  moveActor(w, a, (dx / d) * step, (dy / d) * step);
  a.facing = Math.atan2(dy, dx);
}

/** Who the Racheengel protects. */
function wardOf(w: World, p: PlayerState): Actor {
  return partnerUp(w, p)?.actor ?? p.actor;
}

registerSummonBrain(DEF, (w, a, def, owner, dt) => {
  const p = owner.player;
  const ab = p ? p.build.ability(ID.waechter) : null;
  if (!p || !ab) return;
  const rt = rtOf(a);
  if (p.up) {
    rt.pulseT -= dt;
    if (rt.pulseT <= 0) {
      rt.pulseT += Math.max(0.5, ab.params.pulseInterval ?? 3);
      shieldPulse(w, a, p, ab);
    }
  }
  if (!a.targetable) {
    // Banner: stands, heals and protects; leaves without the farewell nova
    rt.auraT -= dt;
    if (rt.auraT <= 0) {
      rt.auraT += 1;
      bannerAura(w, a, p, ab);
    }
    if (a.life <= dt * 1.5) {
      w.vfx('death_holy', a.x, a.y);
      expireSummon(w, a);
    }
    return;
  }
  const angel = ab.flags.has('racheengel');
  const anchor = angel ? wardOf(w, p) : owner;
  if (a.atkCd > 0) a.atkCd -= dt;
  if (a.atkT > 0) {
    a.atkT -= dt;
    if (a.atkT <= 0) {
      const t = w.getAlive(a.atkTargetId);
      if (t && t.targetable) strikeAt(w, a, def, t);
      a.atkCd = def.attack.cooldown;
    }
    return;
  }
  const ad2 = dist2(a, anchor);
  if (ad2 > LEASH * LEASH) {
    teleportActor(w, a, anchor.x - Math.cos(anchor.facing) * 1.2, anchor.y - Math.sin(anchor.facing) * 1.2);
    return;
  }
  // target: nearest enemy; the angel only fights around its ward and prefers whoever hurt them
  let t = w.getAlive(a.atkTargetId);
  if (t && (!t.targetable || t.team === a.team)) t = null;
  if (angel) {
    const foe = w.getAlive(stateOf(p).wardFoe);
    if (foe && foe.targetable && dist2(foe, anchor) <= WARD_FIGHT * WARD_FIGHT) t = foe;
    else if (!t || dist2(t, anchor) > WARD_FIGHT * WARD_FIGHT || (w.tick + a.id) % 15 === 0) t = w.nearestTarget(anchor.x, anchor.y, WARD_FIGHT, 1);
  } else if (!t || (w.tick + a.id) % 15 === 0) t = w.nearestTarget(a.x, a.y, SIGHT, 1) ?? t;
  if (!angel && ad2 > FOLLOW * FOLLOW) t = null; // the paladin moved on
  a.atkTargetId = t ? t.id : 0;
  if (!t) {
    walk(w, a, anchor.x, anchor.y, dt, angel ? 1.4 : 2.2);
    separate(w, a, dt);
    return;
  }
  const reach = def.attack.range + a.radius + t.radius;
  if (angel && ad2 > (WARD_FIGHT + WARD_NEAR) * (WARD_FIGHT + WARD_NEAR)) walk(w, a, anchor.x, anchor.y, dt, WARD_NEAR);
  else if (dist2(a, t) > reach * reach) walk(w, a, t.x, t.y, dt, reach * 0.9);
  else {
    a.facing = Math.atan2(t.y - a.y, t.x - a.x);
    if (a.atkCd <= 0) {
      a.atkT = def.attack.windup;
      a.anim = ANIM_ATTACK;
      a.animSeq = (a.animSeq + 1) & 0xffff;
      a.animDur = a.animT = def.attack.windup + 0.25;
    }
  }
  separate(w, a, dt);
});

/** Racheengel: part of the ward's damage hits the guardian's hp instead. */
export function angelShare(w: World, p: PlayerState, victim: Actor, src: Actor | null, amount: number): number {
  const st = stateOf(p);
  if (st.guardId === 0) return amount;
  const ab = variant(p, ID.waechter, 'racheengel');
  if (!ab || victim !== wardOf(w, p)) return amount;
  const g = w.getAlive(st.guardId);
  if (!g || g.summonDef === null || g.summonDef.id !== DEF) {
    st.guardId = 0;
    return amount;
  }
  if (src && src.team !== g.team) st.wardFoe = src.id;
  const share = amount * (ab.params.redirectPct ?? 0.25);
  const rt = rtOf(g);
  if (w.time >= rt.linkAt) {
    rt.linkAt = w.time + 0.4;
    link(w, 'chain_holy', g.x, g.y, victim.x, victim.y);
  }
  dealDamage(w, null, g, share, HOLY, HF.True | HF.Proc | HF.NoCrit | HF.NoReact | HF.Unavoidable | HF.Dot, null, null);
  return amount - share;
}
