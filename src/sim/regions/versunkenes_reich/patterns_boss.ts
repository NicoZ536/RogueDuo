/**
 * Attack patterns of the king (docs/regions/versunkenes_reich.md, section a):
 *   vr_decree             king: "forbidden" fields on the floor of the hall
 *   vr_maelstrom          king: whirlpool that ends in a blow to its centre
 *   vr_tide_wave          king: a wave from the far long wall across the hall
 *   vr_arena_lightning    king: all water of the hall is charged
 *   vr_eternal_audience   king (Ewige Finsternis): a drifting lane between two rows of courtiers
 */
import { ANIM_IDS, type EnemyAttackDef } from '../../../data/types';
import { DB } from '../../../data/registry';
import { Tile, type RoomLayout } from '../../api';
import { spawnZone } from '../../abilities/zones';
import { registerPatternCondition } from '../../ai/select';
import { P, livingPlayers, playerTargets, startLineWave, teleExtra, telesEnd } from '../../ai/patterns/lib';
import { HF } from '../../combat/flags';
import { pullTowards, teleportActor } from '../../core/collision';
import { TEAM_ENEMY, type Actor } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { registerAttackPattern } from '../../enemies/ai';
import { enemyHitCircle, enemyTelegraph } from '../../enemies/patterns';
import type { AttackCtx } from '../../enemies/types';
import { dealDamage } from '../../combat/damage';
import { shock } from './hazards';
import { bossParam, clearOfChair, playAnim } from './util';

const players: Actor[] = [];
const ANIM_HEAVY = ANIM_IDS.indexOf('attack_heavy');
const ARCANE = DTYPE_INDEX.arcane;

// ── vr_decree ────────────────────────────────────────────────────────────────────────────────────────────────
// params: count, countHard, hardFrom, halfLength, halfWidth, duration, tick, coverPlayers, minFree
// n[0..5] field centres · n[6] number of fields

export function decreeActive(w: World): boolean {
  for (let i = 0; i < w.zones.length; i++) if (w.zones[i].active && w.zones[i].def.id === 'vr_decree_field') return true;
  return false;
}
export function difficultyOrder(w: World): number {
  return DB.difficulties.find(w.difficultyId)?.order ?? 0;
}
registerPatternCondition('vr_decree', (c) => !decreeActive(c.w) && !audienceRunning(c.e, c.w));

/** Distance from a point to an axis-aligned rectangle (0 inside). */
function rectDist(x: number, y: number, cx: number, cy: number, hl: number, hw: number): number {
  const dx = Math.max(0, Math.abs(x - cx) - hl);
  const dy = Math.max(0, Math.abs(y - cy) - hw);
  return Math.sqrt(dx * dx + dy * dy);
}
function tagsUnder(l: RoomLayout, tags: readonly string[], cx: number, cy: number, hl: number, hw: number): number {
  let n = 0;
  for (const t of tags) {
    const p = l.tags[t];
    if (p && rectDist(p.x, p.y, cx, cy, hl, hw) <= 0) n++;
  }
  return n;
}
const PLATES = ['plate1', 'plate2'];
const WHEELS = ['wheelN', 'wheelS'];
const PLATFORMS = ['plat1', 'plat2', 'plat3', 'plat4', 'plat5', 'plat6'];

function fieldOk(c: AttackCtx, n: number, x: number, y: number, hl: number, hw: number): boolean {
  const l = c.w.layout;
  if (x - hl < 1 || y - hw < 1 || x + hl > l.w - 1 || y + hw > l.h - 1) return false;
  const chair = l.tags.chair;
  if (chair && rectDist(chair.x, chair.y, x, y, hl, hw) < bossParam(c.def, 'chair_avoidRadius', 3) + 1) return false;
  const throne = l.tags.seal;
  if (throne && x + hl > throne.x + 1 && Math.abs(y - throne.y) < hw + 4.5) return false; // never on the dais
  let plates = tagsUnder(l, PLATES, x, y, hl, hw);
  let platforms = tagsUnder(l, PLATFORMS, x, y, hl, hw);
  if (tagsUnder(l, WHEELS, x, y, hl, hw) > 0 && c.ai.phase >= 2) return false;
  for (let i = 0; i < n; i++) {
    const ox = c.ai.n[i * 2];
    const oy = c.ai.n[i * 2 + 1];
    if (Math.abs(ox - x) < hl * 2 + 1.6 && Math.abs(oy - y) < hw * 2 + 1.6) return false; // always a gap to step into
    plates += tagsUnder(l, PLATES, ox, oy, hl, hw);
    platforms += tagsUnder(l, PLATFORMS, ox, oy, hl, hw);
  }
  return plates <= 1 && platforms <= 3;
}
function placeField(c: AttackCtx, n: number, x: number, y: number, hl: number, hw: number, reach: number): boolean {
  const rng = c.w.rng.ai;
  for (let k = 0; k < 18; k++) {
    const px = k === 0 ? x : x + (rng.next() * 2 - 1) * reach;
    const py = k === 0 ? y : y + (rng.next() * 2 - 1) * reach;
    if (!fieldOk(c, n, px, py, hl, hw)) continue;
    c.ai.n[n * 2] = px;
    c.ai.n[n * 2 + 1] = py;
    return true;
  }
  return false;
}
registerAttackPattern('vr_decree', {
  begin(c) {
    const w = c.w;
    const l = w.layout;
    const hl = P(c, 'halfLength', 5);
    const hw = P(c, 'halfWidth', 3.5);
    let want = Math.min(3, Math.round(difficultyOrder(w) >= P(c, 'hardFrom', 99) ? P(c, 'countHard', 3) : P(c, 'count', 2)));
    // at least `minFree` of the hall stays open
    const floor = l.w * l.h * 0.8;
    while (want > 1 && want * hl * hw * 4 > floor * (1 - P(c, 'minFree', 0.4))) want--;
    let n = 0;
    if (P(c, 'coverPlayers', 1) > 0) {
      const alive = playerTargets(w, players);
      for (let i = 0; i < alive && n < want; i++) if (placeField(c, n, players[i].x, players[i].y, hl, hw, 2.2)) n++;
    }
    for (; n < want; n++) if (!placeField(c, n, l.tags.center.x, l.tags.center.y, hl, hw, 12)) break;
    c.ai.n[6] = n;
    for (let i = 0; i < n; i++) teleExtra(c, { k: 'rect', len: hl * 2, width: hw * 2 }, c.ai.n[i * 2] - hl, c.ai.n[i * 2 + 1], 0, c.atk.windup, false);
  },
  fire(c) {
    telesEnd(c);
    const def = DB.zones.find(c.atk.zone);
    if (!def) return;
    for (let i = 0; i < c.ai.n[6]; i++) {
      const z = spawnZone(c.w, def, c.e, c.ai.n[i * 2], c.ai.n[i * 2 + 1], P(c, 'halfLength', 5), P(c, 'duration', 6));
      z.width = P(c, 'halfWidth', 3.5);
      z.dir = 0;
      z.team = TEAM_ENEMY;
      z.amount = c.amount;
      z.dtype = c.atk.dtype;
      z.hf = HF.Aoe | HF.Proc;
      z.abilityId = c.atk.id;
      z.tickInterval = Math.max(0.2, P(c, 'tick', 0.5));
      z.tickT = 0.05;
      c.w.vfx(c.atk.vfx ?? 'rune_holy_decree', z.x, z.y, 0, z.radius, z.id);
    }
  },
  end(c) {
    telesEnd(c);
  },
});

// ── vr_maelstrom ─────────────────────────────────────────────────────────────────────────────────────────────
// params: radius, pullSpeed, pullTime, slamRadius, slamDelay, knockback · n[0] time left · n[1] slam announced

registerAttackPattern('vr_maelstrom', {
  begin(c) {
    const n = playerTargets(c.w, players);
    const t = n > 0 ? players[c.w.rng.ai.int(0, n - 1)] : c.target;
    const at = { x: t ? t.x : c.ai.aimX, y: t ? t.y : c.ai.aimY };
    clearOfChair(c.w, c.def, at, P(c, 'slamRadius', 3) * 0.5);
    c.ai.aimX = at.x;
    c.ai.aimY = at.y;
    teleExtra(c, { k: 'circle', r: P(c, 'radius', 5) }, at.x, at.y, 0, c.atk.windup, false);
  },
  fire(c) {
    telesEnd(c);
    c.ai.n[0] = P(c, 'pullTime', 2.2);
    c.ai.n[1] = 0;
    const def = DB.zones.find(c.atk.zone);
    if (def) {
      const z = spawnZone(c.w, def, c.e, c.ai.aimX, c.ai.aimY, P(c, 'radius', 5), c.ai.n[0]);
      z.team = TEAM_ENEMY;
      z.hf = HF.Proc;
    }
  },
  active(c) {
    const w = c.w;
    const ai = c.ai;
    ai.n[0] -= c.dt;
    const r = P(c, 'radius', 5);
    const n = playerTargets(w, players);
    for (let i = 0; i < n; i++) {
      const t = players[i];
      if (t.player && t.player.dashT > 0) continue;
      const dx = t.x - ai.aimX;
      const dy = t.y - ai.aimY;
      if (dx * dx + dy * dy <= r * r) pullTowards(w, t, ai.aimX, ai.aimY, P(c, 'pullSpeed', 3.2) * c.dt);
    }
    if (ai.n[1] === 0 && ai.n[0] <= P(c, 'slamDelay', 0.9)) {
      ai.n[1] = 1;
      teleExtra(c, { k: 'circle', r: P(c, 'slamRadius', 3) }, ai.aimX, ai.aimY, 0, ai.n[0], false);
      playAnim(c.e, ANIM_HEAVY, ai.n[0] + 0.4);
    }
    if (ai.n[0] > 0) return true;
    telesEnd(c);
    teleportActor(w, c.e, ai.aimX, ai.aimY);
    enemyHitCircle(c, ai.aimX, ai.aimY, P(c, 'slamRadius', 3), 1, HF.Aoe | HF.Melee);
    w.vfx('ground_crack_water', ai.aimX, ai.aimY, 0, P(c, 'slamRadius', 3), c.e.id);
    w.emit({ t: 'shake', amount: 0.5, dur: 0.3 });
    return false;
  },
  end(c) {
    telesEnd(c);
  },
});

// ── vr_tide_wave ─────────────────────────────────────────────────────────────────────────────────────────────
// params: length, width, speed, knockback · starts at the long wall the target is farther away from

registerAttackPattern('vr_tide_wave', {
  begin(c) {
    const l = c.w.layout;
    const t = c.target;
    const ty = t ? t.y : l.h / 2;
    const width = P(c, 'width', 12);
    let x = t ? t.x : l.w / 2;
    const chair = l.tags.chair;
    if (chair && Math.abs(chair.x - x) < width / 2 + 2) x = chair.x - (width / 2 + 2);
    c.ai.aimX = Math.max(1 + width / 2, Math.min(l.w - 1 - width / 2, x));
    const north = ty > l.h / 2;
    c.ai.aimY = north ? 1 : l.h - 1;
    c.ai.aimDir = north ? Math.PI / 2 : -Math.PI / 2;
    const len = Math.min(P(c, 'length', 28), l.h - 2);
    c.ai.n[0] = len;
    enemyTelegraph(c, { k: 'rect', len, width }, c.ai.aimX, c.ai.aimY, c.ai.aimDir, c.atk.windup, false);
  },
  fire(c) {
    startLineWave(c, c.ai.aimX, c.ai.aimY, c.ai.aimDir, c.ai.n[0], P(c, 'width', 12), Math.max(1, P(c, 'speed', 11)));
    c.w.vfx(c.atk.vfx ?? 'wave_water_big', c.ai.aimX, c.ai.aimY, c.ai.aimDir, P(c, 'width', 12));
  },
});

// ── vr_arena_lightning ───────────────────────────────────────────────────────────────────────────────────────
// params: duration, tick, wetBonus · n[0] time left · n[1] tick timer

/** Is the arena spell charging or running? 0 = no, 1 = warning, 2 = live. */
export function lightningState(e: Actor): number {
  const ai = e.ai;
  if (!ai || !e.enemyDef || ai.atkIdx < 0 || ai.state === 0 || ai.state === 3) return 0;
  const atk = e.enemyDef.attacks[ai.atkIdx];
  return atk && atk.pattern === 'vr_arena_lightning' ? ai.state : 0;
}
/** Is there enough open water to charge (never while the hall is drained)? */
function hallFlooded(w: World): boolean {
  const l = w.layout;
  let n = 0;
  for (let i = 0; i < l.tiles.length; i += 3) if (l.tiles[i] === Tile.Water) n++;
  return n * 3 > l.tiles.length * 0.25;
}
registerPatternCondition('vr_arena_lightning', (c) => hallFlooded(c.w));

const mark = new Uint8Array(52 * 40);
/** Cover all water cells with a handful of rectangles: the danger area is exactly the water. */
export function markWater(w: World, dur: number, minArea = 6): void {
  const l = w.layout;
  mark.fill(0);
  for (let y = 1; y < l.h - 1; y++) {
    for (let x = 1; x < l.w - 1; x++) {
      const i = y * l.w + x;
      if (mark[i] || l.tiles[i] !== Tile.Water) continue;
      let x1 = x;
      while (x1 + 1 < l.w - 1 && !mark[y * l.w + x1 + 1] && l.tiles[y * l.w + x1 + 1] === Tile.Water) x1++;
      let y1 = y;
      for (let ok = true; ok && y1 + 1 < l.h - 1; ) {
        for (let k = x; k <= x1 && ok; k++) if (mark[(y1 + 1) * l.w + k] || l.tiles[(y1 + 1) * l.w + k] !== Tile.Water) ok = false;
        if (ok) y1++;
      }
      for (let cy = y; cy <= y1; cy++) for (let cx = x; cx <= x1; cx++) mark[cy * l.w + cx] = 1;
      const bw = x1 - x + 1;
      const bh = y1 - y + 1;
      if (bw * bh < minArea) continue;
      w.telegraph({ k: 'rect', len: bw, width: bh }, x, y + bh / 2, 0, dur, true, undefined, 'hazard');
    }
  }
}

registerAttackPattern('vr_arena_lightning', {
  begin(c) {
    markWater(c.w, c.atk.windup);
    c.w.emit({ t: 'env', change: 'lk_blitz_warn', hold: 'charge', dur: c.atk.windup });
    c.w.emit({ t: 'announce', text: 'Die Leitungen laden sich auf!', sub: 'Auf die Plattformen – oder an beide Schleusenräder', style: 'warning' });
  },
  fire(c) {
    c.ai.n[0] = P(c, 'duration', 5);
    c.ai.n[1] = 0;
    markWater(c.w, c.ai.n[0]);
    c.w.emit({ t: 'env', change: 'lk_blitz_an', hold: 'charge', dur: c.ai.n[0] });
  },
  active(c) {
    const w = c.w;
    const ai = c.ai;
    ai.n[0] -= c.dt;
    ai.n[1] -= c.dt;
    if (ai.n[1] <= 0) {
      ai.n[1] += Math.max(0.2, P(c, 'tick', 0.5));
      const st = c.atk.status;
      for (let i = 0; i < w.actors.length; i++) {
        const a = w.actors[i];
        if (!a.alive || a === c.e || a.flying || a.z > 0.3 || a.passive || w.tile(a.x, a.y) !== Tile.Water) continue;
        const own = a.team === TEAM_ENEMY;
        if (a.player && a.player.dashT > 0) continue;
        shock(w, a, own ? c.amount * 0.5 : c.amount, P(c, 'wetBonus', 0.5), own ? 0 : (st?.chance ?? 0.5), st?.duration ?? 3, c.e, c.atk.id);
      }
      w.vfx(c.atk.vfx ?? 'field_lightning_water', w.layout.w / 2, w.layout.h / 2, 0, w.layout.w / 2);
    }
    return ai.n[0] > 0;
  },
  end(c) {
    c.w.emit({ t: 'env', change: 'lk_blitz_aus', hold: 'charge' });
  },
});

// ── vr_eternal_audience ──────────────────────────────────────────────────────────────────────────────────────
// params: corridorWidth, duration, driftSpeed, tick, courtiers, turnInterval
// The spell runs on its own after the cast; the king keeps fighting. State per king (one at a time).

class Audience {
  id = 0;
  left = 0;
  tick = 0;
  turn = 0;
  heading = 1;
  /** Lane centre along the drift axis. */
  at = 0;
  /** true = the lane runs north–south and drifts in x. */
  vertical = true;
  amount = 0;
  width = 7;
  /** Announced: the hall wears its light until the audience is over. */
  held = false;
}
const audiences = new WeakMap<Actor, Audience>();
export function audienceRunning(e: Actor, _w: World): boolean {
  const a = audiences.get(e);
  return !!a && a.id === e.id && a.left > 0;
}
export function endAudience(w: World, e: Actor): void {
  const a = audiences.get(e);
  if (!a) return;
  a.left = 0;
  if (!a.held) return;
  a.held = false;
  w.emit({ t: 'env', change: 'lk_ewige_audienz_ende', hold: 'audience' });
}
registerPatternCondition('vr_eternal_audience', (c) => !decreeActive(c.w) && !audienceRunning(c.e, c.w));

function audienceMarks(w: World, a: Audience, dur: number, style: 'boss' | 'hazard'): void {
  const l = w.layout;
  const lo = a.at - a.width / 2;
  const hi = a.at + a.width / 2;
  if (a.vertical) {
    if (lo > 1.2) w.telegraph({ k: 'rect', len: lo - 1, width: l.h - 2 }, 1, l.h / 2, 0, dur, true, undefined, style);
    if (hi < l.w - 1.2) w.telegraph({ k: 'rect', len: l.w - 1 - hi, width: l.h - 2 }, hi, l.h / 2, 0, dur, true, undefined, style);
  } else {
    if (lo > 1.2) w.telegraph({ k: 'rect', len: lo - 1, width: l.w - 2 }, l.w / 2, 1, Math.PI / 2, dur, true, undefined, style);
    if (hi < l.h - 1.2) w.telegraph({ k: 'rect', len: l.h - 1 - hi, width: l.w - 2 }, l.w / 2, hi, Math.PI / 2, dur, true, undefined, style);
  }
}
/** Range of the lane centre: 4 m from the walls and never across the chair. */
const range = { lo: 0, hi: 0 };
function audienceRange(w: World, a: Audience): void {
  const l = w.layout;
  const half = a.width / 2;
  const chair = l.tags.chair;
  let hi = (a.vertical ? l.w : l.h) - 1 - 4 - half;
  if (chair) hi = Math.min(hi, (a.vertical ? chair.x : chair.y) - 3 - half);
  range.lo = 5 + half;
  range.hi = Math.max(range.lo, hi);
}

registerAttackPattern('vr_eternal_audience', {
  begin(c) {
    const w = c.w;
    let a = audiences.get(c.e);
    if (!a) {
      a = new Audience();
      audiences.set(c.e, a);
    }
    a.id = c.e.id;
    a.left = 0;
    a.width = P(c, 'corridorWidth', 7);
    a.vertical = w.rng.ai.next() < 0.6;
    a.heading = w.rng.ai.next() < 0.5 ? -1 : 1;
    audienceRange(w, a);
    const { lo, hi } = range;
    // the lane opens next to the players: reachable within the warning
    const n = playerTargets(w, players);
    let mid = 0;
    for (let i = 0; i < n; i++) mid += (a.vertical ? players[i].x : players[i].y) / n;
    a.at = Math.max(lo, Math.min(hi, n > 0 ? mid : (lo + hi) / 2));
    a.amount = c.amount;
    audienceMarks(w, a, c.atk.windup, 'boss');
    a.held = true;
    w.emit({ t: 'env', change: 'lk_ewige_audienz', hold: 'audience' });
    w.emit({ t: 'announce', text: 'Ewige Audienz', sub: 'Bleibt in der Gasse des Hofstaats', style: 'warning' });
    courtRows(w, a, Math.round(P(c, 'courtiers', 12)));
  },
  fire(c) {
    const a = audiences.get(c.e);
    if (!a) return;
    a.left = P(c, 'duration', 10);
    a.tick = Math.max(0.2, P(c, 'tick', 0.5));
    a.turn = P(c, 'turnInterval', 3);
    audienceMarks(c.w, a, a.tick, 'boss');
  },
  end(c, interrupted) {
    if (interrupted) endAudience(c.w, c.e);
  },
});
/** The courtiers are scenery: the renderer places its figures at these points. */
function courtRows(w: World, a: Audience, count: number): void {
  const len = (a.vertical ? w.layout.h : w.layout.w) - 4;
  const per = Math.max(1, Math.floor(count / 2));
  for (let k = 0; k < per; k++) {
    const s = 2 + (len * (k + 0.5)) / per;
    for (const side of [-1, 1]) {
      const o = a.at + (side * a.width) / 2;
      w.vfx('court_row', a.vertical ? o : s, a.vertical ? s : o, a.vertical ? (side > 0 ? Math.PI : 0) : (side > 0 ? -Math.PI / 2 : Math.PI / 2), 1);
    }
  }
}

/** Per tick of the king while the audience lasts (called by his enemy script). */
export function stepAudience(w: World, e: Actor, dt: number): void {
  const a = audiences.get(e);
  if (!a || a.id !== e.id || a.left <= 0) return;
  const attacks = e.enemyDef ? e.enemyDef.attacks : [];
  let atk: EnemyAttackDef | null = null;
  for (let i = 0; i < attacks.length && !atk; i++) if (attacks[i].pattern === 'vr_eternal_audience') atk = attacks[i];
  if (!atk) return;
  audienceRange(w, a);
  const lo = range.lo;
  const hi = range.hi;
  a.turn -= dt;
  if (a.turn <= 0) {
    a.turn += atk.params.turnInterval ?? 3;
    a.heading = -a.heading;
  }
  a.at += a.heading * (atk.params.driftSpeed ?? 2.2) * dt;
  if (a.at < lo || a.at > hi) {
    a.at = Math.max(lo, Math.min(hi, a.at));
    a.heading = -a.heading;
  }
  a.left -= dt;
  a.tick -= dt;
  // the last beat and the end need not fall into the same tick
  if (a.tick > 0) {
    if (a.left <= 0) endAudience(w, e);
    return;
  }
  const step = Math.max(0.2, atk.params.tick ?? 0.5);
  a.tick += step;
  const n = livingPlayers(w) > 0 ? playerTargets(w, players) : 0;
  for (let i = 0; i < n; i++) {
    const t = players[i];
    if (Math.abs((a.vertical ? t.x : t.y) - a.at) <= a.width / 2 + t.radius) continue;
    dealDamage(w, e, t, a.amount, ARCANE, HF.Aoe | HF.Unavoidable | HF.NoCrit | HF.Proc, atk.id, null);
  }
  if (a.left > 0) {
    audienceMarks(w, a, step, 'boss');
    courtRows(w, a, atk.params.courtiers ?? 12);
  } else endAudience(w, e);
}
