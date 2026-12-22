/**
 * Attack patterns of Ylvara (docs/regions/frostkrone.md, section a): fk_twin_rings, fk_gefrierblick, fk_storm_push, and
 * the parameter carriers fk_storm_circle, fk_wiegenlied, fk_gletschersturz (run by the mechanics in ./wyrm.ts and
 * ./ylvara.ts, never picked).
 */
import { SIM_DT } from '../../../shared/ids';
import { DEG, P, atkStatuses, playerTargets, retele, startWave, teleExtra, telesEnd } from '../../ai/patterns/lib';
import { dealDamage } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { landHit } from '../../combat/hits';
import { applyStatusId, hasStatus } from '../../combat/status';
import { moveActor } from '../../core/collision';
import { TEAM_PLAYER, type Actor, type Delayed } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { registerAttackPattern } from '../../enemies/ai';
import { enemyStrike, enemyTelegraph } from '../../enemies/patterns';
import type { AttackCtx } from '../../enemies/types';

import { aimWall, buildWall } from './patterns';
import { imprisoned } from './prison';
import { addCold, coverRay } from './room';
import { dist2, turnBy } from './util';

const players: Actor[] = [];
const scratch: Actor[] = [];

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
    landHit(w, src, t, d.statuses, 0, 0, 0);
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
    teleExtra(c, { k: 'ring', r: e.radius + band, inner: e.radius }, e.x, e.y, 0, c.atk.windup, true);
    teleExtra(c, { k: 'ring', r, inner: r - band }, e.x, e.y, 0, c.atk.windup + P(c, 'delayIn', 0.4), true);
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
// n[2] marked line that is struck next, n[0] its length · n[1] line struck last · n[3] 1 = aim locked (windup) · n[4] seconds left · n[5] next tick · n[6], n[7] exposure per player · Actor.s2 1 = the wall comes first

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
/** Length of the beam from the boss' centre in this direction. */
function gazeLen(c: AttackCtx, dir: number): number {
  const max = P(c, 'length', 26);
  return P(c, 'blockedByTall', 1) > 0 ? coverRay(c.w, c.e.x, c.e.y, dir, max) : max;
}
/** The gaze holds still for the last moment before it strikes: the first beam lies where the line was drawn. */
const GAZE_LOCK = 0.25;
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
    c.ai.n[3] = 0;
    c.ai.n[6] = c.ai.n[7] = 0;
    if (P(c, 'wallFirst', 0) > 0) {
      c.e.s2 = 1;
      const lead = P(c, 'wallWindup', 1.2);
      c.ai.atkT += lead;
      c.ai.atkDur += lead;
      aimWall(c, 0, P(c, 'wallThickness', 1.4), lead);
      return;
    }
    enemyTelegraph(c, { k: 'rect', len: gazeLen(c, c.ai.aimDir), width: P(c, 'width', 1.6) }, c.e.x, c.e.y, c.ai.aimDir, c.atk.windup, true);
  },
  windup(c, remaining) {
    if (c.e.s2 > 0) {
      if (remaining > c.atk.windup) return;
      c.e.s2 = 0;
      telesEnd(c);
      buildWall(c, P(c, 'wallThickness', 1.4), P(c, 'wallDuration', 8), P(c, 'wallHits', 6), P(c, 'wallFireHitMul', 3));
      c.ai.n[3] = 0;
      c.ai.n[6] = c.ai.n[7] = 0;
      const t = gazeTarget(c);
      if (t) c.e.facing = c.ai.aimDir = Math.atan2(t.y - c.e.y, t.x - c.e.x);
    }
    if (c.ai.n[3] > 0) return;
    gazeTurn(c);
    const lock = remaining <= GAZE_LOCK;
    if (lock) {
      c.ai.n[3] = 1;
      c.ai.n[0] = gazeLen(c, c.ai.aimDir);
    }
    if (lock || c.w.tick % 6 === 0) retele(c, { k: 'rect', len: gazeLen(c, c.ai.aimDir), width: P(c, 'width', 1.6) }, c.e.x, c.e.y, c.ai.aimDir, remaining, true);
  },
  fire(c) {
    c.ai.n[4] = P(c, 'duration', 5);
    c.ai.n[5] = 0;
    c.ai.n[1] = c.ai.n[2] = c.ai.aimDir;
  },
  active(c) {
    const w = c.w;
    const ai = c.ai;
    const e = c.e;
    gazeTurn(c);
    const width = P(c, 'width', 1.6);
    const every = Math.max(0.05, P(c, 'tickInterval', 0.25));
    ai.n[5] -= c.dt;
    if (w.tick % 6 === 0) {
      // the light glides from the line it struck last to the marked one and is there when it strikes
      const dir = turnBy(ai.n[1], ai.n[2], Math.abs(ai.n[2] - ai.n[1]) * Math.min(1, 1 - ai.n[5] / every));
      w.vfx(c.atk.vfx ?? 'beam_frost', e.x, e.y, dir, gazeLen(c, dir), e.id);
    }
    if (ai.n[5] <= 0) {
      ai.n[5] += every;
      // like every beam it strikes the line that was marked one beat earlier, and no further than it was drawn
      const len = Math.min(ai.n[0], gazeLen(c, ai.n[2]));
      const cx = Math.cos(ai.n[2]);
      const cy = Math.sin(ai.n[2]);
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
      ai.n[1] = ai.n[2];
      ai.n[2] = ai.aimDir;
      ai.n[0] = gazeLen(c, ai.aimDir);
      if (ai.n[4] > every) retele(c, { k: 'rect', len: ai.n[0], width }, e.x, e.y, ai.aimDir, every, true);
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

