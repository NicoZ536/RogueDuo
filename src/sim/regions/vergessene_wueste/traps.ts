/**
 * Machinery of the buried archive: the hidden traps of the crypts (hz_hidden_trap*, one disarm lever per room) and
 * the shelves that ride on rails (hz_shifting_room).
 */
import { Tile } from '../../api';
import { applyStatusId } from '../../combat/status';
import { findFreeSpot, moveActor, teleportActor } from '../../core/collision';
import type { Actor, Interactable } from '../../core/entities';
import type { World } from '../../core/world';
import { distToSegment, inCone } from '../../../shared/math';
import { registerHazardScript, hazardContains, type HazardRuntime } from '../../world/hazards';
import { cellsOf, setCells } from '../../world/hazard_util';
import { echoTime, piece } from '../versunkenes_reich/util';
import { DEG, bindProp, dist2, moveProp, openRay, pctHit } from './util';

// ── disarm lever ─────────────────────────────────────────────────────────────

/** Seconds a soul echo holds the lever. */
const ECHO_HOLD = 20;
interface Lever {
  room: number;
  tick: number;
  it: Interactable | null;
  until: number;
  /** Player who still stands at the lever he pulled (-1 = nobody). */
  holder: number;
  safe: boolean;
}
const levers = new WeakMap<World, Lever>();
/** Are the traps of this room asleep? (updated once per tick by the first trap that asks) */
export function trapsAsleep(w: World): boolean {
  let s = levers.get(w);
  if (!s || s.room !== w.layout.roomId) {
    s = { room: w.layout.roomId, tick: -1, it: null, until: 0, holder: -1, safe: false };
    levers.set(w, s);
  }
  if (s.tick === w.tick) return s.safe;
  s.tick = w.tick;
  if (!s.it || !s.it.active) {
    s.it = piece(w, 'disarm', 'lever');
    if (s.it) {
      const lever = s;
      s.it.prompt = 'Fallen entschärfen';
      s.it.onUse = (world, _it, player) => {
        lever.holder = player;
        lever.until = world.time + echoTime(world, ECHO_HOLD);
        world.emit({ t: 'float', text: 'Fallen entschärft', x: _it.x, y: _it.y, style: 'good' });
      };
    }
  }
  if (s.holder >= 0) {
    const p = w.players[s.holder];
    if (!p || !p.up || !s.it || dist2(p.actor.x, p.actor.y, s.it.x, s.it.y) > 2.2 * 2.2) s.holder = -1;
  }
  const safe = s.holder >= 0 || w.time < s.until;
  if (safe !== s.safe) {
    s.safe = safe;
    if (s.it) s.it.on = safe;
    w.emit({ t: 'env', change: safe ? 'vw_traps_off' : 'vw_traps_on', hold: 'traps' });
  }
  return safe;
}

// ── hidden traps ─────────────────────────────────────────────────────────────

const ARROWS = 0;
const BLADE = 1;
const ARMED = 0;
const TELL = 1;
const FIRING = 2;
const SPENT = 3;
interface Trap {
  x: number;
  y: number;
  dir: number;
  len: number;
  /** Trapdoor cells and what they were. */
  cells: number[];
  was: number[];
}
const scratch: Actor[] = [];
function onPlate(w: World, h: HazardRuntime): boolean {
  const r = h.def.params.plateRadius ?? 0.8;
  const n = w.queryTargets(h.inst.x, h.inst.y, r, -1, scratch);
  for (let i = 0; i < n; i++) {
    const a = scratch[i];
    if (!a.flying && a.z < 0.3 && dist2(a.x, a.y, h.inst.x, h.inst.y) <= r * r) return true;
  }
  return false;
}
function hurt(w: World, h: HazardRuntime, a: Actor): void {
  const p = h.def.params;
  if (a.invulnT > 0) return;
  pctHit(w, a, p.dmgPctMaxHp ?? 0.1);
  if (a.alive && h.def.status && w.rng.world.next() < (p.bleedChance ?? 0)) applyStatusId(w, a, h.def.status, 1, 4, null);
}
function volley(w: World, h: HazardRuntime): void {
  const d = h.data as Trap;
  const p = h.def.params;
  const kind = p.kind ?? 0;
  const ex = d.x + Math.cos(d.dir) * d.len;
  const ey = d.y + Math.sin(d.dir) * d.len;
  const r = kind === BLADE ? (p.radius ?? 4.5) : d.len / 2 + 1;
  const n = w.queryTargets(kind === BLADE ? d.x : (d.x + ex) / 2, kind === BLADE ? d.y : (d.y + ey) / 2, r, -1, scratch);
  for (let i = 0; i < n; i++) {
    const a = scratch[i];
    if (kind === BLADE) {
      if (inCone(d.x, d.y, d.dir, ((p.angle ?? 120) / 2) * DEG, r, a.x, a.y, a.radius)) hurt(w, h, a);
    } else if (distToSegment(a.x, a.y, d.x, d.y, ex, ey) <= (p.width ?? 1.4) / 2 + a.radius) hurt(w, h, a);
  }
  w.vfx(kind === BLADE ? 'slash_physical_wide' : 'cast_physical_trap', d.x, d.y, d.dir, kind === BLADE ? r : d.len);
}
function tell(w: World, h: HazardRuntime, dur: number): void {
  const d = h.data as Trap;
  const p = h.def.params;
  const kind = p.kind ?? 0;
  if (kind === BLADE) w.telegraph({ k: 'cone', r: p.radius ?? 4.5, half: ((p.angle ?? 120) / 2) * DEG }, d.x, d.y, d.dir, dur, true, undefined, 'danger');
  else if (kind === ARROWS) w.telegraph({ k: 'rect', len: d.len, width: p.width ?? 1.4 }, d.x, d.y, d.dir, dur, true, undefined, 'danger');
  else w.telegraph({ k: 'rect', len: h.inst.r * 2, width: (h.inst.h ?? h.inst.r) * 2 }, h.inst.x - h.inst.r, h.inst.y, 0, dur, true, undefined, 'danger');
}
function fall(w: World, h: HazardRuntime): void {
  const d = h.data as Trap;
  const inst = h.inst;
  setCells(w, d.cells, Tile.Pit);
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (!a.alive || a.flying || a.downed || !hazardContains(inst, a.x, a.y)) continue;
    if (a.boss || a.miniboss) continue;
    pctHit(w, a, h.def.params.dmgPctMaxHp ?? 0.15);
    w.vfx('burst_sand', a.x, a.y, 0, 1);
    if (!a.alive) continue;
    // back at the rim, on the side he came from
    const m = inst.r + (inst.h ?? inst.r) + 1;
    const dx = a.x - inst.x;
    const dy = a.y - inst.y;
    const l = Math.hypot(dx, dy) || 1;
    const spot = findFreeSpot(w, inst.x + (dx / l) * m, inst.y + (dy / l) * m, a.radius, 6);
    teleportActor(w, a, spot.x, spot.y);
  }
}
registerHazardScript('vw_hidden_trap', {
  init(w, h) {
    const p = h.def.params;
    const kind = p.kind ?? 0;
    const dir = h.inst.dir ?? 0;
    const d: Trap = { x: h.inst.x, y: h.inst.y, dir, len: 0, cells: [], was: [] };
    if (kind === ARROWS) {
      // the lane runs through the plate, from the nearest wall behind it
      const len = p.length ?? 12;
      const back = openRay(w, h.inst.x, h.inst.y, dir + Math.PI, len / 2);
      d.x -= Math.cos(dir) * back;
      d.y -= Math.sin(dir) * back;
      d.len = Math.min(len, back + openRay(w, h.inst.x, h.inst.y, dir, len - back));
    } else if (kind === BLADE) {
      const back = Math.min(1.6, openRay(w, h.inst.x, h.inst.y, dir + Math.PI, 1.6));
      d.x -= Math.cos(dir) * back;
      d.y -= Math.sin(dir) * back;
    } else {
      d.cells = cellsOf(w, h, (t) => t === Tile.Floor || t === Tile.FloorAlt);
      for (const c of d.cells) d.was.push(w.layout.tiles[c]);
    }
    h.data = d;
    h.state = ARMED;
    h.t = 0;
  },
  step(w, h, dt) {
    const p = h.def.params;
    const kind = p.kind ?? 0;
    h.t += dt;
    if (h.state === ARMED) {
      if (((w.tick + h.inst.id) & 3) !== 0 || trapsAsleep(w) || !onPlate(w, h)) return;
      h.state = TELL;
      h.t = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: p.delay ?? 0.8 });
      tell(w, h, p.delay ?? 0.8);
    } else if (h.state === TELL) {
      if (h.t < (p.delay ?? 0.8)) return;
      h.state = FIRING;
      h.t = 0;
      h.n[0] = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: kind > BLADE ? (p.openTime ?? 10) : 1 });
      if (kind > BLADE) fall(w, h);
      else volley(w, h);
    } else if (h.state === FIRING) {
      if (kind > BLADE) {
        if (h.t < (p.openTime ?? 10)) return;
        const d = h.data as Trap;
        for (let k = 0; k < d.cells.length; k++) w.setTile(d.cells[k] % w.layout.w, (d.cells[k] / w.layout.w) | 0, d.was[k]);
      } else {
        const gap = kind === BLADE ? (p.swingInterval ?? 0.9) : (p.volleyInterval ?? 0.25);
        if (h.t < gap) return;
        h.t -= gap;
        h.n[0]++;
        if (h.n[0] < (kind === BLADE ? (p.swings ?? 2) : (p.volleys ?? 3))) {
          volley(w, h);
          return;
        }
      }
      h.state = SPENT;
      h.t = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
    } else if (h.t >= (p.rearm ?? 8)) h.state = ARMED;
  },
});

// ── hz_shifting_room ─────────────────────────────────────────────────────────

const REST = 0;
const NOTICE = 1;
const RIDE = 2;
const RAIL_SHELF = 'vw_bookshelf_rail';
/** Seconds until a blocked group tries again. */
const RETRY = 1;
export interface Rail {
  idx: number[];
  /** Positions of the shelves at offset 0. */
  x: number[];
  y: number[];
  r: number[];
  /** Length of the ride in metres, current offset and stop. */
  travel: number;
  off: number;
  stop: number;
  wait: number;
  cycle: number;
}
/** HazardInst.phase of a rail that only moves on demand (arenas). */
export const ON_DEMAND = -1;
export function railOf(h: HazardRuntime): Rail {
  return h.data as Rail;
}
/** Start the announcement now (arena mechanics); false while the group is already under way. */
export function callRail(w: World, h: HazardRuntime): boolean {
  const d = h.data as Rail;
  if (h.state !== REST || d.idx.length === 0 || d.travel < 0.5) return false;
  const p = h.def.params;
  h.state = NOTICE;
  h.t = 0;
  d.stop = (d.stop + 1) % (2 * Math.max(1, (p.positions ?? 2) - 1));
  const announce = p.announce ?? 3;
  w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: announce, dir: h.inst.dir });
  const to = target(h);
  const dir = h.inst.dir ?? 0;
  for (let k = 0; k < d.idx.length; k++) {
    w.telegraph({ k: 'circle', r: d.r[k] }, d.x[k] + Math.cos(dir) * to, d.y[k] + Math.sin(dir) * to, 0, announce, true, undefined, 'hazard');
  }
  return true;
}
/** Offset of the stop the group rides to: there and back again. */
function target(h: HazardRuntime): number {
  const d = h.data as Rail;
  const last = Math.max(1, (h.def.params.positions ?? 2) - 1);
  const k = d.stop <= last ? d.stop : 2 * last - d.stop;
  return (d.travel * k) / last;
}
/** Shove everyone out of the way of a shelf at (x, y); false if somebody has a wall behind him. */
function shove(w: World, x: number, y: number, r: number, dx: number, dy: number, step: number): number {
  let hit = 0;
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (!a.alive || a.flying) continue;
    const min = r + a.radius + 0.02;
    if (dist2(a.x, a.y, x, y) >= min * min) continue;
    hit = Math.max(hit, 1);
    const px = a.x;
    const py = a.y;
    // sideways out of the way if he stands off the axis, else straight ahead
    const lat = -(a.x - x) * dy + (a.y - y) * dx;
    const side = Math.abs(lat) > r * 0.35 ? Math.sign(lat) : 0;
    moveActor(w, a, dx * step - dy * side * step, dy * step + dx * side * step);
    if (dist2(a.x, a.y, px, py) < (step * step) / 16) return 2;
  }
  return hit;
}
registerHazardScript('vw_shifting_room', {
  init(w, h) {
    const inst = h.inst;
    const dir = inst.dir ?? 0;
    const cx = Math.cos(dir);
    const cy = Math.sin(dir);
    const d: Rail = { idx: [], x: [], y: [], r: [], travel: 0, off: 0, stop: 0, wait: 0, cycle: 0 };
    h.data = d;
    let lead = -Infinity;
    for (let i = 0; i < w.layout.props.length; i++) {
      const p = w.layout.props[i];
      if (p.def !== RAIL_SHELF || !hazardContains(inst, p.x, p.y)) continue;
      const e = bindProp(w, i);
      if (!e) continue;
      d.idx.push(i);
      d.x.push(p.x);
      d.y.push(p.y);
      d.r.push(e.radius);
      lead = Math.max(lead, (p.x - inst.x) * cx + (p.y - inst.y) * cy + e.radius);
    }
    if (d.idx.length === 0) return;
    const half = Math.abs(cx) * inst.r + Math.abs(cy) * (inst.h ?? inst.r);
    d.travel = Math.max(0, half - lead);
    h.t = inst.phase ?? 0;
    w.rebuildShotGrid();
  },
  step(w, h, dt) {
    const d = h.data as Rail;
    if (d.idx.length === 0) return;
    const p = h.def.params;
    if (h.state === REST) {
      if ((h.inst.phase ?? 0) === ON_DEMAND) return;
      h.t += dt;
      if (h.t >= (p.interval ?? 20) - (p.announce ?? 3) - (p.moveTime ?? 1.5)) callRail(w, h);
      return;
    }
    if (h.state === NOTICE) {
      h.t += dt;
      if (h.t < (p.announce ?? 3)) return;
      h.state = RIDE;
      h.t = 0;
      d.wait = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: p.moveTime ?? 1.5, dir: h.inst.dir });
      return;
    }
    if (d.wait > 0) {
      d.wait -= dt;
      return;
    }
    const goal = target(h);
    const sign = goal >= d.off ? 1 : -1;
    const dir = h.inst.dir ?? 0;
    const cx = Math.cos(dir) * sign;
    const cy = Math.sin(dir) * sign;
    const speed = Math.max(1, d.travel / (p.moveTime ?? 1.5));
    let step = Math.min(speed * dt, Math.abs(goal - d.off));
    const slow = (p.pushSpeed ?? 3) * dt;
    for (let k = 0; k < d.idx.length; k++) {
      const s = w.layout.props[d.idx[k]];
      const got = shove(w, s.x + cx * step, s.y + cy * step, d.r[k], cx, cy, slow);
      if (got === 2) {
        d.wait = RETRY; // never crushes anybody
        return;
      }
      if (got === 1) step = Math.min(step, slow);
    }
    d.off += step * sign;
    d.cycle++;
    const done = Math.abs(goal - d.off) < 0.01;
    const say = done || d.cycle % 6 === 0;
    const ox = Math.cos(dir) * d.off;
    const oy = Math.sin(dir) * d.off;
    for (let k = 0; k < d.idx.length; k++) moveProp(w, d.idx[k], d.x[k] + ox, d.y[k] + oy, w.layout.props[d.idx[k]].rot, say);
    if (say) w.rebuildShotGrid();
    if (!done) return;
    h.state = REST;
    h.t = 0;
    w.roomSerial++; // walkers look for new ways
    w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
  },
});
