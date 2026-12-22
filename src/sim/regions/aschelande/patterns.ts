/**
 * Attack patterns of the regular Aschelande enemies and the wardens (docs/regions/aschelande.md, sections a + b):
 *   al_asche_wecken   wakes Aschlinge from living slag heaps (Glutrufer, Aschepriester)
 *   al_sprengfass     burning fuse + keg blast of the Zunderträger; effect script al_fass_explosion for his death
 *   al_feuersaeule    ground circles that follow their target for `track` seconds before they settle
 *   al_streuwurf      fan of lobbed embers, every landing circle announced, zones where they land
 *   al_letzte_oelung  walks to the arena centre, then the library 'beam'
 */
import { DB } from '../../../data/registry';
import type { EnemyAttackDef, ProjectileDef } from '../../../data/types';
import { STATUS_IDS, type StatusId } from '../../../shared/ids';
import { aimLobbed, spawnProjectile } from '../../abilities/projectiles';
import { DEG, P, aim, atkStatuses, clampX, clampY, countAdds, playerTargets, pp, predict, projReach, rawBlast, retele, scheduleBlast, teleExtra, teleStyle, telesEnd } from '../../ai/patterns/lib';
import { registerPatternCondition } from '../../ai/select';
import { damageProp, dealDamage, killActor } from '../../combat/damage';
import { registerEffectScript } from '../../combat/effects';
import { HF } from '../../combat/flags';
import { applyHitStatuses } from '../../combat/hits';
import { knockback, moveActor } from '../../core/collision';
import { CC, TEAM_ENEMY, TEAM_PLAYER, type Actor, type Delayed, type PropEnt, type StatusOnHit } from '../../core/entities';
import { DTYPE_INDEX, S } from '../../core/stats';
import type { World } from '../../core/world';
import { getAttackPattern, registerAttackPattern } from '../../enemies/ai';
import { enemyTelegraph } from '../../enemies/patterns';
import { spawnEnemy } from '../../enemies/spawn';
import type { AttackCtx, AttackPatternImpl } from '../../enemies/types';
import { FUSE_LIT, FUSE_SPENT, HEAP } from './enemies';
import { dist2, hostileZone, tagOf } from './util';

const scratch: Actor[] = [];
const players: Actor[] = [];

/** Library pattern to build on (registered by src/sim/ai). */
export function libPattern(id: string): AttackPatternImpl {
  const p = getAttackPattern(id);
  if (!p) throw new Error(`[aschelande] attack pattern "${id}" is not registered yet`);
  return p;
}
/** Enemy level to pass to spawnEnemy for an add of `e` (the difficulty bonus is added there again). */
export function addLevel(w: World, e: Actor): number {
  const diff = DB.difficulties.find(w.difficultyId);
  return Math.max(1, e.level - (diff ? diff.enemyLevelBonus : 0));
}

// ── al_asche_wecken ──────────────────────────────────────────────────────────

/** Living heap number `skip` (0 = nearest) around a point, or null. */
function heapNear(w: World, x: number, y: number, radius: number, skip: number): PropEnt | null {
  let last = -1;
  let best: PropEnt | null = null;
  for (let k = 0; k <= skip; k++) {
    best = null;
    let bd = radius * radius;
    for (let i = 0; i < w.props.length; i++) {
      const p = w.props[i];
      if (!p.active || p.def.id !== HEAP) continue;
      const d = dist2(p.x, p.y, x, y) + p.id * 1e-7;
      if (d <= last || d > bd) continue;
      bd = d;
      best = p;
    }
    if (!best) return null;
    last = bd;
  }
  return best;
}
registerPatternCondition('al_asche_wecken', (c, atk) => {
  const p = atk.params;
  if (countAdds(c.w, c.e.id) >= (p.cap ?? 6)) return false;
  return (p.needsSource ?? 1) <= 0 || heapNear(c.w, c.e.x, c.e.y, p.searchRadius ?? 14, 0) !== null;
});

/** One heap gives birth: d.n0 = heap entity id, n1 = how many, n2 = cap, ref = attack. */
function heapWakes(w: World, d: Delayed): void {
  const src = w.getAlive(d.srcId);
  const atk = d.ref as EnemyAttackDef;
  let heap: PropEnt | null = null;
  for (let i = 0; i < w.props.length; i++) if (w.props[i].id === d.n0 && w.props[i].active) heap = w.props[i];
  if (!src || !heap || !atk.summon) return;
  let alive = countAdds(w, src.id);
  for (let k = 0; k < d.n1 && alive < d.n2; k++) {
    const a = d.dir + k * 2.4;
    const e = spawnEnemy(w, atk.summon, heap.x + Math.cos(a) * (heap.radius + 0.5), heap.y + Math.sin(a) * (heap.radius + 0.5), { level: addLevel(w, src), spawnedBy: src.id, how: 'burrow', spawnDelay: 0.4 });
    if (!e) return;
    e.xp = 0;
    alive++;
  }
  w.vfx('spawn_fire', heap.x, heap.y, 0, 1.4);
}

registerAttackPattern('al_asche_wecken', {
  begin(c) {
    const ai = c.ai;
    const per = Math.max(1, Math.round(P(c, 'perSource', 1)));
    const want = Math.min(4, Math.ceil(P(c, 'count', 3) / per));
    ai.n[0] = 0;
    for (let k = 0; k < want; k++) {
      const h = heapNear(c.w, c.e.x, c.e.y, P(c, 'searchRadius', 14), k);
      if (!h) break;
      ai.n[1 + k] = h.id;
      ai.n[0]++;
      // a harmless mark on the heap: smash it before the call ends
      const id = c.w.telegraph({ k: 'circle', r: 1.2 }, h.x, h.y, 0, c.atk.windup + P(c, 'spawnDelay', 0.6), false, undefined, 'danger');
      ai.n[5] = id;
      c.w.vfx('spawn_fire', h.x, h.y, 0, 1);
    }
  },
  fire(c) {
    const ai = c.ai;
    const w = c.w;
    const per = Math.max(1, Math.round(P(c, 'perSource', 1)));
    let left = Math.round(P(c, 'count', 3));
    for (let k = 0; k < ai.n[0] && left > 0; k++) {
      const d = w.schedule(Math.max(0.05, P(c, 'spawnDelay', 0.6)), heapWakes);
      d.srcId = c.e.id;
      d.ref = c.atk;
      d.n0 = ai.n[1 + k];
      d.n1 = Math.min(per, left);
      d.n2 = P(c, 'cap', 6);
      d.dir = w.rng.ai.next() * Math.PI * 2;
      left -= per;
    }
  },
});

// ── al_sprengfass + al_fass_explosion ────────────────────────────────────────

/** Damage of a keg blast to other enemies: × friendlyMul, wardens and bosses a tenth. */
function kegBlast(w: World, x: number, y: number, r: number, amount: number, friendlyMul: number, kb: number, statuses: readonly StatusOnHit[] | null, src: Actor | null, skip: number, abilityId: string | null): void {
  const n = w.queryTargets(x, y, r, -1, scratch);
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    if (t.id === skip || t === src) continue;
    const foe = t.team === TEAM_ENEMY;
    const mul = foe ? friendlyMul * (t.boss || t.miniboss ? 0.1 : 1) : 1;
    if (mul <= 0) continue;
    dealDamage(w, foe ? null : src, t, amount * mul, DTYPE_INDEX.fire, HF.Aoe | (foe ? HF.Proc | HF.NoReact : 0), abilityId, null);
    if (!t.alive) continue;
    if (statuses) applyHitStatuses(w, src, t, statuses);
    if (kb > 0) knockback(t, x, y, kb);
  }
  // other kegs and heaps go up with it
  for (let i = 0; i < w.props.length; i++) {
    const p = w.props[i];
    if (p.active && p.def.destructible?.explodes && dist2(p.x, p.y, x, y) <= (r + p.radius) * (r + p.radius)) damageProp(w, p, 1e9, src);
  }
  w.vfx('explosion_fire_big', x, y, 0, r);
  w.emit({ t: 'shake', amount: 0.5, dur: 0.3 });
}

registerAttackPattern('al_sprengfass', {
  begin(c) {
    const e = c.e;
    // a fuse that was only stunned burns on where it stopped (never shorter than a readable warning)
    if (e.s2 > 0) {
      c.ai.atkT = Math.max(0.6, e.s2);
      e.s2 = 0;
    }
    enemyTelegraph(c, { k: 'circle', r: P(c, 'radius', 3) }, e.x, e.y, 0, c.ai.atkT, true);
  },
  windup(c) {
    const t = c.target;
    const e = c.e;
    const mf = P(c, 'moveFactor', 0.6);
    if (!t || mf <= 0) return;
    const dx = t.x - e.x;
    const dy = t.y - e.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < e.radius + t.radius + 0.1) return;
    c.ai.moveX = dx / d;
    c.ai.moveY = dy / d;
    c.ai.moveMul = mf;
    e.facing = Math.atan2(dy, dx);
  },
  fire(c) {
    const e = c.e;
    const w = c.w;
    const r = P(c, 'radius', 3);
    kegBlast(w, e.x, e.y, r, c.amount, P(c, 'friendlyFire', 1) > 0 ? P(c, 'friendlyMul', 3) : 0, P(c, 'knockback', 3), atkStatuses(c.atk), e, e.id, c.atk.id);
    hostileZone(w, c.atk.zone, e, e.x, e.y, P(c, 'zoneRadius', 0), P(c, 'zoneDuration', 0), e.stats[S.weaponDamage] * P(c, 'zoneDmg', 0.3), c.atk.id);
    if (P(c, 'selfDestruct', 1) > 0 && e.alive) {
      e.s0 = FUSE_SPENT;
      e.xp = 0;
      e.passive = true; // blowing itself up is worth nothing
      killActor(w, e, null);
    }
  },
  end(c, interrupted) {
    if (interrupted && c.ai.state === 1 && (c.e.cc & CC.Freeze) === 0) c.e.s2 = c.ai.atkT;
  },
});

const BURN: readonly StatusOnHit[] = [{ status: 'burn', idx: STATUS_IDS.indexOf('burn'), chance: 1, duration: 3, stacks: 1 }];

/** n0 = friendlyMul, n1 = zone damage per tick, n2 = zone duration, ref = zone id */
function kegFalls(w: World, d: Delayed): void {
  if (d.teleId) w.telegraphEnd(d.teleId);
  kegBlast(w, d.x, d.y, d.radius, d.amount, d.n0, 0, BURN, null, d.srcId, null);
  hostileZone(w, d.ref as string, null, d.x, d.y, 0, d.n2, d.n1, null);
}
registerEffectScript('al_fass_explosion', (c, args) => {
  const e = c.src;
  if (!e || e.s0 !== FUSE_LIT) return; // put out, being lit again, or already blown up
  const un = args.unlessStatus;
  if (typeof un === 'string' && (e.deathStatusMask & (1 << STATUS_IDS.indexOf(un as StatusId))) !== 0) return;
  const r = Number(args.radius ?? 3);
  const delay = Number(args.delay ?? 0.6);
  const d = c.w.schedule(delay, kegFalls);
  d.srcId = e.id;
  d.x = c.x;
  d.y = c.y;
  d.radius = r;
  d.amount = e.stats[S.weaponDamage] * Number(args.coeff ?? 1.5);
  d.n0 = Number(args.friendlyMul ?? 3);
  d.n1 = e.stats[S.weaponDamage] * Number(args.zoneDmg ?? 0.3);
  d.n2 = Number(args.zoneDuration ?? 6);
  d.ref = String(args.zone ?? 'al_feuerfeld');
  d.teleId = c.w.telegraph({ k: 'circle', r }, c.x, c.y, 0, delay, true, undefined, 'danger');
});

// ── al_feuersaeule ───────────────────────────────────────────────────────────

/** The circle stops following (n0 = target id, n1 = seconds until the blast). */
function pillarSettles(w: World, d: Delayed): void {
  if (d.teleId) w.telegraphEnd(d.teleId);
  const src = w.getAlive(d.srcId);
  if (!src) return;
  const t = w.getAlive(d.n0);
  rawBlast(w, d.n1, src, d.team, t ? t.x : d.x, t ? t.y : d.y, d.radius, d.amount, d.dtype, d.abilityId, d.statuses, d.vfx, teleStyle(src), true);
}
function pillar(c: AttackCtx, t: Actor, follow: boolean, lead: number): void {
  const w = c.w;
  const total = Math.max(0.7, c.atk.windup);
  const r = P(c, 'radius', 2.5);
  const track = follow ? Math.min(total - 0.6, P(c, 'track', 0)) : 0;
  if (track <= 0.02) {
    predict(w, t, lead);
    scheduleBlast(c, total, aim.x, aim.y, r);
    return;
  }
  const d = w.schedule(track, pillarSettles);
  d.srcId = c.e.id;
  d.team = TEAM_PLAYER;
  d.x = t.x;
  d.y = t.y;
  d.radius = r;
  d.amount = c.amount;
  d.dtype = c.atk.dtype;
  d.abilityId = c.atk.id;
  d.statuses = atkStatuses(c.atk);
  d.vfx = c.atk.vfx ?? 'pillar_fire';
  d.n0 = t.id;
  d.n1 = total - track;
  d.teleId = w.telegraph({ k: 'circle', r }, t.x, t.y, 0, track, true, t.id, teleStyle(c.e));
}
/**
 * params: radius · count (markers on the target) or perTarget (markers on every standing player) · stagger ·
 * track (s the first marker follows) · lead (0..1 × windup of the target's movement for the later markers).
 * The markers appear with the cast and explode `windup` seconds later.
 */
registerAttackPattern('al_feuersaeule', {
  begin(c) {
    teleExtra(c, { k: 'circle', r: c.e.radius + 0.6 }, c.e.x, c.e.y, 0, Math.min(0.5, c.atk.windup), true);
    c.ai.n[0] = 0; // rounds placed
    c.ai.n[1] = 0; // time since begin
  },
  windup(c) {
    const ai = c.ai;
    const per = Math.round(P(c, 'perTarget', 0));
    const rounds = Math.max(1, per > 0 ? per : Math.round(P(c, 'count', 1)));
    // interrupting the caster within the first tenth stops everything, later only the markers still to come
    ai.n[1] += c.dt;
    if (ai.n[0] >= rounds || ai.n[1] < 0.1 + ai.n[0] * P(c, 'stagger', 0.4)) return;
    const first = ai.n[0] === 0;
    const lead = first ? 0 : P(c, 'lead', 0.35) * c.atk.windup;
    if (per > 0) {
      const n = playerTargets(c.w, players);
      for (let i = 0; i < n; i++) pillar(c, players[i], first, lead);
    } else if (c.target) pillar(c, c.target, first, lead);
    ai.n[0]++;
  },
  fire(c) {
    telesEnd(c);
  },
  end(c, interrupted) {
    telesEnd(c);
    if (!interrupted) return;
    // a broken cast takes its pending circles with it
    for (let i = 0; i < c.w.delayed.length; i++) {
      const d = c.w.delayed[i];
      if (!d.fn || d.srcId !== c.e.id || d.abilityId !== c.atk.id) continue;
      if (d.teleId) c.w.telegraphEnd(d.teleId);
      d.fn = null;
    }
  },
});

// ── al_streuwurf ─────────────────────────────────────────────────────────────

function projOf(c: AttackCtx): ProjectileDef | undefined {
  return DB.projectiles.find(c.atk.proj);
}
registerAttackPattern('al_streuwurf', {
  begin(c) {
    c.ai.n[0] = 0;
    enemyTelegraph(c, { k: 'cone', r: projReach(projOf(c)) + c.e.radius, half: (pp(c, 'spreadDeg', 'angle', 40) / 2 + 6) * DEG }, c.e.x, c.e.y, c.ai.aimDir, c.atk.windup, true);
  },
  windup(c, remaining) {
    const t = c.target;
    const e = c.e;
    if (remaining > 0.35) {
      if (!t) return;
      c.ai.aimX = t.x;
      c.ai.aimY = t.y;
      c.ai.aimDir = Math.atan2(t.y - e.y, t.x - e.x);
      e.facing = c.ai.aimDir;
    } else if (c.ai.n[0] === 0) {
      c.ai.n[0] = 1;
      retele(c, { k: 'cone', r: projReach(projOf(c)) + e.radius, half: (pp(c, 'spreadDeg', 'angle', 40) / 2 + 6) * DEG }, e.x, e.y, c.ai.aimDir, remaining, true);
    }
  },
  fire(c) {
    const w = c.w;
    const e = c.e;
    const def = projOf(c);
    const count = Math.max(1, Math.round(P(c, 'count', 3)));
    const spread = pp(c, 'spreadDeg', 'angle', 40) * DEG;
    const speed = def ? def.speed : 9;
    const reach = Math.min(projReach(def), Math.max(2.5, Math.sqrt(dist2(c.ai.aimX, c.ai.aimY, e.x, e.y))));
    const air = Math.max(0.5, reach / speed);
    for (let i = 0; i < count; i++) {
      const dir = count === 1 ? c.ai.aimDir : c.ai.aimDir - spread / 2 + (spread * i) / (count - 1);
      const x = clampX(w, e.x + Math.cos(dir) * reach);
      const y = clampY(w, e.y + Math.sin(dir) * reach);
      scheduleBlast(c, air, x, y, def?.explodeRadius ?? 1.2, 1, false, !!c.atk.zone);
      if (!def) continue;
      const p = spawnProjectile(w, def, e, e.x, e.y, dir, 0, c.atk.dtype);
      p.explodeRadius = 0;
      p.speed = Math.max(1, reach / air);
      aimLobbed(p, x, y);
    }
    w.vfx(c.atk.vfx ?? 'cast_fire', e.x, e.y, c.ai.aimDir, 1, e.id);
  },
});

// ── walking to a place before a long cast ────────────────────────────────────

/**
 * Walk to an arena tag before the windup really starts: call from `windup`; returns true while still walking (the
 * windup clock is held). `slot` = index in ai.n that holds the remaining walking time.
 */
export function walkFirst(c: AttackCtx, tag: string, slot: number, speedMul: number, near = 0.6): boolean {
  const ai = c.ai;
  if (ai.n[slot] <= 0) return false;
  const e = c.e;
  const p = tagOf(c.w, tag);
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  ai.n[slot] -= c.dt;
  if (d <= near || ai.n[slot] <= 0) {
    ai.n[slot] = 0;
    return false;
  }
  ai.atkT = c.atk.windup;
  const step = Math.min(d, e.baseSpeed * (1 + e.stats[S.moveSpeed]) * speedMul * c.dt);
  moveActor(c.w, e, (dx / d) * step, (dy / d) * step);
  e.facing = Math.atan2(dy, dx);
  return true;
}

const beam = libPattern('beam');
registerAttackPattern('al_letzte_oelung', {
  begin(c) {
    c.ai.n[6] = P(c, 'moveTime', 3);
    c.ai.n[7] = 0;
  },
  windup(c) {
    if (walkFirst(c, 'center', 6, P(c, 'moveSpeed', 2)) || c.ai.n[7] > 0) return;
    // in place: aim at the target and show the beams
    c.ai.n[7] = 1;
    c.ai.atkT = c.atk.windup;
    const t = c.target;
    // the beams start beside the target, never on it
    if (t) c.ai.aimDir = Math.atan2(t.y - c.e.y, t.x - c.e.x) + (c.w.rng.ai.next() < 0.5 ? 1 : -1) * 35 * DEG;
    c.ai.strafe = c.w.rng.ai.next() < 0.5 ? 1 : -1;
    beam.begin?.(c);
  },
  fire(c) {
    beam.fire(c);
  },
  active(c) {
    return beam.active ? beam.active(c) : false;
  },
  end(c, interrupted) {
    beam.end?.(c, interrupted);
  },
});
