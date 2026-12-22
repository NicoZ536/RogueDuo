/** Ground points of a running attack (glyphs, aimed circles): plain storage per pooled enemy, no allocations. */
import type { Actor, AiState } from '../../core/entities';
import type { World } from '../../core/world';
import type { AttackCtx } from '../../enemies/types';
import { clampX, clampY, freeTelegraph, playerTargets } from '../../ai/patterns/lib';
import { findFreeSpot } from '../../core/collision';
import { dist2 } from './util';

export const MAX_MARKS = 8;
export class Marks {
  n = 0;
  readonly x = new Float64Array(MAX_MARKS);
  readonly y = new Float64Array(MAX_MARKS);
  readonly dir = new Float64Array(MAX_MARKS);
  readonly len = new Float64Array(MAX_MARKS);
  /** Player index the mark was made for (-1 = nobody). */
  readonly who = new Int8Array(MAX_MARKS);
  readonly tele = new Int32Array(MAX_MARKS);
  /** Sim time of the next redraw of a tracking mark. */
  draw = 0;
}
const all = new WeakMap<AiState, Marks>();
export function marksOf(ai: AiState): Marks {
  let m = all.get(ai);
  if (!m) {
    m = new Marks();
    all.set(ai, m);
  }
  return m;
}
export function endMarks(w: World, m: Marks): void {
  for (let i = 0; i < m.n; i++) {
    if (m.tele[i]) w.telegraphEnd(m.tele[i]);
    m.tele[i] = 0;
  }
  m.n = 0;
}

const players: Actor[] = [];
/** Living players, the target of the attack first. */
export function victims(c: AttackCtx, out: Actor[]): number {
  const n = playerTargets(c.w, out);
  if (n === 2 && c.target === out[1]) {
    out[1] = out[0];
    out[0] = c.target;
  }
  return n;
}

/**
 * `count` circles: the first `atPlayers` lie on the players (target first), the others at random within `spread`
 * of the target; all centres at least `gap` apart where the room allows it.
 */
export function placeCircles(c: AttackCtx, count: number, atPlayers: number, spread: number, r: number, gap: number, dur: number): Marks {
  const w = c.w;
  const m = marksOf(c.ai);
  m.n = 0;
  const n = victims(c, players);
  const ax = n > 0 ? players[0].x : c.ai.aimX;
  const ay = n > 0 ? players[0].y : c.ai.aimY;
  for (let i = 0; i < count && m.n < MAX_MARKS; i++) {
    let x = ax;
    let y = ay;
    let who = -1;
    if (i < atPlayers && i < n) {
      x = players[i].x;
      y = players[i].y;
      who = players[i].player ? players[i].player!.index : -1;
    } else {
      for (let tries = 0; tries < 10; tries++) {
        const a = w.rng.ai.next() * Math.PI * 2;
        const d = gap + w.rng.ai.next() * Math.max(0, spread - gap);
        const s = findFreeSpot(w, clampX(w, ax + Math.cos(a) * d), clampY(w, ay + Math.sin(a) * d), 0.4, 3);
        x = s.x;
        y = s.y;
        let ok = true;
        for (let k = 0; k < m.n && ok; k++) ok = dist2(x, y, m.x[k], m.y[k]) >= gap * gap;
        if (ok) break;
      }
    }
    m.x[m.n] = x;
    m.y[m.n] = y;
    m.who[m.n] = who;
    m.tele[m.n] = freeTelegraph(c, { k: 'circle', r }, x, y, 0, dur);
    m.n++;
  }
  return m;
}
