/**
 * Attack patterns of the two wardens (docs/regions/versunkenes_reich.md, section a):
 *   vr_open_currents      Gezeitenwächter: opens two of the arena's four current lanes
 *   vr_hold_under         Dame Irmeline: lunge, then the victim is held under water until somebody frees it
 */
import { ANIM_IDS } from '../../../data/types';
import { Slot } from '../../api';
import { brainOf } from '../../ai/brain';
import { registerPatternCondition } from '../../ai/select';
import { P, plant, playerTargets, stand, teleExtra, telesEnd } from '../../ai/patterns/lib';
import { HF } from '../../combat/flags';
import { hasStatus } from '../../combat/status';
import { setBossSpecial } from '../../bosses/framework';
import { circleBlocked } from '../../movement';
import { knockback, moveActor, teleportActor } from '../../core/collision';
import { CC, type Actor } from '../../core/entities';
import type { World } from '../../core/world';
import { registerAttackPattern } from '../../enemies/ai';
import { enemyStrike, enemyTelegraph, enemyTrackTarget } from '../../enemies/patterns';
import type { AttackCtx } from '../../enemies/types';
import type { HazardRuntime } from '../../world/hazards';
import { hazardContains } from '../../world/hazards';
import { basinDue, hazardsOf, laneRunning, openLane } from './hazards';
import { ablePlayers, bossParam, playAnim, stunBoss } from './util';

const players: Actor[] = [];
const lanes: HazardRuntime[] = [];
const basins: HazardRuntime[] = [];
const ANIM_STUNNED = ANIM_IDS.indexOf('stunned');
const ANIM_CHANNEL = ANIM_IDS.indexOf('channel');

// ── vr_open_currents ─────────────────────────────────────────────────────────────────────────────────────────

/** Bit mask of the players standing in a lane. */
function laneUsers(w: World, h: HazardRuntime): number {
  let m = 0;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p || !p.up) continue;
    for (const s of lanes) if ((s === h || sameLane(h, s)) && hazardContains(s.inst, p.actor.x, p.actor.y, 0.3)) m |= 1 << i;
  }
  return m;
}
/** A long lane consists of several strips in a row (same direction, same line). */
function sameLane(a: HazardRuntime, b: HazardRuntime): boolean {
  const d = a.inst.dir ?? 0;
  if (Math.cos(d - (b.inst.dir ?? 0)) < 0.99) return false;
  return Math.abs((b.inst.x - a.inst.x) * Math.sin(d) - (b.inst.y - a.inst.y) * Math.cos(d)) < 0.1;
}
function laneHead(i: number): number {
  for (let k = 0; k < i; k++) if (sameLane(lanes[k], lanes[i])) return k;
  return i;
}
registerPatternCondition('vr_open_currents', (c) => {
  if (hazardsOf(c.w, 'hz_current', lanes) === 0) return false;
  for (const h of lanes) if (laneRunning(h)) return false;
  return true;
});
registerAttackPattern('vr_open_currents', {
  begin(c) {
    const w = c.w;
    const n = hazardsOf(w, 'hz_current', lanes);
    const want = Math.min(n, Math.round(P(c, 'lanes', 2)));
    hazardsOf(w, 'hz_electrified_water', basins);
    // a basin that strikes at once must never be what a lane pushes into
    let warn = P(c, 'warn', c.atk.windup);
    for (const b of basins) if (basinDue(b) < warn + 0.5) warn += 0.5;
    let picked = 0;
    let chosen = 0;
    for (let k = 0; k < want; k++) {
      let best = -1;
      let bs = -Infinity;
      for (let i = 0; i < n; i++) {
        if ((picked & (1 << i)) !== 0 || laneHead(i) !== i) continue;
        const users = laneUsers(w, lanes[i]);
        let ok = true;
        for (let j = 0; j < n; j++) {
          if ((picked & (1 << j)) === 0) continue;
          // never tear one player in two directions
          const dot = Math.cos((lanes[i].inst.dir ?? 0) - (lanes[j].inst.dir ?? 0));
          if (dot < -0.5 && (users & laneUsers(w, lanes[j])) !== 0) ok = false;
        }
        if (!ok) continue;
        const score = ((users & 1) + (users >> 1)) * 2 + w.rng.ai.next();
        if (score > bs) {
          bs = score;
          best = i;
        }
      }
      if (best < 0) break;
      picked |= 1 << best;
      chosen++;
      const lane = lanes[best];
      for (const s of lanes) if (s === lane || sameLane(lane, s)) openLane(w, s, warn, P(c, 'duration', 8), P(c, 'speed', 3));
    }
    c.ai.n[0] = chosen;
  },
  fire(c) {
    c.w.vfx(c.atk.vfx ?? 'cast_water', c.e.x, c.e.y, c.ai.aimDir, 2, c.e.id);
  },
});

// ── vr_hold_under ────────────────────────────────────────────────────────────────────────────────────────────
// params: length, width, speed, lockTime, holdTime, tick, ramp, finalDmg
// ai.params of the owner: unterWasser_freeHits, _freeDamagePct, _soloDashes, _soloCostPct, _stagger
// n[0] metres left · n[1] tick timer · n[2] ticks · n[3] 0 lunge, 1 holding · n[4] victim id · n[5] time left
// n[6] aim locked / dashes pressed · n[7] boss hp at the grab · Actor.s0 = direct hits taken (enemy script)

/** Sim time of the last grab per boss (read by the mechanic vr_unter_wasser). */
const lastHold = new WeakMap<Actor, { id: number; t: number; freed: number; held: number }>();
export function holdRecord(e: Actor, now: number): { id: number; t: number; freed: number; held: number } {
  let r = lastHold.get(e);
  if (!r) {
    r = { id: 0, t: now, freed: 0, held: 0 };
    lastHold.set(e, r);
  }
  if (r.id !== e.id) {
    r.id = e.id;
    r.t = now;
    r.freed = 0;
    r.held = 0;
  }
  return r;
}

function grip(t: Actor): void {
  // "Unter Wasser": neither moving nor acting; deliberately no status (cleanses and CC resistance do not apply)
  t.cc |= CC.Stun | CC.Root;
  t.vx = t.vy = t.kx = t.ky = 0;
}
function letGo(w: World, t: Actor | null): void {
  if (!t) return;
  if (!hasStatus(t, 'stun')) t.cc &= ~CC.Stun;
  if (!hasStatus(t, 'root')) t.cc &= ~CC.Root;
  if (circleBlocked(w.layout, t.x, t.y, t.radius, false)) teleportActor(w, t, t.x, t.y);
}

registerAttackPattern('vr_hold_under', {
  begin(c) {
    c.ai.n[3] = 0;
    c.ai.n[4] = 0;
    c.ai.n[6] = 0;
    enemyTelegraph(c, { k: 'rect', len: P(c, 'length', 9) + c.e.radius + 0.6, width: P(c, 'width', 2) }, c.e.x, c.e.y, c.ai.aimDir, c.atk.windup, true);
    holdRecord(c.e, c.w.time).t = c.w.time;
  },
  windup(c, remaining) {
    if (c.ai.n[6] !== 0) return stand(c);
    if (remaining > P(c, 'lockTime', 0.5)) {
      enemyTrackTarget(c);
      return;
    }
    c.ai.n[6] = 1;
    plant(c);
    if (c.ai.teleId) c.w.telegraphEnd(c.ai.teleId);
    enemyTelegraph(c, { k: 'rect', len: P(c, 'length', 9) + c.e.radius + 0.6, width: P(c, 'width', 2) }, c.e.x, c.e.y, c.ai.aimDir, remaining, false);
  },
  fire(c) {
    c.ai.n[0] = P(c, 'length', 9);
    c.ai.n[6] = 0;
  },
  active(c) {
    const e = c.e;
    const ai = c.ai;
    const w = c.w;
    if (ai.n[3] === 0) return lunge(c);
    const t = w.getAlive(ai.n[4]);
    if (!t || t.downed) {
      // the partner's body floats free
      endHold(c, t);
      return false;
    }
    const cx = Math.cos(ai.aimDir);
    const cy = Math.sin(ai.aimDir);
    t.x = e.x + cx * (e.radius + t.radius + 0.25);
    t.y = e.y + cy * (e.radius + t.radius + 0.25);
    grip(t);
    ai.n[5] -= c.dt;
    ai.n[1] -= c.dt;
    if (ai.n[1] <= 0) {
      ai.n[1] += Math.max(0.2, P(c, 'tick', 0.5));
      enemyStrike(c, t, 1 + P(c, 'ramp', 0.25) * ai.n[2], HF.Spell | HF.Unavoidable | HF.NoCrit);
      ai.n[2]++;
      w.vfx('pool_water_still', t.x, t.y, 0, 1.2, t.id);
      if (!t.alive || t.downed) {
        endHold(c, t);
        return false;
      }
    }
    // ── ways out ──
    const pl = t.player;
    const solo = ablePlayers(w) < 2 || !pl;
    let progress: number;
    if (solo) {
      const need = bossParam(c.def, 'unterWasser_soloDashes', 3);
      if (pl && pl.bufSlot === Slot.Dash) {
        pl.bufSlot = -1;
        ai.n[6]++;
        w.vfx('burst_water', t.x, t.y, 0, 1, t.id);
      }
      progress = ai.n[6] / need;
      if (ai.n[6] >= need) {
        // tearing loose costs breath, never the last of it
        const cost = Math.min(t.maxHp * bossParam(c.def, 'unterWasser_soloCostPct', 0.15), t.hp - 1);
        if (cost > 0) t.hp -= cost;
        free(c, t, 0.6);
        return false;
      }
    } else {
      const hits = e.s0 / bossParam(c.def, 'unterWasser_freeHits', 5);
      const dmg = (ai.n[7] - e.hp) / (e.maxHp * bossParam(c.def, 'unterWasser_freeDamagePct', 0.012));
      progress = Math.max(hits, dmg);
      if (progress >= 1) {
        free(c, t, 1);
        return false;
      }
    }
    setBossSpecial(w, Math.min(1, progress), solo ? 'Unter Wasser – ausweichen!' : 'Unter Wasser – befreien!');
    if (ai.n[5] > 0) return true;
    // nobody came
    enemyStrike(c, t, P(c, 'finalDmg', 1.5) / Math.max(0.01, c.atk.dmg), HF.Spell | HF.Unavoidable | HF.NoCrit);
    endHold(c, t);
    if (t.alive && !t.downed) knockback(t, e.x, e.y, 36);
    return false;
  },
  end(c, interrupted) {
    if (c.ai.n[3] === 1 && interrupted) endHold(c, c.w.getAlive(c.ai.n[4]));
    telesEnd(c);
  },
});

function lunge(c: AttackCtx): boolean {
  const e = c.e;
  const ai = c.ai;
  const w = c.w;
  const cx = Math.cos(ai.aimDir);
  const cy = Math.sin(ai.aimDir);
  let step = P(c, 'speed', 16) * c.dt;
  if (step > ai.n[0]) step = ai.n[0];
  const x0 = e.x;
  const y0 = e.y;
  moveActor(w, e, cx * step, cy * step);
  e.facing = ai.aimDir;
  ai.n[0] -= step;
  const n = playerTargets(w, players);
  const half = P(c, 'width', 2) / 2;
  for (let i = 0; i < n; i++) {
    const t = players[i];
    if (t.invulnT > 0 || (t.player && t.player.dashT > 0)) continue; // dashed out of her arms
    const rx = t.x - e.x;
    const ry = t.y - e.y;
    const along = rx * cx + ry * cy;
    if (along < -t.radius || along > e.radius + t.radius + 0.3 || Math.abs(-rx * cy + ry * cx) > half + t.radius * 0.5) continue;
    ai.n[1] = P(c, 'tick', 0.5);
    ai.n[2] = 0;
    ai.n[3] = 1;
    ai.n[4] = t.id;
    ai.n[5] = P(c, 'holdTime', 4);
    ai.n[6] = 0;
    ai.n[7] = e.hp;
    e.s0 = 0;
    grip(t);
    if (t.player) t.player.bufSlot = -1;
    holdRecord(e, w.time).held++;
    playAnim(e, ANIM_CHANNEL, ai.n[5]);
    teleExtra(c, { k: 'circle', r: 1.6 }, t.x, t.y, 0, ai.n[5], false);
    w.vfx(c.atk.vfx ?? 'burst_water_shadow', t.x, t.y, 0, 2, t.id);
    const alone = ablePlayers(w) < 2;
    w.emit({ t: 'announce', text: 'Unter Wasser!', sub: alone ? 'Dreimal ausweichen, um freizukommen' : 'Schlagt auf sie ein, bis sie loslässt', style: 'warning' });
    return true;
  }
  const stuck = (e.x - x0) * (e.x - x0) + (e.y - y0) * (e.y - y0) < step * step * 0.1;
  if (ai.n[0] <= 0.01 || stuck) {
    // empty arms: she kneels there for a while
    const b = brainOf(ai);
    if (b) b.staggerUntil = Math.max(b.staggerUntil, w.time + c.atk.recover + 1.2);
    playAnim(e, ANIM_STUNNED, c.atk.recover + 1.2);
    return false;
  }
  return true;
}
function endHold(c: AttackCtx, t: Actor | null): void {
  c.ai.n[3] = 0;
  letGo(c.w, t);
  setBossSpecial(c.w, -1);
  telesEnd(c);
}
function free(c: AttackCtx, t: Actor, share: number): void {
  const w = c.w;
  endHold(c, t);
  t.invulnT = Math.max(t.invulnT, 1);
  holdRecord(c.e, w.time).freed++;
  w.vfx('burst_water_big', t.x, t.y, 0, 2.5);
  w.emit({ t: 'announce', text: 'Befreit!', sub: 'Dame Irmeline ist benommen', style: 'success' });
  if (ablePlayers(w) > 1) w.gainSoulEnergy(8);
  stunBoss(w, c.e, c.atk.recover + bossParam(c.def, 'unterWasser_stagger', 2.5) * share, false);
}
