/**
 * Library of reusable ability scripts. Most abilities are parameterisations: pick a factory, tune numbers in
 * AbilityDef.params (talents modify them through AbilityMods), optionally add an `after` hook for extras.
 *
 * The factories are also registered under generic script names so that pure-data abilities can use them via
 * `AbilityDef.script`: 'melee_arc', 'thrust', 'whirl', 'projectile', 'fan', 'nova', 'ground_aoe', 'beam',
 * 'dash', 'blink', 'leap_slam', 'zone', 'trap', 'summon', 'self_buff', 'ally_heal', 'chain', 'pull'
 * ('projectile_fan' is an alias of 'projectile').
 * Pure-data projectile / zone / summon abilities look up their ProjectileDef / ZoneDef / SummonDef by id
 * convention: `<abilityId>_proj` / `<abilityId>_zone` / `<abilityId>_summon` first, then the ability's own id
 * (see `conventionId`). Anything else needs a registered script with PrimOpts.
 *
 * Ability params override def numbers (binding): zone `radius`, `duration`, `tickInterval`, `tickCoeff` | `coeff`
 * (damage ticks), `healPct` / `healCoeff` (heal ticks); summon `count`, `duration`, `hpPct`, `damageCoeff`, `cap`;
 * projectile flight distance = ability range (see prims.shoot).
 *
 * Param conventions (all optional unless stated):
 *   coeff (coeff2 / coeff3 for combo steps 2 / 3), radius, arc (degrees, arc3 for step 3), width, lunge,
 *   count, spreadDeg, delay, channel (seconds), tick (seconds), distance, duration, iframes, leapTime,
 *   tickCoeff, chains, chainRange, falloff, pull, healCoeff, healPct, shieldPct, shieldDur, alsoSelf, hold,
 *   costPerSec — plus everything listed in prims.ts and build/ability.ts (st_*, self_*, ally_*).
 */
import { DB } from '../../data/registry';
import type { EffectOp } from '../../data/types';
import { STATUS_IDS } from '../../shared/ids';
import { inCone, turnTowards } from '../../shared/math';
import { addShield, healActor } from '../combat/damage';
import { runEffects } from '../combat/effects';
import { HF } from '../combat/flags';
import { applyStatus } from '../combat/status';
import { moveActor, pullTowards, sweepFree, teleportActor } from '../core/collision';
import type { Actor, Delayed } from '../core/entities';
import { S } from '../core/stats';
import { World } from '../core/world';
import { removeZone, spawnZone } from './zones';
import { applySelfStatuses, applyZoneParams, blastNow, hit, hitOptExtra, hitArc, hitCircle, hitLine, projDef, rayLength, scheduleBlast, shoot, zoneAt, zoneDef } from './prims';
import { registerAbilityScript } from './registry';
import { standGap } from './magnet';
import { notifySummoned, spawnSummon } from './summons';
import { pickEnemy } from './targeting';
import type { AbilityScript, CastCtx, CastState } from './types';
import { aimLobbed } from './projectiles';

export interface PrimOpts {
  /** ProjectileDef id (default: the ability id). */
  proj?: string;
  /** ZoneDef id (default: the ability id). */
  zone?: string;
  /** SummonDef id (default: the ability id). */
  summon?: string;
  /** Extra effects executed with the caster as source after the primitive fired. */
  ops?: EffectOp[];
  /** Hook after the primitive's fire logic. */
  after?: (c: CastCtx) => void;
}

const scratch: Actor[] = [];
const DEG = Math.PI / 180;

const conventionCache = new Map<string, string>();
/**
 * Def id of a pure-data ability by convention: `<abilityId>_<suffix>` if such a def exists, else the ability id.
 * `kind` selects the registry.
 */
export function conventionId(abilityId: string, kind: 'proj' | 'zone' | 'summon'): string {
  const key = `${kind}:${abilityId}`;
  let id = conventionCache.get(key);
  if (id === undefined) {
    const suffixed = `${abilityId}_${kind}`;
    const reg = kind === 'proj' ? DB.projectiles : kind === 'zone' ? DB.zones : DB.summons;
    id = reg.has(suffixed) ? suffixed : abilityId;
    // only cache hits: content may still be registering while the first casts of a test run
    if (reg.has(id)) conventionCache.set(key, id);
  }
  return id;
}

function finish(c: CastCtx, o: PrimOpts | undefined): void {
  if (!o) return;
  if (o.ops) runEffects(c.w, o.ops, c.actor, c.target, c.tx, c.ty, c.scale, c.ab.hf | HF.Proc, c.ab.id);
  if (o.after) o.after(c);
}

/** Is the current basic attack the last hit of its combo (params comboHits, default 3)? */
export function isFinisher(c: CastCtx): boolean {
  return c.ab.def.slot === 'basic' && c.step >= Math.max(1, Math.round(c.p('comboHits', 3))) - 1;
}

/**
 * Coefficient for the current combo step: coeff, coeff2, coeff3 — or `finisherCoeff` for the last hit of the
 * combo when the ability uses the comboHits / finisher* naming.
 */
export function stepCoeff(c: CastCtx): number {
  const base = c.p('coeff', 1);
  const fin = c.ab.params.finisherCoeff;
  if (fin !== undefined && isFinisher(c)) return fin;
  if (c.step === 1) return c.p('coeff2', base);
  if (c.step === 2) return c.p('coeff3', base);
  return base;
}

/** Step `lunge` metres towards the aim direction before a melee hit; stops at contact with the target. */
export function lunge(c: CastCtx): void {
  let d = c.p('lunge');
  if (d <= 0) return;
  const a = c.actor;
  const t = c.target;
  // the target magnet already brought the player into position during the windup (abilities/magnet)
  const glided = c.cast !== null && c.cast.glided;
  if (glided) {
    if (!t) return;
    const rest = (c.cast as CastState).glideRest;
    if (d > rest) d = rest;
    if (d <= 0) return;
  }
  if (t && t.alive) {
    const gap = Math.sqrt((t.x - a.x) * (t.x - a.x) + (t.y - a.y) * (t.y - a.y)) - a.radius - t.radius - (glided ? standGap(c.ab) : 0);
    if (gap < d) d = gap > 0 ? gap : 0;
  }
  if (d > 0) moveActor(c.w, a, Math.cos(c.dir) * d, Math.sin(c.dir) * d);
}

function castVfx(c: CastCtx, dflt: string, x: number, y: number, scale?: number): void {
  c.w.vfx(c.ab.def.vfx?.cast ?? dflt, x, y, c.dir, scale, c.actor.id);
}

const BLEED = STATUS_IDS.indexOf('bleed');
const arcHits: Actor[] = [];
/**
 * Melee swing in a cone in front of the caster.
 * Params: coeff / coeff2 / coeff3 (or finisherCoeff), radius (default: ability range), arc | arcDeg (degrees),
 * arc3 | finisherArcDeg, lunge, finisherCritBonus, finisherBleedStacks (+ bleedDuration).
 */
export function meleeArc(o?: PrimOpts): AbilityScript {
  return {
    fire(c) {
      lunge(c);
      const a = c.actor;
      const pr = c.ab.params;
      const r = c.area(c.p('radius', c.ab.range));
      const fin = isFinisher(c);
      const base = pr.arcDeg ?? pr.arc ?? 120;
      const arc = fin ? (pr.finisherArcDeg ?? pr.arc3 ?? base) : base;
      const crit = fin ? (pr.finisherCritBonus ?? 0) : 0;
      const bleed = fin ? Math.round(pr.finisherBleedStacks ?? 0) : 0;
      if (crit > 0 || bleed > 0) {
        // per-target handling for finisher extras
        const n = c.w.queryTargets(a.x, a.y, r + a.radius, World.enemyTeam(a.team), arcHits);
        for (let i = 0; i < n; i++) {
          const t = arcHits[i];
          if (!inCone(a.x, a.y, c.dir, (arc / 2) * DEG, r + a.radius, t.x, t.y, t.radius)) continue;
          hitOptExtra(crit);
          hit(c, t, stepCoeff(c));
          if (bleed > 0 && t.alive) applyStatus(c.w, t, BLEED, bleed, pr.bleedDuration ?? 0, a);
        }
      } else hitArc(c, a.x, a.y, c.dir, r + a.radius, (arc / 2) * DEG, stepCoeff(c));
      castVfx(c, `slash_${c.ab.dtype}`, a.x, a.y, r);
      finish(c, o);
    },
  };
}

/** Narrow thrust along a line. */
export function thrust(o?: PrimOpts): AbilityScript {
  return {
    fire(c) {
      lunge(c);
      const a = c.actor;
      const len = c.p('length', c.ab.range);
      hitLine(c, a.x, a.y, c.dir, len, c.p('width', 0.8), stepCoeff(c));
      castVfx(c, `slash_${c.ab.dtype}`, a.x, a.y, len);
      finish(c, o);
    },
  };
}

/**
 * Spin attack around the caster. With a `channel` param it keeps spinning (tick every `tick` s);
 * flag 'pull' drags enemies inwards. An optional attached zone (opts.zone) lives for the channel.
 */
export function whirl(o?: PrimOpts): AbilityScript {
  const spin = (c: CastCtx): void => {
    const a = c.actor;
    const r = c.area(c.p('radius', 2.6));
    if (c.flag('pull')) {
      const n = c.w.queryTargets(a.x, a.y, r + 2, World.enemyTeam(a.team), scratch);
      for (let i = 0; i < n; i++) pullTowards(c.w, scratch[i], a.x, a.y, c.p('pullDist', 0.7));
    }
    hitCircle(c, a.x, a.y, r + a.radius, stepCoeff(c));
    c.w.vfx(c.ab.def.vfx?.cast ?? `slash_${c.ab.dtype}`, a.x, a.y, c.dir, r, a.id);
  };
  const script: AbilityScript = {
    fire(c) {
      spin(c);
      if (o?.zone && c.cast) {
        const zd = zoneDef(o.zone);
        if (zd) {
          const z = zoneAt(c, zd, c.actor.x, c.actor.y, c.p('radius', 2.6), c.p('channel', 0) + 0.2);
          z.attachId = c.actor.id;
          c.cast.n0 = z.id;
        }
      }
      finish(c, o);
    },
    tick(c, dt) {
      const cs = c.cast;
      if (!cs) return false;
      cs.acc += dt;
      const tick = c.p('tick', 0.25);
      while (cs.acc >= tick) {
        cs.acc -= tick;
        spin(c);
      }
      return true;
    },
    end(c) {
      const id = c.cast ? c.cast.n0 : 0;
      if (!id) return;
      for (let i = 0; i < c.w.zones.length; i++) if (c.w.zones[i].id === id) removeZone(c.w, c.w.zones[i]);
    },
  };
  return script;
}

/** One or more projectiles in a fan. count = `count` + projCount stat; lobbed defs land on the aim point. */
export function projectile(o?: PrimOpts): AbilityScript {
  return {
    fire(c) {
      const def = projDef(o?.proj ?? conventionId(c.ab.id, 'proj'));
      if (def) fireFan(c, def, stepCoeff(c));
      finish(c, o);
    },
  };
}

/** Shared by projectile scripts: fires `count` projectiles of `def` spread around the aim direction. */
export function fireFan(c: CastCtx, def: NonNullable<ReturnType<typeof projDef>>, coeff: number): void {
  const count = Math.max(1, Math.round(c.p('count', 1) + c.actor.stats[S.projCount]));
  const spread = c.p('spreadDeg', count > 1 ? Math.min(60, 10 * (count - 1)) : 0) * DEG;
  for (let i = 0; i < count; i++) {
    const d = count === 1 ? c.dir : c.dir - spread / 2 + (spread * i) / (count - 1);
    const p = shoot(c, def, d, coeff);
    if (p.lobbed) {
      const dist = Math.sqrt((c.tx - c.actor.x) * (c.tx - c.actor.x) + (c.ty - c.actor.y) * (c.ty - c.actor.y));
      aimLobbed(p, c.actor.x + Math.cos(d) * dist, c.actor.y + Math.sin(d) * dist);
    }
  }
  castVfx(c, `cast_${c.ab.dtype}`, c.actor.x, c.actor.y);
}

/** Instant burst around the caster. */
export function nova(o?: PrimOpts): AbilityScript {
  return {
    fire(c) {
      const a = c.actor;
      const r = c.area(c.p('radius', 4));
      hitCircle(c, a.x, a.y, r, c.p('coeff', 1));
      castVfx(c, `nova_${c.ab.dtype}`, a.x, a.y, r);
      applySelfStatuses(c);
      finish(c, o);
    },
  };
}

/** Telegraphed area hit at the aim point after `delay` seconds (0 = instant). opts.zone is left behind. */
export function groundAoe(o?: PrimOpts): AbilityScript {
  return {
    fire(c) {
      const r = c.area(c.p('radius', 3));
      const delay = c.p('delay', 0.6);
      const d = scheduleBlast(c, delay, c.tx, c.ty, r, c.p('coeff', 1));
      if (o?.zone) {
        d.ref = leaveZone;
        d.n2 = DB.zones.has(o.zone) ? DB.zones.index(o.zone) : -1;
        d.n3 = c.p('tickCoeff', 0) * c.wd;
      }
      castVfx(c, `cast_${c.ab.dtype}`, c.actor.x, c.actor.y);
      finish(c, o);
    },
  };
}
function leaveZone(w: World, d: Delayed): void {
  const def = d.n2 >= 0 ? DB.zones.byIndex(d.n2) : undefined;
  if (!def) return;
  const z = spawnZone(w, def, w.getAlive(d.srcId), d.x, d.y);
  z.team = d.team;
  z.ownerPlayer = d.ownerPlayer;
  if (d.n3 > 0) z.amount = d.n3;
  z.dtype = d.dtype;
  z.hf = (d.hf & ~(HF.Basic | HF.Melee)) | HF.Aoe | HF.Proc;
  z.abilityId = d.abilityId;
  z.scale = d.scale;
}

/**
 * Channelled beam: every `tick` seconds hits everything on a line of `range` × `width`.
 * The beam turns towards the manual aim / the tracked target with `turnRate` rad/s.
 */
export function beam(o?: PrimOpts): AbilityScript {
  return {
    fire(c) {
      castVfx(c, `cast_${c.ab.dtype}`, c.actor.x, c.actor.y);
      finish(c, o);
    },
    tick(c, dt) {
      const cs = c.cast;
      if (!cs) return false;
      const a = c.actor;
      const pl = c.player;
      let want = c.dir;
      if (pl && (pl.input.ax !== 0 || pl.input.ay !== 0)) want = Math.atan2(pl.input.ay, pl.input.ax);
      else {
        if (!c.target || !c.target.targetable) c.target = pickEnemy(c.w, a, c.ab.range + 1, c.dir, true);
        if (c.target) want = Math.atan2(c.target.y - a.y, c.target.x - a.x);
      }
      c.dir = turnTowards(c.dir, want, c.p('turnRate', 2.5) * dt);
      a.facing = c.dir;
      cs.acc += dt;
      const tick = c.p('tick', 0.2);
      while (cs.acc >= tick) {
        cs.acc -= tick;
        const len = rayLength(c.w, a.x, a.y, c.dir, c.ab.range * (1 + a.stats[S.range]));
        hitLine(c, a.x, a.y, c.dir, len, c.p('width', 0.7), c.p('coeff', 0.3));
        if (!c.w.eventsSaturated) {
          c.w.emit({ t: 'vfx', fx: c.ab.def.vfx?.trail ?? `beam_${c.ab.dtype}`, x: a.x, y: a.y, dir: c.dir, x2: a.x + Math.cos(c.dir) * len, y2: a.y + Math.sin(c.dir) * len, ent: a.id, dur: tick });
        }
      }
      return true;
    },
  };
}

/** Start a forced movement of a player (dash / leap). Non-player casters are moved instantly. */
export function startDash(c: CastCtx, dist: number, dur: number, leap: boolean): void {
  const a = c.actor;
  const p = c.player;
  // ice carries a dash farther (region hazard)
  if (p && !leap) dist *= p.dashDistMul;
  const end = sweepFree(c.w, a.x, a.y, c.dir, dist, a.radius, false);
  const ex = end.x;
  const ey = end.y;
  if (!p || dur <= 0.02) {
    teleportActor(c.w, a, ex, ey);
    return;
  }
  p.dashT = dur;
  p.dashDur = dur;
  p.dashVx = (ex - a.x) / dur;
  p.dashVy = (ey - a.y) / dur;
  p.dashLeap = leap;
  p.dashSlot = c.slot;
}

/**
 * Dash in the aim direction with brief invulnerability: `distance`, `duration`, `iframes`.
 * Flag 'dash_damage' hits enemies along the path with `coeff`.
 */
export function dash(o?: PrimOpts): AbilityScript {
  return {
    fire(c) {
      const a = c.actor;
      const dist = c.p('distance', 5);
      const sx = a.x;
      const sy = a.y;
      const iframes = c.p('iframes', 0.25);
      if (iframes > a.invulnT) a.invulnT = iframes;
      c.w.vfx(c.ab.def.vfx?.cast ?? 'burst_physical', sx, sy, c.dir, 1, a.id);
      startDash(c, dist, c.p('duration', 0.2), false);
      if (c.flag('dash_damage')) hitLine(c, sx, sy, c.dir, dist, c.p('width', 1.1), c.p('coeff', 0.6));
      applySelfStatuses(c);
      finish(c, o);
    },
  };
}

/** Instant teleport in the aim direction (stops at walls, crosses pits). */
export function blink(o?: PrimOpts): AbilityScript {
  return {
    fire(c) {
      const a = c.actor;
      const iframes = c.p('iframes', 0.3);
      if (iframes > a.invulnT) a.invulnT = iframes;
      c.w.vfx(c.ab.def.vfx?.cast ?? `teleport_${c.ab.dtype}`, a.x, a.y, c.dir);
      const end = sweepFree(c.w, a.x, a.y, c.dir, c.p('distance', 6), a.radius, false);
      teleportActor(c.w, a, end.x, end.y);
      c.w.vfx(c.ab.def.vfx?.impact ?? `teleport_${c.ab.dtype}`, a.x, a.y, c.dir, 1, a.id);
      applySelfStatuses(c);
      finish(c, o);
    },
  };
}

export function slamBlast(w: World, d: Delayed): void {
  // re-centre the blast on the caster's real landing position
  const src = w.getAlive(d.srcId);
  if (src) {
    d.x = src.x;
    d.y = src.y;
  }
  blastNow(w, d);
}
/** Leap to the aim point (`leapTime` seconds, airborne) and slam: `radius`, `coeff`. */
export function leapSlam(o?: PrimOpts): AbilityScript {
  return {
    fire(c) {
      const a = c.actor;
      const dx = c.tx - a.x;
      const dy = c.ty - a.y;
      const dist = Math.min(Math.sqrt(dx * dx + dy * dy), c.ab.range);
      const t = c.p('leapTime', 0.45);
      if (t > a.invulnT) a.invulnT = t;
      startDash(c, dist, t, true);
      const r = c.area(c.p('radius', 3));
      const d = scheduleBlast(c, t, a.x + Math.cos(c.dir) * dist, a.y + Math.sin(c.dir) * dist, r, c.p('coeff', 1.5), `ground_crack_${c.ab.dtype}`);
      d.fn = slamBlast;
      finish(c, o);
    },
  };
}

/**
 * Persistent zone at the aim point (ground targeting) or on the caster. Params (all override the ZoneDef numbers):
 * `radius`, `duration`, `tickInterval`, `tickCoeff` | `coeff` (damage ticks), `healPct` / `healCoeff` (heal ticks).
 */
export function zone(o?: PrimOpts): AbilityScript {
  return {
    fire(c) {
      const def = zoneDef(o?.zone ?? conventionId(c.ab.id, 'zone'));
      if (def) {
        const self = c.ab.def.targeting === 'self';
        const z = zoneAt(c, def, self ? c.actor.x : c.tx, self ? c.actor.y : c.ty, c.p('radius', 0), c.p('duration', 0), c.p('tickCoeff', c.p('coeff', 0)));
        z.dir = c.dir;
        applyZoneParams(c, z);
        if (c.ab.statuses.length > 0) z.statuses = c.ab.statuses;
        castVfx(c, `cast_${c.ab.dtype}`, c.actor.x, c.actor.y);
      }
      applySelfStatuses(c);
      finish(c, o);
    },
  };
}

/** Trap zone (ZoneDef.trap) at the aim point / at the caster's feet. Trigger damage ops without coeff use `coeff`. */
export function trap(o?: PrimOpts): AbilityScript {
  return zone(o);
}

/**
 * Summon `count` minions of opts.summon (default: `<abilityId>_summon`, then the ability id) next to the aim point.
 * Params override the SummonDef numbers: `duration`, `hpPct`, `damageCoeff`, `cap`. onSummon fires once per cast.
 */
export function summon(o?: PrimOpts): AbilityScript {
  return {
    fire(c) {
      const def = DB.summons.find(o?.summon ?? conventionId(c.ab.id, 'summon'));
      if (def) {
        const n = Math.max(1, Math.round(c.p('count', 1)));
        const self = c.ab.def.targeting === 'self' || c.ab.def.targeting === 'ally';
        const bx = self ? c.actor.x : c.tx;
        const by = self ? c.actor.y : c.ty;
        let first: Actor | null = null;
        for (let i = 0; i < n; i++) {
          const ang = c.dir + ((i + 0.5) / n) * Math.PI * 2;
          const m = spawnSummon(c.w, def, c.actor, bx + Math.cos(ang) * 1.3, by + Math.sin(ang) * 1.3, c.p('duration', 0), false, c.p('hpPct', 0), c.p('damageCoeff', 0), c.p('cap', 0));
          if (!first) first = m;
        }
        if (first) notifySummoned(c.w, c.actor, first);
        castVfx(c, `spawn_${c.ab.dtype}`, bx, by);
      }
      finish(c, o);
    },
  };
}

/** Self buff: `self_<status>` / `ally_<status>` params, optional `shieldPct` (+`shieldDur`) and `healPct`. */
export function selfBuff(o?: PrimOpts): AbilityScript {
  return {
    fire(c) {
      const a = c.actor;
      applySelfStatuses(c);
      const sh = c.p('shieldPct');
      if (sh > 0) addShield(c.w, a, a, a.maxHp * sh * c.scale, c.dur(c.p('shieldDur', 6)));
      const hp = c.p('healPct');
      if (hp > 0) healActor(c.w, a, a, a.maxHp * hp * c.scale);
      castVfx(c, `aura_${c.ab.dtype}`, a.x, a.y);
      finish(c, o);
    },
  };
}

/**
 * Heal / shield the targeted ally (auto: partner in range, else self). `healCoeff` (× attack damage),
 * `healPct` (of the target's max hp), `shieldPct` (of the caster's max hp), `alsoSelf` = 1 also affects the caster,
 * `radius` > 0 affects every ally around the target instead.
 */
export function allyHeal(o?: PrimOpts): AbilityScript {
  const apply = (c: CastCtx, t: Actor): void => {
    const a = c.actor;
    const heal = c.p('healCoeff') * c.wd + c.p('healPct') * t.maxHp * c.scale;
    if (heal > 0) healActor(c.w, a, t, heal);
    const sh = c.p('shieldPct');
    if (sh > 0) addShield(c.w, a, t, a.maxHp * sh * c.scale, c.dur(c.p('shieldDur', 6)));
    c.w.vfx(c.ab.def.vfx?.impact ?? `heal_${c.ab.dtype}`, t.x, t.y, undefined, undefined, t.id);
  };
  return {
    fire(c) {
      const a = c.actor;
      const t = c.target && c.target.team === a.team ? c.target : a;
      const r = c.p('radius');
      if (r > 0) {
        const n = c.w.queryTargets(t.x, t.y, c.area(r), a.team, scratch);
        for (let i = 0; i < n; i++) apply(c, scratch[i]);
      } else {
        apply(c, t);
        if (t !== a && c.p('alsoSelf') > 0) apply(c, a);
      }
      applySelfStatuses(c);
      finish(c, o);
    },
  };
}

const chainVisited: number[] = [];
/** Hit the target, then jump to up to `chains` further enemies within `chainRange` (× `falloff` per jump). */
export function chain(o?: PrimOpts): AbilityScript {
  return {
    fire(c) {
      const a = c.actor;
      const team = World.enemyTeam(a.team);
      let cur = c.target && c.target.targetable && c.target.team === team ? c.target : pickEnemy(c.w, a, c.ab.range + 1, c.dir, true);
      if (cur) {
        chainVisited.length = 0;
        let coeff = c.p('coeff', 1);
        let fx = a.x;
        let fy = a.y;
        const jumps = Math.round(c.p('chains', 3));
        const fxId = c.ab.def.vfx?.trail ?? `chain_${c.ab.dtype}`;
        for (let k = 0; k <= jumps && cur; k++) {
          if (!c.w.eventsSaturated) c.w.emit({ t: 'vfx', fx: fxId, x: fx, y: fy, x2: cur.x, y2: cur.y });
          chainVisited.push(cur.id);
          fx = cur.x;
          fy = cur.y;
          hit(c, cur, coeff);
          coeff *= c.p('falloff', 0.85);
          const n = c.w.queryTargets(fx, fy, c.p('chainRange', 6), team, scratch);
          let next: Actor | null = null;
          let bd = Infinity;
          for (let i = 0; i < n; i++) {
            const e = scratch[i];
            if (chainVisited.includes(e.id)) continue;
            const d = (e.x - fx) * (e.x - fx) + (e.y - fy) * (e.y - fy);
            if (d < bd || (d === bd && next !== null && e.id < next.id)) {
              bd = d;
              next = e;
            }
          }
          cur = next;
        }
      }
      castVfx(c, `cast_${c.ab.dtype}`, a.x, a.y);
      finish(c, o);
    },
  };
}

/** Pull enemies within `radius` of the aim point (or the caster) by `pull` metres towards it, then hit with `coeff`. */
export function pull(o?: PrimOpts): AbilityScript {
  return {
    fire(c) {
      const a = c.actor;
      const self = c.ab.def.targeting === 'self';
      const x = self ? a.x : c.tx;
      const y = self ? a.y : c.ty;
      const r = c.area(c.p('radius', 5));
      const n = c.w.queryTargets(x, y, r, World.enemyTeam(a.team), scratch);
      const dist = c.p('pull', 4);
      for (let i = 0; i < n; i++) pullTowards(c.w, scratch[i], x, y, dist);
      const coeff = c.p('coeff');
      if (coeff > 0) hitCircle(c, x, y, r, coeff);
      c.w.vfx(c.ab.def.vfx?.impact ?? `nova_${c.ab.dtype}`, x, y, 0, r);
      finish(c, o);
    },
  };
}

// generic script names for pure-data abilities
registerAbilityScript('melee_arc', meleeArc());
registerAbilityScript('thrust', thrust());
registerAbilityScript('whirl', whirl());
registerAbilityScript('projectile', projectile());
registerAbilityScript('fan', projectile());
registerAbilityScript('projectile_fan', projectile());
registerAbilityScript('nova', nova());
registerAbilityScript('ground_aoe', groundAoe());
registerAbilityScript('beam', beam());
registerAbilityScript('dash', dash());
registerAbilityScript('blink', blink());
registerAbilityScript('leap_slam', leapSlam());
registerAbilityScript('zone', zone());
registerAbilityScript('trap', trap());
registerAbilityScript('summon', summon());
registerAbilityScript('self_buff', selfBuff());
registerAbilityScript('ally_heal', allyHeal());
registerAbilityScript('chain', chain());
registerAbilityScript('pull', pull());
