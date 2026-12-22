/**
 * Staging: what the void layer draws is taken out of the painted ground, the edge of every plate breaks into crystal,
 * the hall gets its mirrors, and the drop around the room fills with islands, towers that hang head down and the
 * dome. Works on a copy of the layout and adds visuals only (no collision). Deterministic for a layout seed.
 */
import { Tile } from '../../../../sim/api';
import type { PropInst, RoomLayout } from '../../../../sim/api';
import { outlines } from '../../ground/curves';
import { TileField, isFloor, isMass } from '../../ground/field';
import { Rand } from '../../ground/strokes';
import { abArena, abTheme, isHall } from './palette';
import type { AbTheme } from './palette';

type XY = { x: number; y: number };
const FRONT = Math.PI / 2;
/** `rot` that turns the front of a piece (+Z) towards a direction on the ground. */
export const facing = (dx: number, dy: number): number => Math.atan2(dy, dx);

/** Tiles over the drop: pits and every void that is joined to one (a void between walls is only rock). */
export function abyssOf(l: RoomLayout): Uint8Array {
  const { w, h, tiles } = l;
  const out = new Uint8Array(w * h);
  const open: number[] = [];
  for (let i = 0; i < out.length; i++) if (tiles[i] === Tile.Pit) {
    out[i] = 1;
    open.push(i);
  }
  while (open.length > 0) {
    const i = open.pop() as number;
    const x = i % w;
    const y = (i - x) / w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx;
      const ny = y + dy;
      const j = ny * w + nx;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || out[j] || tiles[j] !== Tile.Void) continue;
      out[j] = 1;
      open.push(j);
    }
  }
  return out;
}
/** Does the drop reach the border of the room? Then it surrounds it. */
export function isOpenAir(l: RoomLayout, abyss: Uint8Array): boolean {
  let n = 0;
  for (let x = 0; x < l.w; x++) n += (abyss[x] as number) + (abyss[(l.h - 1) * l.w + x] as number);
  for (let y = 0; y < l.h; y++) n += (abyss[y * l.w] as number) + (abyss[y * l.w + l.w - 1] as number);
  return n > l.w + l.h;
}
/** Bridges that run north-south (1) or east-west (0): the longer way through the deck wins, whole bridges agree. */
export function bridgeRuns(l: RoomLayout): Uint8Array {
  const { w, h, tiles } = l;
  const out = new Uint8Array(w * h);
  const seen = new Uint8Array(w * h);
  for (let s = 0; s < out.length; s++) {
    if (tiles[s] !== Tile.Bridge || seen[s]) continue;
    const list = [s];
    seen[s] = 1;
    let ns = 0;
    let ew = 0;
    for (let q = 0; q < list.length; q++) {
      const i = list[q] as number;
      const x = i % w;
      const y = (i - x) / w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        // where solid ground joins, there the way leads
        if (isFloor(tiles[j] as number) && tiles[j] !== Tile.Bridge) {
          if (dx) ew++;
          else ns++;
        }
        if (tiles[j] === Tile.Bridge && !seen[j]) {
          seen[j] = 1;
          list.push(j);
        }
      }
    }
    if (ns > ew) for (const i of list) out[i] = 1;
  }
  return out;
}

/** The room as the painted ground sees it: decks, glass, cracks and the edge of a drop are plain floor. */
export function plateTiles(l: RoomLayout, abyss: Uint8Array): Uint8Array {
  const { w, h } = l;
  const out = new Uint8Array(l.tiles);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (abyss[i]) {
      let inner = true;
      for (let q = -1; q <= 1 && inner; q++) for (let k = -1; k <= 1; k++) {
        const nx = x + k;
        const ny = y + q;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && !abyss[ny * w + nx]) inner = false;
      }
      out[i] = inner ? Tile.Pit : Tile.Floor;
    } else if (out[i] === Tile.Ice || out[i] === Tile.Cracked || out[i] === Tile.Bridge) out[i] = Tile.Floor;
  }
  return out;
}

interface Fields {
  src: RoomLayout;
  theme: AbTheme;
  rng: Rand;
  abyss: Uint8Array;
  open: boolean;
  wall: TileField;
  deep: TileField;
  props: PropInst[];
  exits: XY[];
  add(def: string, x: number, y: number, rot?: number, scale?: number, variant?: number): void;
  floorAt(x: number, y: number): boolean;
  massAt(x: number, y: number): boolean;
}
const masked = (l: RoomLayout, test: (i: number) => boolean): Uint8Array => Uint8Array.from({ length: l.w * l.h }, (_, i) => (test(i) ? Tile.Wall : Tile.Floor));

export function stageLayout(src: RoomLayout, abyss = abyssOf(src)): RoomLayout {
  const theme = abTheme(src.theme);
  const rng = new Rand(src.seed * 733 + 29);
  const { w, h } = src;
  const open = isOpenAir(src, abyss);
  const mass = masked(src, (i) => isMass(src.tiles[i] as number) && !abyss[i]);
  const drops = masked(src, (i) => abyss[i] === 1);
  const wall = new TileField(mass, w, h, isMass, 1);
  const deep = new TileField(mass, w, h, isMass, 3);
  const props: PropInst[] = src.props.filter((p) => p.ent !== 0 || (p.def !== 'ab_chain_bridge' && (wall.at(p.x, p.y) < 0.5 || deep.at(p.x, p.y) > 0.93 || p.def === 'ab_debris_drift')));
  // swarms over the way stay few and small: they must never hide a hero
  let swarms = 0;
  for (let i = props.length - 1; i >= 0; i--) {
    const p = props[i] as PropInst;
    if (p.def !== 'ab_debris_drift' || !isFloor(src.tiles[Math.floor(p.y) * w + Math.floor(p.x)] ?? Tile.Void)) continue;
    if (swarms++ % 3 === 0) props[i] = { ...p, scale: p.scale * 0.5 };
    else props.splice(i, 1);
  }
  const tiles = plateTiles(src, abyss);
  pave(tiles, mass, w, h, open);
  const l: RoomLayout = { ...src, tiles, props, lights: dimLights(src) };
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? Tile.Void : (src.tiles[Math.floor(y) * w + Math.floor(x)] as number));
  const f: Fields = {
    src, theme, rng, abyss, open, wall, deep, props,
    exits: Object.keys(src.tags).filter((k) => /^exit\d/.test(k)).map((k) => src.tags[k] as XY),
    add: (def, x, y, rot = FRONT, scale = 1, variant = Math.floor(rng.n() * 90)) => void props.push({ def, x, y, rot, scale, variant, ent: 0 } as PropInst),
    floorAt: (x, y) => isFloor(at(x, y)),
    massAt: (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? !open : mass[Math.floor(y) * w + Math.floor(x)] === Tile.Wall),
  };
  walls(f, { ...src, tiles: mass });
  if (abyss.includes(1)) rims(f, { ...src, tiles: drops });
  if (!open) {
    f.abyss = abyss.slice();
    outsideOf(src, abyss, open).forEach((v, i) => v && (f.abyss[i] = 1));
  }
  beyond(f);
  return l;
}

/** What the violet lamps of the rooms turn into per theme, and how much of them is left: the ground stays grey, magenta belongs to cracks and figures. */
const LAMPS: Record<string, readonly [number, number]> = {
  ab_rand: [0xb0a6bc, 0.5],
  ab_schwebende_ruinen: [0xbcaab4, 0.5],
  ab_kettengrube: [0xd6a478, 0.5],
  ab_spiegelhalle: [0xa8aec4, 0.5],
  ab_kanzel: [0xcaa8b0, 0.5],
};
function dimLights(src: RoomLayout): RoomLayout['lights'] {
  const [color, k] = LAMPS[src.theme] ?? (LAMPS.ab_rand as readonly [number, number]);
  return src.lights.map((l) => {
    const r = (l.color >> 16) & 255;
    const g = (l.color >> 8) & 255;
    const b = l.color & 255;
    // violet = red and blue both far above green
    return r > g * 1.2 && b > g * 1.35 ? { ...l, color, intensity: l.intensity * k } : l;
  });
}

/** Wall tiles joined to the border of a closed room: what lies outside of its walls. */
export function outerWalls(mass: Uint8Array, w: number, h: number): Uint8Array {
  const outer = new Uint8Array(mass.length);
  {
    const list: number[] = [];
    const push = (x: number, y: number): void => {
      const i = y * w + x;
      if (x < 0 || y < 0 || x >= w || y >= h || outer[i] || mass[i] !== Tile.Wall) return;
      outer[i] = 1;
      list.push(i);
    };
    for (let x = 0; x < w; x++) for (const y of [0, h - 1]) push(x, y);
    for (let y = 0; y < h; y++) for (const x of [0, w - 1]) push(x, y);
    while (list.length > 0) {
      const i = list.pop() as number;
      const x = i % w;
      const y = (i - x) / w;
      push(x + 1, y);
      push(x - 1, y);
      push(x, y + 1);
      push(x, y - 1);
    }
  }
  return outer;
}
/** Tiles outside a closed room: there the drop begins right behind the walls, the hall hangs in it like everything else. */
export function outsideOf(l: RoomLayout, abyss: Uint8Array, open: boolean): Uint8Array {
  return open ? new Uint8Array(l.w * l.h) : outerWalls(masked(l, (i) => isMass(l.tiles[i] as number) && !abyss[i]), l.w, l.h);
}

/** Walls are built on top of the paving, which runs on under the foot of the outer ones. */
function pave(tiles: Uint8Array, mass: Uint8Array, w: number, h: number, open: boolean): void {
  const outer = open ? new Uint8Array(mass.length) : outerWalls(mass, w, h);
  // the foot of an outer wall runs slanted through its tiles: no bare corner may show
  const foot = (i: number): boolean => {
    const x = i % w;
    const y = (i - x) / w;
    for (let q = -1; q <= 1; q++) for (let k = -1; k <= 1; k++) if (x + k >= 0 && y + q >= 0 && x + k < w && y + q < h && mass[(y + q) * w + x + k] !== Tile.Wall) return true;
    return false;
  };
  for (let i = 0; i < tiles.length; i++) if (mass[i] === Tile.Wall && (!outer[i] || foot(i))) tiles[i] = Tile.Floor;
}

/** Would a full wall here hide walkable ground from the pitched camera? */
function lowAt(f: Fields, x: number, y: number, ny: number): boolean {
  if (ny < -0.35) return true;
  for (let d = 0.5; d <= 2.7; d += 0.7) if (f.floorAt(x, y - d)) return true;
  return false;
}

function walls(f: Fields, mass: RoomLayout): void {
  const hall = isHall(f.theme);
  const [full, curb, pillar] = hall ? ['ab_mirror_wall', 'ab_mirror_curb', 'ab_mirror_pillar'] : ['ab_crystal_wall', 'ab_crystal_curb', 'ab_crystal_spire'];
  for (const o of outlines(mass, 2.0, 0.66)) {
    if (o.length < 9.5) {
      f.add(lowAt(f, o.cx, o.cy, 0) ? 'ab_crystal_curb' : pillar as string, o.cx, o.cy, FRONT, Math.min(1.3, Math.max(0.9, o.length / 6.4)));
      continue;
    }
    for (const s of o.spots) {
      const x = s.x - s.nx * 0.28;
      const y = s.y - s.ny * 0.28;
      if (f.exits.some((e) => Math.hypot(e.x - x, e.y - y) < 1.9)) continue;
      // the border of the grid is no wall
      if (x < 0.4 || y < 0.4 || x > f.src.w - 0.4 || y > f.src.h - 0.4) continue;
      const low = lowAt(f, x, y, s.ny);
      const rot = facing(s.nx, s.ny);
      f.add(low ? (curb as string) : (full as string), x, y, rot);
      if (!low && hall && s.i % 3 === 1) f.add(pillar as string, x - s.ny * 1.0 + s.nx * 0.12, y + s.nx * 1.0 + s.ny * 0.12, rot, 0.94);
    }
  }
}

/** Crystal breaks out along every edge. */
function rims(f: Fields, drops: RoomLayout): void {
  const { w, h, tiles } = f.src;
  const bridge = (x: number, y: number): boolean => {
    for (let q = -1; q <= 1; q++) for (let k = -1; k <= 1; k++) {
      const tx = Math.floor(x) + k;
      const ty = Math.floor(y) + q;
      if (tx >= 0 && ty >= 0 && tx < w && ty < h && tiles[ty * w + tx] === Tile.Bridge) return true;
    }
    return false;
  };
  const inset = (v: number, size: number): boolean => v < 0.6 || v > size - 0.6;
  for (const o of outlines(drops, 1.75, 0.5)) for (const s of o.spots) {
    if (inset(s.x, w) || inset(s.y, h) || bridge(s.x, s.y) || f.wall.at(s.x, s.y) > 0.4) continue;
    if (f.rng.n() < 0.72) continue;
    // (outlines look at the open ground; the pieces look over the edge)
    f.add('ab_crystal_rim', s.x + s.nx * 0.12, s.y + s.ny * 0.12, facing(-s.nx, -s.ny), f.rng.r(0.75, 1.3));
  }
}

/** The drop around the room: three sizes of islands, a tower head down, once the dome. */
function beyond(f: Fields): void {
  const { w, h } = f.src;
  const placed: { x: number; y: number; r: number }[] = [];
  const over = (x: number, y: number): boolean => (x < 0 || y < 0 || x >= w || y >= h ? true : f.abyss[Math.floor(y) * w + Math.floor(x)] === 1);
  const arena = abArena(f.src);
  /** Distance to walkable ground, and whether a piece of height `t` here would stand in front of some. */
  const clear = (x: number, y: number, r: number, t: number): boolean => {
    // nothing hangs between the fight and the camera: a column of the picture is free as soon as ground lies north of it
    if (y > h * 0.35) for (let q = 1; q <= 12; q += 1) if (f.floorAt(x, y - q) || f.floorAt(x - r, y - q) || f.floorAt(x + r, y - q)) return false;
    for (let q = -Math.ceil(r + t * 0.75); q <= r; q++) for (let k = -Math.ceil(r); k <= r; k++) if (f.floorAt(x + k, y + q)) return false;
    return true;
  };
  const put = (def: string, r: number, t: number, scale: number, x: number, y: number): boolean => {
    if (!over(x, y) || !clear(x, y, r * scale + 0.7, t * scale)) return false;
    if (placed.some((p) => Math.hypot(p.x - x, (p.y - y) * 0.8) < p.r + r * scale + 0.6)) return false;
    if (arena === 'kanzel' && ((Math.abs(x - w / 2) < 9.5 && y < 5) || chained(f, x, y))) return false;
    placed.push({ x, y, r: r * scale });
    f.add(def, x, y, FRONT + (/tower/.test(def) ? 0 : f.rng.r(-0.7, 0.7)), scale);
    return true;
  };
  const spread = (def: string, r: number, t: number, n: number, smin: number, smax: number): void => {
    for (let i = 0, got = 0; i < 160 && got < n; i++) if (put(def, r, t, f.rng.r(smin, smax), f.rng.r(-7, w + 7), f.rng.r(-7, h + 5))) got++;
  };
  // the north is what the camera sees most: it gets the landmarks
  for (let i = 0; i < 40; i++) if (put('ab_dome_far', 3.2, 5, 1.1, f.rng.r(w * 0.2, w * 0.8), f.rng.r(-7, -3))) break;
  for (let i = 0, got = 0; i < 80 && got < 2; i++) if (put('ab_tower_far', 1.6, 8, f.rng.r(0.85, 1.1), f.rng.r(-3, w + 3), f.rng.r(-7, h * 0.4))) got++;
  spread('ab_isle_far', 2.7, 6.5, 5, 0.85, 1.15);
  spread('ab_isle_far', 2.7, 6, 5, 0.4, 0.62);
}
/** Keep the ways of the six chains free. */
function chained(f: Fields, x: number, y: number): boolean {
  for (let i = 1; i <= 6; i++) {
    const c = f.src.tags['chain' + i] as XY | undefined;
    if (c && Math.hypot(c.x - x, c.y - y) < 6) return true;
  }
  return false;
}
