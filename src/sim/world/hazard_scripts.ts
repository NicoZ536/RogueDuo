/**
 * Generic hazard script library. Region hazards are (mostly) data: a HazardDef picks one of these scripts and
 * tunes it through `params`. Shared parameter vocabulary (all optional):
 *
 *   dmgPctMaxHp | pctMaxHp   damage per hit as a fraction of the victim's max hp (bosses 1/10)
 *   dmg                      damage per hit in multiples of a standard enemy hit of the room level
 *   flat                     flat damage (scaled with the room's enemy level)
 *   enemyPctMaxHp            damage to enemies instead of the above (only with HazardDef.affectsEnemies)
 *   statusDuration, statusStacks, statusChance      for HazardDef.status
 *   tick | interval          seconds between hits while something is active
 *   period, warn, active     cycle lengths (seconds); `warn` is the telegraph time
 *
 * Scripts (see docs/WORLD_GUIDE.md for the full parameter list of each):
 *   periodic_zone, eruption, current, quicksand, snare, darkness, cloud, collapse, tile_toggle, shifting_walls,
 *   freezing, teleporter, gravity_well, electrified_water, random_strike, slippery
 * plus 'damage_zone' / 'periodic' from ./hazards.ts.
 *
 * State lives in HazardRuntime (t, state, acc, n[0..3], data). Nothing is allocated per tick.
 */
import { STATUS_IDS } from '../../shared/ids';
import { Tile } from '../api';
import { addBuff } from '../combat/buffs';
import { dealDamage, PROP_HIT } from '../combat/damage';
import { HF } from '../combat/flags';
import { applyStatus, hasStatus } from '../combat/status';
import { moveActor, pullTowards, teleportActor } from '../core/collision';
import { TEAM_ENEMY, TEAM_PLAYER, type Actor } from '../core/entities';
import { DTYPE_INDEX } from '../core/stats';
import type { World } from '../core/world';
import { enemyDmgLevelMul } from '../enemies/scaling';
import { pushOutOfTiles, tileBlocksMove } from '../movement';
import type { StatMod } from '../../data/types';
import { actorsInHazard, hazardContains, registerHazardScript, type HazardRuntime } from './hazards';

const inside: Actor[] = [];
const HIT_FLAGS = HF.Unavoidable | HF.NoReact | HF.Proc;

/** One hazard hit with the shared damage / status vocabulary. `mul` scales the damage. */
export function hazardStrike(w: World, h: HazardRuntime, a: Actor, mul = 1): void {
  const p = h.def.params;
  let amount: number;
  if (a.team === TEAM_ENEMY && p.enemyPctMaxHp !== undefined) amount = p.enemyPctMaxHp * a.maxHp * (a.boss ? 0.1 : 1);
  else amount = (p.dmgPctMaxHp ?? p.pctMaxHp ?? 0) * a.maxHp * (a.boss ? 0.1 : 1) + ((p.dmg ?? 0) * PROP_HIT + (p.flat ?? 0)) * enemyDmgLevelMul(w.enemyLevel);
  amount *= mul;
  if (amount > 0) dealDamage(w, null, a, amount, DTYPE_INDEX[h.def.dtype ?? 'physical'], HIT_FLAGS, null, null);
  if (h.def.status && a.alive) {
    const chance = p.statusChance ?? 1;
    if (chance >= 1 || w.rng.world.next() < chance) applyStatus(w, a, STATUS_IDS.indexOf(h.def.status), p.statusStacks ?? 1, p.statusDuration ?? 0, null);
  }
}

function strikeAll(w: World, h: HazardRuntime, mul = 1): number {
  const n = actorsInHazard(w, h, inside);
  for (let i = 0; i < n; i++) hazardStrike(w, h, inside[i], mul);
  return n;
}

function telegraphShape(w: World, h: HazardRuntime, dur: number): void {
  const i = h.inst;
  if (i.shape === 'circle') w.telegraph({ k: 'circle', r: i.r }, i.x, i.y, 0, dur, true, undefined, 'hazard');
  else {
    const rot = i.rot ?? 0;
    w.telegraph({ k: 'rect', len: i.r * 2, width: (i.h ?? i.r) * 2 }, i.x - Math.cos(rot) * i.r, i.y - Math.sin(rot) * i.r, rot, dur, true, undefined, 'hazard');
  }
}

/** Cell indices of the layout covered by the hazard shape (cell centres). */
function cellsOf(w: World, h: HazardRuntime, filter?: (tile: number) => boolean): number[] {
  const l = w.layout;
  const i = h.inst;
  const bound = i.shape === 'circle' ? i.r : Math.sqrt(i.r * i.r + (i.h ?? i.r) * (i.h ?? i.r));
  const out: number[] = [];
  for (let cy = Math.max(1, Math.floor(i.y - bound)); cy <= Math.min(l.h - 2, Math.ceil(i.y + bound)); cy++) {
    for (let cx = Math.max(1, Math.floor(i.x - bound)); cx <= Math.min(l.w - 2, Math.ceil(i.x + bound)); cx++) {
      if (!hazardContains(i, cx + 0.5, cy + 0.5)) continue;
      const c = cy * l.w + cx;
      if (!filter || filter(l.tiles[c])) out.push(c);
    }
  }
  return out;
}

function setCells(w: World, cells: readonly number[], tile: number): void {
  const lw = w.layout.w;
  for (let k = 0; k < cells.length; k++) w.setTile(cells[k] % lw, (cells[k] / lw) | 0, tile);
}

/** Push grounded actors out of cells that just became blocking. */
function evictActors(w: World): void {
  const l = w.layout;
  for (let k = 0; k < w.actors.length; k++) {
    const a = w.actors[k];
    if (!a.alive || a.flying) continue;
    const cx = Math.floor(a.x);
    const cy = Math.floor(a.y);
    if (cx < 0 || cy < 0 || cx >= l.w || cy >= l.h) continue;
    if (l.tiles[cy * l.w + cx] === Tile.Wall) {
      pushOutOfTiles(a, a.radius, l, false);
      a.vx = a.vy = 0;
    }
  }
}

// ── periodic_zone: permanent damage area ─────────────────────────────────────
// params: tick, enterDmg (multiplier for the first hit after entering), + shared damage / status vocabulary
registerHazardScript('periodic_zone', {
  step(w, h, dt) {
    h.acc += dt;
    const tick = h.def.params.tick ?? h.def.params.interval ?? 0.5;
    if (h.acc < tick) return;
    h.acc -= tick;
    const n = strikeAll(w, h, h.state === 0 && h.def.params.enterDmg ? h.def.params.enterDmg / Math.max(0.01, h.def.params.dmg ?? 1) : 1);
    h.state = n > 0 ? 1 : 0;
  },
});

// ── eruption: delayed burst with telegraph (geysers, poison blossoms) ────────
// params: period, warn, active, tick (optional re-hit interval while active)
registerHazardScript('eruption', {
  step(w, h, dt) {
    const p = h.def.params;
    const period = p.period ?? 5;
    const warn = p.warn ?? 1;
    const active = p.active ?? 0.4;
    const idle = Math.max(0.1, period - warn - active);
    h.t += dt;
    if (h.state === 0) {
      if (h.t < idle) return;
      h.t -= idle;
      h.state = 1;
      telegraphShape(w, h, warn);
      w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: warn });
    } else if (h.state === 1) {
      if (h.t < warn) return;
      h.t -= warn;
      h.state = 2;
      h.acc = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: active });
      strikeAll(w, h);
    } else {
      if (p.tick) {
        h.acc += dt;
        if (h.acc >= p.tick) {
          h.acc -= p.tick;
          strikeAll(w, h);
        }
      }
      if (h.t < active) return;
      h.t -= active;
      h.state = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
    }
  },
});

// ── current: directional push (water currents, wind tunnels, conveyor sand) ──
// params: speed (m/s along HazardInst.dir), dashImmune
registerHazardScript('current', {
  step(w, h, dt) {
    const n = actorsInHazard(w, h, inside);
    if (n === 0) return;
    const p = h.def.params;
    const dir = h.inst.dir ?? 0;
    const step = (p.speed ?? 3) * dt;
    const dx = Math.cos(dir) * step;
    const dy = Math.sin(dir) * step;
    for (let i = 0; i < n; i++) {
      const a = inside[i];
      if (a.kbFactor <= 0 || (a.player && a.player.dashT > 0 && (p.dashImmune ?? 1) > 0)) continue;
      moveActor(w, a, dx * a.kbFactor, dy * a.kbFactor);
    }
  },
});

// ── quicksand: slow + pull towards the centre, optional damage at the core ───
// params: pull (m/s), slow (status duration of 'slow' refreshed while inside), coreRadius, tick
const SLOW = STATUS_IDS.indexOf('slow');
registerHazardScript('quicksand', {
  step(w, h, dt) {
    const n = actorsInHazard(w, h, inside);
    if (n === 0) return;
    const p = h.def.params;
    h.acc += dt;
    const tick = p.tick ?? 0.5;
    const pulse = h.acc >= tick;
    if (pulse) h.acc -= tick;
    const core = p.coreRadius ?? h.inst.r * 0.35;
    for (let i = 0; i < n; i++) {
      const a = inside[i];
      if (a.player && a.player.dashT > 0) continue;
      pullTowards(w, a, h.inst.x, h.inst.y, (p.pull ?? 1.2) * dt);
      if (!pulse) continue;
      applyStatus(w, a, SLOW, 1, p.slow ?? 1, null);
      const dx = a.x - h.inst.x;
      const dy = a.y - h.inst.y;
      if (dx * dx + dy * dy <= core * core) hazardStrike(w, h, a);
    }
  },
});

// ── snare: armed trap that grabs whoever is still inside after a short tell ──
// params: delay (tell), rearm
registerHazardScript('snare', {
  step(w, h, dt) {
    const p = h.def.params;
    if (h.state === 0) {
      // armed: poll a few times per second
      h.acc += dt;
      if (h.acc < 0.1) return;
      h.acc = 0;
      if (actorsInHazard(w, h, inside) === 0) return;
      h.state = 1;
      h.t = 0;
      telegraphShape(w, h, p.delay ?? 0.7);
      w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: p.delay ?? 0.7 });
    } else if (h.state === 1) {
      h.t += dt;
      if (h.t < (p.delay ?? 0.7)) return;
      h.state = 2;
      h.t = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: 0.4 });
      strikeAll(w, h);
    } else {
      h.t += dt;
      if (h.t < (p.rearm ?? 5)) return;
      h.state = 0;
      h.acc = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
    }
  },
});

// ── darkness: vision zone; ranged reach is cut while standing inside ─────────
// params: rangeCut (fraction), sight (metres, renderer), interval
const darkStats = new Map<number, StatMod[]>();
function rangeCut(v: number): StatMod[] {
  let s = darkStats.get(v);
  if (!s) {
    s = [{ stat: 'range', op: 'more', value: -v }];
    darkStats.set(v, s);
  }
  return s;
}
registerHazardScript('darkness', {
  init(w, h) {
    w.emit({ t: 'hazard', id: h.inst.id, state: 'on' });
  },
  step(w, h, dt) {
    h.acc += dt;
    const interval = h.def.params.interval ?? 0.25;
    if (h.acc < interval) return;
    h.acc -= interval;
    const n = actorsInHazard(w, h, inside);
    const cut = h.def.params.rangeCut ?? 0;
    for (let i = 0; i < n; i++) {
      const a = inside[i];
      if (cut > 0 && a.team === TEAM_PLAYER) addBuff(a, 'hz_darkness', h.def.name, 'eye:shadow', rangeCut(cut), interval * 2 + 0.05, 1, 1, true);
      if (h.def.status) applyStatus(w, a, STATUS_IDS.indexOf(h.def.status), 1, h.def.params.statusDuration ?? interval * 2, null);
    }
  },
});

// ── cloud: lingering cloud that drifts on a circle around its origin ─────────
// params: tick, drift (m/s), driftRadius. Centre(t) = origin + driftRadius·(cos, sin)(phase + drift/driftRadius·t);
// the renderer reproduces the motion from the same formula with Snapshot.time (room time).
export function cloudCentre(h: HazardRuntime, time: number, out: { x: number; y: number }): void {
  const p = h.def.params;
  const R = p.driftRadius ?? 0;
  if (R <= 0) {
    out.x = h.inst.x;
    out.y = h.inst.y;
    return;
  }
  const ang = (h.inst.phase ?? 0) + ((p.drift ?? 0.5) / R) * time;
  out.x = h.inst.x + Math.cos(ang) * R;
  out.y = h.inst.y + Math.sin(ang) * R;
}
const cloudPos = { x: 0, y: 0 };
registerHazardScript('cloud', {
  init(_w, h) {
    h.n[0] = 0; // local time
  },
  step(w, h, dt) {
    h.n[0] += dt;
    h.acc += dt;
    const tick = h.def.params.tick ?? 0.75;
    if (h.acc < tick) return;
    h.acc -= tick;
    cloudCentre(h, h.n[0], cloudPos);
    const r = h.inst.r;
    const n = w.queryTargets(cloudPos.x, cloudPos.y, r, h.def.affectsEnemies ? -1 : TEAM_PLAYER, inside);
    for (let i = 0; i < n; i++) if (!inside[i].flying) hazardStrike(w, h, inside[i]);
  },
});

// ── collapse: Cracked / Bridge cells give way under players and come back ────
// params: delay (after the first step), respawn (seconds until restored, 0 = never), respawnWarn
interface CollapseData {
  cells: number[];
  orig: Uint8Array;
}
registerHazardScript('collapse', {
  init(w, h) {
    const cells = cellsOf(w, h, (t) => t === Tile.Cracked || t === Tile.Bridge);
    const orig = new Uint8Array(cells.length);
    for (let k = 0; k < cells.length; k++) orig[k] = w.layout.tiles[cells[k]];
    h.data = { cells, orig } satisfies CollapseData;
    h.state = 0;
    h.t = 0;
  },
  step(w, h, dt) {
    const d = h.data as CollapseData;
    if (!d || d.cells.length === 0) return;
    const p = h.def.params;
    const l = w.layout;
    if (h.state === 0) {
      h.acc += dt;
      if (h.acc < 0.1) return;
      h.acc = 0;
      for (let i = 0; i < 2; i++) {
        const pl = w.players[i];
        if (!pl || !pl.up || pl.dashT > 0 || pl.actor.flying) continue;
        const c = Math.floor(pl.actor.y) * l.w + Math.floor(pl.actor.x);
        if (d.cells.indexOf(c) < 0) continue;
        h.state = 1;
        h.t = 0;
        telegraphShape(w, h, p.delay ?? 1.5);
        w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: p.delay ?? 1.5 });
        return;
      }
    } else if (h.state === 1) {
      h.t += dt;
      if (h.t < (p.delay ?? 1.5)) return;
      h.state = 2;
      h.t = 0;
      setCells(w, d.cells, Tile.Pit);
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on' });
    } else if (h.state === 2) {
      const respawn = p.respawn ?? 0;
      if (respawn <= 0) return;
      h.t += dt;
      if (h.t < respawn) return;
      for (let k = 0; k < d.cells.length; k++) w.setTile(d.cells[k] % l.w, (d.cells[k] / l.w) | 0, d.orig[k]);
      h.state = 0;
      h.acc = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
    }
  },
});

// ── tile_toggle: cells alternate between their original tile and `offTile` ───
// params: onMin/onMax (seconds present), warn, offMin/offMax (seconds gone), offTile (Tile id, default Pit)
interface ToggleData {
  cells: number[];
  orig: Uint8Array;
}
function toggleInit(w: World, h: HazardRuntime, filter: (t: number) => boolean): void {
  const cells = cellsOf(w, h, filter);
  const orig = new Uint8Array(cells.length);
  for (let k = 0; k < cells.length; k++) orig[k] = w.layout.tiles[cells[k]];
  h.data = { cells, orig } satisfies ToggleData;
  h.state = 0;
}
function restore(w: World, d: ToggleData): void {
  const lw = w.layout.w;
  for (let k = 0; k < d.cells.length; k++) w.setTile(d.cells[k] % lw, (d.cells[k] / lw) | 0, d.orig[k]);
}
registerHazardScript('tile_toggle', {
  init(w, h) {
    toggleInit(w, h, (t) => !tileBlocksMove(t, false));
    const p = h.def.params;
    h.n[0] = w.rng.world.range(p.onMin ?? 8, p.onMax ?? p.onMin ?? 12) - (h.inst.phase ?? 0);
    h.t = 0;
  },
  step(w, h, dt) {
    const d = h.data as ToggleData;
    if (!d || d.cells.length === 0) return;
    const p = h.def.params;
    h.t += dt;
    if (h.state === 0) {
      if (h.t < h.n[0]) return;
      h.state = 1;
      h.t = 0;
      telegraphShape(w, h, p.warn ?? 2);
      w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: p.warn ?? 2 });
    } else if (h.state === 1) {
      if (h.t < (p.warn ?? 2)) return;
      h.state = 2;
      h.t = 0;
      h.n[0] = w.rng.world.range(p.offMin ?? 6, p.offMax ?? p.offMin ?? 10);
      setCells(w, d.cells, p.offTile ?? Tile.Pit);
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: h.n[0] });
    } else {
      if (h.t < h.n[0]) return;
      h.state = 0;
      h.t = 0;
      h.n[0] = w.rng.world.range(p.onMin ?? 8, p.onMax ?? p.onMin ?? 12);
      restore(w, d);
      w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
    }
  },
});

// ── shifting_walls: a wall segment slides between two positions on a cycle ───
// The hazard rect is position A (floor cells that become walls); position B is the same rect moved by `shift`
// metres along HazardInst.dir. params: period, warn, shift
interface ShiftData {
  a: number[];
  b: number[];
  origA: Uint8Array;
  origB: Uint8Array;
}
registerHazardScript('shifting_walls', {
  init(w, h) {
    const l = w.layout;
    const a = cellsOf(w, h, (t) => !tileBlocksMove(t, false));
    const shift = h.def.params.shift ?? 4;
    const dir = h.inst.dir ?? 0;
    const ox = Math.round(Math.cos(dir) * shift);
    const oy = Math.round(Math.sin(dir) * shift);
    const b: number[] = [];
    for (const c of a) {
      const cx = (c % l.w) + ox;
      const cy = ((c / l.w) | 0) + oy;
      if (cx < 1 || cy < 1 || cx >= l.w - 1 || cy >= l.h - 1) continue;
      const n = cy * l.w + cx;
      if (!tileBlocksMove(l.tiles[n], false) && a.indexOf(n) < 0) b.push(n);
    }
    const origA = new Uint8Array(a.length);
    const origB = new Uint8Array(b.length);
    for (let k = 0; k < a.length; k++) origA[k] = l.tiles[a[k]];
    for (let k = 0; k < b.length; k++) origB[k] = l.tiles[b[k]];
    h.data = { a, b, origA, origB } satisfies ShiftData;
    h.state = 0; // 0 = at A, 1 = warn → B, 2 = at B, 3 = warn → A
    h.t = h.inst.phase ?? 0;
    setCells(w, a, Tile.Wall);
    w.rebuildShotGrid();
    evictActors(w);
  },
  step(w, h, dt) {
    const d = h.data as ShiftData;
    if (!d || d.a.length === 0 || d.b.length === 0) return;
    const p = h.def.params;
    const hold = Math.max(1, (p.period ?? 12) / 2 - (p.warn ?? 2));
    const warn = p.warn ?? 2;
    h.t += dt;
    const moving = h.state === 1 || h.state === 3;
    if (!moving) {
      if (h.t < hold) return;
      h.t = 0;
      h.state++;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: warn });
      return;
    }
    if (h.t < warn) return;
    h.t = 0;
    const lw = w.layout.w;
    const toB = h.state === 1;
    const from = toB ? d.a : d.b;
    const fromOrig = toB ? d.origA : d.origB;
    for (let k = 0; k < from.length; k++) w.setTile(from[k] % lw, (from[k] / lw) | 0, fromOrig[k]);
    setCells(w, toB ? d.b : d.a, Tile.Wall);
    evictActors(w);
    h.state = toB ? 2 : 0;
    w.emit({ t: 'hazard', id: h.inst.id, state: toB ? 'on' : 'off' });
  },
});

// ── freezing: Water cells freeze to Ice on a cycle and thaw again ────────────
// params: period, warn, frozen (seconds iced). Actors standing in the water when it freezes get HazardDef.status.
registerHazardScript('freezing', {
  init(w, h) {
    toggleInit(w, h, (t) => t === Tile.Water);
    h.t = h.inst.phase ?? 0;
  },
  step(w, h, dt) {
    const d = h.data as ToggleData;
    if (!d || d.cells.length === 0) return;
    const p = h.def.params;
    const frozen = p.frozen ?? 6;
    const warn = p.warn ?? 1.5;
    const idle = Math.max(0.5, (p.period ?? 14) - frozen - warn);
    h.t += dt;
    if (h.state === 0) {
      if (h.t < idle) return;
      h.t = 0;
      h.state = 1;
      telegraphShape(w, h, warn);
      w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: warn });
    } else if (h.state === 1) {
      if (h.t < warn) return;
      h.t = 0;
      h.state = 2;
      const l = w.layout;
      const n = actorsInHazard(w, h, inside);
      for (let i = 0; i < n; i++) {
        const a = inside[i];
        if (l.tiles[Math.floor(a.y) * l.w + Math.floor(a.x)] === Tile.Water) hazardStrike(w, h, a);
      }
      setCells(w, d.cells, Tile.Ice);
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: frozen });
    } else {
      if (h.t < frozen) return;
      h.t = 0;
      h.state = 0;
      restore(w, d);
      w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
    }
  },
});

// ── teleporter: pairs (instances of the same def are paired in layout order) ─
// params: radius (trigger radius, default inst.r), lockout (seconds per actor), enemiesUse
interface TeleData {
  peer: HazardRuntime | null;
  /** actor id → sim time until which the actor is ignored by this pair */
  lock: Map<number, number>;
}
registerHazardScript('teleporter', {
  init(w, h) {
    let peer: HazardRuntime | null = null;
    let index = 0;
    let self = -1;
    const same: HazardRuntime[] = [];
    for (const o of w.hazards) {
      if (o.def !== h.def) continue;
      if (o === h) self = index;
      same.push(o);
      index++;
    }
    if (self >= 0) peer = same[self ^ 1] ?? null;
    // share one lock map per pair
    const other = peer ? (peer.data as TeleData | undefined) : undefined;
    h.data = { peer, lock: other ? other.lock : new Map<number, number>() } satisfies TeleData;
  },
  step(w, h, dt) {
    const d = h.data as TeleData;
    if (!d || !d.peer) return;
    h.acc += dt;
    if (h.acc < 0.05) return;
    h.acc = 0;
    const p = h.def.params;
    const r = p.radius ?? h.inst.r;
    const n = w.queryTargets(h.inst.x, h.inst.y, r, (p.enemiesUse ?? 0) > 0 ? -1 : TEAM_PLAYER, inside);
    for (let i = 0; i < n; i++) {
      const a = inside[i];
      if (a.boss || a.kbFactor <= 0) continue;
      const until = d.lock.get(a.id) ?? 0;
      if (w.time < until) continue;
      if (a.team === TEAM_ENEMY && w.rng.world.next() > (p.enemyUseChance ?? 0.5)) {
        d.lock.set(a.id, w.time + (p.lockout ?? 1.5));
        continue;
      }
      d.lock.set(a.id, w.time + (p.lockout ?? 1.5));
      w.vfx('teleport_out', a.x, a.y);
      teleportActor(w, a, d.peer.inst.x, d.peer.inst.y);
      w.vfx('teleport_in', a.x, a.y, undefined, undefined, a.id);
    }
    if (d.lock.size > 64) d.lock.clear();
  },
});

// ── gravity_well: radial pull (force > 0) or push (force < 0), optionally pulsing
// params: force (m/s at the centre, falling off linearly to 0 at the rim), period, active, warn, coreRadius (+ damage at the core)
registerHazardScript('gravity_well', {
  step(w, h, dt) {
    const p = h.def.params;
    const period = p.period ?? 0;
    if (period > 0) {
      const active = p.active ?? period / 2;
      const warn = p.warn ?? 1;
      h.t += dt;
      if (h.state === 0) {
        if (h.t < period - active - warn) return;
        h.t = 0;
        h.state = 1;
        telegraphShape(w, h, warn);
        w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: warn });
        return;
      }
      if (h.state === 1) {
        if (h.t < warn) return;
        h.t = 0;
        h.state = 2;
        w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: active });
      } else if (h.t >= active) {
        h.t = 0;
        h.state = 0;
        w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
        return;
      }
    }
    const n = actorsInHazard(w, h, inside);
    if (n === 0) return;
    const force = p.force ?? 3;
    h.acc += dt;
    const tick = p.tick ?? 0.5;
    const pulse = h.acc >= tick;
    if (pulse) h.acc -= tick;
    const core = p.coreRadius ?? 0;
    for (let i = 0; i < n; i++) {
      const a = inside[i];
      if (a.boss || (a.player && a.player.dashT > 0)) continue;
      const dx = h.inst.x - a.x;
      const dy = h.inst.y - a.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const k = Math.max(0, 1 - dist / Math.max(0.1, h.inst.r));
      if (force > 0) pullTowards(w, a, h.inst.x, h.inst.y, force * k * dt);
      else if (dist > 0.05) moveActor(w, a, (-dx / dist) * -force * (0.3 + k) * dt * a.kbFactor, (-dy / dist) * -force * (0.3 + k) * dt * a.kbFactor);
      if (pulse && core > 0 && dist <= core) hazardStrike(w, h, a);
    }
  },
});

// ── electrified_water: Water cells inside the area carry current in pulses ───
// params: period, warn, active, tick, wetBonus (extra damage fraction against 'wet' targets)
registerHazardScript('electrified_water', {
  step(w, h, dt) {
    const p = h.def.params;
    const warn = p.warn ?? 1.5;
    const active = p.active ?? 1;
    const idle = Math.max(0.2, (p.period ?? 6) - warn - active);
    h.t += dt;
    if (h.state === 0) {
      if (h.t < idle) return;
      h.t = 0;
      h.state = 1;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: warn });
      return;
    }
    if (h.state === 1) {
      if (h.t < warn) return;
      h.t = 0;
      h.state = 2;
      h.acc = p.tick ?? 0.5;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: active });
    }
    h.acc += dt;
    const tick = p.tick ?? 0.5;
    if (h.acc >= tick) {
      h.acc -= tick;
      const l = w.layout;
      const n = actorsInHazard(w, h, inside);
      for (let i = 0; i < n; i++) {
        const a = inside[i];
        if (l.tiles[Math.floor(a.y) * l.w + Math.floor(a.x)] !== Tile.Water) continue;
        hazardStrike(w, h, a, 1 + (hasStatus(a, 'wet') ? (p.wetBonus ?? 0.5) : 0));
      }
    }
    if (h.t >= active) {
      h.t = 0;
      h.state = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
    }
  },
});

// ── random_strike: telegraphed strikes at random points (ember rain, lightning, falling rocks)
// params: interval, count, countCoop, radius, warn, nearPlayers (probability to aim near a player), nearRadius
// The hazard area limits where strikes land; an instance with r <= 0 covers the whole room.
const STRIKE_SLOTS = 6;
interface StrikeData {
  x: Float32Array;
  y: Float32Array;
  t: Float32Array;
}
export function strikeAt(w: World, h: HazardRuntime, x: number, y: number): boolean {
  const d = h.data as StrikeData;
  for (let k = 0; k < STRIKE_SLOTS; k++) {
    if (d.t[k] > 0) continue;
    const warn = h.def.params.warn ?? 1;
    d.x[k] = x;
    d.y[k] = y;
    d.t[k] = warn;
    w.telegraph({ k: 'circle', r: h.def.params.radius ?? 1.2 }, x, y, 0, warn, true, undefined, 'hazard');
    return true;
  }
  return false;
}
registerHazardScript('random_strike', {
  init(_w, h) {
    h.data = { x: new Float32Array(STRIKE_SLOTS), y: new Float32Array(STRIKE_SLOTS), t: new Float32Array(STRIKE_SLOTS) } satisfies StrikeData;
    h.acc = -(h.inst.phase ?? 0);
  },
  step(w, h, dt) {
    const d = h.data as StrikeData;
    const p = h.def.params;
    const radius = p.radius ?? 1.2;
    // resolve pending strikes
    for (let k = 0; k < STRIKE_SLOTS; k++) {
      if (d.t[k] <= 0) continue;
      d.t[k] -= dt;
      if (d.t[k] > 0) continue;
      d.t[k] = 0;
      w.vfx(h.def.visual, d.x[k], d.y[k], undefined, radius);
      const n = w.queryTargets(d.x[k], d.y[k], radius, h.def.affectsEnemies ? -1 : TEAM_PLAYER, inside);
      for (let i = 0; i < n; i++) if (!inside[i].flying) hazardStrike(w, h, inside[i]);
    }
    if (w.run.phase !== 'combat' && (p.always ?? 0) <= 0) return;
    h.acc += dt;
    const interval = p.interval ?? 2;
    if (h.acc < interval) return;
    h.acc -= interval;
    const count = w.playerCount() > 1 ? (p.countCoop ?? p.count ?? 1) : (p.count ?? 1);
    const l = w.layout;
    const rng = w.rng.world;
    for (let c = 0; c < count; c++) {
      let x = 0;
      let y = 0;
      let ok = false;
      for (let tries = 0; tries < 6 && !ok; tries++) {
        const near = rng.next() < (p.nearPlayers ?? 0.5);
        const pl = near ? w.players[rng.next() < 0.5 ? 0 : 1] ?? w.players[0] ?? w.players[1] : null;
        if (pl && pl.up) {
          const ang = rng.range(0, Math.PI * 2);
          const dist = rng.range(0, p.nearRadius ?? 5);
          x = pl.actor.x + Math.cos(ang) * dist;
          y = pl.actor.y + Math.sin(ang) * dist;
        } else if (h.inst.r > 0) {
          x = h.inst.x + rng.range(-h.inst.r, h.inst.r);
          y = h.inst.y + rng.range(-(h.inst.h ?? h.inst.r), h.inst.h ?? h.inst.r);
        } else {
          x = rng.range(2, l.w - 2);
          y = rng.range(2, l.h - 2);
        }
        const cx = Math.floor(x);
        const cy = Math.floor(y);
        ok = cx > 0 && cy > 0 && cx < l.w - 1 && cy < l.h - 1 && !tileBlocksMove(l.tiles[cy * l.w + cx], false) && (h.inst.r <= 0 || hazardContains(h.inst, x, y));
      }
      if (ok) strikeAt(w, h, x, y);
    }
  },
});

// ── slippery: optional floor painting; the sliding itself is Tile.Ice movement
// params: paint (1 = turn plain floor inside the area into Ice when the room loads)
registerHazardScript('slippery', {
  init(w, h) {
    if ((h.def.params.paint ?? 0) <= 0) return;
    const cells = cellsOf(w, h, (t) => t === Tile.Floor || t === Tile.FloorAlt);
    for (const c of cells) w.layout.tiles[c] = Tile.Ice;
  },
  step() {},
});
