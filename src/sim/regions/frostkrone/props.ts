/**
 * Props the scripts of the Frostkrone put up, empty or take away: frozen figures (never a target, thawed by the
 * mourners and the bosses), cracked pillars that hold one of them, ice walls with a hit counter per segment.
 * A prop created at runtime is a PropEnt plus a PropInst in the layout, like the props the room came with.
 */
import { DB } from '../../../data/registry';
import { EntKind, Tile, type PropInst } from '../../api';
import { registerEffectScript } from '../../combat/effects';
import { moveActor } from '../../core/collision';
import { TEAM_ENEMY, type Actor, type Delayed, type PropDamageFn, type PropEnt } from '../../core/entities';
import type { World } from '../../core/world';
import { enemyHpLevelMul } from '../../enemies/scaling';
import { FK, dist2 } from './util';
import { fkRoom, touchProps, type IceWall } from './room';

export const FIGURE = 'fk_frozen_figure';
export const PILLAR = 'fk_ice_pillar';
export const PILLAR_CRACKED = 'fk_ice_pillar_cracked';
export const WALL = 'fk_ice_wall';

const LANCE = 'ylvara_eislanze';
/** Cover wears off: every lance of the Queen takes a third of a cracked pillar, other enemy shots only scratch it. */
const wearDown: PropDamageFn = (w, p, amount, src) => {
  if (!src || src.team !== TEAM_ENEMY) return amount;
  for (let i = 0; i < w.projectiles.length; i++) {
    const q = w.projectiles[i];
    if (q.active && q.abilityId === LANCE && dist2(q.x, q.y, p.x, p.y) < (p.radius + 1) * (p.radius + 1)) return p.maxHp / 3 + 0.01;
  }
  return Math.min(amount, p.maxHp / 30);
};

/** Figures become removable entities, breakable ice is as tough as the region's enemies (once per loaded room). */
export function prepareProps(w: World): void {
  const props = w.layout.props;
  for (let i = 0; i < props.length; i++) {
    const inst = props[i];
    if (inst.def === FIGURE && inst.ent === 0) figureEntity(w, inst, i);
  }
  const mul = enemyHpLevelMul(w.enemyLevel);
  for (let i = 0; i < w.props.length; i++) {
    const p = w.props[i];
    const hp = p.def.destructible?.hp ?? 0;
    if (!p.active || p.def.region !== FK || hp <= 1 || p.maxHp !== hp) continue;
    p.hp = p.maxHp = Math.max(1, Math.round(hp * mul));
    if (p.def.id === PILLAR_CRACKED) p.onDamage = wearDown;
  }
}
function figureEntity(w: World, inst: PropInst, index: number): PropEnt {
  const def = DB.props.get(FIGURE);
  const p = w.spawnProp();
  p.def = def;
  p.defIndex = DB.props.index(def.id);
  p.x = inst.x;
  p.y = inst.y;
  p.radius = def.radius * inst.scale;
  p.passive = true;
  p.propIndex = index;
  inst.ent = p.id;
  return p;
}

/** Put up a prop at runtime; a fallen one of the same kind lends its place in the layout. */
export function raiseProp(w: World, defId: string, x: number, y: number, rot: number, scale: number, variant: number): PropEnt | null {
  const def = DB.props.find(defId);
  if (!def) return null;
  const props = w.layout.props;
  let index = -1;
  for (let i = 0; i < props.length && index < 0; i++) {
    const q = props[i];
    if (q.def === defId && q.scale === scale && q.ent !== 0 && w.deadProps.has(q.ent)) index = i;
  }
  if (index < 0) {
    index = props.length;
    props.push({ def: defId, x, y, rot, scale, variant, ent: 0 });
  }
  const inst = props[index];
  if (inst.ent !== 0) w.deadProps.delete(inst.ent);
  inst.x = x;
  inst.y = y;
  inst.rot = rot;
  inst.variant = variant;
  const p = w.spawnProp();
  p.def = def;
  p.defIndex = DB.props.index(def.id);
  p.x = x;
  p.y = y;
  p.radius = def.radius * scale;
  p.hp = p.maxHp = Math.max(1, (def.destructible?.hp ?? 1) * enemyHpLevelMul(w.enemyLevel));
  p.passive = !def.destructible;
  p.propIndex = index;
  p.facing = rot;
  inst.ent = p.id;
  touchProps(w);
  w.roomSerial++;
  return p;
}
/** Take a prop out of the room without its destruction effects. */
export function dropProp(w: World, p: PropEnt): void {
  if (!p.active) return;
  p.active = false;
  w.deadProps.add(p.id);
  w.emit({ t: 'death', ent: p.id, kind: EntKind.Prop, def: p.defIndex, x: p.x, y: p.y, elite: false, boss: false });
  touchProps(w);
  w.roomSerial++;
}
export function propById(w: World, id: number): PropEnt | null {
  for (let i = 0; i < w.props.length; i++) if (w.props[i].id === id && w.props[i].active) return w.props[i];
  return null;
}

// ── frozen figures ───────────────────────────────────────────────────────────

/** Halls in which every cracked pillar holds somebody; elsewhere it depends on the variant (the renderer agrees). */
const FULL_HALLS: ReadonlySet<string> = new Set(['fk_stille_halle', 'arena_ylvara', 'arena_eisgardist']);
export function holdsFigure(w: World, p: PropEnt): boolean {
  if (fkRoom(w).emptied.has(p.id)) return false;
  if (FULL_HALLS.has(w.layout.theme ?? '')) return true;
  const inst = w.layout.props[p.propIndex];
  return !!inst && inst.variant < 96;
}
/** Can this prop give a figure to a lament? */
export function isFigureSource(w: World, p: PropEnt, pillars: boolean): boolean {
  if (!p.active) return false;
  return p.def.id === FIGURE || (pillars && p.def.id === PILLAR_CRACKED && holdsFigure(w, p));
}
export function countFigures(w: World, x: number, y: number, range: number, pillars: boolean): number {
  let n = 0;
  for (let i = 0; i < w.props.length; i++) {
    const p = w.props[i];
    if (isFigureSource(w, p, pillars) && dist2(p.x, p.y, x, y) <= range * range) n++;
  }
  return n;
}
/** Nearest figure to a point within `range` of (cx, cy); `skip` = ids already chosen. */
export function nearestFigure(w: World, x: number, y: number, cx: number, cy: number, range: number, pillars: boolean, skip: Float64Array | null, skipN: number): PropEnt | null {
  let best: PropEnt | null = null;
  let bd = Infinity;
  for (let i = 0; i < w.props.length; i++) {
    const p = w.props[i];
    if (!isFigureSource(w, p, pillars) || dist2(p.x, p.y, cx, cy) > range * range) continue;
    let used = false;
    for (let k = 0; k < skipN && skip && !used; k++) used = skip[k] === p.id;
    if (used) continue;
    const d = dist2(p.x, p.y, x, y) + p.id * 1e-6;
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}
/** The figure steps out: free standing ones vanish, a pillar stays where it is, empty. */
export function takeFigure(w: World, p: PropEnt): void {
  if (p.def.id === FIGURE) dropProp(w, p);
  else fkRoom(w).emptied.add(p.id);
}

registerEffectScript('fk_release_figure', (c, args) => {
  const w = c.w;
  for (let i = 0; i < w.props.length; i++) {
    const p = w.props[i];
    if (p.def.id !== PILLAR_CRACKED || p.active || Math.abs(p.x - c.x) > 0.01 || Math.abs(p.y - c.y) > 0.01) continue;
    touchProps(w);
    if (holdsFigure(w, p)) raiseProp(w, String(args.prop ?? FIGURE), p.x, p.y, Math.PI / 2, 1, w.layout.props[p.propIndex]?.variant ?? 0);
    return;
  }
});

// ── ice walls ────────────────────────────────────────────────────────────────

export interface WallSpec {
  /** Centre, direction along the wall, length and depth. */
  x: number;
  y: number;
  dir: number;
  length: number;
  thickness: number;
  spacing: number;
  duration: number;
  hits: number;
  fireBreaks: boolean;
  fireMul: number;
}
const segments = new WeakMap<PropEnt, { fire: number; breaks: boolean }>();
/** Every hit counts one, fire more (or it breaks the segment at once); the damage number does not matter. */
const countHit: PropDamageFn = (_w, p, _amount, src, dtype) => {
  if (src && src.team === TEAM_ENEMY) return 0;
  if (dtype !== 'fire') return 1;
  const s = segments.get(p);
  return !s ? 1 : s.breaks ? p.hp : s.fire;
};

/** Half length of the chord a wall may take through (x, y) along `dir`, up to the first wall or pit on that side. */
export function chord(w: World, x: number, y: number, dir: number, max: number): number {
  const cx = Math.cos(dir);
  const cy = Math.sin(dir);
  for (let d = 0.5; d < max; d += 0.5) {
    const t = w.tile(x + cx * d, y + cy * d);
    if (t === Tile.Wall || t === Tile.Void) return d;
  }
  return max;
}

/** Push everybody inside the footprint to the nearer long side. */
function clearFootprint(w: World, s: WallSpec): void {
  const c = Math.cos(s.dir);
  const n = Math.sin(s.dir);
  const half = Math.max(s.thickness / 2, 0.9);
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (!a.alive || a.boss || a.miniboss || a.baseSpeed <= 0) continue;
    const rx = a.x - s.x;
    const ry = a.y - s.y;
    const along = rx * c + ry * n;
    const lat = -rx * n + ry * c;
    const need = half + a.radius + 0.05;
    if (Math.abs(along) > s.length / 2 + a.radius || Math.abs(lat) >= need) continue;
    const side = lat >= 0 ? 1 : -1;
    const by = need - Math.abs(lat);
    moveActor(w, a, -n * side * by, c * side * by);
    a.vx = a.vy = 0;
  }
}

/** Raise the wall of `owner` (replaces an older one). Returns the number of segments. */
export function raiseWall(w: World, owner: Actor, s: WallSpec): number {
  const r = fkRoom(w);
  for (let i = r.walls.length - 1; i >= 0; i--) if (r.walls[i].owner === owner.id) meltWall(w, r.walls[i].serial);
  clearFootprint(w, s);
  const c = Math.cos(s.dir);
  const n = Math.sin(s.dir);
  const count = Math.max(1, Math.floor(s.length / s.spacing + 0.01));
  const scale = Math.min(1, Math.round((s.spacing + 0.1) * 55.5) / 100);
  const rad = 0.9 * scale;
  const ids: number[] = [];
  const coffin = w.layout.tags.coffin;
  for (let k = 0; k < count; k++) {
    const o = (k - (count - 1) / 2) * s.spacing;
    const x = s.x + c * o;
    const y = s.y + n * o;
    const t = w.tile(x, y);
    if (t === Tile.Wall || t === Tile.Void || t === Tile.Pit) continue;
    if (coffin && dist2(x, y, coffin.x, coffin.y) < (1.6 + 1.2) * (1.6 + 1.2)) continue;
    let taken = false;
    for (let i = 0; i < w.actors.length && !taken; i++) {
      const a = w.actors[i];
      taken = a.alive && (a.player !== null || a.boss || a.miniboss) && dist2(a.x, a.y, x, y) < (rad + a.radius) * (rad + a.radius);
    }
    const props = w.layout.props;
    for (let i = 0; i < props.length && !taken; i++) {
      const p = props[i];
      const pr = w.propRadius(p.def) * p.scale;
      if (pr <= 0 || (p.ent !== 0 && w.deadProps.has(p.ent))) continue;
      taken = dist2(p.x, p.y, x, y) < (pr + rad * 0.4) * (pr + rad * 0.4);
    }
    if (taken) continue;
    const p = raiseProp(w, WALL, x, y, s.dir, scale, (k * 37) & 255);
    if (!p) continue;
    p.hp = p.maxHp = Math.max(1, s.hits);
    p.onDamage = countHit;
    segments.set(p, { fire: s.fireMul, breaks: s.fireBreaks });
    ids.push(p.id);
  }
  const serial = ++r.wallSerial;
  r.walls.push({ serial, owner: owner.id, ids });
  const d = w.schedule(s.duration, meltDue);
  d.n0 = serial;
  return ids.length;
}
const meltDue = (w: World, d: Delayed): void => meltWall(w, d.n0);
export function meltWall(w: World, serial: number): void {
  const r = fkRoom(w);
  const i = r.walls.findIndex((q) => q.serial === serial);
  if (i < 0) return;
  const wall = r.walls[i];
  r.walls.splice(i, 1);
  for (const id of wall.ids) {
    const p = propById(w, id);
    if (!p) continue;
    w.vfx('burst_frost', p.x, p.y, 0, 0.8);
    dropProp(w, p);
  }
}
export function wallOf(w: World, owner: number): IceWall | null {
  return fkRoom(w).walls.find((q) => q.owner === owner) ?? null;
}
