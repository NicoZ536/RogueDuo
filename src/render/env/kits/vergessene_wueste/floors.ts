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
    f('ashlar', 1, '#b09c7c', '#bca786', '#a49070', '#87745c', '#a28c6b', 0),
    f('ashlar', 1, '#a18d73', '#ab967a', '#968268', '#7d6b57', '#937d60', 0),
  ],
  archiv: [
    f('marble', 1, '#a5927b', '#aa9780', '#a08d76', '#7e6e5f', '#97846e', 0),
    f('ashlar', 1, '#988a78', '#a0917e', '#8f8170', '#75675b', '#8b7c68', 0),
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
    spills.push({ x: x + 0.5, y: y + (mass(x, y - 1) ? 0.1 : 0.5), r, color: '#c0a87f', dark: '#a68d68' });
  }
  return { cells, floors: [a, b], seals: [], spills };
}

export function groundStyle(theme: VwTheme, plan: GroundPlan | undefined): GroundStyle {
  const hall = theme === 'gruft' || theme === 'archiv';
  const glas = theme === 'glas';
  return {
    earth: glas ? '#a59c8a' : '#bfa886',
    earthDark: glas ? '#9d9481' : '#b59e7c',
    earthLight: glas ? '#b0a794' : '#c8b290',
    moss: glas ? '#aca390' : '#c4ad8a',
    mossDark: glas ? '#978e7c' : '#b09977',
    stone: glas ? '#968d7b' : '#ad9877',
    stoneLight: glas ? '#a0967f' : '#b7a180',
    stoneDark: glas ? '#8a816f' : '#a18c6c',
    root: '#8b7350',
    leaf: ['#e3d8bb', '#cdbf9b', '#b5a37d'],
    waterBed: '#7d6440',
    ink: '#241826',
    gold: '#c9a05a',
    baseLight: hall ? 0.4 : 0.66,
    tufts: 0,
    leaves: theme === 'archiv' ? 1.1 : hall ? 0.4 : theme === 'stadt' ? 0.18 : 0.05,
    pebbles: glas ? 0.5 : 0.3,
    puddles: 0,
    sigil: false,
    mossiness: 0.14,
    dapples: 0,
    paving: 'ashlar',
    softEarth: 1,
    island: theme === 'archiv',
    bridge: ['#a58a5f', '#8b7048', '#3a2c20'],
    pit: theme === 'archiv' ? { lip: '#86705a', floor: '#6a5a58', depth: 2.4 } : theme === 'gruft' ? { lip: '#947e60', floor: '#665856', depth: 2.0 } : { lip: '#a08a68', floor: '#6c5e5e', depth: 2.0 },
    plan,
  };
}
