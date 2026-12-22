/**
 * Attack patterns of the region's regular enemies, two of them shared with the wardens and the king:
 *   vr_harpoon     harpoon line; the rope stays taut for a moment and can be cut before it reels the victim in
 *   vr_discharge   shock ring from the caster, optionally leaving EnemyAttackDef.zone behind
 *   vr_rise        dives and comes up at a marked point (target choice, tracking marker, water, repeats)
 *   vr_summon      adds that step out of anchors (`court*`, `guard*`) or out of nearby water
 *   vr_crown_ring  ring of (returning) projectiles, every lane marked, random rotation
 * Conventions as in the pattern library (docs/ENEMY_GUIDE.md §3): degrees, metres, seconds; `knockback` in force.
 */
import { DB } from '../../../data/registry';
import type { EnemyAttackDef } from '../../../data/types';
import { spawnProjectile } from '../../abilities/projectiles';
import { registerPatternCondition } from '../../ai/select';
import { DEG, P, addSpot, countAdds, dropZone, freeTelegraph, playerTargets, projReach, rayLen, retele, spot, startWave, teleExtra, telesEnd } from '../../ai/patterns/lib';
import { HF } from '../../combat/flags';
import { findFreeSpot, moveActor, teleportActor } from '../../core/collision';
import type { Actor } from '../../core/entities';
import type { World } from '../../core/world';
import { registerAttackPattern } from '../../enemies/ai';
import { enemyHitCircle, enemyHitTeam, enemyShoot, enemyStrike, enemyTelegraph, enemyTrackTarget } from '../../enemies/patterns';
import { spawnEnemy, summonSpoils } from '../../enemies/spawn';
import type { AiCtx, AttackCtx } from '../../enemies/types';
import { ablePlayers, clearOfChair, strikesRope, stunBoss } from './util';
import { deepAhead, dunk, nearestWater, playerWithin } from './water';

const scratch: Actor[] = [];
const players: Actor[] = [];

// ── vr_harpoon ───────────────────────────────────────────────────────────────────────────────────────────────
// params: length, width, lockTime, pull, pullTo, reelDelay, reelTime, cuttable, cutStagger
// n[0] 0 = nothing caught, 1 = rope taut, 2 = reeling · n[1] timer · n[2] victim id · n[3] aim locked · n[4] fx timer

function rope(c: AttackCtx, t: Actor): void {
  if (!c.w.eventsSaturated) c.w.emit({ t: 'vfx', fx: c.atk.vfx ?? 'chain_physical_rope', x: c.e.x, y: c.e.y, x2: t.x, y2: t.y, ent: t.id, dur: 0.15 });
}

registerAttackPattern('vr_harpoon', {
  begin(c) {
    c.ai.n[0] = 0;
    c.ai.n[3] = 0;
    enemyTelegraph(c, { k: 'rect', len: P(c, 'length', 12) + c.e.radius, width: P(c, 'width', 0.8) }, c.e.x, c.e.y, c.ai.aimDir, c.atk.windup, true);
  },
  windup(c, remaining) {
    const lock = Math.min(c.atk.windup, P(c, 'lockTime', 0.4));
    if (remaining > lock) {
      enemyTrackTarget(c);
      return;
    }
    if (c.ai.n[3] !== 0) return;
    c.ai.n[3] = 1;
    retele(c, { k: 'rect', len: P(c, 'length', 12) + c.e.radius, width: P(c, 'width', 0.8) }, c.e.x, c.e.y, c.ai.aimDir, remaining, true);
  },
  fire(c) {
    const e = c.e;
    const w = c.w;
    const ai = c.ai;
    const dir = ai.aimDir;
    const cx = Math.cos(dir);
    const cy = Math.sin(dir);
    const len = rayLen(w, e.x, e.y, dir, P(c, 'length', 12) + e.radius);
    const half = P(c, 'width', 0.8) / 2;
    const n = w.queryTargets(e.x + (cx * len) / 2, e.y + (cy * len) / 2, len / 2 + half, enemyHitTeam(e), scratch);
    let best: Actor | null = null;
    let bd = Infinity;
    for (let i = 0; i < n; i++) {
      const t = scratch[i];
      if (t === e) continue;
      const rx = t.x - e.x;
      const ry = t.y - e.y;
      const along = rx * cx + ry * cy;
      if (along < 0 || along > len + t.radius || Math.abs(-rx * cy + ry * cx) > half + t.radius || along >= bd) continue;
      bd = along;
      best = t;
    }
    const def = DB.projectiles.find(c.atk.proj);
    if (def) spawnProjectile(w, def, e, e.x, e.y, dir, 0, c.atk.dtype); // the damage is dealt right here
    ai.n[0] = 0;
    if (!best || enemyStrike(c, best, 1, HF.Ranged) <= 0 || !best.alive || best.downed) return;
    ai.n[0] = 1;
    ai.n[1] = P(c, 'reelDelay', 0.6);
    ai.n[2] = best.id;
    ai.n[4] = 0;
    rope(c, best);
    if (best.player) w.emit({ t: 'float', text: ablePlayers(w) > 1 ? 'Kappt das Seil!' : 'Ausweichen kappt das Seil!', x: best.x, y: best.y - 0.8, style: 'bad' });
  },
  active(c) {
    const ai = c.ai;
    const e = c.e;
    const w = c.w;
    if (ai.n[0] === 0) return false;
    const t = w.getAlive(ai.n[2]);
    if (!t || t.downed || !t.targetable) return false;
    const dx = e.x - t.x;
    const dy = e.y - t.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    e.facing = Math.atan2(-dy, -dx);
    ai.n[4] -= c.dt;
    if (ai.n[4] <= 0) {
      ai.n[4] = 0.1;
      rope(c, t);
    }
    if (P(c, 'cuttable', 1) > 0 && cutBySomeone(w, t, e)) {
      w.vfx('chain_break', (e.x + t.x) / 2, (e.y + t.y) / 2, 0, 1);
      w.emit({ t: 'float', text: 'Seil gekappt!', x: t.x, y: t.y - 0.6, style: 'good' });
      w.gainSoulEnergy(3);
      stunBoss(w, e, P(c, 'cutStagger', 1.5), false);
      return false;
    }
    ai.n[1] -= c.dt;
    if (ai.n[0] === 1) {
      if (ai.n[1] > 0) return true;
      ai.n[0] = 2;
      ai.n[1] = P(c, 'reelTime', 0.35);
      return true;
    }
    // reeling in: over the edge of a quay the victim goes under
    const speed = P(c, 'pull', 4) / Math.max(0.1, P(c, 'reelTime', 0.35));
    const step = Math.min(speed * c.dt, d - e.radius - t.radius - P(c, 'pullTo', 0.8));
    if (step > 0 && (t.invulnT <= 0 || t.player === null)) {
      const deep = deepAhead(w, t.x, t.y, dx / d, dy / d, t.radius + 0.15);
      if (deep > 0) {
        dunk(w, t, t.x + (dx / d) * (deep + 0.3), t.y + (dy / d) * (deep + 0.3));
        return false;
      }
      moveActor(w, t, (dx / d) * step, (dy / d) * step);
    }
    return ai.n[1] > 0;
  },
});
/** The partner cuts the rope with any blow, shot or dash through it; alone, the victim's own dash tears it. */
function cutBySomeone(w: World, victim: Actor, e: Actor): boolean {
  const own = victim.player;
  if (own && own.dashT > 0 && ablePlayers(w) < 2) return true;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p || p === own) continue;
    if (strikesRope(w, p, e.x, e.y, victim.x, victim.y)) return true;
  }
  return false;
}

// ── vr_discharge ─────────────────────────────────────────────────────────────────────────────────────────────
// params: radius, speed, zoneRadius, zoneDuration, zoneDmg (× attacker damage per tick), submergeAfter (read by the AI)

registerAttackPattern('vr_discharge', {
  begin(c) {
    enemyTelegraph(c, { k: 'circle', r: P(c, 'radius', 4) }, c.e.x, c.e.y, 0, c.atk.windup, true);
  },
  fire(c) {
    const e = c.e;
    const r = P(c, 'radius', 4);
    startWave(c, e.x, e.y, 0, r, Math.max(1, P(c, 'speed', 10)));
    c.w.vfx(c.atk.vfx ?? `nova_${c.atk.dtype}`, e.x, e.y, 0, r, e.id);
    if (c.atk.zone) dropZone(c, e.x, e.y);
  },
});

// ── vr_rise ──────────────────────────────────────────────────────────────────────────────────────────────────
// params: radius, behind, offset, trackTime, targetLowestHp, targetHighestHp, needsWater, repeats, repeatDelay,
//         alternateTargets
// n[0] strikes left · n[1] timer of the running marker · n[2] locked · n[3] victim id · n[4] follow telegraph · n[5] track time left

function riseVictim(c: AttackCtx, last: number): Actor | null {
  const n = playerTargets(c.w, players);
  if (n === 0) return c.target;
  if (last !== 0 && n > 1 && P(c, 'alternateTargets', 0) > 0) return players[0].id === last ? players[1] : players[0];
  const low = P(c, 'targetLowestHp', 0) > 0;
  const high = P(c, 'targetHighestHp', 0) > 0;
  if (!low && !high) return c.target;
  let best = players[0];
  for (let i = 1; i < n; i++) {
    const a = players[i].hp / players[i].maxHp;
    const b = best.hp / best.maxHp;
    if (low ? a < b : a > b) best = players[i];
  }
  return best;
}
const point = { x: 0, y: 0 };

function riseMark(c: AttackCtx, dur: number): void {
  const ai = c.ai;
  const t = riseVictim(c, ai.n[3]);
  ai.n[3] = t ? t.id : 0;
  ai.n[1] = dur;
  ai.n[2] = 0;
  // the marker follows its victim for a moment, then snaps in place with at least 0.4 s left to leave it
  ai.n[5] = t ? Math.min(P(c, 'trackTime', 0), dur - 0.4) : 0;
  if (ai.n[5] > 0 && t) ai.n[4] = freeTelegraph(c, { k: 'circle', r: P(c, 'radius', 2.2) }, t.x, t.y, 0, ai.n[5], t.id);
  else riseLock(c);
}
function riseLock(c: AttackCtx): void {
  const ai = c.ai;
  const e = c.e;
  const w = c.w;
  if (ai.n[4]) w.telegraphEnd(ai.n[4]);
  ai.n[4] = 0;
  ai.n[2] = 1;
  const t = w.getAlive(ai.n[3]);
  if (t) {
    const off = P(c, 'behind', 0) > 0 ? P(c, 'offset', 1.2) + t.radius : P(c, 'offset', 0);
    point.x = t.x - Math.cos(t.facing) * off;
    point.y = t.y - Math.sin(t.facing) * off;
    if (P(c, 'needsWater', 0) > 0) {
      const wet = nearestWater(w, point.x, point.y, 4);
      if (wet) {
        point.x = wet.x;
        point.y = wet.y;
      }
    }
    clearOfChair(w, c.def, point);
    const free = findFreeSpot(w, point.x, point.y, Math.min(e.radius, 1), 4, e.flying);
    ai.aimX = free.x;
    ai.aimY = free.y;
    ai.aimDir = Math.atan2(t.y - ai.aimY, t.x - ai.aimX);
  }
  teleExtra(c, { k: 'circle', r: P(c, 'radius', 2.2) }, ai.aimX, ai.aimY, 0, Math.max(0.05, ai.n[1]), false);
}
function riseTick(c: AttackCtx, remaining: number): void {
  c.ai.n[1] = remaining;
  if (c.ai.n[2] !== 0) return;
  c.ai.n[5] -= c.dt;
  if (c.ai.n[5] <= 0) riseLock(c);
}
function riseStrike(c: AttackCtx): void {
  const e = c.e;
  const ai = c.ai;
  if (ai.n[2] === 0) riseLock(c);
  telesEnd(c);
  c.w.vfx('blink_out', e.x, e.y, 0, e.radius * 2);
  teleportActor(c.w, e, ai.aimX, ai.aimY);
  e.facing = ai.aimDir;
  const r = P(c, 'radius', 2.2);
  enemyHitCircle(c, ai.aimX, ai.aimY, r, 1, HF.Melee | HF.Aoe);
  c.w.vfx(c.atk.vfx ?? 'teleport_water', ai.aimX, ai.aimY, ai.aimDir, r, e.id);
}

registerAttackPattern('vr_rise', {
  begin(c) {
    c.ai.n[3] = 0;
    c.ai.n[4] = 0;
    riseMark(c, c.atk.windup);
  },
  windup(c, remaining) {
    riseTick(c, remaining);
  },
  fire(c) {
    riseStrike(c);
    c.ai.n[0] = Math.max(1, Math.round(P(c, 'repeats', 1))) - 1;
    if (c.ai.n[0] > 0) riseMark(c, Math.max(0.6, P(c, 'repeatDelay', 0.9)));
  },
  active(c) {
    const ai = c.ai;
    if (ai.n[0] <= 0) return false;
    riseTick(c, ai.n[1] - c.dt);
    if (ai.n[1] > 0) return true;
    riseStrike(c);
    ai.n[0]--;
    if (ai.n[0] <= 0) return false;
    riseMark(c, Math.max(0.6, P(c, 'repeatDelay', 0.9)));
    return true;
  },
  end(c) {
    if (c.ai.n[4]) c.w.telegraphEnd(c.ai.n[4]);
    c.ai.n[4] = 0;
    telesEnd(c);
  },
});

// ── vr_summon ────────────────────────────────────────────────────────────────────────────────────────────────
// params: count, max, countSolo, maxSolo (one player on his feet; default count / max), spawnDelay, spawnRadius, fromAnchors, needsWater, waterRange, hpMul, dmgMul

const ANCHORS = ['court1', 'court2', 'court3', 'court4', 'court5', 'court6', 'court7', 'court8', 'guard1', 'guard2'];
const ADD_CLEAR = 3.5;

registerPatternCondition('vr_summon', (c: AiCtx, atk: EnemyAttackDef) => {
  const p = atk.params;
  if (!DB.enemies.has(atk.summon ?? '') || countAdds(c.w, c.e.id) >= (ablePlayers(c.w) < 2 ? (p.maxSolo ?? p.max ?? 4) : (p.max ?? 4))) return false;
  return !(p.needsWater > 0) || nearestWater(c.w, c.e.x, c.e.y, p.waterRange ?? 6, ADD_CLEAR) !== null;
});

/** Entry point of add number `i`: arena anchor, water cell near the caster, else a ring around the caster. */
function entryPoint(c: AttackCtx, i: number, base: number): boolean {
  const w = c.w;
  const e = c.e;
  if (P(c, 'fromAnchors', 0) > 0) {
    for (let pass = 0; pass < 2; pass++) {
      for (let k = 0; k < ANCHORS.length; k++) {
        const at = w.layout.tags[ANCHORS[(k * 3 + base + i * 7) % ANCHORS.length]];
        if (!at || (pass === 0 && playerWithin(w, at.x, at.y, ADD_CLEAR))) continue;
        spot.x = at.x;
        spot.y = at.y;
        return true;
      }
    }
  }
  if (P(c, 'needsWater', 0) > 0) {
    const range = P(c, 'waterRange', 6);
    for (let k = 0; k < 14; k++) {
      const a = w.rng.ai.next() * Math.PI * 2;
      const d = Math.sqrt(w.rng.ai.next()) * range;
      const wet = nearestWater(w, e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 1.2, ADD_CLEAR);
      if (!wet) continue;
      spot.x = wet.x;
      spot.y = wet.y;
      return true;
    }
    const wet = nearestWater(w, e.x, e.y, range, 2.5);
    if (!wet) return false;
    spot.x = wet.x;
    spot.y = wet.y;
    return true;
  }
  addSpot(w, e.x, e.y, base + i * 2.1, P(c, 'spawnRadius', 3) + e.radius);
  return true;
}

registerAttackPattern('vr_summon', {
  begin(c) {
    teleExtra(c, { k: 'circle', r: c.e.radius + 1 }, c.e.x, c.e.y, 0, c.atk.windup, true);
  },
  fire(c) {
    telesEnd(c);
    const w = c.w;
    const e = c.e;
    const id = c.atk.summon;
    if (!id) return;
    const solo = ablePlayers(w) < 2;
    const cap = solo ? P(c, 'maxSolo', P(c, 'max', 4)) : P(c, 'max', 4);
    const count = Math.round(solo ? P(c, 'countSolo', P(c, 'count', 2)) : P(c, 'count', 2));
    const delay = P(c, 'spawnDelay', 0.8);
    const diff = DB.difficulties.find(w.difficultyId);
    const level = Math.max(1, e.level - (diff ? diff.enemyLevelBonus : 0));
    const base = w.rng.ai.int(0, 9);
    let alive = countAdds(w, e.id);
    for (let i = 0; i < count && alive < cap; i++) {
      if (!entryPoint(c, i, base)) break;
      const add = spawnEnemy(w, id, spot.x, spot.y, { level, spawnedBy: e.id, spawnDelay: delay, how: 'summon', hpMul: P(c, 'hpMul', 1), dmgMul: P(c, 'dmgMul', 1) });
      if (!add) break;
      summonSpoils(e, add);
      alive++;
      w.vfx(c.atk.vfx ?? 'spawn_water', add.x, add.y, 0, add.radius * 2, add.id);
    }
  },
  end(c) {
    telesEnd(c);
  },
});

// ── vr_crown_ring ────────────────────────────────────────────────────────────────────────────────────────────
// params: count (lanes, at most 8), width (lane width, default projectile width), randomOffset

registerAttackPattern('vr_crown_ring', {
  begin(c) {
    const n = Math.min(8, Math.max(3, Math.round(P(c, 'count', 8))));
    const def = DB.projectiles.find(c.atk.proj);
    c.ai.n[0] = c.ai.aimDir + (P(c, 'randomOffset', 0) > 0 ? c.w.rng.ai.next() * ((Math.PI * 2) / n) : 0);
    const width = P(c, 'width', def ? def.radius * 2 + 0.3 : 1);
    // returning blades turn around half way
    const len = projReach(def) * (def && def.returns ? 0.5 : 1) + c.e.radius + 0.6;
    for (let k = 0; k < n; k++) teleExtra(c, { k: 'rect', len, width }, c.e.x, c.e.y, c.ai.n[0] + (k * 360 * DEG) / n, c.atk.windup, true);
  },
  fire(c) {
    telesEnd(c);
    const n = Math.min(8, Math.max(3, Math.round(P(c, 'count', 8))));
    for (let k = 0; k < n; k++) enemyShoot(c, c.ai.n[0] + (k * 360 * DEG) / n);
    c.w.vfx(c.atk.vfx ?? `cast_${c.atk.dtype}`, c.e.x, c.e.y, c.ai.n[0], 2, c.e.id);
  },
  end(c) {
    telesEnd(c);
  },
});
