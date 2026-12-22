/**
 * Tile effects for actors standing on special ground (checked 4× per second):
 *   Water   → 'wet'
 *   Lava    → burn + 4 % max hp fire damage per check (bosses are immune)
 *   Cracked → the cell collapses into a Pit 0.9 s after being stepped on (players only trigger it)
 *   Pit     → a grounded actor inside a pit (collapsed floor, knockback) takes 15 % max hp and is put back on solid ground
 * Ice and Sand only change movement (see src/sim/movement.ts).
 */
import { STATUS_IDS } from '../../shared/ids';
import { EntKind, Tile } from '../api';
import { dealDamage } from '../combat/damage';
import { HF } from '../combat/flags';
import { applyStatus } from '../combat/status';
import { pushOutOfTiles } from '../movement';
import { DTYPE_INDEX } from '../core/stats';
import type { World } from '../core/world';

const WET = STATUS_IDS.indexOf('wet');
const BURN = STATUS_IDS.indexOf('burn');
const CHECK_INTERVAL = 0.25;
const COLLAPSE_DELAY = 0.9;

interface TileState {
  acc: number;
  /** cell index -> seconds until collapse */
  cracking: Map<number, number>;
  serial: number;
}
const states = new WeakMap<World, TileState>();

export function stepTiles(w: World, dt: number): void {
  let st = states.get(w);
  if (!st) {
    st = { acc: 0, cracking: new Map(), serial: -1 };
    states.set(w, st);
  }
  const l = w.layout;
  if (st.cracking.size > 0) {
    for (const [cell, t] of st.cracking) {
      const nt = t - dt;
      if (nt <= 0) {
        st.cracking.delete(cell);
        if (l.tiles[cell] === Tile.Cracked) w.setTile(cell % l.w, (cell / l.w) | 0, Tile.Pit);
      } else st.cracking.set(cell, nt);
    }
  }
  st.acc += dt;
  if (st.acc < CHECK_INTERVAL) return;
  st.acc -= CHECK_INTERVAL;
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (!a.alive || a.flying || a.z > 0.2) continue;
    if (a.player && a.player.dashT > 0) continue;
    const cx = Math.floor(a.x);
    const cy = Math.floor(a.y);
    if (cx < 0 || cy < 0 || cx >= l.w || cy >= l.h) continue;
    const cell = cy * l.w + cx;
    const tile = l.tiles[cell];
    if (tile === Tile.Floor || tile === Tile.FloorAlt) continue;
    if (w.room.ownGround && (tile === Tile.Lava || tile === Tile.Cracked)) continue;
    if (tile === Tile.Water) applyStatus(w, a, WET, 1, 3, null);
    else if (tile === Tile.Lava) {
      if (a.boss) continue;
      dealDamage(w, null, a, a.maxHp * 0.04, DTYPE_INDEX.fire, HF.Unavoidable | HF.NoReact | HF.Proc, null, null);
      if (a.alive) applyStatus(w, a, BURN, 1, 2, null);
    } else if (tile === Tile.Cracked) {
      if (a.kind === EntKind.Player && !st.cracking.has(cell)) {
        st.cracking.set(cell, COLLAPSE_DELAY);
        w.vfx('ground_crack_physical', cx + 0.5, cy + 0.5);
      }
    } else if (tile === Tile.Pit) {
      dealDamage(w, null, a, a.maxHp * (a.boss ? 0.02 : 0.15), DTYPE_INDEX.physical, HF.Unavoidable | HF.NoReact | HF.Proc | HF.True, null, null);
      if (a.alive) {
        pushOutOfTiles(a, a.radius, l, false);
        a.vx = a.vy = a.kx = a.ky = 0;
      }
    }
  }
}

/** Forget pending collapses (room change). */
export function resetTiles(w: World): void {
  const st = states.get(w);
  if (st) st.cracking.clear();
}
