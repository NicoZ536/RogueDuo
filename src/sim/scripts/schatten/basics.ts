/** Schatten basic attacks: daggers, katanas (melee arcs) and the crossbow with its explosive every-Nth bolt. */
import { PROJ_BOLT, PROJ_BOLT_EXPLOSIVE } from '../../../data/content/classes/schatten/helpers';
import { castAnim, projDef, shoot } from '../../abilities/prims';
import { isFinisher, meleeArc, stepCoeff } from '../../abilities/lib';
import { registerAbilityScript } from '../../abilities/registry';
import type { CastCtx } from '../../abilities/types';
import { HF } from '../../combat/flags';
import type { Actor, Projectile } from '../../core/entities';
import { S } from '../../core/stats';
import type { World } from '../../core/world';
import { DEG, param, sfx, shadow, withTag } from './common';
import { mirrorShot, mirrorSwing } from './decoys';

function mirrorMelee(c: CastCtx): void {
  const fin = isFinisher(c);
  const arc = fin ? param(c.ab, 'finisherArcDeg', param(c.ab, 'arcDeg', 120)) : param(c.ab, 'arcDeg', 120);
  mirrorSwing(c, stepCoeff(c), (arc / 2) * DEG);
}
const swing = meleeArc({ after: mirrorMelee });

registerAbilityScript('sc_basic_dolche', swing);
registerAbilityScript('sc_basic_katanas', {
  // the authored anim of the crescent is attack2; the full-circle finisher needs its own pose
  begin(c) {
    castAnim(c, isFinisher(c) ? 'attack3' : c.step === 0 ? 'attack1' : 'attack2');
  },
  fire: swing.fire,
});

function boltBurst(w: World, p: Projectile, _hit: Actor | null): void {
  sfx(w, 'sfx_bolt_explode', p.x, p.y);
}

registerAbilityScript('sc_basic_armbrust', {
  fire(c) {
    const pl = c.player;
    if (!pl) return;
    const st = shadow(c.w, pl);
    const nth = Math.max(2, c.p('everyNth', 4));
    st.shots++;
    const explosive = st.shots % nth === 0;
    const count = Math.max(1, Math.round(c.p('count', 1) + c.actor.stats[S.projCount]));
    const spread = Math.min(30, 7 * (count - 1)) * DEG;
    for (let i = 0; i < count; i++) {
      const dir = count === 1 ? c.dir : c.dir - spread / 2 + (spread * i) / (count - 1);
      // additional projectiles (projCount) are ordinary bolts; one bolt of the volley carries the charge
      const loaded = explosive && i === count >> 1;
      const def = projDef(loaded ? PROJ_BOLT_EXPLOSIVE : PROJ_BOLT);
      if (!def) return;
      const p = shoot(c, def, dir, c.p(loaded ? 'explosiveCoeff' : 'coeff', 1));
      if (!loaded) continue;
      p.dtype = 'shadow';
      p.hf |= HF.Aoe;
      p.explodeRadius = c.area(c.p('explosiveRadius', 2.2));
      p.tags = withTag(p.tags ?? c.ab.tags, 'aoe');
      p.vfxImpact = 'explosion_shadow';
      p.onEnd = boltBurst;
    }
    c.w.vfx(explosive ? 'cast_shadow_small' : (c.ab.def.vfx?.cast ?? 'cast_physical_small'), c.actor.x, c.actor.y, c.dir, undefined, c.actor.id);
    mirrorShot(c, explosive);
  },
});
