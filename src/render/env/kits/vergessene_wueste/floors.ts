/** Painted floors of the desert (env/inkGround.ts): sand with half-buried slabs outside, laid stone below ground. */
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import type { FloorPattern, GroundPlan } from '../../ground/plan';
import type { GroundStyle } from '../../inkGround';
import { hash } from '../fluesterwald/growth';
import type { VwArena, VwTheme } from './palette';

const f = (kind: FloorPattern['kind'], level: number, stone: string, stoneLight: string, stoneDark: string, bed: string, stain: string, edging?: number): FloorPattern => ({ kind, level, stone, stoneLight, stoneDark, bed, stain, edging });

/** [ground of the room, laid way, border stone] for the halls. */
const HALL: Record<'gruft' | 'archiv', readonly [FloorPattern, FloorPattern]> = {
  gruft: [
    f('ashlar', 1, '#a38c69', '#c4ad84', '#87714f', '#40342a', '#8d7350', 0),
    f('ashlar', 2, '#7d6a54', '#c9a05a', '#66543f', '#2c231d', '#6b573d', 0.16),
  ],
  archiv: [
    f('marble', 1, '#86705a', '#a08a6e', '#5d4b3e', '#2a211c', '#5c4c3d', 0),
    f('ashlar', 2, '#6d6153', '#c9a05a', '#574c42', '#251e1a', '#54483a', 0.16),
  ],
};

export function floorPlan(l: RoomLayout, theme: VwTheme, arena: VwArena): GroundPlan | undefined {
  // the rotunda is full of sand; the seams of its turning floor are paving like any other
  if ((theme !== 'gruft' && theme !== 'archiv') || arena === 'rotunde') return undefined;
  const { w, h, tiles } = l;
  const cells = new Uint8Array(w * h);
  const [a, b] = HALL[theme];
  for (let i = 0; i < cells.length; i++) {
    const t = tiles[i] as number;
    if (t === Tile.Wall || t === Tile.Void || t === Tile.Pit) continue;
    cells[i] = t === Tile.FloorAlt ? 2 : 1;
  }
  // sand that came down through the roof: fans from the walls and out of the corners
  const spills: { x: number; y: number; r: number; color: string; dark: string }[] = [];
  const mass = (x: number, y: number): boolean => x < 0 || y < 0 || x >= w || y >= h || tiles[y * w + x] === Tile.Wall;
  let n = l.seed % 1013;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (mass(x, y) || !(mass(x, y - 1) || mass(x - 1, y) || mass(x + 1, y))) continue;
    if (hash(n++ * 3 + x * 7) > (theme === 'gruft' ? 0.26 : 0.16)) continue;
    const r = 0.7 + hash(n * 5) * (theme === 'gruft' ? 1.7 : 1.2);
    if (spills.some((s) => Math.hypot(s.x - x, s.y - y) < s.r + r * 0.6)) continue;
    spills.push({ x: x + 0.5, y: y + (mass(x, y - 1) ? 0.1 : 0.5), r, color: '#c4aa7b', dark: '#7d6440' });
  }
  return { cells, floors: [a, b], seals: [], spills };
}

export function groundStyle(theme: VwTheme, plan: GroundPlan | undefined): GroundStyle {
  const hall = theme === 'gruft' || theme === 'archiv';
  const glas = theme === 'glas';
  return {
    earth: glas ? '#c0b297' : '#d4b98e',
    earthDark: glas ? '#b3a589' : '#c8ab80',
    earthLight: glas ? '#d6caad' : '#e4d0aa',
    moss: glas ? '#d2c7a9' : '#dfc9a0',
    mossDark: glas ? '#a89a80' : '#c0a274',
    stone: glas ? '#a0937c' : '#a8916d',
    stoneLight: '#bfa97f',
    stoneDark: glas ? '#85796a' : '#8f7a5c',
    root: '#8b7350',
    leaf: ['#e3d8bb', '#cdbf9b', '#b5a37d'],
    waterBed: '#7d6440',
    ink: '#241826',
    gold: '#c9a05a',
    baseLight: hall ? 0.26 : 0.66,
    tufts: 0,
    leaves: theme === 'archiv' ? 1.1 : hall ? 0.4 : theme === 'stadt' ? 0.18 : 0.05,
    pebbles: glas ? 0.9 : 0.5,
    puddles: 0,
    sigil: false,
    mossiness: 0.14,
    dapples: hall ? 1.5 : 0,
    paving: 'ashlar',
    softEarth: 1,
    island: theme === 'archiv',
    bridge: ['#a58a5f', '#8b7048', '#3a2c20'],
    plan,
  };
}
