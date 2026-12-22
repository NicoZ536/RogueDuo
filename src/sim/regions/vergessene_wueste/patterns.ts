/**
 * Attack patterns of the desert's scribes, clockwork and mirages (docs/regions/vergessene_wueste.md, section a).
 * Boss-only patterns: ./patterns_boss.ts. Distances in metres, `knockback` in engine units (9 = 1 m).
 */
import { DB } from '../../../data/registry';
import { turnTowards } from '../../../shared/math';
import { EntFlag, Tile } from '../../api';
import { aimLobbed, spawnProjectile } from '../../abilities/projectiles';
import { spawnZone } from '../../abilities/zones';
import { P, clampX, clampY, countAdds, playerTargets, teleExtra, telesEnd } from '../../ai/patterns/lib';
import { registerPatternCondition } from '../../ai/select';
import { addBuff, removeBuff } from '../../combat/buffs';
import { HF } from '../../combat/flags';
import { applyStatusId, hasStatus, removeStatusId } from '../../combat/status';
import { findFreeSpot, hasLos, teleportActor } from '../../core/collision';
import { TEAM_ENEMY, type Actor, type Delayed, type PropEnt, type Zone } from '../../core/entities';
import type { World } from '../../core/world';
import { registerAttackPattern } from '../../enemies/ai';
import { enemyHitCircle, enemyHitLine } from '../../enemies/patterns';
import { spawnEnemy } from '../../enemies/spawn';
import type { AiCtx, AttackCtx } from '../../enemies/types';
import { strikeRandomBoon } from './effects';
import { sandPatch, shardPatch } from './ground';
import { endMarks, marksOf, placeCircles, victims } from './marks';
import { DEG, ENGINE_TURN, breakProp, dist2, dodging, mod, openRay, placeProp, spawnAdd } from './util';

const scratch: Actor[] = [];
/** Seconds between two redraws of a marking that follows its target. */
const REDRAW = 0.12;

/** Leave EnemyAttackDef.zone behind; quicksand and broken glass come with their ground rules. */
export function layZone(c: AttackCtx, x: number, y: number, r = 0, dur = 0): Zone | null {
  const def = DB.zones.find(c.atk.zone);
  if (!def) return null;
  const radius = r || P(c, 'zoneRadius', 0) || def.radius;
  const seconds = dur || P(c, 'zoneDuration', 0) || def.duration;
  if (def.tags.includes('quicksand')) return sandPatch(c.w, c.e, x, y, radius, seconds);
  if (def.tags.includes('glass_shards')) return shardPatch(c.w, c.e, x, y, radius, seconds);
  const z = spawnZone(c.w, def, c.e, x, y, radius, seconds);
  z.team = TEAM_ENEMY;
  z.dtype = c.atk.dtype;
  z.hf = HF.Aoe | HF.Proc;
  z.abilityId = c.atk.id;
  return z;
}

// ── vw_glyph ─────────────────────────────────────────────────────────────────

/** Seconds a glyph keeps quiet while somebody wipes through it. */
const SMUDGE_PAUSE = 1;
/** Watches one glyph: a second player or any dash through it wipes it out early (once). */
function watchGlyph(w: World, d: Delayed): void {
  const z = d.ref as Zone;
  if (!z.active || z.id !== d.srcId) return;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p || !p.up) continue;
    const gap = dist2(p.actor.x, p.actor.y, z.x, z.y);
    const wiped = p.dashT > 0 ? gap <= z.radius * z.radius : i !== d.n0 && gap <= z.radius * z.radius * 0.36;
    if (!wiped) continue;
    z.life *= d.n1;
    z.tickT = Math.max(z.tickT, SMUDGE_PAUSE);
    w.vfx('burst_sand', z.x, z.y, 0, z.radius);
    w.emit({ t: 'float', text: 'Verwischt!', x: z.x, y: z.y, style: 'good' });
    return;
  }
  d.fn = watchGlyph;
  d.t = 0;
}
registerAttackPattern('vw_glyph', {
  begin(c) {
    const r = P(c, 'radius', 2.5);
    placeCircles(c, Math.round(P(c, 'count', 1)), Math.round(P(c, 'atPlayers', 1)), P(c, 'spread', 6), r, r, c.atk.windup);
  },
  fire(c) {
    const m = marksOf(c.ai);
    const r = P(c, 'radius', 2.5);
    for (let i = 0; i < m.n; i++) {
      enemyHitCircle(c, m.x[i], m.y[i], r, 1, HF.Aoe | HF.Spell);
      c.w.vfx(c.atk.vfx ?? 'burst_arcane_glyph', m.x[i], m.y[i], 0, r);
      const z = layZone(c, m.x[i], m.y[i], r);
      if (!z || !z.tags.includes('smudgeable')) continue;
      const d = c.w.schedule(0, watchGlyph);
      d.ref = z;
      d.srcId = z.id;
      d.n0 = m.who[i];
      d.n1 = P(c, 'smudge', 0.5);
    }
  },
  end(c) {
    endMarks(c.w, marksOf(c.ai));
  },
});

// ── vw_strike_boon ───────────────────────────────────────────────────────────

const STRIKE_WIDTH = 0.6;
function drawStrike(c: AttackCtx, dur: number): void {
  const m = marksOf(c.ai);
  endMarks(c.w, m);
  const n = Math.min(victims(c, scratch), Math.max(1, Math.round(P(c, 'targets', 1))));
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    const len = Math.sqrt(dist2(t.x, t.y, c.e.x, c.e.y));
    m.who[i] = t.player ? t.player.index : -1;
    m.tele[i] = c.w.telegraph({ k: 'rect', len, width: STRIKE_WIDTH }, c.e.x, c.e.y, Math.atan2(t.y - c.e.y, t.x - c.e.x), dur, true, undefined, c.e.boss || c.e.miniboss ? 'boss' : 'danger');
    m.n = i + 1;
  }
  m.draw = c.w.time + REDRAW;
}
registerAttackPattern('vw_strike_boon', {
  begin(c) {
    drawStrike(c, c.atk.windup);
  },
  windup(c, remaining) {
    const t = c.target;
    if (t) c.e.facing = turnTowards(c.e.facing, Math.atan2(t.y - c.e.y, t.x - c.e.x), 4 * c.dt);
    if (remaining > 0.05 && c.w.time >= marksOf(c.ai).draw) drawStrike(c, remaining);
  },
  fire(c) {
    const m = marksOf(c.ai);
    const reach = c.atk.range[1] + 2 + c.e.radius;
    for (let i = 0; i < m.n; i++) {
      const p = m.who[i] >= 0 ? c.w.players[m.who[i]] : null;
      if (!p || !p.up || dodging(p.actor)) continue;
      const a = p.actor;
      if (dist2(a.x, a.y, c.e.x, c.e.y) > reach * reach) continue;
      if (P(c, 'needsLineOfSight', 1) > 0 && !hasLos(c.w, c.e.x, c.e.y, a.x, a.y)) continue;
      c.w.vfx(c.atk.vfx ?? 'chain_arcane_strike', a.x, a.y, 0, 1, a.id);
      let struck = p.struckBoon !== '';
      for (let k = Math.round(P(c, 'count', 1)); k > 0; k--) {
        const id = strikeRandomBoon(c.w, p, P(c, 'duration', 8));
        if (id === '') break;
        struck = true;
        const def = DB.boons.find(id);
        c.w.emit({ t: 'float', text: `Gestrichen: ${def ? def.name : 'Segen'}`, x: a.x, y: a.y, style: 'bad' });
      }
      if (!struck) applyStatusId(c.w, a, 'weaken', 1, 4, c.e);
    }
  },
  end(c) {
    endMarks(c.w, marksOf(c.ai));
  },
});

// ── vw_plate_rotation ────────────────────────────────────────────────────────

function plates(c: AttackCtx, shut: boolean): void {
  const ai = c.ai;
  ai.n[1] = shut ? 1 : 0;
  ai.n[2] = P(c, shut ? 'closed' : 'open', 1);
  ai.guardHalf = shut ? (P(c, 'frontAngle', 180) / 2) * DEG : 0;
  ai.guardMul = shut ? 0 : 1;
  if (shut) c.e.flags |= EntFlag.Shielded;
  else c.e.flags &= ~EntFlag.Shielded;
}
registerAttackPattern('vw_plate_rotation', {
  begin(c) {
    c.ai.n[7] = 0;
  },
  fire(c) {
    const ai = c.ai;
    ai.n[7] = 1;
    ai.n[0] = P(c, 'duration', 4);
    ai.n[3] = ai.guardHalf;
    ai.n[4] = ai.guardMul;
    plates(c, true);
    c.w.vfx(c.atk.vfx ?? 'shield_arcane_plates', c.e.x, c.e.y, c.e.facing, c.e.radius * 1.4, c.e.id);
  },
  active(c) {
    const ai = c.ai;
    const e = c.e;
    ai.n[0] -= c.dt;
    if (ai.n[0] <= 0) return false;
    ai.n[2] -= c.dt;
    if (ai.n[2] <= 0) plates(c, ai.n[1] <= 0);
    const t = c.target;
    if (!t) return true;
    const dir = Math.atan2(t.y - e.y, t.x - e.x);
    e.facing = turnTowards(e.facing, dir, ENGINE_TURN * ai.turnMul * c.dt);
    if (dist2(t.x, t.y, e.x, e.y) > 2.6 * 2.6) {
      ai.moveX = Math.cos(dir);
      ai.moveY = Math.sin(dir);
    }
    return true;
  },
  end(c) {
    const ai = c.ai;
    if (ai.n[7] <= 0) return; // broken off before the plates moved
    ai.n[7] = 0;
    ai.guardHalf = ai.n[3];
    ai.guardMul = ai.n[4];
    c.e.flags &= ~EntFlag.Shielded;
  },
});

// ── vw_rewind ────────────────────────────────────────────────────────────────

export const REWIND_BUFF = 'vw_aufziehen';
registerAttackPattern('vw_rewind', {
  begin(c) {
    c.ai.n[7] = 0;
  },
  fire(c) {
    const ai = c.ai;
    ai.n[0] = P(c, 'duration', 2);
    ai.n[1] = ai.guardHalf;
    ai.n[7] = 1;
    ai.guardHalf = 0;
    ai.critTaken = P(c, 'critTaken', 0.3);
    addBuff(c.e, REWIND_BUFF, 'Abgelaufen', 'hourglass:arcane', mod('damageTaken', 'more', P(c, 'damageTaken', 0.25)), ai.n[0], 1, 1, true);
    c.w.vfx(c.atk.vfx ?? 'aura_arcane_rewind', c.e.x, c.e.y, 0, c.e.radius * 1.5, c.e.id);
    c.w.emit({ t: 'float', text: 'Abgelaufen!', x: c.e.x, y: c.e.y, style: 'good' });
  },
  active(c) {
    c.ai.n[0] -= c.dt;
    return c.ai.n[0] > 0;
  },
  end(c) {
    if (c.ai.n[7] <= 0) return;
    c.ai.n[7] = 0;
    c.ai.guardHalf = c.ai.n[1];
    c.ai.critTaken = 0;
    removeBuff(c.e, REWIND_BUFF);
  },
});

// ── vw_brood_urn, vw_urn_throw ───────────────────────────────────────────────

const urnOwner = new WeakMap<PropEnt, { urn: number; owner: number }>();
export function countUrns(w: World, owner: number): number {
  let n = 0;
  for (let i = 0; i < w.props.length; i++) {
    const o = w.props[i].active ? urnOwner.get(w.props[i]) : undefined;
    if (o && o.urn === w.props[i].id && o.owner === owner) n++;
  }
  return n;
}
function brood(w: World, d: Delayed): void {
  const urn = d.ref as PropEnt;
  if (!urn.active || urn.id !== d.n0) return;
  if (w.enemiesAlive === 0) return breakProp(w, urn.propIndex); // nobody left to fight for
  d.t = 0.25;
  d.fn = brood;
  d.radius -= 0.25;
  if (d.radius > 0) return;
  d.radius = d.amount;
  const owner = w.getAlive(d.srcId);
  w.vfx('burst_sand', urn.x, urn.y, 0, 1);
  for (let k = 0; k < d.n1 && countAdds(w, d.srcId) < d.n2; k++) {
    const a = spawnAdd(w, d.abilityId ?? 'vw_buchkaefer', urn.x + (k % 2 === 0 ? 1 : -1), urn.y + 0.6, owner);
    if (a) a.spawnedBy = d.srcId;
  }
}
registerPatternCondition('vw_brood_urn', (c, atk) => countUrns(c.w, c.e.id) < (atk.params.maxUrns ?? 2));
registerAttackPattern('vw_brood_urn', {
  begin(c) {
    const e = c.e;
    const w = c.w;
    // behind cover if there is any next to her, otherwise in front of her
    let best = -1;
    const place = P(c, 'placeDist', 2) + e.radius;
    for (let k = 0; k < 8; k++) {
      const a = c.ai.aimDir + (k * Math.PI) / 4;
      const s = findFreeSpot(w, clampX(w, e.x + Math.cos(a) * place), clampY(w, e.y + Math.sin(a) * place), 0.6, 1.5);
      if (w.tile(s.x, s.y) === Tile.Sand || w.tile(s.x, s.y) === Tile.Cracked) continue;
      const score = (c.target && !hasLos(w, s.x, s.y, c.target.x, c.target.y) ? 4 : 0) + (k === 0 ? 1 : 0) + w.rng.ai.next() * 0.5;
      if (score <= best) continue;
      best = score;
      c.ai.aimX = s.x;
      c.ai.aimY = s.y;
    }
    teleExtra(c, { k: 'circle', r: 1 }, c.ai.aimX, c.ai.aimY, 0, c.atk.windup);
  },
  fire(c) {
    telesEnd(c);
    const e = c.e;
    const urn = placeProp(c.w, 'vw_brood_urn', c.ai.aimX, c.ai.aimY, e.maxHp / Math.max(1, c.def.hp));
    if (!urn) return;
    urnOwner.set(urn, { urn: urn.id, owner: e.id });
    const d = c.w.schedule(0.25, brood);
    d.ref = urn;
    d.n0 = urn.id;
    d.n1 = P(c, 'count', 2);
    d.n2 = P(c, 'cap', 9);
    d.srcId = e.id;
    d.radius = P(c, 'firstSpawn', 3);
    d.amount = P(c, 'interval', 6);
    d.abilityId = c.atk.summon ?? null;
  },
  end(c, interrupted) {
    if (interrupted) telesEnd(c);
  },
});

function urnLands(w: World, d: Delayed): void {
  if (d.teleId) w.telegraphEnd(d.teleId);
  const src = w.getAlive(d.srcId);
  if (!src || !src.ai || !src.enemyDef) return;
  const atk = d.ref as AttackCtx['atk'];
  landCtx.w = w;
  landCtx.e = src;
  landCtx.atk = atk;
  landCtx.amount = d.amount;
  enemyHitCircle(landCtx, d.x, d.y, d.radius, 1, HF.Aoe);
  w.vfx(atk.vfx ?? 'shatter_sand_urn', d.x, d.y, 0, d.radius);
  for (let k = 0; k < d.n1 && countAdds(w, src.id) < d.n2; k++) {
    const a = (k * Math.PI * 2) / Math.max(1, d.n1);
    spawnAdd(w, atk.summon ?? 'vw_buchkaefer', d.x + Math.cos(a) * 0.8, d.y + Math.sin(a) * 0.8, src);
  }
}
/** Minimal context for hits that land after the attack is over. */
const landCtx: AttackCtx = {
  w: null as unknown as World,
  e: null as unknown as Actor,
  def: null as unknown as AttackCtx['def'],
  atk: null as unknown as AttackCtx['atk'],
  ai: null as unknown as AttackCtx['ai'],
  dt: 0,
  target: null,
  amount: 0,
  p(name, dflt = 0) {
    return this.atk.params[name] ?? dflt;
  },
};
registerAttackPattern('vw_urn_throw', {
  begin(c) {
    placeCircles(c, 1, 1, 0, P(c, 'radius', 1.8), 1, c.atk.windup + P(c, 'airTime', 1));
  },
  fire(c) {
    const m = marksOf(c.ai);
    if (m.n === 0) return;
    const air = P(c, 'airTime', 1);
    const d = c.w.schedule(air, urnLands);
    d.srcId = c.e.id;
    d.x = m.x[0];
    d.y = m.y[0];
    d.radius = P(c, 'radius', 1.8);
    d.amount = c.amount;
    d.n1 = P(c, 'summonCount', 3);
    d.n2 = P(c, 'cap', 9);
    d.ref = c.atk;
    d.teleId = m.tele[0];
    m.n = 0;
    const def = DB.projectiles.find(c.atk.proj);
    if (!def) return;
    const dx = d.x - c.e.x;
    const dy = d.y - c.e.y;
    const p = spawnProjectile(c.w, def, c.e, c.e.x, c.e.y, Math.atan2(dy, dx), 0, c.atk.dtype);
    p.explodeRadius = 0;
    p.speed = Math.max(1, Math.sqrt(dx * dx + dy * dy) / air);
    aimLobbed(p, d.x, d.y);
  },
  end(c, interrupted) {
    if (interrupted) endMarks(c.w, marksOf(c.ai));
  },
});

// ── vw_mirage_split ──────────────────────────────────────────────────────────

/** Actor.s3 of a mirage: remaining hits until it dissolves (0 = the real one); Actor.s2 = seconds left. */
export function isIllusion(a: Actor): boolean {
  return a.s3 > 0;
}
registerPatternCondition('vw_mirage_split', (c) => {
  if (c.e.s3 > 0) return false;
  for (let i = 0; i < c.w.actors.length; i++) {
    const a = c.w.actors[i];
    if (a.alive && a.s3 > 0 && a.spawnedBy === c.e.id) return false;
  }
  return true;
});
const VANISH = 0.3;
registerAttackPattern('vw_mirage_split', {
  begin(c) {
    c.ai.n[7] = 0;
  },
  fire(c) {
    c.ai.n[0] = VANISH;
    c.ai.n[7] = 1;
    c.e.targetable = false;
    c.e.flags |= EntFlag.Hidden;
    c.w.vfx(c.atk.vfx ?? 'teleport_arcane_mirage', c.e.x, c.e.y, 0, 1);
  },
  active(c) {
    const e = c.e;
    const w = c.w;
    c.ai.n[0] -= c.dt;
    if (c.ai.n[0] > 0) return true;
    const bodies = Math.round(P(c, 'count', 2)) + 1;
    const real = P(c, 'shuffle', 1) > 0 ? w.rng.ai.int(0, bodies - 1) : 0;
    const x = e.x;
    const y = e.y;
    const a0 = w.rng.ai.next() * Math.PI * 2;
    const r = P(c, 'spread', 3);
    const share = e.hp / e.maxHp;
    for (let k = 0; k < bodies; k++) {
      const a = a0 + (k * Math.PI * 2) / bodies;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (k === real) {
        teleportActor(w, e, px, py);
        w.vfx(c.atk.vfx ?? 'teleport_arcane_mirage', e.x, e.y, 0, 1);
        continue;
      }
      const m = spawnEnemy(w, c.atk.summon ?? c.def.id, px, py, { spawnDelay: 0, how: 'instant', passive: true, dmgMul: 0, spawnedBy: e.id });
      if (!m) continue;
      m.xp = 0;
      m.level = e.level;
      m.hp = Math.max(1, m.maxHp * share);
      m.s3 = Math.max(1, P(c, 'illusionHp', 1));
      m.s2 = P(c, 'lifetime', 12);
      m.flags |= EntFlag.Illusion;
      if (m.ai && c.target) m.ai.targetId = c.target.id;
      w.vfx(c.atk.vfx ?? 'teleport_arcane_mirage', m.x, m.y, 0, 1);
    }
    return false;
  },
  end(c) {
    if (c.ai.n[7] <= 0) return;
    c.ai.n[7] = 0;
    c.e.targetable = true;
    c.e.flags &= ~EntFlag.Hidden;
  },
});

// ── vw_forget_ally ───────────────────────────────────────────────────────────

/** The ally a Namenloser would hide next, or null. */
function forgettable(c: AiCtx | AttackCtx, range: number, lowHp: boolean): Actor | null {
  const w = c.w;
  const e = c.e;
  let best: Actor | null = null;
  let bs = Infinity;
  const n = w.queryTargets(e.x, e.y, range, TEAM_ENEMY, scratch);
  for (let i = 0; i < n; i++) {
    const a = scratch[i];
    if (a === e || !a.enemyDef || a.boss || a.miniboss || a.enemyDef === e.enemyDef || a.s3 > 0) continue;
    if (hasStatus(a, 'invulnerable') || hasStatus(a, 'mark')) continue;
    const score = lowHp ? a.hp / a.maxHp : dist2(a.x, a.y, e.x, e.y);
    if (score < bs) {
      bs = score;
      best = a;
    }
  }
  return best;
}
registerPatternCondition('vw_forget_ally', (c, atk) => {
  const a = forgettable(c, atk.params.allyRange ?? 10, true);
  return a !== null && a.hp < a.maxHp * 0.95;
});
function watchForgotten(w: World, d: Delayed): void {
  const a = w.getAlive(d.srcId);
  if (!a) return;
  if (hasStatus(a, 'mark')) {
    removeStatusId(w, a, 'invulnerable');
    removeStatusId(w, a, 'stealth');
    if (a.ai) a.ai.gcd = Math.min(a.ai.gcd, 0.3);
    w.vfx('weak_hit', a.x, a.y, 0, a.radius, a.id);
    return;
  }
  d.amount -= 0.1;
  if (d.amount <= 0) return;
  d.fn = watchForgotten;
  d.t = 0.1;
}
registerAttackPattern('vw_forget_ally', {
  begin(c) {
    const a = forgettable(c, P(c, 'allyRange', 10), P(c, 'preferLowHp', 1) > 0);
    c.ai.n[0] = a ? a.id : 0;
    const m = marksOf(c.ai);
    m.n = 0;
    if (!a) return;
    c.e.facing = Math.atan2(a.y - c.e.y, a.x - c.e.x);
    m.tele[0] = c.w.telegraph({ k: 'rect', len: Math.sqrt(dist2(a.x, a.y, c.e.x, c.e.y)), width: 0.3 }, c.e.x, c.e.y, c.e.facing, c.atk.windup, false, undefined, 'hazard');
    m.n = 1;
  },
  fire(c) {
    const a = c.w.getAlive(c.ai.n[0]);
    if (!a || hasStatus(a, 'mark')) return;
    const dur = P(c, 'duration', 3);
    applyStatusId(c.w, a, 'invulnerable', 1, dur, c.e);
    applyStatusId(c.w, a, 'stealth', 1, dur, c.e);
    if (a.ai) a.ai.gcd = Math.max(a.ai.gcd, dur);
    c.w.vfx(c.atk.vfx ?? 'cast_arcane_forget', a.x, a.y, 0, a.radius, a.id);
    const d = c.w.schedule(0.1, watchForgotten);
    d.srcId = a.id;
    d.amount = dur;
  },
  end(c) {
    endMarks(c.w, marksOf(c.ai));
  },
});

// ── vw_glass_beam ────────────────────────────────────────────────────────────

const LENS = 'vw_sunglass_lens';
/** Longest way of a beam behind a lens. */
const BEND_RANGE = 10;
/** Work out the way of the beam: marks 0 (caster → end or lens) and 1 (lens → player). */
function traceBeam(c: AttackCtx, dir: number): void {
  const w = c.w;
  const e = c.e;
  const m = marksOf(c.ai);
  const max = P(c, 'length', 13);
  let len = P(c, 'blockedByTall', 1) > 0 ? openRay(w, e.x, e.y, dir, max) : max;
  let lx = 0;
  let ly = 0;
  let bent = false;
  if (P(c, 'refract', 0) > 0) {
    for (let i = 0; i < w.props.length; i++) {
      const p = w.props[i];
      if (!p.active || p.def.id !== LENS) continue;
      const along = (p.x - e.x) * Math.cos(dir) + (p.y - e.y) * Math.sin(dir);
      const off = Math.abs(-(p.x - e.x) * Math.sin(dir) + (p.y - e.y) * Math.cos(dir));
      if (along < 1 || along >= len || off > p.radius + 0.25) continue;
      len = along;
      lx = p.x;
      ly = p.y;
      bent = true;
    }
  }
  m.x[0] = e.x;
  m.y[0] = e.y;
  m.dir[0] = dir;
  m.len[0] = len;
  c.ai.n[3] = 1;
  if (!bent) return;
  let best: Actor | null = null;
  let bd = BEND_RANGE * BEND_RANGE;
  const n = playerTargets(w, scratch);
  for (let i = 0; i < n; i++) {
    const d = dist2(scratch[i].x, scratch[i].y, lx, ly);
    if (d < bd) {
      bd = d;
      best = scratch[i];
    }
  }
  if (!best) return;
  const out = Math.atan2(best.y - ly, best.x - lx);
  m.x[1] = lx;
  m.y[1] = ly;
  m.dir[1] = out;
  m.len[1] = openRay(w, lx, ly, out, BEND_RANGE);
  c.ai.n[3] = 2;
}
function drawBeam(c: AttackCtx, dur: number): void {
  const m = marksOf(c.ai);
  endMarks(c.w, m);
  for (let i = 0; i < c.ai.n[3]; i++) {
    m.tele[i] = c.w.telegraph({ k: 'rect', len: m.len[i], width: P(c, 'width', 0.9) }, m.x[i], m.y[i], m.dir[i], dur, true, undefined, 'danger');
    m.n = i + 1;
  }
  m.draw = c.w.time + REDRAW;
}
registerAttackPattern('vw_glass_beam', {
  begin(c) {
    traceBeam(c, c.ai.aimDir);
    drawBeam(c, c.atk.windup);
  },
  windup(c, remaining) {
    if (c.atk.windup - remaining > P(c, 'trackUntil', 0.7) || !c.target) return;
    const e = c.e;
    c.ai.aimDir = turnTowards(c.ai.aimDir, Math.atan2(c.target.y - e.y, c.target.x - e.x), 3 * c.dt);
    e.facing = c.ai.aimDir;
    if (c.w.time < marksOf(c.ai).draw) return;
    traceBeam(c, c.ai.aimDir);
    drawBeam(c, remaining);
  },
  fire(c) {
    c.ai.n[0] = P(c, 'duration', 1.2);
    c.ai.n[1] = 0;
    // the light stays exactly where it was announced
    drawBeam(c, c.ai.n[0]);
    const m = marksOf(c.ai);
    for (let i = 0; i < c.ai.n[3]; i++) c.w.vfx(c.atk.vfx ?? 'beam_fire_sunglass', m.x[i], m.y[i], m.dir[i], m.len[i], i === 0 ? c.e.id : undefined);
  },
  active(c) {
    const ai = c.ai;
    ai.n[0] -= c.dt;
    ai.n[1] -= c.dt;
    if (ai.n[1] <= 0) {
      ai.n[1] += P(c, 'tickInterval', 0.3);
      const m = marksOf(ai);
      for (let i = 0; i < ai.n[3]; i++) enemyHitLine(c, m.x[i], m.y[i], m.dir[i], m.len[i], P(c, 'width', 0.9) / 2, 1, HF.Aoe | HF.Spell);
    }
    return ai.n[0] > 0;
  },
  end(c) {
    endMarks(c.w, marksOf(c.ai));
  },
});
