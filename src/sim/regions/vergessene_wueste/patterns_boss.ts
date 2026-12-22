/**
 * Attack patterns of the two seal wardens and the Sandverschlinger (docs/regions/vergessene_wueste.md, section a).
 * What a hit sets in motion (Beschrieben, Verschlingen) lives in ./mother and ./devourer. Distances in metres,
 * `knockback` in engine units (9 = 1 m).
 */
import { ANIM_IDS } from '../../../data/types';
import { EntFlag } from '../../api';
import { clampX, clampY, playerTargets, startLineWave } from '../../ai/patterns/lib';
import { registerPatternCondition } from '../../ai/select';
import { addBuff } from '../../combat/buffs';
import { killActor } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { findFreeSpot, pullTowards, teleportActor } from '../../core/collision';
import { type Actor, type Delayed, type Projectile } from '../../core/entities';
import type { World } from '../../core/world';
import { registerAttackPattern } from '../../enemies/ai';
import { enemyHitCircle, enemyShoot, enemyStrike } from '../../enemies/patterns';
import type { AttackCtx } from '../../enemies/types';
import { lockSlot, lockSoulAct } from '../../players/denials';
import type { PlayerState } from '../../players/player';
import { playAnim } from '../versunkenes_reich/util';
import { canSwallow, inBelly, swallow } from './devourer';
import { lateCtx } from './late';
import { endMarks, marksOf, victims, type Marks } from './marks';
import { hatchSacs, inscribe } from './mother';
import { layZone } from './patterns';
import { comeUp, forgetSkills, goUnder } from './state';
import { markLee, sheltered } from './storm';
import { DEG, DT, angleGap, covered, dist2, dodging, fling, hasTag, mod, param, spawnAdd, tagOf } from './util';

const ANIM_STUNNED = ANIM_IDS.indexOf('stunned');
const scratch: Actor[] = [];
const P = (c: AttackCtx, name: string, dflt = 0): number => c.p(name, dflt);

const bossStyle = (e: Actor): 'boss' | 'danger' => (e.boss || e.miniboss ? 'boss' : 'danger');

// ── vw_trap_lanes ────────────────────────────────────────────────────────────

const LANES = ['lane1', 'lane2', 'lane3', 'lane4', 'lane5', 'lane6'] as const;
/** Metres between two bolts of a volley. */
const BOLT_GAP = 0.8;
let volleySeq = 1;
/** One volley hits a player once: the other bolts of the volley ignore him from then on. */
function boltHit(w: World, p: Projectile, hit: Actor): void {
  for (let i = 0; i < w.projectiles.length; i++) {
    const o = w.projectiles[i];
    if (o.active && o !== p && o.onHitFn === boltHit && o.n0 === p.n0 && o.hitCount < o.hitIds.length) o.hitIds[o.hitCount++] = hit.id;
  }
}
/** Delayed: x, y = start of the lane, n0 = volleys left, ref = attack, teleId = its marking. */
function fireLane(w: World, d: Delayed): void {
  const src = w.getAlive(d.srcId);
  if (!src || !src.ai) {
    if (d.teleId) w.telegraphEnd(d.teleId);
    return;
  }
  const c = lateCtx(w, src, d.ref as AttackCtx['atk'], d.amount);
  const width = P(c, 'width', 2.4);
  const seq = volleySeq++;
  for (let off = -width / 2 + BOLT_GAP / 2; off <= width / 2; off += BOLT_GAP) {
    const p = enemyShoot(c, 0);
    if (!p) break;
    p.x = d.x;
    p.y = d.y + off;
    p.n0 = seq;
    p.onHitFn = boltHit;
  }
  w.vfx('trap_dart_volley', d.x, d.y, 0, width);
  d.n0--;
  if (d.n0 <= 0) return;
  d.t = P(c, 'volleyInterval', 0.5);
  d.fn = fireLane;
}
function laneCount(w: World, of: number): number {
  let n = 0;
  while (n < of && n < LANES.length && w.layout.tags[LANES[n]]) n++;
  return n;
}
registerPatternCondition('vw_trap_lanes', (c) => laneCount(c.w, 2) >= 2);
registerAttackPattern('vw_trap_lanes', {
  begin(c) {
    const w = c.w;
    const m = marksOf(c.ai);
    endMarks(w, m);
    const all = laneCount(w, Math.round(P(c, 'of', 4)));
    // never every lane: one way out always stays open
    const want = Math.min(Math.round(P(c, 'lanes', 2)), all - 1);
    const width = P(c, 'width', 2.4);
    const n = playerTargets(w, scratch);
    for (let k = 0; k < want; k++) {
      let best = -1;
      let bs = -1;
      for (let i = 0; i < all; i++) {
        let used = false;
        for (let j = 0; j < m.n; j++) if (m.who[j] === i) used = true;
        if (used) continue;
        const y = w.layout.tags[LANES[i]].y;
        let s = w.rng.ai.next();
        for (let p = 0; p < n; p++) if (Math.abs(scratch[p].y - y) <= width / 2 + 0.5) s += 2;
        if (s > bs) {
          bs = s;
          best = i;
        }
      }
      if (best < 0) break;
      const t = w.layout.tags[LANES[best]];
      m.who[m.n] = best;
      m.x[m.n] = t.x;
      m.y[m.n] = t.y;
      m.tele[m.n] = w.telegraph({ k: 'rect', len: w.layout.w - t.x * 2, width }, t.x, t.y, 0, c.atk.windup + k * P(c, 'lanePause', 1.4), true, undefined, bossStyle(c.e));
      m.n++;
    }
  },
  fire(c) {
    const m = marksOf(c.ai);
    for (let i = 0; i < m.n; i++) {
      const d = c.w.schedule(i * P(c, 'lanePause', 1.4), fireLane);
      d.srcId = c.e.id;
      d.x = m.x[i];
      d.y = m.y[i];
      d.amount = c.amount;
      d.n0 = Math.max(1, Math.round(P(c, 'volleys', 2)));
      d.ref = c.atk;
      d.teleId = m.tele[i];
      m.tele[i] = 0;
    }
    m.n = 0;
  },
  end(c, interrupted) {
    if (interrupted) endMarks(c.w, marksOf(c.ai));
  },
});

// ── vw_burrow_strike ─────────────────────────────────────────────────────────

/** Damage taken with the soft belly up, unless the attack says otherwise (`exposedTaken`). */
const BELLY_TAKEN = 0.25;
/** From this phase on (1-based) the body stays where it is and strikes with a coil instead. */
function rooted(c: AttackCtx): boolean {
  const from = param(c.e, 'stationaryFromPhase');
  return from > 0 && c.ai.phase + 1 >= from;
}
registerAttackPattern('vw_burrow_strike', {
  begin(c) {
    const m = marksOf(c.ai);
    endMarks(c.w, m);
    c.ai.n[6] = rooted(c) ? 1 : 0;
    if (c.ai.n[6] > 0) return;
    const under = P(c, 'burrowTime', 1.5);
    c.ai.atkT += under;
    c.ai.atkDur += under;
    c.e.animDur = c.e.animT = c.ai.atkT + c.atk.recover;
    goUnder(c.w, c.e);
  },
  windup(c, remaining) {
    const w = c.w;
    const e = c.e;
    const ai = c.ai;
    const m = marksOf(ai);
    const r = P(c, 'radius', 3.5);
    if (remaining > c.atk.windup) {
      // the furrow follows the victim
      const t = c.target;
      if (!t) return;
      const dx = t.x - e.x;
      const dy = t.y - e.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 1) return;
      ai.moveX = dx / d;
      ai.moveY = dy / d;
      ai.moveMul = P(c, 'burrowSpeed', 6) / Math.max(0.1, e.baseSpeed);
      e.facing = Math.atan2(dy, dx);
      return;
    }
    const tracking = c.atk.windup - remaining < P(c, 'trackUntil', 0.5);
    if (m.n > 0 && (!tracking || w.time < m.draw)) return;
    if (m.n > 0 && !c.target) return;
    endMarks(w, m);
    if (c.target) {
      const s = findFreeSpot(w, c.target.x, c.target.y, Math.min(e.radius, 1.3), 4);
      ai.aimX = s.x;
      ai.aimY = s.y;
    }
    m.tele[0] = w.telegraph({ k: 'circle', r }, ai.aimX, ai.aimY, 0, remaining, true, undefined, bossStyle(e));
    m.n = 1;
    m.draw = w.time + 0.1;
  },
  fire(c) {
    const w = c.w;
    const e = c.e;
    const ai = c.ai;
    endMarks(w, marksOf(ai));
    const r = P(c, 'radius', 3.5);
    if (ai.n[6] <= 0) {
      teleportActor(w, e, ai.aimX, ai.aimY);
      comeUp(w, e);
    }
    enemyHitCircle(c, ai.aimX, ai.aimY, r, 1, HF.Aoe | HF.Melee);
    w.vfx(c.atk.vfx ?? 'explosion_sand_big', ai.aimX, ai.aimY, 0, r);
    layZone(c, ai.aimX, ai.aimY);
    ai.n[0] = 0;
    if (ai.n[6] > 0) return;
    const open = P(c, 'exposed', 1.5);
    if (open <= 0) return;
    addBuff(e, 'vw_offener_bauch', 'Offener Bauch', 'vulnerable:gold', mod('damageTaken', 'more', P(c, 'exposedTaken', BELLY_TAKEN)), open, 1, 1, true);
    playAnim(e, ANIM_STUNNED, open);
    ai.n[0] = Math.max(0, open - c.atk.recover);
  },
  active(c) {
    c.ai.n[0] -= c.dt;
    return c.ai.n[0] > 0;
  },
  end(c) {
    endMarks(c.w, marksOf(c.ai));
    comeUp(c.w, c.e);
  },
});

// ── vw_maw + vw_devour ───────────────────────────────────────────────────────

/** Centre of the jaws. */
function mawPoint(c: AttackCtx, out: { x: number; y: number }): void {
  out.x = c.e.x + Math.cos(c.ai.aimDir) * c.e.radius;
  out.y = c.e.y + Math.sin(c.ai.aimDir) * c.e.radius;
}
const maw = { x: 0, y: 0 };
function devourAttack(c: AttackCtx): AttackCtx['atk'] | null {
  for (const a of c.def.attacks) if (a.pattern === 'vw_devour') return a;
  return null;
}
/** The jaws snap shut on the circle at the maw: the nearest is swallowed, a second one flung away. */
function snap(c: AttackCtx, atk: AttackCtx['atk'], x: number, y: number): void {
  const w = c.w;
  const r = atk.params.radius ?? 2.2;
  const lc = lateCtx(w, c.e, atk, (c.amount / Math.max(0.01, c.atk.dmg)) * atk.dmg);
  w.vfx(atk.vfx ?? 'burst_sand_swallow', x, y, 0, r);
  const n = victims(c, scratch);
  let first: PlayerState | null = null;
  let bd = Infinity;
  for (let i = 0; i < n; i++) {
    const p = scratch[i].player;
    const d = dist2(scratch[i].x, scratch[i].y, x, y);
    if (!p || d > (r + scratch[i].radius) * (r + scratch[i].radius) || dodging(scratch[i])) continue;
    if (d < bd && canSwallow(w, c.e, p)) {
      bd = d;
      first = p;
    }
  }
  for (let i = 0; i < n; i++) {
    const a = scratch[i];
    if (dist2(a.x, a.y, x, y) > (r + a.radius) * (r + a.radius) || dodging(a)) continue;
    enemyStrike(lc, a, 1, HF.Aoe);
    if (a.alive && a.player !== first) fling(a, c.e.x, c.e.y, 6);
  }
  if (first && first.up) swallow(w, c.e, first, atk);
}
registerPatternCondition('vw_maw', (c) => {
  // nobody left to swallow (cooldown of the last meal) is no reason to keep the mouth shut: the pull hurts as well
  const t = c.target;
  return !!t && !covered(c.w, c.e.x, c.e.y, t.x, t.y);
});
registerAttackPattern('vw_maw', {
  begin(c) {
    const m = marksOf(c.ai);
    endMarks(c.w, m);
    m.tele[0] = c.w.telegraph({ k: 'cone', r: P(c, 'length', 12), half: (P(c, 'angle', 60) / 2) * DEG }, c.e.x, c.e.y, c.ai.aimDir, c.atk.windup + P(c, 'duration', 3.5), true, undefined, bossStyle(c.e));
    m.n = 1;
  },
  fire(c) {
    c.ai.n[0] = P(c, 'duration', 3.5);
    c.ai.n[1] = P(c, 'tickInterval', 0.5);
    c.ai.n[2] = 0; // time until the jaws snap, 0 = not triggered, -1 = already snapped
    c.w.vfx(c.atk.vfx ?? 'aura_sand_maw', c.e.x, c.e.y, c.ai.aimDir, P(c, 'length', 12), c.e.id);
  },
  active(c) {
    const w = c.w;
    const e = c.e;
    const ai = c.ai;
    e.facing = ai.aimDir;
    mawPoint(c, maw);
    const len = P(c, 'length', 12) + 0.4;
    const half = (P(c, 'angle', 60) / 2) * DEG;
    const reach = P(c, 'mawRadius', 2.2);
    ai.n[0] -= c.dt;
    ai.n[1] -= c.dt;
    const tick = ai.n[1] <= 0;
    if (tick) ai.n[1] += P(c, 'tickInterval', 0.5);
    let caught = false;
    const n = playerTargets(w, scratch);
    for (let i = 0; i < n; i++) {
      const a = scratch[i];
      if (dist2(a.x, a.y, maw.x, maw.y) <= reach * reach) caught = true;
      if (dist2(a.x, a.y, e.x, e.y) > len * len || angleGap(Math.atan2(a.y - e.y, a.x - e.x), ai.aimDir) > half) continue;
      if (covered(w, e.x, e.y, a.x, a.y)) continue;
      if (dist2(a.x, a.y, maw.x, maw.y) > 0.6) pullTowards(w, a, maw.x, maw.y, P(c, 'pullForce', 5.5) * c.dt);
      if (tick) enemyStrike(c, a, 1, HF.Aoe | HF.NoReact);
    }
    // beetles are light: they fly straight in
    if (tick) {
      for (let i = 0; i < w.actors.length; i++) {
        const a = w.actors[i];
        if (!a.alive || a === e || !hasTag(a, 'swarm') || dist2(a.x, a.y, e.x, e.y) > len * len) continue;
        if (angleGap(Math.atan2(a.y - e.y, a.x - e.x), ai.aimDir) <= half) killActor(w, a, null);
      }
    }
    const devour = devourAttack(c);
    if (!devour) return ai.n[0] > 0;
    if (caught && ai.n[2] === 0) {
      ai.n[2] = devour.windup;
      const m = marksOf(ai);
      m.tele[1] = w.telegraph({ k: 'circle', r: devour.params.radius ?? 2.2 }, maw.x, maw.y, 0, devour.windup, true, undefined, bossStyle(e));
      m.n = 2;
      if (devour.audio) w.emit({ t: 'sfx', id: devour.audio, x: e.x, y: e.y });
      playAnim(e, ANIM_IDS.indexOf(devour.anim), devour.windup + devour.recover);
    } else if (ai.n[2] > 0) {
      ai.n[2] -= c.dt;
      if (ai.n[2] <= 0) {
        ai.n[2] = -1;
        snap(c, devour, maw.x, maw.y);
        return false;
      }
      return true;
    }
    return ai.n[0] > 0;
  },
  end(c) {
    endMarks(c.w, marksOf(c.ai));
  },
});
/** The jaws alone (follow-up of the maw; never picked by the brain, usable from scripts and tests). */
registerAttackPattern('vw_devour', {
  begin(c) {
    mawPoint(c, maw);
    const m = marksOf(c.ai);
    endMarks(c.w, m);
    m.x[0] = maw.x;
    m.y[0] = maw.y;
    m.tele[0] = c.w.telegraph({ k: 'circle', r: P(c, 'radius', 2.2) }, maw.x, maw.y, 0, c.atk.windup, true, undefined, bossStyle(c.e));
    m.n = 1;
  },
  fire(c) {
    const m = marksOf(c.ai);
    snap(c, c.atk, m.x[0], m.y[0]);
  },
  end(c) {
    endMarks(c.w, marksOf(c.ai));
  },
});

// ── vw_forget_skill ──────────────────────────────────────────────────────────

function drawForget(c: AttackCtx, m: Marks, dur: number): void {
  endMarks(c.w, m);
  const n = Math.min(victims(c, scratch), Math.max(1, Math.round(P(c, 'targets', 1))));
  for (let i = 0; i < n; i++) {
    m.x[i] = scratch[i].x;
    m.y[i] = scratch[i].y;
    m.tele[i] = c.w.telegraph({ k: 'circle', r: P(c, 'radius', 2.5) }, m.x[i], m.y[i], 0, dur, true, undefined, bossStyle(c.e));
    m.n = i + 1;
  }
  m.draw = c.w.time + 0.12;
}
registerAttackPattern('vw_forget_skill', {
  begin(c) {
    const m = marksOf(c.ai);
    if (P(c, 'arenaWide') <= 0) return drawForget(c, m, c.atk.windup);
    endMarks(c.w, m);
    const r = Math.max(c.w.layout.w, c.w.layout.h) / 2;
    m.tele[0] = c.w.telegraph({ k: 'ring', r, inner: c.e.radius }, c.e.x, c.e.y, 0, c.atk.windup, true, undefined, bossStyle(c.e));
    m.n = 1;
  },
  windup(c, remaining) {
    const m = marksOf(c.ai);
    if (P(c, 'arenaWide') > 0 || c.atk.windup - remaining > P(c, 'trackUntil', 0.6) || c.w.time < m.draw) return;
    drawForget(c, m, remaining);
  },
  fire(c) {
    const w = c.w;
    const m = marksOf(c.ai);
    const wide = P(c, 'arenaWide') > 0;
    const r = P(c, 'radius', 2.5);
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (!p || !p.up || dodging(p.actor)) continue;
      const a = p.actor;
      let hit = wide && !(P(c, 'safeBehindTall', 1) > 0 && covered(w, c.e.x, c.e.y, a.x, a.y));
      for (let k = 0; !wide && k < m.n; k++) if (dist2(a.x, a.y, m.x[k], m.y[k]) <= (r + a.radius) * (r + a.radius)) hit = true;
      if (!hit) continue;
      if (c.amount > 0) enemyStrike(c, a, 1, HF.Aoe | HF.Spell);
      if (!p.up) continue;
      forgetSkills(w, p, Math.round(P(c, 'slots', 1)), P(c, 'lockDuration', 8));
      if (P(c, 'lockSoulAct') > 0) lockSoulAct(w, p, P(c, 'lockDuration', 5));
    }
    if (wide) w.vfx(c.atk.vfx ?? 'nova_arcane_forget_big', c.e.x, c.e.y, 0, 18, c.e.id);
    else for (let k = 0; k < m.n; k++) w.vfx(c.atk.vfx ?? 'burst_arcane_forget', m.x[k], m.y[k], 0, r);
  },
  end(c) {
    endMarks(c.w, marksOf(c.ai));
  },
});

