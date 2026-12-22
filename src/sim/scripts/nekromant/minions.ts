/**
 * Nekromant minions: variant SummonDefs of the abilities, behaviour hooks of the five units (focus target, partner
 * guard, spirits, golem pulse, march into the next room) and the effect scripts that command them.
 */
import { DB } from '../../../data/registry';
import type { StatId, StatMod, StatOp, SummonDef } from '../../../data/types';
import { NE_TUNING } from '../../../data/content/classes/nekromant/defs';
import { registerSummonHooks, spawnSummon, type SummonHooks } from '../../abilities/summons';
import { spawnProjectile } from '../../abilities/projectiles';
import type { ResolvedAbility } from '../../build/ability';
import { addBuff, removeBuff } from '../../combat/buffs';
import { registerEffectScript, type EffectCtx } from '../../combat/effects';
import { HF, hitFlagsOf } from '../../combat/flags';
import { dealDamage } from '../../combat/damage';
import { applyStatus, refreshStats } from '../../combat/status';
import { TE, fireTaggedTriggers } from '../../combat/triggers';
import { TEAM_ENEMY, type Actor } from '../../core/entities';
import { DTYPE_INDEX, S } from '../../core/stats';
import type { World } from '../../core/world';
import { tauntEnemy } from '../../enemies/ai';
import type { PlayerState } from '../../players/player';
import { CURSE, CarryEntry, SOULROT, gainResource, hasTag, isOwnMinion, neState, ownerOf } from './state';

type Args = Record<string, number | string | boolean>;
const num = (args: Args, key: string, dflt: number): number => (typeof args[key] === 'number' ? (args[key] as number) : dflt);
const str = (args: Args, key: string, dflt: string): string => (typeof args[key] === 'string' ? (args[key] as string) : dflt);
const scratch: Actor[] = [];

export const WARRIOR = 'summon_skelettkrieger';
export const MAGE = 'summon_skelettmagier';
export const GOLEM = 'summon_knochengolem';
export const SPIRIT = 'summon_geist';
export const RUNNER = 'summon_knochenlaeufer';

// ── variant definitions ───────────────────────────────────────────────────────

/** Actor.extra of a minion (snapshot `extra`): lets the renderer dress the variants. */
export const MINION_LOOK = { archer: 1, soulbound: 2, elite: 4 } as const;

const variants = new WeakMap<ResolvedAbility, SummonDef>();
/** SummonDef used by one resolved ability (same id as the registered def, numbers and AI of the active variant). */
export function minionDef(ab: ResolvedAbility, build: (ab: ResolvedAbility) => SummonDef): SummonDef {
  let d = variants.get(ab);
  if (!d) {
    d = build(ab);
    variants.set(ab, d);
  }
  return d;
}

/**
 * Units of the same kind that were raised under another version of the ability (a run boon recompiled the build) take
 * on the current one, so that they keep sharing one pool.
 */
export function adoptVariant(w: World, owner: Actor, def: SummonDef): void {
  for (let i = 0; i < w.actors.length; i++) {
    const m = w.actors[i];
    if (!isOwnMinion(m, owner) || m.extraSummon || m.summonDef === def || m.summonDef?.id !== def.id) continue;
    m.summonDef = def;
    m.dmgCoeffMul = 1;
  }
}

export function warriorDef(ab: ResolvedAbility): SummonDef {
  const p = ab.params;
  const elite = ab.flags.has('sk_elite');
  if (ab.flags.has('sk_kamikaze')) {
    const base = DB.summons.get(RUNNER);
    const mul = elite ? 1.3 : 1;
    return { ...base, scale: (base.scale ?? 1) * mul, hpPct: base.hpPct * p.hpMul, damageCoeff: p.explodeCoeff * p.dmgMul, attack: { ...base.attack, radius: p.explodeRadius * mul } };
  }
  const base = DB.summons.get(WARRIOR);
  const def: SummonDef = { ...base, hpPct: base.hpPct * p.hpMul, damageCoeff: base.damageCoeff * p.dmgMul, attack: { ...base.attack } };
  if (elite) {
    def.name = 'Grabwächter';
    def.scale = (base.scale ?? 1) * 1.3;
    def.radius = base.radius * 1.3;
  }
  if (ab.flags.has('sk_soulbound')) {
    def.attack.dtype = 'soul';
    def.tags = [...base.tags, 'spirit', 'soul'];
  }
  if (ab.flags.has('sk_archers')) {
    def.ai = 'ranged';
    def.attack.range = p.archerRange;
    def.attack.cooldown = 1.05;
    def.attack.windup = 0.35;
    def.attack.proj = elite ? 'ne_proj_grabpfeil' : 'ne_proj_knochenpfeil';
  } else if (elite) def.attack.radius = p.cleaveRadius;
  return def;
}

export function mageDef(ab: ResolvedAbility): SummonDef {
  const base = DB.summons.get(MAGE);
  const p = ab.params;
  const def: SummonDef = { ...base, hpPct: base.hpPct * p.hpMul, damageCoeff: base.damageCoeff * p.dmgMul, attack: { ...base.attack } };
  if (ab.flags.has('sm_curse_bolts')) def.attack.proj = 'ne_proj_fluchbolzen';
  return def;
}

export function golemDef(ab: ResolvedAbility): SummonDef {
  const base = DB.summons.get(GOLEM);
  return { ...base, hpPct: base.hpPct * ab.params.hpMul, damageCoeff: base.damageCoeff * ab.params.dmgMul };
}

/** Army spirits; with `ga_explode_end` they detonate when they fade (SummonDef.onDeath runs on expiry). */
export function armyDef(ab: ResolvedAbility): SummonDef {
  const base = DB.summons.get(SPIRIT);
  const p = ab.params;
  const def: SummonDef = { ...base, damageCoeff: base.damageCoeff * p.dmgMul };
  if (ab.flags.has('ga_explode_end')) {
    def.onDeath = [{ op: 'damage', coeff: p.endCoeff, dtype: 'soul', target: 'aoeSelf', radius: p.endRadius, tags: ['explosive', 'soul', 'aoe', 'summon'] }, { op: 'vfx', fx: 'explosion_soul_small', at: 'self', scale: p.endRadius }];
  }
  return def;
}

// ── marching into the next room ───────────────────────────────────────────────
// World.setLayout releases every summon without ending it, so the entries of living units survive the room change.

function carryAdd(a: Actor, list: CarryEntry[]): void {
  let i = 0;
  while (i < list.length && list[i].id !== 0) i++;
  if (i === list.length) list.push(new CarryEntry());
  const e = list[i];
  e.id = a.id;
  e.def = a.summonDef;
  e.dmgMul = a.dmgCoeffMul;
  e.extra = a.extraSummon;
  a.s3 = i + 1;
}
function carryUpdate(w: World, a: Actor): void {
  const p = ownerOf(w, a);
  if (!p || a.s3 === 0) return;
  const e = neState(p).carry[a.s3 - 1];
  if (!e || e.id !== a.id) return;
  e.life = a.life;
  e.maxHp = a.maxHp;
  e.hpFrac = a.hp / a.maxHp;
}
function carryDrop(w: World, a: Actor): void {
  const p = ownerOf(w, a);
  if (!p || a.s3 === 0) return;
  const e = neState(p).carry[a.s3 - 1];
  if (e && e.id === a.id) e.id = 0;
}

/** Leichenexplosion blew `m` up: remember what gets up again. Returns the number of the entry. */
export function noteRising(w: World, p: PlayerState, m: Actor, life: number, hpFrac: number): number {
  const st = neState(p);
  let i = 0;
  while (i < st.rising.length && st.rising[i].id !== 0) i++;
  if (i === st.rising.length) st.rising.push(new CarryEntry());
  const e = st.rising[i];
  e.id = ++st.riseSeq;
  e.def = m.summonDef;
  e.life = life;
  e.hpFrac = hpFrac;
  e.dmgMul = m.dmgCoeffMul;
  e.extra = m.extraSummon;
  e.room = w.roomSerial;
  return e.id;
}
/** A blown up minion gets up again — unless its place in the pool is taken by now. No onSummon. */
export function rise(w: World, p: PlayerState, e: CarryEntry, x: number, y: number): void {
  const a = p.actor;
  const def = e.def;
  if (!def) return;
  let have = 0;
  for (let i = 0; i < w.actors.length; i++) {
    const m = w.actors[i];
    if (isOwnMinion(m, a) && m.summonDef?.id === def.id && m.extraSummon === e.extra) have++;
  }
  const ab = p.build.ability(def.id === MAGE ? 'ne_skelettmagier' : 'ne_skelettbeschwoerung');
  const cap = e.extra || !ab ? def.cap : Math.max(1, ab.params.cap + Math.round(a.stats[S.minionCount]));
  if (have >= cap) return;
  const m = spawnSummon(w, def, a, x, y, 1, e.extra, 0, 0, 99);
  m.life = e.life;
  m.dmgCoeffMul = e.dmgMul;
  if (m.statsDirty) refreshStats(m);
  m.hp = Math.max(1, m.maxHp * e.hpFrac);
  w.vfx('spawn_shadow', m.x, m.y, undefined, undefined, m.id);
}

const marching: CarryEntry[] = [];
registerEffectScript('ne_undead_march', (c: EffectCtx) => {
  const w = c.w;
  const a = c.src;
  const p = a ? a.player : null;
  if (!a || !p) return;
  const list = neState(p).carry;
  let n = 0;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (e.id === 0) continue;
    const unit = w.getActor(e.id);
    if (unit && isOwnMinion(unit, a) && unit.summonDef === e.def) continue; // still here: no room change happened
    if (w.rules.combat && e.def && e.life > 1) {
      let m = marching[n];
      if (!m) marching.push((m = new CarryEntry()));
      m.def = e.def;
      m.life = e.life;
      m.maxHp = e.maxHp;
      m.hpFrac = e.hpFrac;
      m.dmgMul = e.dmgMul;
      m.extra = e.extra;
      n++;
    }
    e.id = 0;
  }
  for (let i = 0; i < n; i++) {
    const m = marching[i];
    const ang = a.facing + Math.PI + ((i + 0.5) / n - 0.5) * 2.6;
    const u = spawnSummon(w, m.def as SummonDef, a, a.x + Math.cos(ang) * 1.6, a.y + Math.sin(ang) * 1.6, 1, m.extra, 0, 0, 99);
    u.life = m.life;
    u.dmgCoeffMul = m.dmgMul;
    u.base.add[S.maxHp] = m.maxHp;
    refreshStats(u);
    u.hp = Math.max(1, u.maxHp * m.hpFrac);
  }
  // blown up in the last room and not back on their feet yet: they get up here
  const rising = neState(p).rising;
  for (let i = 0; i < rising.length; i++) {
    const e = rising[i];
    if (e.id === 0 || e.room === w.roomSerial) continue;
    e.id = 0;
    if (!w.rules.combat) continue;
    const ang = a.facing + Math.PI + (i % 2 === 0 ? 0.5 : -0.5) * (1 + (i >> 1));
    rise(w, p, e, a.x + Math.cos(ang) * 2.2, a.y + Math.sin(ang) * 2.2);
  }
});

// ── behaviour hooks ───────────────────────────────────────────────────────────

/** Partner guard (Knochenwache): s0 = guarding until (sim time), s1 = next taunt. */
const guarding = (w: World, a: Actor): Actor | null => {
  if (a.s0 <= w.time || a.ownerPlayer < 0) return null;
  const o = w.partnerOf(a.ownerPlayer);
  return o && o.up ? o.actor : null;
};
const guardAnchor = (w: World, a: Actor, owner: Actor): Actor => guarding(w, a) ?? owner;

function commandedTarget(w: World, a: Actor): Actor | null | undefined {
  const ward = guarding(w, a);
  if (ward) return w.nearestTarget(ward.x, ward.y, 4 + ward.radius, TEAM_ENEMY);
  const p = ownerOf(w, a);
  if (!p) return undefined;
  const st = neState(p);
  // the sim clock restarts with every scene: an order from the last one is void
  if (st.focusUntil <= w.time || st.focusUntil > w.time + 60) return undefined;
  const t = w.getAlive(st.focusId);
  return t && t.targetable && t.team === TEAM_ENEMY ? t : undefined;
}

/** Resource per hit: seelengebundene skeletons (hitResource) and Hungrige Geister for everything tagged 'spirit'. */
function spiritHit(w: World, a: Actor, amount: number): void {
  if (!(amount > 0) || !hasTag(a, 'spirit')) return;
  const p = ownerOf(w, a);
  if (!p || !p.up) return;
  if (a.summonDef?.id === WARRIOR && !a.extraSummon) gainResource(p, p.build.ability('ne_skelettbeschwoerung')?.params.hitResource ?? 0);
  if (!p.build.hasFlag('ne_ghost_hits_grant_resource')) return;
  const st = neState(p);
  const sec = Math.floor(w.time);
  if (st.ghostWindow !== sec) {
    st.ghostWindow = sec;
    st.ghostGained = 0;
  }
  if (st.ghostGained >= NE_TUNING.ghostHitCapPerSec) return;
  st.ghostGained += NE_TUNING.ghostHitResource;
  gainResource(p, NE_TUNING.ghostHitResource);
}

/** A spirit fades: that is the end the spirit talents wait for (other onMinionDeath triggers stay silent, SIM_GUIDE T12). */
function spiritFades(w: World, a: Actor): void {
  const p = ownerOf(w, a);
  if (p && a.summonDef && hasTag(a, 'spirit')) fireTaggedTriggers(w, p, TE.onMinionDeath, 'spirit', a, a.summonDef.tags);
}

const undeadSpawn = (w: World, a: Actor): void => {
  const p = ownerOf(w, a);
  if (!p) return;
  carryAdd(a, neState(p).carry);
  carryUpdate(w, a);
};
const undeadTick = (w: World, a: Actor): void => {
  if (((w.tick + a.id) & 3) === 0) carryUpdate(w, a);
};

const warrior: SummonHooks = {
  live: true,
  onSpawn(w, a) {
    undeadSpawn(w, a);
    const d = a.summonDef as SummonDef;
    a.extra = (d.ai === 'ranged' ? MINION_LOOK.archer : 0) | (hasTag(a, 'spirit') ? MINION_LOOK.soulbound : 0) | (d.name === 'Grabwächter' ? MINION_LOOK.elite : 0);
    if (d.ai === 'melee') a.taunt = NE_TUNING.warriorTaunt;
    if (d.attack.radius) a.areaVfx = `slash_${d.attack.dtype}`;
  },
  tick: undeadTick,
  pickTarget: commandedTarget,
  anchor: guardAnchor,
  onHit(w, a, _t, amount) {
    spiritHit(w, a, amount);
  },
  onExpire: spiritFades,
  onEnd: carryDrop,
};
registerSummonHooks(WARRIOR, warrior);

registerSummonHooks(MAGE, {
  live: true,
  onSpawn: undeadSpawn,
  tick: undeadTick,
  pickTarget: commandedTarget,
  anchor: guardAnchor,
  onHit(w, a, t) {
    // Magierzirkel rank 2: the curse counts as cast by the owner
    const p = ownerOf(w, a);
    const ab = p ? p.build.ability('ne_skelettmagier') : null;
    if (p && ab && ab.flags.has('sm_curse_bolts') && t.alive) applyStatus(w, t, CURSE, 1, ab.params.curseDuration, p.actor);
  },
  onEnd: carryDrop,
});

const GOLEM_GUARD: StatMod[] = [{ stat: 'damageTaken', op: 'more', value: -NE_TUNING.golemGuard }];
registerSummonHooks(GOLEM, {
  live: true,
  onSpawn(w, a) {
    undeadSpawn(w, a);
    const p = ownerOf(w, a);
    a.s2 = p?.build.ability('ne_knochengolem')?.params.pulseInterval ?? 0;
  },
  tick(w, a, _owner, dt) {
    undeadTick(w, a);
    const p = ownerOf(w, a);
    const ab = p ? p.build.ability('ne_knochengolem') : null;
    if (!ab || !ab.flags.has('kg_taunt_pulse')) return;
    a.s2 -= dt;
    if (a.s2 > 0) return;
    a.s2 += Math.max(1, ab.params.pulseInterval);
    const r = ab.params.pulseRadius;
    const n = w.queryTargets(a.x, a.y, r, TEAM_ENEMY, scratch);
    for (let i = 0; i < n; i++) tauntEnemy(w, scratch[i], a, NE_TUNING.golemTaunt);
    addBuff(a, 'ne_golem_haerte', '', '', GOLEM_GUARD, NE_TUNING.golemTaunt, 1);
    w.vfx('nova_physical', a.x, a.y, 0, r, a.id);
  },
  pickTarget: commandedTarget,
  onEnd: carryDrop,
});

registerSummonHooks(SPIRIT, {
  live: true,
  onSpawn(_w, a) {
    a.targetable = false; // cannot be attacked; ends with its lifetime
    a.flying = true;
    a.kbFactor = 0; // blocks nobody
  },
  pickTarget(w, a) {
    const cmd = commandedTarget(w, a);
    if (cmd !== undefined) return cmd;
    const t = a.s1 > 0 ? w.getAlive(a.s1) : null;
    return t && t.targetable ? t : undefined;
  },
  onHit(w, a, t, amount) {
    spiritHit(w, a, amount);
    // after every third hit (s2) the spirit flits to another victim (s1), preferring rotting souls
    if (++a.s2 < 3) return;
    a.s2 = 0;
    a.s1 = 0;
    const n = w.queryTargets(a.x, a.y, 10, TEAM_ENEMY, scratch);
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      const e = scratch[i];
      if (e === t) continue;
      const d = Math.hypot(e.x - a.x, e.y - a.y) + ((e.statusMask & (1 << SOULROT)) !== 0 ? 0 : 6);
      if (d < best || (d === best && e.id < a.s1)) {
        best = d;
        a.s1 = e.id;
      }
    }
  },
  onExpire: spiritFades,
});

registerSummonHooks(RUNNER, {
  live: true,
  onExpire(w, a, owner) {
    // Opferbrut: runners that found nobody still blow up when their time is over
    const d = a.summonDef as SummonDef;
    const r = d.attack.radius ?? 2.5;
    const n = w.queryTargets(a.x, a.y, r, TEAM_ENEMY, scratch);
    const amount = a.stats[S.weaponDamage] * d.damageCoeff * a.dmgCoeffMul;
    for (let i = 0; i < n; i++) dealDamage(w, a, scratch[i], amount, DTYPE_INDEX[d.attack.dtype], hitFlagsOf(d.tags) | HF.Aoe | HF.Proc, d.id, d.tags);
    w.vfx('explosion_physical', a.x, a.y, 0, r);
    void owner;
  },
});

// ── effect scripts (talents) ──────────────────────────────────────────────────

const statCache = new WeakMap<Args, StatMod[]>();
function statsFor(args: Args, build: (args: Args) => StatMod[]): StatMod[] {
  let s = statCache.get(args);
  if (!s) {
    s = build(args);
    statCache.set(args, s);
  }
  return s;
}

// Knochenbund / Seelenchor: args buff, name, icon, stat, op, perMinion, max, tag?
const perMinionStats = (args: Args): StatMod[] => [{ stat: str(args, 'stat', 'power') as StatId, op: str(args, 'op', 'add') as StatOp, value: num(args, 'perMinion', 0) }];
registerEffectScript('ne_per_minion_buff', (c, args) => {
  const a = c.src;
  if (!a) return;
  const tag = str(args, 'tag', '');
  const max = num(args, 'max', 5);
  let n = 0;
  for (let i = 0; i < c.w.actors.length && n < max; i++) {
    const m = c.w.actors[i];
    if (isOwnMinion(m, a) && (tag === '' || hasTag(m, tag))) n++;
  }
  const id = str(args, 'buff', 'ne_per_minion');
  if (n === 0) {
    removeBuff(a, id);
    return;
  }
  const b = addBuff(a, id, str(args, 'name', ''), str(args, 'icon', 'skeleton:bone'), statsFor(args, perMinionStats), 1.5, max);
  if (b.stacks !== n) {
    b.stacks = n;
    a.statsDirty = true;
  }
});

// Angriffsbefehl: args haste, duration
const hasteStats = (args: Args): StatMod[] => [{ stat: 'attackSpeed', op: 'add', value: num(args, 'haste', 0.2) }];
registerEffectScript('ne_minion_command', (c, args) => {
  const a = c.src;
  const p = a ? a.player : null;
  if (!a || !p || !c.tgt || !c.tgt.alive) return;
  const st = neState(p);
  const dur = num(args, 'duration', 3);
  st.focusId = c.tgt.id;
  st.focusUntil = c.w.time + dur;
  for (let i = 0; i < c.w.actors.length; i++) {
    const m = c.w.actors[i];
    if (isOwnMinion(m, a) && m.summonDef?.id !== RUNNER) addBuff(m, 'nesk_angriffsbefehl', '', '', statsFor(args, hasteStats), dur, 1);
  }
});

// Totentanz: args haste, dmg, duration
const frenzyStats = (args: Args): StatMod[] => [
  { stat: 'attackSpeed', op: 'add', value: num(args, 'haste', 0.4) },
  { stat: 'power', op: 'more', value: num(args, 'dmg', 0.25) },
];
registerEffectScript('ne_minion_frenzy', (c, args) => {
  const a = c.src;
  if (!a) return;
  for (let i = 0; i < c.w.actors.length; i++) {
    const m = c.w.actors[i];
    if (!isOwnMinion(m, a)) continue;
    addBuff(m, 'nesk_totentanz', '', '', statsFor(args, frenzyStats), num(args, 'duration', 6), 1);
    c.w.vfx('aura_blood', m.x, m.y, undefined, undefined, m.id);
  }
});

// Knochenwache: args guards, taunt. Runs every 2 s; a guard is released when the script stops renewing it (3 s).
const GUARD_TAUNT_ICD = 4;
registerEffectScript('ne_guard_partner', (c, args) => {
  const w = c.w;
  const a = c.src;
  const o = a && a.ownerPlayer >= 0 ? w.partnerOf(a.ownerPlayer) : null;
  if (!a || !o || !o.up) return;
  const ward = o.actor;
  let missing = Math.round(num(args, 'guards', 1));
  for (let pass = 0; pass < 2 && missing > 0; pass++) {
    // pass 0: renew the guards on duty, pass 1: appoint the skeletons nearest to the partner
    for (;;) {
      let best: Actor | null = null;
      let bd = Infinity;
      for (let i = 0; i < w.actors.length; i++) {
        const m = w.actors[i];
        if (!isOwnMinion(m, a) || !hasTag(m, 'skeleton') || hasTag(m, 'golem') || m.summonDef?.id === RUNNER) continue;
        const onDuty = m.s0 > w.time;
        if (m.s0 >= w.time + 3 || onDuty !== (pass === 0)) continue;
        const d = (m.x - ward.x) * (m.x - ward.x) + (m.y - ward.y) * (m.y - ward.y);
        if (d < bd) {
          bd = d;
          best = m;
        }
      }
      if (!best || missing <= 0) break;
      missing--;
      best.s0 = w.time + 3;
      if (w.time < best.s1) continue;
      let taunted = 0;
      const n = w.queryTargets(ward.x, ward.y, 6, TEAM_ENEMY, scratch);
      for (let i = 0; i < n; i++) if (scratch[i].ai && scratch[i].ai?.targetId === ward.id && tauntEnemy(w, scratch[i], best, num(args, 'taunt', 2))) taunted++;
      if (taunted > 0) {
        best.s1 = w.time + GUARD_TAUNT_ICD;
        w.vfx('nova_physical_small', best.x, best.y, 0, 2, best.id);
      }
    }
  }
});

// Knochensturm: args proj, count, coeff. The shards fly from the fallen minion, not from the Nekromant.
const STORM_TAGS: readonly string[] = ['projectile', 'explosive', 'summon'];
registerEffectScript('ne_bone_storm', (c, args) => {
  const a = c.src;
  const def = DB.projectiles.find(str(args, 'proj', ''));
  if (!a || !def) return;
  const x = c.tgt ? c.tgt.x : c.x;
  const y = c.tgt ? c.tgt.y : c.y;
  const count = Math.max(1, Math.round(num(args, 'count', 8)));
  for (let i = 0; i < count; i++) {
    const p = spawnProjectile(c.w, def, a, x, y, (i / count) * Math.PI * 2, num(args, 'coeff', 0.4) * c.wd * c.scale, 'physical');
    p.hf = c.hf | HF.Proc | HF.Ranged;
    p.abilityId = c.abilityId;
    p.tags = STORM_TAGS;
  }
  c.w.vfx('burst_physical', x, y);
});
