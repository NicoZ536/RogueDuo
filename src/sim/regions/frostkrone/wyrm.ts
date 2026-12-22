/**
 * Der Frostwyrm (warden of the Nordpass): brain and the storm of phase 2.
 *
 * `fk_twin_braziers` on the wyrm: he takes off, circles the arena out of reach and rakes it with breath lanes. Two
 * braziers lit within a few seconds bring him down blinded; otherwise he lands on his own for a short while.
 * State: mechState(boss, 'fk_twin_braziers').step — see the constants below; t = seconds left in the step.
 */
import type { EnemyAttackDef, StatMod } from '../../../data/types';
import { ARCHETYPE_BASE } from '../../ai';
import { hold } from '../../ai/archetypes/basic';
import { aiBegin, commit, initBrain, replan, type Brain } from '../../ai/brain';
import { pickAttack } from '../../ai/select';
import { steerApproach, steerBand } from '../../ai/steer';
import { mechState, setBossSpecial } from '../../bosses/framework';
import { addBuff, removeBuff } from '../../combat/buffs';
import { knockback, teleportActor } from '../../core/collision';
import type { Actor } from '../../core/entities';
import { AI_IDLE, aiCancelAttack } from '../../enemies/ai';
import { registerBossPhaseScript, type BossMechanicCtx } from '../../enemies/boss';
import { registerEnemyScript } from '../../enemies/scripts';
import type { AiArchetypeImpl, AiCtx } from '../../enemies/types';
import { PAIR_TWO, fireTask, orderFires, startFires, stopFires } from './fires';
import { douseAll } from './room';
import { DEG, TAU, ablePlayers, animIdx, ap, attackOf, daze, dist2, playAnim, setWeather } from './util';

export const TWIN = 'fk_twin_braziers';
export const WY_GROUND = 0;
export const WY_TAKEOFF = 1;
export const WY_CIRCLE = 2;
export const WY_FALL = 3;
export const WY_BLIND = 4;
export const WY_LANDED = 5;
const ANIM_TAKEOFF = animIdx('special2');
/** The library's idle turn rate in rad/s. */
const ENGINE_TURN = 8;

// ── brain ────────────────────────────────────────────────────────────────────

const isAir = (atk: EnemyAttackDef): boolean => atk.params.air > 0;
const isGround = (atk: EnemyAttackDef): boolean => !(atk.params.air > 0);
/** Shared prelude of the Frostkrone bosses: pause between two attacks, staggered plans. */
export function bossReady(c: AiCtx, gap: number): Brain | null {
  const b = aiBegin(c);
  if (!b) return null;
  if (b.attacks !== b.n[0]) {
    b.n[0] = b.attacks;
    if (c.ai.gcd < gap) c.ai.gcd = gap;
  }
  return replan(c, b) ? b : null;
}
export function bossInit(c: AiCtx): void {
  initBrain(c);
  c.ai.turnMul = (c.p('turnRate', 160) * DEG) / ENGINE_TURN;
}
const WYRM: AiArchetypeImpl = {
  ...ARCHETYPE_BASE,
  init: bossInit,
  think(c) {
    const step = mechState(c.e, TWIN).step;
    const b = bossReady(c, c.p('comboGap', 1.1));
    if (!b) return;
    if (step === WY_CIRCLE) {
      pickAttack(c, isAir);
      return hold(c, b);
    }
    if (step === WY_TAKEOFF || step === WY_FALL || step === WY_BLIND) return hold(c, b);
    if (pickAttack(c, isGround)) return hold(c, b);
    const stop = c.e.radius + (c.target as Actor).radius + c.p('stop', 1.4);
    // he winds about at jaw's length instead of standing on somebody's feet
    if (c.dist > stop + 1.5) steerApproach(c, stop);
    else steerBand(c, stop - 0.8, stop + 1.5, 0.7);
    commit(c, b);
  },
};
registerEnemyScript('fk_mb_frostwyrm', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = WYRM;
  },
});

// ── storm ────────────────────────────────────────────────────────────────────
// n[0] angle on the ellipse · n[1] kbFactor on the ground · n[2] height

const BLIND: StatMod[] = [{ stat: 'damageTaken', op: 'add', value: 0.2 }];
function param(c: BossMechanicCtx, name: string, dflt: number): number {
  return ap(attackOf(c.def, 'fk_storm_circle'), name, dflt);
}
function airborne(e: Actor, on: boolean): void {
  e.flying = on;
  e.targetable = !on;
  if (!on) e.z = 0;
}
function takeOff(c: BossMechanicCtx): void {
  const s = mechState(c.boss, TWIN);
  const w = c.w;
  const atk = attackOf(c.def, 'fk_storm_circle');
  s.step = WY_TAKEOFF;
  s.t = atk?.windup ?? 1.5;
  aiCancelAttack(w, c.boss);
  removeBuff(c.boss, 'fk_geblendet');
  playAnim(c.boss, ANIM_TAKEOFF, s.t);
  setWeather(w, 'blizzard');
  setBossSpecial(w, -1);
  w.vfx(atk?.vfx ?? 'fk_blizzard_front', c.boss.x, c.boss.y, 0, 12, c.boss.id);
  if (atk?.audio) w.emit({ t: 'sfx', id: atk.audio, x: c.boss.x, y: c.boss.y });
  douseAll(w);
}
function circle(c: BossMechanicCtx, dt: number): void {
  const s = mechState(c.boss, TWIN);
  const w = c.w;
  const m = w.layout.tags.center ?? { x: w.layout.w / 2, y: w.layout.h / 2 };
  const pct = param(c, 'circleRadiusPct', 0.92);
  const rx = (w.layout.w / 2) * pct;
  const ry = (w.layout.h / 2) * pct;
  const e = c.boss;
  // even speed along the ellipse
  const tx = -Math.sin(s.n[0]) * rx;
  const ty = Math.cos(s.n[0]) * ry;
  s.n[0] = (s.n[0] + (param(c, 'circleSpeed', 7) / Math.max(1, Math.sqrt(tx * tx + ty * ty))) * dt) % TAU;
  const gx = m.x + Math.cos(s.n[0]) * rx;
  const gy = m.y + Math.sin(s.n[0]) * ry;
  // he glides onto his orbit from wherever he took off
  const d = Math.sqrt(dist2(gx, gy, e.x, e.y));
  const step = Math.min(d, Math.max(param(c, 'circleSpeed', 7) * 2, d * 2) * dt);
  if (d > 0.001) {
    e.x += ((gx - e.x) / d) * step;
    e.y += ((gy - e.y) / d) * step;
  }
  if (!e.ai || e.ai.state === AI_IDLE) e.facing = Math.atan2(ty, tx);
  e.z = Math.min(3, e.z + dt * 3);
  e.invulnT = Math.max(e.invulnT, 0.2);
}
function land(c: BossMechanicCtx): void {
  const w = c.w;
  const e = c.boss;
  const m = w.layout.tags.center ?? { x: w.layout.w / 2, y: w.layout.h / 2 };
  airborne(e, false);
  e.kbFactor = mechState(e, TWIN).n[1];
  teleportActor(w, e, m.x, m.y);
  stopFires(w);
  w.vfx('slam_frost', e.x, e.y, 0, 4, e.id);
  w.emit({ t: 'shake', amount: 0.7, dur: 0.5, x: e.x, y: e.y });
}

export const wyrmStorm = {
  onEnter(c: BossMechanicCtx): void {
    const s = mechState(c.boss, TWIN);
    s.reset(c.boss);
    s.n[1] = c.boss.kbFactor;
    // the phase transition comes first
    s.step = WY_LANDED;
    s.t = c.phase.onEnter?.duration ?? 0;
  },
  tick(c: BossMechanicCtx): void {
    const w = c.w;
    const e = c.boss;
    const s = mechState(e, TWIN);
    s.t -= c.dt;
    if (s.step === WY_LANDED || s.step === WY_BLIND) {
      if (s.step === WY_BLIND) setBossSpecial(w, Math.max(0, s.t) / param(c, 'crashStun', 8), 'Geblendet');
      if (s.t <= 0 && (!e.ai || e.ai.state === AI_IDLE || s.t < -1.5)) takeOff(c);
      return;
    }
    if (s.step === WY_TAKEOFF) {
      e.z = Math.min(1.5, e.z + c.dt);
      if (s.t > 0) return;
      s.step = WY_CIRCLE;
      s.t = param(c, 'maxCircleTime', 26);
      const m = w.layout.tags.center ?? { x: w.layout.w / 2, y: w.layout.h / 2 };
      s.n[0] = Math.atan2((e.y - m.y) / w.layout.h, (e.x - m.x) / w.layout.w);
      airborne(e, true);
      e.kbFactor = 0;
      if (e.ai) e.ai.gcd = 1;
      const solo = ablePlayers(w) < 2;
      const t = startFires(w, PAIR_TWO, param(c, 'igniteWindow', 3), param(c, 'igniteHold', 1.5), param(c, 'soloEcho', 1) > 0);
      w.emit({ t: 'announce', text: 'Entzündet beide Feuerschalen!', sub: solo ? 'Das Seelenecho entzündet die zweite' : 'Zugleich – jede brennt allein nur drei Sekunden', style: 'objective' });
      if (w.ngPlus && param(c, 'ngOrdered', 0) > 0) orderFires(w, t, 20);
      return;
    }
    if (s.step === WY_CIRCLE) {
      circle(c, c.dt);
      setBossSpecial(w, Math.max(0, s.t) / param(c, 'maxCircleTime', 26), 'Im Sturm');
      if (fireTask(w).solved) {
        s.step = WY_FALL;
        s.t = 1;
        aiCancelAttack(w, e);
        const m = w.layout.tags.center ?? e;
        w.telegraph({ k: 'circle', r: 4 }, m.x, m.y, 0, 1, true, undefined, 'hazard');
        w.emit({ t: 'announce', text: 'Geblendet!', sub: 'Der Wyrm stürzt in die Mitte', style: 'success' });
        return;
      }
      if (s.t > 0) return;
      land(c);
      s.step = WY_LANDED;
      s.t = param(c, 'selfLandDuration', 5);
      setBossSpecial(w, -1);
      return;
    }
    if (s.step !== WY_FALL) return;
    // the fall towards the centre
    const m = w.layout.tags.center ?? { x: w.layout.w / 2, y: w.layout.h / 2 };
    const k = Math.min(1, c.dt / Math.max(c.dt, s.t + c.dt));
    e.x += (m.x - e.x) * k;
    e.y += (m.y - e.y) * k;
    e.z = Math.max(0, e.z - 3 * c.dt);
    e.invulnT = Math.max(e.invulnT, 0.05);
    if (s.t > 0) return;
    land(c);
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (p && p.up && dist2(p.actor.x, p.actor.y, e.x, e.y) <= 16) knockback(p.actor, e.x, e.y, 27);
    }
    const time = param(c, 'crashStun', 8);
    s.step = WY_BLIND;
    s.t = time;
    s.n[3]++;
    e.invulnT = 0;
    daze(w, e, time);
    BLIND[0].value = param(c, 'crashDamageTaken', 0.2);
    addBuff(e, 'fk_geblendet', 'Geblendet', 'flame:fire', BLIND, time, 1, 1, true);
    setWeather(w, 'snow_still');
    w.gainSoulEnergy(10);
  },
  onLeave(c: BossMechanicCtx): void {
    stopFires(c.w);
    removeBuff(c.boss, 'fk_geblendet');
    airborne(c.boss, false);
    setBossSpecial(c.w, -1);
    if (!c.boss.alive) setWeather(c.w, 'snow_still');
  },
};

registerBossPhaseScript('fk_braziers_extinguish', (c) => {
  douseAll(c.w);
});
