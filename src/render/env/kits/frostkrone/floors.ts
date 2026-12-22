/** Ground plates: snow washes per theme and the laid floors (trodden way, steel deck, tomb stone, silver seal). */
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import type { FloorPattern, GroundPlan } from '../../ground/plan';
import type { GroundStyle } from '../../inkGround';
import type { FkTheme } from './palette';

const f = (kind: FloorPattern['kind'], stone: string, stoneLight: string, stoneDark: string, bed: string, stain: string, edging = 0, level = 1): FloorPattern => ({ kind, level, stone, stoneLight, stoneDark, bed, stain, edging });

/** [floor, accent (FloorAlt)]; null leaves the painted snow. */
const FLOORS: Partial<Record<FkTheme, readonly [FloorPattern | null, FloorPattern]>> = {
  fk_hochfirn: [
    f('plates', '#6b7682', '#97a5b0', '#57626e', '#262d37', '#8fa2b0'),
    f('lawn', '#6d7885', '#8b96a2', '#57626f', '#3c4652', '#8ea3b5', 0.22, 2),
  ],
  fk_stille_halle: [
    f('ashlar', '#a9b4bb', '#c9d2d8', '#8b979f', '#4b5863', '#7f909c'),
    f('inlay', '#5f6e7b', '#8797a3', '#4a5865', '#28323d', '#b4c2cb', 0.26, 2),
  ],
};

/** Rounds the ragged patches of the second floor and drops crumbs. */
function settle(cells: Uint8Array, w: number, h: number): void {
  const prev = new Uint8Array(cells.length);
  for (let pass = 0; pass < 2; pass++) {
    prev.set(cells);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (prev[y * w + x] !== 2) continue;
      let n = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (x + dx >= 0 && y + dy >= 0 && x + dx < w && y + dy < h && prev[(y + dy) * w + x + dx] === 2) n++;
      if (n < 2) cells[y * w + x] = 1;
    }
  }
}

export function floorPlan(l: RoomLayout, theme: FkTheme): GroundPlan | undefined {
  const pair = FLOORS[theme];
  if (!pair) return undefined;
  const cells = new Uint8Array(l.w * l.h);
  const base = pair[0] ? 1 : 0;
  for (let i = 0; i < cells.length; i++) {
    const t = l.tiles[i];
    if (t === Tile.Wall || t === Tile.Void || t === Tile.Pit) continue;
    cells[i] = t === Tile.FloorAlt ? 2 : base;
  }
  if (theme !== 'fk_stille_halle') settle(cells, l.w, l.h);
  if (!pair[0]) for (let i = 0; i < cells.length; i++) if (cells[i] === 1) cells[i] = 0;
  const seals: GroundPlan['seals'][number][] = [];
  const c = l.tags.center;
  if (theme === 'fk_stille_halle' && c) seals.push({ x: c.x, y: c.y, r: l.tags.pillar1 ? 6.2 : 3.6, floor: 0, metal: '#a9bac6' });
  const spills: NonNullable<GroundPlan['spills']>[number][] = [];
  // snow that came in and stayed
  if (theme === 'fk_hochfirn' || theme === 'fk_stille_halle') for (const p of l.props) if (p.def === 'fk_snow_drift' && p.variant % 2 === 0) spills.push({ x: p.x, y: p.y, r: 1.5 * p.scale, color: '#cddae3', dark: '#9fb2c1' });
  return { cells, floors: [pair[0] ?? pair[1], pair[1]], seals, spills };
}

const WASH: Record<FkTheme, Partial<GroundStyle>> = {
  // wind-packed snow; the paths are slabs the storm keeps free
  fk_nordpass: { earth: '#c6d4de', earthDark: '#a3b7c6', earthLight: '#dfe9ef', moss: '#8d9fae', mossDark: '#76899a', stone: '#8493a1', stoneLight: '#a9b7c2', stoneDark: '#6a7987', pebbles: 0.55, mossiness: 0.12, baseLight: 0.5 },
  fk_gefrorener_zug: { stone: '#93a2af', stoneLight: '#b9c6cf', stoneDark: '#76858f', earth: '#c2d0da', earthDark: '#9fb3c2', earthLight: '#dce7ee', moss: '#8a9cab', mossDark: '#738696', pebbles: 0.4, mossiness: 0.1, baseLight: 0.48 },
  fk_gletscherspalte: { earth: '#a9c9da', earthDark: '#7fa9c0', earthLight: '#cfe3ed', moss: '#6f9ab3', mossDark: '#5a849e', stone: '#8fb3c7', stoneLight: '#b9d6e4', stoneDark: '#7299b0', pebbles: 0.3, mossiness: 0.22, baseLight: 0.46 },
  fk_hochfirn: { earth: '#59646f', earthDark: '#3d4753', earthLight: '#7d8b97', moss: '#a9bac6', mossDark: '#8a9dab', pebbles: 0.1, mossiness: 0.1, baseLight: 0.34 },
  fk_stille_halle: { earth: '#98a5ae', earthDark: '#74828d', earthLight: '#bcc8cf', moss: '#8499a8', mossDark: '#6c8292', pebbles: 0.1, mossiness: 0.08, baseLight: 0.36 },
};

export function groundStyle(l: RoomLayout, theme: FkTheme): GroundStyle {
  return {
    earth: '#c6d4de', earthDark: '#a3b7c6', earthLight: '#dfe9ef', moss: '#8d9fae', mossDark: '#76899a', stone: '#8493a1', stoneLight: '#a9b7c2', stoneDark: '#6a7987',
    root: '#5c6a76', leaf: ['#b8c8d4', '#dce8ef', '#8fa3b2'], waterBed: '#24384a', ink: '#151a28', gold: '#a9bac6',
    baseLight: 0.38, tufts: 0.05, leaves: 0.12, pebbles: 0.4, puddles: 0, sigil: false, mossiness: 0.12, dapples: 0.5,
    ...WASH[theme],
    bridge: ['#a7cbdd', '#8fb9ce', '#5f8dac'],
    plan: floorPlan(l, theme),
  };
}
