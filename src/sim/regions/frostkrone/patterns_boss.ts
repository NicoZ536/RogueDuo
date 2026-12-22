/**
 * Attack patterns of the two wardens and of Ylvara (docs/regions/frostkrone.md, section a):
 *   fk_tail_sweep, fk_burrow_emerge, fk_breath_lanes            Frostwyrm
 *   fk_halberd_combo, fk_ice_prison_cast, fk_ice_wave           Tjark (the last two also Ylvara)
 *   fk_twin_rings, fk_gefrierblick, fk_storm_push               Ylvara
 *   fk_storm_circle, fk_wiegenlied, fk_gletschersturz           parameter carriers: run by the mechanics in
 *                                                               ./wyrm.ts and ./ylvara.ts, never picked
 */
import { DB } from '../../../data/registry';
import { SIM_DT } from '../../../shared/ids';
import { DEG, P, atkStatuses, clampX, clampY, endBound, freeTelegraph, playerTargets, retele, scheduleLines, startLineWave, startWave, teleExtra, telesEnd } from '../../ai/patterns/lib';
import { registerPatternCondition } from '../../ai/select';
import { EntFlag } from '../../api';
import { spawnZone } from '../../abilities/zones';
import { dealDamage } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { applyHitStatuses } from '../../combat/hits';
import { applyStatusId, hasStatus } from '../../combat/status';
import { findFreeSpot, knockback, moveActor } from '../../core/collision';
import { TEAM_PLAYER, type Actor, type Delayed } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { registerAttackPattern } from '../../enemies/ai';
import { enemyHitArc, enemyShoot, enemyStrike, enemyTelegraph } from '../../enemies/patterns';
import type { AttackCtx } from '../../enemies/types';

import { aimWall, buildWall, stomp } from './patterns';
import { imprison, imprisoned } from './prison';
import { addCold, coverRay, firmTile } from './room';
import { TAU, ablePlayers, angDiff, animIdx, ap, dist2, nearestPlayer, playAnim } from './util';

const players: Actor[] = [];
const scratch: Actor[] = [];
const ANIM_BURROW = animIdx('burrow');

/** Direction limited to `max` radians away from `from`. */
export function turnBy(from: number, to: number, max: number): number {
  const d = angDiff(to, from);
  return from + (d > max ? max : d < -max ? -max : d);
}

// ── fk_tail_sweep: params radius (from the body), arc, knockback ─────────────
// n[0] facing before the swing: only what stands behind him is in reach of the tail

registerPatternCondition('fk_tail_sweep', (c, atk) => {
  const rear = ap(atk, 'rearArc', 200) * DEG;
  return Math.abs(angDiff(c.dir, c.e.facing)) > Math.PI - rear / 2;
});
registerAttackPattern('fk_tail_sweep', {
  begin(c) {
    c.e.facing = c.ai.aimDir + Math.PI; // he does not turn round for this
    const r = P(c, 'radius', 5) + c.e.radius;
    enemyTelegraph(c, { k: 'cone', r, half: (P(c, 'arc', 200) * DEG) / 2 }, c.e.x, c.e.y, c.ai.aimDir, c.atk.windup, false);
  },
  fire(c) {
    const e = c.e;
    const r = P(c, 'radius', 5) + e.radius;
    const half = (P(c, 'arc', 200) * DEG) / 2;
    const n = c.w.queryTargets(e.x, e.y, r, TEAM_PLAYER, scratch);
    for (let i = 0; i < n; i++) {
      const t = scratch[i];
      if (Math.abs(angDiff(Math.atan2(t.y - e.y, t.x - e.x), c.ai.aimDir)) > half) continue;
      if (enemyStrike(c, t, 1, HF.Melee) > 0) knockback(t, e.x, e.y, P(c, 'knockback', 14));
    }
    c.w.vfx(c.atk.vfx ?? 'slash_physical_big', e.x, e.y, c.ai.aimDir, r, e.id);
  },
});

// ── fk_burrow_emerge ─────────────────────────────────────────────────────────
// n[0] step (0 dives, 1 travels, 2 circle follows, 3 circle fixed) · n[1] target id · n[2] old kbFactor

function burrowEnd(e: Actor, kb: number): void {
  if ((e.flags & EntFlag.Burrowed) === 0) return;
  e.flags &= ~EntFlag.Burrowed;
  e.targetable = true;
  e.kbFactor = kb;
}
registerAttackPattern('fk_burrow_emerge', {
  begin(c) {
    const ai = c.ai;
    ai.atkT = P(c, 'submergeTime', 0.8) + P(c, 'travelTime', 1.4) + c.atk.windup;
    ai.atkDur = ai.atkT;
    ai.n[0] = 0;
    ai.n[1] = c.target ? c.target.id : 0;
    ai.n[2] = c.e.kbFactor;
    playAnim(c.e, ANIM_BURROW, P(c, 'submergeTime', 0.8));
  },
  windup(c, remaining) {
    const w = c.w;
    const e = c.e;
    const ai = c.ai;
    let t = w.getAlive(ai.n[1]);
    if (!t || t.downed) t = nearestPlayer(w, e.x, e.y);
    const under = P(c, 'travelTime', 1.4) + c.atk.windup;
    if (ai.n[0] === 0 && remaining <= under) {
      ai.n[0] = 1;
      e.flags |= EntFlag.Burrowed;
      e.targetable = false;
      e.kbFactor = 0;
      w.emit({ t: 'spawn', ent: e.id, how: 'burrow' });
    }
    if (ai.n[0] === 0) return;
    e.invulnT = Math.max(e.invulnT, 0.1);
    const lock = P(c, 'trackUntil', 0.5);
    if (t && ai.n[0] < 3) {
      ai.aimX = clampX(w, t.x);
      ai.aimY = clampY(w, t.y);
      // the ridge in the snow shows the way
      const d = Math.sqrt(dist2(e.x, e.y, ai.aimX, ai.aimY));
      const step = Math.min(d, (d / Math.max(0.2, remaining - lock)) * c.dt);
      if (d > 0.01) {
        e.x += ((ai.aimX - e.x) / d) * step;
        e.y += ((ai.aimY - e.y) / d) * step;
        e.facing = Math.atan2(ai.aimY - e.y, ai.aimX - e.x);
      }
      if (w.tick % 8 === 0) w.vfx('fk_snow_ridge', e.x, e.y, e.facing, e.radius * 1.4);
    }
    if (ai.n[0] === 1 && remaining <= c.atk.windup) {
      ai.n[0] = 2;
      ai.teleId = t ? freeTelegraph(c, { k: 'circle', r: P(c, 'radius', 3) }, ai.aimX, ai.aimY, 0, c.atk.windup, t.id) : 0;
    } else if (ai.n[0] === 2 && remaining <= lock) {
      ai.n[0] = 3;
      const at = findFreeSpot(w, ai.aimX, ai.aimY, Math.min(e.radius, 1.2), 5, false);
      ai.aimX = e.x = at.x;
      ai.aimY = e.y = at.y;
      retele(c, { k: 'circle', r: P(c, 'radius', 3) }, ai.aimX, ai.aimY, 0, Math.max(0.05, remaining), false);
    }
  },
  fire(c) {
    const e = c.e;
    const ai = c.ai;
    const w = c.w;
    burrowEnd(e, ai.n[2]);
    e.x = ai.aimX;
    e.y = ai.aimY;
    stomp(c, e.x, e.y, P(c, 'radius', 3));
    w.vfx(c.atk.vfx ?? 'ground_crack_frost', e.x, e.y, 0, P(c, 'radius', 3), e.id);
    w.vfx('burrow_emerge', e.x, e.y, 0, e.radius * 2, e.id);
    w.emit({ t: 'shake', amount: 0.5, dur: 0.35, x: e.x, y: e.y });
    const n = Math.round(P(c, 'shardCount', 8));
    for (let i = 0; i < n; i++) enemyShoot(c, e.facing + ((i + 0.5) / n) * TAU, undefined, P(c, 'shardDmgMul', 0.4));
  },
  end(c) {
    burrowEnd(c.e, c.ai.n[2]);
  },
});

// ── fk_breath_lanes ──────────────────────────────────────────────────────────
// Actor.s3 counts the casts: the axis changes from one to the next

/** Slippery ground along a lane after it was swept: ref = zone def, n0 length, n1 spacing, n2 duration. */
function iceLane(w: World, d: Delayed): void {
  const zone = DB.zones.find(d.ref as string);
  if (!zone) return;
  const cx = Math.cos(d.dir);
  const cy = Math.sin(d.dir);
  for (let o = d.n1 / 2; o < d.n0; o += d.n1) {
    const x = d.x + cx * o;
    const y = d.y + cy * o;
    if (firmTile(w.tile(x, y))) spawnZone(w, zone, null, x, y, 0, d.n2);
  }
}
export function dropIce(c: AttackCtx, delay: number, x: number, y: number, dir: number, len: number): void {
  if (!c.atk.zone) return;
  const d = c.w.schedule(delay, iceLane);
  d.ref = c.atk.zone;
  d.x = x;
  d.y = y;
  d.dir = dir;
  d.n0 = len;
  d.n1 = P(c, 'iceSpacing', 5);
  d.n2 = P(c, 'iceDuration', 8);
}
function laneSet(c: AttackCtx, vertical: boolean, lanes: number, first: number): void {
  const w = c.w;
  const l = w.layout;
  const n = playerTargets(w, players);
  const t = n > 0 ? players[w.rng.ai.int(0, n - 1)] : null;
  const width = P(c, 'laneWidth', 3);
  const step = width + P(c, 'laneGap', 3.5);
  const across = vertical ? l.w : l.h;
  const base = t ? (vertical ? t.x : t.y) : across / 2;
  let k = 0;
  // the first lane runs over somebody, the others alternate to its left and right
  for (let i = 0; k < lanes && i < lanes * 3; i++) {
    const off = base + (i % 2 === 1 ? 1 : -1) * Math.ceil(i / 2) * step;
    if (off < 2 || off > across - 2) continue;
    const delay = c.atk.windup + (first + k) * P(c, 'stagger', 0.5);
    k++;
    const x = vertical ? off : 0;
    const y = vertical ? 0 : off;
    const dir = vertical ? Math.PI / 2 : 0;
    const len = vertical ? l.h : l.w;
    scheduleLines(c, delay, x, y, dir, len, width, 1, 1, true);
    dropIce(c, delay + 0.05, x, y, dir, len);
  }
}
registerAttackPattern('fk_breath_lanes', {
  begin(c) {
    const cast = c.e.s3++;
    const lanes = Math.max(1, Math.round(P(c, 'lanes', 3)));
    const vertical = cast % 2 === 1;
    laneSet(c, vertical, lanes, 0);
    if (P(c, 'cross', 0) > 0) laneSet(c, !vertical, lanes, 0);
  },
  fire() {},
  end(c, interrupted) {
    endBound(c, interrupted);
  },
});

// ── fk_halberd_combo ─────────────────────────────────────────────────────────
// n[0] beat (1 back-hand, 2 thrust) · n[1] seconds to its hit

function advance(c: AttackCtx): void {
  const e = c.e;
  const t = c.target;
  if (t && P(c, 'retarget', 1) > 0) c.ai.aimDir = Math.atan2(t.y - e.y, t.x - e.x);
  e.facing = c.ai.aimDir;
  const room = t ? Math.sqrt(dist2(t.x, t.y, e.x, e.y)) - e.radius - t.radius - 0.2 : 0;
  const step = Math.min(P(c, 'step', 1.2), Math.max(0, room));
  if (step > 0) moveActor(c.w, e, Math.cos(c.ai.aimDir) * step, Math.sin(c.ai.aimDir) * step);
}
registerAttackPattern('fk_halberd_combo', {
  begin(c) {
    advance(c);
    enemyTelegraph(c, { k: 'cone', r: P(c, 'radius', 4.2) + c.e.radius, half: (P(c, 'arc1', 120) * DEG) / 2 }, c.e.x, c.e.y, c.ai.aimDir, c.atk.windup, false);
  },
  fire(c) {
    beatHit(c, 0);
    startBeat(c, 1);
  },
  active(c) {
    const ai = c.ai;
    c.e.facing = ai.aimDir;
    ai.n[1] -= c.dt;
    if (ai.n[1] > 0) return true;
    if (ai.teleId) c.w.telegraphEnd(ai.teleId);
    ai.teleId = 0;
    beatHit(c, ai.n[0]);
    if (ai.n[0] >= 2) return false;
    startBeat(c, 2);
    return true;
  },
  end(c) {
    if (c.ai.teleId) c.w.telegraphEnd(c.ai.teleId);
    c.ai.teleId = 0;
  },
});
function startBeat(c: AttackCtx, beat: number): void {
  const e = c.e;
  const gap = Math.max(0.45, P(c, 'interval', 0.65));
  c.ai.n[0] = beat;
  c.ai.n[1] = gap;
  advance(c);
  if (beat === 1) enemyTelegraph(c, { k: 'cone', r: P(c, 'radius', 4.2) + e.radius, half: (P(c, 'arc2', 170) * DEG) / 2 }, e.x, e.y, c.ai.aimDir, gap, false);
  else enemyTelegraph(c, { k: 'rect', len: P(c, 'thrustLength', 7.5) + e.radius, width: P(c, 'thrustWidth', 1.4) }, e.x, e.y, c.ai.aimDir, gap, false);
}
function beatHit(c: AttackCtx, beat: number): void {
  const e = c.e;
  const dir = c.ai.aimDir;
  if (beat < 2) {
    const r = P(c, 'radius', 4.2) + e.radius;
    enemyHitArc(c, e.x, e.y, dir, r, (P(c, beat === 0 ? 'arc1' : 'arc2', 140) * DEG) / 2, 1, HF.Melee);
    c.w.vfx(c.atk.vfx ?? 'slash_frost', e.x, e.y, dir, r, e.id);
    return;
  }
  const len = P(c, 'thrustLength', 7.5) + e.radius;
  lineHit(c, e.x, e.y, dir, len, P(c, 'thrustWidth', 1.4) / 2, P(c, 'thrustDmgMul', 1.3));
  c.w.vfx('pillar_frost', e.x, e.y, dir, len, e.id);
}
function lineHit(c: AttackCtx, x: number, y: number, dir: number, len: number, half: number, mul: number): number {
  const cx = Math.cos(dir);
  const cy = Math.sin(dir);
  const n = c.w.queryTargets(x + (cx * len) / 2, y + (cy * len) / 2, len / 2 + half, TEAM_PLAYER, scratch);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    const along = (t.x - x) * cx + (t.y - y) * cy;
    if (along < 0 || along > len + t.radius || Math.abs(-(t.x - x) * cy + (t.y - y) * cx) > half + t.radius) continue;
    enemyStrike(c, t, mul, HF.Melee);
    k++;
  }
  return k;
}

// ── fk_ice_prison_cast ───────────────────────────────────────────────────────
// n[0] victim id · n[1] 1 = circle fixed

/** A living player who is not caught already (`not` = never this one). */
function preyOf(w: World, not: number): Actor | null {
  const n = playerTargets(w, players);
  let k = 0;
  for (let i = 0; i < n; i++) if (players[i].player && players[i].id !== not && !imprisoned(w, players[i].id)) players[k++] = players[i];
  return k > 0 ? players[w.rng.ai.int(0, k - 1)] : null;
}
registerPatternCondition('fk_ice_prison_cast', (c) => preyOf(c.w, 0) !== null);
function caught(c: { w: World }, t: Actor | null, x: number, y: number, r: number): t is Actor {
  if (!t || t.downed || !t.alive || t.invulnT > 0 || (t.player && t.player.dashT > 0)) return false;
  return dist2(t.x, t.y, x, y) <= (r + t.radius * 0.5) * (r + t.radius * 0.5);
}
/** Second circle of the double prison: it closes on the other player. n0 victim, n1 phase, n2 windup, n3 lock. */
function chainPrison(w: World, d: Delayed): void {
  const boss = w.getAlive(d.srcId);
  if (!boss || !boss.enemyDef) return;
  const t = w.getAlive(d.n0);
  if (d.n1 === 0) {
    if (!t || t.downed || imprisoned(w, t.id)) return;
    d.n1 = 1;
    d.teleId = w.telegraph({ k: 'circle', r: d.radius }, t.x, t.y, 0, d.n2, true, t.id, 'boss');
    d.fn = chainPrison;
    d.t = d.n2 - d.n3;
    return;
  }
  if (d.teleId) w.telegraphEnd(d.teleId);
  if (d.n1 === 1) {
    if (!t) return;
    d.n1 = 2;
    d.x = t.x;
    d.y = t.y;
    d.teleId = w.telegraph({ k: 'circle', r: d.radius }, d.x, d.y, 0, d.n3, true, undefined, 'boss');
    d.fn = chainPrison;
    d.t = d.n3;
    return;
  }
  w.vfx('shatter_frost', d.x, d.y, 0, d.radius);
  const atk = boss.enemyDef.attacks.find((a) => a.id === d.abilityId);
  if (atk && caught({ w }, t, d.x, d.y, d.radius)) imprison(w, boss, atk, t, d.amount);
}
registerAttackPattern('fk_ice_prison_cast', {
  begin(c) {
    const t = preyOf(c.w, 0) ?? c.target;
    c.ai.n[0] = t ? t.id : 0;
    c.ai.n[1] = 0;
    if (!t) return;
    c.ai.aimX = t.x;
    c.ai.aimY = t.y;
    c.e.facing = c.ai.aimDir = Math.atan2(t.y - c.e.y, t.x - c.e.x);
    c.ai.teleId = freeTelegraph(c, { k: 'circle', r: P(c, 'radius', 1.6) }, t.x, t.y, 0, c.atk.windup, t.id);
  },
  windup(c, remaining) {
    const ai = c.ai;
    if (ai.n[1] > 0) return;
    const t = c.w.getAlive(ai.n[0]);
    if (t) {
      ai.aimX = t.x;
      ai.aimY = t.y;
    }
    if (remaining > P(c, 'trackUntil', 0.35)) return;
    ai.n[1] = 1;
    retele(c, { k: 'circle', r: P(c, 'radius', 1.6) }, ai.aimX, ai.aimY, 0, Math.max(0.05, remaining), false);
  },
  fire(c) {
    const w = c.w;
    const ai = c.ai;
    const t = w.getAlive(ai.n[0]);
    const r = P(c, 'radius', 1.6);
    if (caught(c, t, ai.aimX, ai.aimY, r)) imprison(w, c.e, c.atk, t, c.amount);
    else w.vfx('shatter_frost', ai.aimX, ai.aimY, 0, r);
    if (P(c, 'chain', 1) < 2 || ablePlayers(w) < 2) return;
    let other = 0;
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (p && p.up && p.actor.id !== ai.n[0]) other = p.actor.id;
    }
    if (!other) return;
    const d = w.schedule(P(c, 'chainDelay', 2.5), chainPrison);
    d.srcId = c.e.id;
    d.n0 = other;
    d.n2 = c.atk.windup;
    d.n3 = P(c, 'trackUntil', 0.35);
    d.radius = r;
    d.amount = c.amount;
    d.abilityId = c.atk.id;
  },
});

// ── fk_ice_wave ──────────────────────────────────────────────────────────────
// params: count, interval, width (0 = whole room), speed, travel, gap, rotateEach, iceDuration
// n[0..3] gap position per wave · n[4] direction of the first wave

const waves = { x: 0, y: 0, dir: 0, len: 0, width: 0 };
function wavePose(c: AttackCtx, k: number): void {
  const w = c.w;
  const travel = P(c, 'travel', 16);
  const width = P(c, 'width', 3);
  const dir = c.ai.n[4] + k * P(c, 'rotateEach', 0) * DEG;
  waves.dir = dir;
  waves.len = travel;
  if (width > 0) {
    waves.x = c.e.x;
    waves.y = c.e.y;
    waves.width = width;
    return;
  }
  const m = w.layout.tags.center ?? { x: w.layout.w / 2, y: w.layout.h / 2 };
  waves.x = m.x - (Math.cos(dir) * travel) / 2;
  waves.y = m.y - (Math.sin(dir) * travel) / 2;
  waves.width = Math.max(w.layout.w, w.layout.h);
}
/** Show where a wave will roll: one rectangle, or two with the gap between them. */
function waveTele(w: World, d: Delayed): void {
  const cx = Math.cos(d.dir);
  const cy = Math.sin(d.dir);
  const half = d.radius / 2;
  if (d.n1 <= 0) {
    w.telegraph({ k: 'rect', len: d.n0, width: d.radius }, d.x, d.y, d.dir, d.n3, true, undefined, 'boss');
    return;
  }
  for (let s = -1; s <= 1; s += 2) {
    const edge = d.n2 + (s * d.n1) / 2;
    const width = s > 0 ? half - edge : edge + half;
    if (width <= 0.2) continue;
    const mid = s > 0 ? edge + width / 2 : edge - width / 2;
    w.telegraph({ k: 'rect', len: d.n0, width }, d.x - cy * mid, d.y + cx * mid, d.dir, d.n3, true, undefined, 'boss');
  }
}
function announceWave(c: AttackCtx, k: number, delay: number, dur: number): void {
  wavePose(c, k);
  const d = c.w.schedule(delay, waveTele);
  d.x = waves.x;
  d.y = waves.y;
  d.dir = waves.dir;
  d.radius = waves.width;
  d.n0 = waves.len;
  d.n1 = P(c, 'gap', 0);
  d.n2 = c.ai.n[k];
  d.n3 = dur;
}
const waveCount = (c: AttackCtx): number => Math.min(4, Math.max(1, Math.round(P(c, 'count', 1))));
registerAttackPattern('fk_ice_wave', {
  begin(c) {
    c.ai.n[4] = c.ai.aimDir;
    for (let k = 0; k < waveCount(c); k++) c.ai.n[k] = P(c, 'gap', 0) > 0 ? c.w.rng.ai.range(-8, 8) : 0;
    announceWave(c, 0, 0, c.atk.windup);
  },
  fire(c) {
    const gap = P(c, 'gap', 0);
    const every = P(c, 'interval', 1.6);
    const speed = Math.max(1, P(c, 'speed', 11));
    for (let k = 0; k < waveCount(c); k++) {
      const delay = k * every;
      const lead = Math.min(c.atk.windup, delay);
      if (k > 0) announceWave(c, k, delay - lead, lead);
      wavePose(c, k);
      startLineWave(c, waves.x, waves.y, waves.dir, waves.len, waves.width, speed, delay, 1, gap > 0 ? 1 : 0, gap, -c.ai.n[k]);
      const v = c.w.schedule(delay, waveVfx);
      v.x = waves.x;
      v.y = waves.y;
      v.dir = waves.dir;
      v.radius = waves.len;
      v.vfx = c.atk.vfx ?? 'pillar_frost';
      if (gap <= 0) dropIce(c, delay + (waves.len / speed) * 0.6, waves.x, waves.y, waves.dir, waves.len);
    }
  },
});
function waveVfx(w: World, d: Delayed): void {
  if (d.vfx) w.vfx(d.vfx, d.x, d.y, d.dir, d.radius);
}

// ── fk_twin_rings ────────────────────────────────────────────────────────────

/** Contracting front: n0 radius now, n1 speed. Everybody is hit once, when it passes over him. */
function shrink(w: World, d: Delayed): void {
  const src = w.getAlive(d.srcId);
  if (!src) return;
  const prev = d.n0;
  const cur = Math.max(0, prev - d.n1 * SIM_DT);
  const n = w.queryTargets(d.x, d.y, prev + 1, TEAM_PLAYER, scratch);
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    const edge = Math.sqrt(dist2(t.x, t.y, d.x, d.y)) + t.radius;
    if (edge > prev || edge <= cur) continue;
    dealDamage(w, src, t, d.amount, DTYPE_INDEX[d.dtype], HF.Aoe, d.abilityId, null);
    if (d.statuses && t.alive) applyHitStatuses(w, src, t, d.statuses);
  }
  d.n0 = cur;
  if (cur > 0) {
    d.fn = shrink;
    d.t = 0;
  }
}
registerAttackPattern('fk_twin_rings', {
  begin(c) {
    const e = c.e;
    const r = P(c, 'outerRadius', 17);
    const band = P(c, 'ringWidth', 1.5);
    teleExtra(c, { k: 'ring', r: e.radius + band, inner: e.radius }, e.x, e.y, 0, c.atk.windup);
    teleExtra(c, { k: 'ring', r, inner: r - band }, e.x, e.y, 0, c.atk.windup + P(c, 'delayIn', 0.4));
  },
  fire(c) {
    const e = c.e;
    const w = c.w;
    const r = P(c, 'outerRadius', 17);
    const out = Math.max(1, P(c, 'speedOut', 8));
    const inn = Math.max(1, P(c, 'speedIn', 6));
    const late = P(c, 'delayIn', 0.4);
    startWave(c, e.x, e.y, e.radius, r, out);
    const d = w.schedule(late, shrink);
    d.srcId = e.id;
    d.x = e.x;
    d.y = e.y;
    d.amount = c.amount;
    d.dtype = c.atk.dtype;
    d.abilityId = c.atk.id;
    d.statuses = atkStatuses(c.atk);
    d.n0 = r;
    d.n1 = inn;
    w.telegraph({ k: 'ring', r, inner: e.radius }, e.x, e.y, 0, Math.max(r / out, late + r / inn), true, undefined, 'boss');
    w.vfx('ring_wave_out', e.x, e.y, 0, r, e.id);
    w.vfx('ring_wave_in', e.x, e.y, 0, r, e.id);
  },
  end(c, interrupted) {
    if (interrupted) telesEnd(c);
  },
});

// ── fk_gefrierblick ──────────────────────────────────────────────────────────
// n[4] seconds left · n[5] next tick · n[6], n[7] exposure per player · Actor.s2 1 = the wall comes first

/** The player without cover, otherwise the nearer one. */
function gazeTarget(c: AttackCtx): Actor | null {
  const e = c.e;
  const n = playerTargets(c.w, players);
  let best: Actor | null = null;
  let bs = Infinity;
  for (let i = 0; i < n; i++) {
    const t = players[i];
    if (!t.player) continue;
    const d = Math.sqrt(dist2(t.x, t.y, e.x, e.y));
    const covered = coverRay(c.w, e.x, e.y, Math.atan2(t.y - e.y, t.x - e.x), d) < d - 0.3;
    const s = d + (covered ? 100 : 0);
    if (s < bs) {
      bs = s;
      best = t;
    }
  }
  return best;
}
/** Length of the beam from the boss' centre. */
function gazeLen(c: AttackCtx): number {
  const max = P(c, 'length', 26);
  return P(c, 'blockedByTall', 1) > 0 ? coverRay(c.w, c.e.x, c.e.y, c.ai.aimDir, max) : max;
}
function gazeTurn(c: AttackCtx): void {
  const t = gazeTarget(c);
  if (t) c.ai.aimDir = turnBy(c.ai.aimDir, Math.atan2(t.y - c.e.y, t.x - c.e.x), P(c, 'turnRate', 28) * DEG * c.dt);
  c.e.facing = c.ai.aimDir;
}
registerAttackPattern('fk_gefrierblick', {
  begin(c) {
    const t = gazeTarget(c);
    if (t) c.e.facing = c.ai.aimDir = Math.atan2(t.y - c.e.y, t.x - c.e.x);
    c.e.s2 = 0;
    c.ai.n[6] = c.ai.n[7] = 0;
    if (P(c, 'wallFirst', 0) > 0) {
      c.e.s2 = 1;
      const lead = P(c, 'wallWindup', 1.2);
      c.ai.atkT += lead;
      c.ai.atkDur += lead;
      aimWall(c, 0, P(c, 'wallThickness', 1.4), lead);
      return;
    }
    enemyTelegraph(c, { k: 'rect', len: gazeLen(c), width: P(c, 'width', 1.6) }, c.e.x, c.e.y, c.ai.aimDir, c.atk.windup, false);
  },
  windup(c, remaining) {
    if (c.e.s2 > 0) {
      if (remaining > c.atk.windup) return;
      c.e.s2 = 0;
      telesEnd(c);
      buildWall(c, P(c, 'wallThickness', 1.4), P(c, 'wallDuration', 8), P(c, 'wallHits', 6), P(c, 'wallFireHitMul', 3));
      c.ai.n[6] = c.ai.n[7] = 0;
      const t = gazeTarget(c);
      if (t) c.e.facing = c.ai.aimDir = Math.atan2(t.y - c.e.y, t.x - c.e.x);
    }
    gazeTurn(c);
    if (c.w.tick % 6 === 0 && remaining > 0.05) retele(c, { k: 'rect', len: gazeLen(c), width: P(c, 'width', 1.6) }, c.e.x, c.e.y, c.ai.aimDir, remaining, false);
  },
  fire(c) {
    c.ai.n[4] = P(c, 'duration', 5);
    c.ai.n[5] = 0;
  },
  active(c) {
    const w = c.w;
    const ai = c.ai;
    const e = c.e;
    gazeTurn(c);
    const len = gazeLen(c);
    const width = P(c, 'width', 1.6);
    if (w.tick % 6 === 0) {
      retele(c, { k: 'rect', len, width }, e.x, e.y, ai.aimDir, 0.16, false);
      w.vfx(c.atk.vfx ?? 'beam_frost', e.x, e.y, ai.aimDir, len, e.id);
    }
    const every = Math.max(0.05, P(c, 'tickInterval', 0.25));
    ai.n[5] -= c.dt;
    if (ai.n[5] <= 0) {
      ai.n[5] += every;
      const cx = Math.cos(ai.aimDir);
      const cy = Math.sin(ai.aimDir);
      const n = playerTargets(w, players);
      let inside = 0;
      for (let i = 0; i < n; i++) {
        const t = players[i];
        const along = (t.x - e.x) * cx + (t.y - e.y) * cy;
        if (along < 0 || along > len + t.radius || Math.abs(-(t.x - e.x) * cy + (t.y - e.y) * cx) > width / 2 + t.radius) continue;
        // whoever is frozen already has paid: the rest of the gaze only grazes him
        if (enemyStrike(c, t, hasStatus(t, 'freeze') ? P(c, 'frozenMul', 0.3) : 1, HF.Spell | HF.NoCrit) <= 0 || !t.player || !t.alive) continue;
        const k = t.player.index;
        inside |= 1 << k;
        ai.n[6 + k] += every;
        addCold(w, k, P(c, 'coldPerSec', 8) * every);
        if (ai.n[6 + k] < P(c, 'freezeAfter', 2)) continue;
        ai.n[6 + k] = 0;
        applyStatusId(w, t, 'freeze', 1, P(c, 'freezeDuration', 2), e);
      }
      for (let k = 0; k < 2; k++) if ((inside & (1 << k)) === 0) ai.n[6 + k] = Math.max(0, ai.n[6 + k] - P(c, 'exposureDecay', 1) * every);
    }
    ai.n[4] -= c.dt;
    return ai.n[4] > 0;
  },
  end(c) {
    telesEnd(c);
    if (c.ai.teleId) c.w.telegraphEnd(c.ai.teleId);
    c.ai.teleId = 0;
    c.e.s2 = 0;
  },
});

// ── fk_storm_push: wind from the coffin outwards ─────────────────────────────
// params: radius, push (m over the whole duration), duration, tickInterval · n[0] left, n[1] next tick

registerAttackPattern('fk_storm_push', {
  begin(c) {
    const o = c.w.layout.tags.coffin ?? c.e;
    teleExtra(c, { k: 'circle', r: P(c, 'radius', 18) }, o.x, o.y, 0, c.atk.windup);
  },
  fire(c) {
    telesEnd(c);
    c.ai.n[0] = P(c, 'duration', 3);
    c.ai.n[1] = 0;
    const o = c.w.layout.tags.coffin ?? c.e;
    c.w.vfx(c.atk.vfx ?? 'fk_blizzard_front', o.x, o.y, 0, P(c, 'radius', 18));
  },
  active(c) {
    const w = c.w;
    const ai = c.ai;
    const o = w.layout.tags.coffin ?? c.e;
    const r = P(c, 'radius', 18);
    const dur = Math.max(0.2, P(c, 'duration', 3));
    const v = (P(c, 'push', 7) / dur) * c.dt;
    ai.n[1] -= c.dt;
    const hit = ai.n[1] <= 0;
    if (hit) ai.n[1] += Math.max(0.1, P(c, 'tickInterval', 0.5));
    const n = playerTargets(w, players);
    for (let i = 0; i < n; i++) {
      const t = players[i];
      const d = Math.sqrt(dist2(t.x, t.y, o.x, o.y));
      if (d > r || d < 0.1) continue;
      const dir = Math.atan2(t.y - o.y, t.x - o.x);
      if (coverRay(w, o.x, o.y, dir, d) < d - 0.2) continue; // lee
      if (!t.player || (t.player.dashT <= 0 && !imprisoned(w, t.id))) moveActor(w, t, Math.cos(dir) * v, Math.sin(dir) * v);
      if (hit) enemyStrike(c, t, 1, HF.Aoe | HF.NoCrit);
    }
    ai.n[0] -= c.dt;
    return ai.n[0] > 0;
  },
  end(c) {
    telesEnd(c);
  },
});

// ── parameter carriers ───────────────────────────────────────────────────────

for (const id of ['fk_storm_circle', 'fk_wiegenlied', 'fk_gletschersturz']) registerAttackPattern(id, { fire() {} });

