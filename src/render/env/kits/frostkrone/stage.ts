/**
 * Staging: what the frost layer draws is taken out of the painted ground, walls follow the outline of the room, the
 * chasms get a broken rim, the mist gets its mountains, the halls their ribs and their silent guests. Works on a copy
 * of the layout and adds visuals only (no collision). Deterministic for a layout seed.
 */
import { Tile } from '../../../../sim/api';
import type { PropInst, RoomLayout } from '../../../../sim/api';
import { TileField, isFloor, isMass } from '../../ground/field';
import { Rand } from '../../ground/strokes';
import { outlines } from '../aschelande/contour';
import type { Outline, WallSpot } from '../aschelande/contour';
import { TALL } from './look';
import { fkTheme, isGlacier, isInside } from './palette';
import type { FkTheme } from './palette';

type XY = { x: number; y: number };
const FRONT = Math.PI / 2;
/** `rot` that turns the front of a piece (+Z) towards a direction on the ground. */
const facing = (dx: number, dy: number): number => Math.atan2(dy, dx);

const WALLS: Record<FkTheme, { wall: string; curb: string; piece: number; iso: number; block: string; blockLow: string }> = {
  fk_nordpass: { wall: 'fk_cliff_wall', curb: 'fk_cliff_curb', piece: 2.0, iso: 0.64, block: 'fk_crag', blockLow: 'fk_rock_frost' },
  fk_gefrorener_zug: { wall: 'fk_cliff_wall', curb: 'fk_cliff_curb', piece: 2.0, iso: 0.64, block: 'fk_crag', blockLow: 'fk_rock_frost' },
  fk_gletscherspalte: { wall: 'fk_glacier_wall', curb: 'fk_glacier_curb', piece: 2.0, iso: 0.64, block: 'fk_serac', blockLow: 'fk_glacier_curb' },
  fk_hochfirn: { wall: 'fk_steel_wall', curb: 'fk_steel_curb', piece: 2.0, iso: 0.68, block: 'fk_steel_pillar', blockLow: 'fk_rock_frost' },
  fk_stille_halle: { wall: 'fk_tomb_wall', curb: 'fk_tomb_curb', piece: 2.0, iso: 0.68, block: 'fk_tomb_pillar', blockLow: 'fk_sarcophagus' },
};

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

/**
 * The room as the painted ground sees it: ice, cracks, bridges and the edge of a drop are plain floor (the frost layer
 * draws them), only the inside of a drop stays a hole so that nothing is painted twice.
 */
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
  theme: FkTheme;
  rng: Rand;
  abyss: Uint8Array;
  /** Wall mass without the open drop, near and far blur; the drop itself. */
  wall: TileField;
  deep: TileField;
  drop: TileField;
  props: PropInst[];
  exits: XY[];
  add(def: string, x: number, y: number, rot?: number, scale?: number, variant?: number): void;
  floorAt(x: number, y: number): boolean;
  massAt(x: number, y: number): boolean;
}
const masked = (l: RoomLayout, test: (i: number) => boolean): Uint8Array => Uint8Array.from({ length: l.w * l.h }, (_, i) => (test(i) ? Tile.Wall : Tile.Floor));

export function stageLayout(src: RoomLayout, abyss = abyssOf(src)): RoomLayout {
  const theme = fkTheme(src.theme);
  const rng = new Rand(src.seed * 733 + 29);
  const { w, h } = src;
  const mass = masked(src, (i) => isMass(src.tiles[i] as number) && !abyss[i]);
  const drops = masked(src, (i) => abyss[i] === 1);
  const wall = new TileField(mass, w, h, isMass, 1);
  const deep = new TileField(mass, w, h, isMass, 3);
  const drop = new TileField(drops, w, h, isMass, 1);
  const over = (x: number, y: number): boolean => x < 0 || y < 0 || x >= w || y >= h || abyss[Math.floor(y) * w + Math.floor(x)] === 1;
  // (the frost layer draws the bridges themselves, so that they can break)
  const props: PropInst[] = src.props
    .filter((p) => p.ent !== 0 || (p.def !== 'fk_ice_bridge' && !over(p.x, p.y) && (wall.at(p.x, p.y) < 0.5 || /gate|figure|banner/.test(p.def) || (deep.at(p.x, p.y) > 0.93 && !TALL.test(p.def)))))
    .map((p) => (p.ent === 0 && p.def === 'fk_ice_pillar_cracked' && !peopled(src, theme) && p.variant >= 96 ? { ...p, def: 'fk_ice_pillar_empty' } : p));
  // drifts lie singly, in the lee of something, never in heaps
  const kept: XY[] = [];
  for (let i = props.length - 1; i >= 0; i--) {
    const p = props[i] as PropInst;
    if (p.def !== 'fk_snow_drift') continue;
    // (and only where a wall holds the snow: the open floor belongs to the fight)
    const m = wall.at(p.x, p.y);
    const held = isInside(theme) ? m > 0.28 && m < 0.6 : m > 0.1 || drop.at(p.x, p.y) > 0.1;
    if (!held || kept.some((k) => Math.hypot(k.x - p.x, k.y - p.y) < (isInside(theme) ? 6.5 : 3.4))) props.splice(i, 1);
    else kept.push(p);
  }
  const tiles = plateTiles(src, abyss);
  const lights = src.lights.map((li) => ({ ...li, intensity: li.intensity * ((li.color & 0xff) < 0x80 ? 0.75 : 0.42), color: (li.color & 0xff) < 0x80 ? 0xffbe78 : li.color }));
  const l: RoomLayout = { ...src, tiles, props, lights };
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? Tile.Void : (src.tiles[Math.floor(y) * w + Math.floor(x)] as number));
  const f: Fields = {
    src, theme, rng, abyss, wall, deep, drop, props,
    exits: Object.keys(src.tags).filter((k) => /^exit\d/.test(k)).map((k) => src.tags[k] as XY),
    add: (def, x, y, rot = FRONT, scale = 1, variant = Math.floor(rng.n() * 90)) => void props.push({ def, x, y, rot, scale, variant, ent: 0 } as PropInst),
    floorAt: (x, y) => isFloor(at(x, y)),
    massAt: (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? !isOpenAir(src, abyss) : mass[Math.floor(y) * w + Math.floor(x)] === Tile.Wall),
  };
  walls(f, { ...src, tiles: mass });
  if (abyss.includes(1)) rims(f, { ...src, tiles: drops });
  behind(f);
  if (isOpenAir(src, abyss) || theme === 'fk_nordpass' || theme === 'fk_gefrorener_zug') mountains(f);
  if (src.tags.pillar1 && src.tags.coffin) hall(f);
  return l;
}
/** Rule E-S5: in the halls of the tomb and in the rooms of the fights somebody is in every cracked pillar. */
const peopled = (l: RoomLayout, theme: FkTheme): boolean => theme === 'fk_stille_halle' || l.roomType === 'boss' || l.roomType === 'miniboss';

/** Would a full wall here hide walkable ground from the pitched camera? */
function lowAt(f: Fields, x: number, y: number, s: { ny: number }): boolean {
  if (s.ny < -0.35) return true;
  for (let d = 0.5; d <= 4; d += 0.7) if (f.floorAt(x, y - d)) return true;
  return false;
}

function walls(f: Fields, mass: RoomLayout): void {
  const spec = WALLS[f.theme];
  const gates = f.src.props.filter((p) => p.def === 'fk_steel_gate');
  for (const o of outlines(mass, spec.piece, spec.iso)) {
    if (o.length < 9.5) {
      const low = lowAt(f, o.cx, o.cy, { ny: 0 });
      f.add(low ? spec.blockLow : spec.block, o.cx, o.cy, FRONT, Math.min(1.35, Math.max(0.9, o.length / 6.4)));
      continue;
    }
    for (const s of o.spots) {
      const x = s.x - s.nx * 0.3;
      const y = s.y - s.ny * 0.3;
      if (f.exits.some((e) => Math.hypot(e.x - x, e.y - y) < 1.9)) continue;
      if (gates.some((g) => Math.hypot(g.x - x, g.y - y) < 1.7)) continue;
      // the border of the grid is no wall
      if (x < 0.4 || y < 0.4 || x > f.src.w - 0.4 || y > f.src.h - 0.4) continue;
      const low = lowAt(f, x, y, s);
      const rot = facing(s.nx, s.ny);
      f.add(low ? spec.curb : spec.wall, x, y, rot, 1);
      if (!low && isInside(f.theme) && s.i % 5 === 2) f.add(spec.block, x + s.nx * 0.1, y + s.ny * 0.1, rot, 0.92);
      if (!low && f.theme === 'fk_gletscherspalte' && s.i % 6 === 3) f.add('fk_serac', x - s.nx * 0.9, y - s.ny * 0.9, rot, 0.8);
    }
    island(f, o);
  }
}
/** A closed island that is too low for walls carries something on its back. */
function island(f: Fields, o: Outline): void {
  if (o.length > 40) return;
  const low = o.spots.every((s: WallSpot) => lowAt(f, s.x, s.y, s));
  if (!low) return;
  const kinds: Record<FkTheme, readonly string[]> = {
    fk_nordpass: ['fk_rock_frost', 'fk_stones'], fk_gefrorener_zug: ['fk_rock_frost', 'fk_cairn', 'fk_stones'], fk_gletscherspalte: ['fk_glacier_curb', 'fk_stones'], fk_hochfirn: ['crate', 'fk_stones', 'fk_glacier_curb'], fk_stille_halle: ['fk_sarcophagus', 'urn'],
  };
  const list = kinds[f.theme];
  f.add(list[Math.floor(f.rng.n() * list.length)] as string, o.cx, o.cy, FRONT + f.rng.r(-0.3, 0.3), 1);
}

/** The broken edge along every drop. */
function rims(f: Fields, drops: RoomLayout): void {
  const id = isGlacier(f.theme) ? 'fk_ice_rim' : 'fk_cornice';
  const { w, h, tiles } = f.src;
  const bridge = (x: number, y: number): boolean => {
    for (let q = -1; q <= 1; q++) for (let k = -1; k <= 1; k++) {
      const tx = Math.floor(x) + k;
      const ty = Math.floor(y) + q;
      if (tx >= 0 && ty >= 0 && tx < w && ty < h && tiles[ty * w + tx] === Tile.Bridge) return true;
    }
    return false;
  };
  for (const o of outlines(drops, 1.75, 0.5)) for (const s of o.spots) {
    if (x0(s.x, w) || x0(s.y, h) || bridge(s.x, s.y) || f.wall.at(s.x, s.y) > 0.4) continue;
    if (f.rng.n() < (id === 'fk_ice_rim' ? 0.72 : 0.5)) continue;
    f.add(id, s.x + s.nx * 0.02, s.y + s.ny * 0.02, facing(-s.nx, -s.ny), f.rng.r(0.85, 1.1));
  }
}
const x0 = (v: number, size: number): boolean => v < 0.6 || v > size - 0.6;

/** What stands on the closed ground behind the walls. */
function behind(f: Fields): void {
  const placed: XY[] = [];
  const free = (x: number, y: number, r: number): boolean => !placed.some((p) => Math.hypot(p.x - x, p.y - y) < r);
  // the camera looks north: what stands north of open ground may be tall, everything else stays knee-high
  const tallOk = (x: number, y: number, need: number): boolean => {
    for (let d = 0; d <= need; d += 0.8) for (const k of [-0.9, 0.9]) if (f.floorAt(x + k, y - d)) return false;
    return true;
  };
  const table: Record<FkTheme, readonly [string, string, string]> = {
    fk_nordpass: ['fk_crag', 'fk_pine_frozen', 'fk_rock_frost'],
    fk_gefrorener_zug: ['fk_pine_frozen', 'fk_crag', 'fk_procession_far'],
    fk_gletscherspalte: ['fk_serac', 'fk_serac', 'fk_glacier_curb'],
    fk_hochfirn: ['fk_rib_far', 'fk_steel_pillar', 'fk_glacier_curb'],
    fk_stille_halle: ['fk_dome_rib', 'fk_procession_far', 'fk_glacier_curb'],
  };
  const [big, second, small] = table[f.theme];
  for (let i = 0; i < 420; i++) {
    const x = f.rng.r(-4, f.src.w + 4);
    const y = f.rng.r(-5, f.src.h + 3);
    if (f.deep.at(x, y) < (isInside(f.theme) ? 0.955 : 0.88) || !f.massAt(x, y)) continue;
    const tall = tallOk(x, y, 5.6);
    if (!free(x, y, tall ? (isInside(f.theme) ? 3.4 : 2.7) : 2.2)) continue;
    if (tall && x > 1 && x < f.src.w - 1 && y < f.src.h - 1 && f.rng.n() < 0.06) continue;
    placed.push({ x, y });
    const r = f.rng.n();
    f.add(tall ? (r < 0.62 ? big : r < 0.86 ? second : small) : small, x, y, FRONT + f.rng.r(-0.5, 0.5), f.rng.r(0.85, 1.2));
  }
}

/** Peaks in the sea of mist; the fortress stands north of the road that leads to it. */
function mountains(f: Fields): void {
  const { w, h } = f.src;
  const placed: { x: number; y: number; r: number }[] = [];
  const floorNear = (x: number, y: number, r: number): number => {
    let best = r + 1;
    for (let q = -Math.ceil(r); q <= r; q++) for (let k = -Math.ceil(r); k <= r; k++) if (f.floorAt(x + k, y + q)) best = Math.min(best, Math.hypot(k, q));
    return best;
  };
  const put = (def: string, x: number, y: number, r: number, scale: number): void => {
    placed.push({ x, y, r });
    f.add(def, x, y, FRONT + (def === 'fk_fortress_far' ? 0 : f.rng.r(-0.6, 0.6)), scale);
  };
  const dropAt = (x: number, y: number): boolean => (x < 0 || y < 0 || x >= w || y >= h ? !f.massAt(x, y) : f.abyss[Math.floor(y) * w + Math.floor(x)] === 1);
  if (isOpenAir(f.src, f.abyss) && !f.src.props.some((p) => p.def === 'fk_steel_gate')) for (const x of [w * 0.5, w * 0.36, w * 0.66]) if (dropAt(x, -5) && floorNear(x, -4, 6) > 5) {
    put('fk_fortress_far', x, -5.5, 5, 1.15);
    break;
  }
  for (let i = 0; i < 500; i++) {
    const x = f.rng.r(-10, w + 10);
    const y = f.rng.r(-10, h + 8);
    if (!dropAt(x, y) || f.drop.at(x, y) < 0.9) continue;
    const near = floorNear(x, y, 7);
    // a peak never rises between the camera and walkable ground
    let hides = false;
    for (let d = 1; d <= 6 && !hides; d++) for (const k of [-2, 0, 2]) if (f.floorAt(x + k, y - d)) hides = true;
    const big = near > 4.6 && !hides;
    if (!big && (near < 2.1 || hides)) continue;
    const r = big ? 3.1 : 1.5;
    if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + r)) continue;
    if (big) put('fk_peak_far', x, y, r, f.rng.r(0.75, 1.15));
    else if (f.rng.n() < 0.5) put('fk_crag', x, y, r, f.rng.r(0.7, 0.95));
  }
}

/** Ylvara's hall: the kings of the outer ring stand with frozen mourners, the dome closes behind them. */
function hall(f: Fields): void {
  const c = f.src.tags.coffin as XY;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.196;
    const x = c.x + Math.cos(a) * 18.6;
    const y = c.y + Math.sin(a) * 18.6;
    if (y > c.y + 4 || !f.massAt(x, y)) continue;
    f.add('fk_dome_rib', x + Math.cos(a) * 1.8, y + Math.sin(a) * 1.8, facing(-Math.cos(a), -Math.sin(a)), 1.25);
  }
}
