/**
 * Damage pipeline (GAME_DESIGN §1), healing, shields and death handling.
 *
 *   base (= attack damage × coeff, computed by the caller)
 *   × (1 + power + Σ matching dmg_* bonuses) × Π more          [source; tag based via hit flags]
 *   × crit (1.5 + critDamage)                                   [direct hits only]
 *   × status interaction multipliers                            [target statuses vs. incoming hit]
 *   × armor 100/(100+armor) for physical, × (1 − resistance)    [target; resistances capped at 75 %]
 *   × damageTaken                                               [target]
 *   → shields absorb first → hp
 * Direct hits can be dodged, blocked by 'barrier' stacks or miss when the attacker is blinded.
 * After the hit: lifesteal, thorns, resources / ultimate charge, triggers, status interactions, synergies, death.
 *
 * Shared-flag hooks (coop/pact): damage share before shields, cheat death / life pledge at lethal hits, double
 * retaliation, sync kill, shared healing, potion refill on elite kills. Binding trigger rules implemented here:
 *  - onDamaged = direct hit that cost hp; onBlock = direct hit fully absorbed (barrier stack or shields). Exclusive.
 *  - onHit / onBasicHit / onSkillHit / onCrit: direct, non-proc hits of the player actor only (summons only with
 *    the bundle flag `minions_inherit_onhit`, and then only onHit / onCrit).
 *  - onKill / onEliteKill carry the ability id / tags / damage type of the killing hit.
 *  - Resource per hit (ResourceDef.onBasicHit, stat resourceOnHit): once per ability and sim tick, not per enemy.
 */
import { DB } from '../../data/registry';
import { isBossDef } from '../../data/registry';
import { DAMAGE_TYPES, STATUS_IDS, type DamageType } from '../../shared/ids';
import { EntKind } from '../api';
import { ANIM_IDS, type BossDef, type EnemyDef } from '../../data/types';
import { BLIND_SIGHT, CC, TEAM_ENEMY, type Actor, type PropEnt } from '../core/entities';
import { S, S_DMG0, S_RES0 } from '../core/stats';
import type { World } from '../core/world';
import type { PlayerState } from '../players/player';
import { HF } from './flags';
import { STAGGER_DAMAGE_MUL, deathThrow, guardUp, hitInfo, noteKill, onDirectHit } from './impact';
import { hitHooksAfter, hitHooksBefore, hitMods, notifyDamageWatchers } from './hitHooks';
import { effectOrigin, runEffects } from './effects';
import { hitNegated, redirected, reportBrokenShields, type ShieldRequest } from './guards';
import { damageAfterHooks, healScale, runHealHooks, runPreDeathHooks } from './hooks';
import { applyStatus, clearStatuses, consumeStack, hitInteractions, interactionReady, refreshStats, removeStatus, type InteractionInfo } from './status';
import { TE, fireTriggers } from './triggers';
import { synergyOnHit } from '../coop/synergy';
import { LAST_STAND_DAMAGE_MUL, lastStandKill, playerDowned } from '../coop/revive';
import { eliteKilled, lethalSave, noteRetaliation, shareDamage, shareHeal, syncHit, takeRetaliation } from '../coop/pact';
import { soulEnergyOnKill } from '../coop/soul';
import { aiOnDamaged } from '../enemies/ai';
import { enemyDmgLevelMul } from '../enemies/scaling';

const PHYS = DAMAGE_TYPES.indexOf('physical');
const BARRIER_IDX = STATUS_IDS.indexOf('barrier');
const BARRIER_BIT = 1 << BARRIER_IDX;
const STEALTH_IDX = STATUS_IDS.indexOf('stealth');
const ANIM_DEATH = ANIM_IDS.indexOf('death');
const ANIM_HIT = ANIM_IDS.indexOf('hit');
const ROOT_IDX = STATUS_IDS.indexOf('root');
/** `minions_root_on_hit`: chance per direct summon hit. */
export const MINION_ROOT_CHANCE = 0.2;
/** Zone-tick heals fire onHeal at most once per healed target (and healing player) in this many seconds. */
export const ZONE_HEAL_TRIGGER_INTERVAL = 1;
/** Attack damage assumed for `coeff` in PropDef.destructible.onDestroy effects (× enemy level scaling). */
export const PROP_HIT = 10;

/** Optional extras for the next dealDamage call (consumed and reset at entry — re-entrancy safe). */
export const hitOpt = {
  critBonus: 0,
  critDmgBonus: 0,
  armorPen: 0,
  /** Weight class of the hit (combat/weight), -1 = derive from the ability. */
  weight: -1,
  /** Direction of the blow (any length); 0,0 = from the source to the target. */
  dirX: 0,
  dirY: 0,
  /** Extra base damage that ignores the attacker's bonuses (shares of the target's max hp); needs base > 0. */
  flat: 0,
};
/** Source whose stealth-opening hit is being resolved: hits triggered by it are neither openers nor free crits. */
let stealthHitter: Actor | null = null;

/** Charge per second that hits can grant at most: a full bar takes about 50 s of steady fighting. */
const ULT_RATE = 2;
/** Unused charge room that may pile up between hits (points). */
const ULT_ROOM_MAX = 8;
/**
 * Ultimate charge of a hit dealt: 0.8 per weapon-damage worth (at most three), limited per second so that
 * many targets or fast multi-hits do not fill the bar several times faster than a single duel.
 */
function chargeUltimate(w: World, sp: PlayerState, weight: number, bonus: number): void {
  const dt = w.time - sp.ultRoomT;
  sp.ultRoomT = w.time;
  if (dt > 0) sp.ultRoom = Math.min(ULT_ROOM_MAX, sp.ultRoom + dt * ULT_RATE);
  let g = (weight > 3 ? 3 : weight) * 0.8;
  if (g > sp.ultRoom) g = sp.ultRoom;
  sp.ultRoom -= g;
  sp.ultCharge = Math.min(100, sp.ultCharge + g * (1 + bonus));
}
/**
 * Result details of the most recent dealDamage call (hits it triggered never leak in: every call writes its own values
 * again at the end). `avoided` = dodged, missed, parried, blocked by a barrier stack or immune: nothing of the hit lands
 * (statuses, knockback, on-hit effects — see combat/hits.landHit). A hit swallowed by shields is not avoided.
 */
export const lastHit = { crit: false, killed: false, amount: 0, avoided: false, dt: 0 };
/** Result details of the most recent healActor call: scaled heal before clamping, hp actually restored, the excess. */
export const lastHeal = { raw: 0, amount: 0, overheal: 0 };
/** Context of the hit that is killing an actor right now (read by killActor for onKill conditions). */
const killCtx: { abilityId: string | null; tags: readonly string[] | null; dt: number } = { abilityId: null, tags: null, dt: -1 };

const ixStack: InteractionInfo[] = [];

function setAvoided(): void {
  lastHit.crit = false;
  lastHit.killed = false;
  lastHit.amount = 0;
  lastHit.avoided = true;
}

function miss(w: World, a: Actor, reason: 'dodge' | 'immune' | 'block'): void {
  if (!w.eventsSaturated) w.emit({ t: 'miss', target: a.id, x: a.x, y: a.y, reason });
}

/** Share of attacks a blinded attacker misses with. */
export const BLIND_MISS = 0.5;
/** Seconds between two "Verfehlt" of one attacker (an attack may hit a whole crowd). */
const BLIND_TEXT_INTERVAL = 0.5;

/** A blinded player still sees what is right in front of them: those hits land, and stepping closer is the answer. */
function seesClose(src: Actor, tgt: Actor): boolean {
  if (!src.player) return false;
  const dx = tgt.x - src.x;
  const dy = tgt.y - src.y;
  const reach = BLIND_SIGHT + tgt.radius;
  return dx * dx + dy * dy <= reach * reach;
}
/** The attacker's blindness is to blame, so this must not read like a dodge of the target. */
function blindMiss(w: World, src: Actor, tgt: Actor): void {
  if (w.eventsSaturated || (w.time >= src.blindTextT && w.time < src.blindTextT + BLIND_TEXT_INTERVAL)) return;
  src.blindTextT = w.time;
  w.emit({ t: 'float', text: 'Verfehlt', x: tgt.x, y: tgt.y, style: src.player ? 'bad' : 'info' });
  w.emit({ t: 'sfx', id: 'sfx_miss_dodge', x: tgt.x, y: tgt.y });
}

/**
 * Deal damage. `base` is the pre-bonus amount (attack damage × coeff, or a flat value), `dt` the damage type
 * index (DTYPE_INDEX), `hf` hit flags (HF). `src` may be null (hazards, orphaned DoTs): then no offensive
 * bonuses apply. Returns the damage dealt to shield + hp.
 */
export function dealDamage(
  w: World,
  src: Actor | null,
  tgt: Actor,
  base: number,
  dt: number,
  hf: number,
  abilityId: string | null,
  tags: readonly string[] | null,
): number {
  const critBonus = hitOpt.critBonus;
  const flat = hitOpt.flat;
  hitOpt.flat = 0;
  const critDmgBonus = hitOpt.critDmgBonus;
  const armorPen = hitOpt.armorPen;
  hitOpt.critBonus = 0;
  hitOpt.critDmgBonus = 0;
  hitOpt.armorPen = 0;
  const hitWeight = hitOpt.weight;
  const hitDirX = hitOpt.dirX;
  const hitDirY = hitOpt.dirY;
  hitOpt.weight = -1;
  hitOpt.dirX = 0;
  hitOpt.dirY = 0;
  lastHit.crit = false;
  lastHit.killed = false;
  lastHit.amount = 0;
  lastHit.avoided = false;
  if (!tgt.alive || tgt.downed || !(base > 0)) return 0;
  const direct = (hf & HF.Dot) === 0;
  if (tgt.invulnT > 0 || tgt.godmode || (tgt.cc & CC.Invulnerable) !== 0) {
    if (direct) miss(w, tgt, 'immune');
    lastHit.avoided = true;
    return 0;
  }
  if (tgt.statsDirty) refreshStats(tgt);
  if (src && src.statsDirty) refreshStats(src);
  const rng = w.rng.combat;
  const tp = tgt.player;

  // class guards: parries, reflecting shields (combat/guards)
  if (tp && direct && (hf & HF.Thorns) === 0 && hitNegated(w, tgt, src, base, hf, abilityId)) {
    setAvoided();
    return 0;
  }
  if (direct && (hf & HF.Unavoidable) === 0) {
    if (src && (src.cc & CC.Blind) !== 0 && !seesClose(src, tgt) && rng.next() < BLIND_MISS) {
      blindMiss(w, src, tgt);
      lastHit.avoided = true;
      return 0;
    }
    const dodge = tgt.stats[S.dodge];
    if (dodge > 0 && rng.next() < dodge) {
      miss(w, tgt, 'dodge');
      if (tp) fireTriggers(w, tp, TE.onDodge, src);
      setAvoided(); // after the triggers: a riposte is a hit of its own
      return 0;
    }
    if ((tgt.statusMask & BARRIER_BIT) !== 0) {
      consumeStack(w, tgt, BARRIER_IDX);
      miss(w, tgt, 'block');
      if (tp) fireTriggers(w, tp, TE.onBlock, src);
      setAvoided();
      return 0;
    }
  }

  // ── offence ────────────────────────────────────────────────────────────────
  let amount = base;
  let crit = false;
  let endsStealth = false;
  // procs and zone ticks neither profit from stealth nor end it (all classes)
  const opener = direct && (hf & (HF.Proc | HF.Zone)) === 0;
  if (src) {
    const A = src.statAdd;
    const M = src.statMul;
    let add = 1 + A[S.power] + A[S_DMG0 + dt];
    let mul = M[S.power] * M[S_DMG0 + dt];
    if (hf & HF.Melee) {
      add += A[S.dmgMelee];
      mul *= M[S.dmgMelee];
    }
    if (hf & HF.Ranged) {
      add += A[S.dmgRanged];
      mul *= M[S.dmgRanged];
    }
    if (hf & HF.Spell) {
      add += A[S.dmgSpell];
      mul *= M[S.dmgSpell];
    }
    if (hf & HF.Aoe) {
      add += A[S.dmgAoe];
      mul *= M[S.dmgAoe];
    }
    if (hf & HF.Basic) {
      add += A[S.dmgBasic];
      mul *= M[S.dmgBasic];
    }
    if (hf & HF.Skill) {
      add += A[S.dmgSkill];
      mul *= M[S.dmgSkill];
    }
    if (hf & HF.Ultimate) {
      add += A[S.dmgUltimate];
      mul *= M[S.dmgUltimate];
    }
    if (hf & HF.Dot) {
      add += A[S.dmgDot];
      mul *= M[S.dmgDot];
    }
    if (tgt.elite) {
      add += A[S.dmgVsElite];
      mul *= M[S.dmgVsElite];
    }
    if (tgt.boss || tgt.miniboss) {
      add += A[S.dmgVsBoss];
      mul *= M[S.dmgVsBoss];
    }
    if (tgt.debuffMask !== 0) {
      add += A[S.dmgVsStatus];
      mul *= M[S.dmgVsStatus];
    }
    if (add < 0) add = 0;
    if ((hf & HF.NoScale) === 0) amount *= add * mul;
    amount += flat;
    let forceCrit = (hf & HF.ForceCrit) !== 0;
    let keepStealth = false;
    if (direct && src.player) {
      hitHooksBefore(w, src.player, tgt, hf, abilityId, tags);
      amount *= hitMods.mul;
      if (hitMods.forceCrit) forceCrit = true;
      keepStealth = hitMods.keepStealth;
      tags = hitMods.tags;
    }
    // DoT ticks only crit for players with PlayerState.dotCrit (bundle flag `ne_dot_crit`)
    if ((hf & (HF.NoCrit | HF.Dot)) === 0 || ((hf & HF.Dot) !== 0 && src.player !== null && src.player.dotCrit)) {
      const stealth = opener && !keepStealth && (src.cc & CC.Stealth) !== 0 && stealthHitter !== src;
      if (forceCrit || stealth || rng.next() < src.stats[S.critChance] + critBonus + (tgt.ai !== null ? tgt.ai.critTaken : 0)) {
        crit = true;
        amount *= 1.5 + src.stats[S.critDamage] + critDmgBonus;
      }
    }
    // the opening hit ends stealth, but only after its own triggers ran (they may ask for selfStatus 'stealth')
    endsStealth = opener && !keepStealth && (src.cc & CC.Stealth) !== 0 && stealthHitter !== src;
    if (direct && (hf & HF.Proc) === 0) {
      const pl = src.player;
      // coop_double_retaliation: the partner was hit → this player's next direct hit on an enemy is empowered
      if (pl && pl.retaliationUntil >= 0 && tgt.team === TEAM_ENEMY && (hf & HF.Zone) === 0) amount *= takeRetaliation(w, pl);
      // coop_last_stand: basic attacks of a downed player
      if (src.downed) amount *= LAST_STAND_DAMAGE_MUL;
    }
  }

  // ── status interactions (incoming hit vs. statuses on the target) ─────────
  const ixBase = ixStack.length;
  if ((hf & HF.NoReact) === 0 && tgt.statusMask !== 0) {
    let m = tgt.statusMask;
    while (m !== 0) {
      const low = m & -m;
      const i = 31 - Math.clz32(low);
      m ^= low;
      const list = hitInteractions(i);
      for (let k = 0; k < list.length; k++) {
        const ix = list[k];
        const d = ix.def;
        if (ix.incomingDtype >= 0 && ix.incomingDtype !== dt) continue;
        if (d.minStacks && tgt.st[i].stacks < d.minStacks) continue;
        if (d.requiresCrit && !crit) continue;
        if (d.minHitPct && amount < d.minHitPct * tgt.maxHp) continue;
        if (!interactionReady(w, tgt, ix)) continue;
        if (d.damageMul !== undefined) amount *= d.damageMul;
        ixStack.push(ix);
      }
    }
  }

  // ── defence ────────────────────────────────────────────────────────────────
  if ((hf & HF.True) === 0) {
    if (dt === PHYS) {
      let armor = tgt.stats[S.armor] * (1 - armorPen);
      if (armor < -50) armor = -50;
      amount *= 100 / (100 + armor);
    }
    amount *= 1 - tgt.stats[S_RES0 + dt];
  }
  let taken = (1 + tgt.statAdd[S.damageTaken]) * tgt.statMul[S.damageTaken];
  if (taken < 0.05) taken = 0.05;
  amount *= taken;
  if (tgt.staggerT > 0 && direct) amount *= STAGGER_DAMAGE_MUL; // broken open
  // frontal guard of enemies (AiState.guardHalf / guardMul): direct hits from the front are reduced
  const guard = tgt.ai;
  if (guard !== null && guard.guardHalf > 0 && guardUp(tgt) && src !== null && direct && (hf & HF.True) === 0) {
    let ga = Math.atan2(src.y - tgt.y, src.x - tgt.x) - tgt.facing;
    ga = Math.abs(ga) % (Math.PI * 2);
    if (ga > Math.PI) ga = Math.PI * 2 - ga;
    if (ga <= guard.guardHalf) {
      if (guard.guardMul <= 0) {
        // closed plates (guardMul 0): the hit does not land at all, neither damage nor status
        miss(w, tgt, 'block');
        w.vfx('guard_block', tgt.x, tgt.y, tgt.facing, tgt.radius, tgt.id);
        lastHit.avoided = true;
        ixStack.length = ixBase;
        return 0;
      }
      amount *= guard.guardMul;
      if (!w.eventsSaturated) w.vfx('guard_block', tgt.x, tgt.y, tgt.facing, tgt.radius, tgt.id);
    }
  }
  // weak arc of enemies (AiState.weakHalf / weakDir / weakMul): direct hits from that side count more
  if (guard !== null && guard.weakHalf > 0 && src !== null && direct && (hf & HF.True) === 0) {
    let wa = Math.atan2(src.y - tgt.y, src.x - tgt.x) - tgt.facing - guard.weakDir;
    wa = Math.abs(wa) % (Math.PI * 2);
    if (wa > Math.PI) wa = Math.PI * 2 - wa;
    if (wa <= guard.weakHalf) {
      amount *= guard.weakMul;
      if (!w.eventsSaturated) w.vfx('weak_hit', tgt.x, tgt.y, tgt.facing + guard.weakDir, tgt.radius, tgt.id);
    }
  }
  if (!(amount > 0)) amount = 0;
  // coop_damage_share_20: after the victim's own mitigation, before shields
  if (tp && amount > 0 && (hf & HF.Thorns) === 0) amount = redirected(w, tgt, src, shareDamage(w, tp, damageAfterHooks(w, tp, amount)), hf);

  // ── shields, hp ────────────────────────────────────────────────────────────
  let absorbed = 0;
  let shieldBroke = false;
  let keyedBroke = false;
  if (tgt.shield > 0 && amount > 0) {
    let left = amount;
    for (let i = 0; i < tgt.shields.length && left > 0; i++) {
      const sh = tgt.shields[i];
      if (sh.amount <= 0) continue;
      const take = sh.amount < left ? sh.amount : left;
      sh.amount -= take;
      left -= take;
      absorbed += take;
      if (sh.amount > 0) continue;
      shieldBroke = true; // any shield used up counts, even while others still hold (one onShieldBreak per hit)
      if (sh.key !== '') sh.broke = keyedBroke = true;
    }
    tgt.shield -= absorbed;
    if (tgt.shield <= 0.001) {
      tgt.shield = 0;
      shieldBroke = true;
    }
  }
  const hpDmg = amount - absorbed;
  const prevFrac = tgt.hp / tgt.maxHp;
  tgt.hp -= hpDmg;
  if (tgt.immortal && tgt.hp < 1) tgt.hp = 1;
  if (tgt.hp < tgt.hpFloor) tgt.hp = tgt.hpFloor;
  // lethal hit on a player: cheat_death_per_room, then coop_life_pledge (both set the hp themselves)
  if (tp && tgt.hp <= 0 && !lethalSave(w, tp) && tp.guard && tp.guard.lethal) tp.guard.lethal(w, tp);
  tgt.lastDamagedT = w.time;
  const sp = src && src.ownerPlayer >= 0 ? w.players[src.ownerPlayer] : null;
  if (sp) tgt.lastHitBy = sp.index;
  let kill = false;
  if (tgt.hp <= 0) {
    tgt.hp = 0;
    kill = true;
  }
  lastHit.crit = crit;
  lastHit.amount = amount;
  lastHit.killed = kill;
  // knockback, flinch, stagger bar and the per-swing presentation (combat/impact)
  const felt = src !== null && direct && amount > 0 && src !== tgt;
  if (felt) onDirectHit(w, src, tgt, base, amount, hf, dt, abilityId, hitWeight, hitDirX, hitDirY, crit, kill);
  if (!w.eventsSaturated || kill) {
    w.emit({
      t: 'damage',
      target: tgt.id,
      source: src ? src.id : 0,
      amount,
      dtype: DAMAGE_TYPES[dt],
      crit,
      kill,
      x: tgt.x,
      y: tgt.y,
      dot: direct ? undefined : true,
      shielded: absorbed > 0 ? true : undefined,
      dir: felt ? hitInfo.dir : undefined,
      weight: felt && hitInfo.weight >= 0 ? (hitInfo.weight as 0 | 1 | 2) : undefined,
    });
  }
  if (direct && tgt.animT <= 0 && tgt.kind !== EntKind.Player && !kill && amount > tgt.maxHp * 0.04) {
    tgt.anim = ANIM_HIT;
    tgt.animSeq = (tgt.animSeq + 1) & 0xffff;
    tgt.animDur = 0.25;
    tgt.animT = 0.25;
  }
  if (w.damageHook) w.damageHook(src, tgt, amount, hf);

  // ── source bookkeeping ─────────────────────────────────────────────────────
  if (endsStealth) stealthHitter = src;
  if (sp && tgt.team === TEAM_ENEMY) {
    sp.dmgDone += amount;
    sp.dpsBuckets[sp.dpsIdx] += amount;
    sp.combatT = w.time;
    if (abilityId) sp.abilityDmg.set(abilityId, (sp.abilityDmg.get(abilityId) ?? 0) + amount);
    if (src && src.kind === EntKind.Player && direct) {
      const wd = src.stats[S.weaponDamage];
      if ((hf & (HF.NoCharge | HF.Ultimate)) === 0) chargeUltimate(w, sp, amount / (wd > 1 ? wd : 1), src.stats[S.ultCharge]);
      if ((hf & HF.Proc) === 0) {
        // resource per hit: once per ability and tick (a swing through five enemies pays once)
        if (sp.resHitTick !== w.tick || sp.resHitAbility !== abilityId) {
          sp.resHitTick = w.tick;
          sp.resHitAbility = abilityId;
          let res = src.stats[S.resourceOnHit];
          if ((hf & HF.Basic) !== 0 && src.classDef) res += src.classDef.resource.onBasicHit;
          if ((hf & HF.Basic) !== 0 && sp.noBasicResource) res = 0;
          if (res !== 0) {
            sp.resource += res;
            const max = src.stats[S.resourceMax];
            if (sp.resource > max) sp.resource = max;
          }
        }
        // consume_buff_on_attack:<id>: buffs present now empowered this attack; removed at the next player step
        if (amount > 0 && sp.consumeBuffs.length > 0 && (hf & HF.Zone) === 0) {
          for (let i = 0; i < src.buffCount; i++) {
            const b = src.buffs[i];
            if (!b.spent && sp.consumeBuffs.includes(b.id)) {
              b.spent = true;
              sp.buffSpent = true;
            }
          }
        }
        fireTriggers(w, sp, TE.onHit, tgt, abilityId, tags, dt);
        if (hf & HF.Basic) fireTriggers(w, sp, TE.onBasicHit, tgt, abilityId, tags, dt);
        else if (hf & (HF.Skill | HF.Ultimate)) fireTriggers(w, sp, TE.onSkillHit, tgt, abilityId, tags, dt);
        if (crit) fireTriggers(w, sp, TE.onCrit, tgt, abilityId, tags, dt);
      }
    } else if (src && src.kind === EntKind.Summon && direct && (hf & HF.Thorns) === 0 && amount > 0) {
      // item flags for minions: their direct hits may fire the owner's onHit / onCrit triggers and root
      if (sp.build.hasFlag('minions_inherit_onhit')) {
        fireTriggers(w, sp, TE.onHit, tgt, abilityId, tags, dt);
        if (crit) fireTriggers(w, sp, TE.onCrit, tgt, abilityId, tags, dt);
      }
      if (!kill && sp.build.hasFlag('minions_root_on_hit') && rng.next() < MINION_ROOT_CHANCE) applyStatus(w, tgt, ROOT_IDX, 1, 0, src);
    }
  }
  if (src && direct && amount > 0) {
    if ((hf & HF.NoLifesteal) === 0) {
      const ls = src.stats[S.lifesteal];
      if (ls > 0 && src.alive && !src.downed) healActor(w, src, src, amount * ls, true);
    }
    if (src.affixes.length > 0) for (let i = 0; i < src.affixes.length; i++) src.affixes[i].onHit?.(w, src, tgt, amount, hf);
  }

  if (endsStealth && src) {
    stealthHitter = null;
    removeStatus(w, src, STEALTH_IDX, false);
  }

  // ── target bookkeeping ─────────────────────────────────────────────────────
  if (tp) {
    tp.dmgTaken += amount;
    tp.combatT = w.time;
    tp.ultCharge += (hpDmg / tgt.maxHp) * 25 * (1 + tgt.stats[S.ultCharge]);
    if (tp.ultCharge > 100) tp.ultCharge = 100;
    if (tp.guard && tp.guard.taken && amount > 0) tp.guard.taken(w, tp, src, amount, hpDmg, hf);
    if (direct) {
      tp.reviveProgress = 0; // damage interrupts a revive channel
      // exclusive: a hit either cost hp (onDamaged) or was swallowed completely by shields (onBlock)
      if (hpDmg > 0) fireTriggers(w, tp, TE.onDamaged, src, abilityId, tags, dt);
      else if (absorbed > 0) fireTriggers(w, tp, TE.onBlock, src, abilityId, tags, dt);
      if (src && src.team === TEAM_ENEMY && (hf & HF.Thorns) === 0) noteRetaliation(w, tp);
    }
    if (shieldBroke) fireTriggers(w, tp, TE.onShieldBreak, src);
    if (keyedBroke) reportBrokenShields(w, tgt);
    if (!kill) fireTriggers(w, tp, TE.onLowHp, src, null, null, -1, -1, null, prevFrac);
  }
  lastHit.dt = dt; // damage type for the hooks below (shields that melt …)
  if (tgt.affixes.length > 0) for (let i = 0; i < tgt.affixes.length; i++) tgt.affixes[i].onDamaged?.(w, tgt, src, amount, hf);
  if (tgt.ai && tgt.ai.arch && tgt.ai.arch.onDamaged) aiOnDamaged(w, tgt, src, amount);
  if (src && direct && (hf & (HF.Melee | HF.Thorns)) === HF.Melee && src.alive) {
    const th = tgt.stats[S.thorns];
    if (th > 0) dealDamage(w, tgt, src, th * tgt.stats[S.weaponDamage], PHYS, HF.Thorns | HF.Proc | HF.NoCrit | HF.NoLifesteal | HF.NoReact | HF.Unavoidable, null, null);
  }

  if (kill) {
    killCtx.abilityId = abilityId;
    killCtx.tags = tags;
    killCtx.dt = dt;
    killActor(w, tgt, src);
    killCtx.abilityId = null;
    killCtx.tags = null;
    killCtx.dt = -1;
    // coop_last_stand: a downed player who kills an enemy gets up again
    if (src && src.downed && src.player && tgt.kind === EntKind.Enemy) lastStandKill(w, src.player);
  }
  // coop_sync_kill: both players (solo: two different abilities) hit the same enemy within a second
  if (w.team.syncKill && direct && amount > 0 && (hf & HF.Proc) === 0 && src && src.player && tgt.kind === EntKind.Enemy) {
    syncHit(w, src.player, src, tgt, abilityId);
  }

  // ── reactions ──────────────────────────────────────────────────────────────
  // co-op synergies first: they may consume the status an interaction is about to remove (a victim of this hit counts
  // with the statuses it died with)
  if (sp && direct && (hf & HF.NoReact) === 0 && tgt.team === TEAM_ENEMY) synergyOnHit(w, sp.index, src, tgt, dt, tags);
  if (ixStack.length > ixBase) {
    // nested dealDamage calls push above `end` and restore the stack length, so this slice stays intact
    const end = ixStack.length;
    for (let i = ixBase; i < end; i++) {
      const ix = ixStack[i];
      if (ix.def.consume) removeStatus(w, tgt, ix.hasIdx, false);
      if (ix.def.vfx) w.vfx(ix.def.vfx, tgt.x, tgt.y);
      if (ix.def.effects) runEffects(w, ix.def.effects, src, tgt, tgt.x, tgt.y, 1, HF.NoReact, abilityId);
    }
    ixStack.length = ixBase;
  }
  if (src && src.player && direct && (hf & HF.Proc) === 0 && amount > 0) hitHooksAfter(w, src.player, tgt, hf, abilityId);
  if (w.damageWatchers.length > 0 && amount > 0) notifyDamageWatchers(w, src, tgt, amount, hf, kill);
  lastHit.crit = crit;
  lastHit.killed = kill;
  lastHit.amount = amount;
  lastHit.avoided = false;
  lastHit.dt = dt;
  return amount;
}

/**
 * Heal an actor. Applies the healer's healPower and the target's healTaken. Returns the hp restored.
 * `quiet` suppresses onHeal triggers (lifesteal, regeneration ticks, potions, heals caused by trigger effects).
 * `zoneTick` marks heals of zone ticks: they fire onHeal at most once per second per healed target.
 * onHeal also fires when the target was already at full hp (the heal happened, `lastHeal.overheal` says how much
 * was wasted) — scripts read `lastHeal` right after the call.
 */
export function healActor(w: World, src: Actor | null, tgt: Actor, amount: number, quiet = false, zoneTick = false): number {
  lastHeal.raw = 0;
  lastHeal.amount = 0;
  lastHeal.overheal = 0;
  if (!tgt.alive || tgt.downed || !(amount > 0)) return 0;
  if (tgt.statsDirty) refreshStats(tgt);
  if (src) {
    if (src.statsDirty) refreshStats(src);
    amount *= 1 + src.stats[S.healPower];
    if (src.player) amount *= healScale(w, src.player, tgt);
  }
  const taken = 1 + tgt.stats[S.healTaken];
  if (taken <= 0) return 0;
  amount *= taken;
  const raw = amount;
  // coop_shared_heal_30: the partner receives a share of the raw heal (never re-shared, no onHeal)
  const tp = tgt.player;
  if (tp && tp.build.hasFlag('coop_shared_heal_30')) shareHeal(w, tp, raw);
  const room = tgt.maxHp * (tp ? tp.healCap : 1) - tgt.hp; // heal cap: see PlayerState.healCap
  if (amount > room) amount = room > 0 ? room : 0;
  if (amount > 0) {
    tgt.hp += amount;
    if (amount >= 1 && !w.eventsSaturated) w.emit({ t: 'heal', target: tgt.id, amount, x: tgt.x, y: tgt.y });
  }
  lastHeal.raw = raw;
  lastHeal.amount = amount;
  lastHeal.overheal = raw - amount;
  if (src && src.ownerPlayer >= 0) {
    const p = w.players[src.ownerPlayer];
    if (p) {
      p.healDone += amount;
      if (src.kind === EntKind.Player) runHealHooks(w, p, tgt, quiet);
      if (!quiet && src.kind === EntKind.Player) {
        let fire = true;
        if (zoneTick) {
          const last = p.index === 0 ? tgt.zoneHealAt0 : tgt.zoneHealAt1;
          if (w.time - last < ZONE_HEAL_TRIGGER_INTERVAL - 1e-6) fire = false;
          else if (p.index === 0) tgt.zoneHealAt0 = w.time;
          else tgt.zoneHealAt1 = w.time;
        }
        if (fire) fireTriggers(w, p, TE.onHeal, tgt);
      }
    }
  }
  return amount;
}

const shieldReq: ShieldRequest = { amount: 0, duration: 0, key: '', cap: 0 };

/**
 * Add an absorb shield (scaled by the source's shieldPower). Anonymous shields each take a slot. A `key` names the
 * shield of its caster: applying the same key again adds to it (limited by `cap`) or, with `replace`, overwrites it,
 * and refreshes its time. Two players with the same key each keep a shield of their own; when damage uses it up the
 * granting player's guard is told (combat/guards.shieldBroken).
 */
export function addShield(w: World, src: Actor | null, tgt: Actor, amount: number, duration: number, key = '', cap = 0, replace = false): number {
  if (!tgt.alive || tgt.downed || !(amount > 0)) return 0;
  if (src) {
    if (src.statsDirty) refreshStats(src);
    amount *= 1 + src.stats[S.shieldPower];
  }
  const rp = tgt.player;
  if (rp && rp.guard && rp.guard.shieldReceived) {
    amount = rp.guard.shieldReceived(w, rp, amount);
    if (!(amount > 0)) return 0;
  }
  const gp = src ? src.player : null;
  if (gp && gp.guard && gp.guard.shieldGiven) {
    shieldReq.amount = amount;
    shieldReq.duration = duration;
    shieldReq.key = key;
    shieldReq.cap = cap;
    gp.guard.shieldGiven(w, gp, tgt, shieldReq);
    amount = shieldReq.amount;
    duration = shieldReq.duration;
    key = shieldReq.key;
    cap = shieldReq.cap;
    if (!(amount > 0)) return 0;
  }
  const by = src ? src.ownerPlayer : -1;
  let slot = tgt.shields[0];
  let same = false;
  for (let i = 0; i < tgt.shields.length && key !== ''; i++) {
    const s = tgt.shields[i];
    if (s.amount <= 0 || s.key !== key || s.by !== by) continue;
    slot = s;
    same = true;
    break;
  }
  for (let i = 0; i < tgt.shields.length && !same; i++) {
    const s = tgt.shields[i];
    if (s.amount <= 0 && !s.broke) {
      slot = s;
      break;
    }
    if (s.t < slot.t) slot = s;
  }
  if (cap > 0 && !replace && same) amount = Math.min(amount, Math.max(0, cap - slot.amount));
  else if (cap > 0 && amount > cap) amount = cap;
  if (same && replace) {
    slot.amount = amount;
    slot.t = duration;
  } else if (slot.amount > 0) {
    // same key, or all slots busy: merge into the one expiring first
    slot.amount += amount;
    if (duration > slot.t) slot.t = duration;
  } else {
    slot.amount = amount;
    slot.t = duration;
    slot.key = key;
    slot.by = by;
    slot.broke = false;
  }
  let total = 0;
  for (let i = 0; i < tgt.shields.length; i++) if (tgt.shields[i].amount > 0) total += tgt.shields[i].amount;
  tgt.shield = total;
  return amount;
}

/** Expire shields. */
export function tickShields(a: Actor, dt: number): void {
  if (a.shield <= 0) return;
  let total = 0;
  for (let i = 0; i < a.shields.length; i++) {
    const s = a.shields[i];
    if (s.amount <= 0) continue;
    s.t -= dt;
    if (s.t <= 0) s.amount = 0;
    else total += s.amount;
  }
  a.shield = total;
}

/** What quests, bounties, trophies and boss records hear about a kill. */
function reportKill(w: World, a: Actor, def: EnemyDef | BossDef): void {
  w.emit({ t: 'progress', ev: { p: 'kill', enemy: def.id, category: def.category, region: def.region, elite: a.elite, boss: a.boss } });
  if (!a.boss || !isBossDef(def)) return;
  const diff = DB.difficulties.find(w.difficultyId);
  w.emit({ t: 'progress', ev: { p: 'boss', boss: def.id, difficulty: diff ? diff.order : 0, ngPlus: w.ngPlus, seconds: a.ai && a.ai.fightSince >= 0 ? w.time - a.ai.fightSince : undefined } });
}

/** Handle the death of an actor (players go down instead). */
export function killActor(w: World, a: Actor, killer: Actor | null): void {
  if (!a.alive) return;
  if (a.kind === EntKind.Player) {
    if (a.player) playerDowned(w, a.player);
    return;
  }
  a.alive = false;
  a.targetable = false;
  a.hp = 0;
  a.removeT = a.kind === EntKind.Enemy ? 1.2 : 0.5;
  a.anim = ANIM_DEATH;
  a.animSeq = (a.animSeq + 1) & 0xffff;
  a.animDur = 0;
  const thrown = deathThrow(w, a);
  noteKill(w, a);
  if (a.ai && a.ai.teleId) {
    w.telegraphEnd(a.ai.teleId);
    a.ai.teleId = 0;
  }
  if (a.kind === EntKind.Enemy) runPreDeathHooks(w, a, killer);
  a.deathStatusMask = a.statusMask; // onKill conditions (`targetStatus`) see the statuses the victim died with
  clearStatuses(w, a);
  a.shield = 0;
  w.emit({ t: 'death', ent: a.id, kind: a.kind, def: a.defIndex, x: a.x, y: a.y, elite: a.elite, boss: a.boss, dir: thrown > 0 ? Math.atan2(a.hitDirY, a.hitDirX) : undefined, force: thrown > 0 ? thrown : undefined });

  if (a.kind === EntKind.Enemy) {
    const def = a.enemyDef;
    const credit = a.lastHitBy >= 0 ? w.players[a.lastHitBy] : killer && killer.ownerPlayer >= 0 ? w.players[killer.ownerPlayer] : null;
    if (!a.passive) {
      w.counters.kills++;
      if (a.elite) w.counters.elites++;
      w.counters.xp += a.xp;
    }
    // what an enemy summoned is worth its share of experience and nothing else (no farming a summoner)
    if (!a.passive && a.spawnedBy === 0) {
      if (def) {
        if (a.boss && isBossDef(def)) w.counters.bossKilled = def.id;
        if (!w.run.training) reportKill(w, a, def); // an echo of the training hall is practice
      }
      soulEnergyOnKill(w, a);
      if (a.elite || a.boss || a.miniboss) eliteKilled(w);
    }
    if (credit) {
      credit.kills++;
      credit.combatT = w.time;
      // kills by own hits, procs, zones, DoTs and summons all count; the killing hit's context feeds the conditions
      const kId = killCtx.abilityId;
      const kTags = killCtx.tags;
      const kDt = killCtx.dt;
      fireTriggers(w, credit, TE.onKill, a, kId, kTags, kDt);
      if (a.elite || a.boss || a.miniboss) fireTriggers(w, credit, TE.onEliteKill, a, kId, kTags, kDt);
    }
    for (let i = 0; i < a.affixes.length; i++) a.affixes[i].onDeath?.(w, a, killer);
    if (def && def.onDeath) runEffects(w, def.onDeath, a, null, a.x, a.y, 1, HF.Proc, null);
  } else if (a.kind === EntKind.Summon) {
    const def = a.summonDef;
    if (a.summonHooks !== null && a.summonHooks.onEnd) a.summonHooks.onEnd(w, a);
    const owner = w.getAlive(a.ownerId);
    if (a.onGone) a.onGone(w, a);
    else if (def && def.onDeath) {
      // self-centred ops are evaluated at the summon's position, magnitudes use the owner's stats
      effectOrigin.set = true;
      effectOrigin.x = a.x;
      effectOrigin.y = a.y;
      runEffects(w, def.onDeath, owner ?? a, null, a.x, a.y, 1, HF.Proc, def.id);
    }
    if (a.ownerPlayer >= 0) {
      // killed or sacrificed (not: expired / replaced — those go through expireSummon); tags = SummonDef.tags
      const p = w.players[a.ownerPlayer];
      if (p) fireTriggers(w, p, TE.onMinionDeath, a, def ? def.id : null, def ? def.tags : null);
    }
  }
  w.scene.onActorDeath?.(a, killer);
}

/** Damage a destructible prop. Returns true if it was destroyed. */
export function damageProp(w: World, prop: PropEnt, amount: number, src: Actor | null, dtype?: DamageType): boolean {
  if (!prop.active || amount <= 0) return false;
  if (prop.passive) {
    // hits pass over it, but its script may notice them (people standing in a queue)
    if (prop.onDamage) prop.onDamage(w, prop, amount, src, dtype);
    return false;
  }
  if (prop.onDamage) amount = prop.onDamage(w, prop, amount, src, dtype);
  if (amount <= 0) return false;
  prop.hp -= amount;
  if (prop.hp > 0) return false;
  prop.active = false;
  w.deadProps.add(prop.id);
  w.emit({ t: 'death', ent: prop.id, kind: EntKind.Prop, def: prop.defIndex, x: prop.x, y: prop.y, elite: false, boss: false });
  const d = prop.def.destructible;
  // neutral: exploding props hurt everyone nearby. `coeff` = multiples of a standard enemy hit at the room's level.
  if (d && d.onDestroy) runEffects(w, d.onDestroy, null, null, prop.x, prop.y, 1, HF.Proc, null, -1, PROP_HIT * enemyDmgLevelMul(w.enemyLevel), -1);
  w.scene.onPropDestroyed?.(prop, src);
  return true;
}
