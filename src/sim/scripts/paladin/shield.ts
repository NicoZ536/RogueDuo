/**
 * Heiliger Schild: a shield on both players that bursts when damage uses it up.
 * Forms: spiegel (reflects shots, burns melee attackers), aegis (partner damage goes to the paladin's shield),
 * zornesschild (press again to detonate). The reactive parts are called by the class guard (guard.ts).
 */
import { DB } from '../../../data/registry';
import { registerAbilityScript } from '../../abilities/registry';
import { spawnProjectile } from '../../abilities/projectiles';
import { addShield, dealDamage } from '../../combat/damage';
import { HF, registerAbilityFlags } from '../../combat/flags';
import { reportBrokenShields } from '../../combat/guards';
import type { Actor } from '../../core/entities';
import { DTYPE_INDEX, S } from '../../core/stats';
import type { World } from '../../core/world';
import type { PlayerState } from '../../players/player';
import { ID, SHIELD, burst, dist2, drainShield, link, partnerUp, sfx, shieldOf, stateOf, variant } from './state';

const HOLY = DTYPE_INDEX.holy;
/** Zornesschild: earliest detonation after the cast, cap of the shield damage in attack damage. */
const DETONATE_AFTER = 0.3;
const DETONATE_CAP = 3;
/** Spiegelschild: seconds between two burns of the same melee attacker. */
const THORN_ICD = 0.3;
const TAGS: readonly string[] = ['holy', 'shield', 'spell'];

/** Does `holder` carry the paladin's holy shield? */
const holds = (p: PlayerState, holder: Actor): boolean => shieldOf(holder, SHIELD.holy, p.index) !== null;

registerAbilityScript(ID.schild, {
  fire(c) {
    const a = c.actor;
    const w = c.w;
    const p = c.player;
    if (!p) return;
    const amount = a.maxHp * c.p('shieldPct', 0.16) * c.scale;
    const dur = c.dur(c.p('duration', 6));
    const mirror = c.flag('spiegel');
    const fx = mirror ? 'shield_holy_mirror' : (c.ab.def.vfx?.cast ?? 'shield_holy');
    addShield(w, a, a, amount, dur, SHIELD.holy, 0, true);
    w.vfx(fx, a.x, a.y, undefined, undefined, a.id);
    const o = partnerUp(w, p);
    const range = c.p('partnerRange', 8);
    if (o && dist2(a, o.actor) <= range * range) {
      addShield(w, a, o.actor, amount * c.p('partnerPct', 0.7), dur, SHIELD.holy, 0, true);
      w.vfx(fx, o.actor.x, o.actor.y, undefined, undefined, o.actor.id);
      if (c.flag('aegis')) link(w, 'chain_holy', a.x, a.y, o.actor.x, o.actor.y, 0.5);
    }
    stateOf(p).shieldAt = w.time;
  },
  recastReady(w, p) {
    if (!variant(p, ID.schild, 'zornesschild') || w.time - stateOf(p).shieldAt < DETONATE_AFTER) return false;
    return holds(p, p.actor);
  },
  recast(w, p) {
    detonate(w, p, p.actor);
    const o = partnerUp(w, p);
    if (o) detonate(w, p, o.actor);
  },
});
registerAbilityFlags(ID.schild, {
  spiegel: 'reflects single shots at the shooter (reflectCoeff) and burns melee attackers (thornsCoeff) while the shield holds',
  aegis: 'redirectPct of the partner damage is taken by the paladin shield while both shields hold',
  zornesschild: 'pressing the slot again detonates the shields (burst + detonateShieldDmg of the remaining shield)',
});

/** The shield on `holder` was used up by damage. */
export function holyShieldBurst(w: World, p: PlayerState, holder: Actor): void {
  const ab = p.build.ability(ID.schild);
  if (!ab) return;
  const r = ab.params.burstRadius ?? 3;
  const x = holder.x;
  const y = holder.y;
  w.vfx('burst_holy', x, y, 0, r);
  sfx(w, ab.def.audio?.impact, x, y);
  burst(w, p, ID.schild, x, y, r, ab.params.burstCoeff ?? 0.9);
}

function detonate(w: World, p: PlayerState, holder: Actor): void {
  const sh = shieldOf(holder, SHIELD.holy, p.index);
  const ab = p.build.ability(ID.schild);
  if (!sh || !ab) return;
  const wd = p.actor.stats[S.weaponDamage];
  const extra = Math.min(sh.amount * (ab.params.detonateShieldDmg ?? 0), wd * DETONATE_CAP);
  drainShield(holder, sh, sh.amount);
  sh.broke = false; // detonated on purpose: not a break
  sh.key = '';
  const r = ab.params.burstRadius ?? 3;
  w.vfx('explosion_holy', holder.x, holder.y, 0, r);
  sfx(w, 'sfx_holy_shield_detonate', holder.x, holder.y);
  burst(w, p, ID.schild, holder.x, holder.y, r, (ab.params.burstCoeff ?? 0.9) + (wd > 0 ? extra / wd : 0));
}

/** Spiegelschild vs. a shot: true = negated and thrown back. */
export function mirrorShot(w: World, p: PlayerState, victim: Actor, src: Actor | null, hf: number): boolean {
  if ((hf & (HF.Ranged | HF.Aoe | HF.Zone)) !== HF.Ranged) return false;
  const ab = variant(p, ID.schild, 'spiegel');
  if (!ab || !holds(p, victim)) return false;
  w.vfx('hit_holy', victim.x, victim.y, undefined, undefined, victim.id);
  sfx(w, 'sfx_holy_shield_reflect', victim.x, victim.y);
  if (!w.eventsSaturated) w.emit({ t: 'miss', target: victim.id, x: victim.x, y: victim.y, reason: 'block' });
  const def = DB.projectiles.find('pa_lichtfunke');
  if (src && src.alive && def) {
    const s = spawnProjectile(w, def, p.actor, victim.x, victim.y, Math.atan2(src.y - victim.y, src.x - victim.x), p.actor.stats[S.weaponDamage] * (ab.params.reflectCoeff ?? 1), 'holy');
    s.homeId = src.id;
    s.homing = 14;
    s.hf = HF.Ranged | HF.Skill | HF.Proc;
    s.abilityId = ID.schild;
    s.tags = TAGS;
  }
  return true;
}

/** Spiegelschild vs. a melee attacker of `victim`. */
export function mirrorBurn(w: World, p: PlayerState, victim: Actor, src: Actor, hf: number): void {
  if ((hf & HF.Melee) === 0 || (hf & (HF.Dot | HF.Thorns)) !== 0 || src.team === victim.team) return;
  const ab = variant(p, ID.schild, 'spiegel');
  if (!ab || !holds(p, victim)) return;
  const st = stateOf(p);
  let slot = -1;
  for (let i = 0; i < st.thornId.length; i++) if (st.thornId[i] === src.id) slot = i;
  if (slot >= 0 && w.time - st.thornT[slot] < THORN_ICD) return;
  if (slot < 0) {
    slot = st.thornI;
    st.thornI = (st.thornI + 1) % st.thornId.length;
  }
  st.thornId[slot] = src.id;
  st.thornT[slot] = w.time;
  dealDamage(w, p.actor, src, p.actor.stats[S.weaponDamage] * (ab.params.thornsCoeff ?? 0.35), HOLY, HF.Thorns | HF.Skill | HF.Proc | HF.NoCrit | HF.NoLifesteal | HF.Unavoidable, ID.schild, TAGS);
  w.vfx('hit_holy', src.x, src.y);
}

/** Geteilte Ägis: moves a share of the partner's damage to the paladin's holy shield (never to hp). */
export function aegisShare(w: World, p: PlayerState, victim: Actor, amount: number): number {
  const ab = variant(p, ID.schild, 'aegis');
  if (!ab || victim === p.actor || !p.up || !holds(p, victim)) return amount;
  const own = shieldOf(p.actor, SHIELD.holy, p.index);
  if (!own) return amount;
  const taken = drainShield(p.actor, own, amount * (ab.params.redirectPct ?? 0.3));
  stateOf(p).log(w.time, taken);
  if (own.broke) reportBrokenShields(w, p.actor);
  return amount - taken;
}

/** Visible link while a shared shield holds. */
export function aegisLink(w: World, p: PlayerState): void {
  const st = stateOf(p);
  if (w.time < st.linkFxAt || !variant(p, ID.schild, 'aegis')) return;
  const o = partnerUp(w, p);
  if (!o || !holds(p, p.actor) || !holds(p, o.actor)) return;
  st.linkFxAt = w.time + 0.5;
  link(w, 'chain_holy', p.actor.x, p.actor.y, o.actor.x, o.actor.y, 0.5);
}

