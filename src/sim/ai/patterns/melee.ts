/**
 * Attack patterns, part 1 — close combat: melee_arc, thrust, slam, sweep, cross, line.
 * Param tables: docs/ENEMY_GUIDE.md. Angles are degrees, `arc` is always the full opening angle.
 *
 * 'melee_arc' replaces the minimal core pattern of the same name (enemies/patterns.ts) with a superset:
 * aliases, lunge and multi-hit chains.
 */
import { turnTowards } from '../../../shared/math';
import { killActor } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { moveActor } from '../../core/collision';
import { registerAttackPattern } from '../../enemies/ai';
import { enemyHitArc, enemyHitCircle, enemyHitLine, enemyHitTeam, enemyStrike, enemyTelegraph } from '../../enemies/patterns';
import type { AttackCtx } from '../../enemies/types';
import type { Actor } from '../../core/entities';
import { knockback } from '../../core/collision';
import { DEG, P, dropZone, hitOnce, hitsClear, pp, scheduleLines, teleExtra, telesEnd } from './lib';

const scratch: Actor[] = [];

function arcRadius(c: AttackCtx): number {
  return pp(c, 'radius', 'reach', c.atk.range[1] + 0.6) + c.e.radius;
}
function arcHalf(c: AttackCtx): number {
  return (pp(c, 'arc', 'angle', 100) / 2) * DEG;
}

/** Step forward (lunge) without running through the target, then strike the arc. */
function swing(c: AttackCtx): void {
  const e = c.e;
  const ai = c.ai;
  const lunge = P(c, 'lunge', 0);
  if (lunge > 0) {
    let step = lunge;
    const t = c.target;
    if (t) {
      const gap = Math.sqrt((t.x - e.x) * (t.x - e.x) + (t.y - e.y) * (t.y - e.y)) - e.radius - t.radius - 0.15;
      if (gap < step) step = gap > 0 ? gap : 0;
    }
    if (step > 0) moveActor(c.w, e, Math.cos(ai.aimDir) * step, Math.sin(ai.aimDir) * step);
  }
  const r = arcRadius(c);
  enemyHitArc(c, e.x, e.y, ai.aimDir, r, arcHalf(c));
  c.w.vfx(c.atk.vfx ?? `slash_${c.atk.dtype}`, e.x, e.y, ai.aimDir, r, e.id);
}

/** Follow-up hits re-aim by at most 45° and get their own telegraph. */
function nextSwing(c: AttackCtx, delay: number): void {
  const e = c.e;
  const ai = c.ai;
  const t = c.target;
  if (t) ai.aimDir = turnTowards(ai.aimDir, Math.atan2(t.y - e.y, t.x - e.x), 45 * DEG);
  e.facing = ai.aimDir;
  enemyTelegraph(c, { k: 'cone', r: arcRadius(c) + P(c, 'lunge', 0), half: arcHalf(c) }, e.x, e.y, ai.aimDir, delay, true);
}

registerAttackPattern('melee_arc', {
  begin(c) {
    enemyTelegraph(c, { k: 'cone', r: arcRadius(c) + P(c, 'lunge', 0), half: arcHalf(c) }, c.e.x, c.e.y, c.ai.aimDir, c.atk.windup, true);
  },
  fire(c) {
    swing(c);
    const ai = c.ai;
    ai.n[0] = Math.max(1, Math.round(P(c, 'hits', 1))) - 1;
    ai.n[1] = pp(c, 'hitDelay', 'hitInterval', 0.45);
    if (ai.n[0] > 0) nextSwing(c, ai.n[1]);
  },
  active(c) {
    const ai = c.ai;
    if (ai.n[0] <= 0) return false;
    ai.n[1] -= c.dt;
    if (ai.n[1] > 0) return true;
    if (ai.teleId) {
      c.w.telegraphEnd(ai.teleId);
      ai.teleId = 0;
    }
    swing(c);
    ai.n[0]--;
    if (ai.n[0] <= 0) return false;
    ai.n[1] = pp(c, 'hitDelay', 'hitInterval', 0.45);
    nextSwing(c, ai.n[1]);
    return true;
  },
});

registerAttackPattern('thrust', {
  begin(c) {
    const len = P(c, 'length', c.atk.range[1] + 1.2) + c.e.radius;
    enemyTelegraph(c, { k: 'rect', len, width: P(c, 'width', 1.2) }, c.e.x, c.e.y, c.ai.aimDir, c.atk.windup, true);
  },
  fire(c) {
    const e = c.e;
    const dir = c.ai.aimDir;
    const len = P(c, 'length', c.atk.range[1] + 1.2) + e.radius;
    const kb = P(c, 'knockback', 0);
    const n = c.w.queryTargets(e.x + (Math.cos(dir) * len) / 2, e.y + (Math.sin(dir) * len) / 2, len / 2 + 1, enemyHitTeam(e), scratch);
    // strike first (the telegraph starts at the pre-lunge position), then follow through
    const hits = enemyHitLine(c, e.x, e.y, dir, len, P(c, 'width', 1.2) / 2, 1, HF.Melee);
    if (kb > 0 && hits > 0) for (let i = 0; i < n; i++) if (scratch[i].lastDamagedT === c.w.time) knockback(scratch[i], e.x, e.y, kb);
    c.w.vfx(c.atk.vfx ?? `thrust_${c.atk.dtype}`, e.x, e.y, dir, len, e.id);
    const lunge = P(c, 'lunge', 0);
    if (lunge > 0) {
      let step = lunge;
      const t = c.target;
      if (t) {
        const gap = Math.sqrt((t.x - e.x) * (t.x - e.x) + (t.y - e.y) * (t.y - e.y)) - e.radius - t.radius - 0.15;
        if (gap < step) step = gap > 0 ? gap : 0;
      }
      if (step > 0) moveActor(c.w, e, Math.cos(dir) * step, Math.sin(dir) * step);
    }
  },
});

/** Centre of a slam: on the enemy, `offset` metres ahead, or on the target's position (atTarget). */
function slamCentre(c: AttackCtx): void {
  const e = c.e;
  const ai = c.ai;
  if (P(c, 'atTarget', 0) > 0 && c.target) {
    // ai.aimX / aimY already hold the target position (locked at the start of the windup)
    return;
  }
  const off = P(c, 'offset', 0);
  ai.aimX = e.x + Math.cos(ai.aimDir) * off;
  ai.aimY = e.y + Math.sin(ai.aimDir) * off;
}

registerAttackPattern('slam', {
  begin(c) {
    const e = c.e;
    const r = P(c, 'radius', 3);
    const inner = P(c, 'inner', 0);
    slamCentre(c);
    const follow = P(c, 'atTarget', 0) <= 0 && P(c, 'offset', 0) === 0;
    const x = follow ? e.x : c.ai.aimX;
    const y = follow ? e.y : c.ai.aimY;
    if (inner > 0) enemyTelegraph(c, { k: 'ring', r, inner }, x, y, 0, c.atk.windup, follow);
    else enemyTelegraph(c, { k: 'circle', r }, x, y, 0, c.atk.windup, follow);
  },
  windup(c) {
    // lit fuse: keep walking at the target while the circle follows (bombers)
    const mf = P(c, 'moveFactor', 0);
    const t = c.target;
    if (mf <= 0 || !t) return;
    const e = c.e;
    const dx = t.x - e.x;
    const dy = t.y - e.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < e.radius + t.radius + 0.1) return;
    c.ai.moveX = dx / d;
    c.ai.moveY = dy / d;
    c.ai.moveMul = mf;
    e.facing = Math.atan2(dy, dx);
  },
  fire(c) {
    const e = c.e;
    const r = P(c, 'radius', 3);
    const inner = P(c, 'inner', 0);
    const follow = P(c, 'atTarget', 0) <= 0 && P(c, 'offset', 0) === 0;
    const x = follow ? e.x : c.ai.aimX;
    const y = follow ? e.y : c.ai.aimY;
    if (inner > 0) {
      const kb = P(c, 'knockback', 0);
      const n = c.w.queryTargets(x, y, r, enemyHitTeam(e), scratch);
      for (let i = 0; i < n; i++) {
        const t = scratch[i];
        if (t === e) continue;
        const d = Math.sqrt((t.x - x) * (t.x - x) + (t.y - y) * (t.y - y));
        if (d + t.radius < inner) continue;
        enemyStrike(c, t, 1, HF.Aoe);
        if (kb > 0) knockback(t, x, y, kb);
      }
    } else enemyHitCircle(c, x, y, r, 1, HF.Aoe | HF.Melee);
    c.w.vfx(c.atk.vfx ?? `slam_${c.atk.dtype}`, x, y, 0, r);
    const shake = P(c, 'shake', 0);
    if (shake > 0) c.w.emit({ t: 'shake', amount: shake, dur: 0.3 });
    if (c.atk.zone) dropZone(c, x, y);
    if (pp(c, 'suicide', 'selfDestruct', 0) > 0 && e.alive) {
      // blowing itself up grants nothing
      e.xp = 0;
      killActor(c.w, e, null);
    }
  },
});

/**
 * A blade drawn across an arc over `sweepTime`: the whole arc is telegraphed during the windup, every target is
 * hit once at the moment the blade passes it.
 */
registerAttackPattern('sweep', {
  begin(c) {
    const ai = c.ai;
    let dirSign = pp(c, 'direction', 'dir', 0);
    if (dirSign === 0) {
      // alternate
      ai.strafe = -ai.strafe;
      dirSign = ai.strafe;
    }
    ai.n[1] = dirSign >= 0 ? 1 : -1;
    const r = pp(c, 'radius', 'reach', c.atk.range[1] + 1) + c.e.radius;
    enemyTelegraph(c, { k: 'cone', r, half: (pp(c, 'arc', 'angle', 180) / 2) * DEG }, c.e.x, c.e.y, ai.aimDir, c.atk.windup, true);
  },
  fire(c) {
    c.ai.n[0] = 0;
    hitsClear(c);
  },
  active(c) {
    const e = c.e;
    const ai = c.ai;
    const dur = Math.max(0.05, pp(c, 'sweepTime', 'duration', 0.5));
    const arc = pp(c, 'arc', 'angle', 180) * DEG;
    const r = pp(c, 'radius', 'reach', c.atk.range[1] + 1) + e.radius;
    const prev = ai.n[0];
    const cur = Math.min(1, prev + c.dt / dur);
    ai.n[0] = cur;
    // blade angle relative to the aim: from -arc/2 to +arc/2 (or mirrored)
    const a0 = (prev - 0.5) * arc * ai.n[1];
    const a1 = (cur - 0.5) * arc * ai.n[1];
    const lo = Math.min(a0, a1);
    const hi = Math.max(a0, a1);
    const kb = P(c, 'knockback', 0);
    const n = c.w.queryTargets(e.x, e.y, r, enemyHitTeam(e), scratch);
    for (let i = 0; i < n; i++) {
      const t = scratch[i];
      if (t === e) continue;
      const dx = t.x - e.x;
      const dy = t.y - e.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      let rel = Math.atan2(dy, dx) - ai.aimDir;
      rel = ((rel + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const pad = d > 0.01 ? Math.atan2(t.radius, d) : Math.PI;
      if (rel + pad < lo || rel - pad > hi || Math.abs(rel) > arc / 2 + pad) continue;
      if (!hitOnce(c, t.id)) continue;
      enemyStrike(c, t, 1, HF.Melee | HF.Aoe);
      if (kb > 0) knockback(t, e.x, e.y, kb);
    }
    e.facing = ai.aimDir + a1;
    if (cur >= 1) {
      e.facing = ai.aimDir;
      c.w.vfx(c.atk.vfx ?? `slash_${c.atk.dtype}_big`, e.x, e.y, ai.aimDir, r, e.id);
      return false;
    }
    return true;
  },
});

/**
 * Line strikes through a point. 'line' = one line through the point (2 arms), 'cross' = 4 arms.
 * The lines appear when the cast finishes and strike `delay` seconds later; `waves` repeats with a rotation.
 */
function linesBegin(c: AttackCtx): void {
  const e = c.e;
  // cast marker on the caster; the damaging lines get their own telegraphs at the hit moment of the cast
  teleExtra(c, { k: 'circle', r: e.radius + 0.6 }, e.x, e.y, 0, c.atk.windup, true);
}
function linesFire(c: AttackCtx, dfltArms: number): void {
  telesEnd(c);
  const ai = c.ai;
  if (P(c, 'atSelf', 0) > 0 || !c.target) {
    ai.aimX = c.e.x;
    ai.aimY = c.e.y;
  } else {
    ai.aimX = c.target.x;
    ai.aimY = c.target.y;
  }
  ai.n[0] = Math.max(1, Math.round(P(c, 'waves', 1)));
  ai.n[1] = 0;
  ai.n[2] = ai.aimDir + P(c, 'rotateDeg', 0) * DEG;
  ai.n[3] = dfltArms;
}
function linesActive(c: AttackCtx): boolean {
  const ai = c.ai;
  ai.n[1] -= c.dt;
  if (ai.n[1] > 0) return true;
  const arms = Math.max(1, Math.round(P(c, 'arms', ai.n[3])));
  scheduleLines(c, Math.max(0.45, P(c, 'delay', 0.8)), ai.aimX, ai.aimY, ai.n[2], P(c, 'length', 9), P(c, 'width', 1.4), arms);
  ai.n[0]--;
  ai.n[1] = pp(c, 'waveInterval', 'interval', 0.9);
  ai.n[2] += P(c, 'rotateEach', 180 / arms) * DEG;
  return ai.n[0] > 0;
}
function linesEnd(c: AttackCtx): void {
  telesEnd(c);
}
registerAttackPattern('line', { begin: linesBegin, fire: (c) => linesFire(c, 2), active: linesActive, end: linesEnd });
registerAttackPattern('cross', { begin: linesBegin, fire: (c) => linesFire(c, 4), active: linesActive, end: linesEnd });
