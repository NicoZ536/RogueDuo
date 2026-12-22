/**
 * Hazard scripts of the Versunkenes Königreich (docs/regions/versunkenes_reich.md, section d):
 *   vr_current              strips that push along HazardInst.dir; every sluice wheel of the room reverses them
 *   vr_flood                the water level of the room rises and falls (one instance per room, r = 0 = whole room)
 *   vr_moving_platform      rafts and lifts on rails; they carry whoever stands on them
 *   vr_electrified_water    basins that are charged in pulses
 *   vr_deep_water           the fall rule for Tile.Pit (one instance per room with deep water, r = 0)
 *
 * `vr_current` and `vr_electrified_water` extend the generic scripts 'current' / 'electrified_water': they can be
 * switched and triggered from outside (arena mechanics) and mark their danger area on the ground.
 */
import { STATUS_IDS } from '../../../shared/ids';
import { Tile } from '../../api';
import { dealDamage, PROP_HIT } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { applyStatus, hasStatus } from '../../combat/status';
import { moveActor } from '../../core/collision';
import { TEAM_ENEMY, type Actor, type Interactable } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import { keepRoomState } from '../../core/room_state';
import type { World } from '../../core/world';
import { enemyDmgLevelMul } from '../../enemies/scaling';
import { circleBlocked, pushOutOfTiles } from '../../movement';
import { telegraphShape } from '../../world/hazard_util';
import { actorsInHazard, registerHazardScript, type HazardRuntime } from '../../world/hazards';
import { FALL_DEFAULTS, deepAhead, dunk, resetDrown, setFallRules, stepDeepWater, wade, wash, washNow, washPlan, type WashPlan } from './water';

const inside: Actor[] = [];
const SHOCK = STATUS_IDS.indexOf('shock');
const HAZARD_HIT = HF.Unavoidable | HF.NoReact | HF.Proc;

/** Param of an active expedition modifier with this script (product / fallback handled by the caller). */
export function modParam(w: World, script: string, name: string, dflt: number): number {
  for (let i = 0; i < w.modifiers.length; i++) {
    const d = w.modifiers[i].def;
    if (d.script === script && d.params && d.params[name] !== undefined) return d.params[name];
  }
  return dflt;
}

// ── currents ─────────────────────────────────────────────────────────────────────────────────────────────────
// params: speed, flipWithSluice, flipWarn, flyingImmune, dashImmune · HazardInst.phase < 0 = starts switched off

const CUR_ON = 0;
const CUR_FLIP = 1;
const CUR_OFF = 2;
const CUR_WARN = 3;

/** Announce a lane for `warn` seconds, then let it run for `duration` seconds (arena valves). */
export function openLane(w: World, h: HazardRuntime, warn: number, duration: number, speed: number): void {
  h.state = CUR_WARN;
  h.t = warn;
  h.n[1] = duration;
  h.n[2] = speed;
  telegraphShape(w, h, warn);
  w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: warn, dir: h.inst.dir ?? 0 });
}
export function closeLane(w: World, h: HazardRuntime): void {
  if (h.state === CUR_OFF) return;
  h.state = CUR_OFF;
  w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
}
export function laneRunning(h: HazardRuntime): boolean {
  return h.state === CUR_ON || h.state === CUR_FLIP;
}

/** Reverse every current of the room after `flipWarn` seconds. Returns false while a reversal is running. */
export function flipCurrents(w: World): boolean {
  let any = false;
  for (let i = 0; i < w.hazards.length; i++) {
    const h = w.hazards[i];
    if (h.def.script !== 'vr_current' || h.state !== CUR_ON || !(h.def.params.flipWithSluice > 0)) continue;
    h.state = CUR_FLIP;
    h.t = h.def.params.flipWarn ?? 2;
    any = true;
    w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: h.t, dir: h.inst.dir ?? 0 });
  }
  return any;
}

/** Levers tagged 'sluice*' of the room turn the currents; they are live while the room is being fought over. */
function useSluice(w: World, it: Interactable, player: number): void {
  if (!flipCurrents(w)) return;
  it.on = !it.on;
  w.vfx('burst_water', it.x, it.y, 0, 1.5);
  w.emit({ t: 'sfx', id: 'sfx_vr_sluice_turn', x: it.x, y: it.y });
  w.emit({ t: 'float', text: 'Die Strömung kehrt um!', x: it.x, y: it.y - 0.6, style: 'info' });
  void player;
}
function stepSluices(w: World): void {
  const live = w.run.phase === 'combat';
  for (let i = 0; i < w.interactables.length; i++) {
    const it = w.interactables[i];
    if (!it.active || !it.tag.startsWith('sluice') || it.def.kind !== 'lever') continue;
    if (it.onUse !== useSluice) {
      it.onUse = useSluice;
      it.prompt = 'Schleusenrad drehen';
    }
    it.usable = live;
    it.highlight = live;
  }
}
function firstCurrent(w: World): HazardRuntime | null {
  for (let i = 0; i < w.hazards.length; i++) if (w.hazards[i].def.script === 'vr_current') return w.hazards[i];
  return null;
}

registerHazardScript('vr_current', {
  init(_w, h) {
    h.state = (h.inst.phase ?? 0) < 0 ? CUR_OFF : CUR_ON;
    h.t = 0;
    h.n[1] = 0; // seconds the lane still runs (0 = for good)
    h.n[2] = h.def.params.speed ?? 3;
  },
  step(w, h, dt) {
    if (w.tick % 15 === 0 && firstCurrent(w) === h) stepSluices(w);
    if (h.state === CUR_OFF) return;
    if (h.state === CUR_WARN) {
      h.t -= dt;
      if (h.t > 0) return;
      h.state = CUR_ON;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: h.n[1], dir: h.inst.dir ?? 0 });
    } else if (h.state === CUR_FLIP) {
      h.t -= dt;
      if (h.t <= 0) {
        h.state = CUR_ON;
        // the layout keeps the new direction, so that a client that joins later sees it, too
        h.inst.dir = (h.inst.dir ?? 0) + Math.PI;
        w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dir: h.inst.dir });
      }
    }
    if (h.n[1] > 0) {
      h.n[1] -= dt;
      if (h.n[1] <= 0) {
        closeLane(w, h);
        return;
      }
    }
    const n = actorsInHazard(w, h, inside);
    if (n === 0) return;
    const dir = h.inst.dir ?? 0;
    const cx = Math.cos(dir);
    const cy = Math.sin(dir);
    const step = h.n[2] * dt;
    for (let i = 0; i < n; i++) {
      const a = inside[i];
      if (a.kbFactor <= 0 || a.z > 0.2 || (a.player && a.player.dashT > 0 && (h.def.params.dashImmune ?? 1) > 0)) continue;
      const deep = deepAhead(w, a.x, a.y, cx, cy, a.radius + 0.1);
      if (deep > 0) {
        dunk(w, a, a.x + cx * (deep + 0.3), a.y + cy * (deep + 0.3));
        continue;
      }
      moveActor(w, a, cx * step * a.kbFactor, cy * step * a.kbFactor);
    }
  },
});

// ── flood ────────────────────────────────────────────────────────────────────────────────────────────────────
// params: period, highTime, warn, slow, wetDuration, startHigh · HazardInst.phase = seconds into the cycle
// HazardInst.r <= 0 covers the whole room, otherwise the rectangle is the area that can be flooded

export const FLOOD_LOW = 0;
export const FLOOD_WARN_UP = 1;
export const FLOOD_HIGH = 2;
export const FLOOD_WARN_DOWN = 3;

interface FloodData {
  plan: WashPlan;
  low: number;
  high: number;
  warn: number;
  told: boolean;
}
/**
 * Fords: planks laid over low ground (no water beside them), and every plank way marked with a layout tag 'ford*'.
 * All other bridges are high enough to stay dry.
 */
export function fordCells(tiles: Uint8Array, lw: number, lh: number, tags?: Record<string, { x: number; y: number }>): Uint8Array {
  const out = new Uint8Array(tiles.length);
  const seen = new Uint8Array(tiles.length);
  const q: number[] = [];
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] !== Tile.Bridge || seen[i]) continue;
    q.length = 0;
    q.push(i);
    seen[i] = 1;
    let high = false;
    let low = false;
    let marked = false;
    for (let k = 0; k < q.length; k++) {
      const c = q[k];
      for (const o of [-1, 1, -lw, lw]) {
        const n = c + o;
        if (n < 0 || n >= lw * lh) continue;
        const t = tiles[n];
        if (t === Tile.Pit || t === Tile.Water) high = true;
        else if (t === Tile.FloorAlt) low = true;
        else if (t === Tile.Bridge && !seen[n]) {
          seen[n] = 1;
          q.push(n);
        }
      }
    }
    for (const k in tags) if (k.startsWith('ford') && q.includes(Math.floor(tags[k].y) * lw + Math.floor(tags[k].x))) marked = true;
    if (marked || (low && !high)) for (const c of q) out[c] = 1;
  }
  return out;
}

export function floodState(w: World): number {
  for (let i = 0; i < w.hazards.length; i++) if (w.hazards[i].def.script === 'vr_flood') return w.hazards[i].state;
  return -1;
}

registerHazardScript('vr_flood', {
  init(w, h) {
    const l = w.layout;
    const p = h.def.params;
    const inst = h.inst;
    const whole = inst.r <= 0;
    const ford = fordCells(l.tiles, l.w, l.h, l.tags);
    const cells: number[] = [];
    for (let y = 1; y < l.h - 1; y++) {
      for (let x = 1; x < l.w - 1; x++) {
        if (!whole && (Math.abs(x + 0.5 - inst.x) > inst.r || Math.abs(y + 0.5 - inst.y) > (inst.h ?? inst.r))) continue;
        const c = y * l.w + x;
        if (l.tiles[c] === Tile.FloorAlt || ford[c]) cells.push(c);
      }
    }
    const period = (p.period ?? 20) * modParam(w, 'vr_mod_spring_tide', 'floodPeriodMul', 1);
    const warn = p.warn ?? 3;
    // both warnings and a moment of low water always fit into the cycle
    const high = Math.min((p.highTime ?? 8) * modParam(w, 'vr_mod_spring_tide', 'highTimeMul', 1), period - warn - 1.5);
    const d: FloodData = { plan: washPlan(l.tiles, l.w, cells, (t) => t === Tile.Water || t === Tile.Pit), low: period - high, high, warn, told: false };
    h.data = d;
    h.t = (inst.phase ?? 0) % period;
    h.state = FLOOD_LOW;
    if ((p.startHigh ?? 0) > 0 || h.t >= d.low) {
      h.t = Math.max(0, h.t - d.low);
      h.state = FLOOD_HIGH;
      // nobody saw it rise: the layout says so, and the next warning means falling water
      inst.state = 'on';
      keepRoomState(l, { t: 'env', change: 'vr_flood_high', hold: 'water' });
      washNow(w, d.plan, Tile.Water);
    }
  },
  step(w, h, dt) {
    const d = h.data as FloodData;
    if (d.plan.cells.length === 0) return;
    h.t += dt;
    if (h.state === FLOOD_LOW && h.t >= d.low - d.warn) announceTide(w, h, d, FLOOD_WARN_UP);
    else if (h.state === FLOOD_WARN_UP && h.t >= d.low) {
      h.state = FLOOD_HIGH;
      h.t = 0;
      wash(w, d.plan, Tile.Water);
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: d.high });
      w.emit({ t: 'env', change: 'vr_flood_high', hold: 'water' });
    } else if (h.state === FLOOD_HIGH && h.t >= d.high - d.warn) announceTide(w, h, d, FLOOD_WARN_DOWN);
    else if (h.state === FLOOD_WARN_DOWN && h.t >= d.high) {
      h.state = FLOOD_LOW;
      h.t = 0;
      wash(w, d.plan, -1);
      w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
      w.emit({ t: 'env', change: 'vr_flood_low', hold: 'water' });
    }
    if (h.state >= FLOOD_HIGH) {
      h.acc += dt;
      if (h.acc >= 0.25) {
        h.acc = 0;
        wade(w, 'high');
      }
    }
  },
});
function announceTide(w: World, h: HazardRuntime, d: FloodData, state: number): void {
  h.state = state;
  const up = state === FLOOD_WARN_UP;
  w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: d.warn });
  w.emit({ t: 'sfx', id: 'sfx_vr_flood_bell' });
  if (!d.told && w.run.phase === 'combat') {
    d.told = true;
    w.emit({ t: 'announce', text: 'Die Pegelglocken läuten', sub: up ? 'Das Wasser steigt' : 'Das Wasser fällt', style: 'warning' });
  }
}

// ── rafts ────────────────────────────────────────────────────────────────────────────────────────────────────
// params: speed, dockTime, halfSize, departWarn, fallDamagePct, resetInvuln
// HazardInst: x / y first stop, r half edge, dir rail direction (one of the four axes), h rail length, phase

interface RaftData {
  /** Cells the raft can ever cover, their own tile and the tile the raft puts there. */
  cells: Int32Array;
  orig: Uint8Array;
  cover: Uint8Array;
  /** Currently covered? */
  on: Uint8Array;
  half: number;
  cx: number;
  cy: number;
  dock: number;
  warn: number;
  /** Held in place (the arena drains the hall). */
  held: boolean;
}
const RAFT_DOCK = 0;
const RAFT_MOVE = 1;

/** Position of a raft along its rail in metres. */
export function raftAt(h: HazardRuntime, out: { x: number; y: number }): void {
  const d = h.data as RaftData;
  out.x = h.inst.x + d.cx * h.n[0];
  out.y = h.inst.y + d.cy * h.n[0];
}
const at = { x: 0, y: 0 };

function paintRaft(w: World, h: HazardRuntime, quiet: boolean): boolean {
  const d = h.data as RaftData;
  const lw = w.layout.w;
  raftAt(h, at);
  let changed = false;
  for (let i = 0; i < d.cells.length; i++) {
    const c = d.cells[i];
    const x = c % lw;
    const y = (c / lw) | 0;
    // every cell the raft touches carries weight: standing on its edge is always standing on wood
    const want = x + 1 > at.x - d.half + 0.02 && x < at.x + d.half - 0.02 && y + 1 > at.y - d.half + 0.02 && y < at.y + d.half - 0.02 ? 1 : 0;
    if (want === d.on[i]) continue;
    d.on[i] = want;
    changed = true;
    const tile = want ? d.cover[i] : d.orig[i];
    if (quiet) w.layout.tiles[c] = tile;
    else w.setTile(x, y, tile);
  }
  return changed;
}

registerHazardScript('vr_moving_platform', {
  init(w, h) {
    const l = w.layout;
    const inst = h.inst;
    const half = inst.r > 0 ? inst.r : (h.def.params.halfSize ?? 1.5);
    const dir = inst.dir ?? 0;
    const cx = Math.round(Math.cos(dir));
    const cy = Math.round(Math.sin(dir));
    const len = inst.h ?? 4;
    const x0 = Math.floor(Math.min(inst.x, inst.x + cx * len) - half + 0.02);
    const x1 = Math.ceil(Math.max(inst.x, inst.x + cx * len) + half - 0.02);
    const y0 = Math.floor(Math.min(inst.y, inst.y + cy * len) - half + 0.02);
    const y1 = Math.ceil(Math.max(inst.y, inst.y + cy * len) + half - 0.02);
    const cells: number[] = [];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (x > 0 && y > 0 && x < l.w - 1 && y < l.h - 1 && l.tiles[y * l.w + x] !== Tile.Wall) cells.push(y * l.w + x);
    const orig = new Uint8Array(cells.length);
    const cover = new Uint8Array(cells.length);
    cells.forEach((c, i) => {
      orig[i] = l.tiles[c];
      // over deep water the raft is a piece of bridge, in the flooded hall a dry slab
      cover[i] = orig[i] === Tile.Pit || orig[i] === Tile.Bridge ? Tile.Bridge : Tile.FloorAlt;
    });
    h.data = { cells: Int32Array.from(cells), orig, cover, on: new Uint8Array(cells.length), half, cx, cy, dock: h.def.params.dockTime ?? 2.5, warn: h.def.params.departWarn ?? 1, held: false } satisfies RaftData;
    h.n[0] = 0; // position along the rail
    h.n[1] = 1; // heading
    h.n[2] = 0; // departure announced
    h.n[3] = h.def.params.speed ?? 2.5;
    h.state = RAFT_DOCK;
    h.t = inst.phase ?? 0;
    paintRaft(w, h, true);
  },
  step(w, h, dt) {
    const d = h.data as RaftData;
    const len = h.inst.h ?? 4;
    if (d.held) return;
    h.t += dt;
    if (h.state === RAFT_DOCK) {
      const dock = d.dock;
      const warn = d.warn;
      if (h.n[2] === 0 && h.t >= dock - warn) {
        h.n[2] = 1;
        w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: warn });
      }
      if (h.t < dock) return;
      h.t = 0;
      h.n[2] = 0;
      h.state = RAFT_MOVE;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: len / h.n[3], dir: (h.inst.dir ?? 0) + (h.n[1] > 0 ? 0 : Math.PI) });
    }
    // moving: passengers first (they are the ones whose centre is on the raft), then the raft itself
    raftAt(h, at);
    const x0 = at.x;
    const y0 = at.y;
    let step = h.n[3] * dt * h.n[1];
    if (h.n[0] + step >= len) step = len - h.n[0];
    else if (h.n[0] + step <= 0) step = -h.n[0];
    h.n[0] += step;
    const mx = d.cx * step;
    const my = d.cy * step;
    let riders = 0;
    for (let k = 0; k < w.actors.length; k++) {
      const a = w.actors[k];
      if (!a.alive || a.flying || a.z > 0.2 || (a.player && a.player.dashT > 0)) continue;
      if (Math.abs(a.x - x0) > d.half || Math.abs(a.y - y0) > d.half) continue;
      inside[riders++] = a;
    }
    const changed = paintRaft(w, h, false);
    for (let k = 0; k < riders; k++) {
      const a = inside[k];
      const room = Math.max(0.1, d.half - a.radius - 0.03);
      // carried along; nobody is ground off at the leading or trailing edge
      a.x = d.cx !== 0 ? clampTo(a.x + mx, x0 + mx, room) : a.x;
      a.y = d.cy !== 0 ? clampTo(a.y + my, y0 + my, room) : a.y;
      if (circleBlocked(w.layout, a.x, a.y, a.radius, false)) pushOutOfTiles(a, a.radius, w.layout, false);
    }
    inside.length = 0;
    if (changed) {
      // somebody with one foot on the raft and his weight on the quay steps back
      for (let k = 0; k < w.actors.length; k++) {
        const a = w.actors[k];
        if (!a.alive || a.flying || a.z > 0.2 || (a.player && a.player.dashT > 0)) continue;
        if (Math.abs(a.x - x0) > d.half + 1.2 || Math.abs(a.y - y0) > d.half + 1.2) continue;
        if (circleBlocked(w.layout, a.x, a.y, a.radius, false)) pushOutOfTiles(a, a.radius, w.layout, false);
      }
    }
    if (h.n[0] >= len - 1e-6 || h.n[0] <= 1e-6) {
      h.n[1] = h.n[0] > len / 2 ? -1 : 1;
      h.state = RAFT_DOCK;
      h.t = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
    }
  },
});
/** Rafts of the arena: own pace and starting point along the rail. */
export function tuneRaft(w: World, h: HazardRuntime, o: { speed: number; dock: number; start: number }): void {
  const d = h.data as RaftData;
  h.n[3] = o.speed;
  d.dock = o.dock;
  h.n[0] = Math.max(0, Math.min(h.inst.h ?? 4, o.start));
  h.n[1] = 1;
  paintRaft(w, h, false);
}
export function holdRafts(w: World, on: boolean): void {
  for (let i = 0; i < w.hazards.length; i++) if (w.hazards[i].def.script === 'vr_moving_platform') (w.hazards[i].data as RaftData).held = on;
}
/** Put the rafts back on top after the ground below them changed (rising water). */
export function repaintRafts(w: World): void {
  for (let i = 0; i < w.hazards.length; i++) {
    const h = w.hazards[i];
    if (h.def.script !== 'vr_moving_platform') continue;
    const d = h.data as RaftData;
    const lw = w.layout.w;
    for (let k = 0; k < d.cells.length; k++) if (d.on[k]) w.setTile(d.cells[k] % lw, (d.cells[k] / lw) | 0, d.cover[k]);
  }
}
function clampTo(v: number, c: number, r: number): number {
  return v < c - r ? c - r : v > c + r ? c + r : v;
}

// ── electrified basins ───────────────────────────────────────────────────────────────────────────────────────
// params: period, warn, active, tick, coeff (× hazard damage unit), wetBonus, shockChance, shockDuration
// HazardInst.phase < 0 = never on its own (arena mechanics trigger it)

const EL_IDLE = 0;
const EL_WARN = 1;
const EL_LIVE = 2;

/** Hazard damage unit: one standard enemy hit of the room level. */
export function hazardUnit(w: World): number {
  return PROP_HIT * enemyDmgLevelMul(w.enemyLevel);
}

/** Charge a basin from outside: warning, then `active` seconds of current with `coeff`. */
export function chargeBasin(w: World, h: HazardRuntime, warn: number, active: number, coeff: number): void {
  if (h.state !== EL_IDLE) return;
  h.state = EL_WARN;
  h.t = warn;
  h.n[0] = active;
  h.n[1] = coeff;
  telegraphShape(w, h, warn);
  w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: warn });
  w.emit({ t: 'sfx', id: 'sfx_vr_basin_charge', x: h.inst.x, y: h.inst.y });
}
export function basinIdle(h: HazardRuntime): boolean {
  return h.state === EL_IDLE;
}
/** Seconds until the basin strikes (Infinity = not charging). */
export function basinDue(h: HazardRuntime): number {
  return h.state === EL_LIVE ? 0 : h.state === EL_WARN ? h.t : Infinity;
}
export function resetBasin(w: World, h: HazardRuntime): void {
  if (h.state === EL_IDLE) return;
  h.state = EL_IDLE;
  h.t = 0;
  w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
}

/** One shock on everybody standing in water inside the basin. */
function shockBasin(w: World, h: HazardRuntime): void {
  const p = h.def.params;
  const n = actorsInHazard(w, h, inside);
  for (let i = 0; i < n; i++) {
    const a = inside[i];
    if (a.boss || a.miniboss || w.tile(a.x, a.y) !== Tile.Water) continue;
    shock(w, a, h.n[1] * hazardUnit(w), p.wetBonus ?? 0.5, p.shockChance ?? 1, p.shockDuration ?? 3, null);
  }
}
/** Lightning through water: extra damage for the soaked, no further status reactions (the source is a hazard). */
export function shock(w: World, a: Actor, amount: number, wetBonus: number, chance: number, duration: number, src: Actor | null, abilityId: string | null = null): void {
  let dmg = amount * (1 + (hasStatus(a, 'wet') ? wetBonus : 0));
  // the unit is tuned for players; regular enemies have far more hp and lose a fixed share
  if (a.team === TEAM_ENEMY && !a.elite) dmg = Math.max(dmg, a.maxHp * 0.08);
  dealDamage(w, src, a, dmg, DTYPE_INDEX.lightning, HAZARD_HIT | HF.NoCrit | HF.Aoe, abilityId, null);
  if (a.alive && (chance >= 1 || w.rng.world.next() < chance)) applyStatus(w, a, SHOCK, 1, duration, src, true);
}

registerHazardScript('vr_electrified_water', {
  init(w, h) {
    const period = (h.def.params.period ?? 6) * modParam(w, 'vr_mod_live_wires', 'pulsePeriodMul', 1);
    h.data = { period: Math.max((h.def.params.warn ?? 1.5) + (h.def.params.active ?? 1) + 0.5, period) };
    h.acc = 0;
    h.state = EL_IDLE;
    // time until the first charge; the phase staggers the basins of a room
    h.t = (h.inst.phase ?? 0) < 0 ? -1 : 0;
    h.n[2] = (h.inst.phase ?? 0) < 0 ? -1 : (h.inst.phase ?? 0);
  },
  step(w, h, dt) {
    const p = h.def.params;
    if (h.state === EL_IDLE) {
      if (h.n[2] < 0) return;
      h.n[2] -= dt;
      if (h.n[2] >= 0) return;
      const period = (h.data as { period: number }).period;
      h.n[2] += period;
      chargeBasin(w, h, p.warn ?? 1.5, p.active ?? 1, p.coeff ?? 1);
      // while it charges and discharges the clock keeps running
      h.n[2] -= (p.warn ?? 1.5) + (p.active ?? 1);
      if (h.n[2] < 0.2) h.n[2] = 0.2;
      return;
    }
    if (h.state === EL_WARN) {
      h.t -= dt;
      if (h.t > 0) return;
      h.state = EL_LIVE;
      h.t = h.n[0];
      h.acc = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: h.t });
      w.vfx('field_lightning_water', h.inst.x, h.inst.y, 0, h.inst.r);
      shockBasin(w, h);
      return;
    }
    h.acc += dt;
    h.t -= dt;
    const tick = p.tick ?? 0.5;
    if (h.acc >= tick && h.t > 0.02) {
      h.acc -= tick;
      shockBasin(w, h);
    }
    if (h.t <= 0) resetBasin(w, h);
  },
});

// ── deep water ───────────────────────────────────────────────────────────────────────────────────────────────

registerHazardScript('vr_deep_water', {
  init(w, h) {
    const p = h.def.params;
    resetDrown(w);
    setFallRules(w, {
      fallDamagePct: p.fallDamagePct ?? FALL_DEFAULTS.fallDamagePct,
      resetDelay: p.resetDelay ?? FALL_DEFAULTS.resetDelay,
      resetInvuln: p.resetInvuln ?? FALL_DEFAULTS.resetInvuln,
      enemyDamagePct: p.enemyDamagePct ?? FALL_DEFAULTS.enemyDamagePct,
    });
  },
  step(w, _h, dt) {
    stepDeepWater(w, dt);
  },
});

/** Hazard runtimes of the room by HazardDef id, in layout order (fills `out`). */
export function hazardsOf(w: World, def: string, out: HazardRuntime[]): number {
  let n = 0;
  for (let i = 0; i < w.hazards.length; i++) if (w.hazards[i].inst.def === def) out[n++] = w.hazards[i];
  out.length = n;
  return n;
}
