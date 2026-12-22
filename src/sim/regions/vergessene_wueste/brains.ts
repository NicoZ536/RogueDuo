/**
 * Brains of the two wardens and the Sandverschlinger: the library 'boss' archetype with the rules of docs/regions/
 * vergessene_wueste.md (e). EnemyDef.ai.params: comboGap, turnRate, stop, meleeBias, burrowedInPhase,
 * stationaryFromPhase. Attack params `cdGroup` (shared cooldown) and `supersedes` (replaces its group) work here.
 */
import type { BossDef, EnemyAttackDef } from '../../../data/types';
import { BASE, hold } from '../../ai/archetypes/basic';
import { aiBegin, commit, initBrain, replan, type Brain } from '../../ai/brain';
import { attackUsable, findAttack, pickAttack, startAttack } from '../../ai/select';
import { steerApproach, steerBand } from '../../ai/steer';
import { bossFightTime } from '../../bosses/framework';
import { damageProp } from '../../combat/damage';
import type { Actor } from '../../core/entities';
import { S } from '../../core/stats';
import type { World } from '../../core/world';
import { AI_ACTIVE, AI_IDLE, aiAttackAllowed } from '../../enemies/ai';
import { registerEnemyScript } from '../../enemies/scripts';
import type { AiArchetypeImpl, AiCtx } from '../../enemies/types';
import { chewing, inBelly } from './devourer';
import { windUp } from './enemies';
import { adoptZones } from './ground';
import { startGale } from './patterns_arena';
import { comeUp, goUnder, stormRaging } from './state';
import { DEG, ENGINE_TURN, dist2, openRay, param } from './util';

function initBoss(c: AiCtx): void {
  initBrain(c);
  c.ai.turnMul = (c.p('turnRate', 240) * DEG) / ENGINE_TURN;
}
/** An attack of a cooldown group blocks the whole group; a superseding one takes the place of the others for good. */
function groups(c: AiCtx, started: number): void {
  const attacks = c.def.attacks;
  const g = started >= 0 ? (attacks[started]?.params.cdGroup ?? 0) : 0;
  for (let i = 0; i < attacks.length; i++) {
    const own = attacks[i].params.cdGroup ?? 0;
    if (own === 0) continue;
    if (own === g && i !== started) c.ai.cds[i] = Math.max(c.ai.cds[i], attacks[started].cooldown);
    if (attacks[i].params.supersedes > 0 && aiAttackAllowed(c.w, c.def, c.ai, attacks[i])) {
      for (let k = 0; k < attacks.length; k++) if (k !== i && attacks[k].params.cdGroup === own && !(attacks[k].params.supersedes > 0)) c.ai.cds[k] = 9;
    }
  }
}
/** Prelude shared by all three: breathing room between two attacks, cooldown groups, staggered plans. */
function ready(c: AiCtx): Brain | null {
  const b = aiBegin(c);
  if (!b) return null;
  // somebody standing inside the huge body is at arm's length, not out of reach (range checks use the gap)
  if (c.target) c.dist = Math.max(c.dist, c.e.radius + c.target.radius);
  if (b.attacks !== b.n[0]) {
    b.n[0] = b.attacks;
    const gap = c.p('comboGap', 0.5);
    if (c.ai.gcd < gap) c.ai.gcd = gap;
    groups(c, b.lastAtk);
  }
  return replan(c, b) ? b : null;
}
const isMelee = (atk: EnemyAttackDef): boolean => atk.range[1] <= 6.5 && atk.dmg > 0;
/** With somebody in arm's reach, `meleeBias` of the choices go to the melee attacks. */
function pick(c: AiCtx): boolean {
  if (c.ai.gcd > 0) return false;
  const reach = c.e.radius + 4.5;
  if (c.dist < reach && c.w.rng.ai.next() < c.p('meleeBias', 0.5) && pickAttack(c, isMelee)) return true;
  return pickAttack(c);
}
function closeIn(c: AiCtx): void {
  const stop = c.e.radius + (c.target as Actor).radius + c.p('stop', 0.6);
  if (c.dist > stop + 0.2) steerApproach(c, stop);
  else c.ai.moveX = c.ai.moveY = 0;
}
/** A charge with `destroysProps` runs down everything breakable in its lane, not only what blocks its body. */
function crush(w: World, e: Actor): void {
  const ai = e.ai;
  if (!ai || ai.state !== AI_ACTIVE || !e.enemyDef || ai.atkIdx < 0) return;
  const atk = e.enemyDef.attacks[ai.atkIdx];
  if (atk.pattern !== 'charge' || !(atk.params.destroysProps > 0)) return;
  const x = e.x + Math.cos(ai.aimDir) * 0.8;
  const y = e.y + Math.sin(ai.aimDir) * 0.8;
  const r = (atk.params.width ?? 2) / 2;
  for (let i = 0; i < w.props.length; i++) {
    const p = w.props[i];
    if (p.active && p.def.destructible && dist2(p.x, p.y, x, y) < (r + p.radius) * (r + p.radius)) damageProp(w, p, 1e10, e);
  }
}

// ── Grabwächter ──────────────────────────────────────────────────────────────

const GUARD: AiArchetypeImpl = {
  ...BASE,
  init: initBoss,
  think(c) {
    if (windUp(c)) return;
    const b = ready(c);
    if (!b) return;
    if (pick(c)) return hold(c, b);
    closeIn(c);
    commit(c, b);
  },
};
registerEnemyScript('vw_mb_grabwaechter', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = GUARD;
  },
});

// ── Skarabäenmutter ──────────────────────────────────────────────────────────

/** Metres behind the victim within which a wall makes a charge tempting. */
const WALL_BEHIND = 5;
const MOTHER: AiArchetypeImpl = {
  ...BASE,
  init: initBoss,
  think(c) {
    const b = ready(c);
    if (!b) return;
    // she loves to charge at somebody with his back to the wall — the players can use that
    if (c.ai.gcd <= 0 && c.dist > 5 && c.w.rng.ai.next() < 0.6) {
      const i = findAttack(c, 'charge');
      if (i >= 0 && attackUsable(c, i) && openRay(c.w, (c.target as Actor).x, (c.target as Actor).y, c.dir, WALL_BEHIND + 1) < WALL_BEHIND) {
        startAttack(c, i);
        return hold(c, b);
      }
    }
    if (pick(c)) return hold(c, b);
    closeIn(c);
    commit(c, b);
  },
};
registerEnemyScript('vw_mb_skarabaeenmutter', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = MOTHER;
  },
  tick(w, e) {
    adoptZones(w);
    crush(w, e);
  },
});

// ── Sandverschlinger ─────────────────────────────────────────────────────────

/** Seconds he stays up after an attack in the phase he spends below ground (on top of the attack's own recovery). */
const LINGER = 1.8;
const notMaw = (atk: EnemyAttackDef): boolean => atk.pattern !== 'vw_maw';
const isStorm = (atk: EnemyAttackDef): boolean => atk.pattern === 'vw_sandstorm_waves';
const WORM: AiArchetypeImpl = {
  ...BASE,
  init: initBoss,
  pickTarget(c) {
    // whoever sits in his belly is no target for him
    let best: Actor | null = null;
    let bd = Infinity;
    for (let i = 0; i < 2; i++) {
      const p = c.w.players[i];
      if (!p || !p.up || !p.actor.targetable || inBelly(c.w, i)) continue;
      const d = dist2(p.actor.x, p.actor.y, c.e.x, c.e.y) * (c.target === p.actor ? 0.7 : 1);
      if (d < bd) {
        bd = d;
        best = p.actor;
      }
    }
    return best;
  },
  think(c) {
    const { w, e, ai } = c;
    const phase = ai.phase + 1;
    const buried = phase > 0 && phase <= c.p('burrowedInPhase');
    const fixed = phase >= c.p('stationaryFromPhase', 99);
    if (chewing(w)) {
      ai.moveX = ai.moveY = 0;
      return;
    }
    const b = ready(c);
    if (!b) return;
    let begun = false;
    if (b.n[6] > 0 && w.time >= b.n[6] && ai.gcd <= 0) {
      b.n[6] = 0;
      begun = pickAttack(c, isStorm);
    }
    // the storm and the maw never come together: he would swallow the wind
    if (!begun) begun = stormRaging(w) ? pickAttack(c, notMaw) : pick(c);
    if (begun) {
      if (c.def.attacks[ai.atkIdx]?.pattern !== 'vw_burrow_strike') comeUp(w, e);
      b.n[5] = 0;
      return hold(c, b);
    }
    if (buried) {
      if (b.n[5] === 0) b.n[5] = w.time + LINGER;
      if (w.time >= b.n[5]) {
        goUnder(w, e);
        steerBand(c, e.radius + 3, e.radius + 7, 1.5);
      } else ai.moveX = ai.moveY = 0;
    } else if (fixed) ai.moveX = ai.moveY = 0;
    else closeIn(c);
    commit(c, b);
  },
};
registerEnemyScript('boss_sandverschlinger', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = WORM;
  },
  tick(w, e) {
    adoptZones(w);
    crush(w, e);
    const ai = e.ai;
    if (!ai || !e.enemyDef) return;
    // whatever interrupts him below ground (stagger, phase change) brings him up
    if ((ai.state === AI_IDLE && ai.phase + 1 > param(e, 'burrowedInPhase')) || e.invulnT > 0) comeUp(w, e);
    const def = e.enemyDef as BossDef;
    if (w.tick % 60 !== 0 || ai.phase !== def.phases.length - 1 || stormRaging(w) || !(def.enrageAfter && bossFightTime(e) > def.enrageAfter)) return;
    const rage = def.attacks.find((a) => a.pattern === 'enrage');
    const storm = def.attacks.find(isStorm);
    if (rage && storm && rage.params.permanentStorm > 0) startGale(w, e, storm, e.stats[S.weaponDamage] * storm.dmg, w.rng.ai.int(0, 3) * 90 * DEG);
  },
});
