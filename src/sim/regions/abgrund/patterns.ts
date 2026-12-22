/** Attack patterns of the regular enemies of the Abgrund (docs/regions/abgrund.md, E-a1 … E-a6 and the point pull). */
import { DB } from '../../../data/registry';
import { P, aim, cancelBound, dropZone, predict, scheduleBlast, startWave, teleExtra, telesEnd, unbind } from '../../ai/patterns/lib';
import { registerPatternCondition } from '../../ai/select';
import { dealDamage, killActor, lastHit } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { findFreeSpot, hasLos, knockback, teleportActor } from '../../core/collision';
import { TEAM_PLAYER, type Actor, type Delayed } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { registerAttackPattern } from '../../enemies/ai';
import { enemyHitArc, enemyHitCircle, enemyHitTeam, enemyShoot, enemyStrike, enemyTelegraph } from '../../enemies/patterns';
import type { AttackCtx } from '../../enemies/types';
import { circleBlocked } from '../../movement';
import { fadeCells, fullFloor, keptCell, walkableCells, isFading } from './floor';
import { firmGround, trackPlayers, trailAt, voidNear } from './room';
import { DEG, aiParam, dist2, isBossLike, nearestPlayer, standing } from './util';
import { dragActor } from './void';

const scratch: Actor[] = [];

// ── ab_blink_slash: step through the void, then a cone ───────────────────────
registerPatternCondition('ab_blink_slash', (c) => c.los);
registerAttackPattern('ab_blink_slash', {
  begin(c) {
    const { w, e, ai } = c;
    ai.n[0] = 0;
    e.targetable = false;
    w.vfx('ab_blink', e.x, e.y, ai.aimDir, e.radius * 2, e.id);
    // chilled or slowed feet: the step falls short
    ai.n[1] = P(c, 'blink', 3) * (slowedBy(e) ? aiParam(c.def, 'blinkSlowFactor', 0.5) : 1);
  },
  windup(c, remaining) {
    const { w, e, ai } = c;
    if (ai.n[0] > 0 || c.atk.windup - remaining < P(c, 'vanish', 0.15)) return;
    ai.n[0] = 1;
    e.targetable = true;
    const t = c.target;
    if (t) {
      const dx = t.x - e.x;
      const dy = t.y - e.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      let go = Math.min(ai.n[1], Math.max(0, d - P(c, 'standoff', 1.4)));
      // walls and gaps shorten the step
      while (go > 0.2 && (circleBlocked(w.layout, e.x + (dx / d) * go, e.y + (dy / d) * go, e.radius, false) || !hasLos(w, e.x, e.y, e.x + (dx / d) * go, e.y + (dy / d) * go))) go -= 0.25;
      if (go > 0.2) {
        e.x += (dx / d) * go;
        e.y += (dy / d) * go;
      }
      ai.aimX = t.x;
      ai.aimY = t.y;
      ai.aimDir = Math.atan2(t.y - e.y, t.x - e.x);
      e.facing = ai.aimDir;
    }
    w.vfx('ab_blink', e.x, e.y, ai.aimDir, e.radius * 2, e.id);
    enemyTelegraph(c, { k: 'cone', r: P(c, 'radius', 2.6) + e.radius, half: (P(c, 'angle', 100) / 2) * DEG }, e.x, e.y, ai.aimDir, remaining, true);
  },
  fire(c) {
    const { w, e, ai } = c;
    e.targetable = true;
    const r = P(c, 'radius', 2.6) + e.radius;
    enemyHitArc(c, e.x, e.y, ai.aimDir, r, (P(c, 'angle', 100) / 2) * DEG);
    w.vfx('slash_shadow', e.x, e.y, ai.aimDir, r, e.id);
  },
  end(c) {
    c.e.targetable = true;
  },
});
const SLOWS = ['slow', 'chill'] as const;
function slowedBy(e: Actor): boolean {
  for (let i = 0; i < SLOWS.length; i++) {
    const k = DB.statuses.index(SLOWS[i]);
    if (k >= 0 && (e.statusMask & (1 << k)) !== 0) return true;
  }
  return false;
}

// ── ab_echo_shot: every bolt comes back on its lane ──────────────────────────
function echoShot(w: World, d: Delayed): void {
  if (d.teleId) w.telegraphEnd(d.teleId);
  const src = w.getAlive(d.srcId);
  if (!src || !src.enemyDef || !src.ai) return;
  const def = DB.projectiles.find(d.abilityId ?? '');
  if (!def) return;
  const ac = shotCtx;
  ac.w = w;
  ac.e = src;
  ac.amount = d.amount;
  const x = src.x;
  const y = src.y;
  // the second shadow still stands where the shot left the bow
  src.x = d.x;
  src.y = d.y;
  const atk = src.enemyDef.attacks[d.n0];
  ac.def = src.enemyDef;
  ac.atk = atk;
  ac.ai = src.ai;
  enemyShoot(ac, d.dir);
  src.x = x;
  src.y = y;
  w.vfx('ab_echo_ghost', d.x, d.y, d.dir, 1);
}
const shotCtx = { dt: 0, target: null, p: (_n: string, dflt = 0) => dflt } as unknown as AttackCtx;
function lane(c: AttackCtx, k: number, n: number): number {
  return c.ai.aimDir + (n > 1 ? (k / (n - 1) - 0.5) * P(c, 'angle', 0) * DEG : 0);
}
registerAttackPattern('ab_echo_shot', {
  begin(c) {
    const n = Math.max(1, Math.round(P(c, 'count', 1)));
    for (let k = 0; k < n; k++) {
      const shape = { k: 'rect' as const, len: P(c, 'length', 16), width: P(c, 'width', 0.6) };
      if (k === 0) enemyTelegraph(c, shape, c.e.x, c.e.y, lane(c, k, n), c.atk.windup, true);
      else teleExtra(c, shape, c.e.x, c.e.y, lane(c, k, n), c.atk.windup, true);
    }
  },
  fire(c) {
    const { w, e } = c;
    const n = Math.max(1, Math.round(P(c, 'count', 1)));
    const delay = P(c, 'echoDelay', 1);
    telesEnd(c);
    for (let k = 0; k < n; k++) {
      const dir = lane(c, k, n);
      enemyShoot(c, dir);
      const d = w.schedule(delay, echoShot);
      d.srcId = e.id;
      d.x = e.x;
      d.y = e.y;
      d.dir = dir;
      d.amount = c.amount * P(c, 'echoDmgPct', 1);
      d.abilityId = c.atk.proj ?? null;
      d.n0 = c.ai.atkIdx;
      d.teleId = w.telegraph({ k: 'rect', len: P(c, 'length', 16), width: P(c, 'width', 0.6) }, e.x, e.y, dir, delay, true, undefined, 'soul');
    }
    w.vfx('ab_echo_ghost', e.x, e.y, c.ai.aimDir, 1, e.id);
  },
  end(c, interrupted) {
    if (interrupted) telesEnd(c);
  },
});

// ── ab_rift_step: away through a rift, the scar bursts behind it ─────────────
registerPatternCondition('ab_rift_step', (c, atk) => {
  const p = nearestPlayer(c.w, c.e.x, c.e.y);
  const r = atk.range[1] + 1;
  return !!p && dist2(p.x, p.y, c.e.x, c.e.y) <= r * r;
});
registerAttackPattern('ab_rift_step', {
  begin(c) {
    // the circle outlives the windup: it warns of the eruption that follows the step
    c.ai.aimX = c.e.x;
    c.ai.aimY = c.e.y;
    scheduleBlast(c, c.atk.windup + P(c, 'delay', 0.6), c.e.x, c.e.y, P(c, 'radius', 1.8), 1, true, true);
  },
  fire(c) {
    const { w, e } = c;
    const max = P(c, 'blink', 8);
    const near = aiParam(c.def, 'stayNearRift', 6);
    let bx = e.x;
    let by = e.y;
    let best = -Infinity;
    for (let ring = max; ring >= 3; ring -= 2.5) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2 + ring;
        const x = e.x + Math.cos(a) * ring;
        const y = e.y + Math.sin(a) * ring;
        if (circleBlocked(w.layout, x, y, e.radius, false) || voidNear(w, x, y, 1.2)) continue;
        let score = 0;
        for (let i = 0; i < 2; i++) {
          const p = standing(w, i);
          if (p) score += Math.min(6, Math.sqrt(dist2(p.x, p.y, x, y)));
        }
        const own = ownRift(w, e, x, y);
        if (own < near) score += 2;
        if (score > best) {
          best = score;
          bx = x;
          by = y;
        }
      }
    }
    w.vfx('teleport_void', e.x, e.y, 0, e.radius * 2, e.id);
    teleportActor(w, e, bx, by);
    w.vfx('teleport_void', e.x, e.y, 0, e.radius * 2, e.id);
    unbind(c);
  },
  end(c, interrupted) {
    if (interrupted) cancelBound(c);
  },
});
/** Distance to the nearest rift this caller holds open (Infinity = none). */
export function ownRift(w: World, e: Actor, x: number, y: number): number {
  let d = Infinity;
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (a.alive && a.spawnedBy === e.id && a.baseSpeed <= 0) d = Math.min(d, Math.sqrt(dist2(a.x, a.y, x, y)));
  }
  return d;
}

// ── ab_trail_strike: strikes from where the partner stood ────────────────────
registerAttackPattern('ab_trail_strike', {
  begin(c) {
    const { w, e, ai } = c;
    trackPlayers(w, 0);
    const t = c.target;
    const ti = t && t.player ? t.player.index : -1;
    const back = P(c, 'trailDelay', 2);
    const r = P(c, 'radius', 2.2);
    if (ti >= 0) {
      const q = standing(w, 1 - ti) ? 1 - ti : ti;
      const s = trailAt(w, q, back);
      const g = findFreeSpot(w, s.x, s.y, e.radius, 4);
      w.vfx('ab_trail_step', e.x, e.y, 0, e.radius * 2, e.id);
      e.x = g.x;
      e.y = g.y;
      e.kx = e.ky = 0;
    }
    if (t) {
      ai.aimDir = Math.atan2(t.y - e.y, t.x - e.x);
      e.facing = ai.aimDir;
    }
    ai.n[0] = e.x;
    ai.n[1] = e.y;
    ai.n[2] = 0;
    w.vfx('ab_trail_step', e.x, e.y, ai.aimDir, e.radius * 2, e.id);
    enemyTelegraph(c, { k: 'circle', r }, e.x, e.y, 0, c.atk.windup);
    if (P(c, 'count', 1) >= 2 && ti >= 0) {
      const own = trailAt(w, ti, standing(w, 1 - ti) ? back : back * 2);
      ai.n[2] = 1;
      ai.n[3] = own.x;
      ai.n[4] = own.y;
      w.vfx('ab_echo_ghost', own.x, own.y, 0, e.radius * 2);
      teleExtra(c, { k: 'circle', r }, own.x, own.y, 0, c.atk.windup);
    }
  },
  fire(c) {
    const { w, e, ai } = c;
    const r = P(c, 'radius', 2.2);
    enemyHitCircle(c, ai.n[0], ai.n[1], r);
    w.vfx('slash_shadow', ai.n[0], ai.n[1], ai.aimDir, r, e.id);
    if (ai.n[2] > 0) {
      enemyHitCircle(c, ai.n[3], ai.n[4], r);
      w.vfx('slash_shadow', ai.n[3], ai.n[4], 0, r);
    }
    telesEnd(c);
  },
  end(c, interrupted) {
    if (interrupted) telesEnd(c);
  },
});

// ── ab_fading_slam: a slam, and the floor around it fades ────────────────────
const cells: number[] = [];
registerAttackPattern('ab_fading_slam', {
  begin(c) {
    enemyTelegraph(c, { k: 'circle', r: P(c, 'radius', 3.5) + c.e.radius * 0.5 }, c.e.x, c.e.y, 0, c.atk.windup, true);
  },
  fire(c) {
    const { w, e } = c;
    const r = P(c, 'radius', 3.5) + e.radius * 0.5;
    const n = w.queryTargets(e.x, e.y, r, enemyHitTeam(e), scratch);
    const kb = P(c, 'knockback', 0);
    for (let i = 0; i < n; i++) {
      if (scratch[i] === e) continue;
      enemyStrike(c, scratch[i], 1, HF.Aoe);
      if (kb > 0 && !lastHit.avoided) knockback(scratch[i], e.x, e.y, kb);
    }
    w.vfx(c.atk.vfx ?? 'ground_crack_void', e.x, e.y, 0, r, e.id);
    w.emit({ t: 'shake', amount: 0.35, dur: 0.3 });
    const fr = P(c, 'fadeRadius', 3.5);
    const l = w.layout;
    cells.length = 0;
    for (let y = Math.floor(e.y - fr); y <= Math.floor(e.y + fr); y++) {
      for (let x = Math.floor(e.x - fr); x <= Math.floor(e.x + fr); x++) {
        if (x < 1 || y < 1 || x >= l.w - 1 || y >= l.h - 1) continue;
        const d = dist2(x + 0.5, y + 0.5, e.x, e.y);
        const cell = y * l.w + x;
        if (d < 1.5 * 1.5 || d > fr * fr || keptCell(w, cell) || isFading(w, cell)) continue;
        cells.push(cell);
      }
    }
    if (walkableCells(w) - cells.length < fullFloor(w) * 0.6) return;
    const warn = P(c, 'fadeWarn', 2);
    if (fadeCells(w, cells, warn, P(c, 'fadeDuration', 7))) w.telegraph({ k: 'ring', r: fr, inner: 1.5 }, e.x, e.y, 0, warn, true, undefined, 'hazard');
  },
});

// ── ab_implosion: draws everybody in, then bursts ────────────────────────────
/** Drag everybody within `r` of a point towards it for one tick. */
export function suck(w: World, self: Actor | null, x: number, y: number, r: number, speed: number, team: number, dt: number, sparing = ''): void {
  const n = w.queryTargets(x, y, r, team, scratch);
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    if (t === self || t.downed || isBossLike(t) || (sparing !== '' && t.enemyDef?.id === sparing)) continue;
    const dx = x - t.x;
    const dy = y - t.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 0.35) continue;
    const f = t.player && t.player.build.hasFlag('gravity_resist') ? 0.5 : t.elite ? 0.5 : 1;
    const go = Math.min(d - 0.3, speed * f * dt);
    dragActor(w, t, (dx / d) * go, (dy / d) * go, dt);
  }
}
/** Actor.s3 of a seed that burst on its own (no fizzle afterwards). */
export const BURST = 88;
registerAttackPattern('ab_implosion', {
  begin(c) {
    const { e } = c;
    enemyTelegraph(c, { k: 'circle', r: P(c, 'radius', 3) }, e.x, e.y, 0, c.atk.windup, true);
    teleExtra(c, { k: 'ring', r: P(c, 'pullRadius', 4), inner: P(c, 'pullRadius', 4) - 0.25 }, e.x, e.y, 0, c.atk.windup, true);
    c.ai.n[0] = 0;
  },
  windup(c, remaining) {
    const { w, e, ai } = c;
    if (remaining > P(c, 'pullDuration', 1)) return;
    if (ai.n[0] === 0) {
      ai.n[0] = 1;
      w.vfx('ab_implosion_pull', e.x, e.y, 0, P(c, 'pullRadius', 4), e.id);
    }
    suck(w, e, e.x, e.y, P(c, 'pullRadius', 4), P(c, 'pullSpeed', 3.5), P(c, 'hitsEnemies', 0) > 0 ? -1 : TEAM_PLAYER, c.dt, c.def.id);
  },
  fire(c) {
    const { w, e } = c;
    telesEnd(c);
    const r = P(c, 'radius', 3);
    const n = w.queryTargets(e.x, e.y, r, P(c, 'hitsEnemies', 0) > 0 ? -1 : enemyHitTeam(e), scratch);
    const dt = DTYPE_INDEX[c.atk.dtype];
    for (let i = 0; i < n; i++) {
      const t = scratch[i];
      if (t === e) continue;
      dealDamage(w, e, t, c.amount * (t.team === e.team ? P(c, 'enemyDmgPct', 0.5) : 1), dt, HF.Aoe, c.atk.id, null);
    }
    w.vfx('explosion_arcane', e.x, e.y, 0, r);
    // other seeds nearby answer
    const cr = P(c, 'chainRadius', 5);
    for (let i = 0; i < w.actors.length; i++) {
      const o = w.actors[i];
      if (o === e || !o.alive || o.enemyDef !== e.enemyDef || !o.ai || o.ai.state !== 0 || dist2(o.x, o.y, e.x, e.y) > cr * cr) continue;
      o.s2 = w.time + P(c, 'chainDelay', 0.4);
    }
    e.s3 = BURST;
    const by = e.lastHitBy >= 0 ? w.players[e.lastHitBy] : null;
    killActor(w, e, by ? by.actor : null);
  },
  end(c, interrupted) {
    if (interrupted) telesEnd(c);
  },
});

// ── ab_gravity_well: a pull towards a point on the ground (Schwerefeld, quoted sand) ─────────────────────────
registerAttackPattern('ab_gravity_well', {
  begin(c) {
    const { w, ai } = c;
    if (c.target) {
      predict(w, c.target, P(c, 'lead', 0.3));
      ai.aimX = aim.x;
      ai.aimY = aim.y;
      const away = P(c, 'awayFromEdge', 0);
      if (away > 0 && voidNear(w, aim.x, aim.y, away)) {
        const g = firmGround(w, aim.x, aim.y, 0.5, away);
        if (dist2(g.x, g.y, aim.x, aim.y) < 9) {
          ai.aimX = g.x;
          ai.aimY = g.y;
        }
      }
    }
    enemyTelegraph(c, { k: 'circle', r: P(c, 'radius', 4) }, ai.aimX, ai.aimY, 0, c.atk.windup);
    teleExtra(c, { k: 'circle', r: P(c, 'endRadius', 2.2) }, ai.aimX, ai.aimY, 0, c.atk.windup + P(c, 'duration', 1.6));
  },
  fire(c) {
    const { w, ai } = c;
    ai.n[0] = P(c, 'duration', 1.6);
    teleExtra(c, { k: 'ring', r: P(c, 'radius', 4), inner: P(c, 'radius', 4) - 0.25 }, ai.aimX, ai.aimY, 0, ai.n[0]);
    w.vfx(c.atk.vfx ?? 'ab_gravity_well', ai.aimX, ai.aimY, 0, P(c, 'radius', 4));
  },
  active(c) {
    const { w, e, ai } = c;
    ai.n[0] -= c.dt;
    suck(w, e, ai.aimX, ai.aimY, P(c, 'radius', 4), P(c, 'pullSpeed', 3), enemyHitTeam(e), c.dt);
    if (ai.n[0] > 0) return true;
    const r = P(c, 'endRadius', 2.2);
    enemyHitCircle(c, ai.aimX, ai.aimY, r);
    w.vfx(`explosion_${c.atk.dtype}`, ai.aimX, ai.aimY, 0, r);
    if (c.atk.zone) dropZone(c, ai.aimX, ai.aimY);
    return false;
  },
  end(c) {
    telesEnd(c);
  },
});

// ── ab_reversal: a shock ring that throws back friend and foe ────────────────
registerAttackPattern('ab_reversal', {
  begin(c) {
    enemyTelegraph(c, { k: 'circle', r: P(c, 'radius', 5.5) }, c.e.x, c.e.y, 0, c.atk.windup, true);
  },
  fire(c) {
    const { w, e } = c;
    const d = startWave(c, e.x, e.y, e.radius, P(c, 'radius', 5.5), P(c, 'speed', 11));
    if (P(c, 'hitsEnemies', 0) > 0) d.team = -1;
    w.vfx(c.atk.vfx ?? 'nova_arcane', e.x, e.y, 0, P(c, 'radius', 5.5), e.id);
  },
});
