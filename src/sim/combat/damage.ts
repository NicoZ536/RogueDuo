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
 */
import { DB } from '../../data/registry';
import { isBossDef } from '../../data/registry';
import { DAMAGE_TYPES, STATUS_IDS } from '../../shared/ids';
import { EntKind } from '../api';
import { ANIM_IDS } from '../../data/types';
import { CC, TEAM_ENEMY, type Actor, type PropEnt } from '../core/entities';
import { S, S_DMG0, S_RES0 } from '../core/stats';
import type { World } from '../core/world';
import { HF } from './flags';
import { effectOrigin, runEffects } from './effects';
import { clearStatuses, consumeStack, hitInteractions, interactionReady, refreshStats, removeStatus, type InteractionInfo } from './status';
import { TE, fireTriggers } from './triggers';
import { synergyOnHit } from '../coop/synergy';
import { playerDowned } from '../coop/revive';
import { soulEnergyOnKill } from '../coop/soul';
import { aiOnDamaged } from '../enemies/ai';
import { enemyDmgLevelMul } from '../enemies/scaling';

const PHYS = DAMAGE_TYPES.indexOf('physical');
const BARRIER_IDX = STATUS_IDS.indexOf('barrier');
const BARRIER_BIT = 1 << BARRIER_IDX;
const STEALTH_IDX = STATUS_IDS.indexOf('stealth');
const ANIM_DEATH = ANIM_IDS.indexOf('death');
const ANIM_HIT = ANIM_IDS.indexOf('hit');
/** Attack damage assumed for `coeff` in PropDef.destructible.onDestroy effects (× enemy level scaling). */
export const PROP_HIT = 10;

/** Optional extras for the next dealDamage call (consumed and reset at entry — re-entrancy safe). */
export const hitOpt = { critBonus: 0, critDmgBonus: 0, armorPen: 0 };
/** Result details of the most recent dealDamage call. */
export const lastHit = { crit: false, killed: false, amount: 0, avoided: false };

/** Hook for scenes / tools observing damage (training hall dps meter). */
export type DamageHook = (w: World, src: Actor | null, tgt: Actor, amount: number, hf: number) => void;
let damageHook: DamageHook | null = null;
export function setDamageHook(fn: DamageHook | null): void {
  damageHook = fn;
}

const ixStack: InteractionInfo[] = [];

function miss(w: World, a: Actor, reason: 'dodge' | 'immune' | 'block'): void {
  if (!w.eventsSaturated) w.emit({ t: 'miss', target: a.id, x: a.x, y: a.y, reason });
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
  const critDmgBonus = hitOpt.critDmgBonus;
  const armorPen = hitOpt.armorPen;
  hitOpt.critBonus = 0;
  hitOpt.critDmgBonus = 0;
  hitOpt.armorPen = 0;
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

  if (direct && (hf & HF.Unavoidable) === 0) {
    if (src && (src.cc & CC.Blind) !== 0 && rng.next() < 0.5) {
      miss(w, tgt, 'dodge');
      lastHit.avoided = true;
      return 0;
    }
    const dodge = tgt.stats[S.dodge];
    if (dodge > 0 && rng.next() < dodge) {
      miss(w, tgt, 'dodge');
      lastHit.avoided = true;
      if (tp) fireTriggers(w, tp, TE.onDodge, src);
      return 0;
    }
    if ((tgt.statusMask & BARRIER_BIT) !== 0) {
      consumeStack(w, tgt, BARRIER_IDX);
      miss(w, tgt, 'block');
      lastHit.avoided = true;
      if (tp) fireTriggers(w, tp, TE.onBlock, src);
      return 0;
    }
  }

  // ── offence ────────────────────────────────────────────────────────────────
  let amount = base;
  let crit = false;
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
    amount *= add * mul;
    if ((hf & (HF.NoCrit | HF.Dot)) === 0) {
      const stealth = (src.cc & CC.Stealth) !== 0;
      if ((hf & HF.ForceCrit) !== 0 || stealth || rng.next() < src.stats[S.critChance] + critBonus) {
        crit = true;
        amount *= 1.5 + src.stats[S.critDamage] + critDmgBonus;
      }
    }
    if (direct && (src.cc & CC.Stealth) !== 0) removeStatus(w, src, STEALTH_IDX, false);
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
  if (!(amount > 0)) amount = 0;

  // ── shields, hp ────────────────────────────────────────────────────────────
  let absorbed = 0;
  let shieldBroke = false;
  if (tgt.shield > 0 && amount > 0) {
    let left = amount;
    for (let i = 0; i < tgt.shields.length && left > 0; i++) {
      const sh = tgt.shields[i];
      if (sh.amount <= 0) continue;
      const take = sh.amount < left ? sh.amount : left;
      sh.amount -= take;
      left -= take;
      absorbed += take;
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
    });
  }
  if (direct && tgt.animT <= 0 && tgt.kind !== EntKind.Player && !kill && amount > tgt.maxHp * 0.04) {
    tgt.anim = ANIM_HIT;
    tgt.animSeq = (tgt.animSeq + 1) & 0xffff;
    tgt.animDur = 0.25;
    tgt.animT = 0.25;
  }
  if (damageHook) damageHook(w, src, tgt, amount, hf);

  // ── source bookkeeping ─────────────────────────────────────────────────────
  if (sp && tgt.team === TEAM_ENEMY) {
    sp.dmgDone += amount;
    sp.dpsBuckets[sp.dpsIdx] += amount;
    sp.combatT = w.time;
    if (abilityId) sp.abilityDmg.set(abilityId, (sp.abilityDmg.get(abilityId) ?? 0) + amount);
    if (src && src.kind === EntKind.Player && direct) {
      const wd = src.stats[S.weaponDamage];
      let g = amount / (wd > 1 ? wd : 1);
      if (g > 3) g = 3;
      sp.ultCharge += g * 0.8 * (1 + src.stats[S.ultCharge]);
      if (sp.ultCharge > 100) sp.ultCharge = 100;
      if ((hf & HF.Proc) === 0) {
        let res = src.stats[S.resourceOnHit];
        if ((hf & HF.Basic) !== 0 && src.classDef) res += src.classDef.resource.onBasicHit;
        if (res !== 0) {
          sp.resource += res;
          const max = src.stats[S.resourceMax];
          if (sp.resource > max) sp.resource = max;
        }
        fireTriggers(w, sp, TE.onHit, tgt, abilityId, tags, dt);
        if (hf & HF.Basic) fireTriggers(w, sp, TE.onBasicHit, tgt, abilityId, tags, dt);
        else if (hf & (HF.Skill | HF.Ultimate)) fireTriggers(w, sp, TE.onSkillHit, tgt, abilityId, tags, dt);
        if (crit) fireTriggers(w, sp, TE.onCrit, tgt, abilityId, tags, dt);
      }
    }
  }
  if (src && direct && amount > 0) {
    if ((hf & HF.NoLifesteal) === 0) {
      const ls = src.stats[S.lifesteal];
      if (ls > 0 && src.alive && !src.downed) healActor(w, src, src, amount * ls, true);
    }
    if (src.affixes.length > 0) for (let i = 0; i < src.affixes.length; i++) src.affixes[i].onHit?.(w, src, tgt, amount, hf);
  }

  // ── target bookkeeping ─────────────────────────────────────────────────────
  if (tp) {
    tp.dmgTaken += amount;
    tp.combatT = w.time;
    tp.ultCharge += (hpDmg / tgt.maxHp) * 25 * (1 + tgt.stats[S.ultCharge]);
    if (tp.ultCharge > 100) tp.ultCharge = 100;
    if (direct) {
      tp.reviveProgress = 0; // damage interrupts a revive channel
      fireTriggers(w, tp, TE.onDamaged, src, abilityId, tags, dt);
    }
    if (absorbed > 0 && hpDmg <= 0) fireTriggers(w, tp, TE.onBlock, src);
    if (shieldBroke) fireTriggers(w, tp, TE.onShieldBreak, src);
    if (!kill) fireTriggers(w, tp, TE.onLowHp, src, null, null, -1, -1, null, prevFrac);
  }
  if (tgt.affixes.length > 0) for (let i = 0; i < tgt.affixes.length; i++) tgt.affixes[i].onDamaged?.(w, tgt, src, amount, hf);
  if (tgt.ai && tgt.ai.arch && tgt.ai.arch.onDamaged) aiOnDamaged(w, tgt, src, amount);
  if (src && direct && (hf & (HF.Melee | HF.Thorns)) === HF.Melee && src.alive) {
    const th = tgt.stats[S.thorns];
    if (th > 0) dealDamage(w, tgt, src, th * tgt.stats[S.weaponDamage], PHYS, HF.Thorns | HF.Proc | HF.NoCrit | HF.NoLifesteal | HF.NoReact | HF.Unavoidable, null, null);
  }

  if (kill) killActor(w, tgt, src);

  // ── reactions ──────────────────────────────────────────────────────────────
  // co-op synergies first: they may consume the status an interaction is about to remove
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
  return amount;
}

/**
 * Heal an actor. Applies the healer's healPower and the target's healTaken. Returns the hp restored.
 * `quiet` suppresses onHeal triggers (lifesteal, regeneration ticks).
 */
export function healActor(w: World, src: Actor | null, tgt: Actor, amount: number, quiet = false): number {
  if (!tgt.alive || tgt.downed || !(amount > 0)) return 0;
  if (tgt.statsDirty) refreshStats(tgt);
  if (src) {
    if (src.statsDirty) refreshStats(src);
    amount *= 1 + src.stats[S.healPower];
  }
  const taken = 1 + tgt.stats[S.healTaken];
  if (taken <= 0) return 0;
  amount *= taken;
  const room = tgt.maxHp - tgt.hp;
  if (amount > room) amount = room;
  if (amount <= 0) return 0;
  tgt.hp += amount;
  if (amount >= 1 && !w.eventsSaturated) w.emit({ t: 'heal', target: tgt.id, amount, x: tgt.x, y: tgt.y });
  if (src && src.ownerPlayer >= 0) {
    const p = w.players[src.ownerPlayer];
    if (p) {
      p.healDone += amount;
      if (!quiet && src.kind === EntKind.Player) fireTriggers(w, p, TE.onHeal, tgt);
    }
  }
  return amount;
}

/** Add an absorb shield (scaled by the source's shieldPower). */
export function addShield(w: World, src: Actor | null, tgt: Actor, amount: number, duration: number): number {
  if (!tgt.alive || tgt.downed || !(amount > 0)) return 0;
  if (src) {
    if (src.statsDirty) refreshStats(src);
    amount *= 1 + src.stats[S.shieldPower];
  }
  let slot = tgt.shields[0];
  for (let i = 0; i < tgt.shields.length; i++) {
    const s = tgt.shields[i];
    if (s.amount <= 0) {
      slot = s;
      break;
    }
    if (s.t < slot.t) slot = s;
  }
  if (slot.amount > 0) {
    // all slots busy: merge into the one expiring first
    slot.amount += amount;
    if (duration > slot.t) slot.t = duration;
  } else {
    slot.amount = amount;
    slot.t = duration;
  }
  let total = 0;
  for (let i = 0; i < tgt.shields.length; i++) if (tgt.shields[i].amount > 0) total += tgt.shields[i].amount;
  tgt.shield = total;
  void w;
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
  a.kx = a.ky = 0;
  if (a.ai && a.ai.teleId) {
    w.telegraphEnd(a.ai.teleId);
    a.ai.teleId = 0;
  }
  clearStatuses(w, a);
  a.shield = 0;
  w.emit({ t: 'death', ent: a.id, kind: a.kind, def: a.defIndex, x: a.x, y: a.y, elite: a.elite, boss: a.boss });

  if (a.kind === EntKind.Enemy) {
    const def = a.enemyDef;
    const credit = a.lastHitBy >= 0 ? w.players[a.lastHitBy] : killer && killer.ownerPlayer >= 0 ? w.players[killer.ownerPlayer] : null;
    if (!a.passive) {
      w.counters.kills++;
      if (a.elite) w.counters.elites++;
      w.counters.xp += a.xp;
      if (def) {
        w.emit({ t: 'progress', ev: { p: 'kill', enemy: def.id, category: def.category, region: def.region, elite: a.elite, boss: a.boss } });
        if (a.boss && isBossDef(def)) {
          w.counters.bossKilled = def.id;
          const diff = DB.difficulties.find(w.difficultyId);
          w.emit({ t: 'progress', ev: { p: 'boss', boss: def.id, difficulty: diff ? diff.order : 0, ngPlus: w.ngPlus } });
        }
      }
      soulEnergyOnKill(w, a);
    }
    if (credit) {
      credit.kills++;
      credit.combatT = w.time;
      fireTriggers(w, credit, TE.onKill, a);
      if (a.elite || a.boss || a.miniboss) fireTriggers(w, credit, TE.onEliteKill, a);
    }
    for (let i = 0; i < a.affixes.length; i++) a.affixes[i].onDeath?.(w, a, killer);
    if (def && def.onDeath) runEffects(w, def.onDeath, a, null, a.x, a.y, 1, HF.Proc, null);
  } else if (a.kind === EntKind.Summon) {
    const def = a.summonDef;
    const owner = w.getAlive(a.ownerId);
    if (def && def.onDeath) {
      // self-centred ops are evaluated at the summon's position, magnitudes use the owner's stats
      effectOrigin.set = true;
      effectOrigin.x = a.x;
      effectOrigin.y = a.y;
      runEffects(w, def.onDeath, owner ?? a, null, a.x, a.y, 1, HF.Proc, def.id);
    }
    if (a.ownerPlayer >= 0) {
      const p = w.players[a.ownerPlayer];
      if (p) fireTriggers(w, p, TE.onMinionDeath, a);
    }
  }
  w.scene.onActorDeath?.(a, killer);
}

/** Damage a destructible prop. Returns true if it was destroyed. */
export function damageProp(w: World, prop: PropEnt, amount: number, src: Actor | null): boolean {
  if (!prop.active || amount <= 0) return false;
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
