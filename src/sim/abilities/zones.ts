/**
 * Zones: persistent ground effects. Tick ZoneDef.enemyTick / allyTick on actors inside, may be attached to
 * their owner, may be traps (arm, then trigger once), may pull and rotate. Shapes: circle, ring, rect, cone.
 *
 * Tick effects run once per actor inside with that actor as the effect target — use `target: 'target'` in
 * enemyTick / allyTick ops. Trap triggers run once without a target: use 'aoeTarget' (centred on the trap).
 * Numbers: the ZoneDef provides the base coefficients of its damage ops. If the spawner sets the instance's
 * `amount` (attack damage × coeff — ability param `tickCoeff` / EffectOp.coeff), it replaces those coefficients;
 * `healPct` / `healCoeff` replace the `pctMaxHp` / `coeff` of the heal ops in allyTick.
 * Ticks are procs: damage ticks never fire onHit-like triggers (opt-in per zone: prims.zoneTicksAsHits);
 * heal ticks fire the owner's onHeal at most once per second per healed target.
 */
import { DB } from '../../data/registry';
import type { ZoneDef } from '../../data/types';
import { angleDiff } from '../../shared/math';
import { applyHitStatuses } from '../combat/hits';
import { dealDamage, lastHit } from '../combat/damage';
import { effectHeal, runEffects } from '../combat/effects';
import { HF } from '../combat/flags';
import { pullTowards } from '../core/collision';
import { TEAM_PLAYER, type Actor, type Zone } from '../core/entities';
import { DTYPE_INDEX, S } from '../core/stats';
import { World } from '../core/world';

const scratch: Actor[] = [];
const inside: Actor[] = [];

/**
 * Spawn a zone. `radius` / `duration` 0 = ZoneDef defaults. The owner's areaSize and duration stats apply.
 * The caller may adjust any instance field afterwards (amount, dtype, spin, pull, statuses, onTick …).
 */
export function spawnZone(w: World, def: ZoneDef, owner: Actor | null, x: number, y: number, radius = 0, duration = 0): Zone {
  const z = w.spawnZone();
  z.def = def;
  z.defIndex = DB.zones.index(def.id);
  z.x = x;
  z.y = y;
  z.radius = radius > 0 ? radius : def.radius;
  z.width = def.width ?? 0;
  z.life = duration > 0 ? duration : def.duration;
  z.tags = def.tags;
  z.tickInterval = def.tickInterval > 0 ? def.tickInterval : 0.5;
  z.tickT = Math.min(z.tickInterval, 0.15);
  if (owner) {
    z.team = owner.team;
    z.ownerId = owner.id;
    z.ownerPlayer = owner.ownerPlayer;
    z.dir = owner.facing;
    z.radius *= 1 + owner.stats[S.areaSize];
    z.life *= 1 + owner.stats[S.duration];
    z.snap = owner.stats[S.weaponDamage];
    if (def.attached) z.attachId = owner.id;
  } else {
    z.team = TEAM_PLAYER;
  }
  z.dur = z.life;
  if (def.trap) z.armT = def.trap.armTime;
  return z;
}

/** Shape test for a point with padding (actor radius). */
export function zoneContains(z: Zone, x: number, y: number, pad: number): boolean {
  const dx = x - z.x;
  const dy = y - z.y;
  const d2 = dx * dx + dy * dy;
  const r = z.radius + pad;
  switch (z.def.shape) {
    case 'circle':
      return d2 <= r * r;
    case 'ring': {
      if (d2 > r * r) return false;
      const inner = z.width - pad;
      return inner <= 0 || d2 >= inner * inner;
    }
    case 'cone': {
      if (d2 > r * r) return false;
      if (d2 < 1e-6) return true;
      return Math.abs(angleDiff(z.dir, Math.atan2(dy, dx))) <= (z.width || Math.PI / 4) + (pad > 0 ? Math.atan2(pad, Math.sqrt(d2)) : 0);
    }
    case 'rect': {
      // radius = half length along dir, width = half width
      const c = Math.cos(z.dir);
      const s = Math.sin(z.dir);
      const lx = dx * c + dy * s;
      const ly = -dx * s + dy * c;
      return Math.abs(lx) <= z.radius + pad && Math.abs(ly) <= (z.width || 1) + pad;
    }
  }
  return false;
}

/** Collect targetable actors of `team` inside the zone into `out`. */
export function actorsInZone(w: World, z: Zone, team: number, out: Actor[]): number {
  const bound = z.def.shape === 'rect' ? Math.sqrt(z.radius * z.radius + (z.width || 1) * (z.width || 1)) : z.radius;
  const n = w.queryTargets(z.x, z.y, bound, team, scratch);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const a = scratch[i];
    if (z.def.shape === 'circle' || zoneContains(z, a.x, a.y, a.radius)) out[k++] = a;
  }
  out.length = k;
  return k;
}

export function removeZone(w: World, z: Zone, runEnd = true): void {
  if (!z.active) return;
  z.active = false;
  if (runEnd && z.onEnd) z.onEnd(w, z);
}

function tickZone(w: World, z: Zone): void {
  const def = z.def;
  const owner = z.ownerId ? w.getAlive(z.ownerId) : null;
  const dt = DTYPE_INDEX[z.dtype];
  const enemyTeam = World.enemyTeam(z.team);
  if (def.enemyTick || z.amount >= 0 || z.statuses) {
    const n = actorsInZone(w, z, enemyTeam, inside);
    for (let i = 0; i < n; i++) {
      const a = inside[i];
      if (!a.alive) continue;
      if (def.enemyTick) runEffects(w, def.enemyTick, owner, a, a.x, a.y, z.scale, z.hf | HF.Zone, z.abilityId, z.amount, z.snap, z.team);
      else if (z.amount >= 0) {
        dealDamage(w, owner, a, z.amount * z.scale, dt, z.hf | HF.Aoe | HF.Zone, z.abilityId, z.tags);
        if (lastHit.avoided) continue; // a dodged or blocked tick carries no status either
      }
      if (z.statuses && a.alive) applyHitStatuses(w, owner, a, z.statuses);
    }
  }
  if (def.allyTick) {
    const n = actorsInZone(w, z, z.team, inside);
    for (let i = 0; i < n; i++) {
      const a = inside[i];
      effectHeal.pct = z.healPct;
      effectHeal.coeff = z.healCoeff;
      runEffects(w, def.allyTick, owner, a, a.x, a.y, z.scale, z.hf | HF.Zone, z.abilityId, -1, z.snap, z.team);
    }
  }
  if (z.onTick) z.onTick(w, z);
}

export function stepZones(w: World, dt: number): void {
  const list = w.zones;
  const count = list.length;
  for (let i = 0; i < count; i++) {
    const z = list[i];
    if (!z.active) continue;
    if (z.attachId) {
      const a = w.getAlive(z.attachId);
      if (!a) {
        removeZone(w, z);
        continue;
      }
      z.x = a.x;
      z.y = a.y;
      if (z.spin === 0) z.dir = a.facing;
    }
    if (z.spin !== 0) z.dir += z.spin * dt;
    const def = z.def;
    if (def.trap) {
      if (z.armT > 0) z.armT -= dt;
      else if (!z.triggered) {
        const n = actorsInZone(w, z, World.enemyTeam(z.team), inside);
        if (n > 0) {
          z.triggered = true;
          if (z.onTrigger) {
            z.onTrigger(w, z);
            removeZone(w, z);
            continue;
          }
          const owner = z.ownerId ? w.getAlive(z.ownerId) : null;
          w.vfx(`explosion_${z.dtype}`, z.x, z.y, 0, z.radius);
          // no target actor: area ops ('aoeTarget') and `at: 'target'` are centred on the trap
          runEffects(w, def.trap.trigger, owner, null, z.x, z.y, z.scale, z.hf, z.abilityId, z.amount, z.snap, z.team);
          removeZone(w, z);
          continue;
        }
      }
    }
    if (z.pull !== 0) {
      const n = actorsInZone(w, z, World.enemyTeam(z.team), inside);
      for (let k = 0; k < n; k++) pullTowards(w, inside[k], z.x, z.y, z.pull * dt);
    }
    z.tickT -= dt;
    if (z.tickT <= 0) {
      z.tickT += z.tickInterval;
      tickZone(w, z);
      if (!z.active) continue;
    }
    z.life -= dt;
    if (z.life <= 0) removeZone(w, z);
  }
}
