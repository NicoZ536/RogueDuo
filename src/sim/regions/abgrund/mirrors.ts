/**
 * Mirrors: `ab_mirror_slab` throws projectiles of both sides back (angle in = angle out, side, damage and remaining
 * life unchanged), and the frontal mirror of the Kristallhüter sends player shots back to their owner.
 */
import type { World } from '../../core/world';
import { TEAM_ENEMY, TEAM_PLAYER, type Actor, type Projectile } from '../../core/entities';
import { S } from '../../core/stats';
import { slabsOf } from './room';
import { angDiff } from './util';

function turn(p: Projectile, dir: number): void {
  p.dir = dir;
  p.vx = Math.cos(dir) * p.speed;
  p.vy = Math.sin(dir) * p.speed;
  p.homing = 0;
  p.homeId = 0;
  p.hitCount = 0;
}

/** Runs once per tick after the projectiles moved: turns those round that would hit a whole slab next. */
export function stepSlabs(w: World, dt: number): void {
  if (w.projectiles.length === 0) return;
  const slabs = slabsOf(w);
  if (slabs.length === 0) return;
  for (let i = 0; i < w.projectiles.length; i++) {
    const p = w.projectiles[i];
    if (!p.active || p.lobbed || p.returns || !p.hitsWalls) continue;
    const nx = p.x + p.vx * dt * 1.6;
    const ny = p.y + p.vy * dt * 1.6;
    for (let k = 0; k < slabs.length; k++) {
      const s = slabs[k];
      if (s.brokenUntil > w.time) continue;
      const dx = p.x - s.prop.x;
      const dy = p.y - s.prop.y;
      if (dx * dx + dy * dy > 9 || p.vx * dx + p.vy * dy >= 0) continue; // far away or already leaving
      if (!w.shotBlocked(nx, ny) && (nx - s.prop.x) * (nx - s.prop.x) + (ny - s.prop.y) * (ny - s.prop.y) > 1.2 * 1.2) continue;
      // the slab is a plate: its face looks along `rot`
      const face = s.prop.rot ?? 0;
      let cx = Math.cos(face);
      let cy = Math.sin(face);
      if (Math.abs(p.vx * cx + p.vy * cy) < p.speed * 0.2) {
        // edge-on: bounces off the narrow side
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        cx = dx / d;
        cy = dy / d;
      }
      const dot = p.vx * cx + p.vy * cy;
      turn(p, Math.atan2(p.vy - 2 * dot * cy, p.vx - 2 * dot * cx));
      w.vfx('ab_mirror_glint', p.x, p.y, p.dir, 1);
      break;
    }
  }
}

/** Player shots that would hit the mirrored front of `e` turn round and fly back to whoever sent them. */
export function mirrorFront(w: World, e: Actor, half: number, dmgPct: number, speedMul: number, dt: number): void {
  for (let i = 0; i < w.projectiles.length; i++) {
    const p = w.projectiles[i];
    if (!p.active || p.team !== TEAM_PLAYER || p.lobbed || p.returning) continue;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const reach = e.radius + p.radius + p.speed * dt * 1.5;
    if (dx * dx + dy * dy > reach * reach || p.vx * dx + p.vy * dy >= 0) continue;
    if (Math.abs(angDiff(Math.atan2(dy, dx), e.facing)) > half) continue;
    const src = w.getAlive(p.ownerId);
    p.team = TEAM_ENEMY;
    p.ownerId = e.id;
    p.ownerPlayer = -1;
    // shots of a strong build stay survivable: never more than a heavy blow of the mirror itself
    p.amount = Math.min(p.amount * dmgPct, e.stats[S.weaponDamage] * 1.2);
    p.speed *= speedMul;
    p.returns = false;
    p.onHit = null;
    p.onHitFn = null;
    p.onTickFn = null;
    p.onEnd = null;
    p.statuses = null;
    p.abilityId = 'ab_frontspiegel';
    p.explodeRadius = 0;
    p.life = Math.max(p.life, 0.9);
    turn(p, src ? Math.atan2(src.y - p.y, src.x - p.x) : Math.atan2(dy, dx));
    w.vfx('guard_block', e.x, e.y, Math.atan2(dy, dx), e.radius, e.id);
  }
}

