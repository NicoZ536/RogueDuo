/** Nekromant: Seelenraub, Seelenexplosion, Seelenschwarm, Knochenpanzer and Opferritual. */
import type { StatMod } from '../../../data/types';
import { fireFan } from '../../abilities/lib';
import { castAnim, hit, projDef } from '../../abilities/prims';
import { spawnProjectile } from '../../abilities/projectiles';
import { registerAbilityScript } from '../../abilities/registry';
import { pickEnemy } from '../../abilities/targeting';
import type { CastCtx } from '../../abilities/types';
import { addBuff, buffStacks, removeBuff } from '../../combat/buffs';
import { addShield, healActor, lastHit } from '../../combat/damage';
import { registerAbilityFlags } from '../../combat/flags';
import { registerClassGuard } from '../../combat/guards';
import { applyStatus } from '../../combat/status';
import { TE, fireTriggers } from '../../combat/triggers';
import { hasLos } from '../../core/collision';
import type { Actor, Delayed, Projectile } from '../../core/entities';
import { S } from '../../core/stats';
import { World } from '../../core/world';
import { SLOW, SOULROT, areaHit, gainResource, isOwnMinion, lineVfx, neState, refundCast } from './state';

const scratch: Actor[] = [];

// ── Seelenraub ────────────────────────────────────────────────────────────────

/** The stolen soul arrives: n0 = Seelenkraft, n1 = heal (fraction of max hp), n2 = partner heal fraction. */
function soulArrives(w: World, p: Projectile): void {
  const pl = p.ownerPlayer >= 0 ? w.players[p.ownerPlayer] : null;
  if (!pl || !pl.up) return; // the loot is lost while the caster is down
  const a = pl.actor;
  gainResource(pl, p.n0);
  if (p.n1 > 0) healActor(w, a, a, a.maxHp * p.n1);
  if (p.n2 > 0) {
    const o = w.partnerOf(pl.index);
    const r = p.n3;
    if (o && o.up && (o.actor.x - a.x) * (o.actor.x - a.x) + (o.actor.y - a.y) * (o.actor.y - a.y) <= r * r) {
      healActor(w, a, o.actor, o.actor.maxHp * p.n2);
      w.vfx('heal_blood', o.actor.x, o.actor.y, undefined, undefined, o.actor.id);
    }
  }
  w.vfx(p.n2 > 0 ? 'heal_blood' : 'heal_soul', a.x, a.y, undefined, undefined, a.id);
}

function sendSoul(c: CastCtx, from: Actor, resource: number, heal: number, partnerHeal: number): void {
  const def = projDef(c.flag('sr_lifedrain') ? 'ne_proj_blutkugel' : 'ne_proj_seelenkugel');
  if (!def) return;
  const a = c.actor;
  const p = spawnProjectile(c.w, def, a, from.x, from.y, Math.atan2(a.y - from.y, a.x - from.x), 0, c.ab.dtype);
  p.x = p.sx = from.x;
  p.y = p.sy = from.y;
  p.returning = true; // flies straight home from the start
  p.tags = null; // pure carrier: no synergies
  p.n0 = resource;
  p.n1 = heal;
  p.n2 = partnerHeal;
  p.n3 = c.p('partnerRange', 12);
  p.onEnd = soulArrives;
}

function drainTarget(c: CastCtx): Actor | null {
  const a = c.actor;
  const reach = c.ab.range * (1 + a.stats[S.range]) + 1.5;
  let t = c.target && c.target.targetable && c.target.team === World.enemyTeam(a.team) ? c.target : pickEnemy(c.w, a, reach, c.dir, true);
  if (t && !hasLos(c.w, a.x, a.y, t.x, t.y)) {
    t = pickEnemy(c.w, a, reach, c.dir, true);
    if (t && !hasLos(c.w, a.x, a.y, t.x, t.y)) t = null;
  }
  return t;
}

/** One theft: damage, soul rot, a soul flying home (doubled when the target dies from it). */
function steal(c: CastCtx, t: Actor, coeff: number, heals: boolean): void {
  const a = c.actor;
  hit(c, t, coeff);
  const mul = lastHit.killed ? c.p('killMul', 2) : 1;
  if (t.alive) applyStatus(c.w, t, SOULROT, 1, c.p('rotDuration', 4), a);
  sendSoul(c, t, c.p('resourceGain') * mul, heals ? c.p('healPct') * mul : 0, heals ? c.p('partnerHealPct') * mul : 0);
}

const visited: number[] = [];
registerAbilityScript('ne_seelenraub', {
  begin(c) {
    // the channel variant roots the caster more firmly (resolved ability of this build, always the same value)
    if (!c.flag('sr_channel')) return;
    c.ab.moveFactor = 0.4;
    castAnim(c, 'channel');
  },
  fire(c) {
    const w = c.w;
    const a = c.actor;
    const t = drainTarget(c);
    if (!t) {
      refundCast(c);
      if (c.cast) c.cast.t = 0;
      c.target = null;
      return;
    }
    c.target = t;
    const beam = c.flag('sr_lifedrain') ? 'beam_blood' : 'beam_soul';
    lineVfx(w, beam, a.x, a.y, t.x, t.y, a.id, 0.18);
    if (c.flag('sr_channel')) return;
    let coeff = c.p('coeff', 1.7);
    let x = t.x;
    let y = t.y;
    steal(c, t, coeff, true);
    if (!c.flag('sr_chain')) return;
    visited.length = 0;
    visited.push(t.id);
    for (let k = 0; k < c.p('chains'); k++) {
      const n = w.queryTargets(x, y, c.p('chainRange', 6), World.enemyTeam(a.team), scratch);
      let next: Actor | null = null;
      let bd = Infinity;
      for (let i = 0; i < n; i++) {
        const e = scratch[i];
        if (visited.includes(e.id)) continue;
        const d = (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y);
        if (d < bd || (d === bd && next !== null && e.id < next.id)) {
          bd = d;
          next = e;
        }
      }
      if (!next) break;
      visited.push(next.id);
      lineVfx(w, 'chain_soul', x, y, next.x, next.y);
      x = next.x;
      y = next.y;
      coeff *= c.p('chainFalloff', 0.8);
      steal(c, next, coeff, false);
    }
  },
  // `channel` is 0 without the variant: the state machine asks once and goes straight to the recovery
  tick(c, dt) {
    const cs = c.cast;
    const t = c.target;
    if (!cs || !c.flag('sr_channel') || !t || !t.targetable) return false;
    const w = c.w;
    const a = c.actor;
    const reach = c.ab.range * (1 + a.stats[S.range]) * 1.2 + t.radius;
    const dx = t.x - a.x;
    const dy = t.y - a.y;
    if (dx * dx + dy * dy > reach * reach || !hasLos(w, a.x, a.y, t.x, t.y)) return false;
    c.dir = Math.atan2(dy, dx);
    a.facing = c.dir;
    cs.acc += dt;
    const tick = c.p('tick', 0.25);
    while (cs.acc >= tick - 1e-6) {
      cs.acc -= tick;
      cs.n0++;
      // Tiefer Zug strengthens the channel in proportion to the instant version
      const base = c.ab.def.params;
      hit(c, t, c.p('tickCoeff') * (c.p('coeff') / base.coeff));
      if (c.player) gainResource(c.player, c.p('tickResource') * (c.p('resourceGain') / base.resourceGain));
      lineVfx(w, 'beam_soul', a.x, a.y, t.x, t.y, a.id, tick + 0.05);
      if (!t.alive) return false;
      applyStatus(w, t, SLOW, 1, 0.5, a);
      if (cs.n0 === 4) applyStatus(w, t, SOULROT, 1, c.p('rotDuration', 4), a);
    }
    return true;
  },
  end(c) {
    const cs = c.cast;
    if (!cs || !c.flag('sr_channel')) return;
    const all = Math.round(c.p('channel') / c.p('tick', 0.25));
    if (cs.n0 * 2 < all) return;
    const a = c.actor;
    healActor(c.w, a, a, a.maxHp * c.p('healPct'));
    c.w.vfx('heal_soul', a.x, a.y, undefined, undefined, a.id);
  },
});
registerAbilityFlags('ne_seelenraub', {
  sr_chain: 'jumps to `chains` more enemies, every victim yields Seelenkraft',
  sr_channel: 'channel of `channel` seconds instead of the instant theft (tickCoeff, tickResource)',
  sr_lifedrain: 'steals life for the caster and the partner instead of Seelenkraft',
});

// ── Seelenexplosion ───────────────────────────────────────────────────────────

let rotBonus = 0;
const rotMul = (t: Actor): number => ((t.statusMask & (1 << SOULROT)) !== 0 ? 1 + rotBonus : 1);

/** amount = attack damage of the cast, n0 = overflow multiplier, n1 = Seelenkraft spent on top of the cost. */
function soulDetonates(w: World, d: Delayed): void {
  if (d.teleId) w.telegraphEnd(d.teleId);
  const a = w.getAlive(d.srcId);
  const ab = a && a.player ? a.player.build.ability('ne_seelenexplosion') : null;
  if (!a || !ab) return;
  const fragments = buffStacks(a, 'ne_seelenfragment');
  if (fragments > 0) removeBuff(a, 'ne_seelenfragment');
  rotBonus = ab.params.rotBonusPct;
  areaHit(w, a, ab, d.x, d.y, d.radius, d.amount * (ab.params.coeff + fragments * ab.params.fragmentCoeff) * d.n0, rotMul);
  const big = d.n1 >= 50 || fragments >= 5;
  w.vfx(big ? 'explosion_soul_big' : 'explosion_soul', d.x, d.y, 0, d.radius);
  w.emit({ t: 'shake', amount: big ? 0.5 : 0.28, dur: big ? 0.3 : 0.18 });
}

registerAbilityScript('ne_seelenexplosion', {
  fire(c) {
    const w = c.w;
    const a = c.actor;
    const p = c.player;
    let mul = 1;
    let over = 0;
    if (p && c.flag('se_overflow')) {
      // the cost is already paid: everything left is overflow
      over = p.resource;
      p.resource = 0;
      mul = 1 + over * c.p('overflowPct');
    }
    const delay = c.p('delay', 0.35);
    const d = w.schedule(delay, soulDetonates);
    d.srcId = a.id;
    d.x = c.tx;
    d.y = c.ty;
    d.radius = c.area(c.p('radius', 4));
    d.amount = c.wd;
    d.n0 = mul;
    d.n1 = over;
    d.teleId = w.telegraph({ k: 'circle', r: d.radius }, c.tx, c.ty, 0, delay, false, undefined, 'soul');
    w.vfx('cast_soul', a.x, a.y, c.dir, undefined, a.id);
  },
});
registerAbilityFlags('ne_seelenexplosion', { se_overflow: 'spends all Seelenkraft; overflowPct more damage per point beyond the cost' });

// ── Seelenschwarm ─────────────────────────────────────────────────────────────

/** n0 = stacks, n1 = duration of the soul rot. */
function swarmHit(w: World, p: Projectile, t: Actor, _dealt: number, avoided: boolean): void {
  if (t.alive && !avoided) applyStatus(w, t, SOULROT, p.n0, p.n1, w.getAlive(p.ownerId));
}
registerAbilityScript('ne_seelenschwarm', {
  fire(c) {
    const def = projDef('ne_proj_seelenschwarm');
    if (!def) return;
    const w = c.w;
    const a = c.actor;
    const first = w.projectiles.length;
    fireFan(c, def, c.p('coeff', 0.6));
    // every soul takes a victim of its own while there are enough (nearest first), then they start over
    const n = w.queryTargets(a.x, a.y, c.ab.range * (1 + a.stats[S.range]), World.enemyTeam(a.team), scratch);
    visited.length = 0;
    for (let i = first; i < w.projectiles.length; i++) {
      const p = w.projectiles[i];
      p.n0 = Math.max(1, c.p('rotStacks', 1));
      p.n1 = c.p('rotDuration', 4);
      p.onHitFn = swarmHit;
      if (n === 0) continue;
      if (visited.length >= n) visited.length = 0;
      let best = -1;
      let bd = Infinity;
      for (let k = 0; k < n; k++) {
        const e = scratch[k];
        if (visited.includes(e.id)) continue;
        const dd = (e.x - a.x) * (e.x - a.x) + (e.y - a.y) * (e.y - a.y);
        if (dd < bd || (dd === bd && best >= 0 && e.id < scratch[best].id)) {
          bd = dd;
          best = k;
        }
      }
      if (best < 0) continue;
      p.homeId = scratch[best].id;
      visited.push(p.homeId);
    }
  },
});

// ── Knochenpanzer ─────────────────────────────────────────────────────────────

const ARMOR_KEY = 'ne_knochenpanzer';
function armorUp(a: Actor): boolean {
  for (let i = 0; i < a.shields.length; i++) if (a.shields[i].key === ARMOR_KEY && a.shields[i].amount > 0) return true;
  return false;
}
function burstArmor(w: World, a: Actor): void {
  const ab = a.player ? a.player.build.ability('ne_knochenpanzer') : null;
  if (!ab || a.downed || !a.alive) return;
  const r = ab.params.burstRadius * (1 + a.stats[S.areaSize]);
  areaHit(w, a, ab, a.x, a.y, r, a.stats[S.weaponDamage] * ab.params.burstCoeff);
  w.vfx('burst_physical', a.x, a.y, 0, r, a.id);
  w.emit({ t: 'shake', amount: 0.25, dur: 0.15 });
}
// The armour is watched by the class step, not by a delayed action: the shield outlives a room change, timers do not.
registerClassGuard({
  classId: 'nekromant',
  reset(_w, p, room) {
    if (room) return;
    const st = neState(p);
    st.armor = false; // a new run clears the shields
    // the dead of the last run do not march into the next one (the hub fires no onRoomStart that would drop them)
    for (let i = 0; i < st.carry.length; i++) st.carry[i].id = 0;
    for (let i = 0; i < st.rising.length; i++) st.rising[i].id = 0;
  },
  /** Used up or expired: one burst. */
  step(w, p) {
    const st = neState(p);
    if (!st.armor || armorUp(p.actor)) return;
    st.armor = false;
    burstArmor(w, p.actor);
  },
});

registerAbilityScript('ne_knochenpanzer', {
  fire(c) {
    const w = c.w;
    const a = c.actor;
    const amount = a.maxHp * c.p('shieldPct', 0.2) * c.scale;
    const dur = c.dur(c.p('duration', 6));
    const st = c.player ? neState(c.player) : null;
    if (st && st.armor) burstArmor(w, a); // recast: the old armour bursts
    addShield(w, a, a, amount, dur, ARMOR_KEY, 0, true);
    if (st) st.armor = armorUp(a);
    w.vfx('shield_physical', a.x, a.y, undefined, undefined, a.id);
    if (!c.flag('kp_minions')) return;
    for (let i = 0; i < w.actors.length; i++) {
      const m = w.actors[i];
      if (!isOwnMinion(m, a)) continue;
      addShield(w, a, m, amount * c.p('minionShieldPct', 0.5), dur);
      w.vfx('shield_physical', m.x, m.y, undefined, undefined, m.id);
    }
  },
});
registerAbilityFlags('ne_knochenpanzer', { kp_minions: 'every own minion receives minionShieldPct of the shield' });

// ── Opferritual ───────────────────────────────────────────────────────────────

const RITUAL_STATS: StatMod[] = [{ stat: 'power', op: 'add', value: 1 }];
registerAbilityScript('ne_opferritual', {
  fire(c) {
    const w = c.w;
    const a = c.actor;
    const p = c.player;
    if (!p) return;
    // paid with blood: ignores shields and armour, never kills, no onDamaged — but it may cross the low-hp threshold
    const before = a.hp / a.maxHp;
    a.hp = Math.max(1, a.hp - a.hp * Math.max(0.02, c.p('hpCostPct', 0.12)));
    gainResource(p, c.p('resourceGain', 40));
    // minions follow the owner's live power (SummonHooks.live), so one buff strengthens the whole army
    addBuff(a, 'ne_opferritual', 'Opferritual', 'blood:blood', RITUAL_STATS, c.dur(c.p('duration', 6)), 1, c.p('buffPct', 0.2));
    w.vfx('burst_blood', a.x, a.y, undefined, undefined, a.id);
    for (let i = 0; i < w.actors.length; i++) {
      const m = w.actors[i];
      if (isOwnMinion(m, a)) w.vfx('aura_blood', m.x, m.y, undefined, undefined, m.id);
    }
    fireTriggers(w, p, TE.onLowHp, null, null, null, -1, -1, null, before);
  },
});
