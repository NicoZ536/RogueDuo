/**
 * Ability scripts of the Vernichter. Abilities not listed here are pure data and use the generic primitives
 * through AbilityDef.script (melee_arc, dash, thrust).
 *
 * Talent behaviour (spec: docs/classes/vernichter.md § 5):
 *   vn_zerschmetterer · leap / aftershock   leap to the aim point / second delayed blast
 *   vn_kriegsschrei · fear / taunt          frightens / forces enemies onto the caster (tauntDur, not bosses and wardens)
 *   vn_blutrausch · kill_extends            kills prolong the running rage (extendPerKill, at most extendMax per cast)
 *   vn_rasende_klinge · return              dashes back to the start after returnDelay, hitting again (returnCoeff)
 *   vn_unaufhaltsam · ram                   touching enemies while unstoppable: ramCoeff damage, knockback, ramStun
 *   vn_todesurteil · execute_reset          a kill by the blow itself resets the cooldown and refunds refundPct of the cost
 *   bundle vn_rage_no_decay / vn_heal_cap / vn_immovable   read by players/player.ts applyBuild
 */
import { ANIM_IDS, type StatMod } from '../../data/types';
import { STATUS_IDS } from '../../shared/ids';
import { interruptCast } from '../abilities/cast';
import { lunge, meleeArc, selfBuff, slamBlast, startDash, whirl } from '../abilities/lib';
import { applySelfStatuses, hit, hitArc, hitCircle, hitLine, scheduleBlast } from '../abilities/prims';
import { registerAbilityScript } from '../abilities/registry';
import { pickEnemy } from '../abilities/targeting';
import { CAST_IDLE, CastCtx } from '../abilities/types';
import { addBuff, findBuff } from '../combat/buffs';
import { addShield, healActor } from '../combat/damage';
import { applyHitStatuses } from '../combat/hits';
import { HF, registerAbilityFlags, registerKnownFlags } from '../combat/flags';
import { registerPreDeathHook } from '../combat/hooks';
import { applyStatus } from '../combat/status';
import { knockback } from '../core/collision';
import { CC, CC_NO_ACT, type Actor, type Delayed } from '../core/entities';
import { S } from '../core/stats';
import { World } from '../core/world';
import { tauntEnemy } from '../enemies/ai';
import type { PlayerState } from '../players/player';

const STUN = STATUS_IDS.indexOf('stun');
const FEAR = STATUS_IDS.indexOf('fear');
const ENRAGE = STATUS_IDS.indexOf('enrage');
const UNSTOPPABLE = STATUS_IDS.indexOf('unstoppable');
const ANIM_DASH = ANIM_IDS.indexOf('dash');
const DEG = Math.PI / 180;
const scratch: Actor[] = [];
const arc = meleeArc();

/** Class state that outlives a cast (one per player, created on first use). */
class VnState {
  /** Blutrausch: seconds the running rage was already prolonged by kills. */
  extended = 0;
  /** Unaufhaltsam · ram: generation of the running ram loop and the enemies it already hit. */
  ramGen = 0;
  ramCount = 0;
  readonly ramIds = new Uint16Array(96);
}
const states = new WeakMap<PlayerState, VnState>();
function stateOf(p: PlayerState): VnState {
  let s = states.get(p);
  if (!s) {
    s = new VnState();
    states.set(p, s);
  }
  return s;
}

/** Context for effects that happen after their cast ended (the player's own ctx may belong to another cast by then). */
const late = new CastCtx();
function lateCtx(w: World, p: PlayerState, abilityId: string, dir: number): CastCtx | null {
  const ab = p.build.ability(abilityId);
  if (!ab) return null;
  late.w = w;
  late.actor = p.actor;
  late.player = p;
  late.ab = ab;
  late.dir = dir;
  late.tx = p.actor.x;
  late.ty = p.actor.y;
  return late;
}

// Kriegshammer: two heavy swings, then a ground slam that stuns.
registerAbilityScript('vn_basic_kriegshammer', {
  fire(c) {
    if (c.step < 2) {
      arc.fire(c);
      return;
    }
    lunge(c);
    const a = c.actor;
    const r = c.area(c.p('slamRadius', 2.6));
    const x = a.x + Math.cos(c.dir) * 1.4;
    const y = a.y + Math.sin(c.dir) * 1.4;
    hitCircle(c, x, y, r, c.p('coeff3', 2));
    const n = c.w.queryTargets(x, y, r, World.enemyTeam(a.team), scratch);
    const dur = c.p('stunDur', 0.6);
    for (let i = 0; i < n; i++) applyStatus(c.w, scratch[i], STUN, 1, dur, a);
    c.w.vfx('ground_crack_physical', x, y, c.dir, r);
    c.w.emit({ t: 'shake', amount: 0.25, dur: 0.15 });
  },
});

// Doppelaxt: two quick chops, then a full spin.
registerAbilityScript('vn_basic_doppelaxt', {
  fire(c) {
    if (c.step < 2) {
      arc.fire(c);
      return;
    }
    lunge(c);
    const a = c.actor;
    const r = c.area(c.p('spinRadius', 2.4)) + a.radius;
    hitCircle(c, a.x, a.y, r, c.p('coeff3', 1), 0);
    c.w.vfx('slash_blood', a.x, a.y, c.dir, r, a.id);
  },
});

// Zerschmetterer: slam in front; flag 'leap' → leap to the target first; flag 'aftershock' → second delayed blast.
registerAbilityScript('vn_zerschmetterer', {
  fire(c) {
    const a = c.actor;
    const r = c.area(c.p('radius', 3));
    const coeff = c.p('coeff', 2.4);
    if (c.flag('leap')) {
      const dx = c.tx - a.x;
      const dy = c.ty - a.y;
      const dist = Math.max(0, Math.min(Math.sqrt(dx * dx + dy * dy) - 0.8, c.ab.range));
      const t = c.p('leapTime', 0.4);
      if (t > a.invulnT) a.invulnT = t;
      startDash(c, dist, t, true);
      const d = scheduleBlast(c, t, a.x + Math.cos(c.dir) * dist, a.y + Math.sin(c.dir) * dist, r, coeff, 'ground_crack_physical');
      d.fn = slamBlast;
      return;
    }
    const reach = c.p('reach', 1.8);
    const x = a.x + Math.cos(c.dir) * reach;
    const y = a.y + Math.sin(c.dir) * reach;
    hitCircle(c, x, y, r, coeff);
    c.w.vfx('ground_crack_physical', x, y, c.dir, r);
    c.w.emit({ t: 'shake', amount: 0.35, dur: 0.2 });
    if (c.flag('aftershock')) scheduleBlast(c, c.p('aftershockDelay', 0.6), x, y, r, c.p('aftershockCoeff', 1.2), 'ground_crack_physical');
  },
});

// Wirbelsturm: channelled spin; the attached zone makes it a wind source for synergies.
registerAbilityScript('vn_wirbelsturm', whirl({ zone: 'vn_wirbelsturm' }));

// Kriegsschrei: no damage — weakens (and with flag 'fear' frightens) enemies, empowers the allies.
registerAbilityScript('vn_kriegsschrei', {
  fire(c) {
    const a = c.actor;
    const r = c.area(c.p('radius', 7));
    const n = c.w.queryTargets(a.x, a.y, r, World.enemyTeam(a.team), scratch);
    const fear = c.flag('fear');
    const fearDur = c.p('fearDur', 1.5);
    const taunt = c.flag('taunt') ? c.p('tauntDur', 4) : 0;
    for (let i = 0; i < n; i++) {
      const e = scratch[i];
      if (c.ab.statuses.length > 0) applyHitStatuses(c.w, a, e, c.ab.statuses);
      if (taunt > 0) tauntEnemy(c.w, e, a, taunt); // fear keeps its priority, the rest of the taunt follows
      if (fear) applyStatus(c.w, e, FEAR, 1, fearDur, a);
    }
    applySelfStatuses(c);
    c.w.vfx(taunt > 0 ? 'nova_blood' : 'nova_physical', a.x, a.y, 0, r, a.id);
    c.w.emit({ t: 'shake', amount: 0.2, dur: 0.15 });
  },
});

// Blutrausch: enrage (self_enrage param) plus a lifesteal buff for the same time.
const BLUTRAUSCH_STATS: StatMod[] = [{ stat: 'lifesteal', op: 'add', value: 0.01 }];
registerAbilityScript(
  'vn_blutrausch',
  selfBuff({
    after(c) {
      if (c.player) stateOf(c.player).extended = 0;
      addBuff(c.actor, 'vn_blutrausch', 'Blutrausch', 'rage:blood', BLUTRAUSCH_STATS, c.dur(c.p('self_enrage', 8)), 1, c.p('lifesteal', 0.08) * 100);
    },
  }),
);

// Flag 'kill_extends': kills credited to the player prolong the enrage and the lifesteal buff of the running cast.
registerPreDeathHook((w, victim, killer) => {
  const idx = victim.lastHitBy >= 0 ? victim.lastHitBy : killer ? killer.ownerPlayer : -1;
  const p = idx >= 0 ? w.players[idx] : null;
  if (!p) return;
  const a = p.actor;
  const buff = findBuff(a, 'vn_blutrausch');
  if (!buff || (a.statusMask & (1 << ENRAGE)) === 0) return;
  const ab = p.build.ability('vn_blutrausch');
  if (!ab || !ab.flags.has('kill_extends')) return;
  const s = stateOf(p);
  const add = Math.min(ab.params.extendPerKill ?? 1, (ab.params.extendMax ?? 6) - s.extended);
  if (add <= 0) return;
  s.extended += add;
  buff.t += add;
  if (buff.t > buff.dur) buff.dur = buff.t;
  const inst = a.st[ENRAGE];
  inst.t += add;
  if (inst.t > inst.dur) inst.dur = inst.t;
  w.vfx('burst_blood', a.x, a.y, undefined, undefined, a.id);
});

/** Length of the forced movement `startDash` just began (shortened by walls). */
function dashLength(p: PlayerState | null, dflt: number): number {
  return p && p.dashT > 0 ? Math.sqrt(p.dashVx * p.dashVx + p.dashVy * p.dashVy) * p.dashDur : dflt;
}

/** Rasende Klinge · return: snap back to where the ability was cast (d.x, d.y). */
function bladeReturn(w: World, d: Delayed): void {
  const p = w.players[d.ownerPlayer];
  if (!p || p.actor.id !== d.srcId || !p.up) return;
  const a = p.actor;
  if ((a.cc & (CC_NO_ACT | CC.Root)) !== 0) return;
  if (p.dashT > 0) {
    // another forced movement is running: return right after it
    const again = w.schedule(p.dashT + 0.02, bladeReturn);
    again.srcId = d.srcId;
    again.ownerPlayer = d.ownerPlayer;
    again.x = d.x;
    again.y = d.y;
    return;
  }
  const dx = d.x - a.x;
  const dy = d.y - a.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 0.3) return;
  const c = lateCtx(w, p, 'vn_rasende_klinge', Math.atan2(dy, dx));
  if (!c) return;
  if (p.cast.state !== CAST_IDLE && p.cast.ab && p.cast.ab.def.slot === 'basic') interruptCast(w, p);
  const iframes = c.p('iframes', 0.2);
  if (iframes > a.invulnT) a.invulnT = iframes;
  const dur = c.p('duration', 0.18);
  const sx = a.x;
  const sy = a.y;
  a.facing = c.dir;
  startDash(c, dist, dur, false);
  a.anim = ANIM_DASH;
  a.animSeq = (a.animSeq + 1) & 0xffff;
  a.animDur = dur;
  a.animT = dur;
  const len = dashLength(p, dist);
  hitLine(c, sx, sy, c.dir, len, c.p('width', 1.3), c.p('returnCoeff', 1.2));
  w.vfx('slash_blood', sx, sy, c.dir, len, a.id);
  w.emit({ t: 'sfx', id: 'sfx_vn_blade_rush', x: sx, y: sy });
}

// Rasende Klinge: dash through the enemies, cutting everything on the path. Flag 'return': and back again.
registerAbilityScript('vn_rasende_klinge', {
  fire(c) {
    const a = c.actor;
    const sx = a.x;
    const sy = a.y;
    const dist = c.p('distance', 7);
    const iframes = c.p('iframes', 0.2);
    if (iframes > a.invulnT) a.invulnT = iframes;
    const dur = c.p('duration', 0.18);
    startDash(c, dist, dur, false);
    const len = dashLength(c.player, dist);
    hitLine(c, sx, sy, c.dir, len, c.p('width', 1.3), c.p('coeff', 1.8));
    c.w.vfx('slash_blood', sx, sy, c.dir, len, a.id);
    if (c.player && c.flag('return')) {
      const d = c.w.schedule(dur + c.p('returnDelay', 0.4), bladeReturn);
      d.srcId = a.id;
      d.ownerPlayer = c.player.index;
      d.x = sx;
      d.y = sy;
    }
  },
});

const RAM_KNOCKBACK = 7;
const RAM_MARGIN = 0.3;
const ramTargets: Actor[] = [];
/** Unaufhaltsam · ram: contact check, re-scheduled every tick while the status of this cast lasts (d.n0 = generation). */
function ramTick(w: World, d: Delayed): void {
  const p = w.players[d.ownerPlayer];
  if (!p || p.actor.id !== d.srcId || !p.up) return;
  const a = p.actor;
  const s = stateOf(p);
  if (s.ramGen !== d.n0 || w.time > d.n1 || (a.cc & CC.Unstoppable) === 0) return;
  const c = lateCtx(w, p, 'vn_unaufhaltsam', a.facing);
  if (!c) return;
  const n = w.queryTargets(a.x, a.y, a.radius + RAM_MARGIN, World.enemyTeam(a.team), ramTargets);
  for (let i = 0; i < n; i++) {
    const e = ramTargets[i];
    if (!e.alive || s.ramCount >= s.ramIds.length) continue;
    let seen = false;
    for (let k = 0; k < s.ramCount && !seen; k++) seen = s.ramIds[k] === e.id;
    if (seen) continue;
    s.ramIds[s.ramCount++] = e.id;
    const x = e.x;
    const y = e.y;
    hit(c, e, c.p('ramCoeff', 0.8), HF.Melee);
    if (e.alive) {
      knockback(e, a.x, a.y, RAM_KNOCKBACK);
      applyStatus(w, e, STUN, 1, c.p('ramStun', 0.5), a);
    }
    w.vfx('burst_physical', x, y, Math.atan2(y - a.y, x - a.x), 1.2);
    w.emit({ t: 'shake', amount: 0.15, dur: 0.1 });
  }
  const next = w.schedule(0, ramTick);
  next.srcId = d.srcId;
  next.ownerPlayer = d.ownerPlayer;
  next.n0 = d.n0;
  next.n1 = d.n1;
}

// Unaufhaltsam: breaks CC, fortify and a shield (selfBuff params). Flag 'ram': see ramTick.
registerAbilityScript(
  'vn_unaufhaltsam',
  selfBuff({
    after(c) {
      const p = c.player;
      if (!p) return;
      const s = stateOf(p);
      s.ramGen++; // a new cast always ends the ram loop of the previous one
      if (!c.flag('ram')) return;
      s.ramCount = 0;
      const d = c.w.schedule(0, ramTick);
      d.srcId = c.actor.id;
      d.ownerPlayer = p.index;
      d.n0 = s.ramGen;
      d.n1 = c.w.time + c.actor.st[UNSTOPPABLE].t;
    },
  }),
);

// Blutdurst: heavy strike that heals when it connects.
registerAbilityScript('vn_blutdurst', {
  fire(c) {
    lunge(c);
    const a = c.actor;
    const r = c.area(c.p('radius', 2.6)) + a.radius;
    const n = hitArc(c, a.x, a.y, c.dir, r, (c.p('arc', 70) / 2) * DEG, c.p('coeff', 2.6));
    c.w.vfx('slash_blood', a.x, a.y, c.dir, r, a.id);
    if (n > 0) {
      healActor(c.w, a, a, a.maxHp * c.p('healPct', 0.12) * c.scale);
      c.w.vfx('heal_blood', a.x, a.y, undefined, undefined, a.id);
    }
  },
});

// Todesurteil: single-target execute, bonus damage against low targets. Flag 'execute_reset': a kill readies it again.
registerAbilityScript('vn_todesurteil', {
  fire(c) {
    lunge(c);
    const a = c.actor;
    const reach = c.p('radius', 3) + a.radius;
    let t = c.target && c.target.targetable ? c.target : null;
    if (t) {
      const dx = t.x - a.x;
      const dy = t.y - a.y;
      const rr = reach + t.radius;
      if (dx * dx + dy * dy > rr * rr) t = null;
    }
    if (!t) t = pickEnemy(c.w, a, reach, c.dir, false);
    c.w.vfx('slash_soul', a.x, a.y, c.dir, reach, a.id);
    if (!t) return;
    let coeff = c.p('coeff', 3);
    if (t.hp / t.maxHp < c.p('executeBelow', 0.35)) coeff *= 1 + c.p('executeBonus', 1);
    const left = t.hp + t.shield;
    const dealt = hit(c, t, coeff);
    c.w.vfx('burst_soul', t.x, t.y);
    const p = c.player;
    // only a kill by the blow itself counts (not one by its status effects, triggers or synergies)
    if (!p || c.slot < 0 || t.alive || dealt < left - 1e-6 || !c.flag('execute_reset')) return;
    const s = p.slots[c.slot];
    s.cd = 0;
    s.charges = s.maxCharges;
    p.resource = Math.min(a.stats[S.resourceMax], p.resource + Math.max(0, c.ab.cost) * c.p('refundPct', 1));
    c.w.vfx('explosion_soul', t.x, t.y, 0, 1.6);
  },
});

// Ehernes Bollwerk: big shield for both players, ally buffs, a shock wave that stuns nearby enemies.
registerAbilityScript('vn_bollwerk', {
  fire(c) {
    const a = c.actor;
    const amount = a.maxHp * c.p('shieldPct', 0.5) * c.scale;
    const dur = c.dur(c.p('shieldDur', 8));
    addShield(c.w, a, a, amount, dur);
    const partner = c.player ? c.w.partnerOf(c.player.index) : null;
    if (partner && partner.up) {
      const dx = partner.actor.x - a.x;
      const dy = partner.actor.y - a.y;
      if (dx * dx + dy * dy <= c.ab.range * c.ab.range) {
        addShield(c.w, a, partner.actor, amount, dur);
        c.w.vfx('shield_physical', partner.actor.x, partner.actor.y, undefined, undefined, partner.actor.id);
      }
    }
    applySelfStatuses(c);
    const r = c.area(c.p('radius', 6));
    hitCircle(c, a.x, a.y, r, c.p('coeff', 3)); // the shock wave carries the stun (st_stun)
    c.w.vfx('nova_physical', a.x, a.y, 0, r, a.id);
    c.w.emit({ t: 'shake', amount: 0.4, dur: 0.25 });
  },
});

// Seelenernte: soul nova that heals per enemy hit.
registerAbilityScript('vn_seelenernte', {
  fire(c) {
    const a = c.actor;
    const r = c.area(c.p('radius', 7));
    const n = hitCircle(c, a.x, a.y, r, c.p('coeff', 4));
    c.w.vfx('nova_soul', a.x, a.y, 0, r, a.id);
    if (n > 0) healActor(c.w, a, a, a.maxHp * c.p('healPerHit', 0.04) * n * c.scale);
  },
});

// behaviour flags read by the scripts above (talent-effect test: a flag without a reader fails)
registerAbilityFlags('vn_zerschmetterer', {
  leap: 'jump to the aim point before the slam',
  aftershock: 'second, delayed blast (aftershockDelay / aftershockCoeff)',
});
registerAbilityFlags('vn_kriegsschrei', {
  fear: 'the shout also fears enemies (fearDur)',
  taunt: 'enemies in range attack the caster for tauntDur seconds (not bosses and wardens)',
});
registerAbilityFlags('vn_blutrausch', { kill_extends: 'kills prolong the running rage by extendPerKill, at most extendMax per cast' });
registerAbilityFlags('vn_rasende_klinge', { return: 'dash back to the start after returnDelay, hitting with returnCoeff' });
registerAbilityFlags('vn_unaufhaltsam', { ram: 'touched enemies take ramCoeff, are pushed away and stunned for ramStun, once per cast' });
registerAbilityFlags('vn_todesurteil', { execute_reset: 'a kill by the blow resets the cooldown and refunds refundPct of the cost' });
registerKnownFlags({
  vn_rage_no_decay: '[sim] the class resource does not decay out of combat (players/player.applyBuild, players/control)',
  vn_heal_cap: '[sim+ui] heals never lift the hp above 60 % of the maximum (PlayerState.healCap, PlayerHud.healCap)',
  vn_immovable: '[sim] knockbacks, pulls and currents do not move the player (Actor.kbFactor 0, players/player.applyBuild)',
});
