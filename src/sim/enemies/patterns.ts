/**
 * Attack pattern helpers and the built-in patterns 'melee_arc' and 'shot'.
 * The helpers are the building blocks for further patterns (slam, charge, spread, ring, ground_aoe …).
 *
 * Pattern params (EnemyAttackDef.params):
 *   melee_arc — radius (default: range max + 0.6), arc (degrees, default 100), knockback
 *   shot      — count (1), spreadDeg (12 per extra shot), lockTime (0.15 s before the shot the aim stops tracking)
 */
import { DB } from '../../data/registry';
import type { ProjectileDef } from '../../data/types';
import { STATUS_IDS } from '../../shared/ids';
import { inCone, distToSegment } from '../../shared/math';
import type { TelegraphShape } from '../api';
import { spawnProjectile } from '../abilities/projectiles';
import { spawnZone } from '../abilities/zones';
import { dealDamage, lastHit } from '../combat/damage';
import { HF } from '../combat/flags';
import { applyStatus } from '../combat/status';
import { knockback } from '../core/collision';
import { CC, TEAM_PLAYER, type Actor, type Projectile, type Zone } from '../core/entities';
import { DTYPE_INDEX } from '../core/stats';
import { registerAttackPattern } from './ai';
import type { AttackCtx } from './types';

const scratch: Actor[] = [];
const DEG = Math.PI / 180;

/** Team hit by this enemy's attacks: the players — or everyone while the enemy is confused. */
export function enemyHitTeam(e: Actor): number {
  return (e.cc & CC.Confuse) !== 0 ? -1 : TEAM_PLAYER;
}

/** One hit of the running attack on `t` (damage × mul, EnemyAttackDef.status roll). Returns damage dealt. */
export function enemyStrike(c: AttackCtx, t: Actor, mul = 1, hf: number = HF.Melee): number {
  if (t === c.e) return 0;
  const atk = c.atk;
  const dmg = dealDamage(c.w, c.e, t, c.amount * mul, DTYPE_INDEX[atk.dtype], hf, atk.id, null);
  if (atk.status && t.alive && dmg > 0 && c.w.rng.combat.next() < atk.status.chance) {
    applyStatus(c.w, t, STATUS_IDS.indexOf(atk.status.id), atk.status.stacks ?? 1, atk.status.duration ?? 0, c.e);
  }
  return dmg;
}

export function enemyHitCircle(c: AttackCtx, x: number, y: number, r: number, mul = 1, hf: number = HF.Aoe): number {
  const n = c.w.queryTargets(x, y, r, enemyHitTeam(c.e), scratch);
  const kb = c.p('knockback');
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    enemyStrike(c, t, mul, hf);
    if (kb > 0 && t !== c.e && !lastHit.avoided) knockback(t, x, y, kb);
  }
  return n;
}

export function enemyHitArc(c: AttackCtx, x: number, y: number, dir: number, r: number, half: number, mul = 1, hf: number = HF.Melee): number {
  const n = c.w.queryTargets(x, y, r, enemyHitTeam(c.e), scratch);
  const kb = c.p('knockback');
  let k = 0;
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    if (t === c.e || !inCone(x, y, dir, half, r, t.x, t.y, t.radius)) continue;
    enemyStrike(c, t, mul, hf);
    if (kb > 0 && !lastHit.avoided) knockback(t, x, y, kb);
    k++;
  }
  return k;
}

export function enemyHitLine(c: AttackCtx, x: number, y: number, dir: number, len: number, halfWidth: number, mul = 1, hf: number = HF.Aoe): number {
  // the strike is rounded at both ends: they lie inside the drawn strip, not beyond it
  const cut = Math.min(halfWidth, len / 2);
  const ex = x + Math.cos(dir) * (len - cut);
  const ey = y + Math.sin(dir) * (len - cut);
  x += Math.cos(dir) * cut;
  y += Math.sin(dir) * cut;
  const n = c.w.queryTargets((x + ex) / 2, (y + ey) / 2, len / 2 + halfWidth, enemyHitTeam(c.e), scratch);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    if (t === c.e || distToSegment(t.x, t.y, x, y, ex, ey) > halfWidth + t.radius) continue;
    enemyStrike(c, t, mul, hf);
    k++;
  }
  return k;
}

const statusCache = new Map<object, { status: (typeof STATUS_IDS)[number]; idx: number; chance: number; duration: number; stacks: number }[]>();
/** Fire a projectile of the running attack (EnemyAttackDef.proj or the given def id). */
export function enemyShoot(c: AttackCtx, dir: number, projId?: string, mul = 1): Projectile | null {
  const id = projId ?? c.atk.proj ?? 'enemy_bolt';
  const def: ProjectileDef | undefined = DB.projectiles.find(id);
  if (!def) return null;
  const e = c.e;
  const p = spawnProjectile(c.w, def, e, e.x, e.y, dir, c.amount * mul, c.atk.dtype);
  p.hf = HF.Ranged;
  p.abilityId = c.atk.id;
  if (c.atk.status) {
    let st = statusCache.get(c.atk);
    if (!st) {
      const s = c.atk.status;
      st = [{ status: s.id, idx: STATUS_IDS.indexOf(s.id), chance: s.chance, duration: s.duration ?? 0, stacks: s.stacks ?? 1 }];
      statusCache.set(c.atk, st);
    }
    p.statuses = st;
  }
  return p;
}

/** Spawn a hostile zone of the running attack (EnemyAttackDef.zone or the given def id). `mul` scales the tick damage. */
export function enemyZone(c: AttackCtx, x: number, y: number, zoneId?: string, mul = 1): Zone | null {
  const def = DB.zones.find(zoneId ?? c.atk.zone ?? '');
  if (!def) return null;
  const z = spawnZone(c.w, def, c.e, x, y);
  z.amount = c.amount * mul;
  z.dtype = c.atk.dtype;
  z.hf = HF.Aoe | HF.Proc;
  z.abilityId = c.atk.id;
  return z;
}

/** Emit a hostile telegraph for the running attack and remember it in ai.teleId (auto-removed on fire / cancel). */
export function enemyTelegraph(c: AttackCtx, shape: TelegraphShape, x: number, y: number, dir: number, dur: number, follow = false): number {
  if (c.atk.telegraph === 'none') return 0;
  const id = c.w.telegraph(shape, x, y, dir, dur, true, follow ? c.e.id : undefined, c.e.boss ? 'boss' : 'danger');
  c.ai.teleId = id;
  return id;
}

/** Re-aim at the target (during windups). */
export function enemyTrackTarget(c: AttackCtx): void {
  const t = c.target;
  if (!t) return;
  const e = c.e;
  c.ai.aimX = t.x;
  c.ai.aimY = t.y;
  c.ai.aimDir = Math.atan2(t.y - e.y, t.x - e.x);
  e.facing = c.ai.aimDir;
}

registerAttackPattern('melee_arc', {
  begin(c) {
    const r = c.p('radius', c.atk.range[1] + 0.6) + c.e.radius;
    enemyTelegraph(c, { k: 'cone', r, half: (c.p('arc', 100) / 2) * DEG }, c.e.x, c.e.y, c.ai.aimDir, c.atk.windup, true);
  },
  fire(c) {
    const e = c.e;
    const r = c.p('radius', c.atk.range[1] + 0.6) + e.radius;
    enemyHitArc(c, e.x, e.y, c.ai.aimDir, r, (c.p('arc', 100) / 2) * DEG);
    c.w.vfx(c.atk.vfx ?? `slash_${c.atk.dtype}`, e.x, e.y, c.ai.aimDir, r, e.id);
  },
});

registerAttackPattern('shot', {
  begin(c) {
    enemyTelegraph(c, { k: 'rect', len: Math.min(c.atk.range[1] + 2, 14), width: 0.5 }, c.e.x, c.e.y, c.ai.aimDir, c.atk.windup, true);
  },
  windup(c, remaining) {
    if (remaining > c.p('lockTime', 0.15)) enemyTrackTarget(c);
  },
  fire(c) {
    const count = Math.max(1, Math.round(c.p('count', 1)));
    const spread = c.p('spreadDeg', 12 * (count - 1)) * DEG;
    for (let i = 0; i < count; i++) {
      const d = count === 1 ? c.ai.aimDir : c.ai.aimDir - spread / 2 + (spread * i) / (count - 1);
      enemyShoot(c, d);
    }
    c.w.vfx(c.atk.vfx ?? `cast_${c.atk.dtype}`, c.e.x, c.e.y, c.ai.aimDir, 1, c.e.id);
  },
});
