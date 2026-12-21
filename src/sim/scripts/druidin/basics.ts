/** Druidin — basic attacks and the dash with its two trail variants. */
import { dash, isFinisher, projectile } from '../../abilities/lib';
import { hitArc } from '../../abilities/prims';
import { registerAbilityScript } from '../../abilities/registry';
import type { CastCtx } from '../../abilities/types';
import { registerAbilityFlags } from '../../combat/flags';
import { applyStatus } from '../../combat/status';
import { moveActor } from '../../core/collision';
import type { Actor } from '../../core/entities';
import { World } from '../../core/world';
import { inCone } from '../../../shared/math';
import { BLEED, DEG, placeZone } from './common';

const scratch: Actor[] = [];

registerAbilityScript('dr_basic_naturstab', projectile({ proj: 'dr_samenschuss' }));
registerAbilityScript('dr_basic_dornenzepter', projectile({ proj: 'dr_dorn' }));

/** Step towards the target, stopping at contact. */
function stepIn(c: CastCtx, dist: number): void {
  const a = c.actor;
  const t = c.target;
  if (t && t.alive) dist = Math.min(dist, Math.hypot(t.x - a.x, t.y - a.y) - a.radius - t.radius);
  if (dist > 0) moveActor(c.w, a, Math.cos(c.dir) * dist, Math.sin(c.dir) * dist);
}

// Mondsichel: two quick cuts, then a wide reaping swing that steps in and makes everything bleed.
registerAbilityScript('dr_basic_sichel', {
  fire(c) {
    const a = c.actor;
    const fin = isFinisher(c);
    if (fin) stepIn(c, c.p('finisherLunge'));
    const r = c.area(c.ab.range) + a.radius;
    const half = ((fin ? c.p('finisherArcDeg', 180) : c.p('arcDeg', 110)) / 2) * DEG;
    if (fin) {
      // the wound belongs to the swing: everyone who is reached bleeds, killed or not
      const stacks = Math.round(c.p('bleedStacks'));
      const n = stacks > 0 ? c.w.queryTargets(a.x, a.y, r, World.enemyTeam(a.team), scratch) : 0;
      hitArc(c, a.x, a.y, c.dir, r, half, c.p('finisherCoeff'));
      for (let i = 0; i < n; i++) {
        const t = scratch[i];
        if (t.alive && inCone(a.x, a.y, c.dir, half, r, t.x, t.y, t.radius)) applyStatus(c.w, t, BLEED, stacks, 0, a);
      }
    } else hitArc(c, a.x, a.y, c.dir, r, half, c.p('coeff'));
    c.w.vfx(fin ? 'slash_nature_big' : (c.ab.def.vfx?.cast ?? 'slash_nature'), a.x, a.y, c.dir, r, a.id);
  },
});

/** Half width of the dash trail in metres (before areaSize). */
const TRAIL_HALF_WIDTH = 1.1;

registerAbilityScript(
  'dr_dash',
  dash({
    after(c) {
      const dur = c.p('trailDuration');
      const p = c.player;
      if (dur <= 0 || !p) return;
      const bloom = c.flag('bluetenspur');
      if (!bloom && !c.flag('dornenspur')) return;
      const a = c.actor;
      // the dash has just been started: its velocity describes the real (wall-limited) path
      const dx = p.dashVx * p.dashDur;
      const dy = p.dashVy * p.dashDur;
      const len = Math.hypot(dx, dy);
      const z = placeZone(c.w, a, c.ab, bloom ? 'dr_bluetenspur' : 'dr_dornenspur', a.x + dx / 2, a.y + dy / 2, 1, dur, bloom ? 0 : c.wd * c.p('trailCoeff'));
      if (!z) return;
      z.dir = c.dir;
      z.radius = len / 2 + 0.6; // the strip covers exactly the dashed path
      z.width = c.area(TRAIL_HALF_WIDTH);
      if (bloom) z.healCoeff = c.p('trailHealCoeff');
      c.w.vfx(bloom ? 'aura_nature_bloom' : 'aura_nature_thorns', a.x, a.y, c.dir, 1, a.id);
    },
  }),
);
registerAbilityFlags('dr_dash', {
  bluetenspur: 'the dashed path heals allies (trailDuration, trailHealCoeff; zone dr_bluetenspur)',
  dornenspur: 'the dashed path hurts and slows enemies (trailDuration, trailCoeff; zone dr_dornenspur)',
});
