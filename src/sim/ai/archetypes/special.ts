/**
 * Library archetypes, part 2: summoner, assassin, burrower, support, boss.
 *
 * EnemyDef.ai.params (besides the common ones documented in brain.ts):
 *   summoner  min (8) / max (13)  distance band · hideBehindAllies (1) keeps the pack between itself and the target
 *   assassin  orbit (6.5) stalking distance · strikes (2) attacks before backing off · retreat (1.6 s) ·
 *             patience (2.5 s) stalks at most this long without a gap closer · stealth (0) 1 = stalks under
 *             the 'stealth' status (first hit out of stealth is a guaranteed critical hit) · stealthTime (6)
 *   burrower  surface (5 s above ground) · dive (0.6 s) · under (4 s max below) · tunnelSpeed (1.8) ·
 *             emergeDist (1.4) · startBurrowed (0). Attacks with `emerge: 1` are used when it surfaces.
 *   support   min (7) / max (12) · lastStand (1) 1 = without allies (other than supporters) it fights like a chaser
 *   boss      style (0 melee | 1 ranged band | 2 stationary) · stop · orbit (0) · min / max · turnRate (240 °/s) ·
 *             comboGap (0.5 s between two attacks) · walk (1) speed factor
 */
import { ANIM_IDS } from '../../../data/types';
import { STATUS_IDS } from '../../../shared/ids';
import { EntFlag } from '../../api';
import { applyStatus } from '../../combat/status';
import { CC, TEAM_ENEMY, type Actor } from '../../core/entities';
import { AI_IDLE, registerAiArchetype } from '../../enemies/ai';
import type { AiCtx } from '../../enemies/types';
import { Brain, PICK_ASSASSIN, aiBegin, commit, initBrain, replan, setMode, threatPick } from '../brain';
import { findAttackWhere, isChargeAttack, isEmergeAttack, isNotEmergeAttack, isNotSupportAttack, isSupportAttack, pickAttack, startAttack } from '../select';
import { packCentroid, steerApproach, steerAway, steerBand, steerHide, steerOrbit, steerTo } from '../steer';
import { BASE, hold, meleeMove } from './basic';

const DEG = Math.PI / 180;
const ENGINE_TURN = 8;
const STEALTH = STATUS_IDS.indexOf('stealth');
const ANIM_BURROW = ANIM_IDS.indexOf('burrow');

function playAnim(e: Actor, anim: number, dur: number): void {
  e.anim = anim;
  e.animSeq = (e.animSeq + 1) & 0xffff;
  e.animDur = dur;
  e.animT = dur;
}

// ── summoner ─────────────────────────────────────────────────────────────────────────────────────────────────

registerAiArchetype('summoner', {
  ...BASE,
  think(c) {
    const b = aiBegin(c);
    if (!b || !replan(c, b)) return;
    if (pickAttack(c, isSupportAttack) || pickAttack(c, isNotSupportAttack)) return hold(c, b);
    const min = c.p('min', 8);
    const max = c.p('max', 13);
    if (c.dist > max + 4) steerApproach(c, max);
    else if (c.p('hideBehindAllies', 1) > 0) steerHide(c, min, max);
    else steerBand(c, min, max);
    commit(c, b);
  },
});

// ── assassin ─────────────────────────────────────────────────────────────────────────────────────────────────

const AS_STALK = 0;
const AS_STRIKE = 1;
const AS_RETREAT = 2;

registerAiArchetype('assassin', {
  ...BASE,
  pickTarget(c) {
    return threatPick(c, PICK_ASSASSIN);
  },
  think(c) {
    const b = aiBegin(c);
    if (!b || !replan(c, b)) return;
    const t = c.target as Actor;
    const e = c.e;
    const time = c.w.time;
    if (b.mode === AS_STALK) {
      if (c.p('stealth', 0) > 0 && (e.cc & CC.Stealth) === 0 && time >= b.n[2] && time - e.lastDamagedT > 2) {
        applyStatus(c.w, e, STEALTH, 1, c.p('stealthTime', 6), e);
        b.n[2] = time + c.p('stealthTime', 6) + 4;
      }
      if (pickAttack(c, isChargeAttack)) {
        b.n[0] = b.attacks - 1;
        setMode(c, b, AS_STRIKE);
        return hold(c, b);
      }
      const gapCloser = findAttackWhere(c, isChargeAttack);
      if (time - b.modeT > c.p('patience', 2.5) || (gapCloser < 0 && time - b.modeT > 0.8)) {
        b.n[0] = b.attacks;
        setMode(c, b, AS_STRIKE);
      } else steerOrbit(c, c.p('orbit', 6.5), 0.8);
    }
    if (b.mode === AS_STRIKE) {
      if (b.attacks - b.n[0] >= c.p('strikes', 2) || time - b.modeT > 5) {
        setMode(c, b, AS_RETREAT, c.p('retreat', 1.6));
      } else {
        if (pickAttack(c)) return hold(c, b);
        // come in from behind
        const reach = e.radius + t.radius + 0.3;
        if (c.dist > reach + 2.5) steerTo(c, t.x - Math.cos(t.facing) * reach, t.y - Math.sin(t.facing) * reach, 1.1);
        else steerApproach(c, reach, 1.1);
      }
    }
    if (b.mode === AS_RETREAT) {
      if (time >= b.modeEnd) {
        setMode(c, b, AS_STALK);
        steerOrbit(c, c.p('orbit', 6.5), 0.8);
      } else if (c.dist > c.p('orbit', 6.5) + 1 || !steerAway(c, t.x, t.y, 1.15)) steerOrbit(c, c.p('orbit', 6.5), 1);
    }
    commit(c, b);
  },
});

// ── burrower ─────────────────────────────────────────────────────────────────────────────────────────────────

const BU_SURFACE = 0;
const BU_DIVE = 1;
const BU_UNDER = 2;

function submerge(c: AiCtx, b: Brain): void {
  const e = c.e;
  e.targetable = false;
  e.flags |= EntFlag.Burrowed;
  b.n[1] = e.kbFactor;
  e.kbFactor = 0;
  setMode(c, b, BU_UNDER, c.p('under', 4));
  c.w.emit({ t: 'spawn', ent: e.id, how: 'burrow' });
}
function surface(c: AiCtx, b: Brain): void {
  const e = c.e;
  e.targetable = true;
  e.flags &= ~EntFlag.Burrowed;
  e.kbFactor = b.n[1];
  setMode(c, b, BU_SURFACE, c.p('surface', 5));
  c.w.vfx('burrow_emerge', e.x, e.y, 0, e.radius * 2, e.id);
}

/** Is the enemy currently below ground? */
export function isBurrowed(e: Actor): boolean {
  return (e.flags & EntFlag.Burrowed) !== 0;
}

registerAiArchetype('burrower', {
  ...BASE,
  init(c) {
    const b = initBrain(c);
    b.n[1] = c.e.kbFactor;
    if (c.p('startBurrowed', 0) > 0) {
      // dive as soon as the spawn delay is over (the first think)
      b.mode = BU_DIVE;
      b.modeEnd = 0.01;
    } else {
      b.mode = BU_SURFACE;
      b.modeEnd = c.p('surface', 5);
    }
  },
  think(c) {
    // the brain prelude must not send a burrowed enemy "home" untargetable: surface first when the target is lost
    const pre = c.ai.data as Brain;
    if (!c.target && pre.mode === BU_UNDER) surface(c, pre);
    const b = aiBegin(c);
    if (!b) return;
    const e = c.e;
    const t = c.target as Actor;
    const time = c.w.time;
    if (b.mode === BU_UNDER) {
      const reach = e.radius + t.radius + c.p('emergeDist', 1.4);
      if (c.dist <= reach || time >= b.modeEnd) {
        surface(c, b);
        const idx = findAttackWhere(c, isEmergeAttack);
        if (idx >= 0 && c.ai.state === AI_IDLE) {
          c.ai.gcd = 0;
          startAttack(c, idx);
          return hold(c, b);
        }
      } else {
        steerApproach(c, reach * 0.8, c.p('tunnelSpeed', 1.8));
        commit(c, b);
      }
      return;
    }
    if (b.mode === BU_DIVE) {
      c.ai.moveX = c.ai.moveY = 0;
      if (time >= b.modeEnd) submerge(c, b);
      return;
    }
    if (!replan(c, b)) return;
    if (time >= b.modeEnd && e.baseSpeed > 0) {
      setMode(c, b, BU_DIVE, c.p('dive', 0.6));
      playAnim(e, ANIM_BURROW, c.p('dive', 0.6));
      return hold(c, b);
    }
    if (pickAttack(c, isNotEmergeAttack)) return hold(c, b);
    meleeMove(c);
    commit(c, b);
  },
});

// ── support ──────────────────────────────────────────────────────────────────────────────────────────────────

const pack: Actor[] = [];
/**
 * Is anybody left who fights for this supporter? Other supporters do not count: two healers hiding behind each other
 * would drag the end of a wave out forever. Checked twice a second (b.n[4] = next check, b.n[5] = result).
 */
function hasFighters(c: AiCtx, b: Brain): boolean {
  if (c.w.time < b.n[4]) return b.n[5] > 0;
  b.n[4] = c.w.time + 0.5;
  b.n[5] = 0;
  const n = c.w.hash.query(c.e.x, c.e.y, 15, TEAM_ENEMY, pack);
  for (let i = 0; i < n; i++) {
    const a = pack[i];
    if (a === c.e || !a.enemyDef || !a.targetable || a.passive || a.enemyDef.ai.archetype === 'support') continue;
    b.n[5] = 1;
    break;
  }
  return b.n[5] > 0;
}

registerAiArchetype('support', {
  ...BASE,
  think(c) {
    const b = aiBegin(c);
    if (!b || !replan(c, b)) return;
    const alone = packCentroid(c, 15) === 0 || !hasFighters(c, b);
    if (alone && c.p('lastStand', 1) > 0) {
      if (pickAttack(c, isNotSupportAttack)) return hold(c, b);
      meleeMove(c);
      commit(c, b);
      return;
    }
    if (pickAttack(c, isSupportAttack) || pickAttack(c, isNotSupportAttack)) return hold(c, b);
    const min = c.p('min', 7);
    const max = c.p('max', 12);
    if (c.dist > max + 4) steerApproach(c, max);
    else steerHide(c, min, max, 2.5);
    commit(c, b);
  },
});

// ── boss ─────────────────────────────────────────────────────────────────────────────────────────────────────

registerAiArchetype('boss', {
  ...BASE,
  init(c) {
    initBrain(c);
    c.ai.turnMul = (c.p('turnRate', 240) * DEG) / ENGINE_TURN;
  },
  think(c) {
    const b = aiBegin(c);
    if (!b) return;
    const ai = c.ai;
    if (b.attacks !== b.n[0]) {
      // an attack (or a whole chain) just ended: breathing room before the next one
      b.n[0] = b.attacks;
      const gap = c.p('comboGap', 0.5);
      if (ai.gcd < gap) ai.gcd = gap;
    }
    if (!replan(c, b)) return;
    if (pickAttack(c)) return hold(c, b);
    const style = c.p('style', 0);
    const walk = c.p('walk', 1);
    if (style >= 2 || c.e.baseSpeed <= 0) ai.moveX = ai.moveY = 0;
    else if (style >= 1) steerBand(c, c.p('min', 6), c.p('max', 11), walk);
    else {
      const t = c.target as Actor;
      const stop = c.e.radius + t.radius + c.p('stop', 0.6);
      const orbit = c.p('orbit', 0);
      if (c.dist > stop + 0.2) steerApproach(c, stop, walk);
      else if (orbit > 0 && ai.gcd <= 0) steerOrbit(c, stop, orbit);
      else ai.moveX = ai.moveY = 0;
    }
    commit(c, b);
  },
});
