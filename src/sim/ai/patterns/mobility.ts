/**
 * Attack patterns, part 5 — movement attacks: charge, leap, teleport_strike. Param tables: docs/ENEMY_GUIDE.md.
 */
import { ANIM_IDS } from '../../../data/types';
import { damageProp } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { findFreeSpot, knockback, moveActor, teleportActor } from '../../core/collision';
import type { Actor } from '../../core/entities';
import { registerAttackPattern } from '../../enemies/ai';
import { enemyHitCircle, enemyHitTeam, enemyStrike, enemyTelegraph } from '../../enemies/patterns';
import type { AttackCtx } from '../../enemies/types';
import { circleBlocked } from '../../movement';
import { brainOf } from '../brain';
import { P, hitOnce, hitsClear, plant, playerTargets, pp, retele, stand, teleExtra, telesEnd } from './lib';

const scratch: Actor[] = [];
const players: Actor[] = [];
const ANIM_STUNNED = ANIM_IDS.indexOf('stunned');
/** Props smaller than this never stop a charge. */
const PILLAR_MIN_RADIUS = 0.45;

// ── charge ───────────────────────────────────────────────────────────────────────────────────────────────────

function chargeShape(c: AttackCtx): { k: 'rect'; len: number; width: number } {
  // the lane covers the charger's body at the end of the run
  return { k: 'rect', len: pp(c, 'length', 'distance', c.atk.range[1] + 2) + c.e.radius + P(c, 'width', 1.6) / 2, width: P(c, 'width', 1.6) };
}

/**
 * Obstacle check for one charge step. Returns 0 = free, 1 = wall, 2 = pillar (blocking prop).
 * Destructible props on the path break when the attack has `breaksProps`.
 */
function chargeObstacle(c: AttackCtx, x: number, y: number): number {
  const w = c.w;
  const e = c.e;
  if (circleBlocked(w.layout, x, y, e.radius, e.flying)) return 1;
  const props = w.layout.props;
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    const pr = w.propRadius(p.def) * p.scale;
    if (pr < PILLAR_MIN_RADIUS) continue;
    if (p.ent !== 0 && w.deadProps.has(p.ent)) continue;
    const dx = p.x - x;
    const dy = p.y - y;
    const min = pr + e.radius;
    if (dx * dx + dy * dy >= min * min) continue;
    if (p.ent !== 0 && pp(c, 'breaksProps', 'destroysProps', 0) > 0) {
      for (let k = 0; k < w.props.length; k++) {
        if (w.props[k].id === p.ent && w.props[k].active) damageProp(w, w.props[k], 1e9, e);
      }
    }
    return 2;
  }
  return 0;
}

/** The charge ran into a wall or pillar: the charger is dazed and exposed (see the weak_point boss mechanic). */
function crash(c: AttackCtx, stun: number): void {
  const e = c.e;
  const w = c.w;
  const b = brainOf(c.ai);
  // a dazed charger does not continue its combo
  c.ai.noChain = true;
  if (b) {
    b.staggerUntil = w.time + stun;
    b.exposedUntil = w.time + stun;
  } else c.ai.gcd = Math.max(c.ai.gcd, stun);
  e.anim = ANIM_STUNNED;
  e.animSeq = (e.animSeq + 1) & 0xffff;
  e.animDur = stun;
  e.animT = stun;
  w.vfx('impact_wall', e.x, e.y, c.ai.aimDir, e.radius * 2, e.id);
  w.emit({ t: 'shake', amount: 0.5, dur: 0.25 });
  w.emit({ t: 'float', text: 'Benommen!', x: e.x, y: e.y, style: 'good' });
}

registerAttackPattern('charge', {
  begin(c) {
    c.ai.n[4] = 0;
    enemyTelegraph(c, chargeShape(c), c.e.x, c.e.y, c.ai.aimDir, c.atk.windup, false);
  },
  windup(c, remaining) {
    // follow the target until shortly before the run, then commit and show the final lane
    const lock = Math.min(c.atk.windup, Math.max(0.3, P(c, 'lockTime', 0.4)));
    const t = c.target;
    const ai = c.ai;
    if (remaining > lock) {
      if (t) {
        ai.aimDir = Math.atan2(t.y - c.e.y, t.x - c.e.x);
        c.e.facing = ai.aimDir;
      }
    } else if (ai.n[4] === 0) {
      ai.n[4] = 1;
      plant(c);
      retele(c, chargeShape(c), c.e.x, c.e.y, ai.aimDir, remaining, false);
    } else stand(c);
  },
  fire(c) {
    const ai = c.ai;
    ai.n[0] = pp(c, 'length', 'distance', c.atk.range[1] + 2);
    ai.n[1] = 0; // victims actually hit (a dodged pass does not count)
    hitsClear(c);
    c.w.vfx(c.atk.vfx ?? 'charge_dust', c.e.x, c.e.y, ai.aimDir, 1, c.e.id);
  },
  active(c) {
    const e = c.e;
    const ai = c.ai;
    const w = c.w;
    const dir = ai.aimDir;
    const cx = Math.cos(dir);
    const cy = Math.sin(dir);
    let step = Math.max(2, P(c, 'speed', 14)) * c.dt;
    if (step > ai.n[0]) step = ai.n[0];
    e.facing = dir;
    const hit = chargeObstacle(c, e.x + cx * (step + 0.1), e.y + cy * (step + 0.1));
    if (hit !== 0) {
      const stun = pp(c, 'wallStun', 'stunSelfOnWall', 0);
      // a charge that found its mark does not daze the charger (unless stunAlways)
      if (stun > 0 && (ai.n[1] === 0 || P(c, 'stunAlways', 0) > 0)) crash(c, stun);
      return false;
    }
    moveActor(w, e, cx * step, cy * step);
    ai.n[0] -= step;
    const half = P(c, 'width', 1.6) / 2;
    const n = w.queryTargets(e.x, e.y, half + 0.2, enemyHitTeam(e), scratch);
    const kb = P(c, 'knockback', 0);
    for (let i = 0; i < n; i++) {
      const t = scratch[i];
      if (t === e) continue;
      // only what lies ahead or beside the charger — never somebody it already left behind
      if ((t.x - e.x) * cx + (t.y - e.y) * cy < -t.radius) continue;
      if (!hitOnce(c, t.id)) continue;
      // dodged (dash i-frames, barrier): the charger keeps running and may still crash into the wall
      if (enemyStrike(c, t, 1, HF.Melee) <= 0) continue;
      ai.n[1]++;
      if (kb > 0) knockback(t, e.x - cx, e.y - cy, kb);
    }
    return ai.n[0] > 0.01;
  },
});

// ── leap ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** Jump onto the target's position: landing circle announced for windup + air time. */
registerAttackPattern('leap', {
  begin(c) {
    const e = c.e;
    const ai = c.ai;
    const max = pp(c, 'maxDist', 'maxDistance', P(c, 'maxRange', c.atk.range[1] + 1.5)) + e.radius;
    let dx = ai.aimX - e.x;
    let dy = ai.aimY - e.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > max) {
      dx = (dx / d) * max;
      dy = (dy / d) * max;
    }
    // land next to the victim, not inside it
    const spot = findFreeSpot(c.w, e.x + dx, e.y + dy, e.radius, 3, false);
    ai.aimX = spot.x;
    ai.aimY = spot.y;
    ai.n[3] = 0;
    const air = Math.max(0.2, P(c, 'airTime', 0.5));
    teleExtra(c, { k: 'circle', r: P(c, 'radius', 2.2) }, ai.aimX, ai.aimY, 0, c.atk.windup + air, false);
  },
  fire(c) {
    const ai = c.ai;
    ai.n[0] = c.e.x;
    ai.n[1] = c.e.y;
    ai.n[2] = 0;
    ai.n[3] = 1;
  },
  active(c) {
    const e = c.e;
    const ai = c.ai;
    const air = Math.max(0.2, P(c, 'airTime', 0.5));
    ai.n[2] += c.dt;
    const k = Math.min(1, ai.n[2] / air);
    e.x = ai.n[0] + (ai.aimX - ai.n[0]) * k;
    e.y = ai.n[1] + (ai.aimY - ai.n[1]) * k;
    e.z = Math.sin(Math.PI * k) * P(c, 'height', 1.6);
    e.facing = ai.aimDir;
    if (k < 1) return true;
    e.z = 0;
    ai.n[3] = 0;
    telesEnd(c);
    const r = P(c, 'radius', 2.2);
    enemyHitCircle(c, e.x, e.y, r, 1, HF.Melee | HF.Aoe);
    c.w.vfx(c.atk.vfx ?? `slam_${c.atk.dtype}`, e.x, e.y, 0, r);
    return false;
  },
  end(c, interrupted) {
    telesEnd(c);
    const e = c.e;
    if (interrupted && c.ai.n[3] > 0) {
      // knocked out of the air: come down where it is
      e.z = 0;
      teleportActor(c.w, e, e.x, e.y);
    }
    e.z = 0;
  },
});

// ── teleport_strike ──────────────────────────────────────────────────────────────────────────────────────────

function strikeTarget(c: AttackCtx): Actor | null {
  if (pp(c, 'pickWeakest', 'targetLowestHp', 0) > 0) {
    const n = playerTargets(c.w, players);
    let best: Actor | null = null;
    for (let i = 0; i < n; i++) if (!best || players[i].hp / players[i].maxHp < best.hp / best.maxHp) best = players[i];
    if (best) return best;
  }
  return c.target;
}

/** Choose the point behind the victim and announce the strike there. */
function strikeAim(c: AttackCtx, dur: number): void {
  const e = c.e;
  const ai = c.ai;
  const t = strikeTarget(c);
  const r = P(c, 'radius', 2.2);
  if (t) {
    const off = pp(c, 'behind', 'offset', 1.2) + t.radius + e.radius;
    const spot = findFreeSpot(c.w, t.x - Math.cos(t.facing) * off, t.y - Math.sin(t.facing) * off, e.radius, 3, e.flying);
    ai.aimX = spot.x;
    ai.aimY = spot.y;
    ai.aimDir = Math.atan2(t.y - ai.aimY, t.x - ai.aimX);
  }
  teleExtra(c, { k: 'circle', r }, ai.aimX, ai.aimY, 0, dur, false);
}

function strikeNow(c: AttackCtx): void {
  const e = c.e;
  const ai = c.ai;
  telesEnd(c);
  c.w.vfx('blink_out', e.x, e.y, 0, 1);
  teleportActor(c.w, e, ai.aimX, ai.aimY);
  e.facing = ai.aimDir;
  const r = P(c, 'radius', 2.2);
  // the circle was announced around the chosen point; strike exactly there
  enemyHitCircle(c, ai.aimX, ai.aimY, r, 1, HF.Melee | HF.Aoe);
  c.w.vfx(c.atk.vfx ?? `slash_${c.atk.dtype}`, e.x, e.y, ai.aimDir, r, e.id);
}

registerAttackPattern('teleport_strike', {
  begin(c) {
    strikeAim(c, c.atk.windup);
  },
  fire(c) {
    strikeNow(c);
    const ai = c.ai;
    ai.n[0] = Math.max(1, Math.round(P(c, 'repeats', 1))) - 1;
    ai.n[1] = Math.max(0.45, P(c, 'repeatDelay', 0.6));
    if (ai.n[0] > 0) strikeAim(c, ai.n[1]);
  },
  active(c) {
    const ai = c.ai;
    if (ai.n[0] <= 0) return false;
    ai.n[1] -= c.dt;
    if (ai.n[1] > 0) return true;
    strikeNow(c);
    ai.n[0]--;
    if (ai.n[0] <= 0) return false;
    ai.n[1] = Math.max(0.45, P(c, 'repeatDelay', 0.6));
    strikeAim(c, ai.n[1]);
    return true;
  },
  end(c) {
    telesEnd(c);
  },
});
