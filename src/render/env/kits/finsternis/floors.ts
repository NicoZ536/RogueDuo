/**
 * Floors of the realm of darkness (LOOK.md, row Finsternis: "Knochenmosaik, kaum Erde"). The way through every room is
 * bone, set in small stones; what lies beside it is ash-grey limestone.
 */
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import type { FloorPattern, GroundPlan } from '../../ground/plan';
import type { GroundStyle } from '../../inkGround';
import type { FiArena, FiTheme } from './palette';
import type { Site } from './site';

const f = (kind: FloorPattern['kind'], level: number, stone: string, stoneLight: string, stoneDark: string, bed: string, stain: string, ink: string, edging = 0): FloorPattern => ({ kind, level, stone, stoneLight, stoneDark, bed, stain, ink, edging });

/**
 * [trim (stone of every kerb), floor, way, bed of a mirror pool]. The floor carries the figures: stone, joint and stain
 * lie close together, the way is one step lighter. What is loud stands at the walls.
 */
const POOL = f('ashlar', 0, '#4a4a50', '#525258', '#424248', '#333338', '#404046', '#2b2b30');
const bones = (edging: number): FloorPattern => f('cobble', 2, '#c6bca6', '#d1c7b0', '#bab09b', '#a0978a', '#b2a895', '#8c8377', edging);
const FLOORS: Record<FiTheme, readonly [FloorPattern, FloorPattern, FloorPattern, FloorPattern]> = {
  gassen: [
    f('ashlar', 3, '#aea48f', '#bcb29b', '#9f9582', '#7d766c', '#948b7d', '#6a645d'),
    f('setts', 1, '#a19b90', '#aba599', '#979186', '#857f77', '#938d82', '#756f68'),
    bones(0.2),
    POOL,
  ],
  richthof: [
    f('ashlar', 3, '#ab9468', '#bda679', '#937e58', '#6e6354', '#988668', '#5e564b'),
    f('diagonal', 1, '#a39b8d', '#ada596', '#999183', '#878075', '#958d80', '#756e65'),
    f('diagonal', 2, '#c0ad86', '#cab790', '#b4a17c', '#9b8d74', '#ae9d7e', '#857a68', 0.16),
    POOL,
  ],
  knochenfeld: [
    f('ashlar', 3, '#b4aa96', '#c1b7a2', '#a49a87', '#857e73', '#998f80', '#6f6961'),
    f('crazy', 1, '#a09a8d', '#a9a396', '#979184', '#898378', '#958f83', '#7b766d'),
    bones(0.2),
    POOL,
  ],
  sonnenhof: [
    f('ashlar', 3, '#b09768', '#c2aa7a', '#978059', '#6e6454', '#9b8868', '#5e574c'),
    f('diagonal', 1, '#9f9a92', '#a9a49b', '#959088', '#827d77', '#918c84', '#716d68'),
    bones(0.18),
    POOL,
  ],
  schwelle: [
    f('ashlar', 3, '#a09a90', '#aea79b', '#918b82', '#6f6963', '#8d877e', '#5b5651'),
    f('crazy', 1, '#a19a8f', '#aba498', '#979085', '#c0a26c', '#948d82', '#857a6b'),
    f('crazy', 1, '#a19a8f', '#aba498', '#979085', '#c0a26c', '#948d82', '#857a6b'),
    POOL,
  ],
};

export function groundStyle(theme: FiTheme, plan: GroundPlan): GroundStyle {
  const field = theme === 'knochenfeld';
  return {
    earth: '#8f897f', earthDark: '#6e6962', earthLight: '#a39b8c', moss: '#7d7870', mossDark: '#625e58', stone: '#a09a90', stoneLight: '#b8b1a4', stoneDark: '#7c766e',
    root: '#5a554f', leaf: ['#8a8070', '#746d62', '#625e5a'], waterBed: '#2a2a2f', ink: '#1a181d', gold: '#cfa85e',
    baseLight: theme === 'schwelle' ? 0.38 : field ? 0.42 : 0.36,
    tufts: 0, leaves: 0, pebbles: field ? 0.9 : 0.3, puddles: 0, sigil: false, mossiness: 0.12, dapples: 0, plan, island: true,
  };
}

export function floorPlan(l: RoomLayout, s: Site, theme: FiTheme, arena: FiArena): GroundPlan {
  const { w, h, tiles } = l;
  const floors = [...FLOORS[theme]];
  const cells = new Uint8Array(w * h);
  const open = new Uint8Array(w * h);
  for (let i = 0; i < cells.length; i++) {
    const t = tiles[i] as number;
    if (t === Tile.Pit || t === Tile.Bridge || (t === Tile.Void && s.lake[i])) open[i] = 1;
    if (s.wall[i] || s.lake[i] || s.terrace[i] || open[i]) continue;
    cells[i] = t === Tile.FloorAlt ? 3 : t === Tile.Water ? 4 : 2;
  }
  const seals: { x: number; y: number; r: number; floor: number; metal: string }[] = [];
  const c = l.tags.center;
  const metal = '#c9a45c';
  if (arena === 'nharos' && c) seals.push({ x: c.x, y: c.y, r: 5.2, floor: 0, metal });
  else if (arena === 'koloss' && c) seals.push({ x: c.x, y: c.y, r: 3.4, floor: 2, metal: '#a89470' });
  else if (c && arena === null && theme !== 'knochenfeld') for (const r of [3, 2.2]) {
    const first = cells[Math.floor(c.y) * w + Math.floor(c.x)] as number;
    let ok = first > 1;
    for (let a = 0; a < 16 && ok; a++) if (cells[Math.floor(c.y + Math.sin(a * 0.3927) * r) * w + Math.floor(c.x + Math.cos(a * 0.3927) * r)] !== first) ok = false;
    if (!ok) continue;
    seals.push({ x: c.x, y: c.y, r, floor: 0, metal });
    break;
  }
  return { cells, floors, seals, smooth: true, open };
}
