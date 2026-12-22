/**
 * Fading floor (`ab_shifting_floor` → hz_shifting_arena, the slam of the Kettenschlepper, the hall of the
 * Spiegelzwilling, the segments of the Kanzel): cells get a contour for `warn` seconds, are void for `off` seconds
 * (0 = for good) and come back. Whoever stands on them when they go falls (void.ts).
 */
import { SIM_DT } from '../../../shared/ids';
import { Tile, type RoomLayout } from '../../api';
import type { World } from '../../core/world';
import { tileBlocksMove } from '../../movement';
import { cellsOf } from '../../world/hazard_util';
import { registerHazardScript, type HazardRuntime } from '../../world/hazards';
import { abRoom } from './room';
import { dropUnsupported } from './void';

/** A patch of floor that is on its way out or gone. Pooled per world. */
export class Fade {
  cells: number[] = [];
  readonly orig: number[] = [];
  /** 0 = free, 1 = contour, 2 = gone, 3 = coming back. */
  state = 0;
  t = 0;
  off = 0;
  /** HazardInst.id for the renderer (0 = an attack made it). */
  hazardId = 0;
  layout: unknown = null;
}
const pools = new WeakMap<World, Fade[]>();
const NO_FADES: Fade[] = [];
export function fadesOf(w: World): readonly Fade[] {
  return pools.get(w) ?? NO_FADES;
}
const RETURN_WARN = 1;

/** Cells that must never fade: under stations, doors and spawns. */
export function keptCell(w: World, cell: number): boolean {
  const l = w.layout;
  const x = (cell % l.w) + 0.5;
  const y = ((cell / l.w) | 0) + 0.5;
  for (let i = 0; i < w.interactables.length; i++) {
    const it = w.interactables[i];
    if (it.active && !it.hidden && Math.abs(it.x - x) < 1.6 && Math.abs(it.y - y) < 1.6) return true;
  }
  for (const tag in l.tags) {
    if (!tag.startsWith('exit') && !tag.startsWith('entry')) continue;
    if (Math.abs(l.tags[tag].x - x) < 2.6 && Math.abs(l.tags[tag].y - y) < 2.6) return true;
  }
  for (let i = 0; i < l.spawns.length; i++) if (Math.abs(l.spawns[i].x - x) < 1.8 && Math.abs(l.spawns[i].y - y) < 1.8) return true;
  return false;
}
export function walkableCells(w: World): number {
  const l = w.layout;
  let n = 0;
  for (let i = 0; i < l.tiles.length; i++) if (!tileBlocksMove(l.tiles[i], false)) n++;
  return n;
}
/** Walkable cells of the untouched room. */
export function fullFloor(w: World): number {
  const r = abRoom(w);
  if (r.walkable0 === 0) {
    r.walkable0 = walkableCells(w);
    for (const f of fadesOf(w)) if (f.state >= 2 && f.layout === w.layout) r.walkable0 += f.cells.length;
  }
  return r.walkable0;
}

/** Start fading `cells` (the list is copied). `off` 0 = they never come back. Returns null when nothing is left to fade. */
export function fadeCells(w: World, cells: readonly number[], warn: number, off: number, hazardId = 0): Fade | null {
  fullFloor(w);
  let pool = pools.get(w);
  if (!pool) pools.set(w, (pool = []));
  let f: Fade | undefined;
  for (let i = 0; i < pool.length; i++) if (pool[i].state === 0) f = pool[i];
  if (!f) pool.push((f = new Fade()));
  f.cells.length = 0;
  f.orig.length = 0;
  for (let i = 0; i < cells.length; i++) {
    const t = w.layout.tiles[cells[i]];
    if (tileBlocksMove(t, false)) continue;
    f.cells.push(cells[i]);
    f.orig.push(t);
  }
  if (f.cells.length === 0) return null;
  f.state = 1;
  f.t = warn;
  f.off = off;
  f.hazardId = hazardId;
  f.layout = w.layout;
  if (!stepping.has(w.layout)) {
    stepping.add(w.layout);
    w.schedule(0, fadeTick);
  }
  if (hazardId) w.emit({ t: 'hazard', id: hazardId, state: 'warn', dur: warn });
  return f;
}

const stepping = new WeakSet<RoomLayout>();
/** One timer per room drives all fades: they also run in rooms whose hazards know nothing of them. */
function fadeTick(w: World, d: { t: number; fn: unknown }): void {
  const pool = pools.get(w);
  let busy = false;
  if (pool) {
    for (let i = 0; i < pool.length; i++) {
      const f = pool[i];
      if (f.state === 0) continue;
      if (f.layout !== w.layout) {
        f.state = 0; // the room is gone
        continue;
      }
      stepFade(w, f, SIM_DT);
      if ((f.state as number) !== 0 && !(f.state === 2 && f.off <= 0)) busy = true;
    }
  }
  if (!busy) {
    stepping.delete(w.layout);
    return;
  }
  d.t = 0;
  d.fn = fadeTick;
}

function stepFade(w: World, f: Fade, dt: number): void {
  if (f.state === 2 && f.off <= 0) return; // gone for good
  f.t -= dt;
  if (f.t > 0) return;
  const lw = w.layout.w;
  if (f.state === 1) {
    f.state = 2;
    f.t = f.off - RETURN_WARN;
    let sx = 0;
    let sy = 0;
    for (let k = 0; k < f.cells.length; k++) {
      const x = f.cells[k] % lw;
      const y = (f.cells[k] / lw) | 0;
      w.setTile(x, y, Tile.Pit);
      sx += x + 0.5;
      sy += y + 0.5;
    }
    w.vfx('ab_segment_fall', sx / f.cells.length, sy / f.cells.length, 0, Math.sqrt(f.cells.length / Math.PI));
    if (f.hazardId) w.emit({ t: 'hazard', id: f.hazardId, state: 'on', dur: f.off });
    dropUnsupported(w);
  } else if (f.state === 2) {
    f.state = 3;
    f.t = RETURN_WARN;
    const c = f.cells[f.cells.length >> 1];
    w.vfx('ab_floor_return', (c % lw) + 0.5, ((c / lw) | 0) + 0.5, 0, Math.sqrt(f.cells.length / Math.PI));
  } else {
    restoreFade(w, f);
  }
}
/** Bring a patch back at once. */
export function restoreFade(w: World, f: Fade): void {
  const lw = w.layout.w;
  if (f.state >= 2) for (let k = 0; k < f.cells.length; k++) w.setTile(f.cells[k] % lw, (f.cells[k] / lw) | 0, f.orig[k]);
  if (f.hazardId) w.emit({ t: 'hazard', id: f.hazardId, state: 'off' });
  f.state = 0;
}
/** Does a player stand on one of these cells? */
export function playerOnCells(w: World, cells: readonly number[]): boolean {
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (p && p.up && cells.indexOf(Math.floor(p.actor.y) * w.layout.w + Math.floor(p.actor.x)) >= 0) return true;
  }
  return false;
}
/** Is this cell part of a patch that is fading or gone? */
export function isFading(w: World, cell: number): boolean {
  const pool = fadesOf(w);
  for (let i = 0; i < pool.length; i++) if (pool[i].state !== 0 && pool[i].layout === w.layout && pool[i].cells.indexOf(cell) >= 0) return true;
  return false;
}

// ── hz_shifting_arena ────────────────────────────────────────────────────────

/** Segments of a room that is driven from outside (boss arena) carry this phase. */
export const DRIVEN = -1;
interface PanelData {
  cells: number[];
  fade: Fade | null;
}
export function panelData(h: HazardRuntime): PanelData | null {
  return (h.data as PanelData | undefined) ?? null;
}
/** Cells of all segments of the room / of those that are out or about to go. */
export function panelShare(w: World): number {
  let all = 0;
  let out = 0;
  for (let i = 0; i < w.hazards.length; i++) {
    const h = w.hazards[i];
    if (h.def.script !== 'ab_shifting_floor') continue;
    const d = panelData(h);
    if (!d) continue;
    all += d.cells.length;
    if (d.fade && d.fade.state !== 0) out += d.cells.length;
  }
  return all > 0 ? out / all : 0;
}
/** Let one segment fade now. */
export function dropPanel(w: World, h: HazardRuntime, warn: number, off: number): boolean {
  const d = panelData(h);
  if (!d || (d.fade && d.fade.state !== 0)) return false;
  d.fade = fadeCells(w, d.cells, warn, off, h.inst.id);
  return d.fade !== null;
}

registerHazardScript('ab_shifting_floor', {
  init(w, h) {
    const cells = cellsOf(w, h, (t) => !tileBlocksMove(t, false));
    h.data = { cells: h.def.params.neverUnderInteractables ? cells.filter((c) => !keptCell(w, c)) : cells, fade: null } satisfies PanelData;
    const p = h.def.params;
    h.t = w.rng.world.range(p.onMin ?? 9, p.onMax ?? 15) * 0.6 + Math.max(0, h.inst.phase ?? 0);
  },
  step(w, h, dt) {
    const d = panelData(h);
    if (!d || d.cells.length === 0 || h.inst.phase === DRIVEN || w.enemiesAlive === 0) return;
    if (d.fade && d.fade.state !== 0 && d.fade.layout === w.layout) return;
    d.fade = null;
    h.t -= dt;
    if (h.t > 0) return;
    const p = h.def.params;
    const limit = w.layout.roomType === 'challenge' ? 0.4 : (p.maxOffPct ?? 0.3);
    if (panelShare(w) >= limit) {
      h.t = 1;
      return;
    }
    dropPanel(w, h, p.warn ?? 2, w.rng.world.range(p.offMin ?? 6, p.offMax ?? 10));
    h.t = w.rng.world.range(p.onMin ?? 9, p.onMax ?? 15);
  },
});
