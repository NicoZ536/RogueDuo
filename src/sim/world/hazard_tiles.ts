/**
 * Hazard scripts that change the ground: collapsing bridges, toggling platforms, sliding walls, freezing water,
 * slippery floors. Every change goes through World.setTile ('tile' events reach clients and the renderer).
 * Parameter vocabulary and overview: ./hazard_scripts.ts and docs/WORLD_GUIDE.md.
 */
import { Tile } from '../api';
import type { Actor } from '../core/entities';
import type { World } from '../core/world';
import { tileBlocksMove } from '../movement';
import { cellsOf, evictActors, hazardStrike, setCells, strikeAll, telegraphShape } from './hazard_util';
import { actorsInHazard, registerHazardScript, type HazardRuntime } from './hazards';

const inside: Actor[] = [];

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
