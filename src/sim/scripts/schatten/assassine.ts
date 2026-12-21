/** Assassine: Todeszeichen (stores damage), Hinrichtung (execute) and the ultimate Todestanz. */
import { hit, hitCircle } from '../../abilities/prims';
import { startDash } from '../../abilities/lib';
import { registerAbilityScript } from '../../abilities/registry';
import { pickEnemy } from '../../abilities/targeting';
import type { CastCtx } from '../../abilities/types';
import { dealDamage } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { applyStatus, removeStatus } from '../../combat/status';
import { CC, TEAM_ENEMY, type Actor, type Delayed } from '../../core/entities';
import { DTYPE_INDEX, S } from '../../core/stats';
import type { World } from '../../core/world';
import type { PlayerState } from '../../players/player';
import { readyAmbush } from './ambush';
import { MARK, STEALTH, type DeathMark, areaHit, areaOf, aura, delayed, param, refundCast, refundCooldown, sfx, shadow, streak } from './common';
import { appearBehind } from './mobility';

const MARK_ID = 'sc_todeszeichen';
const found: Actor[] = [];
/** The stored amount is final damage: no source bonuses, no crit, no triggers. */
const BURST_HF = HF.Proc | HF.NoCrit | HF.NoScale | HF.NoLifesteal | HF.NoReact | HF.Unavoidable;
const EXECUTE_HF = BURST_HF | HF.True;

// ── Todeszeichen ─────────────────────────────────────────────────────────────

function closeMark(w: World, m: DeathMark): void {
  m.active = false;
  m.targetId = 0;
  const i = w.damageWatchers.indexOf(m);
  if (i >= 0) w.damageWatchers.splice(i, 1);
}

function burstFx(w: World, p: PlayerState, x: number, y: number, r: number): void {
  const ab = p.build.ability(MARK_ID);
  w.vfx(ab?.def.vfx?.impact ?? 'burst_shadow', x, y, 0, r);
  sfx(w, ab?.def.audio?.impact, x, y);
}

/** The mark ran out (or was replaced): everything stored hits the target. */
function release(w: World, p: PlayerState, m: DeathMark): void {
  const t = w.getAlive(m.targetId);
  const stored = m.stored;
  closeMark(w, m);
  const ab = p.build.ability(MARK_ID);
  if (!t || !ab || stored <= 0) return;
  burstFx(w, p, t.x, t.y, t.radius + 0.8);
  dealDamage(w, p.actor, t, stored, DTYPE_INDEX.shadow, BURST_HF, ab.id, ab.tags);
}

function execute(w: World, p: PlayerState, t: Actor): void {
  let taken = (1 + t.statAdd[S.damageTaken]) * t.statMul[S.damageTaken];
  if (taken < 0.05) taken = 0.05;
  w.vfx('burst_blood', t.x, t.y);
  dealDamage(w, p.actor, t, ((t.hp + t.shield) * 1.01 + 1) / taken, DTYPE_INDEX.shadow, EXECUTE_HF, MARK_ID, p.build.ability(MARK_ID)?.tags ?? null);
}

function createMark(p: PlayerState): DeathMark {
  return {
    active: false,
    seq: 0,
    targetId: 0,
    stored: 0,
    cap: 0,
    onDamage(w, src, tgt, amount, hf, killed) {
      if (!this.active || tgt.id !== this.targetId) return;
      const ab = p.build.ability(MARK_ID);
      if (!ab) return;
      if (src && src.ownerPlayer >= 0) {
        this.stored = Math.min(this.cap, this.stored + amount * param(ab, src.ownerPlayer === p.index ? 'storePct' : 'partnerStorePct'));
      }
      if (killed || !tgt.alive) {
        // died while marked: the burst jumps to everyone around
        const stored = this.stored;
        closeMark(w, this);
        const r = areaOf(p.actor, param(ab, 'radius', 3));
        burstFx(w, p, tgt.x, tgt.y, r);
        if (stored > 0) areaHit(w, p, ab, tgt.x, tgt.y, r, stored, 'shadow', BURST_HF, ab.tags);
        return;
      }
      const below = param(ab, 'executeBelow');
      if (below > 0 && src === p.actor && (hf & (HF.Dot | HF.Proc)) === 0 && !tgt.boss && !tgt.miniboss && tgt.hp < tgt.maxHp * below) execute(w, p, tgt);
    },
  };
}

function markTimeout(w: World, d: Delayed): void {
  const p = d.ownerPlayer >= 0 ? w.players[d.ownerPlayer] : null;
  if (!p) return;
  const m = shadow(w, p).mark;
  if (m && m.active && m.seq === d.n0) release(w, p, m);
}

registerAbilityScript(MARK_ID, {
  fire(c) {
    const p = c.player;
    if (!p) return;
    const { w, actor: a } = c;
    const t = c.target && c.target.alive && c.target.targetable && c.target.team === TEAM_ENEMY ? c.target : pickEnemy(w, a, c.ab.range, c.dir, true);
    if (!t) {
      refundCast(p, c.slot);
      return;
    }
    const st = shadow(w, p);
    const m = st.mark ?? (st.mark = createMark(p));
    if (m.active) release(w, p, m);
    if (!t.alive) return;
    const dur = c.p('duration', 6);
    // the status shows the mark (and +8 % damage taken); a crit may consume it early, the store lives on its own
    applyStatus(w, t, MARK, 1, dur, a);
    const life = dur * (1 + a.stats[S.statusDuration]);
    m.active = true;
    m.seq++;
    m.targetId = t.id;
    m.stored = 0;
    m.cap = c.wd * c.p('maxCoeff', 6);
    w.damageWatchers.push(m);
    const d = w.schedule(life, markTimeout);
    d.ownerPlayer = p.index;
    d.n0 = m.seq;
    w.vfx(c.ab.def.vfx?.cast ?? 'cast_shadow', a.x, a.y, c.dir, undefined, a.id);
    aura(w, 'aura_shadow', t, t.id, life);
  },
});

// ── Hinrichtung ──────────────────────────────────────────────────────────────

const EXECUTE_REACH = 2.2;

registerAbilityScript('sc_hinrichtung', {
  // the leap covers the windup, so the blow lands when the player arrives
  begin(c) {
    const a = c.actor;
    const t = c.target;
    if (!t || !c.cast || (a.cc & CC.Root) !== 0) return;
    const dist = Math.sqrt((t.x - a.x) * (t.x - a.x) + (t.y - a.y) * (t.y - a.y)) - Math.max(1.2, t.radius + a.radius);
    if (dist > 0.1) startDash(c, Math.min(dist, c.p('lunge', 3)), Math.max(0.05, c.cast.t), false);
  },
  fire(c) {
    const { w, actor: a } = c;
    const inReach = (t: Actor): boolean => {
      const r = EXECUTE_REACH + t.radius;
      return (t.x - a.x) * (t.x - a.x) + (t.y - a.y) * (t.y - a.y) <= r * r;
    };
    let t = c.target && c.target.alive && c.target.targetable && inReach(c.target) ? c.target : null;
    if (!t) t = pickEnemy(w, a, EXECUTE_REACH, c.dir, false);
    w.vfx(c.ab.def.vfx?.cast ?? 'slash_physical_heavy', a.x, a.y, c.dir, EXECUTE_REACH, a.id);
    if (!t) return;
    const low = t.hp < t.maxHp * c.p('executeThreshold', 0.3);
    w.vfx(c.ab.def.vfx?.impact ?? 'hit_blood_big', t.x, t.y, c.dir);
    if (low) w.emit({ t: 'shake', amount: 0.25, dur: 0.15 });
    hit(c, t, c.p('coeff', 2.6) * (low ? 1 + c.p('executeBonus', 1) : 1));
    if (!t.alive && c.player) refundCooldown(c.player, c.ab.id, c.p('killRefundPct', 0.6));
  },
});

// ── Todestanz ────────────────────────────────────────────────────────────────

/** Next victim: closest to the last one among those not struck in this round; a new round starts when all were. */
function dancePartner(c: CastCtx, visited: number[], x: number, y: number): Actor | null {
  const { w, actor: a } = c;
  const n = w.queryTargets(x, y, c.area(c.p('radius', 9)), TEAM_ENEMY, found);
  if (n === 0) return null;
  for (let round = 0; round < 2; round++) {
    let best: Actor | null = null;
    let bd = Infinity;
    for (let i = 0; i < n; i++) {
      const e = found[i];
      if (visited.includes(e.id)) continue;
      const d = (e.x - a.x) * (e.x - a.x) + (e.y - a.y) * (e.y - a.y);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    if (best) return best;
    visited.length = 0;
  }
  return null;
}

/** cast.n0 = strikes done, n1 / n2 = centre of the dance. Returns false when nobody is left. */
function danceStrike(c: CastCtx): boolean {
  const cs = c.cast;
  const p = c.player;
  if (!cs || !p) return false;
  const st = shadow(c.w, p);
  const t = dancePartner(c, st.dance, cs.n1, cs.n2);
  if (!t) return false;
  st.dance.push(t.id);
  const a = c.actor;
  const sx = a.x;
  const sy = a.y;
  appearBehind(c.w, a, t, 1.2);
  c.dir = a.facing;
  streak(c.w, 'chain_shadow', sx, sy, a.x, a.y);
  c.w.vfx(c.ab.def.vfx?.impact ?? 'slash_shadow', t.x, t.y, c.dir, 1.4);
  sfx(c.w, c.ab.def.audio?.impact, t.x, t.y);
  delayed.on = cs.n0 > 0; // only the first strike can be an ambush
  hit(c, t, c.p('coeff', 0.9));
  delayed.on = false;
  cs.n0++;
  return true;
}

registerAbilityScript('sc_todestanz', {
  fire(c) {
    const cs = c.cast;
    const p = c.player;
    if (!cs || !p) return;
    const { w, actor: a } = c;
    const st = shadow(w, p);
    const total = c.p('hits', 8) * c.p('interval', 0.14);
    if ((a.cc & CC.Stealth) !== 0) readyAmbush(p); // out of stealth: the first strike is an ambush
    st.dancing = true;
    st.dance.length = 0;
    cs.n1 = a.x;
    cs.n2 = a.y;
    cs.t = total + 0.2; // the last tick ends the channel itself
    a.animDur = a.animT = total + c.ab.recover;
    a.invulnT = Math.max(a.invulnT, total + 0.2);
    applyStatus(w, a, STEALTH, 1, total + 0.3, a); // enemies lose their target; the renderer shows only the trail
    w.vfx(c.ab.def.vfx?.cast ?? 'burst_shadow_big', a.x, a.y, c.dir, 2, a.id);
    aura(w, 'aura_shadow_trail', a, a.id, total);
    if (!danceStrike(c)) cs.n0 = c.p('hits', 8);
  },
  tick(c, dt) {
    const cs = c.cast;
    if (!cs) return false;
    const interval = Math.max(0.03, c.p('interval', 0.14));
    cs.acc += dt;
    while (cs.acc >= interval) {
      cs.acc -= interval;
      if (cs.n0 < c.p('hits', 8) && danceStrike(c)) continue;
      const a = c.actor;
      const r = c.area(c.p('finalRadius', 3)) + a.radius;
      c.w.vfx('nova_shadow_big', a.x, a.y, 0, r, a.id);
      c.w.emit({ t: 'shake', amount: 0.45, dur: 0.25 });
      delayed.on = true;
      hitCircle(c, a.x, a.y, r, c.p('finalCoeff', 2.5));
      delayed.on = false;
      return false;
    }
    return true;
  },
  end(c) {
    const p = c.player;
    if (!p) return;
    shadow(c.w, p).dancing = false;
    c.actor.invulnT = Math.min(c.actor.invulnT, 0.2);
    removeStatus(c.w, c.actor, STEALTH, false);
  },
});
