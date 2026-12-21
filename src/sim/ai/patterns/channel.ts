/**
 * Attack patterns, part 4 — channelled attacks: beam, breath. The enemy stands still while channelling; hard
 * crowd control (and a stagger) ends the channel. Param tables: docs/ENEMY_GUIDE.md.
 */
import { turnTowards } from '../../../shared/math';
import { HF } from '../../combat/flags';
import { registerAttackPattern } from '../../enemies/ai';
import { enemyHitArc, enemyHitLine, enemyTelegraph } from '../../enemies/patterns';
import type { AttackCtx } from '../../enemies/types';
import { DEG, P, dropZone, pp, rayLen, teleExtra, telesEnd } from './lib';

function beamCount(c: AttackCtx): number {
  return Math.max(1, Math.round(pp(c, 'count', 'beams', 1)));
}
function beamLen(c: AttackCtx, dir: number): number {
  const len = P(c, 'length', 12);
  return P(c, 'blockedByTall', 1) > 0 ? rayLen(c.w, c.e.x, c.e.y, dir, len) : len;
}

/**
 * Beam(s) from the caster. Tracking form: turns towards the target at `turnRate` °/s. Sweeping form (`sweepDeg`):
 * rotates by that angle over the duration. Damage always lands on the line that was marked one tick earlier, so
 * the marking on the ground is what counts — not the beam's leading edge.
 */
registerAttackPattern('beam', {
  begin(c) {
    const e = c.e;
    const ai = c.ai;
    const n = beamCount(c);
    const width = P(c, 'width', 1.2);
    for (let k = 0; k < n; k++) {
      const d = ai.aimDir + (k * Math.PI * 2) / n;
      const shape = { k: 'rect' as const, len: beamLen(c, d), width };
      if (k === 0) enemyTelegraph(c, shape, e.x, e.y, d, c.atk.windup, true);
      else teleExtra(c, shape, e.x, e.y, d, c.atk.windup, true);
    }
  },
  fire(c) {
    telesEnd(c);
    const ai = c.ai;
    ai.n[0] = P(c, 'duration', 2.5);
    ai.n[1] = 0;
    ai.n[2] = ai.aimDir; // where the beam points
    ai.n[3] = ai.aimDir; // the marked line the next tick hits
    const sweep = pp(c, 'sweepDeg', 'sweep', 0);
    // sweeping direction: towards the side the target is on, else alternate
    ai.n[4] = sweep !== 0 ? (ai.strafe >= 0 ? 1 : -1) : 0;
    if (sweep !== 0) ai.strafe = -ai.strafe;
  },
  active(c) {
    const e = c.e;
    const ai = c.ai;
    const w = c.w;
    const dur = Math.max(0.1, P(c, 'duration', 2.5));
    const sweep = pp(c, 'sweepDeg', 'sweep', 0) * DEG;
    if (sweep !== 0) ai.n[2] += (sweep / dur) * ai.n[4] * c.dt;
    else {
      const t = c.target;
      if (t) ai.n[2] = turnTowards(ai.n[2], Math.atan2(t.y - e.y, t.x - e.x), pp(c, 'turnRate', 'rotSpeed', 40) * DEG * c.dt);
    }
    e.facing = ai.n[2];
    ai.n[0] -= c.dt;
    ai.n[1] -= c.dt;
    if (ai.n[1] <= 0) {
      const tick = Math.max(0.1, pp(c, 'tick', 'tickInterval', 0.25));
      ai.n[1] += tick;
      const n = beamCount(c);
      const half = P(c, 'width', 1.2) / 2;
      telesEnd(c);
      for (let k = 0; k < n; k++) {
        const off = (k * Math.PI * 2) / n;
        const hitDir = ai.n[3] + off;
        const len = beamLen(c, hitDir);
        enemyHitLine(c, e.x, e.y, hitDir, len, half, 1, HF.Aoe | HF.Spell);
        w.vfx(c.atk.vfx ?? `beam_${c.atk.dtype}`, e.x, e.y, hitDir, len, e.id);
        // mark the line of the next tick
        const nextDir = ai.n[2] + off;
        if (ai.n[0] > 0) teleExtra(c, { k: 'rect', len: beamLen(c, nextDir), width: half * 2 }, e.x, e.y, nextDir, tick, true);
      }
      ai.n[3] = ai.n[2];
    }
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

/** Cone of breath over time; with `sweepDeg` the cone turns across that angle (the whole fan is announced). */
registerAttackPattern('breath', {
  begin(c) {
    const e = c.e;
    const ai = c.ai;
    const r = pp(c, 'radius', 'length', 7) + e.radius;
    const sweep = Math.abs(pp(c, 'sweepDeg', 'sweep', 0));
    enemyTelegraph(c, { k: 'cone', r, half: ((pp(c, 'arc', 'angle', 60) + sweep) / 2) * DEG }, e.x, e.y, ai.aimDir, c.atk.windup, true);
  },
  fire(c) {
    const ai = c.ai;
    const e = c.e;
    ai.n[0] = P(c, 'duration', 2);
    ai.n[1] = 0;
    ai.n[2] = 0;
    ai.n[3] = 0;
    const sweep = pp(c, 'sweepDeg', 'sweep', 0);
    ai.n[4] = sweep !== 0 ? (ai.strafe >= 0 ? 1 : -1) : 0;
    if (sweep !== 0) ai.strafe = -ai.strafe;
    // the fan stays marked for the whole breath
    const r = pp(c, 'radius', 'length', 7) + e.radius;
    teleExtra(c, { k: 'cone', r, half: ((pp(c, 'arc', 'angle', 60) + Math.abs(sweep)) / 2) * DEG }, e.x, e.y, ai.aimDir, ai.n[0], true);
  },
  active(c) {
    const e = c.e;
    const ai = c.ai;
    const dur = Math.max(0.1, P(c, 'duration', 2));
    ai.n[0] -= c.dt;
    ai.n[1] -= c.dt;
    ai.n[2] += c.dt;
    const sweep = pp(c, 'sweepDeg', 'sweep', 0) * DEG;
    const dir = ai.aimDir + (sweep !== 0 ? (Math.min(1, ai.n[2] / dur) - 0.5) * Math.abs(sweep) * ai.n[4] : 0);
    e.facing = dir;
    if (ai.n[1] <= 0) {
      const tick = Math.max(0.1, pp(c, 'tick', 'tickInterval', 0.3));
      ai.n[1] += tick;
      const r = pp(c, 'radius', 'length', 7) + e.radius;
      enemyHitArc(c, e.x, e.y, dir, r, (pp(c, 'arc', 'angle', 60) / 2) * DEG, 1, HF.Aoe | HF.Spell);
      c.w.vfx(c.atk.vfx ?? `breath_${c.atk.dtype}`, e.x, e.y, dir, r, e.id);
      if (c.atk.zone) {
        // every `zoneInterval`-th tick leaves a patch somewhere along the cone's axis
        ai.n[3]++;
        const every = Math.max(1, Math.round(P(c, 'zoneInterval', 2)));
        if (ai.n[3] % every === 0) {
          const d = pp(c, 'zoneDistance', 'zoneSpacing', r * 0.6) * (0.5 + 0.5 * c.w.rng.ai.next());
          dropZone(c, e.x + Math.cos(dir) * d, e.y + Math.sin(dir) * d);
        }
      }
    }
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
