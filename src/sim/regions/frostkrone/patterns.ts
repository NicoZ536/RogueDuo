/**
 * Attack patterns of the Frostkrone enemies, three of them shared with the wardens and the queen:
 *   fk_icicle_slam    stomp (circle or travelling ring) that shakes icicles off the ceiling
 *   fk_ice_wall       wall of breakable segments between the players or in front of the target
 *   fk_thaw_frozen    channel that wakes frozen figures
 *   fk_douse_brazier  channel that puts out a fire bowl
 *   fk_death_light    mark on the colder player; the thawed guards go for it
 * Conventions as in the pattern library (docs/ENEMY_GUIDE.md §3): degrees, metres, seconds; `knockback` in force.
 */
import { DB } from '../../../data/registry';
import type { EnemyAttackDef } from '../../../data/types';
import { DEG, P, atkStatuses, countAdds, playerTargets, rawBlast, startWave, teleExtra, teleStyle, telesEnd } from '../../ai/patterns/lib';
import { registerPatternCondition } from '../../ai/select';
import { HF } from '../../combat/flags';
import { applyHitStatuses } from '../../combat/hits';
import { knockback } from '../../core/collision';
import { CC, TEAM_ENEMY, TEAM_PLAYER, type Actor } from '../../core/entities';
import type { World } from '../../core/world';
import { aiCancelAttack, registerAttackPattern } from '../../enemies/ai';
import { enemyStrike, enemyTelegraph } from '../../enemies/patterns';
import { spawnEnemy } from '../../enemies/spawn';
import type { AiCtx, AttackCtx } from '../../enemies/types';
import { chord, countFigures, nearestFigure, propById, raiseWall, takeFigure, type WallSpec } from './props';
import { coldOf, douseBrazier, firmTile, fkRoom, litBrazierNear } from './room';
import { ap, diffOrder, dist2, nearestPlayer } from './util';

const players: Actor[] = [];
const scratch: Actor[] = [];

/** Enemy level to pass to spawnEnemy for an add of `e` (the difficulty bonus is added there again). */
export function addLevel(w: World, e: Actor): number {
  return Math.max(1, e.level - (DB.difficulties.find(w.difficultyId)?.enemyLevelBonus ?? 0));
}
/** Silence breaks a channel too (hard control is handled by the engine). Returns true when it did. */
function hushed(c: AttackCtx, remaining: number): boolean {
  if (remaining <= 0.03 || (c.e.cc & CC.Silence) === 0) return false;
  aiCancelAttack(c.w, c.e);
  return true;
}

// ── fk_icicle_slam ───────────────────────────────────────────────────────────
// params: ring, radius, knockback, ringSpeed, icicles, icicleRadius, icicleDelay, icicleScatter, icicleDmgMul

const pts = new Float64Array(24);
/** Icicles: one over every player, the rest scattered around the attacker, at least 1.5 m apart. */
export function dropIcicles(c: AttackCtx, count: number, r: number, delay: number, scatter: number, mul: number): void {
  const w = c.w;
  const rng = w.rng.ai;
  const n = playerTargets(w, players);
  let k = 0;
  for (let i = 0; i < Math.min(12, count); i++) {
    let x = 0;
    let y = 0;
    let ok = false;
    if (i < n) {
      x = players[i].x;
      y = players[i].y;
      ok = true;
    }
    for (let t = 0; t < 10 && !ok; t++) {
      const a = rng.next() * Math.PI * 2;
      const d = Math.sqrt(rng.next()) * scatter;
      x = c.e.x + Math.cos(a) * d;
      y = c.e.y + Math.sin(a) * d;
      ok = firmTile(w.tile(x, y));
      for (let q = 0; q < k && ok; q++) ok = dist2(pts[q * 2], pts[q * 2 + 1], x, y) >= 2.25;
    }
    if (!ok) continue;
    pts[k * 2] = x;
    pts[k * 2 + 1] = y;
    k++;
    w.vfx('fk_icicle_drop', x, y, 0, delay);
    rawBlast(w, delay, c.e, TEAM_PLAYER, x, y, r, c.amount * mul, c.atk.dtype, c.atk.id, atkStatuses(c.atk), 'shatter_frost', teleStyle(c.e), true);
  }
}

/** Everybody inside the circle is struck and pushed outwards. */
export function stomp(c: AttackCtx, x: number, y: number, r: number, mul = 1): void {
  const n = c.w.queryTargets(x, y, r, TEAM_PLAYER, scratch);
  const kb = P(c, 'knockback', 0);
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    if (enemyStrike(c, t, mul, HF.Melee | HF.Aoe) > 0 && kb > 0) knockback(t, x, y, kb);
  }
}
registerAttackPattern('fk_icicle_slam', {
  begin(c) {
    const r = P(c, 'radius', 3);
    enemyTelegraph(c, P(c, 'ring', 0) > 0 ? { k: 'ring', r, inner: c.e.radius } : { k: 'circle', r }, c.e.x, c.e.y, 0, c.atk.windup, true);
  },
  fire(c) {
    const e = c.e;
    const r = P(c, 'radius', 3);
    if (P(c, 'ring', 0) > 0) startWave(c, e.x, e.y, e.radius, r, Math.max(1, P(c, 'ringSpeed', 9)));
    else stomp(c, e.x, e.y, r);
    c.w.vfx(c.atk.vfx ?? 'ground_crack_frost', e.x, e.y, 0, r, e.id);
    c.w.emit({ t: 'shake', amount: 0.35, dur: 0.25, x: e.x, y: e.y });
    dropIcicles(c, P(c, 'icicles', 3), P(c, 'icicleRadius', 1.3), Math.max(0.5, P(c, 'icicleDelay', 1)), P(c, 'icicleScatter', 6), P(c, 'icicleDmgMul', 0.8));
  },
});

// ── fk_ice_wall ──────────────────────────────────────────────────────────────
// ai.n[0..1] centre · n[2] direction · n[3] length (fixed when the windup starts)

const spec: WallSpec = { x: 0, y: 0, dir: 0, length: 0, thickness: 1.2, spacing: 1.5, duration: 6, hits: 3, fireBreaks: false, fireMul: 1 };

function playersApart(w: World): number {
  if (playerTargets(w, players) < 2) return 0;
  return Math.sqrt(dist2(players[0].x, players[0].y, players[1].x, players[1].y));
}
/** Decide where the wall will stand and announce it. */
export function aimWall(c: AttackCtx, length: number, thickness: number, dur: number): void {
  const w = c.w;
  const ai = c.ai;
  const gap = P(c, 'betweenPlayers', 1) > 0 ? playersApart(w) : 0;
  let x: number;
  let y: number;
  let dir: number;
  if (gap >= P(c, 'minPlayerGap', 3)) {
    x = (players[0].x + players[1].x) / 2;
    y = (players[0].y + players[1].y) / 2;
    dir = Math.atan2(players[1].y - players[0].y, players[1].x - players[0].x) + Math.PI / 2;
  } else {
    const t = c.target;
    const tx = t ? t.x : ai.aimX;
    const ty = t ? t.y : ai.aimY;
    const a = Math.atan2(c.e.y - ty, c.e.x - tx);
    const d = Math.min(2.5, Math.sqrt(dist2(tx, ty, c.e.x, c.e.y)) / 2);
    x = tx + Math.cos(a) * d;
    y = ty + Math.sin(a) * d;
    dir = a + Math.PI / 2;
  }
  let a = length > 0 ? length / 2 : chord(w, x, y, dir + Math.PI, 40);
  let b = length > 0 ? length / 2 : chord(w, x, y, dir, 40);
  a = Math.min(a, 40);
  b = Math.min(b, 40);
  ai.n[0] = x + (Math.cos(dir) * (b - a)) / 2;
  ai.n[1] = y + (Math.sin(dir) * (b - a)) / 2;
  ai.n[2] = dir;
  ai.n[3] = a + b;
  teleExtra(c, { k: 'rect', len: a + b, width: Math.max(1.8, thickness) }, ai.n[0] - (Math.cos(dir) * (a + b)) / 2, ai.n[1] - (Math.sin(dir) * (a + b)) / 2, dir, dur, false);
}
export function buildWall(c: AttackCtx, thickness: number, duration: number, hits: number, fireMul: number): void {
  const ai = c.ai;
  spec.x = ai.n[0];
  spec.y = ai.n[1];
  spec.dir = ai.n[2];
  spec.length = ai.n[3];
  spec.thickness = thickness;
  spec.spacing = Math.max(1, P(c, 'segmentSpacing', 2));
  spec.duration = duration;
  spec.hits = hits;
  spec.fireBreaks = P(c, 'fireBreaks', 0) > 0;
  spec.fireMul = fireMul;
  raiseWall(c.w, c.e, spec);
  c.w.vfx(c.atk.pattern === 'fk_ice_wall' ? (c.atk.vfx ?? 'pillar_frost') : 'pillar_frost', spec.x, spec.y, spec.dir, spec.length);
  c.w.emit({ t: 'sfx', id: 'sfx_fk_ice_wall_rise', x: spec.x, y: spec.y });
}

// the weaver likes her wall best between two people: with the pair together she only builds every other chance
registerPatternCondition('fk_ice_wall', (c, atk) => {
  if (playerTargets(c.w, players) < 2 || playersApart(c.w) >= ap(atk, 'minPlayerGap', 3)) return true;
  return (((c.w.tick / 60) | 0) + c.e.id) % 2 === 0;
});
registerAttackPattern('fk_ice_wall', {
  begin(c) {
    aimWall(c, P(c, 'length', 9), P(c, 'thickness', 1.2), c.atk.windup);
  },
  windup(c, remaining) {
    if (!c.e.boss) hushed(c, remaining);
  },
  fire(c) {
    telesEnd(c);
    buildWall(c, P(c, 'thickness', 1.2), P(c, 'duration', 6), P(c, 'wallHits', 3), P(c, 'fireHitMul', 1));
  },
  end(c, interrupted) {
    if (interrupted) telesEnd(c);
  },
});

// ── fk_thaw_frozen ───────────────────────────────────────────────────────────
// ai.n[0] number of figures · n[1..4] prop ids

function thawCount(w: World, atk: EnemyAttackDef): number {
  const hard = diffOrder(w) >= ap(atk, 'hardFromDifficulty', 99);
  return Math.min(4, Math.round(hard ? ap(atk, 'countHard', ap(atk, 'count', 2)) : ap(atk, 'count', 2)));
}
registerPatternCondition('fk_thaw_frozen', (c, atk) => {
  if (countAdds(c.w, c.e.id) >= ap(atk, 'maxAlive', 4)) return false;
  return countFigures(c.w, c.e.x, c.e.y, ap(atk, 'searchRadius', 8), ap(atk, 'fromPillars', 0) > 0) > 0;
});
const chosen = new Float64Array(4);
registerAttackPattern('fk_thaw_frozen', {
  begin(c) {
    const w = c.w;
    const e = c.e;
    const near = P(c, 'nearestToCaster', 0) > 0 ? null : nearestPlayer(w, e.x, e.y);
    const at = near ?? e;
    const want = Math.min(thawCount(w, c.atk), Math.round(P(c, 'maxAlive', 4)) - countAdds(w, e.id));
    let n = 0;
    while (n < want) {
      const p = nearestFigure(w, at.x, at.y, e.x, e.y, P(c, 'searchRadius', 8), P(c, 'fromPillars', 0) > 0, chosen, n);
      if (!p) break;
      chosen[n] = p.id;
      c.ai.n[1 + n] = p.id;
      n++;
      teleExtra(c, { k: 'circle', r: 1.2 }, p.x, p.y, 0, c.atk.windup, false);
      w.vfx('fk_thaw', p.x, p.y, 0, c.atk.windup, p.id);
    }
    c.ai.n[0] = n;
  },
  windup(c, remaining) {
    hushed(c, remaining);
  },
  fire(c) {
    telesEnd(c);
    const w = c.w;
    const e = c.e;
    if (!c.atk.summon) return;
    for (let k = 0; k < c.ai.n[0]; k++) {
      const p = propById(w, c.ai.n[1 + k]);
      if (!p) continue;
      const x = p.x;
      const y = p.y;
      const pillar = p.def.tall === true;
      takeFigure(w, p);
      // out of a pillar he steps towards the fight
      const t = nearestPlayer(w, x, y);
      const a = t ? Math.atan2(t.y - y, t.x - x) : 0;
      const off = pillar ? p.radius + 0.7 : 0;
      const add = spawnEnemy(w, c.atk.summon, x + Math.cos(a) * off, y + Math.sin(a) * off, { level: addLevel(w, e), spawnedBy: e.id, how: 'summon', spawnDelay: 0.8 });
      if (!add) continue;
      add.xp = Math.round(add.xp * P(c, 'xpMul', 0));
      w.vfx('fk_thaw', x, y, 0, 1.2);
    }
  },
  end(c, interrupted) {
    if (interrupted) telesEnd(c);
  },
});

// ── fk_douse_brazier ─────────────────────────────────────────────────────────
// ai.n[0] brazier slot · n[1] hp when the channel started · n[2] telegraph

registerPatternCondition('fk_douse_brazier', (c, atk) => litBrazierNear(c.w, c.e.x, c.e.y, ap(atk, 'radius', 6)) >= 0);
registerAttackPattern('fk_douse_brazier', {
  begin(c) {
    const slot = litBrazierNear(c.w, c.e.x, c.e.y, P(c, 'radius', 6) + 1);
    c.ai.n[0] = slot;
    c.ai.n[1] = c.e.hp;
    c.ai.n[2] = 0;
    const it = slot >= 0 ? fkRoom(c.w).braziers[slot] : null;
    if (!it) return;
    c.e.facing = Math.atan2(it.y - c.e.y, it.x - c.e.x);
    c.ai.n[2] = c.w.telegraph({ k: 'circle', r: 1.2 }, it.x, it.y, 0, c.atk.windup, true, undefined, 'hazard');
  },
  windup(c, remaining) {
    if (hushed(c, remaining)) return;
    if (remaining > 0.03 && c.ai.n[1] - c.e.hp >= c.e.maxHp * P(c, 'interruptDmgPct', 0.15)) {
      c.w.emit({ t: 'float', text: 'Unterbrochen!', x: c.e.x, y: c.e.y, style: 'good' });
      aiCancelAttack(c.w, c.e);
    }
  },
  fire(c) {
    if (c.ai.n[0] >= 0) douseBrazier(c.w, c.ai.n[0], P(c, 'relightLock', 4));
  },
  end(c) {
    if (c.ai.n[2]) c.w.telegraphEnd(c.ai.n[2]);
    c.ai.n[2] = 0;
  },
});

// ── fk_death_light ───────────────────────────────────────────────────────────
// params: duration, focusAllies, alliesRadius

/** The player who freezes harder (tie: the one with less hp). */
export function colderPlayer(w: World): Actor | null {
  const n = playerTargets(w, players);
  if (n < 2) return n > 0 ? players[0] : null;
  const a = players[0].player ? coldOf(w, players[0].player.index) : 0;
  const b = players[1].player ? coldOf(w, players[1].player.index) : 0;
  if (Math.abs(a - b) > 2) return a > b ? players[0] : players[1];
  return players[0].hp / players[0].maxHp <= players[1].hp / players[1].maxHp ? players[0] : players[1];
}
registerAttackPattern('fk_death_light', {
  begin(c) {
    const t = colderPlayer(c.w) ?? c.target;
    c.ai.n[0] = t ? t.id : 0;
    if (t) c.w.vfx('aura_shadow', t.x, t.y, 0, c.atk.windup, t.id);
  },
  windup(c, remaining) {
    hushed(c, remaining);
  },
  fire(c) {
    const w = c.w;
    const t = w.getAlive(c.ai.n[0]);
    const st = atkStatuses(c.atk);
    if (!t || t.downed || !st) return;
    applyHitStatuses(w, c.e, t, st);
    w.emit({ t: 'float', text: 'Totenlicht!', x: t.x, y: t.y - 0.6, style: 'bad' });
    if (P(c, 'focusAllies', 1) <= 0) return;
    const n = w.hash.query(c.e.x, c.e.y, P(c, 'alliesRadius', 16), TEAM_ENEMY, scratch);
    for (let i = 0; i < n; i++) {
      const a = scratch[i];
      if (!a.ai || !a.alive || a.boss || a.miniboss) continue;
      a.ai.tauntId = t.id;
      a.ai.tauntUntil = w.time + P(c, 'duration', 6);
    }
  },
});

export function inRear(c: AiCtx, arcDeg: number): boolean {
  let d = (c.dir - c.e.facing) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  else if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d) > Math.PI - (arcDeg * DEG) / 2;
}
