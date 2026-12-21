/** Helpers shared by the hazard script modules (./hazard_scripts.ts, ./hazard_tiles.ts). */
import { STATUS_IDS } from '../../shared/ids';
import { Tile } from '../api';
import { dealDamage, PROP_HIT } from '../combat/damage';
import { HF } from '../combat/flags';
import { applyStatus } from '../combat/status';
import { TEAM_ENEMY, type Actor } from '../core/entities';
import { DTYPE_INDEX } from '../core/stats';
import type { World } from '../core/world';
import { enemyDmgLevelMul } from '../enemies/scaling';
import { pushOutOfTiles } from '../movement';
import { actorsInHazard, hazardContains, type HazardRuntime } from './hazards';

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
    if (chance >= 1 || w.rng.world.next() < chance) applyStatus(w, a, STATUS_IDS.indexOf(h.def.status), p.statusStacks ?? 1, p.statusDuration ?? p.freezeDuration ?? p.rootMax ?? 0, null);
  }
}

export function strikeAll(w: World, h: HazardRuntime, mul = 1): number {
  const n = actorsInHazard(w, h, inside);
  for (let i = 0; i < n; i++) hazardStrike(w, h, inside[i], mul);
  return n;
}

export function telegraphShape(w: World, h: HazardRuntime, dur: number): void {
  const i = h.inst;
  if (i.shape === 'circle') w.telegraph({ k: 'circle', r: i.r }, i.x, i.y, 0, dur, true, undefined, 'hazard');
  else {
    const rot = i.rot ?? 0;
    w.telegraph({ k: 'rect', len: i.r * 2, width: (i.h ?? i.r) * 2 }, i.x - Math.cos(rot) * i.r, i.y - Math.sin(rot) * i.r, rot, dur, true, undefined, 'hazard');
  }
}

/** Cell indices of the layout covered by the hazard shape (cell centres). */
export function cellsOf(w: World, h: HazardRuntime, filter?: (tile: number) => boolean): number[] {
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

export function setCells(w: World, cells: readonly number[], tile: number): void {
  const lw = w.layout.w;
  for (let k = 0; k < cells.length; k++) w.setTile(cells[k] % lw, (cells[k] / lw) | 0, tile);
}

/** Push grounded actors out of cells that just became blocking. */
export function evictActors(w: World): void {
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
