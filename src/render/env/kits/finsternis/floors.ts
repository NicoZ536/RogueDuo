/**
 * Floors of the realm of darkness (LOOK.md, row Finsternis: "Knochenmosaik, kaum Erde"). The way through every room is
 * bone, set in small stones; what lies beside it is dyed violet by the black sun.
 */
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import type { FloorPattern, GroundPlan } from '../../ground/plan';
import type { GroundStyle } from '../../inkGround';
import type { FiArena, FiTheme } from './palette';
import type { Site } from './site';

const f = (kind: FloorPattern['kind'], level: number, stone: string, stoneLight: string, stoneDark: string, bed: string, stain: string, ink: string, edging = 0): FloorPattern => ({ kind, level, stone, stoneLight, stoneDark, bed, stain, ink, edging });

/** [trim (stone of every kerb), floor, way, bed of a mirror pool]. */
const POOL = f('ashlar', 0, '#3e3a46', '#474350', '#35313d', '#242129', '#33303b', '#1e1b24');
const bones = (edging: number): FloorPattern => f('cobble', 2, '#b9af9a', '#c9bfa8', '#a69c89', '#7c747a', '#978e88', '#6a626a', edging);
const FLOORS: Record<FiTheme, readonly [FloorPattern, FloorPattern, FloorPattern, FloorPattern]> = {
  gassen: [
    f('ashlar', 3, '#a39a8b', '#b3aa99', '#928a7f', '#625c64', '#8a8482', '#514a56'),
    f('setts', 1, '#8f8988', '#9d9692', '#827c7e', '#67616a', '#7b767a', '#565059'),
    bones(0.2),
    POOL,
  ],
  richthof: [
    f('ashlar', 3, '#a88d5e', '#bda274', '#8d7650', '#5a5048', '#958261', '#4a423f'),
    f('diagonal', 1, '#8d8788', '#9a9391', '#827c7f', '#676169', '#7c7679', '#544e58'),
    f('diagonal', 2, '#6a4346', '#75504e', '#5f3b40', '#4a3037', '#654146', '#452b32', 0.16),
    POOL,
  ],
  knochenfeld: [
    f('ashlar', 3, '#aca28e', '#bcb29d', '#9a917f', '#6e676a', '#8d857c', '#575056'),
    f('crazy', 1, '#8b857e', '#99928a', '#7f7974', '#6d676a', '#847e7a', '#655f64'),
    bones(0.2),
    POOL,
  ],
  sonnenhof: [
    f('ashlar', 3, '#ab8f5c', '#c2a673', '#8f774d', '#5a5048', '#978360', '#4a423f'),
    f('diagonal', 1, '#87818a', '#958e95', '#7c767f', '#625c67', '#777179', '#504a56'),
    bones(0.18),
    POOL,
  ],
  schwelle: [
    f('ashlar', 3, '#8f8989', '#a09a96', '#7f797d', '#5b555f', '#7f797d', '#48424d'),
    f('crazy', 1, '#827c82', '#918b8f', '#767076', '#c49a54', '#797378', '#5a4c4a'),
    f('crazy', 1, '#827c82', '#918b8f', '#767076', '#c49a54', '#797378', '#5a4c4a'),
    POOL,
  ],
};

export function groundStyle(theme: FiTheme, plan: GroundPlan): GroundStyle {
  const field = theme === 'knochenfeld';
  return {
    earth: '#7a7470', earthDark: '#56504f', earthLight: '#948c80', moss: '#6b656b', mossDark: '#4d484f', stone: '#8f8988', stoneLight: '#aba49e', stoneDark: '#686267',
    root: '#4a4250', leaf: ['#8a8070', '#6e6660', '#5c5460'], waterBed: '#1c1728', ink: '#150f20', gold: '#cfa85e',
    baseLight: theme === 'schwelle' ? 0.34 : field ? 0.36 : theme === 'richthof' ? 0.27 : 0.3,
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
