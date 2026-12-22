/**
 * Malgrath's own attack patterns (docs/regions/aschelande.md, section a):
 *   al_marschallsturm        library 'charge' that ends in a shock ring
 *   al_kettenzug             chain throw: pulls, stuns, continues with EnemyAttackDef.chain only after a hit
 *   al_salve                 volleys of the wall archers in lanes with wandering gaps
 *   al_brandmal              marks players; the mark burns a trail behind them
 *   al_appell                soldiers step out of the gates in line
 *   al_appell_scheiterhaufen soldiers who march into the pyre (New Game Plus)
 * The arena casts of phase III are in ./malgrath_pyre.ts.
 */
import { DB } from '../../../data/registry';
import type { EnemyAttackDef } from '../../../data/types';
import { STATUS_IDS } from '../../../shared/ids';
import { P, atkStatuses, countAdds, freeTelegraph, playerTargets, startWave, teleExtra, telesEnd } from '../../ai/patterns/lib';
import { registerPatternCondition } from '../../ai/select';
import { dealDamage, killActor } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { applyHitStatuses } from '../../combat/hits';
import { applyStatus } from '../../combat/status';
import { findFreeSpot, pullTowards } from '../../core/collision';
import { TEAM_PLAYER, type Actor, type Delayed, type StatusOnHit } from '../../core/entities';
import { DTYPE_INDEX, S } from '../../core/stats';
import type { World } from '../../core/world';
import { registerAttackPattern } from '../../enemies/ai';
import { enemyStrike, enemyTelegraph } from '../../enemies/patterns';
import { spawnEnemy } from '../../enemies/spawn';
import type { AttackCtx } from '../../enemies/types';
import { MARCHER } from './enemies';
import { addLevel, libPattern } from './patterns';
import { dist2, hostileZone, tagOf } from './util';
import { yardOf } from './yard';

const scratch: Actor[] = [];
const players: Actor[] = [];
const STUN = STATUS_IDS.indexOf('stun');

// ── al_marschallsturm ────────────────────────────────────────────────────────

const charge = libPattern('charge');
registerAttackPattern('al_marschallsturm', {
  begin(c) {
    charge.begin?.(c);
  },
  windup(c, remaining) {
    charge.windup?.(c, remaining);
  },
  fire(c) {
    charge.fire(c);
    // announce the ring where the run will end; n[5..6] = point, n[7] = sim time of the announcement
    const e = c.e;
    const ai = c.ai;
    const cx = Math.cos(ai.aimDir);
    const cy = Math.sin(ai.aimDir);
    let len = P(c, 'length', 16);
    for (let d = 0.5; d < len; d += 0.5) {
      if (c.w.shotBlocked(e.x + cx * (d + e.radius), e.y + cy * (d + e.radius))) len = d;
    }
    ai.n[5] = e.x + cx * len;
    ai.n[6] = e.y + cy * len;
    ai.n[7] = c.w.time;
    teleExtra(c, { k: 'ring', r: P(c, 'ringRadius', 7), inner: P(c, 'ringInner', 1.5) }, ai.n[5], ai.n[6], 0, len / Math.max(2, P(c, 'speed', 18)) + 0.3, false);
  },
  active(c) {
    if (charge.active && charge.active(c)) return true;
    const e = c.e;
    const ai = c.ai;
    telesEnd(c);
    const r = P(c, 'ringRadius', 7);
    const inner = P(c, 'ringInner', 1.5);
    // stopped elsewhere, or too early to read the ring: announce it again at the real place
    const known = dist2(e.x, e.y, ai.n[5], ai.n[6]) < 1 ? c.w.time - ai.n[7] : 0;
    const wait = Math.max(0, 0.45 - known);
    if (wait > 0) freeTelegraph(c, { k: 'ring', r, inner }, e.x, e.y, 0, wait);
    startWave(c, e.x, e.y, inner, r, Math.max(1, P(c, 'ringSpeed', 10)), wait, P(c, 'ringDmg', 0.8) / Math.max(0.01, c.atk.dmg));
    c.w.vfx('nova_fire_big', e.x, e.y, 0, r, e.id);
    return false;
  },
  end(c) {
    telesEnd(c);
  },
});

// ── al_kettenzug ─────────────────────────────────────────────────────────────

registerAttackPattern('al_kettenzug', {
  begin(c) {
    enemyTelegraph(c, { k: 'rect', len: P(c, 'length', 16) + c.e.radius, width: P(c, 'width', 1.4) }, c.e.x, c.e.y, c.ai.aimDir, c.atk.windup, true);
  },
  fire(c) {
    const e = c.e;
    const w = c.w;
    const L = P(c, 'length', 16) + e.radius;
    const half = P(c, 'width', 1.4) / 2;
    const cx = Math.cos(c.ai.aimDir);
    const cy = Math.sin(c.ai.aimDir);
    const n = w.queryTargets(e.x + (cx * L) / 2, e.y + (cy * L) / 2, L / 2 + half, TEAM_PLAYER, scratch);
    const to = P(c, 'pullTo', 3) + e.radius;
    let caught = 0;
    for (let i = 0; i < n; i++) {
      const t = scratch[i];
      const rx = t.x - e.x;
      const ry = t.y - e.y;
      const along = rx * cx + ry * cy;
      if (along < 0 || along > L + t.radius || Math.abs(-rx * cy + ry * cx) > half + t.radius) continue;
      if (enemyStrike(c, t, 1, HF.Ranged) <= 0) continue; // dashed through
      caught++;
      const d = Math.sqrt(rx * rx + ry * ry);
      if (d > to) pullTowards(w, t, e.x, e.y, d - to);
      if (t.alive && P(c, 'stun', 0) > 0) applyStatus(w, t, STUN, 1, P(c, 'stun', 0.5), e);
    }
    // a throw into the void has no follow-up
    if (caught === 0 && P(c, 'chainOnHitOnly', 1) > 0) c.ai.noChain = true;
    w.vfx(c.atk.vfx ?? 'al_chain_pull', e.x, e.y, c.ai.aimDir, L, e.id);
  },
});

// ── al_salve ─────────────────────────────────────────────────────────────────

/** One order "Feuer!": allocated once per attack, shared by its volleys. */
interface Salvo {
  atk: EnemyAttackDef;
  statuses: readonly StatusOnHit[] | null;
  lanes: number;
  width: number;
  pitch: number;
  length: number;
  left: number;
  interval: number;
  shift: number;
  /** Lateral offset of the first lane's centre from the reference point. */
  off: number;
  ids: number[];
}
function laneX(d: Delayed, off: number): number {
  return d.x - Math.sin(d.dir) * off - Math.cos(d.dir) * d.radius * 0.5;
}
function laneY(d: Delayed, off: number): number {
  return d.y + Math.cos(d.dir) * off - Math.sin(d.dir) * d.radius * 0.5;
}
function announceVolley(w: World, d: Delayed, s: Salvo, dur: number): void {
  for (let k = 0; k < s.lanes; k++) {
    const off = s.off + k * s.pitch;
    s.ids[k] = w.telegraph({ k: 'rect', len: s.length, width: s.width }, laneX(d, off), laneY(d, off), d.dir, dur, true, undefined, 'boss');
  }
}
function volley(w: World, d: Delayed): void {
  const s = d.ref as Salvo;
  for (let k = 0; k < s.lanes; k++) w.telegraphEnd(s.ids[k]);
  const src = w.getAlive(d.srcId);
  if (!src) return;
  const cx = Math.cos(d.dir);
  const cy = Math.sin(d.dir);
  const n = playerTargets(w, players);
  for (let i = 0; i < n; i++) {
    const t = players[i];
    const lat = -(t.x - d.x) * cy + (t.y - d.y) * cx;
    for (let k = 0; k < s.lanes; k++) {
      if (Math.abs(lat - (s.off + k * s.pitch)) > s.width / 2 + t.radius * 0.5) continue;
      dealDamage(w, src, t, d.amount, DTYPE_INDEX[s.atk.dtype], HF.Aoe | HF.Ranged, s.atk.id, null);
      if (s.statuses && t.alive) applyHitStatuses(w, src, t, s.statuses);
      break; // once per volley
    }
  }
  for (let k = 0; k < s.lanes; k++) w.vfx(s.atk.vfx ?? 'al_volley_rain', laneX(d, s.off + k * s.pitch), laneY(d, s.off + k * s.pitch), d.dir, s.length);
  s.left--;
  if (s.left <= 0) return;
  // the pattern of lanes wanders sideways; the next volley gets its own announcement
  s.off += s.shift;
  announceVolley(w, d, s, s.interval);
  d.fn = volley;
  d.t = s.interval;
}
const WALLS = ['wall_e', 'wall_s', 'wall_w', 'wall_n'] as const;
registerAttackPattern('al_salve', {
  begin(c) {
    const w = c.w;
    const n = playerTargets(w, players);
    let mx = 0;
    let my = 0;
    for (let i = 0; i < n; i++) {
      mx += players[i].x / n;
      my += players[i].y / n;
    }
    const centre = tagOf(w, 'center');
    if (n === 0) {
      mx = centre.x;
      my = centre.y;
    }
    // from the wall farthest from the players, straight across the yard
    let dir = 0;
    let far = -1;
    for (let k = 0; k < WALLS.length; k++) {
      const p = w.layout.tags[WALLS[k]];
      const d = p ? dist2(p.x, p.y, mx, my) : k === 0 ? 0 : -1;
      if (d <= far) continue;
      far = d;
      dir = (k * Math.PI) / 2 + Math.PI;
    }
    const lanes = Math.max(1, Math.round(P(c, 'lanes', 4)));
    const width = P(c, 'laneWidth', 3);
    const pitch = width + P(c, 'gapWidth', 3);
    const s: Salvo = {
      atk: c.atk,
      statuses: atkStatuses(c.atk),
      lanes,
      width,
      pitch,
      length: P(c, 'length', 40),
      left: Math.max(1, Math.round(P(c, 'volleys', 3))),
      interval: Math.max(0.6, P(c, 'volleyInterval', 1.1)),
      shift: P(c, 'shift', 3) * (w.rng.ai.next() < 0.5 ? -1 : 1),
      off: -((lanes - 1) / 2) * pitch + (w.rng.ai.next() - 0.5) * pitch,
      ids: new Array<number>(lanes).fill(0),
    };
    const d = w.schedule(c.atk.windup, volley);
    d.srcId = c.e.id;
    // reference point: lanes are laid out around the players, but always span the yard along the axis
    const cx = Math.cos(dir);
    const cy = Math.sin(dir);
    const lat = -(mx - centre.x) * cy + (my - centre.y) * cx;
    d.x = centre.x - cy * lat;
    d.y = centre.y + cx * lat;
    d.dir = dir;
    d.radius = s.length;
    d.amount = c.amount;
    d.abilityId = c.atk.id;
    d.ref = s;
    announceVolley(w, d, s, c.atk.windup);
  },
  windup(c) {
    const t = c.target;
    const e = c.e;
    if (!t) return;
    const dx = t.x - e.x;
    const dy = t.y - e.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    e.facing = Math.atan2(dy, dx);
    if (d < e.radius + t.radius + 2) return;
    c.ai.moveX = dx / d;
    c.ai.moveY = dy / d;
    c.ai.moveMul = P(c, 'moveFactor', 0.5);
  },
  fire() {
    /* the volleys run on their own timer */
  },
  end(c, interrupted) {
    // the order was never given: no volley
    if (!interrupted) return;
    for (let i = 0; i < c.w.delayed.length; i++) {
      const d = c.w.delayed[i];
      if (d.fn !== volley || d.srcId !== c.e.id) continue;
      const s = d.ref as Salvo;
      for (let k = 0; k < s.lanes; k++) c.w.telegraphEnd(s.ids[k]);
      d.fn = null;
    }
  },
});

// ── al_brandmal ──────────────────────────────────────────────────────────────

/**
 * The trail ignites `armTime` after the runner has passed: whoever keeps moving, even while attacking, has it behind him.
 * n0 = marked player, n1 = seconds left, n2 = drop interval, x/y = last drop, ref = attack.
 */
function brandStep(w: World, d: Delayed): void {
  const src = w.getAlive(d.srcId);
  const t = w.getAlive(d.n0);
  if (!src || !t || t.downed) return;
  const atk = d.ref as EnemyAttackDef;
  const p = atk.params;
  const gap = p.spacing ?? 1.6;
  if (dist2(t.x, t.y, d.x, d.y) >= gap * gap) {
    d.x = t.x;
    d.y = t.y;
    hostileZone(w, atk.zone, src, t.x, t.y, p.zoneRadius ?? 0, p.zoneDuration ?? 0, src.stats[S.weaponDamage] * (p.zoneDmg ?? 0.35), atk.id, p.armTime ?? 1.1);
  }
  d.n1 -= d.n2;
  if (d.n1 <= 0) return;
  d.fn = brandStep;
  d.t = d.n2;
}
const BRAND = 'al_brandmal';
registerAttackPattern(BRAND, {
  begin(c) {
    const w = c.w;
    const ai = c.ai;
    const n = playerTargets(w, players);
    const order = diffOrder(c);
    const marks = n > 1 && order >= P(c, 'marksHardMinDifficulty', 99) ? P(c, 'marksHard', 2) : P(c, 'marks', 1);
    const first = n > 1 && w.rng.ai.next() < 0.5 ? 1 : 0;
    ai.n[0] = 0;
    for (let k = 0; k < marks && k < n; k++) {
      const t = players[(first + k) % n];
      ai.n[1 + k] = t.id;
      ai.n[0]++;
      const id = w.telegraph({ k: 'circle', r: P(c, 'burstRadius', 2.5) }, t.x, t.y, 0, c.atk.windup, true, t.id, 'boss');
      ai.n[4 + k] = id;
      w.emit({ t: 'float', text: n > 1 ? 'Brandmal – weg vom Partner!' : 'Brandmal!', x: t.x, y: t.y - 1, style: 'bad' });
    }
  },
  fire(c) {
    const w = c.w;
    const ai = c.ai;
    const r = P(c, 'burstRadius', 2.5);
    for (let k = 0; k < ai.n[0]; k++) {
      const t = w.getAlive(ai.n[1 + k]);
      if (!t || t.downed) continue;
      const n = playerTargets(w, players);
      for (let i = 0; i < n; i++) {
        const o = players[i];
        if (o !== t && dist2(o.x, o.y, t.x, t.y) <= (r + o.radius) * (r + o.radius)) enemyStrike(c, o, 1, HF.Aoe);
      }
      w.vfx(c.atk.vfx ?? 'al_brandmal_mark', t.x, t.y, 0, r, t.id);
      const d = w.schedule(P(c, 'dropInterval', 0.25), brandStep);
      d.srcId = c.e.id;
      d.n0 = t.id;
      d.n1 = P(c, 'duration', 5);
      d.n2 = Math.max(0.1, P(c, 'dropInterval', 0.25));
      d.x = t.x;
      d.y = t.y;
      d.abilityId = c.atk.id;
      d.ref = c.atk;
    }
  },
  end(c, interrupted) {
    if (interrupted) for (let k = 0; k < c.ai.n[0]; k++) c.w.telegraphEnd(c.ai.n[4 + k]);
  },
});

/** Same order as EnemyAttackDef.minDifficulty (0 Wanderer … 3 Verdammnis). */
function diffOrder(c: AttackCtx): number {
  const d = DB.difficulties.find(c.w.difficultyId);
  return d ? d.order : 0;
}

// ── al_appell / al_appell_scheiterhaufen ─────────────────────────────────────

const GATES = ['gate1', 'gate2', 'gate3', 'gate4'] as const;

/** A soldier steps through a gate: ref = attack, n0 = marching speed factor (0 = he fights), n1 = cap. */
function stepOut(w: World, d: Delayed): void {
  const src = w.getAlive(d.srcId);
  const atk = d.ref as EnemyAttackDef;
  if (!src || !atk.summon || countAdds(w, src.id) >= d.n1) return;
  const spot = findFreeSpot(w, d.x, d.y, 0.45, 3);
  const e = spawnEnemy(w, atk.summon, spot.x, spot.y, { level: addLevel(w, src), spawnedBy: src.id, how: 'portal', spawnDelay: 0.4 });
  if (!e || !e.ai) return;
  e.xp = 0;
  e.facing = d.dir;
  if (d.n0 > 0) {
    e.s1 = d.n0 / Math.max(0.1, e.baseSpeed);
    e.ai.arch = MARCHER;
  }
}
function callSoldier(c: AttackCtx, x: number, y: number, dir: number, delay: number, march: number): void {
  const w = c.w;
  const d = w.schedule(delay, stepOut);
  d.srcId = c.e.id;
  d.x = x;
  d.y = y;
  d.dir = dir;
  d.ref = c.atk;
  d.n0 = march;
  d.n1 = P(c, 'cap', 6);
  w.telegraph({ k: 'circle', r: 0.9 }, x, y, 0, delay, false, undefined, 'danger');
}
const notFull = (c: { w: World; e: Actor }, atk: EnemyAttackDef): boolean => countAdds(c.w, c.e.id) < (atk.params.cap ?? 6);
registerPatternCondition('al_appell', notFull);
registerPatternCondition('al_appell_scheiterhaufen', (c, atk) => countAdds(c.w, c.e.id) === 0 && notFull(c, atk));

registerAttackPattern('al_appell', {
  fire(c) {
    const w = c.w;
    const count = Math.max(1, Math.round(P(c, 'count', 4)));
    const spacing = P(c, 'spacing', 2.2);
    const centre = tagOf(w, 'center');
    // two gates, the ones farthest from the players
    const n = playerTargets(w, players);
    let a = 0;
    let b = 1;
    let da = -1;
    let db = -1;
    for (let k = 0; k < GATES.length; k++) {
      const g = w.layout.tags[GATES[k]];
      if (!g) continue;
      let near = Infinity;
      for (let i = 0; i < n; i++) near = Math.min(near, dist2(players[i].x, players[i].y, g.x, g.y));
      if (near > da) {
        b = a;
        db = da;
        a = k;
        da = near;
      } else if (near > db) {
        b = k;
        db = near;
      }
    }
    const half = Math.ceil(count / 2);
    for (let i = 0; i < count; i++) {
      const g = w.layout.tags[GATES[i < half ? a : b]] ?? centre;
      const size = i < half ? half : count - half;
      const slot = i < half ? i : i - half;
      const dir = Math.atan2(centre.y - g.y, centre.x - g.x);
      const off = (slot - (size - 1) / 2) * spacing;
      callSoldier(c, g.x - Math.sin(dir) * off + Math.cos(dir), g.y + Math.cos(dir) * off + Math.sin(dir), dir, Math.max(0.6, P(c, 'spawnDelay', 1)), 0);
    }
    w.vfx(c.atk.vfx ?? 'spawn_fire', c.e.x, c.e.y, 0, 2, c.e.id);
  },
});
registerAttackPattern('al_appell_scheiterhaufen', {
  fire(c) {
    const w = c.w;
    const centre = tagOf(w, 'center');
    const count = Math.max(1, Math.round(P(c, 'count', 4)));
    w.emit({ t: 'announce', text: 'Der Reihe nach', sub: 'Haltet sie vom Scheiterhaufen fern!', style: 'warning' });
    for (let i = 0; i < count; i++) {
      const g = w.layout.tags[GATES[i % GATES.length]] ?? centre;
      callSoldier(c, g.x, g.y, Math.atan2(centre.y - g.y, centre.x - g.x), 0.8, P(c, 'marchSpeed', 2.2));
    }
  },
});
/** Marchers who reach the pyre burn and add a log (called by the yard mechanic). */
export function burnMarchers(w: World, boss: Actor, reach: number): void {
  const centre = tagOf(w, 'center');
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (!a.alive || a.spawnedBy !== boss.id || !a.ai || a.ai.arch !== MARCHER || dist2(a.x, a.y, centre.x, centre.y) > reach * reach) continue;
    yardOf(boss).logs++;
    w.vfx('explosion_fire', a.x, a.y, 0, 1.2);
    w.emit({ t: 'float', text: 'Ein Scheit mehr', x: a.x, y: a.y, style: 'bad' });
    killActor(w, a, null);
  }
}
