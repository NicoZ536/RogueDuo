/**
 * Reads a room as architecture: which wall cells carry a wall and how high it may be without hiding anybody from the
 * pitched camera, where the lake begins, which ground can be under water. Pure functions of the layout.
 */
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import type { WallClass } from './walls';

export const CLASSES: readonly WallClass[] = ['low', 'mid', 'full'];

export interface Site {
  w: number;
  h: number;
  /** 0 = none, 1 low, 2 mid, 3 full. */
  wall: Uint8Array;
  /** Wall mass that belongs to the lake. */
  lake: Uint8Array;
  /** Closed-in wall mass: a low terrace. */
  terrace: Uint8Array;
  /** Cells of rails: a raft travels here, nothing is built on them. */
  raft: Uint8Array;
}

const massAt = (l: RoomLayout, x: number, y: number): boolean => {
  if (x < 0 || y < 0 || x >= l.w || y >= l.h) return true;
  const t = l.tiles[y * l.w + x];
  return t === Tile.Wall || t === Tile.Void;
};

/** Cells of wall mass between this one and the next open ground in the north (1 = directly behind it), at most 9. */
export function shade(l: RoomLayout, x: number, y: number): number {
  for (let k = 1; k < 9; k++) if (!massAt(l, x, y - k)) return k;
  return 9;
}

export interface BridgeSpan {
  cells: number[];
  /** True = one walks along x. */
  alongX: boolean;
  /** Leads over a hole. */
  deep: boolean;
}

/** Connected plank ways with their walking direction. */
export function bridges(l: RoomLayout): BridgeSpan[] {
  const { w, h, tiles } = l;
  const seen = new Uint8Array(w * h);
  const out: BridgeSpan[] = [];
  for (let i = 0; i < w * h; i++) {
    if (tiles[i] !== Tile.Bridge || seen[i]) continue;
    const cells = [i];
    seen[i] = 1;
    let ex = 0;
    let ey = 0;
    let deep = false;
    for (let k = 0; k < cells.length; k++) {
      const c = cells[k] as number;
      for (const [d, along] of [[-1, true], [1, true], [-w, false], [w, false]] as const) {
        const t = tiles[c + d] as number | undefined;
        if (t === undefined) continue;
        if (t === Tile.Bridge) {
          if (!seen[c + d]) {
            seen[c + d] = 1;
            cells.push(c + d);
          }
        } else if (t === Tile.Pit) deep = true;
        else if (t === Tile.Floor || t === Tile.FloorAlt) {
          if (along) ex++;
          else ey++;
        }
      }
    }
    let x0 = w;
    let x1 = 0;
    let y0 = h;
    let y1 = 0;
    for (const c of cells) {
      x0 = Math.min(x0, c % w);
      x1 = Math.max(x1, c % w);
      y0 = Math.min(y0, Math.floor(c / w));
      y1 = Math.max(y1, Math.floor(c / w));
    }
    out.push({ cells, alongX: ex === ey ? x1 - x0 >= y1 - y0 : ex > ey, deep });
  }
  return out;
}

export function readSite(l: RoomLayout): Site {
  const { w, h } = l;
  const n = w * h;
  const s: Site = { w, h, wall: new Uint8Array(n), lake: new Uint8Array(n), terrace: new Uint8Array(n), raft: new Uint8Array(n) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!massAt(l, x, y)) continue;
    let edge = false;
    for (let dy = -1; dy <= 1 && !edge; dy++) for (let dx = -1; dx <= 1; dx++) if (!massAt(l, x + dx, y + dy)) edge = true;
    if (!edge) continue;
    // the pitched view hides 0.7 m of ground per metre of wall
    const t = Math.min(shade(l, x, y), x > 0 ? shade(l, x - 1, y) + 1 : 9, x < w - 1 ? shade(l, x + 1, y) + 1 : 9);
    s.wall[y * w + x] = t <= 1 ? 1 : t === 2 ? 2 : 3;
  }
  // flood the rest from the border: what can be reached is lake
  const stack: number[] = [];
  const visit = (x: number, y: number): void => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = y * w + x;
    if (s.lake[i] || s.wall[i] || !massAt(l, x, y)) return;
    s.lake[i] = 1;
    stack.push(i);
  };
  for (let x = 0; x < w; x++) {
    visit(x, 0);
    visit(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    visit(0, y);
    visit(w - 1, y);
  }
  while (stack.length > 0) {
    const i = stack.pop() as number;
    const x = i % w;
    const y = (i - x) / w;
    visit(x + 1, y);
    visit(x - 1, y);
    visit(x, y + 1);
    visit(x, y - 1);
  }
  for (let i = 0; i < n; i++) if (!s.wall[i] && !s.lake[i] && massAt(l, i % w, Math.floor(i / w))) s.terrace[i] = 1;
  for (const hz of l.hazards) {
    if (hz.def !== 'hz_moving_platform') continue;
    const r = hz.r;
    const len = hz.h ?? 0;
    const c = Math.cos(hz.dir ?? 0);
    const d = Math.sin(hz.dir ?? 0);
    for (let k = 0; k <= len + 0.01; k += 0.5) for (let oy = -r + 0.5; oy < r; oy++) for (let ox = -r + 0.5; ox < r; ox++) {
      const tx = Math.floor(hz.x + c * k + ox);
      const ty = Math.floor(hz.y + d * k + oy);
      if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
      const t = l.tiles[ty * w + tx];
      // in a flooded hall rafts glide over wadeable water; only real holes are deep
      if (t === Tile.Pit || t === Tile.Bridge) s.raft[ty * w + tx] = 1;
    }
  }
  // bridges over deep water have water under them
  for (const b of bridges(l)) if (b.deep) for (const i of b.cells) s.raft[i] = 1;
  return s;
}

/** Tiles as the ground painter needs them: laid floor, wall footings, holes where deep water stands. */
export function plateTiles(l: RoomLayout, s: Site): Uint8Array {
  const out = new Uint8Array(l.tiles.length);
  for (let i = 0; i < out.length; i++) {
    const t = l.tiles[i] as number;
    if (s.lake[i]) out[i] = Tile.Pit;
    else if (s.wall[i] || s.terrace[i]) out[i] = Tile.Wall;
    else if (t === Tile.Pit || s.raft[i]) out[i] = Tile.Pit;
    else out[i] = Tile.Floor;
  }
  return out;
}

export interface Edge {
  /** First cell and length of a straight piece of wall front, along x (south) or y (east / west). */
  x: number;
  y: number;
  len: number;
  /** Direction the front looks to. */
  face: 's' | 'e' | 'w' | 'n';
  cls: number;
}

/** Straight runs of visible wall fronts of one height class. */
export function wallRuns(l: RoomLayout, s: Site): Edge[] {
  const out: Edge[] = [];
  const cls = (x: number, y: number): number => (x < 0 || y < 0 || x >= s.w || y >= s.h ? 0 : (s.wall[y * s.w + x] as number));
  const open = (x: number, y: number): boolean => !massAt(l, x, y);
  const scan = (face: Edge['face'], dx: number, dy: number, along: boolean): void => {
    const A = along ? s.h : s.w;
    const B = along ? s.w : s.h;
    for (let a = 0; a < A; a++) {
      let run: Edge | null = null;
      for (let b = 0; b <= B; b++) {
        const x = along ? b : a;
        const y = along ? a : b;
        const c = b < B ? cls(x, y) : 0;
        const free = c > 0 && (face === 's' ? cls(x, y + 1) === 0 : open(x + dx, y + dy));
        if (free && run && run.cls === c) run.len++;
        else {
          if (run) out.push(run);
          run = free ? { x, y, len: 1, face, cls: c } : null;
        }
      }
    }
  };
  scan('s', 0, 1, true);
  scan('n', 0, -1, true);
  scan('e', 1, 0, false);
  scan('w', -1, 0, false);
  return out;
}

/** Outer corners of the wall mass: [x, y, class]. */
export function corners(l: RoomLayout, s: Site): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let y = 0; y <= s.h; y++) for (let x = 0; x <= s.w; x++) {
    let n = 0;
    let c = 0;
    for (const [ox, oy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]] as const) {
      const cx = x + ox;
      const cy = y + oy;
      if (!massAt(l, cx, cy)) continue;
      n++;
      if (cx >= 0 && cy >= 0 && cx < s.w && cy < s.h) c = Math.max(c, s.wall[cy * s.w + cx] as number);
    }
    if (n === 1 && c > 0) out.push([x, y, c]);
  }
  return out;
}
