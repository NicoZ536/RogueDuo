/**
 * „Die Anstehenden“ (hz_hollow_queue): citizens standing in line. They block the way, take no damage and are nobody's
 * target. An area hit that covers one of them, a dash into the line, the charge of a Gebeinriese or the call of a
 * Totenrufer tears some of them out: they come back as Schemen.
 *
 * Every citizen is a prop of the layout with an entity of its own (`passive`), so collision, navigation, prediction
 * and snapshots know him. They stand in fixed slots along the long axis; slot 0 is the head of the line. The shuffle of
 * a full line changes nothing about the occupied slots (the first one leaves, one more joins at the back), it is a
 * matter of the picture; after a loss the line closes up slot by slot at `shuffleSpeed`.
 */
import { DB } from '../../../data/registry';
import { EntKind } from '../../api';
import { TEAM_PLAYER, type Actor, type Delayed, type PropDamageFn, type PropEnt } from '../../core/entities';
import type { World } from '../../core/world';
import { spawnEnemy } from '../../enemies/spawn';
import { registerHazardScript, type HazardRuntime } from '../../world/hazards';
import { addProp } from '../../world/grid';
import { fiRoom } from './room';
import { dist2, segmentDistance } from './util';

export const CITIZEN = 'fi_hollow_citizen';
export const SHADE = 'fi_schemen';
/** Actor.spawnedBy of Schemen without a living caller: not part of the wave budget, half the experience. */
export const FROM_QUEUE = -1;

export interface QueueState {
  h: HazardRuntime;
  n: number;
  sx: Float32Array;
  sy: Float32Array;
  who: (PropEnt | null)[];
  left: number;
  readyAt: number;
  stepT: number;
  min: number;
}

const byProp = new WeakMap<PropEnt, QueueState>();

const brushed: PropDamageFn = (w, prop, _amount, src) => {
  const q = byProp.get(prop);
  if (!q || !src || src.team !== TEAM_PLAYER || (q.h.def.params.triggerAoe ?? 1) <= 0) return 0;
  const ab = src.player?.cast.ab;
  // blasts that land later than their cast are areas by nature; a swing of a single-target weapon is not
  if (ab && src.player && src.player.cast.state !== 0 && !ab.tags.includes('aoe')) return 0;
  tear(w, q, prop.x, prop.y);
  return 0;
};

function bind(w: World, index: number): PropEnt {
  const inst = w.layout.props[index];
  const def = DB.props.get(CITIZEN);
  const p = w.spawnProp();
  p.def = def;
  p.defIndex = DB.props.index(def.id);
  p.x = inst.x;
  p.y = inst.y;
  p.radius = def.radius * inst.scale;
  p.passive = true;
  p.propIndex = index;
  p.facing = inst.rot;
  p.onDamage = brushed;
  inst.ent = p.id;
  return p;
}

registerHazardScript('fi_hollow_queue', {
  init(w, h) {
    const i = h.inst;
    const p = h.def.params;
    const spacing = p.spacing ?? 1.1;
    const rot = i.rot ?? 0;
    const dir = i.dir ?? rot;
    const half = Math.max(i.r, 0.6);
    const n = Math.max(2, Math.floor((half * 2) / spacing));
    const q: QueueState = {
      h,
      n,
      sx: new Float32Array(n),
      sy: new Float32Array(n),
      who: new Array<PropEnt | null>(n).fill(null),
      left: 0,
      readyAt: 0,
      stepT: 0,
      min: p.minRemaining ?? 2,
    };
    const l = w.layout;
    for (let k = 0; k < n; k++) {
      const o = half - spacing * (k + 0.5);
      q.sx[k] = i.x + Math.cos(dir) * o;
      q.sy[k] = i.y + Math.sin(dir) * o;
      let at = -1;
      for (let m = 0; m < l.props.length && at < 0; m++) {
        const c = l.props[m];
        if (c.def === CITIZEN && c.ent === 0 && dist2(c.x, c.y, q.sx[k], q.sy[k]) < 0.3) at = m;
      }
      if (at < 0) {
        addProp(l, CITIZEN, q.sx[k], q.sy[k], { rot: dir, variant: (k * 41 + i.id * 17) & 255 });
        at = l.props.length - 1;
      }
      const e = bind(w, at);
      byProp.set(e, q);
      q.who[k] = e;
      q.left++;
    }
    h.data = q;
    fiRoom(w).queues.push(q);
  },
  step(w, h, dt) {
    const q = h.data as QueueState;
    const p = h.def.params;
    // a dash into the line
    if ((p.triggerDash ?? 1) > 0 && w.time >= q.readyAt) {
      for (let i = 0; i < 2; i++) {
        const pl = w.players[i];
        if (!pl || pl.dashT <= 0 || !pl.up) continue;
        const a = pl.actor;
        for (let k = 0; k < q.n; k++) {
          const e = q.who[k];
          if (!e || dist2(e.x, e.y, a.x, a.y) > 1.1 * 1.1) continue;
          tear(w, q, a.x, a.y);
          break;
        }
      }
    }
    if (q.left === q.n) return;
    q.stepT += dt;
    const every = (p.spacing ?? 1.1) / Math.max(0.05, p.shuffleSpeed ?? 0.25);
    if (q.stepT < every) return;
    q.stepT = 0;
    for (let k = 0; k + 1 < q.n; k++) {
      const e = q.who[k + 1];
      if (q.who[k] || !e || occupied(w, q.sx[k], q.sy[k])) continue;
      q.who[k] = e;
      q.who[k + 1] = null;
      const inst = w.layout.props[e.propIndex];
      e.x = inst.x = q.sx[k];
      e.y = inst.y = q.sy[k];
      w.emit({ t: 'propMove', index: e.propIndex, x: inst.x, y: inst.y, rot: inst.rot });
    }
  },
});
function occupied(w: World, x: number, y: number): boolean {
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (p && dist2(p.actor.x, p.actor.y, x, y) < 1) return true;
  }
  return false;
}

/** Take the citizen nearest to a point out of the line. Null when the line may not get any shorter. */
function take(w: World, q: QueueState, x: number, y: number): PropEnt | null {
  if (q.left <= q.min) return null;
  let best = -1;
  let bd = Infinity;
  for (let k = 0; k < q.n; k++) {
    const e = q.who[k];
    if (!e) continue;
    const d = dist2(e.x, e.y, x, y);
    if (d < bd) {
      bd = d;
      best = k;
    }
  }
  const e = q.who[best];
  if (!e) return null;
  q.who[best] = null;
  q.left--;
  q.stepT = 0;
  e.active = false;
  w.deadProps.add(e.id);
  w.emit({ t: 'death', ent: e.id, kind: EntKind.Prop, def: e.defIndex, x: e.x, y: e.y, elite: false, boss: false });
  return e;
}
function rise(w: World, d: Delayed): void {
  if (d.ref !== w.layout) return;
  const caller = d.srcId ? w.getAlive(d.srcId) : null;
  raiseShade(w, d.x, d.y, caller, 0.4);
}
/** A Schemen steps out of the crowd: half the experience, no part of the wave. */
export function raiseShade(w: World, x: number, y: number, caller: Actor | null, delay: number): Actor | null {
  const e = spawnEnemy(w, SHADE, x, y, { spawnDelay: delay, how: 'fade', spawnedBy: caller ? caller.id : FROM_QUEUE });
  if (e) e.xp = Math.round((e.xp || 0) * 0.5) || 1;
  return e;
}
function loose(w: World, q: QueueState, x: number, y: number, n: number, caller: Actor | null, delay: number): number {
  let k = 0;
  for (; k < n; k++) {
    const e = take(w, q, x, y);
    if (!e) break;
    const d = w.schedule(delay, rise);
    d.x = e.x;
    d.y = e.y;
    d.srcId = caller ? caller.id : 0;
    d.ref = w.layout;
    w.telegraph({ k: 'circle', r: 0.7 }, e.x, e.y, 0, delay, true, undefined, 'hazard');
    w.vfx('spawn_shadow', e.x, e.y, 0, 0.7);
  }
  return k;
}
/** Somebody disturbs the line at (x, y). */
export function tear(w: World, q: QueueState, x: number, y: number): boolean {
  if (w.time < q.readyAt || q.left <= q.min) return false;
  const p = q.h.def.params;
  q.readyAt = w.time + (p.triggerCooldown ?? 4);
  const n = w.rng.world.int(p.pullMin ?? 3, p.pullMax ?? 5);
  const got = loose(w, q, x, y, n, null, p.spawnDelay ?? 0.8);
  if (got > 0) w.emit({ t: 'sfx', id: 'sfx_fi_queue_torn', x, y });
  return got > 0;
}
/** The path of a charge crosses the lines of the room. */
export function crossQueues(w: World, x0: number, y0: number, x1: number, y1: number, half: number): void {
  const r = fiRoom(w);
  for (let i = 0; i < r.queues.length; i++) {
    const q = r.queues[i];
    if (w.time < q.readyAt) continue;
    for (let k = 0; k < q.n; k++) {
      const e = q.who[k];
      if (!e || segmentDistance(x0, y0, x1, y1, e.x, e.y) > half + e.radius) continue;
      tear(w, q, e.x, e.y);
      break;
    }
  }
}

// ── sources of a call ────────────────────────────────────────────────────────

/** Result of `findSource`: a line (queue) or a pile of bones (pile). */
export const source: { queue: QueueState | null; pile: PropEnt | null; x: number; y: number } = { queue: null, pile: null, x: 0, y: 0 };
/** Nearest source within `range`: first a line with people to spare, then an intact pile. */
export function findSource(w: World, x: number, y: number, range: number): boolean {
  source.queue = null;
  source.pile = null;
  const r = fiRoom(w);
  let bd = range * range;
  for (let i = 0; i < r.queues.length; i++) {
    const q = r.queues[i];
    if (q.left <= q.min) continue;
    for (let k = 0; k < q.n; k++) {
      const e = q.who[k];
      if (!e) continue;
      const d = dist2(e.x, e.y, x, y);
      if (d >= bd) continue;
      bd = d;
      source.queue = q;
      source.x = e.x;
      source.y = e.y;
    }
  }
  if (source.queue) return true;
  bd = range * range;
  for (let i = 0; i < w.props.length; i++) {
    const p = w.props[i];
    if (!p.active || p.def.id !== 'fi_bone_pile') continue;
    const d = dist2(p.x, p.y, x, y);
    if (d >= bd) continue;
    bd = d;
    source.pile = p;
    source.x = p.x;
    source.y = p.y;
  }
  return source.pile !== null;
}
/** The names are read out: `n` people step out of the line. */
export function callOut(w: World, q: QueueState, x: number, y: number, n: number, caller: Actor, delay: number): number {
  return loose(w, q, x, y, n, caller, delay);
}
