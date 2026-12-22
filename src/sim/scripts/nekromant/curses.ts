/**
 * Nekromant: Todesfluch (one pooled timer per victim), Siechtum, Grabesgriff and Schwarze Ernte.
 *
 * A Todesfluch instance is a World.schedule timer: n0 = victim id, n1 = seconds left, n2 = jump generation,
 * n3 = seconds since the last infection (plague); amount = damage per tick frozen at application. Timers vanish with
 * the room, nothing leaks.
 */
import { DTYPE_INDEX, S } from '../../core/stats';
import { dealDamage, healActor } from '../../combat/damage';
import { HF, registerAbilityFlags } from '../../combat/flags';
import { registerPreDeathHook } from '../../combat/hooks';
import { applyStatus, pctHpMul, removeStatus, statusInfo } from '../../combat/status';
import { hitProps, reactAt, scheduleBlast, zoneAt, zoneDef } from '../../abilities/prims';
import { registerAbilityScript } from '../../abilities/registry';
import type { CastCtx } from '../../abilities/types';
import { actorsInZone, removeZone, zoneContains } from '../../abilities/zones';
import type { ResolvedAbility } from '../../build/ability';
import { TEAM_ENEMY, type Actor, type Delayed, type Zone } from '../../core/entities';
import type { World } from '../../core/world';
import type { PlayerState } from '../../players/player';
import { CURSE, MARK, ROOT, SHADOW, SILENCE, SLOW, SOULROT, UNSTOPPABLE, WEAKEN, gainResource, lineVfx, refundCast } from './state';

const TF = 'ne_todesfluch';
const DOT = HF.Dot | HF.NoCrit | HF.Proc | HF.NoReact | HF.NoLifesteal;
const DOT_TAGS: readonly string[] = ['dot', 'curse', 'shadow'];
const PLAGUE_TAGS: readonly string[] = ['dot', 'curse', 'poison'];
const scratch: Actor[] = [];

const todesfluch = (p: PlayerState): ResolvedAbility | null => p.build.ability(TF);
function ownerPlayer(w: World, d: Delayed): PlayerState | null {
  return d.ownerPlayer >= 0 ? w.players[d.ownerPlayer] : null;
}

/** The running Todesfluch of player `owner` on actor `id` (null = none). */
export function curseOn(w: World, owner: number, id: number): Delayed | null {
  for (let i = 0; i < w.delayed.length; i++) {
    const d = w.delayed[i];
    if (d.fn === tickCurse && d.ownerPlayer === owner && d.n0 === id) return d;
  }
  return null;
}

/** Nearest enemy around (x, y) that does not carry the owner's Todesfluch yet. */
function nearestClean(w: World, owner: number, x: number, y: number, r: number): Actor | null {
  const n = w.queryTargets(x, y, r, TEAM_ENEMY, scratch);
  let best: Actor | null = null;
  let bd = Infinity;
  for (let i = 0; i < n; i++) {
    const e = scratch[i];
    const d = (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y);
    if ((d < bd || (d === bd && best !== null && e.id < best.id)) && !curseOn(w, owner, e.id)) {
      bd = d;
      best = e;
    }
  }
  return best;
}

/** Curse one enemy for `seconds` (already scaled by statusDuration); an existing instance is refreshed. */
function layCurse(w: World, p: PlayerState, ab: ResolvedAbility, t: Actor, seconds: number, gen: number, amount: number): void {
  const a = p.actor;
  let d = curseOn(w, p.index, t.id);
  if (d) {
    if (seconds > d.n1) d.n1 = seconds;
    if (gen < d.n2) d.n2 = gen;
    d.amount = amount;
  } else {
    d = w.schedule(1, tickCurse);
    d.srcId = a.id;
    d.ownerPlayer = p.index;
    d.n0 = t.id;
    d.n1 = seconds;
    d.n2 = gen;
    d.amount = amount;
    d.dtype = ab.dtype;
  }
  // applyStatus scales with statusDuration itself
  applyStatus(w, t, CURSE, 1, seconds / (1 + a.stats[S.statusDuration]), a);
}

const curseSeconds = (p: PlayerState, ab: ResolvedAbility): number => ab.params.duration * (1 + p.actor.stats[S.statusDuration]);

function tickCurse(w: World, d: Delayed): void {
  const p = ownerPlayer(w, d);
  const t = w.getAlive(d.n0);
  const ab = p ? todesfluch(p) : null;
  if (!p || !t || !ab || t.team !== TEAM_ENEMY) return;
  // stay registered while the tick runs: a lethal tick reaches the pre-death hook, which makes the curse jump
  d.fn = tickCurse;
  d.t += 1;
  const plague = ab.flags.has('tf_plague');
  const src = w.getAlive(d.srcId);
  if (t.lastHitBy < 0) t.lastHitBy = p.index;
  dealDamage(w, src, t, d.amount, DTYPE_INDEX[d.dtype], DOT, TF, plague ? PLAGUE_TAGS : DOT_TAGS);
  if (!t.alive || d.fn !== tickCurse) return;
  d.n1 -= 1;
  d.n3 += 1;
  if (plague && p.up && d.n3 >= ab.params.spreadInterval - 1e-6 && d.n1 >= 1) {
    d.n3 = 0;
    const r = ab.params.spreadRadius + t.radius;
    let any = false;
    for (let k = 0; k < 8; k++) {
      const e = nearestClean(w, p.index, t.x, t.y, r);
      if (!e) break;
      layCurse(w, p, ab, e, d.n1, d.n2, d.amount); // the plague burns out: only the time that is left
      any = true;
    }
    if (any) w.vfx('cloud_poison_small', t.x, t.y, 0, r);
  }
  if (d.n1 < 1 - 1e-6) d.fn = null;
}

/** The victim died: x, y = corpse, n1 = jumps, n2 = generation of the new instances. */
function curseJumps(w: World, d: Delayed): void {
  const p = ownerPlayer(w, d);
  const ab = p ? todesfluch(p) : null;
  if (!p || !p.up || !ab) return;
  for (let k = 0; k < d.n1; k++) {
    const e = nearestClean(w, p.index, d.x, d.y, ab.params.jumpRange);
    if (!e) return;
    layCurse(w, p, ab, e, curseSeconds(p, ab), d.n2, d.amount);
    lineVfx(w, 'chain_shadow', d.x, d.y, e.x, e.y);
  }
}

// ── Todesurteil ───────────────────────────────────────────────────────────────

/** Verdict timer: n0 = victim, n1 = moves left. */
function verdict(w: World, d: Delayed): void {
  const p = ownerPlayer(w, d);
  const t = w.getAlive(d.n0);
  const ab = p ? todesfluch(p) : null;
  const a = p ? p.actor : null;
  if (!p || !t || !ab || !a) return;
  const low = t.hp / t.maxHp < 0.35;
  w.vfx('pillar_shadow_big', t.x, t.y);
  w.emit({ t: 'shake', amount: 0.35, dur: 0.2 });
  dealDamage(w, a.alive ? a : null, t, d.amount * ab.params.doomCoeff * (low ? 1 + ab.params.doomLowHpBonus : 1), SHADOW, ab.hf & ~HF.Aoe, TF, ab.tags);
}
/** Lay the verdict on `t`; `delay` = seconds until it is carried out. */
function pronounce(w: World, p: PlayerState, t: Actor, delay: number, moves: number, amount: number): void {
  let d: Delayed | null = null;
  for (let i = 0; i < w.delayed.length; i++) if (w.delayed[i].fn === verdict && w.delayed[i].ownerPlayer === p.index && w.delayed[i].n0 === t.id) d = w.delayed[i];
  if (!d) d = w.schedule(delay, verdict);
  d.ownerPlayer = p.index;
  d.srcId = p.actor.id;
  d.n0 = t.id;
  d.n1 = moves;
  d.amount = amount;
  applyStatus(w, t, CURSE, 1, delay, p.actor);
  applyStatus(w, t, MARK, 1, delay, p.actor);
}
/** The victim died too early: x, y = corpse, n0 = seconds left, n1 = moves left. */
function verdictMoves(w: World, d: Delayed): void {
  const p = ownerPlayer(w, d);
  const ab = p ? todesfluch(p) : null;
  if (!p || !p.up || !ab) return;
  const e = w.nearestTarget(d.x, d.y, ab.params.jumpRange, TEAM_ENEMY);
  if (!e) return;
  pronounce(w, p, e, Math.max(0.3, d.n0), d.n1, d.amount);
  lineVfx(w, 'chain_shadow', d.x, d.y, e.x, e.y);
}

registerPreDeathHook((w, victim) => {
  const n = w.delayed.length; // new timers are appended behind
  for (let i = 0; i < n; i++) {
    const d = w.delayed[i];
    if ((d.fn !== tickCurse && d.fn !== verdict) || d.n0 !== victim.id) continue;
    const p = ownerPlayer(w, d);
    const ab = p ? todesfluch(p) : null;
    const doom = d.fn === verdict;
    d.fn = null;
    if (!ab) continue;
    if (doom ? d.n1 <= 0 : ab.params.jumps <= 0 || d.n2 >= ab.params.maxJumpGeneration) continue;
    const j = w.schedule(0, doom ? verdictMoves : curseJumps);
    j.ownerPlayer = d.ownerPlayer;
    j.x = victim.x;
    j.y = victim.y;
    j.amount = d.amount;
    j.n0 = d.t;
    j.n1 = doom ? d.n1 - 1 : ab.params.jumps;
    j.n2 = d.n2 + 1;
  }
});

function curseArea(w: World, p: PlayerState, ab: ResolvedAbility, x: number, y: number, r: number, amount: number, root: number): void {
  const n = w.queryTargets(x, y, r, TEAM_ENEMY, areaList);
  for (let i = 0; i < n; i++) {
    layCurse(w, p, ab, areaList[i], curseSeconds(p, ab), 0, amount);
    if (root > 0) applyStatus(w, areaList[i], ROOT, 1, root, p.actor);
  }
}
const areaList: Actor[] = [];

/** Fluchsiegel: somebody stepped on it. */
function sigilSprings(w: World, z: Zone): void {
  const p = z.ownerPlayer >= 0 ? w.players[z.ownerPlayer] : null;
  const ab = p ? todesfluch(p) : null;
  if (!p || !ab) return;
  curseArea(w, p, ab, z.x, z.y, z.radius, z.n0, ab.params.sigilRoot);
  w.vfx('burst_shadow', z.x, z.y, 0, z.radius);
}

registerAbilityScript(TF, {
  fire(c) {
    const w = c.w;
    const a = c.actor;
    const p = c.player;
    if (!p) return;
    const amount = c.wd * c.p('tickCoeff', 0.3);
    const plague = c.flag('tf_plague');
    w.vfx(plague ? 'cast_poison' : 'cast_shadow', a.x, a.y, c.dir, undefined, a.id);
    if (c.flag('tf_doom')) {
      const t = c.target && c.target.targetable ? c.target : w.nearestTarget(c.tx, c.ty, 3, TEAM_ENEMY);
      if (!t) {
        refundCast(c);
        return;
      }
      pronounce(w, p, t, c.p('doomDelay', 4), c.p('jumps'), c.wd);
      w.vfx('burst_shadow', t.x, t.y);
      return;
    }
    if (c.flag('tf_sigil')) {
      placeSigil(c, amount);
      return;
    }
    const r = c.area(c.p('radius', 3));
    curseArea(w, p, c.ab, c.tx, c.ty, r, amount, 0);
    w.vfx(plague ? 'burst_poison' : 'burst_shadow', c.tx, c.ty, 0, r);
  },
});
registerAbilityFlags(TF, {
  tf_plague: 'poison; carriers infect their neighbours every spreadInterval instead of jumping on death',
  tf_doom: 'single target, no DoT: doomCoeff after doomDelay seconds, moves on when the victim dies early',
  tf_sigil: 'placed as a trap that curses and roots everything in its radius (sigilRoot, maxSigils)',
});

function placeSigil(c: CastCtx, amount: number): void {
  const def = zoneDef('ne_zone_fluchsiegel');
  if (!def) return;
  const w = c.w;
  let count = 0;
  let oldest: Zone | null = null;
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (!z.active || z.def !== def || z.ownerId !== c.actor.id) continue;
    count++;
    if (!oldest || z.life < oldest.life) oldest = z;
  }
  if (oldest && count >= c.p('maxSigils', 2)) removeZone(w, oldest, false);
  const z = zoneAt(c, def, c.tx, c.ty, c.p('radius', 3));
  z.n0 = amount;
  z.onTrigger = sigilSprings;
}

// ── Siechtum ──────────────────────────────────────────────────────────────────

/** Damage over time of the field: n0 = tick damage, n1 = ticks between two soul rot stacks, n2 = tick counter. */
function rotTick(w: World, z: Zone): void {
  const owner = z.ownerId ? w.getAlive(z.ownerId) : null;
  const ab = owner && owner.player ? owner.player.build.ability('ne_siechtum') : null;
  const rot = z.n2 % z.n1 === 0;
  z.n2++;
  const n = actorsInZone(w, z, TEAM_ENEMY, rotList);
  for (let i = 0; i < n; i++) {
    const t = rotList[i];
    if (!t.alive || inOlderField(w, z, t)) continue;
    dealDamage(w, owner, t, z.n0, SHADOW, DOT | HF.Zone | HF.Spell | HF.Aoe, 'ne_siechtum', DOT_TAGS);
    if (!t.alive || !owner || !ab) continue;
    applyStatus(w, t, SLOW, 1, ab.params.slowDuration, owner);
    if (rot) applyStatus(w, t, SOULROT, 1, ab.params.rotDuration, owner);
  }
}
const rotList: Actor[] = [];
/** Overlapping fields of one Nekromant do not add up: only the oldest one ticks an enemy. */
function inOlderField(w: World, z: Zone, t: Actor): boolean {
  for (let i = 0; i < w.zones.length; i++) {
    const o = w.zones[i];
    if (o === z || !o.active || o.def !== z.def || o.ownerPlayer !== z.ownerPlayer) continue;
    if ((o.life < z.life || (o.life === z.life && o.id < z.id)) && zoneContains(o, t.x, t.y, t.radius)) return true;
  }
  return false;
}
registerAbilityScript('ne_siechtum', {
  fire(c) {
    const def = zoneDef('ne_zone_siechtum');
    if (!def) return;
    const z = zoneAt(c, def, c.tx, c.ty, c.p('radius', 4), c.p('duration', 8));
    z.tickInterval = Math.max(0.1, c.p('tickInterval', 0.5));
    z.n0 = c.wd * c.p('tickCoeff', 0.22);
    z.n1 = Math.max(1, Math.round(c.p('rotInterval', 1) / z.tickInterval));
    z.onTick = rotTick;
    c.w.vfx('cast_shadow', c.actor.x, c.actor.y, c.dir, undefined, c.actor.id);
    c.w.vfx('burst_shadow', c.tx, c.ty, 0, z.radius);
  },
});

// ── Grabesgriff ───────────────────────────────────────────────────────────────

function handsGrab(w: World, d: Delayed): void {
  const a = w.getAlive(d.srcId);
  const ab = a && a.player ? a.player.build.ability('ne_grabesgriff') : null;
  if (!a || !ab) return;
  const n = w.queryTargets(d.x, d.y, d.radius, TEAM_ENEMY, scratch);
  const silence = ab.flags.has('gg_silence');
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    applyStatus(w, t, ROOT, 1, ab.params.rootDuration, a);
    applyStatus(w, t, WEAKEN, 1, ab.params.weakenDuration, a);
    if (silence) applyStatus(w, t, SILENCE, 1, ab.params.silenceDuration, a);
  }
}
registerAbilityScript('ne_grabesgriff', {
  fire(c) {
    const delay = c.p('delay', 0.4);
    const r = c.p('radius', 3.5);
    const d = scheduleBlast(c, delay, c.tx, c.ty, c.area(r), c.p('coeff', 1.2), 'ground_crack_shadow');
    d.ref = handsGrab;
    const def = zoneDef('ne_zone_grabesgriff');
    if (def) zoneAt(c, def, c.tx, c.ty, r, delay + c.p('rootDuration', 2));
    c.w.vfx('cast_shadow', c.actor.x, c.actor.y, c.dir, undefined, c.actor.id);
  },
});
registerAbilityFlags('ne_grabesgriff', { gg_silence: 'the hands also silence for silenceDuration seconds' });

// ── Schwarze Ernte ────────────────────────────────────────────────────────────

function countDebuffs(t: Actor): number {
  let m = t.debuffMask;
  let n = 0;
  while (m !== 0) {
    m &= m - 1;
    n++;
  }
  return n;
}

/** Remaining damage (base amount) of the owner's DoTs on `t`; the harvested DoTs are removed. */
function harvestDots(w: World, p: PlayerState, t: Actor): number {
  let sum = 0;
  let m = t.debuffMask;
  while (m !== 0) {
    const low = m & -m;
    const i = 31 - Math.clz32(low);
    m ^= low;
    const info = statusInfo(i);
    const s = t.st[i];
    if (!info || !info.ticks || s.srcPlayer !== p.index) continue;
    const step = info.def.tickInterval as number;
    const ticks = s.t >= s.tickT ? 1 + Math.floor((s.t - s.tickT) / step) : 0;
    const pct = (info.def.tickPctMaxHp ?? 0) * t.maxHp * pctHpMul(t);
    sum += ticks * ((info.def.tickCoeff ?? 0) * s.snap + pct) * s.stacks;
    removeStatus(w, t, i, false);
  }
  const d = curseOn(w, p.index, t.id);
  if (d) {
    sum += Math.floor(d.n1 + 1e-6) * d.amount;
    d.fn = null;
  }
  return sum;
}

const reapList: Actor[] = [];
registerAbilityScript('ne_schwarze_ernte', {
  begin(c) {
    const a = c.actor;
    applyStatus(c.w, a, UNSTOPPABLE, 1, c.ab.windup + 0.1, a);
    c.w.telegraph({ k: 'circle', r: c.area(c.p('radius', 9)) }, a.x, a.y, 0, c.ab.windup, false, a.id, 'soul');
  },
  fire(c) {
    const w = c.w;
    const a = c.actor;
    const p = c.player;
    if (!p) return;
    const r = c.area(c.p('radius', 9));
    const hf = c.ab.hf | HF.Aoe;
    const n = w.queryTargets(a.x, a.y, r, TEAM_ENEMY, reapList);
    let reaped = 0;
    for (let i = 0; i < n; i++) {
      const t = reapList[i];
      if (!t.alive) continue;
      const k = Math.min(countDebuffs(t), c.p('maxDebuffs', 5));
      const rest = harvestDots(w, p, t) * c.p('dotBurstPct', 1);
      dealDamage(w, a, t, c.wd * c.p('coeff', 4) * (1 + k * c.p('perDebuffPct', 0.2)), SHADOW, hf, c.ab.id, c.ab.tags);
      if (t.alive && rest > 0) dealDamage(w, a, t, rest, SHADOW, DOT | HF.Ultimate, c.ab.id, DOT_TAGS);
      if (t.alive && !t.boss && !t.miniboss && t.hp / t.maxHp < c.p('executePct', 0.15)) {
        dealDamage(w, a, t, t.hp + t.shield + 1, SHADOW, HF.True | HF.NoScale | HF.NoCrit | HF.Proc | HF.NoReact | HF.NoLifesteal | HF.Unavoidable, c.ab.id, c.ab.tags);
        w.vfx('pillar_shadow_small', t.x, t.y);
      }
      w.vfx('hit_soul', t.x, t.y);
      if (!t.alive) reaped++;
    }
    hitProps(c, a.x, a.y, r, c.p('coeff', 4));
    reactAt(c, a.x, a.y, r);
    w.vfx('slash_shadow_big', a.x, a.y, c.dir, r, a.id);
    w.vfx('nova_shadow_big', a.x, a.y, 0, r);
    w.emit({ t: 'shake', amount: 0.6, dur: 0.4 });
    reaped = Math.min(reaped, c.p('maxHarvest', 10));
    if (reaped === 0) return;
    healActor(w, a, a, a.maxHp * c.p('harvestHealPct', 0.03) * reaped);
    gainResource(p, c.p('harvestResource', 10) * reaped);
    w.vfx('heal_soul', a.x, a.y, undefined, undefined, a.id);
  },
});
