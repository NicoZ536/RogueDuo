/** Druidin — healing abilities: Lebensblüte (a blossom on an ally), Rindenhaut (thorny shield), Segen des Weltenbaums. */
import type { StatMod } from '../../../data/types';
import { blastNow } from '../../abilities/prims';
import { registerAbilityScript } from '../../abilities/registry';
import { actorsInZone, removeZone } from '../../abilities/zones';
import type { ResolvedAbility } from '../../build/ability';
import { addBuff, removeBuff } from '../../combat/buffs';
import { healActor } from '../../combat/damage';
import { HF, registerAbilityFlags } from '../../combat/flags';
import { registerClassGuard } from '../../combat/guards';
import { registerHealHook } from '../../combat/hooks';
import { applyStatus, cleanse } from '../../combat/status';
import type { Actor, Delayed, Zone } from '../../core/entities';
import { S } from '../../core/stats';
import { World } from '../../core/world';
import type { PlayerState } from '../../players/player';
import { UNSTOPPABLE, abilityOf, areaOf, findShield, impactSfx, keyedShield, placeZone, statusList } from './common';

const scratch: Actor[] = [];

// ── Lebensblüte ────────────────────────────────────────────────────────────────
// The blossom is a zone attached to its bearer. Scratch: n0 = seconds since the last pulse, n1 = share of all heals.
const LB = 'dr_lebensbluete';
/** The bearer's hp are checked this often (early bloom); the healing pulses follow `tickInterval`. */
const WATCH = 0.2;
/** True while a blossom heals: its own pulses never refresh an everlasting blossom. */
let pulsing = false;

function heal(w: World, owner: Actor, t: Actor, amount: number, zoneTick: boolean): void {
  pulsing = true;
  healActor(w, owner, t, amount, false, zoneTick);
  pulsing = false;
}

/** Area damage of a bloom / splintering shield around a point: direct hits of the ability. */
function thornBlast(w: World, owner: Actor, ab: ResolvedAbility, x: number, y: number, radius: number, coeff: number, vfx: string): Delayed {
  const d = w.schedule(0, blastNow);
  d.srcId = owner.id;
  d.ownerPlayer = owner.ownerPlayer;
  d.team = owner.team;
  d.x = x;
  d.y = y;
  d.radius = radius;
  d.amount = owner.stats[S.weaponDamage] * coeff;
  d.dtype = 'nature';
  d.hf = ab.hf | HF.Aoe;
  d.abilityId = ab.id;
  d.tags = ab.tags;
  d.vfx = vfx;
  return d;
}

function bloom(w: World, z: Zone): void {
  const owner = w.getAlive(z.ownerId);
  const ab = abilityOf(owner, LB);
  if (!owner || !ab) return;
  const p = ab.params;
  const r = areaOf(owner, p.bloomRadius ?? 4);
  const amount = owner.stats[S.weaponDamage] * (p.bloomHealCoeff ?? 0) * z.n1;
  const n = w.queryTargets(z.x, z.y, r, z.team, scratch);
  for (let i = 0; i < n; i++) heal(w, owner, scratch[i], amount, false);
  const thorny = (p.bloomCoeff ?? 0) > 0;
  if (thorny) {
    const d = thornBlast(w, owner, ab, z.x, z.y, r, p.bloomCoeff * z.n1, 'burst_nature_thorns');
    if ((p.rootDuration ?? 0) > 0) d.statuses = statusList('root', 1, p.rootDuration);
  } else w.vfx(ab.def.vfx?.impact ?? 'burst_nature_bloom', z.x, z.y, 0, r);
  impactSfx(w, ab, z.x, z.y);
}

function bluetenTick(w: World, z: Zone): void {
  const owner = w.getAlive(z.ownerId);
  const ab = abilityOf(owner, LB);
  const t = w.getAlive(z.attachId);
  if (!owner || !ab || !t || t.downed) {
    removeZone(w, z, false); // withers without blooming
    return;
  }
  const every = ab.params.tickInterval ?? 1;
  z.n0 += WATCH;
  if (z.n0 >= every - 1e-6) {
    z.n0 -= every;
    heal(w, owner, t, owner.stats[S.weaponDamage] * ab.params.hotCoeff * z.n1, true);
    w.vfx('heal_nature_small', t.x, t.y, undefined, undefined, t.id);
  }
  if (z.onEnd && t.hp < t.maxHp * (ab.params.earlyBloomHp ?? 0.3)) removeZone(w, z);
}

function plant(w: World, owner: Actor, ab: ResolvedAbility, t: Actor, share: number): void {
  for (let i = 0; i < w.zones.length; i++) {
    const o = w.zones[i];
    if (o.active && o.abilityId === LB && o.attachId === t.id && o.ownerId === owner.id) removeZone(w, o, false);
  }
  const ever = ab.flags.has('ewige_bluete');
  const z = placeZone(w, owner, ab, ever ? 'dr_lebensbluete_ewig' : 'dr_lebensbluete_zone', t.x, t.y, 0, ab.params.duration);
  if (!z) return;
  z.attachId = t.id;
  z.tickInterval = z.tickT = WATCH;
  z.n0 = (ab.params.tickInterval ?? 1) - WATCH; // the first pulse comes at once
  z.n1 = share;
  z.onTick = bluetenTick;
  z.onEnd = ever ? null : bloom;
}

registerAbilityScript(LB, {
  fire(c) {
    const { w, actor: a, ab } = c;
    const t = c.target && c.target.team === a.team && c.target.alive ? c.target : a;
    plant(w, a, ab, t, c.scale);
    const share = c.p('selfShare');
    if (share > 0 && t !== a) plant(w, a, ab, a, share * c.scale);
    w.vfx(ab.def.vfx?.cast ?? 'cast_nature', a.x, a.y, c.dir, 1, a.id);
    w.vfx('heal_nature', t.x, t.y, undefined, undefined, t.id);
  },
});
registerAbilityFlags(LB, { ewige_bluete: 'never blooms; every other heal of the druid on the bearer restarts its duration' });

// Ewige Blüte: any other active heal of the druid keeps the blossom alive.
registerHealHook({
  flag: '',
  after(w, p, tgt, quiet) {
    if (pulsing || quiet || p.build.classDef.id !== 'druidin') return;
    for (let i = 0; i < w.zones.length; i++) {
      const z = w.zones[i];
      if (z.active && z.abilityId === LB && z.attachId === tgt.id && z.ownerId === p.actor.id && z.onEnd === null) z.life = z.dur;
    }
  },
});

// ── Rindenhaut ─────────────────────────────────────────────────────────────────
const RH = 'dr_rindenhaut';
/** Thorns buff by caster: two druids can cover the same bearer, each shield brings its own thorns. */
const BARK_BUFF: readonly string[] = [RH, `${RH}_2`];
/** thorns stat 1 × buff scale (= thornsCoeff in units of the bearer's own attack damage). */
const BARK_STATS: StatMod[] = [{ stat: 'thorns', op: 'add', value: 1 }];

/** Bearers of the running barks of one druid by player slot (entity id, 0 = none). Outlives a room change like the shield. */
class DrState {
  readonly bark = [0, 0];
}
function stateOf(p: PlayerState): DrState {
  if (p.guardState instanceof DrState) return p.guardState;
  const s = new DrState();
  p.guardState = s;
  return s;
}

/** The bark on `t` is gone (used up, expired): thorns end with it, the splintering variant bursts. */
function barkEnds(w: World, p: PlayerState, t: Actor): void {
  stateOf(p).bark[t.ownerPlayer] = 0;
  removeBuff(t, BARK_BUFF[p.index]);
  const owner = w.getAlive(p.actor.id);
  const ab = abilityOf(owner, RH);
  if (!owner || !ab) return;
  impactSfx(w, ab, t.x, t.y);
  const coeff = ab.params.splinterCoeff ?? 0;
  if (coeff <= 0) return;
  thornBlast(w, owner, ab, t.x, t.y, areaOf(owner, ab.params.splinterRadius ?? 3.5), coeff, 'shatter_nature').statuses = statusList('slow', 1, 2);
}

registerClassGuard({
  classId: 'druidin',
  reset(_w, p, room) {
    if (!room) stateOf(p).bark.fill(0); // a new run clears shields and buffs, a new room keeps them
  },
  step(w, p) {
    const bark = stateOf(p).bark;
    for (let i = 0; i < bark.length; i++) {
      if (bark[i] === 0) continue;
      const t = w.playerActor(i);
      if (!t || t.id !== bark[i]) bark[i] = 0; // the bearer left the game
      else if (!t.alive || t.downed || findShield(t, RH, p.index) < 0) barkEnds(w, p, t);
    }
  },
});

/** Ability targeting 'ally': the bearer is always one of the players. */
function bark(w: World, p: PlayerState, ab: ResolvedAbility, t: Actor, share: number): void {
  const owner = p.actor;
  const pr = ab.params;
  const st = stateOf(p);
  // broken in this very tick and cast anew: the old bark still splinters
  if (st.bark[t.ownerPlayer] === t.id && findShield(t, RH, p.index) < 0) barkEnds(w, p, t);
  const dur = pr.duration * (1 + owner.stats[S.duration]);
  const amount = (pr.shieldCoeff * owner.stats[S.weaponDamage] + pr.shieldPct * t.maxHp) * share;
  const own = keyedShield(w, owner, t, RH, amount, dur, amount * (1 + owner.stats[S.shieldPower]));
  addBuff(t, BARK_BUFF[p.index], 'Rindenhaut', 'barrier:nature', BARK_STATS, dur, 1, (pr.thornsCoeff * owner.stats[S.weaponDamage]) / Math.max(1, t.stats[S.weaponDamage]));
  w.vfx(ab.def.vfx?.impact ?? 'shield_nature', t.x, t.y, undefined, undefined, t.id);
  if (own) st.bark[t.ownerPlayer] = t.id;
}

registerAbilityScript(RH, {
  fire(c) {
    const { w, actor: a, ab, player: p } = c;
    if (!p) return;
    const t = c.target && c.target.player && c.target.team === a.team && c.target.alive ? c.target : a;
    bark(w, p, ab, t, c.scale);
    if (t !== a && c.p('selfShare') > 0) bark(w, p, ab, a, c.p('selfShare') * c.scale);
    w.vfx(ab.def.vfx?.cast ?? 'cast_nature', a.x, a.y, c.dir, 1, a.id);
  },
});

// ── Segen des Weltenbaums ──────────────────────────────────────────────────────
const REVIVE_STATS: StatMod[] = [{ stat: 'reviveSpeed', op: 'add', value: 1 }];

function weltenbaumTick(w: World, z: Zone): void {
  if (z.n0 <= 0) return;
  const n = actorsInZone(w, z, z.team, scratch);
  for (let i = 0; i < n; i++) if (scratch[i].player) addBuff(scratch[i], 'dr_weltenbaum', 'Weltenbaum', 'tree:holy', REVIVE_STATS, z.tickInterval + 0.5, 1, z.n0);
}

registerAbilityScript('dr_weltenbaum', {
  begin(c) {
    applyStatus(c.w, c.actor, UNSTOPPABLE, 1, c.ab.windup + 0.1, c.actor);
  },
  fire(c) {
    const { w, actor: a, ab } = c;
    const r = c.area(c.p('radius'));
    const n = w.queryTargets(a.x, a.y, r, a.team, scratch);
    for (let i = 0; i < n; i++) {
      const t = scratch[i];
      cleanse(w, t);
      healActor(w, a, t, t.maxHp * c.p('burstHealPct') * c.scale);
      w.vfx(ab.def.vfx?.impact ?? 'heal_nature_big', t.x, t.y, undefined, undefined, t.id);
    }
    const z = placeZone(w, a, ab, 'dr_weltenbaum_zone', a.x, a.y, c.p('radius'), c.p('duration'), 0, c.scale);
    if (z) {
      z.healPct = c.p('tickHealPct');
      z.n0 = c.p('reviveSpeedBonus');
      z.onTick = weltenbaumTick;
    }
    w.vfx(ab.def.vfx?.cast ?? 'pillar_nature_big', a.x, a.y, 0, r, a.id);
    w.emit({ t: 'shake', amount: 0.3, dur: 0.3 });
    impactSfx(w, ab, a.x, a.y);
  },
});
