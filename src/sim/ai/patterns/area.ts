/**
 * Attack patterns, part 2 — area denial and displacement: ground_aoe, wave, trail, mine (alias trap),
 * mark_target, pull, push. Param tables: docs/ENEMY_GUIDE.md.
 */
import { DB } from '../../../data/registry';
import { removeZone, spawnZone, zoneContains } from '../../abilities/zones';
import { lastHit } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { knockback, pullTowards } from '../../core/collision';
import { TEAM_ENEMY, TEAM_PLAYER, type Actor, type Delayed, type Zone } from '../../core/entities';
import type { World } from '../../core/world';
import { registerAttackPattern } from '../../enemies/ai';
import { enemyHitTeam, enemyStrike, enemyTelegraph } from '../../enemies/patterns';
import type { AttackCtx } from '../../enemies/types';
import { registerPatternCondition } from '../select';
import {
  DEG,
  P,
  aim,
  atkStatuses,
  clampX,
  clampY,
  countZones,
  dropZone,
  playerTargets,
  pp,
  predict,
  rawBlast,
  recallAtk,
  rememberAtk,
  scheduleBlast,
  startLineWave,
  startWave,
  teleExtra,
  teleStyle,
  telesEnd,
} from './lib';
import { inCone } from '../../../shared/math';

const scratch: Actor[] = [];
const players: Actor[] = [];

// ── ground_aoe ───────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Delayed circles. After the cast (windup) marker i appears at i × stagger and explodes `delay` seconds later.
 * `perTarget` places that many markers on every living player (the first on the predicted position), otherwise
 * `count` markers go to the current target.
 */
function groundMarker(c: AttackCtx, index: number): void {
  const w = c.w;
  const per = Math.round(pp(c, 'perTarget', 'perPlayer', P(c, 'atPlayers', 0)));
  const spread = P(c, 'spread', 3);
  const lead = P(c, 'lead', 0.35);
  const delay = Math.max(0.45, P(c, 'delay', Math.max(0.7, c.atk.windup)));
  const r = P(c, 'radius', 2.5);
  const zone = !!c.atk.zone;
  let t: Actor | null = c.target;
  let first = index === 0;
  if (per > 0) {
    const n = playerTargets(w, players);
    if (n === 0) return;
    t = players[index % n];
    first = index < n;
  }
  let x = c.ai.aimX;
  let y = c.ai.aimY;
  if (t) {
    predict(w, t, first ? lead : lead * 0.5);
    x = aim.x;
    y = aim.y;
  }
  if (!first && spread > 0) {
    const a = w.rng.ai.next() * Math.PI * 2;
    const d = (0.35 + 0.65 * w.rng.ai.next()) * spread;
    x = clampX(w, x + Math.cos(a) * d);
    y = clampY(w, y + Math.sin(a) * d);
  }
  scheduleBlast(c, delay, x, y, r, 1, false, zone);
}

registerAttackPattern('ground_aoe', {
  begin(c) {
    const e = c.e;
    teleExtra(c, { k: 'circle', r: e.radius + 0.6 }, e.x, e.y, 0, c.atk.windup, true);
  },
  fire(c) {
    telesEnd(c);
    const ai = c.ai;
    const per = Math.round(pp(c, 'perTarget', 'perPlayer', P(c, 'atPlayers', 0)));
    const total = per > 0 ? per * Math.max(1, playerTargets(c.w, players)) : Math.max(1, Math.round(P(c, 'count', 1)));
    ai.n[0] = total * Math.max(1, Math.round(P(c, 'waves', 1)));
    ai.n[1] = 0;
    ai.n[2] = 0;
    ai.n[3] = total;
  },
  active(c) {
    const ai = c.ai;
    ai.n[1] -= c.dt;
    while (ai.n[1] <= 0 && ai.n[2] < ai.n[0]) {
      groundMarker(c, ai.n[2] % ai.n[3]);
      ai.n[2]++;
      const endOfWave = ai.n[2] % ai.n[3] === 0;
      const gap = endOfWave ? P(c, 'waveInterval', 1) : pp(c, 'stagger', 'interval', 0.25);
      ai.n[1] += gap > 0 ? gap : 0;
      if (gap <= 0 && ai.n[2] >= ai.n[0]) break;
    }
    return ai.n[2] < ai.n[0];
  },
  end(c) {
    telesEnd(c);
  },
});

// ── wave ─────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Radial form (default): a ring expanding from the caster that must be dashed through (or avoided through a gap).
 * Linear form (param `length`): a wall of `width` metres travelling `length` metres along the aim.
 */
registerAttackPattern('wave', {
  begin(c) {
    const e = c.e;
    const ai = c.ai;
    const len = P(c, 'length', 0);
    if (len > 0) {
      enemyTelegraph(c, { k: 'rect', len, width: P(c, 'width', 6) }, e.x, e.y, ai.aimDir, c.atk.windup, false);
      ai.n[2] = e.x;
      ai.n[3] = e.y;
      return;
    }
    const r = P(c, 'radius', 10);
    enemyTelegraph(c, { k: 'ring', r, inner: P(c, 'inner', e.radius) }, e.x, e.y, ai.aimDir, c.atk.windup, true);
  },
  fire(c) {
    const ai = c.ai;
    ai.n[0] = Math.max(1, Math.round(P(c, 'count', 1)));
    ai.n[1] = 0;
    ai.n[4] = 0;
  },
  active(c) {
    const e = c.e;
    const ai = c.ai;
    const w = c.w;
    ai.n[1] -= c.dt;
    if (ai.n[1] > 0) return true;
    const speed = Math.max(1, P(c, 'speed', 8));
    const gaps = Math.round(P(c, 'gaps', 0));
    const len = P(c, 'length', 0);
    const interval = Math.max(0.45, P(c, 'interval', 1.2));
    if (len > 0) {
      const width = P(c, 'width', 6);
      const gapW = pp(c, 'gapWidth', 'gap', 2);
      const shift = gaps > 0 ? (w.rng.ai.next() - 0.5) * Math.max(0, width / gaps - gapW) : 0;
      startLineWave(c, ai.n[2], ai.n[3], ai.aimDir, len, width, speed, 0, 1, gaps, gapW, shift);
      w.vfx(c.atk.vfx ?? `wave_${c.atk.dtype}`, ai.n[2], ai.n[3], ai.aimDir, width);
      if (ai.n[0] > 1) teleExtra(c, { k: 'rect', len, width }, ai.n[2], ai.n[3], ai.aimDir, interval, false);
    } else {
      const r = P(c, 'radius', 10);
      const gapDir = ai.aimDir + ai.n[4] * P(c, 'rotateEach', 0) * DEG + P(c, 'gapShift', 0) * DEG;
      startWave(c, e.x, e.y, P(c, 'inner', e.radius), r, speed, 0, 1, gaps, pp(c, 'gapDeg', 'gapAngle', 50) * DEG, gapDir);
      w.vfx(c.atk.vfx ?? `wave_${c.atk.dtype}`, e.x, e.y, gapDir, r, e.id);
      if (ai.n[0] > 1) teleExtra(c, { k: 'ring', r, inner: P(c, 'inner', e.radius) }, e.x, e.y, gapDir, interval, true);
    }
    ai.n[0]--;
    ai.n[4]++;
    ai.n[1] = interval;
    if (ai.n[0] <= 0) {
      // the remaining telegraph ids belong to waves that are already under way
      return false;
    }
    return true;
  },
  end(c, interrupted) {
    if (interrupted) telesEnd(c);
  },
});

// ── trail ────────────────────────────────────────────────────────────────────────────────────────────────────

registerPatternCondition('trail', (_c, atk) => !!DB.zones.find(atk.zone));

/** Runs at the target for `duration` seconds and drops EnemyAttackDef.zone every `interval` metres. */
registerAttackPattern('trail', {
  begin(c) {
    const e = c.e;
    enemyTelegraph(c, { k: 'circle', r: P(c, 'radius', 1.4) }, e.x, e.y, 0, c.atk.windup, true);
  },
  fire(c) {
    const ai = c.ai;
    ai.n[0] = P(c, 'duration', 3);
    ai.n[1] = c.e.x;
    ai.n[2] = c.e.y;
    ai.n[3] = 0;
  },
  active(c) {
    const e = c.e;
    const ai = c.ai;
    ai.n[0] -= c.dt;
    const t = c.target;
    if (t) {
      const dx = t.x - e.x;
      const dy = t.y - e.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > e.radius + t.radius + 0.2) {
        ai.moveX = dx / d;
        ai.moveY = dy / d;
        ai.moveMul = P(c, 'speedMul', 1.4);
        e.facing = Math.atan2(dy, dx);
      }
    }
    const mx = e.x - ai.n[1];
    const my = e.y - ai.n[2];
    const step = Math.max(0.6, P(c, 'interval', 1.2));
    const def = DB.zones.find(c.atk.zone);
    const max = Math.round(pp(c, 'maxZones', 'max', 12));
    if (def && mx * mx + my * my >= step * step && countZones(c.w, e.id, def) < max) {
      ai.n[1] = e.x;
      ai.n[2] = e.y;
      const z = dropZone(c, e.x, e.y);
      if (z) {
        // every puddle is announced before its first tick
        const arm = Math.max(0.45, P(c, 'armTime', 0.6));
        z.tickT = arm;
        c.w.telegraph({ k: 'circle', r: z.radius }, z.x, z.y, 0, arm, true, undefined, teleStyle(e));
      }
    }
    return ai.n[0] > 0;
  },
});

// ── mine / trap ──────────────────────────────────────────────────────────────────────────────────────────────

function mineFilter(c: { w: World; e: Actor }, zoneId: string | undefined, max: number): boolean {
  const def = DB.zones.find(zoneId);
  return !!def && countZones(c.w, c.e.id, def) < max;
}
registerPatternCondition('mine', (c, atk) => mineFilter(c, atk.zone, atk.params.maxZones ?? atk.params.max ?? 6));
registerPatternCondition('trap', (c, atk) => mineFilter(c, atk.zone, atk.params.maxZones ?? atk.params.max ?? 6));

/** Zone tick of an armed mine: somebody stepped on it → short fuse (telegraphed), then the blast. */
function mineTick(w: World, z: Zone): void {
  if (z.n3 > 0) {
    // still arming
    z.n3 -= z.tickInterval;
    return;
  }
  const n = w.queryTargets(z.x, z.y, z.radius, TEAM_PLAYER, scratch);
  let stepped = false;
  for (let i = 0; i < n && !stepped; i++) stepped = zoneContains(z, scratch[i].x, scratch[i].y, scratch[i].radius);
  if (!stepped) return;
  const atk = recallAtk(z.abilityId);
  const owner = w.getAlive(z.ownerId);
  rawBlast(w, z.n1, owner, TEAM_PLAYER, z.x, z.y, z.n0, z.n2, z.dtype, z.abilityId, atk ? atkStatuses(atk) : null, atk?.vfx ?? `explosion_${z.dtype}`, 'danger', false);
  removeZone(w, z, false);
}

function placeMines(c: AttackCtx): void {
  const w = c.w;
  const e = c.e;
  const def = DB.zones.find(c.atk.zone);
  if (!def) return;
  rememberAtk(c.atk);
  const count = Math.max(1, Math.round(P(c, 'count', 1)));
  const max = Math.round(pp(c, 'maxZones', 'max', 6));
  const spread = P(c, 'spread', 3);
  const arm = Math.max(0.5, P(c, 'armTime', 1));
  const r = P(c, 'radius', 1.6);
  const atTarget = P(c, 'atTarget', 0) > 0 && c.target;
  for (let i = 0; i < count; i++) {
    if (countZones(w, e.id, def) >= max) break;
    const a = c.ai.aimDir + (i / count) * Math.PI * 2 + w.rng.ai.next() * 0.8;
    const d = count === 1 && atTarget ? 0 : (0.4 + 0.6 * w.rng.ai.next()) * spread;
    const ox = atTarget ? c.ai.aimX : e.x;
    const oy = atTarget ? c.ai.aimY : e.y;
    const x = clampX(w, ox + Math.cos(a) * d);
    const y = clampY(w, oy + Math.sin(a) * d);
    if (w.shotBlocked(x, y)) continue;
    const z = spawnZone(w, def, e, x, y, P(c, 'triggerRadius', r * 0.7), P(c, 'duration', 12));
    z.team = TEAM_ENEMY;
    z.amount = -1;
    z.dtype = c.atk.dtype;
    z.abilityId = c.atk.id;
    z.tickInterval = 0.1;
    z.tickT = 0.1;
    z.onTick = mineTick;
    z.n0 = r;
    z.n1 = Math.max(0.45, P(c, 'fuse', 0.5));
    z.n2 = c.amount;
    z.n3 = arm;
    w.telegraph({ k: 'circle', r: z.radius }, x, y, 0, arm, true, undefined, teleStyle(e));
  }
}
const MINE = {
  begin(c: AttackCtx): void {
    const e = c.e;
    teleExtra(c, { k: 'circle', r: e.radius + 0.5 }, e.x, e.y, 0, c.atk.windup, true);
  },
  fire(c: AttackCtx): void {
    telesEnd(c);
    placeMines(c);
    c.w.vfx(c.atk.vfx ?? `cast_${c.atk.dtype}`, c.e.x, c.e.y, c.ai.aimDir, 1, c.e.id);
  },
  end(c: AttackCtx): void {
    telesEnd(c);
  },
};
registerAttackPattern('mine', MINE);
registerAttackPattern('trap', MINE);

// ── mark_target ──────────────────────────────────────────────────────────────────────────────────────────────

function markLock(w: World, d: Delayed): void {
  if (d.teleId) w.telegraphEnd(d.teleId);
  const src = w.getAlive(d.srcId);
  const t = w.getAlive(d.n0);
  if (!src) return;
  // the circle stops following: it strikes where the marked player stood at this moment
  const x = t ? t.x : d.x;
  const y = t ? t.y : d.y;
  rawBlast(w, d.n1, src, d.team, x, y, d.radius, d.amount, d.dtype, d.abilityId, d.statuses, d.vfx, src.boss || src.miniboss ? 'boss' : 'danger', true);
}

function markOne(c: AttackCtx, t: Actor): void {
  const w = c.w;
  const e = c.e;
  const delay = Math.max(0.8, pp(c, 'delay', 'duration', 2.5));
  const lock = Math.min(delay - 0.3, Math.max(0.45, P(c, 'lockTime', 0.6)));
  const r = P(c, 'radius', 2.5);
  const d = w.schedule(delay - lock, markLock);
  d.srcId = e.id;
  d.team = enemyHitTeam(e);
  d.x = t.x;
  d.y = t.y;
  d.radius = r;
  d.amount = c.amount;
  d.dtype = c.atk.dtype;
  d.abilityId = c.atk.id;
  d.statuses = atkStatuses(c.atk);
  d.vfx = c.atk.vfx ?? `explosion_${c.atk.dtype}`;
  d.n0 = t.id;
  d.n1 = lock;
  d.teleId = c.atk.telegraph === 'none' ? 0 : w.telegraph({ k: 'circle', r }, t.x, t.y, 0, delay - lock, true, t.id, teleStyle(e));
  w.vfx('mark_target', t.x, t.y, 0, r, t.id);
}

/** Marks a player (or all): a circle follows the mark for `delay − lockTime`, stops, and strikes after `lockTime`. */
registerAttackPattern('mark_target', {
  begin(c) {
    const e = c.e;
    teleExtra(c, { k: 'circle', r: e.radius + 0.6 }, e.x, e.y, 0, c.atk.windup, true);
  },
  fire(c) {
    telesEnd(c);
    if (P(c, 'allPlayers', 0) > 0) {
      const n = playerTargets(c.w, players);
      for (let i = 0; i < n; i++) markOne(c, players[i]);
    } else if (c.target) markOne(c, c.target);
  },
  end(c) {
    telesEnd(c);
  },
});

// ── pull / push ──────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Hook form (param `length`): a line; whoever stands in it at the hit moment is dragged to `pullTo` metres in
 * front of the caster. Vortex form: everything within `radius` is dragged `pull` metres towards the caster — or,
 * with `duration`, continuously at `pullSpeed` m/s (walk against it).
 */
registerAttackPattern('pull', {
  begin(c) {
    const e = c.e;
    const len = P(c, 'length', 0);
    if (len > 0) enemyTelegraph(c, { k: 'rect', len: len + e.radius, width: P(c, 'width', 1.4) }, e.x, e.y, c.ai.aimDir, c.atk.windup, true);
    else enemyTelegraph(c, { k: 'circle', r: P(c, 'radius', 8) }, e.x, e.y, 0, c.atk.windup, true);
  },
  fire(c) {
    const e = c.e;
    const w = c.w;
    const ai = c.ai;
    const len = P(c, 'length', 0);
    ai.n[0] = 0;
    if (len > 0) {
      const L = len + e.radius;
      const half = P(c, 'width', 1.4) / 2;
      const cx = Math.cos(ai.aimDir);
      const cy = Math.sin(ai.aimDir);
      const n = w.queryTargets(e.x + (cx * L) / 2, e.y + (cy * L) / 2, L / 2 + half, enemyHitTeam(e), scratch);
      const to = P(c, 'pullTo', 2);
      for (let i = 0; i < n; i++) {
        const t = scratch[i];
        if (t === e) continue;
        const rx = t.x - e.x;
        const ry = t.y - e.y;
        const along = rx * cx + ry * cy;
        if (along < -t.radius || along > L + t.radius || Math.abs(-rx * cy + ry * cx) > half + t.radius) continue;
        if (c.amount > 0) enemyStrike(c, t, 1, HF.Ranged);
        const d = Math.sqrt(rx * rx + ry * ry);
        if (d > to + e.radius) pullTowards(w, t, e.x, e.y, d - to - e.radius);
      }
      w.vfx(c.atk.vfx ?? 'chain_pull', e.x, e.y, ai.aimDir, L, e.id);
      return;
    }
    const r = P(c, 'radius', 8);
    const dur = P(c, 'duration', 0);
    if (dur > 0) {
      ai.n[0] = dur;
      ai.n[1] = 0;
      teleExtra(c, { k: 'circle', r }, e.x, e.y, 0, dur, true);
      w.vfx(c.atk.vfx ?? `vortex_${c.atk.dtype}`, e.x, e.y, 0, r, e.id);
      return;
    }
    const dist = pp(c, 'pull', 'pullDistance', 4);
    const n = w.queryTargets(e.x, e.y, r, enemyHitTeam(e), scratch);
    for (let i = 0; i < n; i++) {
      const t = scratch[i];
      if (t === e) continue;
      if (c.amount > 0) enemyStrike(c, t, 1, HF.Aoe);
      pullTowards(w, t, e.x, e.y, dist);
    }
    w.vfx(c.atk.vfx ?? `vortex_${c.atk.dtype}`, e.x, e.y, 0, r, e.id);
  },
  active(c) {
    const e = c.e;
    const ai = c.ai;
    if (ai.n[0] <= 0) return false;
    ai.n[0] -= c.dt;
    ai.n[1] -= c.dt;
    const r = P(c, 'radius', 8);
    const tick = ai.n[1] <= 0;
    if (tick) ai.n[1] = pp(c, 'tick', 'tickInterval', 0.5);
    const speed = pp(c, 'pullSpeed', 'force', 3);
    const inner = pp(c, 'endRadius', 'innerRadius', 0);
    const n = c.w.queryTargets(e.x, e.y, r, enemyHitTeam(e), scratch);
    for (let i = 0; i < n; i++) {
      const t = scratch[i];
      if (t === e) continue;
      pullTowards(c.w, t, e.x, e.y, speed * c.dt);
      // the centre hurts
      if (tick && c.amount > 0 && (inner <= 0 || (t.x - e.x) * (t.x - e.x) + (t.y - e.y) * (t.y - e.y) <= (inner + t.radius) * (inner + t.radius))) {
        enemyStrike(c, t, 1, HF.Aoe);
      }
    }
    if (ai.n[0] <= 0) {
      telesEnd(c);
      return false;
    }
    return true;
  },
  end(c) {
    telesEnd(c);
  },
});

/** Shove: everything in the circle (or cone, with `angle` < 360) is hit and thrown back with `force`. */
registerAttackPattern('push', {
  begin(c) {
    const e = c.e;
    const r = pp(c, 'radius', 'reach', 5) + e.radius;
    const angle = pp(c, 'angle', 'arc', 360);
    if (angle >= 360) enemyTelegraph(c, { k: 'circle', r }, e.x, e.y, 0, c.atk.windup, true);
    else enemyTelegraph(c, { k: 'cone', r, half: (angle / 2) * DEG }, e.x, e.y, c.ai.aimDir, c.atk.windup, true);
  },
  fire(c) {
    const e = c.e;
    const r = pp(c, 'radius', 'reach', 5) + e.radius;
    const angle = pp(c, 'angle', 'arc', 360);
    const force = pp(c, 'force', 'push', P(c, 'knockback', 14));
    const n = c.w.queryTargets(e.x, e.y, r, enemyHitTeam(e), scratch);
    for (let i = 0; i < n; i++) {
      const t = scratch[i];
      if (t === e) continue;
      if (angle < 360 && !inCone(e.x, e.y, c.ai.aimDir, (angle / 2) * DEG, r, t.x, t.y, t.radius)) continue;
      if (c.amount > 0) {
        enemyStrike(c, t, 1, HF.Aoe);
        if (lastHit.avoided) continue;
      }
      knockback(t, e.x, e.y, force);
    }
    c.w.vfx(c.atk.vfx ?? `nova_${c.atk.dtype}`, e.x, e.y, c.ai.aimDir, r, e.id);
  },
});
