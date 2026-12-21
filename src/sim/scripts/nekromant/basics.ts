/** Nekromant: the three basic attacks and the dash. The Fluchrune (Ritualbuch) is pure data (`ground_aoe` + st_curse). */
import { castAnim, hitArc, shoot, projDef } from '../../abilities/prims';
import { dash, isFinisher, lunge } from '../../abilities/lib';
import { registerAbilityScript } from '../../abilities/registry';
import { pickEnemy } from '../../abilities/targeting';
import type { CastCtx } from '../../abilities/types';
import { dealDamage } from '../../combat/damage';
import { HF, registerAbilityFlags } from '../../combat/flags';
import type { Actor, Projectile } from '../../core/entities';
import { S } from '../../core/stats';
import { World } from '../../core/world';
import { angleDiff, distToSegment } from '../../../shared/math';
import { SOUL, gainResource } from './state';

const DEG = Math.PI / 180;
const scratch: Actor[] = [];

// Knochensense: wide swings, the last one of the chain is the Ernteschnitt (wider, harder, Seelenkraft per enemy).
registerAbilityScript('ne_basic_knochensense', {
  begin(c) {
    if (isFinisher(c)) castAnim(c, 'attack_heavy');
  },
  fire(c) {
    lunge(c);
    const a = c.actor;
    const fin = isFinisher(c);
    const r = c.area(c.ab.range) + a.radius;
    const kb = c.ab.params.knockback;
    if (fin) c.ab.params.knockback = c.p('finisherKnockback', kb); // same resolved ability: restored right below
    const n = hitArc(c, a.x, a.y, c.dir, r, (c.p(fin ? 'finisherArc' : 'arc', 140) / 2) * DEG, c.p(fin ? 'finisherCoeff' : 'coeff', 1));
    c.ab.params.knockback = kb;
    c.w.vfx(fin ? 'slash_shadow_big' : (c.ab.def.vfx?.cast ?? 'slash_shadow'), a.x, a.y, c.dir, r, a.id);
    if (!fin || n === 0) return;
    c.w.emit({ t: 'shake', amount: 0.18, dur: 0.12 });
    const p = c.player;
    if (p && !p.noBasicResource) gainResource(p, c.p('finisherResource') * Math.min(n, c.p('finisherMaxTargets', n)));
  },
});

/** The Seelenlicht is home again: hand over its Seelenkraft (once per shot). */
function lightHome(w: World, p: Projectile): void {
  const pl = p.ownerPlayer >= 0 ? w.players[p.ownerPlayer] : null;
  if (!pl || !pl.up || !p.returning || pl.noBasicResource) return;
  gainResource(pl, p.n0);
  w.vfx('burst_soul_small', pl.actor.x, pl.actor.y, undefined, undefined, pl.actor.id);
}

// Seelenstab: homing bolts, the last shot of the chain is a returning, piercing Seelenlicht.
registerAbilityScript('ne_basic_seelenstab', {
  begin(c) {
    if (isFinisher(c)) castAnim(c, 'cast1');
  },
  fire(c) {
    const fin = isFinisher(c);
    const def = projDef(fin ? 'ne_proj_seelenlicht' : 'ne_proj_seelenbolzen');
    c.w.vfx(c.ab.def.vfx?.cast ?? 'cast_soul', c.actor.x, c.actor.y, c.dir, undefined, c.actor.id);
    if (!def) return;
    const count = fin ? 1 : Math.max(1, 1 + Math.round(c.actor.stats[S.projCount]));
    for (let i = 0; i < count; i++) {
      const p = shoot(c, def, c.dir + (i - (count - 1) / 2) * 10 * DEG, c.p(fin ? 'finisherCoeff' : 'coeff', 0.5));
      if (fin) {
        p.n0 = c.p('finisherResource');
        p.onEnd = lightHome;
      } else {
        // seek the chosen enemy; a manually aimed bolt only bends towards somebody close to the aim line
        const t = c.target && c.target.alive ? c.target : pickEnemy(c.w, c.actor, c.ab.range, c.dir, true);
        if (t && Math.abs(angleDiff(c.dir, Math.atan2(t.y - c.actor.y, t.x - c.actor.x))) < 0.45) p.homeId = t.id;
        else p.homing = 0;
      }
    }
  },
});

/** Seelenriss: every enemy on the dash path is hit once for soul damage and yields Seelenkraft. */
function soulTrail(c: CastCtx): void {
  if (!c.flag('dash_soul_trail') || !c.player) return;
  const w = c.w;
  const a = c.actor;
  const p = c.player;
  const ex = a.x + p.dashVx * p.dashDur;
  const ey = a.y + p.dashVy * p.dashDur;
  const len = Math.sqrt((ex - a.x) * (ex - a.x) + (ey - a.y) * (ey - a.y));
  const half = c.p('trailWidth', 1.2) / 2;
  const n = w.queryTargets((a.x + ex) / 2, (a.y + ey) / 2, len / 2 + half, World.enemyTeam(a.team), scratch);
  let hits = 0;
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    if (distToSegment(t.x, t.y, a.x, a.y, ex, ey) > half + t.radius) continue;
    // neither a basic attack nor a skill hit: onHit only
    dealDamage(w, a, t, c.wd * c.p('trailCoeff'), SOUL, HF.Aoe | HF.Spell, c.ab.id, c.ab.tags);
    w.vfx('hit_soul', t.x, t.y, c.dir);
    hits++;
  }
  gainResource(p, hits * c.p('trailResource'));
  w.emit({ t: 'vfx', fx: 'aura_soul', x: a.x, y: a.y, x2: ex, y2: ey, dir: c.dir, ent: a.id, dur: p.dashDur });
}
registerAbilityScript('ne_dash', dash({ after: soulTrail }));
registerAbilityFlags('ne_dash', { dash_soul_trail: 'soul damage and Seelenkraft for every enemy on the dash path (trailCoeff, trailResource)' });
