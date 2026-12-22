/**
 * Shared state of a Frostkrone room: the cold meter of both players, the fire braziers, slippery ground, the
 * switches of the boss arenas and geometry helpers (tall props, firm ground). One record per world, reset when the
 * layout object changes; only the cold meter survives the door.
 */
import { DB } from '../../../data/registry';
import type { PropInst, RoomLayout } from '../../api';
import { Tile } from '../../api';
import type { Actor, Interactable, InteractFn } from '../../core/entities';
import type { World } from '../../core/world';
import { spawnInteractable } from '../../interact';
import { circleBlocked } from '../../movement';
import type { PlayerState } from '../../players/player';
import { zoneContains } from '../../abilities/zones';

/** Which freeze fields of the room are running (arena states). */
export const FREEZE_ALL = 0;
export const FREEZE_OFF = 1;
export const FREEZE_OUTER = 2;
export const FREEZE_MIDDLE = 3;

export const COLD_MAX = 100;
export const MAX_BRAZIERS = 4;

/** An ice wall raised by an attack: its owner and the entity ids of the segments. */
export interface IceWall {
  serial: number;
  owner: number;
  ids: number[];
}

export class FkRoom {
  layout: RoomLayout | null = null;
  tick = -1;
  // ── cold ──
  /** 0..COLD_MAX per player index. */
  readonly cold: [number, number] = [0, 0];
  /** The room has a cold meter (hz_frost_aura). */
  hasCold = false;
  /** Arena state / song / enrage factors on the rise. */
  coldState = 1;
  coldSong = 1;
  coldRage = 1;
  // ── arena switches ──
  freeze = FREEZE_ALL;
  icicles = true;
  gusts = true;
  gustMul = 1;
  /** Falling players are put back within this radius of the centre tag (0 = anywhere). */
  safeR = 0;
  // ── braziers (index 0 = brazier1) ──
  readonly braziers: (Interactable | null)[] = [null, null, null, null];
  readonly relightAt = new Float64Array(MAX_BRAZIERS);
  /** Seconds after which a lit brazier dies down again (0 = burns on) and when it was lit. */
  burnTime = 0;
  readonly litAt = new Float64Array(MAX_BRAZIERS);
  brazierCount = 0;
  bound = false;
  /** Called when a player lights a brazier (boss mechanic, puzzle). */
  onLit: ((w: World, slot: number, player: number) => void) | null = null;
  readonly dmgSeen = new Float64Array(2);
  // ── props ──
  /** Entity ids of cracked pillars whose frozen figure has already left. */
  readonly emptied = new Set<number>();
  readonly walls: IceWall[] = [];
  wallSerial = 0;
  // ── geometry caches ──
  readonly tall: PropInst[] = [];
  tallProps = -1;
  tallDead = -1;
}

const rooms = new WeakMap<World, FkRoom>();
/** State of the current room (created and reset lazily). */
export function fkRoom(w: World): FkRoom {
  let r = rooms.get(w);
  if (!r) {
    r = new FkRoom();
    rooms.set(w, r);
  }
  if (r.layout !== w.layout) {
    r.layout = w.layout;
    r.tick = -1;
    r.hasCold = false;
    r.coldState = r.coldSong = r.coldRage = 1;
    r.freeze = FREEZE_ALL;
    r.icicles = r.gusts = true;
    r.gustMul = 1;
    r.safeR = 0;
    for (let i = 0; i < MAX_BRAZIERS; i++) r.braziers[i] = null;
    r.relightAt.fill(0);
    r.litAt.fill(0);
    r.burnTime = 0;
    r.brazierCount = 0;
    r.bound = false;
    r.onLit = null;
    r.dmgSeen.fill(-100);
    r.tallProps = -1;
    r.emptied.clear();
    r.walls.length = 0;
    if (w.layout.roomType === 'rest') r.cold[0] = r.cold[1] = 0;
  }
  return r;
}

// ── cold ─────────────────────────────────────────────────────────────────────

/** Direct change of a player's cold meter (boss attacks, gusts). Nothing happens in rooms without cold. */
export function addCold(w: World, player: number, amount: number): void {
  const r = fkRoom(w);
  if (!r.hasCold || player < 0) return;
  const v = r.cold[player] + amount;
  r.cold[player] = v < 0 ? 0 : v > COLD_MAX ? COLD_MAX : v;
}
export function coldOf(w: World, player: number): number {
  return player < 0 ? 0 : fkRoom(w).cold[player];
}

// ── braziers ─────────────────────────────────────────────────────────────────

const useBrazier: InteractFn = (w, it, player) => {
  const r = fkRoom(w);
  const slot = r.braziers.indexOf(it);
  if (slot >= 0) lightBrazier(w, slot, player);
};

/**
 * Put the braziers of the layout into the world: tag `brazierN` = burning, `brazierNx` = out. Lazily on the first
 * step, because scenes fill the room after its layout is set.
 */
export function bindBraziers(w: World): FkRoom {
  const r = fkRoom(w);
  if (r.bound) return r;
  r.bound = true;
  for (let i = 0; i < MAX_BRAZIERS; i++) {
    const tag = `brazier${i + 1}`;
    const lit = w.layout.tags[tag];
    const at = lit ?? w.layout.tags[`${tag}x`];
    if (!at) continue;
    let it: Interactable | null = null;
    for (let k = 0; k < w.interactables.length; k++) if (w.interactables[k].active && w.interactables[k].tag === tag) it = w.interactables[k];
    it ??= spawnInteractable(w, 'fk_brazier', at.x, at.y, null, tag);
    if (!it) continue;
    it.onUse = useBrazier;
    it.on = !!lit;
    it.usable = !lit;
    r.braziers[i] = it;
    r.brazierCount = i + 1;
  }
  return r;
}
export function isLit(r: FkRoom, slot: number): boolean {
  const it = r.braziers[slot];
  return !!it && it.on;
}
/** Light a brazier; `player` < 0 = a soul echo or a script. */
export function lightBrazier(w: World, slot: number, player: number): void {
  const r = fkRoom(w);
  const it = r.braziers[slot];
  if (!it || it.on) return;
  it.on = true;
  it.usable = false;
  it.highlight = false;
  r.litAt[slot] = w.time;
  w.vfx('burst_fire', it.x, it.y, 0, 1.4, it.id);
  w.emit({ t: 'sfx', id: 'sfx_fk_brazier_light', x: it.x, y: it.y });
  w.emit({ t: 'env', change: `brazier_lit_${slot + 1}` });
  if (r.onLit) r.onLit(w, slot, player);
}
/** Put a brazier out; it cannot be lit again for `lock` seconds. `frozen` = never again in this room. */
export function douseBrazier(w: World, slot: number, lock = 0, frozen = false): void {
  const r = fkRoom(w);
  const it = r.braziers[slot];
  if (!it) return;
  r.relightAt[slot] = frozen ? Infinity : w.time + lock;
  it.usable = !frozen && lock <= 0;
  if (!it.on) return;
  it.on = false;
  w.vfx('fk_brazier_douse', it.x, it.y, 0, 1.4, it.id);
  w.emit({ t: 'sfx', id: 'sfx_fk_brazier_douse', x: it.x, y: it.y });
  w.emit({ t: 'env', change: `brazier_out_${slot + 1}` });
}
export function douseAll(w: World, lock = 0): void {
  const r = bindBraziers(w);
  for (let i = 0; i < r.brazierCount; i++) if (r.braziers[i] && r.relightAt[i] !== Infinity) douseBrazier(w, i, lock);
}
/** Nearest burning brazier within `range`; -1 = none. */
export function litBrazierNear(w: World, x: number, y: number, range: number): number {
  const r = fkRoom(w);
  let best = -1;
  let bd = range * range;
  for (let i = 0; i < r.brazierCount; i++) {
    const it = r.braziers[i];
    if (!it || !it.on) continue;
    const d = (it.x - x) * (it.x - x) + (it.y - y) * (it.y - y);
    if (d <= bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

/** Once per tick: brazier timers, relight locks, a blow that breaks somebody's hold on a brazier. */
export function stepRoom(w: World): FkRoom {
  const r = bindBraziers(w);
  if (r.tick === w.tick) return r;
  r.tick = w.tick;
  for (let i = 0; i < r.brazierCount; i++) {
    const it = r.braziers[i];
    if (!it) continue;
    if (it.on) {
      if (r.burnTime > 0 && w.time - r.litAt[i] >= r.burnTime) douseBrazier(w, i);
    } else if (!it.usable && r.relightAt[i] <= w.time) it.usable = true;
  }
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p) continue;
    const t = p.actor.lastDamagedT;
    if (t === r.dmgSeen[i]) continue;
    r.dmgSeen[i] = t;
    if (p.interactHold <= 0) continue;
    for (let k = 0; k < r.brazierCount; k++) {
      const it = r.braziers[k];
      if (it && it.id === p.interactId) {
        p.interactHold = 0;
        it.hold[i] = 0;
      }
    }
  }
  return r;
}

/** Warmth at a point: burning braziers, camp fires. */
export function warmAt(w: World, x: number, y: number, radius: number): boolean {
  if (litBrazierNear(w, x, y, radius) >= 0) return true;
  const r2 = radius * radius;
  for (let i = 0; i < w.interactables.length; i++) {
    const it = w.interactables[i];
    if (it.active && it.def.id === 'campfire_rest' && (it.x - x) * (it.x - x) + (it.y - y) * (it.y - y) <= r2) return true;
  }
  const props = w.layout.props;
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (p.def === 'campfire' && (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) <= r2) return true;
  }
  return false;
}
/** Is the point inside a zone with this tag? */
export function inTaggedZone(w: World, x: number, y: number, tag: string): boolean {
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (z.active && z.tags.includes(tag) && zoneContains(z, x, y, 0)) return true;
  }
  return false;
}
/** Black ice under a point: ice tiles and slippery zones. */
export function slipperyAt(w: World, x: number, y: number): boolean {
  return w.tile(x, y) === Tile.Ice || inTaggedZone(w, x, y, 'slippery');
}

/** Player effect flags of the region's boons. */
export function hasFlag(p: PlayerState, flag: string): boolean {
  return p.build.hasFlag(flag);
}

// ── geometry ─────────────────────────────────────────────────────────────────

/** Standing tall props of the room (pillars, ice walls, pines, statues). Cached until props appear or break. */
export function tallProps(w: World): readonly PropInst[] {
  const r = fkRoom(w);
  const props = w.layout.props;
  if (r.tallProps !== props.length || r.tallDead !== w.deadProps.size) {
    r.tallProps = props.length;
    r.tallDead = w.deadProps.size;
    r.tall.length = 0;
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.ent !== 0 && w.deadProps.has(p.ent)) continue;
      const def = DB.props.find(p.def);
      if (def && def.tall && def.radius > 0) r.tall.push(p);
    }
  }
  return r.tall;
}
/** The room's props changed in place (a dead slot was reused). */
export function touchProps(w: World): void {
  fkRoom(w).tallProps = -1;
}

/** Prop hit by the last `coverRay`, or null (wall / nothing). */
export const rayHit: { prop: PropInst | null } = { prop: null };
/** Distance from (x, y) along `dir` to the first wall or tall prop, at most `max` (destructible props count too). */
export function coverRay(w: World, x: number, y: number, dir: number, max: number): number {
  const cx = Math.cos(dir);
  const cy = Math.sin(dir);
  let len = max;
  rayHit.prop = null;
  const l = w.layout;
  for (let d = 0.3; d < max; d += 0.3) {
    const tx = Math.floor(x + cx * d);
    const ty = Math.floor(y + cy * d);
    if (tx < 0 || ty < 0 || tx >= l.w || ty >= l.h || l.tiles[ty * l.w + tx] === Tile.Wall) {
      len = d;
      break;
    }
  }
  const tall = tallProps(w);
  for (let i = 0; i < tall.length; i++) {
    const p = tall[i];
    const rx = p.x - x;
    const ry = p.y - y;
    const along = rx * cx + ry * cy;
    if (along <= 0 || along - 2 > len) continue;
    const rr = w.propRadius(p.def) * p.scale;
    const off = Math.abs(-rx * cy + ry * cx);
    if (off >= rr) continue;
    const d = along - Math.sqrt(rr * rr - off * off);
    if (d > 0 && d < len) {
      len = d;
      rayHit.prop = p;
    }
  }
  return len;
}

/** Ground nothing takes away: no ice sheet, no bridge, no pit. */
export function firmTile(t: number): boolean {
  return t === Tile.Floor || t === Tile.FloorAlt || t === Tile.Ice;
}
const out = { x: 0, y: 0 };
/** Nearest firm, free standing point (shared result object; copy at once). */
export function firmSpot(w: World, x: number, y: number, r: number): { x: number; y: number } {
  const l = w.layout;
  const room = fkRoom(w);
  const c = l.tags.center;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  let bd = Infinity;
  out.x = l.spawns[0]?.x ?? x;
  out.y = l.spawns[0]?.y ?? y;
  for (let ring = 0; ring < 26 && ring - 1 < Math.sqrt(bd); ring++) {
    for (let dy = -ring; dy <= ring; dy++) {
      const step = Math.abs(dy) === ring ? 1 : ring * 2;
      for (let dx = -ring; dx <= ring; dx += step || 1) {
        const tx = cx + dx;
        const ty = cy + dy;
        if (tx < 1 || ty < 1 || tx >= l.w - 1 || ty >= l.h - 1 || !firmTile(l.tiles[ty * l.w + tx])) continue;
        const px = tx + 0.5;
        const py = ty + 0.5;
        if (room.safeR > 0 && c && (px - c.x) * (px - c.x) + (py - c.y) * (py - c.y) > (room.safeR - r) * (room.safeR - r)) continue;
        const d = (px - x) * (px - x) + (py - y) * (py - y);
        if (d >= bd || circleBlocked(l, px, py, r, false) || onProp(w, px, py, r)) continue;
        bd = d;
        out.x = px;
        out.y = py;
      }
    }
  }
  return out;
}
function onProp(w: World, x: number, y: number, r: number): boolean {
  const props = w.layout.props;
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    const pr = w.propRadius(p.def) * p.scale;
    if (pr <= 0 || (p.ent !== 0 && w.deadProps.has(p.ent))) continue;
    const m = pr + r;
    if ((p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) < m * m) return true;
  }
  return false;
}
export function isGrounded(a: Actor): boolean {
  return a.alive && !a.flying && a.z <= 0.3;
}
