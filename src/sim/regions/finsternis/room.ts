/**
 * State of the current room: lantern posts (burning / out / being relit), the solo soul echo, light and safety
 * queries. "Licht" (docs/regions/finsternis.md): within 6 m of a burning lantern post; within 4 m of a player with
 * the bundle flag `fi_own_light`; in the last phase of Nharos within 3 m of a held threshold stone.
 *
 * Lantern posts are interactables (`fi_lantern`): `on` = burning, so the state is part of every snapshot. They are
 * bound lazily on the first step, because scenes fill the room after its layout was set.
 */
import { FI_PROP_RULES } from '../../../data/content/world/finsternis/props';
import type { RoomLayout } from '../../api';
import { clearPath } from '../../ai/nav';
import { registerKnownFlags } from '../../combat/flags';
import { isFree } from '../../core/collision';
import type { Actor, Interactable, InteractFn } from '../../core/entities';
import type { World } from '../../core/world';
import { spawnInteractable } from '../../interact';
import type { QueueState } from './queue';
import { FI, alone, able, dist2 } from './util';

export const LANTERN = 'fi_lantern';
export const LANTERN_PROP = 'fi_lantern_post';
export const LIGHT_R = FI_PROP_RULES.lantern.lightRadius;
const OWN_LIGHT = 'fi_own_light';
const OWN_LIGHT_R = 4;
registerKnownFlags({ [OWN_LIGHT]: '[sim] the carrier is a light of four metres in the Finsternis (regions/finsternis/room)' });
export const MAX_LANTERNS = 16;

export interface Lantern {
  it: Interactable;
  /** Nobody can relight it before this time. */
  lockUntil: number;
  /** It lights up by itself at this time (Infinity = never). */
  selfAt: number;
  /** Seconds a bell has been within reach, and the tick it was last there. */
  bell: number;
  bellTick: number;
}

const HIST = 12;
const HIST_STEP = 0.5;

export class FiRoom {
  readonly layout: RoomLayout;
  bound = false;
  tick = -1;
  readonly lanterns: Lantern[] = [];
  readonly queues: QueueState[] = [];
  /** Solo soul echo: stands where the player was, counts as the partner until `echoUntil`. */
  echoX = 0;
  echoY = 0;
  echoUntil = 0;
  /** Additional light / safe places of the running fight (held stones, intact chain anchors). */
  extraLight: ((w: World, x: number, y: number) => boolean) | null = null;
  /** Schemen of the last fight go for whoever holds a stone. */
  shadeTarget: ((w: World, e: Actor) => Actor | null) | null = null;
  /** The eclipse pulse of the room waits (scripted moments of a boss). */
  pulseHold = false;
  /** Runtime ids of the arena scripts. */
  readonly dmgSeen: [number, number] = [0, 0];
  readonly hx = new Float32Array(HIST * 2);
  readonly hy = new Float32Array(HIST * 2);
  histN = 0;
  histT = 0;
  constructor(layout: RoomLayout) {
    this.layout = layout;
  }
}
const rooms = new WeakMap<World, FiRoom>();
export function fiRoom(w: World): FiRoom {
  let r = rooms.get(w);
  if (!r || r.layout !== w.layout) {
    r = new FiRoom(w.layout);
    rooms.set(w, r);
  }
  return r;
}

// ── lanterns ─────────────────────────────────────────────────────────────────

const relight: InteractFn = (w, it, player) => {
  const r = fiRoom(w);
  for (let i = 0; i < r.lanterns.length; i++) if (r.lanterns[i].it === it) light(w, i, player);
};
function bindOne(w: World, r: FiRoom, x: number, y: number, tag: string): void {
  if (r.lanterns.length >= MAX_LANTERNS) return;
  for (const q of r.lanterns) if (dist2(q.it.x, q.it.y, x, y) < 0.25) return;
  const it = spawnInteractable(w, LANTERN, x, y, relight, tag);
  if (!it) return;
  it.on = true;
  it.usable = false;
  r.lanterns.push({ it, lockUntil: 0, selfAt: Infinity, bell: 0, bellTick: 0 });
}
/** Tags `lantern<n>` and every lantern prop of the layout become working lanterns (once per room). */
export function bindRoom(w: World): FiRoom {
  const r = fiRoom(w);
  if (r.bound) return r;
  r.bound = true;
  const l = w.layout;
  // other regions use the word for tags of their own: there only real posts count
  if (l.scene === FI) {
    for (let i = 1; i <= MAX_LANTERNS; i++) {
      const t = l.tags[`lantern${i}`];
      if (t) bindOne(w, r, t.x, t.y, `lantern${i}`);
    }
  }
  for (let i = 0; i < l.props.length; i++) if (l.props[i].def === LANTERN_PROP) bindOne(w, r, l.props[i].x, l.props[i].y, `lantern_prop${i}`);
  return r;
}
/** One more burning lantern at run time (modifier „Tiefe Sonne“). */
export function addLantern(w: World, x: number, y: number): void {
  const r = bindRoom(w);
  bindOne(w, r, x, y, `lantern${r.lanterns.length + 1}`);
}
export function light(w: World, i: number, player: number): void {
  const q = fiRoom(w).lanterns[i];
  if (!q || q.it.on) return;
  q.it.on = true;
  q.it.usable = false;
  q.it.highlight = false;
  q.selfAt = Infinity;
  q.bell = 0;
  w.vfx('burst_holy', q.it.x, q.it.y, 0, 1.2, q.it.id);
  w.emit({ t: 'sfx', id: 'sfx_fi_lantern_light', x: q.it.x, y: q.it.y });
  w.emit({ t: 'env', change: `lantern_lit_${i + 1}` });
  if (player >= 0) w.emit({ t: 'float', text: 'Licht', x: q.it.x, y: q.it.y - 1, style: 'good' });
}
/** Put a lantern out. `lock` > 0: nobody can relight it for that long; `self`: then it lights up on its own. */
export function snuff(w: World, i: number, lock = 0, self = false): void {
  const q = fiRoom(w).lanterns[i];
  if (!q || !q.it.on) return;
  q.it.on = false;
  q.it.usable = lock <= 0;
  q.it.highlight = lock <= 0;
  q.lockUntil = w.time + lock;
  q.selfAt = self ? w.time + lock : Infinity;
  q.bell = 0;
  w.vfx('fi_lantern_snuff', q.it.x, q.it.y, 0, 1.4, q.it.id);
  w.emit({ t: 'sfx', id: 'sfx_fi_lantern_out', x: q.it.x, y: q.it.y });
  w.emit({ t: 'env', change: `lantern_out_${i + 1}` });
}
export function burning(w: World): number {
  const r = fiRoom(w);
  let n = 0;
  for (let i = 0; i < r.lanterns.length; i++) if (r.lanterns[i].it.on) n++;
  return n;
}
/** Nearest burning lantern within `range`; −1 = none. */
export function lanternNear(w: World, x: number, y: number, range: number): number {
  const r = fiRoom(w);
  let best = -1;
  let bd = range * range;
  for (let i = 0; i < r.lanterns.length; i++) {
    const it = r.lanterns[i].it;
    if (!it.on) continue;
    const d = dist2(it.x, it.y, x, y);
    if (d <= bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}
/** A Klageglocke hangs near its lanterns: after `delay` seconds the flame gives up. */
export function tollLanterns(w: World, x: number, y: number, range: number, delay: number, dt: number): void {
  const r = fiRoom(w);
  for (let i = 0; i < r.lanterns.length; i++) {
    const q = r.lanterns[i];
    if (!q.it.on || dist2(q.it.x, q.it.y, x, y) > range * range) continue;
    q.bell += dt;
    q.bellTick = w.tick;
    if (q.bell >= delay) snuff(w, i);
  }
}
function stepLanterns(w: World, r: FiRoom): void {
  for (let i = 0; i < r.lanterns.length; i++) {
    const q = r.lanterns[i];
    if (q.it.on) {
      if (q.bell > 0 && w.tick - q.bellTick > 2) q.bell = 0;
      continue;
    }
    if (w.time >= q.selfAt) light(w, i, -1);
    else if (!q.it.usable && w.time >= q.lockUntil) q.it.usable = q.it.highlight = true;
  }
  // a blow breaks the hold on a lantern
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p) continue;
    const t = p.actor.lastDamagedT;
    if (t === r.dmgSeen[i]) continue;
    r.dmgSeen[i] = t;
    if (p.interactHold <= 0) continue;
    for (let k = 0; k < r.lanterns.length; k++) {
      const it = r.lanterns[k].it;
      if (it.id !== p.interactId) continue;
      p.interactHold = 0;
      it.hold[i] = 0;
    }
  }
}

// ── light and company ────────────────────────────────────────────────────────

/** Is the point in the light? */
export function inLight(w: World, x: number, y: number, radius: number = LIGHT_R): boolean {
  if (lanternNear(w, x, y, radius) >= 0) return true;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (able(p) && dist2(p.actor.x, p.actor.y, x, y) <= OWN_LIGHT_R * OWN_LIGHT_R && p.build.hasFlag(OWN_LIGHT)) return true;
  }
  const r = fiRoom(w);
  return r.extraLight !== null && r.extraLight(w, x, y);
}
/** The soul echo of a lone player counts as the partner while it stands. */
export function echoStands(w: World): boolean {
  return fiRoom(w).echoUntil > w.time && alone(w);
}
export function leaveEcho(w: World, x: number, y: number, seconds: number): void {
  const r = fiRoom(w);
  r.echoX = x;
  r.echoY = y;
  r.echoUntil = w.time + seconds;
  w.vfx('soul_echo', x, y, undefined, undefined, undefined, seconds);
  w.emit({ t: 'float', text: 'Seelenecho', x, y: y - 0.8, style: 'synergy' });
}
/** Keep the echo of a lone player at a fixed point for the moment (last fight). */
export function soloEchoAt(w: World, x: number, y: number): void {
  const r = fiRoom(w);
  r.echoX = x;
  r.echoY = y;
  if (r.echoUntil < w.time + 0.2) r.echoUntil = w.time + 0.2;
}
/** Is this player next to his partner (alone: next to his echo)? */
export function inCompany(w: World, a: Actor, radius: number): boolean {
  const i = a.ownerPlayer;
  const q = w.players[i === 0 ? 1 : 0];
  if (able(q)) return dist2(q.actor.x, q.actor.y, a.x, a.y) <= radius * radius;
  const r = fiRoom(w);
  return echoStands(w) && dist2(r.echoX, r.echoY, a.x, a.y) <= radius * radius;
}

/** Remember where the players were: the solo echo of a pulse stands where he was a moment ago. */
function remember(w: World, r: FiRoom, dt: number): void {
  r.histT -= dt;
  if (r.histT > 0) return;
  r.histT += HIST_STEP;
  const k = r.histN++ % HIST;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p) continue;
    r.hx[i * HIST + k] = p.actor.x;
    r.hy[i * HIST + k] = p.actor.y;
  }
}
/** A lone player meets a room spell: his echo stays where he stood `ago` seconds before. */
export function soloEcho(w: World, ago: number, seconds: number): void {
  if (!alone(w) || echoStands(w)) return;
  const r = fiRoom(w);
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!able(p)) continue;
    const back = Math.min(r.histN, HIST, Math.max(1, Math.round(ago / HIST_STEP)));
    if (back <= 0 || r.histN === 0) leaveEcho(w, p.actor.x, p.actor.y, seconds);
    else {
      const k = (r.histN - back + HIST * 4) % HIST;
      leaveEcho(w, r.hx[i * HIST + k], r.hy[i * HIST + k], seconds);
    }
    return;
  }
}

const AWAY_STEPS = 16;
/**
 * The deep sun tears the echo away: it waits `dist` metres from the lone player at the end of a walk without detours,
 * towards the open side of the room. Where the room is too narrow for that, as far away as it allows.
 */
export function soloEchoAway(w: World, dist: number, seconds: number): void {
  if (!alone(w) || echoStands(w)) return;
  const c = w.layout.tags.center;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!able(p)) continue;
    const a = p.actor;
    const home = Math.atan2((c ? c.y : w.layout.h / 2) - a.y, (c ? c.x : w.layout.w / 2) - a.x);
    for (let d = dist; d >= 1; d -= 1) {
      for (let k = 0; k < AWAY_STEPS; k++) {
        // the way to the centre first, then further and further to both sides
        const turn = ((k + 1) >> 1) * (k % 2 === 0 ? 1 : -1);
        const dir = home + (turn * Math.PI * 2) / AWAY_STEPS;
        const x = a.x + Math.cos(dir) * d;
        const y = a.y + Math.sin(dir) * d;
        if (!isFree(w, x, y, a.radius, false) || !clearPath(w, a.x, a.y, x, y, a.radius, false)) continue;
        leaveEcho(w, x, y, seconds);
        return;
      }
    }
    leaveEcho(w, a.x, a.y, seconds);
    return;
  }
}

/** Once per tick. */
export function stepRoom(w: World, dt: number): FiRoom {
  const r = bindRoom(w);
  if (r.tick === w.tick) return r;
  r.tick = w.tick;
  stepLanterns(w, r);
  remember(w, r, dt);
  return r;
}
