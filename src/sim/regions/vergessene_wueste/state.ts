/** Small shared states of the boss fights: diving and surfacing, forgotten skills, the running storm, plates. */
import { EntFlag, Slot } from '../../api';
import type { Actor } from '../../core/entities';
import type { World } from '../../core/world';
import { lockSlot } from '../../players/denials';
import type { PlayerState } from '../../players/player';
import { ablePlayers, echoTime } from '../versunkenes_reich/util';
import { dist2 } from './util';

export function goUnder(w: World, e: Actor): void {
  if ((e.flags & EntFlag.Burrowed) !== 0) return;
  e.flags |= EntFlag.Burrowed;
  e.targetable = false;
  w.emit({ t: 'spawn', ent: e.id, how: 'burrow' });
  w.vfx('burst_sand', e.x, e.y, 0, e.radius * 1.5);
}
export function comeUp(w: World, e: Actor): void {
  if ((e.flags & EntFlag.Burrowed) === 0) return;
  e.flags &= ~EntFlag.Burrowed;
  e.targetable = true;
  w.vfx('burrow_emerge', e.x, e.y, 0, e.radius * 2, e.id);
}

const SKILLS = [Slot.Skill1, Slot.Skill2, Slot.Skill3] as const;
/** Forget `count` of the three skills, those that are ready first. */
export function forgetSkills(w: World, p: PlayerState, count: number, seconds: number): void {
  for (let k = 0; k < count; k++) {
    let best = -1;
    let bs = -1;
    for (const s of SKILLS) {
      if (!p.slots[s].ab || p.lockUntil[s] > w.time) continue;
      const score = w.rng.combat.next() + (p.slots[s].cd <= 0 ? 2 : 0);
      if (score > bs) {
        bs = score;
        best = s;
      }
    }
    if (best < 0) return;
    lockSlot(w, p, best, seconds);
    const ab = p.slots[best].ab;
    w.emit({ t: 'float', text: `Vergessen: ${ab ? ab.def.name : ''}`, x: p.actor.x, y: p.actor.y, style: 'bad' });
  }
}

// ── the storm of the Sandverschlinger ────────────────────────────────────────

export interface Gale {
  room: number;
  /** Sim time until which the storm of this room runs. */
  until: number;
  /** Storms that have blown over in this room (vw_name_syllables waits for them). */
  done: number;
}
const gales = new WeakMap<World, Gale>();
export function gale(w: World): Gale {
  let g = gales.get(w);
  if (!g || g.room !== w.layout.roomId || g.until > w.time + 60) {
    g = { room: w.layout.roomId, until: 0, done: 0 };
    gales.set(w, g);
  }
  return g;
}
export function stormRaging(w: World): boolean {
  return gale(w).until > w.time;
}

// ── plates for two ───────────────────────────────────────────────────────────

export const PLATE_RADIUS = 1.5;
/**
 * Who loads a plate? 0 / 1 = that player, 2 = a soul echo, -1 = nobody. Alone, a player who stands on it for
 * `settle` seconds leaves his echo there. `n` holds two numbers per plate from index `at` on: settling time, echo end.
 */
export function plateLoad(w: World, n: Float64Array, at: number, x: number, y: number, settle: number, echo: number, dt: number, ent: number): number {
  let on = -1;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (p && p.up && p.dashT <= 0 && dist2(p.actor.x, p.actor.y, x, y) <= PLATE_RADIUS * PLATE_RADIUS) on = i;
  }
  if (ablePlayers(w) < 2) {
    if (on >= 0 && n[at + 1] <= w.time) {
      n[at] += dt;
      if (n[at] >= settle) {
        n[at] = 0;
        n[at + 1] = w.time + echoTime(w, echo);
        w.vfx('soul_echo', x, y, undefined, undefined, ent, echoTime(w, echo));
        w.emit({ t: 'float', text: 'Seelenecho', x, y: y - 0.5, style: 'synergy' });
      }
    } else if (on < 0) n[at] = 0;
    if (on < 0 && n[at + 1] > w.time) return 2;
  }
  return on;
}
