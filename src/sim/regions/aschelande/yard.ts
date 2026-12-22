/**
 * Shared fight state of Malgrath's barracks yard: braziers, winches, the running pyre cast, logs on the pyre.
 * Written by the mechanics (./malgrath.ts) and the attack patterns (./malgrath_patterns.ts, ./malgrath_pyre.ts).
 */
import type { BossDef } from '../../../data/types';
import type { Interactable } from '../../core/entities';
import type { Actor } from '../../core/entities';
import type { World } from '../../core/world';
import { spawnInteractable } from '../../interact';
import { mechCarrier } from '../../bosses/framework';
import { resolvedParams } from '../../ai/patterns/lib';
import { DEG, angleGap, tagOf } from './util';

export const BRAZIERS = 4;
export const BRAZIER_TAGS = ['rune1', 'rune2', 'rune3', 'rune4'] as const;
export const WINCH_TAGS = ['lever1', 'lever2'] as const;

export class Yard {
  bossId = 0;
  /** The pyre cast is running / seconds until it goes off. */
  casting = false;
  castLeft = 0;
  /** Set by the Löschketten: the pattern has to break off without damage. */
  doused = false;
  /** Logs thrown onto the pyre by marching soldiers (New Game Plus). */
  logs = 0;
  readonly lit = new Uint8Array(BRAZIERS);
  /** Seconds until a brazier lights itself again (0 = never / already lit). */
  readonly relight = new Float64Array(BRAZIERS);
  /** Seconds until a brazier goes out by order (0 = not ordered). */
  readonly dousing = new Float64Array(BRAZIERS);
  /** Sim time until which a winch counts as pulled. */
  readonly pulled = new Float64Array(WINCH_TAGS.length);
  /** Outer edge of the ground that does not burn (metres from the centre). */
  outer = 18;
  sideOpen = false;

  reset(bossId: number): void {
    this.bossId = bossId;
    this.casting = false;
    this.castLeft = 0;
    this.doused = false;
    this.logs = 0;
    this.lit.fill(1);
    this.relight.fill(0);
    this.dousing.fill(0);
    this.pulled.fill(-1);
    this.outer = 18;
    this.sideOpen = false;
  }
}

const yards = new WeakMap<Actor, Yard>();
export function yardOf(boss: Actor): Yard {
  let y = yards.get(boss);
  if (!y) {
    y = new Yard();
    yards.set(boss, y);
  }
  if (y.bossId !== boss.id) y.reset(boss.id);
  return y;
}

/** Param of a mechanic's carrier attack outside of a mechanic callback (patterns, interactions). */
export function carrierParam(w: World, boss: Actor, mechanic: string, name: string, dflt: number): number {
  const car = boss.enemyDef ? mechCarrier(boss.enemyDef as BossDef, mechanic) : null;
  const v = car ? resolvedParams(w, car, boss.ai ? boss.ai.phase : 0)[name] : undefined;
  return v === undefined ? dflt : v;
}

/** Index of the burning brazier whose cone shelters the point (−1 = none). */
export function shelterOf(w: World, boss: Actor, y: Yard, x: number, py: number): number {
  const c = tagOf(w, 'center');
  const dx = x - c.x;
  const dy = py - c.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < carrierParam(w, boss, 'al_glutbecken', 'safeMinRadius', 10.4)) return -1;
  const half = (carrierParam(w, boss, 'al_glutbecken', 'safeArc', 28) / 2) * DEG;
  const a = Math.atan2(dy, dx);
  for (let i = 0; i < BRAZIERS; i++) {
    if (!y.lit[i]) continue;
    const b = w.layout.tags[BRAZIER_TAGS[i]];
    if (b && angleGap(a, Math.atan2(b.y - c.y, b.x - c.x)) <= half) return i;
  }
  return -1;
}

/** Room interactable by tag; the scene spawns them from RoomMeta, bare rooms (tests, training) get them here. */
export function yardPiece(w: World, tag: string, def: string): Interactable | null {
  for (let i = 0; i < w.interactables.length; i++) if (w.interactables[i].active && w.interactables[i].tag === tag) return w.interactables[i];
  const p = w.layout.tags[tag];
  if (!p) return null;
  const it = spawnInteractable(w, def, p.x, p.y, null, tag);
  if (it) it.usable = false;
  return it;
}
