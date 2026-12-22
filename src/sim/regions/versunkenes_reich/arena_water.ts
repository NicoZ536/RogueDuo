/**
 * Water levels of the three arenas (docs/regions/versunkenes_reich.md, E-C14). An arena knows two groups of cells:
 * `low` (Tile.FloorAlt: dry until the level rises) and `pool` (Tile.Water: wet until the arena is drained). A state
 * decides which group is wet and how deep the players wade. The 'env' event with the state id tells the renderer.
 */
import { Tile } from '../../api';
import type { World } from '../../core/world';
import type { RoomLayout } from '../../api';
import { holdRafts, repaintRafts } from './hazards';
import { wade, wash, washPlan, type WashPlan, type WaterDepth } from './water';

interface ArenaState {
  low: boolean;
  pool: boolean;
  depth: WaterDepth | null;
  darkness?: number;
}
export const ARENA_STATES: Record<string, ArenaState> = {
  gw_niedrigwasser: { low: false, pool: true, depth: null },
  gw_hochwasser: { low: true, pool: true, depth: 'high' },
  gw_abgelassen: { low: false, pool: false, depth: null },
  hd_spiegelwasser: { low: false, pool: true, depth: 'ankle' },
  hd_schlaflied: { low: true, pool: true, depth: 'ankle', darkness: 0.35 },
  // the platforms of the throne hall are FloorAlt, too, but they never flood
  lk_audienz: { low: false, pool: true, depth: 'ankle', darkness: 0 },
  lk_knietief: { low: false, pool: true, depth: 'knee', darkness: 0 },
  lk_flut: { low: false, pool: true, depth: 'high', darkness: 0.2 },
  lk_abgelassen: { low: false, pool: false, depth: null, darkness: 0.2 },
  lk_vater: { low: false, pool: true, depth: 'ankle', darkness: 0.4 },
};

class ArenaWater {
  layout: RoomLayout | null = null;
  low: WashPlan | null = null;
  pool: WashPlan | null = null;
  lowWet = false;
  poolWet = true;
  state = '';
}
const arenas = new WeakMap<World, ArenaWater>();

function arenaOf(w: World): ArenaWater {
  let a = arenas.get(w);
  if (!a) {
    a = new ArenaWater();
    arenas.set(w, a);
  }
  if (a.layout !== w.layout) {
    const l = w.layout;
    const low: number[] = [];
    const pool: number[] = [];
    for (let i = 0; i < l.tiles.length; i++) {
      if (l.tiles[i] === Tile.FloorAlt) low.push(i);
      else if (l.tiles[i] === Tile.Water) pool.push(i);
    }
    a.layout = l;
    a.low = washPlan(l.tiles, l.w, low, (t) => t === Tile.Water);
    // drained cells look and behave like dry low ground; the water returns from the walls
    a.pool = washPlan(l.tiles, l.w, pool, (t) => t === Tile.Wall);
    a.lowWet = false;
    a.poolWet = true;
    a.state = '';
  }
  return a;
}

export function arenaState(w: World): string {
  return arenaOf(w).state;
}

/** Switch the arena to a state (no-op in rooms that have no such water). `announce` emits the 'env' event. */
export function setArena(w: World, id: string, announce = true): void {
  const s = ARENA_STATES[id];
  const a = arenaOf(w);
  if (!s || a.state === id || !a.low || !a.pool) return;
  a.state = id;
  if (a.poolWet !== s.pool) {
    a.poolWet = s.pool;
    // plan.dry of the pool is Water: "back to dry" is the wet state here
    wash(w, a.pool, s.pool ? -1 : Tile.FloorAlt);
    holdRafts(w, !s.pool);
  }
  if (a.lowWet !== s.low) {
    a.lowWet = s.low;
    wash(w, a.low, s.low ? Tile.Water : -1);
  }
  if (s.darkness !== undefined && s.darkness !== w.layout.darkness && !w.modifiers.some((m) => m.def.script === 'mod_darkness')) {
    w.layout.darkness = s.darkness;
    w.emit({ t: 'env', change: `darkness_${Math.round(s.darkness * 100)}` });
  }
  if (announce) w.emit({ t: 'env', change: id });
}

/** Every tick of the fight: wading speed, rafts stay on top of returning water. */
export function stepArenaWater(w: World): void {
  if (w.tick % 12 !== 0) return;
  const a = arenaOf(w);
  const s = ARENA_STATES[a.state];
  if (!s) return;
  if (s.depth) wade(w, s.depth);
  repaintRafts(w);
}
