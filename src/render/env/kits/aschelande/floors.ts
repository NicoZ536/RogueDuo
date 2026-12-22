/** Ground plates: washes per theme and the laid floors (basalt heads, foundry slabs, castle paving, grates). */
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import type { FloorPattern, GroundPlan } from '../../ground/plan';
import type { GroundStyle } from '../../inkGround';
import type { AlTheme } from './palette';

/**
 * `ink` is the seam: where people fight it is only a shade darker than the stone, so that the black line belongs to
 * the figures and the kerbs. Level 0 is the closed ground, 1 the hall, 2 a second paving let into it.
 */
const f = (kind: FloorPattern['kind'], level: number, stone: string, stoneLight: string, stoneDark: string, bed: string, stain: string, ink: string): FloorPattern => ({ kind, level, stone, stoneLight, stoneDark, bed, stain, ink, edging: 0, flush: true });

/** [floor, accent (FloorAlt), grate over a channel, rough dark masonry on the closed ground behind walls and kerbs] */
const GRATE = f('grate', 2, '#756b65', '#8b817b', '#625854', '#443531', '#665b56', '#3a302e');
const FLOORS: Partial<Record<AlTheme, readonly [FloorPattern, FloorPattern, FloorPattern, FloorPattern?]>> = {
  al_lavastrom: [
    f('hex', 1, '#837d83', '#938d8c', '#79737a', '#5f585d', '#767071', '#4c454c'),
    f('hex', 1, '#7f7677', '#8f8687', '#746b6c', '#6b4c42', '#70655f', '#4f4243'),
    GRATE,
    f('hex', 0, '#565056', '#5f595e', '#4d474d', '#3f3a40', '#4d474c', '#2c272f'),
  ],
  al_glutwerke: [
    f('ashlar', 1, '#90867f', '#9f958c', '#857b75', '#685d58', '#7b706a', '#50463f'),
    f('plates', 2, '#857a73', '#968a82', '#796e67', '#5e534e', '#7c6a5f', '#50463f'),
    GRATE,
    f('crazy', 0, '#5a504c', '#635954', '#524946', '#453d3b', '#4f4643', '#352d2c'),
  ],
  al_kettenschmiede: [
    f('ashlar', 1, '#968b7c', '#a69b89', '#8a8072', '#6d6254', '#807565', '#554a3d'),
    f('crazy', 2, '#8c8071', '#9c907e', '#807566', '#665b4d', '#75695b', '#544939'),
    GRATE,
    f('crazy', 0, '#5d5347', '#665c4f', '#554b41', '#484037', '#52493e', '#362e28'),
  ],
  al_scheiterfeste: [
    f('ashlar', 1, '#948b85', '#a49b93', '#89807b', '#6b605e', '#7e7571', '#534947'),
    f('crazy', 2, '#8a817c', '#99908a', '#7e7572', '#645a58', '#736967', '#514745'),
    GRATE,
    f('crazy', 0, '#5e5654', '#67605d', '#554d4d', '#49413f', '#544c4b', '#352e2f'),
  ],
};

/** Cells of the marshal's yard that lie over a channel (strips of two along the axes and the diagonals). */
export function channelCells(l: RoomLayout): Uint8Array {
  const out = new Uint8Array(l.w * l.h);
  const c = l.tags.pyre;
  if (!c || !l.tags.channel1) return out;
  for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
    if (l.tiles[y * l.w + x] !== Tile.FloorAlt) continue;
    const dx = x + 0.5 - c.x;
    const dy = y + 0.5 - c.y;
    const r = Math.hypot(dx, dy);
    if (r < 4.2 || r > 17) continue;
    const straight = Math.min(Math.abs(dx), Math.abs(dy)) <= 1.55;
    const diagonal = r > 10.8 && Math.abs(Math.abs(dx) - Math.abs(dy)) * 0.7071 <= 1.5;
    if (straight || diagonal) out[y * l.w + x] = 1;
  }
  return out;
}

/** Rounds the ragged patches of the second floor and drops crumbs: pavings meet along a few long edges. */
function settle(cells: Uint8Array, w: number, h: number): void {
  const prev = new Uint8Array(cells.length);
  for (let pass = 0; pass < 3; pass++) {
    prev.set(cells);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = prev[y * w + x];
      if (c !== 1 && c !== 2) continue;
      let two = 0;
      let all = 0;
      for (let q = -2; q <= 2; q++) for (let k = -2; k <= 2; k++) {
        const n = x + k < 0 || y + q < 0 || x + k >= w || y + q >= h ? 0 : prev[(y + q) * w + x + k];
        if (n !== 1 && n !== 2) continue;
        all++;
        if (n === 2) two++;
      }
      cells[y * w + x] = two * 2 > all ? 2 : 1;
    }
  }
}

/** Around lava the joints of the basalt glow. */
function heat(l: RoomLayout, cells: Uint8Array): void {
  for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
    const i = y * l.w + x;
    if (cells[i] !== 1 && cells[i] !== 2) continue;
    let hot = false;
    for (let q = -2; q <= 2 && !hot; q++) for (let k = -2; k <= 2; k++) if (Math.hypot(k, q) < 2.6 && l.tiles[(y + q) * l.w + x + k] === Tile.Lava) hot = true;
    cells[i] = hot ? 2 : 1;
  }
}

export function floorPlan(l: RoomLayout, theme: AlTheme): GroundPlan | undefined {
  const floors = FLOORS[theme];
  if (!floors) return undefined;
  const cells = new Uint8Array(l.w * l.h);
  const channel = channelCells(l);
  // casting sand around the great moulds, soot before the furnaces
  const molds = [l.tags.mold_n, l.tags.mold_s, ...l.props.filter((p) => p.def === 'al_chain_mold')].filter((p): p is { x: number; y: number } => p !== undefined);
  for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
    const i = y * l.w + x;
    const t = l.tiles[i];
    if (t === Tile.Pit) continue;
    if (t === Tile.Wall || t === Tile.Void) {
      cells[i] = 4;
      continue;
    }
    cells[i] = channel[i] ? 3 : t === Tile.FloorAlt || t === Tile.Cracked ? 2 : 1;
  }
  const spills: NonNullable<GroundPlan['spills']>[number][] = [];
  if (theme === 'al_kettenschmiede') for (const m of molds) spills.push({ x: m.x, y: m.y, r: 6, color: '#8a7a60', dark: '#5a4c38' });
  for (const p of l.props) if (p.def === 'al_forge_furnace') spills.push({ x: p.x, y: p.y + 1.6, r: 2.1, color: '#5d524e', dark: '#372d2c' });
  if (theme === 'al_lavastrom') heat(l, cells);
  else settle(cells, l.w, l.h);
  return { cells, floors: floors as readonly FloorPattern[], seals: [], spills, smooth: true, squareHoles: true };
}

const BRIDGE = ['#6d625c', '#574d49', '#1c1413'] as const;
const WASH: Record<AlTheme, Partial<GroundStyle>> = {
  // trodden ash; the paths are plates of dark stone the wind keeps free
  al_aschefeld: { earth: '#968f88', earthDark: '#7d7672', earthLight: '#aaa39a', moss: '#6e6663', mossDark: '#5b5452', stone: '#827b7a', stoneLight: '#97908b', stoneDark: '#706968', pebbles: 0.5, mossiness: 0.12, baseLight: 0.42, dapples: 0.5 },
  al_lavastrom: { earth: '#7d7679', earthDark: '#655e62', earthLight: '#918a8a', moss: '#5a5358', mossDark: '#4b454b', stone: '#837d83', stoneLight: '#97918f', stoneDark: '#736d73', pebbles: 0.4, mossiness: 0.1, baseLight: 0.42 },
  al_glutwerke: { earth: '#6a5f5b', earthDark: '#574d4a', earthLight: '#7a6f69', moss: '#5a504d', mossDark: '#4c4341', stone: '#90867f', stoneLight: '#a3998f', stoneDark: '#7f7570', pebbles: 0.2, mossiness: 0.08, baseLight: 0.42 },
  al_kettenschmiede: { earth: '#6f6455', earthDark: '#5b5145', earthLight: '#807462', moss: '#5d5347', mossDark: '#4e463c', stone: '#968b7c', stoneLight: '#aba08c', stoneDark: '#847a6d', pebbles: 0.2, mossiness: 0.08, baseLight: 0.42 },
  al_scheiterfeste: { earth: '#716866', earthDark: '#5c5453', earthLight: '#837a75', moss: '#5e5554', mossDark: '#4f4747', stone: '#948b85', stoneLight: '#a9a097', stoneDark: '#837a76', pebbles: 0.25, mossiness: 0.08, baseLight: 0.42 },
};

export function groundStyle(l: RoomLayout, theme: AlTheme): GroundStyle {
  return {
    earth: '#8b847e', earthDark: '#6a6361', earthLight: '#aba49a', moss: '#5f5855', mossDark: '#49423f', stone: '#6b6566', stoneLight: '#8b8482', stoneDark: '#555053',
    root: '#3a3230', leaf: ['#5a5350', '#6d655f', '#7a4a38'], waterBed: '#2a1c1c', ink: '#15121a', gold: '#b98a52',
    baseLight: 0.32, tufts: 0.15, leaves: 0.35, pebbles: 0.8, puddles: 0, sigil: false, mossiness: 0.2, dapples: 0.6,
    ...WASH[theme],
    bridge: BRIDGE,
    plan: floorPlan(l, theme),
  };
}
