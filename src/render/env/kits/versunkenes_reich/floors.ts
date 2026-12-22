/** Floor plans of the five themes and three arenas for the ground painter (ground/plan.ts). */
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import type { FloorPattern, GroundPlan } from '../../ground/plan';
import type { GroundStyle } from '../../inkGround';
import { hash } from '../fluesterwald/growth';
import type { VrArena, VrTheme } from './palette';
import type { Site } from './site';

const f = (kind: FloorPattern['kind'], level: number, stone: string, stoneLight: string, stoneDark: string, bed: string, stain: string, ink: string, edging = 0): FloorPattern => ({ kind, level, stone, stoneLight, stoneDark, bed, stain, ink, edging });

/**
 * [quay, low ground, bed under water, accent on the low ground]. Three steps of one stone: the higher, the lighter;
 * what one walks on is light and drawn with soft seams, so that the ink belongs to the figures.
 */
const FLOORS: Record<VrTheme, readonly [FloorPattern, FloorPattern, FloorPattern, FloorPattern]> = {
  schleusen: [
    f('ashlar', 2, '#b4b0a1', '#c9c4b2', '#a7a597', '#7d7f78', '#98a297', '#4c5455', 0.34),
    f('ashlar', 1, '#93a19c', '#a5b0a8', '#87958f', '#5f6f6f', '#7d938c', '#42525a'),
    f('ashlar', 0, '#7c9291', '#8fa39e', '#718887', '#4f6568', '#688782', '#3a4f58'),
    f('grate', 1, '#7f9f93', '#a5bfb1', '#6b6152', '#43555a', '#86705f', '#3d4a4e'),
  ],
  gassen: [
    f('crazy', 2, '#b0aea3', '#c6c2b3', '#a2a297', '#7a7e7c', '#95a097', '#4a505a', 0.34),
    f('setts', 1, '#939fa3', '#a5afae', '#87949a', '#657179', '#7f9296', '#465363'),
    f('setts', 0, '#7b909a', '#8fa2a7', '#708691', '#526673', '#6a858e', '#3c4e60'),
    f('setts', 1, '#939fa3', '#a5afae', '#87949a', '#657179', '#7f9296', '#465363'),
  ],
  gaerten: [
    f('crazy', 2, '#b8b29d', '#cec7b1', '#aaa58f', '#838773', '#9ba488', '#53594e', 0.3),
    f('lawn', 1, '#8c9f77', '#aab588', '#7d926f', '#879a73', '#7c9676', '#5f7558'),
    f('crazy', 0, '#7d9488', '#92a598', '#718a7e', '#546b62', '#6c8b7c', '#3f5650'),
    f('lawn', 1, '#8c9f77', '#aab588', '#7d926f', '#879a73', '#7c9676', '#5f7558'),
  ],
  kanal: [
    f('ashlar', 2, '#ada796', '#c1b9a4', '#a09b8b', '#6f706a', '#87978a', '#474d4d', 0.28),
    f('grate', 1, '#7d998e', '#a3bcaf', '#6a604f', '#43555a', '#86705f', '#3d4a4e'),
    f('ashlar', 0, '#6f8887', '#829895', '#657e7e', '#48605f', '#5f7f7a', '#354a50'),
    f('grate', 1, '#7d998e', '#a3bcaf', '#6a604f', '#43555a', '#86705f', '#3d4a4e'),
  ],
  thron: [
    f('diagonal', 2, '#b4b4a9', '#c4c2b4', '#a8aaa2', '#848b8b', '#a3aaa4', '#525c62', 0.34),
    f('diagonal', 1, '#93a3a9', '#a3b0b2', '#8a9ba3', '#6b7d87', '#8599a0', '#4b5c69'),
    f('diagonal', 0, '#7c939e', '#8ca1a9', '#748c98', '#566c79', '#6f8a95', '#3f5463'),
    f('diagonal', 1, '#93a3a9', '#a3b0b2', '#8a9ba3', '#6b7d87', '#8599a0', '#4b5c69'),
  ],
};

/** Style of the plate: washes are hidden under the laid floors, small life stays rare. */
export function groundStyle(theme: VrTheme, plan: GroundPlan): GroundStyle {
  return {
    earth: '#4a5452', earthDark: '#2c383b', earthLight: '#6c7670', moss: '#566f5c', mossDark: '#3a5348', stone: '#8f9088', stoneLight: '#b7b3a4', stoneDark: '#6d726e',
    root: '#4a5148', leaf: ['#4d6652', '#5f7a5c', '#3c5548'], waterBed: '#22343a', ink: '#0f1620', gold: '#c9a35e',
    baseLight: theme === 'kanal' ? 0.24 : theme === 'thron' ? 0.27 : 0.33,
    tufts: theme === 'gaerten' ? 3 : 0.8, leaves: theme === 'gaerten' ? 0.5 : 0.25, pebbles: 0.5, puddles: theme === 'schleusen' ? 0 : 0.004,
    sigil: false, mossiness: 0.3, dapples: 0, plan, island: true,
  };
}

export function floorPlan(l: RoomLayout, s: Site, theme: VrTheme, arena: VrArena): GroundPlan {
  const { w, h, tiles } = l;
  const [quay, low, bed, accent] = FLOORS[theme];
  const floors: FloorPattern[] = [quay, low, bed, accent];
  // the six islands of the throne hall stand above the water like the dais does
  if (arena === 'koenig') floors[1] = { ...quay, stone: '#a7afac', stoneLight: '#bcc1b8', stoneDark: '#9aa4a4', level: 1, edging: 0.34 };
  if (arena === 'hofdame') floors[1] = { ...quay, stone: '#a2adae', stoneLight: '#b7bfba', stoneDark: '#95a2a6', level: 1, edging: 0.36 };
  const cells = new Uint8Array(w * h);
  const open = new Uint8Array(w * h);
  for (let i = 0; i < cells.length; i++) {
    const t = tiles[i] as number;
    if (s.raft[i] || t === Tile.Pit) open[i] = 1;
    if (s.wall[i] || s.lake[i] || s.terrace[i] || s.raft[i] || t === Tile.Pit) continue;
    cells[i] = t === Tile.FloorAlt ? 2 : t === Tile.Water || t === Tile.Bridge ? 3 : 1;
  }
  if (theme === 'schleusen') {
    // drains: bronze gratings, two cells long, set into the low ground
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 2; x++) {
      if ((x + y * 2) % 7 !== 0 || hash(x * 31 + y * 17 + l.seed) < 0.72) continue;
      let ok = true;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 2; dx++) if (tiles[(y + dy) * w + x + dx] !== Tile.FloorAlt) ok = false;
      if (ok) {
        cells[y * w + x] = 4;
        cells[y * w + x + 1] = 4;
      }
    }
  }
  const seals: { x: number; y: number; r: number; floor: number; metal: string }[] = [];
  const c = l.tags.center;
  const metal = '#b8975c';
  if (arena === 'hofdame') seals.push({ x: 16, y: 13, r: 3.6, floor: 2, metal });
  else if (arena === 'koenig') seals.push({ x: 28.6, y: 16, r: 1.6, floor: 0, metal });
  else if (c && arena === null) for (const r of [3, 2.2]) {
    const first = cells[Math.floor(c.y) * w + Math.floor(c.x)] as number;
    let ok = first > 0;
    for (let a = 0; a < 16 && ok; a++) if (cells[Math.floor(c.y + Math.sin(a * 0.3927) * r) * w + Math.floor(c.x + Math.cos(a * 0.3927) * r)] !== first) ok = false;
    if (!ok) continue;
    seals.push({ x: c.x, y: c.y, r, floor: Math.min(2, first - 1), metal });
    break;
  }
  // walls stand on slanted outlines (ramparts.ts): the floor runs on below them, or bare ground would show at the cuts
  const near = new Uint8Array(cells);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (s.wall[y * w + x] || s.terrace[y * w + x]) for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
    const o = x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h ? 0 : (cells[(y + dy) * w + x + dx] as number);
    if (o === 0) continue;
    near[y * w + x] = o === 4 ? 2 : o;
    break;
  }
  return { cells: near, floors, seals, smooth: true, open, wallEdges: true };
}
