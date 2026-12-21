/**
 * Library archetypes, part 1: chaser, charger, kiter, caster, guardian, leaper, turret, bomber.
 *
 * All of them share the brain prelude (aggro, leash, stagger, stuck detection, cooldown pace), the threat based
 * target selection and staggered thinking: a plan (attack choice + movement goal) is made every ~0.1 s per
 * enemy, the movement intent is replayed in between.
 *
 * EnemyDef.ai.params (besides the common ones documented in brain.ts):
 *   chaser    stop (0.35)  extra stop distance · surround (0) 1 = take an own spot on a ring around the target ·
 *             surroundRadius · circle (1) strafe around the target while every attack is on cooldown
 *   charger   min (4.5) / max (9)  distance band held while a charge is (almost) ready · stop
 *   kiter     min (5) / max (9)    preferred distance band
 *   caster    min (6) / max (11)   distance band; stands still inside it and repositions after each cast
 *   guardian  blockArc (120°) · blockReduce (0.7) · turnRate (120 °/s) · protectRadius (8) · stop
 *   leaper    orbit (5.5)  circling distance while the leap is (almost) ready · stop
 *   turret    turnRate (90 °/s)
 *   bomber    rush (1.25)  speed factor within `rushRange` (7) of the target
 */
// the core registers minimal 'chaser' / 'kiter' archetypes; load them first so that the library versions replace them
import '../../enemies/archetypes';
import type { EnemyCategory } from '../../../data/types';
import { TEAM_ENEMY, type Actor } from '../../core/entities';
import { registerAiArchetype } from '../../enemies/ai';
import type { AiArchetypeImpl, AiCtx } from '../../enemies/types';
import { Brain, aiBegin, aiDamaged, commit, initBrain, replan, setMode, threatPick } from '../brain';
import { findAttackWhere, isChargeAttack, isNotChargeAttack, pickAttack } from '../select';
import { clearPath } from '../nav';
import { minGap, steerApproach, steerAway, steerBand, steerOrbit, steerSurround, steerTo } from '../steer';

const DEG = Math.PI / 180;
/** Engine idle turn rate in rad/s (enemies/ai.ts) that AiState.turnMul scales. */
const ENGINE_TURN = 8;

export function initDefault(c: AiCtx): void {
  initBrain(c);
}
export function pickDefault(c: AiCtx): Actor | null {
  return threatPick(c);
}
/** Stop and forget the cached movement (an attack started). */
export function hold(c: AiCtx, b: Brain): void {
  c.ai.moveX = c.ai.moveY = 0;
  b.mx = b.my = 0;
}
/** Shared parts of every library archetype. */
export const BASE: Pick<AiArchetypeImpl, 'init' | 'pickTarget' | 'onDamaged'> = { init: initDefault, pickTarget: pickDefault, onDamaged: aiDamaged };

function meleeStop(c: AiCtx): number {
  return c.e.radius + (c.target ? c.target.radius : 0.45) + c.p('stop', 0.35);
}

/** Close in for melee: surround or approach, strafe while everything is on cooldown. */
export function meleeMove(c: AiCtx, speedMul = 1): void {
  const stop = meleeStop(c);
  if (c.dist <= stop + 0.15) {
    if (c.p('circle', 1) > 0 && c.ai.gcd <= 0 && c.e.baseSpeed > 0) steerOrbit(c, stop, 0.45);
    else c.ai.moveX = c.ai.moveY = 0;
  } else if (c.p('surround', 0) > 0) steerSurround(c, stop, c.p('surroundRadius', stop + 0.4), speedMul);
  else steerApproach(c, stop, speedMul);
}

registerAiArchetype('chaser', {
  ...BASE,
  think(c) {
    const b = aiBegin(c);
    if (!b || !replan(c, b)) return;
    if (pickAttack(c)) return hold(c, b);
    meleeMove(c);
    commit(c, b);
  },
});

registerAiArchetype('charger', {
  ...BASE,
  think(c) {
    const b = aiBegin(c);
    if (!b || !replan(c, b)) return;
    if (pickAttack(c, isChargeAttack) || pickAttack(c, isNotChargeAttack)) return hold(c, b);
    const ci = findAttackWhere(c, isChargeAttack);
    if (ci >= 0 && c.ai.cds[ci] < 1.2) {
      // line up the next charge: keep the distance band with line of sight
      const atk = c.def.attacks[ci];
      const min = Math.max(c.p('min', 4.5), atk.range[0] + 1);
      steerBand(c, min, Math.max(min + 1, Math.min(c.p('max', 9), atk.range[1])));
    } else meleeMove(c);
    commit(c, b);
  },
});

registerAiArchetype('kiter', {
  ...BASE,
  think(c) {
    const b = aiBegin(c);
    if (!b || !replan(c, b)) return;
    if (pickAttack(c)) return hold(c, b);
    steerBand(c, c.p('min', 5), c.p('max', 9));
    commit(c, b);
  },
});

const CAST_HOLD = 0;
const CAST_MOVE = 1;
registerAiArchetype('caster', {
  ...BASE,
  think(c) {
    const b = aiBegin(c);
    if (!b || !replan(c, b)) return;
    if (pickAttack(c)) {
      // remember to step aside once the cast is over
      b.n[0] = 1;
      return hold(c, b);
    }
    const t = c.target as Actor;
    const min = c.p('min', 6);
    const max = c.p('max', 11);
    if (b.n[0] > 0) {
      b.n[0] = 0;
      setMode(c, b, CAST_MOVE, 0.9);
      b.planAt = c.w.time + 0.1;
    }
    if (b.mode === CAST_MOVE && c.w.time >= b.modeEnd) setMode(c, b, CAST_HOLD);
    if (c.dist < minGap(c, min)) {
      if (!steerAway(c, t.x, t.y, 1.1)) steerOrbit(c, min, 1);
    } else if (c.dist > max || !c.los) steerTo(c, t.x, t.y);
    else if (b.mode === CAST_MOVE) steerOrbit(c, (min + max) / 2, 0.7);
    else c.ai.moveX = c.ai.moveY = 0;
    commit(c, b);
  },
});

const scratch: Actor[] = [];
function isWard(cat: EnemyCategory): boolean {
  return cat === 'ranged' || cat === 'caster' || cat === 'support' || cat === 'summoner';
}
/** Nearest fragile ally (ranged / caster / support / summoner) within `radius`, or null. */
function findWard(c: AiCtx, radius: number): Actor | null {
  const n = c.w.hash.query(c.e.x, c.e.y, radius, TEAM_ENEMY, scratch);
  let best: Actor | null = null;
  let bd = Infinity;
  for (let i = 0; i < n; i++) {
    const a = scratch[i];
    if (a === c.e || !a.enemyDef || !a.targetable || !isWard(a.enemyDef.category)) continue;
    const dx = a.x - c.e.x;
    const dy = a.y - c.e.y;
    const d = dx * dx + dy * dy;
    if (d < bd || (d === bd && best !== null && a.id < best.id)) {
      bd = d;
      best = a;
    }
  }
  return best;
}

registerAiArchetype('guardian', {
  ...BASE,
  init(c) {
    initBrain(c);
    c.ai.guardHalf = (c.p('blockArc', 120) / 2) * DEG;
    c.ai.guardMul = 1 - Math.min(0.95, Math.max(0, c.p('blockReduce', 0.7)));
    c.ai.turnMul = (c.p('turnRate', 120) * DEG) / ENGINE_TURN;
  },
  think(c) {
    const b = aiBegin(c);
    if (!b || !replan(c, b)) return;
    if (pickAttack(c)) return hold(c, b);
    const t = c.target as Actor;
    const stop = meleeStop(c);
    let ward: Actor | null = null;
    if (c.dist > stop + 1.5) {
      // look for somebody to protect twice a second, not on every plan (b.n[4] = ward id, b.n[5] = next search)
      if (c.w.time >= b.n[5]) {
        b.n[5] = c.w.time + 0.5;
        const found = findWard(c, c.p('protectRadius', 8));
        b.n[4] = found ? found.id : 0;
      }
      ward = b.n[4] > 0 ? c.w.getAlive(b.n[4]) : null;
    }
    if (ward) {
      // stand between the ward and the threat
      const dx = t.x - ward.x;
      const dy = t.y - ward.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > 3.5) {
        const gx = ward.x + (dx / d) * 2.2;
        const gy = ward.y + (dy / d) * 2.2;
        const ex = gx - c.e.x;
        const ey = gy - c.e.y;
        const there = ex * ex + ey * ey <= 0.6;
        if (there || clearPath(c.w, c.e.x, c.e.y, gx, gy, c.e.radius, c.e.flying)) {
          if (there) c.ai.moveX = c.ai.moveY = 0;
          else steerTo(c, gx, gy);
          commit(c, b);
          return;
        }
      }
    }
    if (c.dist <= stop + 0.15) c.ai.moveX = c.ai.moveY = 0;
    else steerApproach(c, stop);
    commit(c, b);
  },
});

registerAiArchetype('leaper', {
  ...BASE,
  think(c) {
    const b = aiBegin(c);
    if (!b || !replan(c, b)) return;
    if (pickAttack(c, isChargeAttack) || pickAttack(c, isNotChargeAttack)) return hold(c, b);
    const li = findAttackWhere(c, isChargeAttack);
    if (li >= 0 && c.ai.cds[li] < 1.5) {
      const atk = c.def.attacks[li];
      const r = c.e.radius + (c.target as Actor).radius;
      const orbit = Math.min(Math.max(c.p('orbit', 5.5), atk.range[0] + r + 0.5), atk.range[1] + r - 0.3);
      steerOrbit(c, orbit, 0.85);
    } else meleeMove(c);
    commit(c, b);
  },
});

registerAiArchetype('turret', {
  ...BASE,
  init(c) {
    initBrain(c);
    c.ai.turnMul = (c.p('turnRate', 90) * DEG) / ENGINE_TURN;
  },
  think(c) {
    const b = aiBegin(c);
    if (!b) return;
    c.ai.moveX = c.ai.moveY = 0;
    if (!replan(c, b)) return;
    pickAttack(c);
    hold(c, b);
  },
});

registerAiArchetype('bomber', {
  ...BASE,
  think(c) {
    const b = aiBegin(c);
    if (!b || !replan(c, b)) return;
    if (pickAttack(c)) return hold(c, b);
    const t = c.target as Actor;
    steerApproach(c, c.e.radius + t.radius + c.p('stop', 0.2), c.dist < c.p('rushRange', 7) ? c.p('rush', 1.25) : 1);
    commit(c, b);
  },
});
