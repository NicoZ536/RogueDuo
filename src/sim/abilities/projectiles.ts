/**
 * Projectiles: straight, homing, lobbed, piercing, bouncing, returning, exploding; wall / tall prop collision.
 * Instances copy their behaviour from the ProjectileDef at spawn; scripts may override any instance field.
 */
import { DB } from '../../data/registry';
import type { ProjectileDef } from '../../data/types';
import type { DamageType } from '../../shared/ids';
import { turnTowards } from '../../shared/math';
import { landHit } from '../combat/hits';
import { damageProp, dealDamage, hitOpt } from '../combat/damage';
import { runEffects } from '../combat/effects';
import { HF } from '../combat/flags';
import { type Actor, type Projectile, type PropEnt } from '../core/entities';
import { DTYPE_INDEX, S } from '../core/stats';
import { World } from '../core/world';
import { synergyOnAbilityAt } from '../coop/synergy';

const scratch: Actor[] = [];

/** Spawn a projectile flying from (x, y) in `dir`. `amount` = base damage (attack damage × coeff). */
export function spawnProjectile(w: World, def: ProjectileDef, owner: Actor | null, x: number, y: number, dir: number, amount: number, dtype: DamageType): Projectile {
  const p = w.spawnProjectile();
  p.def = def;
  p.defIndex = DB.projectiles.index(def.id);
  let speedMul = 1;
  let areaMul = 1;
  if (owner) {
    p.team = owner.team;
    p.ownerId = owner.id;
    p.ownerPlayer = owner.ownerPlayer;
    speedMul += owner.stats[S.projSpeed];
    areaMul += owner.stats[S.areaSize];
    const off = owner.radius + 0.15;
    x += Math.cos(dir) * off;
    y += Math.sin(dir) * off;
    // never spawn inside a wall: fall back to the owner's position
    if (w.shotBlocked(x, y)) {
      x = owner.x;
      y = owner.y;
    }
  }
  p.x = x;
  p.y = y;
  p.sx = x;
  p.sy = y;
  p.dir = dir;
  p.speed = def.speed * speedMul;
  p.vx = Math.cos(dir) * p.speed;
  p.vy = Math.sin(dir) * p.speed;
  p.radius = def.radius;
  p.life = p.maxLife = def.lifetime;
  p.pierce = def.pierce;
  p.homing = def.homing ?? 0;
  p.explodeRadius = (def.explodeRadius ?? 0) * areaMul;
  p.lobbed = !!def.lobbed;
  p.bounces = def.bounces ?? 0;
  p.returns = !!def.returns;
  p.hitsWalls = def.hitsWalls !== false;
  p.amount = amount;
  p.dtype = dtype;
  p.onHit = def.onHit ?? null;
  p.tags = def.tags ?? null;
  if (p.lobbed) aimLobbed(p, x + Math.cos(dir) * def.speed * def.lifetime, y + Math.sin(dir) * def.speed * def.lifetime);
  return p;
}

/** Set the landing point of a lobbed projectile (flight time = distance / speed, at least 0.25 s). */
export function aimLobbed(p: Projectile, tx: number, ty: number): void {
  p.lobbed = true;
  p.sx = p.x;
  p.sy = p.y;
  p.tx = tx;
  p.ty = ty;
  const d = Math.sqrt((tx - p.x) * (tx - p.x) + (ty - p.y) * (ty - p.y));
  p.flightDur = Math.max(0.25, d / Math.max(1, p.speed));
  p.flightT = 0;
  p.life = p.maxLife = p.flightDur + 0.1;
}

function alreadyHit(p: Projectile, id: number): boolean {
  const n = p.hitCount < p.hitIds.length ? p.hitCount : p.hitIds.length;
  for (let i = 0; i < n; i++) if (p.hitIds[i] === id) return true;
  return false;
}
function markHit(p: Projectile, id: number): void {
  p.hitIds[p.hitCount % p.hitIds.length] = id;
  p.hitCount++;
}

function strike(w: World, p: Projectile, a: Actor, amount: number, extraHf: number): void {
  const owner = p.ownerId ? w.getAlive(p.ownerId) : null;
  hitOpt.critBonus = p.critBonus;
  hitOpt.critDmgBonus = p.critDmgBonus;
  hitOpt.weight = p.weight;
  // direct hits push along the flight path, explosions away from their centre
  const blast = (extraHf & HF.Aoe) !== 0;
  hitOpt.dirX = blast ? a.x - p.x : p.vx;
  hitOpt.dirY = blast ? a.y - p.y : p.vy;
  const dealt = dealDamage(w, owner, a, amount, DTYPE_INDEX[p.dtype], p.hf | extraHf, p.abilityId, p.tags);
  const landed = landHit(w, owner, a, p.statuses, p.knockback, p.x - p.vx * 0.05, p.y - p.vy * 0.05);
  if (landed && p.onHit) runEffects(w, p.onHit, owner, a, a.x, a.y, p.scale, p.hf | HF.Proc, p.abilityId, -1, -1, p.team);
  if (p.onHitFn) p.onHitFn(w, p, a, dealt, !landed);
}

/** Area damage of an exploding projectile at its current position (the directly hit actor / prop is excluded). */
export function explodeProjectile(w: World, p: Projectile, except: Actor | null, exceptProp: PropEnt | null = null): void {
  const r = p.explodeRadius;
  const team = World.enemyTeam(p.team);
  const n = w.queryTargets(p.x, p.y, r, team, scratch);
  // copy: strike() may run effects that reuse query scratch arrays elsewhere, but never this one
  for (let i = 0; i < n; i++) {
    const a = scratch[i];
    if (a === except) continue;
    strike(w, p, a, p.amount * p.explodeMul, HF.Aoe);
  }
  for (let i = 0; i < w.props.length; i++) {
    const pr = w.props[i];
    if (!pr.active || pr === exceptProp) continue;
    const dx = pr.x - p.x;
    const dy = pr.y - p.y;
    if (dx * dx + dy * dy <= (r + pr.radius) * (r + pr.radius)) damageProp(w, pr, p.amount * p.explodeMul, w.getAlive(p.ownerId), p.dtype);
  }
}

function endProjectile(w: World, p: Projectile, hit: Actor | null, impact: boolean, hitProp: PropEnt | null = null): void {
  if (!p.active) return;
  p.active = false;
  if (impact) {
    if (p.explodeRadius > 0) explodeProjectile(w, p, hit, hitProp);
    const fx = p.vfxImpact ?? (p.explodeRadius > 0 ? `explosion_${p.dtype}` : `hit_${p.dtype}`);
    w.vfx(fx, p.x, p.y, p.dir, p.explodeRadius > 0 ? p.explodeRadius : undefined);
    if (p.ownerPlayer >= 0 && p.tags) synergyOnAbilityAt(w, p.ownerPlayer, w.getAlive(p.ownerId), p.tags, p.x, p.y, Math.max(p.radius, p.explodeRadius), p);
  }
  if (p.onEnd) p.onEnd(w, p, hit);
}

/** Remove a projectile without impact effects. */
export function removeProjectile(p: Projectile): void {
  p.active = false;
}

export function stepProjectiles(w: World, dt: number): void {
  const list = w.projectiles;
  const count = list.length; // projectiles spawned during this pass start moving next tick
  for (let i = 0; i < count; i++) {
    const p = list[i];
    if (!p.active) continue;
    p.life -= dt;
    const enemyTeam = World.enemyTeam(p.team);

    if (p.lobbed) {
      p.flightT += dt;
      let t = p.flightT / p.flightDur;
      if (t > 1) t = 1;
      p.x = p.sx + (p.tx - p.sx) * t;
      p.y = p.sy + (p.ty - p.sy) * t;
      const dist = Math.sqrt((p.tx - p.sx) * (p.tx - p.sx) + (p.ty - p.sy) * (p.ty - p.sy));
      p.z = 0.9 * (1 - t) + 4 * Math.min(4, 1 + dist * 0.25) * t * (1 - t);
      if (t >= 1) {
        if (p.explodeRadius <= 0) p.explodeRadius = p.radius + 0.6;
        endProjectile(w, p, null, true);
      }
      continue;
    }

    if (p.returns && !p.returning && p.life <= p.maxLife * 0.5) {
      p.returning = true;
      p.hitCount = 0;
    }
    if (p.returning) {
      const owner = w.getAlive(p.ownerId);
      if (!owner) {
        endProjectile(w, p, null, false);
        continue;
      }
      const dx = owner.x - p.x;
      const dy = owner.y - p.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.8) {
        endProjectile(w, p, null, false);
        continue;
      }
      p.dir = Math.atan2(dy, dx);
      p.vx = (dx / d) * p.speed;
      p.vy = (dy / d) * p.speed;
      if (p.life < 0.2) p.life = 0.2; // always make it home
    } else if (p.homing > 0) {
      p.homeT -= dt;
      let tgt = p.homeId ? w.getAlive(p.homeId) : null;
      if (tgt && (!tgt.targetable || alreadyHit(p, tgt.id))) tgt = null;
      if (!tgt && p.homeT <= 0) {
        p.homeT = 0.1;
        const n = w.queryTargets(p.x, p.y, 10, enemyTeam, scratch);
        let bd = Infinity;
        for (let k = 0; k < n; k++) {
          const a = scratch[k];
          if (alreadyHit(p, a.id)) continue;
          const dx = a.x - p.x;
          const dy = a.y - p.y;
          const d = dx * dx + dy * dy;
          if (d < bd || (d === bd && tgt !== null && a.id < tgt.id)) {
            bd = d;
            tgt = a;
          }
        }
        p.homeId = tgt ? tgt.id : 0;
      }
      if (tgt) {
        p.dir = turnTowards(p.dir, Math.atan2(tgt.y - p.y, tgt.x - p.x), p.homing * dt);
        p.vx = Math.cos(p.dir) * p.speed;
        p.vy = Math.sin(p.dir) * p.speed;
      }
    }

    const nx = p.x + p.vx * dt;
    const ny = p.y + p.vy * dt;
    if (p.hitsWalls && w.shotBlocked(nx, ny)) {
      if (p.returns && !p.returning) {
        p.returning = true;
        p.hitCount = 0;
        continue;
      }
      if (!p.returning) {
        endProjectile(w, p, null, true);
        continue;
      }
    }
    p.x = nx;
    p.y = ny;
    if (p.onTickFn) p.onTickFn(w, p, dt);
    if (p.life <= 0) {
      endProjectile(w, p, null, p.explodeRadius > 0);
      continue;
    }

    // destructible props
    if (w.props.length > 0) {
      let stopped = false;
      for (let k = 0; k < w.props.length; k++) {
        const pr = w.props[k];
        if (!pr.active || pr.passive) continue;
        const dx = pr.x - p.x;
        const dy = pr.y - p.y;
        const rr = pr.radius + p.radius;
        if (dx * dx + dy * dy > rr * rr || alreadyHit(p, pr.id)) continue;
        markHit(p, pr.id); // one hit per prop and flight, like actors
        damageProp(w, pr, p.amount, w.getAlive(p.ownerId), p.dtype);
        if (p.pierce === 0) {
          endProjectile(w, p, null, true, pr);
          stopped = true;
        } else if (p.pierce > 0) p.pierce--;
        break;
      }
      if (stopped) continue;
    }

    // actors
    const n = w.queryTargets(p.x, p.y, p.radius, enemyTeam, scratch);
    for (let k = 0; k < n && p.active; k++) {
      const a = scratch[k];
      if (alreadyHit(p, a.id)) continue;
      markHit(p, a.id);
      strike(w, p, a, p.amount, 0);
      if (p.bounces > 0) {
        p.bounces--;
        const next = nextBounceTarget(w, p, enemyTeam);
        if (next) {
          if (p.explodeRadius > 0) explodeProjectile(w, p, a);
          p.homeId = next.id;
          if (p.homing < 14) p.homing = 14;
          p.dir = Math.atan2(next.y - p.y, next.x - p.x);
          p.vx = Math.cos(p.dir) * p.speed;
          p.vy = Math.sin(p.dir) * p.speed;
          p.life = Math.max(p.life, 0.8);
          break;
        }
        endProjectile(w, p, a, true);
      } else if (p.pierce === 0) {
        endProjectile(w, p, a, true);
      } else if (p.pierce > 0) {
        p.pierce--;
      }
    }

    // co-op: projectile passing through a partner's zone
    if (p.active && p.ownerPlayer >= 0 && p.tags && w.zones.length > 0 && (w.tick + p.id) % 3 === 0) {
      synergyOnAbilityAt(w, p.ownerPlayer, w.getAlive(p.ownerId), p.tags, p.x, p.y, p.radius, p);
    }
  }
}

const bounceScratch: Actor[] = [];
function nextBounceTarget(w: World, p: Projectile, team: number): Actor | null {
  const n = w.queryTargets(p.x, p.y, 8, team, bounceScratch);
  let best: Actor | null = null;
  let bd = Infinity;
  for (let i = 0; i < n; i++) {
    const a = bounceScratch[i];
    if (alreadyHit(p, a.id)) continue;
    const dx = a.x - p.x;
    const dy = a.y - p.y;
    const d = dx * dx + dy * dy;
    if (d < bd || (d === bd && best !== null && a.id < best.id)) {
      bd = d;
      best = a;
    }
  }
  return best;
}
