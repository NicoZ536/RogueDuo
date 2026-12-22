/**
 * Brains of the two wardens and the king: the library 'boss' archetype with the rules of docs/regions/
 * versunkenes_reich.md (e) — the Gezeitenwächter stays in his chamber, Dame Irmeline keeps her distance and never
 * forgets the grab, the king sits, spares the small chair and only knows three blows while he is grounded.
 */
import type { BossDef, EnemyAttackDef } from '../../../data/types';
import { BASE, hold } from '../../ai/archetypes/basic';
import { aiBegin, commit, initBrain, replan, type Brain } from '../../ai/brain';
import { pickAttack, startAttack, attackUsable } from '../../ai/select';
import { steerApproach, steerBand, steerTo } from '../../ai/steer';
import { HF } from '../../combat/flags';
import type { Actor } from '../../core/entities';
import type { World } from '../../core/world';
import { aiAttackAllowed } from '../../enemies/ai';
import { registerEnemyScript } from '../../enemies/scripts';
import type { AiArchetypeImpl, AiCtx } from '../../enemies/types';
import { setArena, stepArenaWater } from './arena_water';
import { audienceRunning, endAudience, stepAudience } from './patterns_boss';
import { bossParam, chairAngle } from './util';

const DEG = Math.PI / 180;
const ENGINE_TURN = 8;

function initBoss(c: AiCtx): void {
  initBrain(c);
  c.ai.turnMul = (c.p('turnRate', 240) * DEG) / ENGINE_TURN;
}
/** Prelude shared by all three: breathing room between two attacks, staggered plans. */
function ready(c: AiCtx): Brain | null {
  const b = aiBegin(c);
  if (!b) return null;
  if (b.attacks !== b.n[0]) {
    b.n[0] = b.attacks;
    const gap = c.p('comboGap', 0.5);
    if (c.ai.gcd < gap) c.ai.gcd = gap;
  }
  return replan(c, b) ? b : null;
}

/** The arena follows the phase even where no phase script sets it (first phase, test rooms). */
function stepPhaseArena(w: World, e: Actor): void {
  const def = e.enemyDef as BossDef;
  const ai = e.ai;
  if (ai && ai.phase === 0 && w.tick % 30 === 0) {
    const st = def.phases[0].arenaState;
    if (st) setArena(w, st, false);
  }
  stepArenaWater(w);
}

// ── Gezeitenwächter ──────────────────────────────────────────────────────────────────────────────────────────

const TIDE_WARDEN: AiArchetypeImpl = {
  ...BASE,
  init: initBoss,
  think(c) {
    const b = ready(c);
    if (b) {
      if (pickAttack(c)) hold(c, b);
      else {
        const stop = c.e.radius + (c.target as Actor).radius + c.p('stop', 0.6);
        if (c.dist > stop + 0.2) steerApproach(c, stop);
        else c.ai.moveX = c.ai.moveY = 0;
        commit(c, b);
      }
    }
    // the tripod does not climb the quays: the tags mark the walls of his chamber
    const n = c.w.layout.tags.chamber_n;
    const s = c.w.layout.tags.chamber_s;
    if (n && c.ai.moveY < 0 && c.e.y - c.e.radius <= n.y) c.ai.moveY = 0;
    if (s && c.ai.moveY > 0 && c.e.y + c.e.radius >= s.y) c.ai.moveY = 0;
  },
};
registerEnemyScript('vr_mb_gezeitenwaechter', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = TIDE_WARDEN;
  },
  tick: stepPhaseArena,
});

// ── Dame Irmeline ────────────────────────────────────────────────────────────────────────────────────────────

const isHold = (atk: EnemyAttackDef): boolean => atk.pattern === 'vr_hold_under';
const LADY: AiArchetypeImpl = {
  ...BASE,
  init: initBoss,
  think(c) {
    const b = ready(c);
    if (!b) return;
    if (c.e.s1 > 0) {
      // the grab is overdue: close in to its range and lunge
      const a = c.def.attacks;
      for (let i = 0; i < a.length; i++) {
        if (!isHold(a[i]) || !aiAttackAllowed(c.w, c.def, c.ai, a[i])) continue;
        if (c.ai.gcd <= 0 && attackUsable(c, i)) {
          startAttack(c, i);
          return hold(c, b);
        }
        steerBand(c, a[i].range[0] + 1.6, a[i].range[1] - 1, 1.15);
        commit(c, b);
        return;
      }
    }
    if (pickAttack(c)) return hold(c, b);
    // she drifts at a polite distance and comes closer for the veil
    if (b.n[1] <= c.w.time) {
      b.n[1] = c.w.time + 2.5 + c.w.rng.ai.next() * 2;
      b.n[2] = c.w.rng.ai.next() < 0.45 ? 1 : 0;
    }
    if (b.n[2] > 0) steerApproach(c, c.e.radius + 2.6);
    else steerBand(c, c.p('min', 4), c.p('max', 8), 0.9);
    commit(c, b);
  },
};
registerEnemyScript('vr_mb_ertrunkene_hofdame', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = LADY;
  },
  tick: stepPhaseArena,
  onDamaged(_w, e, src, amount, hf) {
    // direct hits while she holds somebody under (pattern vr_hold_under counts them)
    if (src && src.ownerPlayer >= 0 && (hf & (HF.Dot | HF.Zone)) === 0 && amount > 0) e.s0++;
  },
});

// ── the king ─────────────────────────────────────────────────────────────────────────────────────────────────

const GROUNDED = new Set(['zepterhieb', 'kronenklingen', 'gnadenstoss', 'weiter_hieb']);
const AIMED = new Set(['beam', 'charge', 'shot', 'spread']);

/** Attack filter: the small chair, the grounded king, the eternal audience. */
function kingMay(atk: EnemyAttackDef, c: AiCtx): boolean {
  const e = c.e;
  if (e.s0 > c.w.time && !GROUNDED.has(atk.id)) return false;
  if (audienceRunning(e, c.w) && (atk.pattern === 'vr_decree' || atk.pattern === 'vr_summon')) return false;
  if (AIMED.has(atk.pattern)) {
    const chair = c.w.layout.tags.chair;
    if (chair) {
      const sweep = Math.max(0, atk.params.sweep ?? 0) * DEG;
      const reach = (atk.params.length ?? 10) + 2;
      const far = Math.hypot(chair.x - e.x, chair.y - e.y);
      if (far < reach && chairAngle(c.w, e, c.dir) < bossParam(c.def, 'chair_avoidArc', 25) * DEG + sweep) return false;
    }
  }
  return true;
}
const KING: AiArchetypeImpl = {
  ...BASE,
  init: initBoss,
  pickTarget(c) {
    const pick = BASE.pickTarget?.(c) ?? null;
    // phase IV: his attention wanders after every second blow
    if (c.ai.phase < 3 || !pick || pick.ownerPlayer < 0) return pick;
    const b = c.ai.data as Brain;
    if (b.attacks - b.n[3] < 2) return c.w.getAlive(c.ai.targetId) ?? pick;
    b.n[3] = b.attacks;
    const other = c.w.playerActor(pick.ownerPlayer === 0 ? 1 : 0);
    const cur = c.ai.targetId;
    if (other && other.alive && !other.downed && other.targetable && other.id !== cur) return other;
    return pick;
  },
  think(c) {
    const b = ready(c);
    if (!b) return;
    // phase III lives on the arena lightning: it comes as soon as it is ready
    if (c.ai.phase === 2 && c.ai.gcd <= 0) {
      const a = c.def.attacks;
      for (let i = 0; i < a.length; i++) {
        if (a[i].pattern !== 'vr_arena_lightning' || !aiAttackAllowed(c.w, c.def, c.ai, a[i]) || !kingMay(a[i], c) || !attackUsable(c, i)) continue;
        startAttack(c, i);
        return hold(c, b);
      }
    }
    if (pickAttack(c, kingMay)) return hold(c, b);
    const seated = c.ai.phase < bossParam(c.def, 'seatedPhases', 0);
    if (seated || c.e.s0 > c.w.time) {
      c.ai.moveX = c.ai.moveY = 0;
      hold(c, b);
      return;
    }
    const chair = c.w.layout.tags.chair;
    const t = c.target as Actor;
    const stop = c.e.radius + t.radius + c.p('stop', 0.8);
    if (c.dist > stop + 0.2) {
      steerApproach(c, stop);
      // he walks around the bubble, never through it
      if (chair) {
        const nx = c.e.x + c.ai.moveX * 0.8;
        const ny = c.e.y + c.ai.moveY * 0.8;
        const keep = c.e.radius + 2;
        if (Math.hypot(nx - chair.x, ny - chair.y) < keep) {
          const side = (c.e.x - chair.x) * (t.y - chair.y) - (c.e.y - chair.y) * (t.x - chair.x) > 0 ? 1 : -1;
          const rx = (c.e.x - chair.x) / (Math.hypot(c.e.x - chair.x, c.e.y - chair.y) || 1);
          const ry = (c.e.y - chair.y) / (Math.hypot(c.e.x - chair.x, c.e.y - chair.y) || 1);
          steerTo(c, c.e.x - ry * side * 1.5 + rx * 0.4, c.e.y + rx * side * 1.5 + ry * 0.4);
        }
      }
    } else c.ai.moveX = c.ai.moveY = 0;
    commit(c, b);
  },
};
registerEnemyScript('boss_letzter_koenig', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = KING;
    e.s0 = 0;
  },
  tick(w, e, dt) {
    stepPhaseArena(w, e);
    stepAudience(w, e, dt);
  },
  onDeath(w, e) {
    endAudience(w, e);
  },
});
