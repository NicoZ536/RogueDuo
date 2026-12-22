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
    f('plates', '#76828e', '#8c99a5', '#6a7682', '#434d59', '#8fa2b0'),
    f('lawn', '#6d7885', '#828e9a', '#5f6a77', '#46515d', '#8798a8', 0.22, 2),
  ],
  fk_stille_halle: [
    f('ashlar', '#a3afb7', '#b4bfc6', '#95a2ab', '#6b7984', '#8b9ba6'),
    f('inlay', '#7d8c98', '#93a2ad', '#6d7c89', '#53616d', '#a3b2bc', 0.26, 2),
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
  return { cells, floors: [pair[0] ?? pair[1], pair[1]], seals };
}

const WASH: Record<FkTheme, Partial<GroundStyle>> = {
  // wind-packed snow; the paths are slabs the storm keeps free
  fk_nordpass: { earth: '#afc0ce', earthDark: '#9eb1c1', earthLight: '#bccbd7', moss: '#94a7b7', mossDark: '#8397a8', stone: '#93a4b3', stoneLight: '#a4b4c1', stoneDark: '#8596a6', pebbles: 0.3, mossiness: 0.1, baseLight: 0.5 },
  fk_gefrorener_zug: { stone: '#a3b2bf', stoneLight: '#b3c0ca', stoneDark: '#92a2af', earth: '#aabbca', earthDark: '#99acbc', earthLight: '#b8c7d3', moss: '#90a3b3', mossDark: '#7f93a4', pebbles: 0.25, mossiness: 0.1, baseLight: 0.48 },
  fk_gletscherspalte: { earth: '#a3bccb', earthDark: '#90acbd', earthLight: '#b3c9d5', moss: '#86a3b5', mossDark: '#7695a8', stone: '#98b2c1', stoneLight: '#a9c0cd', stoneDark: '#87a3b4', pebbles: 0.2, mossiness: 0.14, baseLight: 0.46 },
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
