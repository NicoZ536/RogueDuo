/** Ground plates: calm black crystal, washed palace stone, chain steel, mirror plates over magenta joints, pale song crystal. */
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import type { FloorPattern, GroundPlan } from '../../ground/plan';
import type { GroundStyle } from '../../inkGround';
import { abArena } from './palette';
import type { AbTheme } from './palette';

const f = (kind: FloorPattern['kind'], stone: string, stoneLight: string, stoneDark: string, bed: string, stain: string, edging = 0, level = 1): FloorPattern => ({ kind, level, stone, stoneLight, stoneDark, bed, stain, edging });

const PALACE = f('ashlar', '#938d94', '#afa8ab', '#7a747d', '#2c2832', '#6d6572', 0.24, 2);
/** [floor, accent (FloorAlt)]. */
const FLOORS: Record<AbTheme, readonly [FloorPattern, FloorPattern]> = {
  // broken crystal in large calm plates, terraces of the old palace paving
  ab_rand: [f('crazy', '#5a5561', '#67616f', '#4b4653', '#2b2733', '#4a4356'), PALACE],
  // islands of the palace: ashlar with what is left of the mosaics
  ab_schwebende_ruinen: [f('crazy', '#8b8489', '#9b9396', '#7c757c', '#4d4650', '#6a626d'), f('marble', '#938c8b', '#a29a95', '#7e777d', '#453f4a', '#786f79', 0.26, 2)],
  // chain steel with the scars of the forge
  ab_kettengrube: [f('ashlar', '#5c5860', '#706b72', '#4a464f', '#1c1a21', '#574338'), f('plates', '#696c75', '#8b8e96', '#54575f', '#1f1f26', '#7c5a44', 0.2, 2)],
  // polished plates, light in every joint
  ab_spiegelhalle: [f('ashlar', '#544e66', '#6a637d', '#454055', '#5c2f69', '#544d66'), f('ashlar', '#777086', '#9089a0', '#625b70', '#2a1f33', '#6d657d', 0.16, 2)],
  // pale crystal with lines of a song inlaid in gold
  ab_kanzel: [f('ashlar', '#8f8a99', '#a9a3b0', '#777281', '#34303c', '#6f6879'), f('inlay', '#7a7484', '#878091', '#6b6574', '#282430', '#b5975c', 0.24, 2)],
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

/** `src` = the room before staging: ground that only exists under an edge or a deck continues what lies next to it. */
export function floorPlan(l: RoomLayout, theme: AbTheme, src: RoomLayout = l): GroundPlan {
  const cells = new Uint8Array(l.w * l.h);
  for (let i = 0; i < cells.length; i++) {
    const t = l.tiles[i];
    if (t === Tile.Wall || t === Tile.Void || t === Tile.Pit) continue;
    cells[i] = t === Tile.FloorAlt || t === Tile.Bridge ? 2 : 1;
  }
  const arena = abArena(l);
  if (!arena) settle(cells, l.w, l.h);
  const real = (i: number): boolean => src.tiles[i] !== Tile.Pit && src.tiles[i] !== Tile.Void && src.tiles[i] !== Tile.Bridge && src.tiles[i] !== Tile.Wall && cells[i] !== 0;
  for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
    const i = y * l.w + x;
    if (cells[i] === 0 || real(i)) continue;
    let n = 0;
    for (let q = -1; q <= 1; q++) for (let k = -1; k <= 1; k++) {
      const j = (y + q) * l.w + x + k;
      if (x + k >= 0 && y + q >= 0 && x + k < l.w && y + q < l.h && real(j)) n += (cells[j] === 2 ? 1 : -1) * (q && k ? 1 : 2);
    }
    if (n !== 0) cells[i] = n > 0 ? 2 : 1;
  }
  const seals: GroundPlan['seals'][number][] = [];
  const c = l.tags.center;
  if (arena === 'kanzel' && c) seals.push({ x: c.x, y: c.y, r: 6.4, floor: 0, metal: '#d9b36a' });
  if (arena === 'spiegel' && c) seals.push({ x: c.x, y: c.y, r: 4.2, floor: 1, metal: '#c04fd0' });
  // two rings that hold each other: Oriel and Vessa
  if (arena === 'riss' && c) seals.push({ x: c.x - 2.6, y: c.y, r: 4.6, floor: 1, metal: '#d9b36a' }, { x: c.x + 2.6, y: c.y, r: 4.6, floor: 0, metal: '#c04fd0' });
  const spills: NonNullable<GroundPlan['spills']>[number][] = [];
  // soot of the forge under the anchors
  if (theme === 'ab_kettengrube') for (const p of l.props) if (/anchor|link_giant|pylon/.test(p.def)) spills.push({ x: p.x, y: p.y + 0.4, r: 1.7 * p.scale, color: '#3d3542', dark: '#2a2430' });
  return { cells, floors: FLOORS[theme], seals, spills };
}

const WASH: Record<AbTheme, Partial<GroundStyle>> = {
  ab_rand: { baseLight: 0.47 },
  ab_schwebende_ruinen: { baseLight: 0.46 },
  ab_kettengrube: { baseLight: 0.47 },
  ab_spiegelhalle: { baseLight: 0.42 },
  ab_kanzel: { baseLight: 0.44 },
};

export function groundStyle(l: RoomLayout, theme: AbTheme, src: RoomLayout = l): GroundStyle {
  return {
    earth: '#544e5c', earthDark: '#393540', earthLight: '#6e6878', moss: '#484250', mossDark: '#36323d', stone: '#857d92', stoneLight: '#a29aae', stoneDark: '#6a6278',
    root: '#4a3f5c', leaf: ['#6f6488', '#8d82a6', '#544a6c'], waterBed: '#17121f', ink: '#150f1f', gold: '#d9b36a',
    baseLight: 0.44, tufts: 0, leaves: 0, pebbles: 0.12, puddles: 0, sigil: false, mossiness: 0.05, dapples: 0.35,
    ...WASH[theme],
    bridge: ['#7d768a', '#676d7d', '#3a3646'],
    plan: floorPlan(l, theme, src),
  };
}
