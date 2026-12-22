/**
 * Two fires at once: the braziers as a task for two people. Shared by the Frostwyrm, Ylvara and the soul puzzle
 * „Zwei Feuerschalen“. While a task runs a brazier burns alone for only a few seconds; both braziers of a valid pair
 * burning together solve it. Alone (or with the partner down) a soul echo lights the partner brazier.
 */
import type { Delayed } from '../../core/entities';
import type { World } from '../../core/world';
import { addCold, bindBraziers, douseAll, fkRoom, isLit, lightBrazier } from './room';
import { ablePlayers } from './util';

export type Pair = readonly [number, number];
/** Slots of the braziers (0 = brazier1). */
export const PAIR_TWO: readonly Pair[] = [[0, 1]];
export const PAIR_CROSS: readonly Pair[] = [
  [0, 2],
  [1, 3],
];

export interface FireTask {
  on: boolean;
  pairs: readonly Pair[];
  solved: boolean;
  /** Seconds a soul echo needs for the partner brazier. */
  hold: number;
  echo: boolean;
  /** Ewige Finsternis: this pair in this order (−1 = any). */
  first: number;
  second: number;
  wrongCold: number;
  /** Bumped per task so that a late echo of an old one does nothing. */
  serial: number;
}
const tasks = new WeakMap<World, FireTask>();
export function fireTask(w: World): FireTask {
  let t = tasks.get(w);
  if (!t) {
    t = { on: false, pairs: PAIR_TWO, solved: false, hold: 1.5, echo: true, first: -1, second: -1, wrongCold: 20, serial: 0 };
    tasks.set(w, t);
  }
  return t;
}

/** Where the braziers stand, for the order signs of Ewige Finsternis. */
const PLACE = ['im Norden', 'im Osten', 'im Süden', 'im Westen'] as const;
const PLACE_TWO = ['im Westen', 'im Osten'] as const;
export function placeName(slot: number, of: number): string {
  return of <= 2 ? PLACE_TWO[slot] : PLACE[slot];
}

function echo(w: World, d: Delayed): void {
  const t = fireTask(w);
  if (!t.on || t.serial !== d.n1 || fkRoom(w).layout !== d.ref) return;
  lightBrazier(w, d.n0, -1);
}
const partnerOf = (t: FireTask, slot: number): number => {
  for (let i = 0; i < t.pairs.length; i++) {
    const p = t.pairs[i];
    if (p[0] === slot) return p[1];
    if (p[1] === slot) return p[0];
  }
  return -1;
};

function onLit(w: World, slot: number, player: number): void {
  const t = fireTask(w);
  if (!t.on) return;
  const r = fkRoom(w);
  if (t.first >= 0 && slot !== t.first && !isLit(r, t.first)) {
    // the wrong verse first: both go out and the hall answers with cold
    douseAll(w);
    for (let i = 0; i < 2; i++) if (w.players[i]) addCold(w, i, t.wrongCold);
    w.emit({ t: 'announce', text: 'Falsche Reihenfolge', sub: 'Zuerst die Schale mit dem Zeichen I', style: 'warning' });
    return;
  }
  const mate = partnerOf(t, slot);
  if (mate < 0) return;
  if (isLit(r, mate)) {
    t.solved = true;
    return;
  }
  if (player < 0 || !t.echo || ablePlayers(w) > 1) return;
  const it = r.braziers[mate];
  if (!it) return;
  const d = w.schedule(t.hold, echo);
  d.n0 = mate;
  d.n1 = t.serial;
  d.ref = r.layout;
  w.vfx('soul_echo', it.x, it.y, undefined, undefined, it.id, t.hold);
  w.emit({ t: 'float', text: 'Seelenecho', x: it.x, y: it.y - 0.8, style: 'synergy' });
}

/** Put the fires out and set the task: `window` = seconds a brazier burns alone. */
export function startFires(w: World, pairs: readonly Pair[], window: number, hold: number, echoes: boolean): FireTask {
  const r = bindBraziers(w);
  const t = fireTask(w);
  t.on = true;
  t.solved = false;
  t.pairs = pairs;
  t.hold = hold;
  t.echo = echoes;
  t.first = t.second = -1;
  t.serial++;
  douseAll(w);
  // the echo must be able to answer before the first flame dies
  r.burnTime = Math.max(window, hold + 0.5);
  r.onLit = onLit;
  for (let i = 0; i < r.brazierCount; i++) {
    const it = r.braziers[i];
    if (it && r.relightAt[i] !== Infinity) it.highlight = true;
  }
  return t;
}
/** The task is over; whatever burns keeps burning. */
export function stopFires(w: World): void {
  const r = fkRoom(w);
  const t = fireTask(w);
  t.on = false;
  t.serial++;
  r.burnTime = 0;
  r.onLit = null;
  for (let i = 0; i < r.brazierCount; i++) {
    const it = r.braziers[i];
    if (it) it.highlight = false;
  }
}
/** Pick one valid pair and an order for it (Ewige Finsternis). */
export function orderFires(w: World, t: FireTask, wrongCold: number): void {
  const r = fkRoom(w);
  let n = 0;
  let pick: Pair | null = null;
  for (let i = 0; i < t.pairs.length; i++) {
    const p = t.pairs[i];
    if (!r.braziers[p[0]] || !r.braziers[p[1]] || r.relightAt[p[0]] === Infinity || r.relightAt[p[1]] === Infinity) continue;
    n++;
    if (w.rng.misc.next() * n < 1) pick = p;
  }
  if (!pick) return;
  const flip = w.rng.misc.next() < 0.5;
  t.first = flip ? pick[1] : pick[0];
  t.second = flip ? pick[0] : pick[1];
  t.wrongCold = wrongCold;
  const of = r.brazierCount;
  w.emit({ t: 'announce', text: `I ${placeName(t.first, of)} – II ${placeName(t.second, of)}`, sub: 'Entzündet die Schalen in dieser Reihenfolge', style: 'warning' });
}
