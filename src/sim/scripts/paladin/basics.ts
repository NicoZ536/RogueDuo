/** Paladin basic attacks (hammer, sword and shield, morning star) and the dash with its two talent forms. */
import type { StatMod } from '../../../data/types';
import { ANIM_IDS } from '../../../data/types';
import { distToSegment } from '../../../shared/math';
import { isFinisher, lunge, startDash } from '../../abilities/lib';
import { castAnim, hit, hitArc, hitCircle, hitProps, reactAt } from '../../abilities/prims';
import { registerAbilityScript } from '../../abilities/registry';
import type { CastCtx } from '../../abilities/types';
import { addBuff } from '../../combat/buffs';
import { addShield } from '../../combat/damage';
import { registerAbilityFlags } from '../../combat/flags';
import { applyStatus } from '../../combat/status';
import { knockback, sweepFree, teleportActor } from '../../core/collision';
import type { Actor } from '../../core/entities';
import { S } from '../../core/stats';
import { DEG, ID, PUSH_PER_METRE, SHIELD, STATUS, dropList, foesIn, foesInArc, gainFaith, grabList, sfx, shake } from './state';

/** Give the running windup another length (heavy finishers): seconds before attack speed. */
function setWindup(c: CastCtx, seconds: number): void {
  if (!c.cast) return;
  const speed = 1 + c.actor.stats[S.attackSpeed];
  c.cast.t = seconds / speed;
  c.actor.animDur = c.actor.animT = (seconds + c.ab.recover) / speed;
}
function reachOf(c: CastCtx): number {
  return c.area(c.p('reach', c.ab.range)) + c.actor.radius;
}
function slashFx(c: CastCtx, r: number): void {
  c.w.vfx(c.ab.def.vfx?.cast ?? 'slash_physical', c.actor.x, c.actor.y, c.dir, r, c.actor.id);
}

// ── Hammer: two swings, then an earth-shaking blow ───────────────────────────
/** Distance of the Erdstoß centre in front of the paladin. */
const SLAM_AHEAD = 1.6;

registerAbilityScript('pa_basic_hammer', {
  begin(c) {
    if (isFinisher(c)) {
      castAnim(c, 'attack_heavy');
      setWindup(c, c.p('finisherWindup', 0.3));
    } else castAnim(c, c.step === 0 ? 'attack1' : 'attack2');
  },
  fire(c) {
    lunge(c);
    const a = c.actor;
    if (!isFinisher(c)) {
      const r = reachOf(c);
      hitArc(c, a.x, a.y, c.dir, r, (c.p('arcDeg', 110) / 2) * DEG, c.p('coeff', 1.1));
      slashFx(c, r);
      return;
    }
    const w = c.w;
    const r = c.area(c.p('finisherRadius', 2.4));
    const x = a.x + Math.cos(c.dir) * SLAM_AHEAD;
    const y = a.y + Math.sin(c.dir) * SLAM_AHEAD;
    hitCircle(c, x, y, r, c.p('finisherCoeff', 1.8));
    const list = grabList();
    const n = foesIn(w, x, y, r, list);
    for (let i = 0; i < n; i++) applyStatus(w, list[i], STATUS.stun, 1, c.p('stunDuration', 0.4), a);
    dropList();
    w.vfx('ground_crack_holy', x, y, c.dir, r);
    sfx(w, 'sfx_hammer_slam', x, y);
    shake(w, 0.2, 0.12);
  },
});

// ── Sword and shield: two cuts, then a shield bash that shields the paladin ──
registerAbilityScript('pa_basic_schwert_schild', {
  begin(c) {
    if (isFinisher(c)) castAnim(c, 'block');
  },
  fire(c) {
    lunge(c);
    const a = c.actor;
    const w = c.w;
    const r = reachOf(c);
    if (!isFinisher(c)) {
      hitArc(c, a.x, a.y, c.dir, r, (c.p('arcDeg', 85) / 2) * DEG, c.p('coeff', 0.62));
      slashFx(c, r);
      return;
    }
    const list = grabList();
    const n = foesInArc(w, a.x, a.y, c.dir, r, (c.p('bashArcDeg', 70) / 2) * DEG, list);
    for (let i = 0; i < n; i++) {
      hit(c, list[i], c.p('bashCoeff', 0.9));
      knockback(list[i], a.x, a.y, c.p('bashKnockback', 2.5) * PUSH_PER_METRE);
    }
    dropList();
    const fx = a.x + Math.cos(c.dir) * r * 0.6;
    const fy = a.y + Math.sin(c.dir) * r * 0.6;
    hitProps(c, fx, fy, r * 0.55, c.p('bashCoeff', 0.9));
    reactAt(c, fx, fy, r * 0.5);
    if (n > 0) addShield(w, a, a, a.maxHp * c.p('bashShieldPct', 0.02), c.dur(c.p('bashShieldDuration', 4)), SHIELD.bash, a.maxHp * c.p('bashShieldCap', 0.1));
    w.vfx('burst_holy_small', fx, fy, c.dir, 1);
    sfx(w, 'sfx_shield_bash', fx, fy);
  },
});

// ── Morning star: wide swings, the ball at the rim hits harder, momentum ─────
const MOMENTUM: readonly StatMod[] = [{ stat: 'attackSpeed', op: 'add', value: 1 }];

registerAbilityScript('pa_basic_morgenstern', {
  begin(c) {
    castAnim(c, c.step === 0 ? 'attack2' : 'attack3');
  },
  fire(c) {
    lunge(c);
    const a = c.actor;
    const w = c.w;
    const r = reachOf(c);
    const tipFrom = r - a.radius - c.p('tipBand', 1.6);
    const half = (c.p('arcDeg', 200) / 2) * DEG;
    const list = grabList();
    const n = foesInArc(w, a.x, a.y, c.dir, r, half, list);
    for (let i = 0; i < n; i++) {
      const e = list[i];
      const dx = e.x - a.x;
      const dy = e.y - a.y;
      const tip = dx * dx + dy * dy >= tipFrom * tipFrom;
      hit(c, e, tip ? c.p('tipCoeff', 0.85) : c.p('coeff', 0.62));
      if (tip && e.alive && w.rng.combat.next() < c.p('bleedChance', 0.3) * (1 + a.stats[S.statusChance])) applyStatus(w, e, STATUS.bleed, 1, 0, a);
    }
    dropList();
    hitProps(c, a.x + Math.cos(c.dir) * r * 0.5, a.y + Math.sin(c.dir) * r * 0.5, r * 0.6, c.p('coeff', 0.62));
    reactAt(c, a.x + Math.cos(c.dir) * r * 0.5, a.y + Math.sin(c.dir) * r * 0.5, r * 0.5);
    slashFx(c, r);
    // every swing speeds up the next ones as long as they follow in time
    const keep = c.ab.recover + c.ab.windup + c.p('momentumReset', 1.2);
    addBuff(a, 'pa_schwung', 'Schwung', 'morningstar:holy', MOMENTUM, keep, c.p('momentumMax', 5), c.p('momentumPerSwing', 0.06));
  },
});

// ── Dash: shield charge · rammbock · lichtschritt ────────────────────────────
const ANIM_SPECIAL = ANIM_IDS.indexOf('special1');

/** Lichtschritt: teleport without damage, over enemies, pits and hazards. */
function lightStep(c: CastCtx): void {
  const a = c.actor;
  const w = c.w;
  w.vfx('teleport_holy', a.x, a.y, c.dir);
  const end = sweepFree(w, a.x, a.y, c.dir, c.p('distance', 5.5), a.radius, false);
  teleportActor(w, a, end.x, end.y);
  if (ANIM_SPECIAL >= 0) a.anim = ANIM_SPECIAL;
  w.vfx('teleport_holy', a.x, a.y, c.dir, 1, a.id);
  sfx(w, 'sfx_paladin_blink', a.x, a.y);
}

registerAbilityScript(ID.dash, {
  fire(c) {
    const a = c.actor;
    const w = c.w;
    const iframes = c.p('iframes', 0.25);
    if (iframes > a.invulnT) a.invulnT = iframes;
    if (c.flag('lichtschritt')) {
      lightStep(c);
      return;
    }
    const ram = c.flag('rammbock');
    const sx = a.x;
    const sy = a.y;
    const cx = Math.cos(c.dir);
    const cy = Math.sin(c.dir);
    const half = c.p('width', 1.4) / 2;
    const wanted = c.p('distance', 5.5);
    let dist = wanted;
    const list = grabList();
    let n = foesIn(w, sx + (cx * dist) / 2, sy + (cy * dist) / 2, dist / 2 + half, list);
    let wall: Actor | null = null;
    if (ram) {
      // the ram stops in front of the first elite, warden or boss on its way
      for (let i = 0; i < n; i++) {
        const e = list[i];
        if (!e.elite && !e.boss && !e.miniboss) continue;
        const along = (e.x - sx) * cx + (e.y - sy) * cy;
        if (along < 0 || along > dist + e.radius || distToSegment(e.x, e.y, sx, sy, sx + cx * dist, sy + cy * dist) > half + e.radius) continue;
        const stop = Math.max(0, along - e.radius - a.radius - 0.3);
        if (stop < dist) {
          dist = stop;
          wall = e;
        }
      }
    }
    w.vfx(c.ab.def.vfx?.cast ?? 'burst_holy_small', sx, sy, c.dir, 1, a.id);
    w.vfx(c.ab.def.vfx?.trail ?? 'aura_holy_trail', sx, sy, c.dir, 1, a.id);
    startDash(c, dist, Math.max(0.06, (c.p('duration', 0.22) * dist) / wanted), false);
    // what the charge really covers (walls)
    const p = c.player;
    const len = p && p.dashT > 0 ? Math.sqrt(p.dashVx * p.dashVx + p.dashVy * p.dashVy) * p.dashT : dist;
    const ex = sx + cx * len;
    const ey = sy + cy * len;
    let hits = 0;
    n = list.length;
    for (let i = 0; i < n; i++) {
      const e = list[i];
      if (e !== wall && distToSegment(e.x, e.y, sx, sy, ex, ey) > half + e.radius) continue;
      hit(c, e, c.p('coeff', 0.5));
      hits++;
      if (!e.alive) continue;
      const push = c.p('pushDist', 1.6) * PUSH_PER_METRE;
      if (ram) knockback(e, e.x - cx, e.y - cy, push);
      else {
        const side = (e.x - sx) * -cy + (e.y - sy) * cx >= 0 ? 1 : -1;
        knockback(e, e.x + cy * side, e.y - cx * side, push);
      }
      const stun = c.p('stunDuration');
      if (stun > 0) applyStatus(w, e, STATUS.stun, 1, stun, a);
    }
    dropList();
    hitProps(c, ex, ey, half + 0.4, c.p('coeff', 0.5));
    if (hits > 0 && p) gainFaith(p, c.p('faithOnHit', 6));
    if (wall) {
      w.vfx('ground_crack_physical', ex, ey, c.dir, 1.4);
      sfx(w, 'sfx_shield_bash_heavy', ex, ey);
      shake(w, 0.3, 0.15);
    } else if (hits > 0) sfx(w, c.ab.def.audio?.impact, ex, ey);
  },
});
registerAbilityFlags(ID.dash, {
  rammbock: 'pushes forward, stuns (stunDuration) and stops in front of elites, wardens and bosses',
  lichtschritt: 'teleport instead of a charge: no damage, no push, no faith',
});
