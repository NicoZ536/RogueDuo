/**
 * Attack patterns, part 3 — projectiles: shot, spread, burst, ring, spiral, mortar.
 * Param tables: docs/ENEMY_GUIDE.md.
 *
 * 'shot' replaces the minimal core pattern of the same name (enemies/patterns.ts) with a superset: the lane is
 * re-announced when the aim locks, optional target leading.
 * 'ring' has two forms: with EnemyAttackDef.proj it is a ring of projectiles (bullet ring with optional gaps);
 * without a projectile it is an expanding shock ring (inner → radius at `speed`), like a radial 'wave'.
 */
import { DB } from '../../../data/registry';
import type { ProjectileDef } from '../../../data/types';
import { aimLobbed, spawnProjectile } from '../../abilities/projectiles';
import { registerAttackPattern } from '../../enemies/ai';
import { enemyShoot, enemyTelegraph } from '../../enemies/patterns';
import type { AttackCtx } from '../../enemies/types';
import { DEG, P, aim, clampX, clampY, playerTargets, pp, predict, projReach, retele, scheduleBlast, startWave, teleExtra, telesEnd } from './lib';
import type { Actor } from '../../core/entities';

const players: Actor[] = [];

function projDef(c: AttackCtx): ProjectileDef | undefined {
  return DB.projectiles.find(c.atk.proj ?? 'enemy_bolt');
}
/** Lane telegraph of one projectile. */
function laneShape(c: AttackCtx): { k: 'rect'; len: number; width: number } {
  const def = projDef(c);
  return { k: 'rect', len: projReach(def) + c.e.radius + 0.4, width: (def ? def.radius * 2 : 0.5) + 0.4 };
}
function coneShape(c: AttackCtx, halfRad: number): { k: 'cone'; r: number; half: number } {
  const def = projDef(c);
  // widen by the projectile radius as seen from 2 m away
  return { k: 'cone', r: projReach(def) + c.e.radius + 0.6, half: halfRad + Math.atan2((def ? def.radius : 0.3) + 0.2, 2) };
}

/** Aim at the target, leading it by `lead` seconds of its current movement. */
function trackLead(c: AttackCtx): void {
  const t = c.target;
  if (!t) return;
  const e = c.e;
  const lead = P(c, 'lead', 0);
  if (lead > 0) {
    predict(c.w, t, lead);
    c.ai.aimX = aim.x;
    c.ai.aimY = aim.y;
  } else {
    c.ai.aimX = t.x;
    c.ai.aimY = t.y;
  }
  c.ai.aimDir = Math.atan2(c.ai.aimY - e.y, c.ai.aimX - e.x);
  e.facing = c.ai.aimDir;
}

registerAttackPattern('shot', {
  begin(c) {
    trackLead(c);
    c.ai.n[0] = 0;
    const count = Math.max(1, Math.round(P(c, 'count', 1)));
    if (count > 1) enemyTelegraph(c, coneShape(c, (P(c, 'spreadDeg', 12 * (count - 1)) / 2) * DEG), c.e.x, c.e.y, c.ai.aimDir, c.atk.windup, true);
    else enemyTelegraph(c, laneShape(c), c.e.x, c.e.y, c.ai.aimDir, c.atk.windup, true);
  },
  windup(c, remaining) {
    const lock = Math.min(c.atk.windup, Math.max(0.15, P(c, 'lockTime', 0.3)));
    if (remaining > lock) {
      trackLead(c);
      return;
    }
    if (c.ai.n[0] === 0) {
      // the aim is final now: show the lane that will actually be shot
      c.ai.n[0] = 1;
      const count = Math.max(1, Math.round(P(c, 'count', 1)));
      if (count > 1) retele(c, coneShape(c, (P(c, 'spreadDeg', 12 * (count - 1)) / 2) * DEG), c.e.x, c.e.y, c.ai.aimDir, remaining, true);
      else retele(c, laneShape(c), c.e.x, c.e.y, c.ai.aimDir, remaining, true);
    }
  },
  fire(c) {
    const count = Math.max(1, Math.round(P(c, 'count', 1)));
    const spread = P(c, 'spreadDeg', 12 * (count - 1)) * DEG;
    for (let i = 0; i < count; i++) {
      const d = count === 1 ? c.ai.aimDir : c.ai.aimDir - spread / 2 + (spread * i) / (count - 1);
      enemyShoot(c, d);
    }
    c.w.vfx(c.atk.vfx ?? `cast_${c.atk.dtype}`, c.e.x, c.e.y, c.ai.aimDir, 1, c.e.id);
  },
});

registerAttackPattern('spread', {
  begin(c) {
    trackLead(c);
    c.ai.n[0] = 0;
    enemyTelegraph(c, coneShape(c, (pp(c, 'spreadDeg', 'angle', 40) / 2) * DEG), c.e.x, c.e.y, c.ai.aimDir, c.atk.windup, true);
  },
  windup(c, remaining) {
    const lock = Math.min(c.atk.windup, Math.max(0.15, P(c, 'lockTime', 0.35)));
    if (remaining > lock) trackLead(c);
    else if (c.ai.n[0] === 0) {
      c.ai.n[0] = 1;
      retele(c, coneShape(c, (pp(c, 'spreadDeg', 'angle', 40) / 2) * DEG), c.e.x, c.e.y, c.ai.aimDir, remaining, true);
    }
  },
  fire(c) {
    const count = Math.max(2, Math.round(P(c, 'count', 3)));
    const spread = pp(c, 'spreadDeg', 'angle', 40) * DEG;
    for (let i = 0; i < count; i++) enemyShoot(c, c.ai.aimDir - spread / 2 + (spread * i) / (count - 1));
    c.w.vfx(c.atk.vfx ?? `cast_${c.atk.dtype}`, c.e.x, c.e.y, c.ai.aimDir, 1, c.e.id);
  },
});

/** A volley of single shots. With `retarget` every shot is aimed anew and announces its own lane. */
registerAttackPattern('burst', {
  begin(c) {
    const jitter = pp(c, 'jitterDeg', 'jitter', 4) * DEG;
    enemyTelegraph(c, coneShape(c, jitter), c.e.x, c.e.y, c.ai.aimDir, c.atk.windup, true);
  },
  fire(c) {
    const ai = c.ai;
    ai.n[0] = Math.max(1, Math.round(P(c, 'count', 3)));
    ai.n[1] = 0;
  },
  active(c) {
    const ai = c.ai;
    const e = c.e;
    ai.n[1] -= c.dt;
    if (ai.n[1] > 0) return true;
    const jitter = pp(c, 'jitterDeg', 'jitter', 4) * DEG;
    enemyShoot(c, ai.aimDir + (c.w.rng.ai.next() * 2 - 1) * jitter);
    c.w.vfx(c.atk.vfx ?? `cast_${c.atk.dtype}`, e.x, e.y, ai.aimDir, 1, e.id);
    ai.n[0]--;
    if (ai.n[0] <= 0) return false;
    const interval = Math.max(0.08, P(c, 'interval', 0.2));
    ai.n[1] = interval;
    const t = c.target;
    if (pp(c, 'retarget', 'track', 1) > 0 && t) {
      // re-aim for the next shot and show where it goes
      ai.aimDir = Math.atan2(t.y - e.y, t.x - e.x);
      e.facing = ai.aimDir;
      retele(c, coneShape(c, jitter), e.x, e.y, ai.aimDir, interval, true);
    }
    return true;
  },
});

/** One ring of projectiles around the caster; `gaps` safe wedges of `gapDeg`, the first one centred on `dir`. */
function fireRing(c: AttackCtx, dir: number): void {
  const count = Math.max(3, Math.round(P(c, 'count', 12)));
  const gaps = Math.round(P(c, 'gaps', 0));
  const gap = pp(c, 'gapDeg', 'gapAngle', 40) * DEG;
  const step = (Math.PI * 2) / count;
  for (let i = 0; i < count; i++) {
    // without gaps one projectile flies straight along `dir`; with gaps the ring is symmetric around the gap
    const a = dir + (i + (gaps > 0 ? 0.5 : 0)) * step;
    if (gaps > 0) {
      const seg = (Math.PI * 2) / gaps;
      let rel = (a - dir) % seg;
      if (rel < 0) rel += seg;
      if (rel > seg / 2) rel = seg - rel;
      if (rel <= gap / 2) continue;
    }
    enemyShoot(c, a);
  }
  c.w.vfx(c.atk.vfx ?? `nova_${c.atk.dtype}`, c.e.x, c.e.y, dir, 2, c.e.id);
}

registerAttackPattern('ring', {
  begin(c) {
    const e = c.e;
    if (c.atk.proj) {
      enemyTelegraph(c, { k: 'circle', r: projReach(projDef(c)) + e.radius + 0.6 }, e.x, e.y, c.ai.aimDir, c.atk.windup, true);
      return;
    }
    enemyTelegraph(c, { k: 'ring', r: P(c, 'radius', 10), inner: P(c, 'inner', e.radius) }, e.x, e.y, c.ai.aimDir, c.atk.windup, true);
  },
  fire(c) {
    const ai = c.ai;
    ai.n[0] = Math.max(1, Math.round(pp(c, 'rings', 'waves', 1)));
    ai.n[1] = 0;
    ai.n[2] = ai.aimDir + pp(c, 'rotateDeg', 'offsetDeg', 0) * DEG;
  },
  active(c) {
    const ai = c.ai;
    const e = c.e;
    ai.n[1] -= c.dt;
    if (ai.n[1] > 0) return true;
    const interval = Math.max(0.45, pp(c, 'interval', 'ringInterval', 0.8));
    if (c.atk.proj) {
      fireRing(c, ai.n[2]);
      if (ai.n[0] > 1) teleExtra(c, { k: 'circle', r: projReach(projDef(c)) + e.radius + 0.6 }, e.x, e.y, ai.n[2], interval, true);
    } else {
      const r = P(c, 'radius', 10);
      startWave(c, e.x, e.y, P(c, 'inner', e.radius), r, Math.max(1, P(c, 'speed', 8)), 0, 1, Math.round(P(c, 'gaps', 0)), pp(c, 'gapDeg', 'gapAngle', 50) * DEG, ai.n[2]);
      c.w.vfx(c.atk.vfx ?? `wave_${c.atk.dtype}`, e.x, e.y, ai.n[2], r, e.id);
      if (ai.n[0] > 1) teleExtra(c, { k: 'ring', r, inner: P(c, 'inner', e.radius) }, e.x, e.y, ai.n[2], interval, true);
    }
    ai.n[0]--;
    ai.n[1] = interval;
    ai.n[2] += P(c, 'rotateEach', 0) * DEG;
    return ai.n[0] > 0;
  },
  end(c, interrupted) {
    if (interrupted) telesEnd(c);
  },
});

/** Rotating arms of projectiles. */
registerAttackPattern('spiral', {
  begin(c) {
    const e = c.e;
    enemyTelegraph(c, { k: 'circle', r: projReach(projDef(c)) + e.radius + 0.6 }, e.x, e.y, 0, c.atk.windup, true);
  },
  fire(c) {
    const ai = c.ai;
    const interval = Math.max(0.05, P(c, 'interval', 0.12));
    const dur = P(c, 'duration', 0);
    ai.n[0] = dur > 0 ? Math.max(1, Math.round(dur / interval)) : Math.max(1, Math.round(pp(c, 'count', 'shots', 12)));
    ai.n[1] = 0;
    ai.n[2] = ai.aimDir;
    // the bullets keep the whole disc dangerous while the spiral turns
    teleExtra(c, { k: 'circle', r: projReach(projDef(c)) + c.e.radius + 0.6 }, c.e.x, c.e.y, 0, ai.n[0] * interval, true);
  },
  active(c) {
    const ai = c.ai;
    ai.n[1] -= c.dt;
    if (ai.n[1] > 0) return true;
    const interval = Math.max(0.05, P(c, 'interval', 0.12));
    const arms = Math.max(1, Math.round(P(c, 'arms', 2)));
    for (let k = 0; k < arms; k++) enemyShoot(c, ai.n[2] + (k * Math.PI * 2) / arms);
    const rot = P(c, 'rotSpeed', 0);
    ai.n[2] += (rot !== 0 ? rot * interval : pp(c, 'turnDeg', 'rotateDeg', 14)) * DEG * (P(c, 'mirror', 0) > 0 ? -1 : 1);
    ai.n[0]--;
    ai.n[1] = interval;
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

/** One lobbed shell: ground circle for `airTime`, then the blast. The projectile is only the visual. */
function mortarShell(c: AttackCtx, index: number): void {
  const w = c.w;
  const e = c.e;
  const per = Math.round(pp(c, 'perTarget', 'perPlayer', 0));
  const spread = pp(c, 'spread', 'scatter', 3.5);
  const air = Math.max(0.5, pp(c, 'airTime', 'delay', 1));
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
    predict(w, t, first ? P(c, 'lead', 0.4) : 0);
    x = aim.x;
    y = aim.y;
  }
  if (!first && spread > 0) {
    const a = w.rng.ai.next() * Math.PI * 2;
    const d = (0.3 + 0.7 * w.rng.ai.next()) * spread;
    x = clampX(w, x + Math.cos(a) * d);
    y = clampY(w, y + Math.sin(a) * d);
  }
  scheduleBlast(c, air, x, y, P(c, 'radius', 2), 1, false, !!c.atk.zone);
  const def = DB.projectiles.find(c.atk.proj);
  if (def && def.lobbed) {
    const dx = x - e.x;
    const dy = y - e.y;
    const p = spawnProjectile(w, def, e, e.x, e.y, Math.atan2(dy, dx), 0, c.atk.dtype);
    p.explodeRadius = 0;
    p.speed = Math.max(1, Math.sqrt(dx * dx + dy * dy) / air);
    aimLobbed(p, x, y);
  }
}

registerAttackPattern('mortar', {
  begin(c) {
    const e = c.e;
    teleExtra(c, { k: 'circle', r: e.radius + 0.6 }, e.x, e.y, 0, c.atk.windup, true);
  },
  fire(c) {
    telesEnd(c);
    const ai = c.ai;
    const per = Math.round(pp(c, 'perTarget', 'perPlayer', 0));
    ai.n[0] = per > 0 ? per * Math.max(1, playerTargets(c.w, players)) : Math.max(1, Math.round(P(c, 'count', 3)));
    ai.n[1] = 0;
    ai.n[2] = 0;
  },
  active(c) {
    const ai = c.ai;
    ai.n[1] -= c.dt;
    if (ai.n[1] > 0) return true;
    mortarShell(c, ai.n[2]);
    ai.n[2]++;
    ai.n[1] = Math.max(0.05, pp(c, 'stagger', 'interval', 0.3));
    return ai.n[2] < ai.n[0];
  },
  end(c) {
    telesEnd(c);
  },
});
