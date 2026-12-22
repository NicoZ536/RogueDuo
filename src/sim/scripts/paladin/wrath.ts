/** Vergeltung: Hammer des Zorns (leap, forms himmelssturz / zwilling), Aura der Vergeltung, Heiliger Sturm. */
import { ANIM_IDS, type StatMod } from '../../../data/types';
import { Slot } from '../../api';
import { startDash } from '../../abilities/lib';
import { hit, hitProps, reactAt } from '../../abilities/prims';
import { registerAbilityScript } from '../../abilities/registry';
import { effectiveRange } from '../../abilities/targeting';
import { addBuff, removeBuff } from '../../combat/buffs';
import { HF, registerAbilityFlags } from '../../combat/flags';
import { applyStatus } from '../../combat/status';
import { moveActor, pullTowards } from '../../core/collision';
import type { Actor, Delayed } from '../../core/entities';
import { S } from '../../core/stats';
import type { World } from '../../core/world';
import type { PlayerState } from '../../players/player';
import { ID, STATUS, acquireCtx, burst, dist2, dropList, foesIn, gainFaith, grabList, releaseCtx, sfx, shake, stateOf } from './state';

// ── Hammer des Zorns ─────────────────────────────────────────────────────────
/** Himmelssturz: how far the landing point can be steered while in the air (m). */
const SKY_STEER = 3;
/** Zwillingshammer: window for the free second leap. */
const FREE_LEAP = 4;

function land(w: World, d: Delayed): void {
  const p = d.ownerPlayer >= 0 ? w.players[d.ownerPlayer] : null;
  if (!p) return;
  const st = stateOf(p);
  if (st.leapUntil < 0 || d.n0 !== st.leapSeq) return; // cancelled by a dash, room change … (maybe already leaping again)
  endLeap(p);
  if (!p.up) return;
  const a = p.actor;
  const c = acquireCtx(w, p, ID.hammer, a.x, a.y);
  if (!c) return;
  const r = c.area(c.p('radius', 3.5));
  const centre = c.area(c.p('centerRadius', 1.2));
  const list = grabList();
  const n = foesIn(w, a.x, a.y, r, list);
  for (let i = 0; i < n; i++) {
    const e = list[i];
    const reach = centre + e.radius;
    const mid = dist2(e, a) <= reach * reach;
    hit(c, e, c.p('coeff', 2.4) * (mid ? 1 + c.p('centerBonus', 0.35) : 1), HF.Aoe);
    if (!e.alive) continue;
    if (mid) applyStatus(w, e, STATUS.stun, 1, c.p('stunDuration', 0.8), a);
    else applyStatus(w, e, STATUS.slow, 1, c.p('slowDuration', 2.5), a);
  }
  dropList();
  hitProps(c, a.x, a.y, r, c.p('coeff', 2.4));
  reactAt(c, a.x, a.y, r);
  gainFaith(p, Math.min(n * c.p('faithPerHit', 4), c.p('faithCap', 20)));
  w.vfx(c.ab.def.vfx?.impact ?? 'ground_crack_holy', a.x, a.y, a.facing, r);
  if (c.flag('himmelssturz')) w.vfx('explosion_holy_big', a.x, a.y, 0, r);
  sfx(w, c.ab.def.audio?.impact, a.x, a.y);
  shake(w, 0.35, 0.2);
  releaseCtx();
}
/** Back on the ground: targetable again. */
export function endLeap(p: PlayerState): void {
  const st = stateOf(p);
  st.leapUntil = -1;
  if (st.sky) {
    st.sky = false;
    p.actor.targetable = p.actor.alive && !p.actor.downed;
  }
}
/** Guard step: steering of the Himmelssturz, leaps cancelled by a dash. */
export function leapStep(w: World, p: PlayerState, dt: number): void {
  const st = stateOf(p);
  if (st.leapUntil < 0) return;
  if ((p.dashT > 0 && p.dashSlot === Slot.Dash) || w.time > st.leapUntil + 0.2 || !p.up) {
    endLeap(p);
    return;
  }
  const i = p.input;
  if (st.leapSteer > 0 && (i.mx !== 0 || i.my !== 0)) {
    const flying = p.actor.flying;
    p.actor.flying = true;
    moveActor(w, p.actor, i.mx * st.leapSteer * dt, i.my * st.leapSteer * dt);
    p.actor.flying = flying;
  }
}

registerAbilityScript(ID.hammer, {
  fire(c) {
    const a = c.actor;
    const w = c.w;
    const p = c.player;
    if (!p) return;
    const st = stateOf(p);
    const sky = c.flag('himmelssturz');
    const dx = c.tx - a.x;
    const dy = c.ty - a.y;
    const d = Math.min(Math.sqrt(dx * dx + dy * dy), effectiveRange(a, c.ab));
    const t = c.p('leapTime', 0.4);
    if (c.flag('zwilling')) {
      // the paid leap opens the window, the free one uses it up
      st.freeLeapUntil = st.leapFree ? -1 : w.time + FREE_LEAP;
      st.leapFree = false;
    }
    w.vfx(sky ? 'pillar_holy_small' : (c.ab.def.vfx?.cast ?? 'burst_holy_small'), a.x, a.y, c.dir, 1, a.id);
    applyStatus(w, a, STATUS.unstoppable, 1, t + 0.1, a);
    startDash(c, d, t, true);
    st.leapUntil = w.time + t;
    st.sky = sky;
    st.leapSteer = sky ? SKY_STEER / t : 0;
    if (sky) {
      a.targetable = false;
      if (a.invulnT < t + 0.05) a.invulnT = t + 0.05;
      w.telegraph({ k: 'circle', r: c.area(c.p('radius', 5)) }, a.x, a.y, 0, t, false, a.id);
    }
    const e = w.schedule(t, land);
    e.srcId = a.id;
    e.ownerPlayer = p.index;
    e.n0 = ++st.leapSeq;
  },
});
registerAbilityFlags(ID.hammer, {
  himmelssturz: 'untargetable and invulnerable in the air, the landing point can be steered 3 m',
  zwilling: 'after a paid leap the next one within 4 s costs no faith',
});

// ── Aura der Vergeltung ──────────────────────────────────────────────────────
const AURA_BUFF = 'pa_aura_der_vergeltung';
const LESS_DAMAGE: readonly StatMod[] = [{ stat: 'damageTaken', op: 'more', value: -1 }];
const COUNTER_REACH = 12;

registerAbilityScript(ID.aura, {
  fire(c) {
    const p = c.player;
    if (!p) return;
    const w = c.w;
    const a = c.actor;
    const st = stateOf(p);
    if (st.auraUntil > w.time) discharge(w, p); // recast: the old aura goes off first
    const dur = c.dur(c.p('duration', 8));
    st.auraUntil = w.time + dur;
    st.auraCount = 0;
    st.auraReady = 0;
    addBuff(a, AURA_BUFF, 'Aura der Vergeltung', 'aura:holy', LESS_DAMAGE, dur + 0.1, 1, c.p('damageReduction', 0.15));
    if (!w.eventsSaturated) w.emit({ t: 'vfx', fx: c.ab.def.vfx?.cast ?? 'aura_holy', x: a.x, y: a.y, ent: a.id, dur });
  },
});

function discharge(w: World, p: PlayerState): void {
  const st = stateOf(p);
  const ab = p.build.ability(ID.aura);
  st.auraUntil = -1;
  removeBuff(p.actor, AURA_BUFF);
  if (!ab) return;
  const a = p.actor;
  const pr = ab.params;
  const r = pr.finalRadius ?? 4.5;
  const n = Math.min(st.auraCount, pr.finalMaxCounters ?? 8);
  st.auraCount = 0;
  w.vfx(ab.def.vfx?.impact ?? 'nova_holy', a.x, a.y, 0, r, a.id);
  sfx(w, ab.def.audio?.impact, a.x, a.y);
  burst(w, p, ID.aura, a.x, a.y, r, (pr.finalCoeff ?? 1.5) + (pr.finalPerCounter ?? 0.2) * n);
}
export function auraStep(w: World, p: PlayerState): void {
  const st = stateOf(p);
  if (st.auraUntil >= 0 && w.time >= st.auraUntil) discharge(w, p);
}
/** Downed: the aura is gone without a discharge. */
export function dropAura(p: PlayerState): void {
  const st = stateOf(p);
  st.auraUntil = -1;
  st.auraCount = 0;
  removeBuff(p.actor, AURA_BUFF);
}
/** The paladin took a direct hit: answer the attacker and everybody close by. */
export function auraCounter(w: World, p: PlayerState, src: Actor | null): void {
  const st = stateOf(p);
  if (st.auraUntil <= w.time || w.time < st.auraReady || !p.up) return;
  const a = p.actor;
  const c = acquireCtx(w, p, ID.aura, a.x, a.y);
  if (!c) return;
  st.auraReady = w.time + c.p('counterIcd', 0.35);
  st.auraCount++;
  const r = c.area(c.p('counterRadius', 3));
  const coeff = c.p('counterCoeff', 0.7);
  const list = grabList();
  foesIn(w, a.x, a.y, r, list);
  if (src && src.alive && src.targetable && src.team !== a.team && !list.includes(src) && dist2(src, a) <= COUNTER_REACH * COUNTER_REACH) list.push(src);
  for (let i = 0; i < list.length; i++) {
    hit(c, list[i], coeff, HF.Proc | HF.Aoe);
    w.vfx('hit_holy', list[i].x, list[i].y);
  }
  dropList();
  releaseCtx();
  w.vfx('nova_holy_small', a.x, a.y, 0, r, a.id);
}

// ── Heiliger Sturm ───────────────────────────────────────────────────────────
const STORM_BUFF = 'pa_heiliger_sturm';
const STORM_PACE = 'pa_heiliger_sturm_tempo';
const SLOWER: readonly StatMod[] = [{ stat: 'moveSpeed', op: 'more', value: -1 }];
const ANIM_SPIN = ANIM_IDS.indexOf('spin');

/**
 * The storm runs beside the cast state machine (guard step), so a dash neither ends it nor is blocked by it; all
 * other slots are locked meanwhile (guard.blocks).
 */
registerAbilityScript(ID.sturm, {
  fire(c) {
    const p = c.player;
    if (!p) return;
    const w = c.w;
    const a = c.actor;
    const st = stateOf(p);
    const dur = c.p('duration', 4);
    const every = Math.max(0.05, c.p('tickInterval', 0.25));
    st.stormUntil = w.time + dur;
    st.stormAcc = 0;
    st.stormTicks = Math.floor(dur / every + 1e-6);
    applyStatus(w, a, STATUS.unstoppable, 1, dur, a);
    addBuff(a, STORM_BUFF, 'Heiliger Sturm', 'tornado:holy', LESS_DAMAGE, dur, 1, c.p('damageReduction', 0.3));
    addBuff(a, STORM_PACE, '', 'tornado:holy', SLOWER, dur, 1, 1 - c.ab.moveFactor);
    if (!w.eventsSaturated) w.emit({ t: 'vfx', fx: c.ab.def.vfx?.cast ?? 'aura_holy_storm', x: a.x, y: a.y, ent: a.id, dur, scale: c.area(c.p('radius', 4)) });
  },
});

function spinAnim(a: Actor, left: number): void {
  if (a.anim === ANIM_SPIN && a.animT > 0.05) return;
  if (a.animT > 0.05 && a.anim !== ANIM_SPIN) return; // dash
  a.anim = ANIM_SPIN;
  a.animSeq = (a.animSeq + 1) & 0xffff;
  a.animDur = a.animT = left;
}
export function dropStorm(p: PlayerState): void {
  stateOf(p).stormUntil = -1;
  removeBuff(p.actor, STORM_BUFF);
  removeBuff(p.actor, STORM_PACE);
}
export function stormStep(w: World, p: PlayerState, dt: number): void {
  const st = stateOf(p);
  if (st.stormUntil < 0) return;
  const a = p.actor;
  const ab = p.build.ability(ID.sturm);
  if (!ab) {
    dropStorm(p);
    return;
  }
  const pr = ab.params;
  const r = (pr.radius ?? 4) * (1 + a.stats[S.areaSize]);
  const every = Math.max(0.05, pr.tickInterval ?? 0.25);
  spinAnim(a, Math.max(0.1, st.stormUntil - w.time));
  const list = grabList();
  const n = foesIn(w, a.x, a.y, r, list);
  for (let i = 0; i < n; i++) if (!list[i].boss) pullTowards(w, list[i], a.x, a.y, (pr.pullForce ?? 2) * dt);
  dropList();
  st.stormAcc += dt;
  while (st.stormAcc >= every - 1e-6 && st.stormTicks > 0) {
    st.stormAcc -= every;
    st.stormTicks--;
    burst(w, p, ID.sturm, a.x, a.y, pr.radius ?? 4, pr.coeff ?? 0.55, HF.Aoe);
    w.vfx(ab.def.vfx?.trail ?? 'slash_holy_wide', a.x, a.y, a.facing, r, a.id);
  }
  if (w.time < st.stormUntil) return;
  dropStorm(p);
  a.animT = 0.01;
  const fr = pr.finalRadius ?? 6;
  w.vfx(ab.def.vfx?.impact ?? 'pillar_holy_big', a.x, a.y, 0, fr);
  sfx(w, ab.def.audio?.impact, a.x, a.y);
  shake(w, 0.5, 0.3);
  burst(w, p, ID.sturm, a.x, a.y, fr, pr.finalCoeff ?? 3, HF.Aoe);
}
