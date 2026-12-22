/** Ground plates: washes per theme and the laid floors (basalt heads, foundry slabs, castle paving, grates). */
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import type { FloorPattern, GroundPlan } from '../../ground/plan';
import type { GroundStyle } from '../../inkGround';
import type { AlTheme } from './palette';

const f = (kind: FloorPattern['kind'], stone: string, stoneLight: string, stoneDark: string, bed: string, stain: string, edging = 0): FloorPattern => ({ kind, level: 1, stone, stoneLight, stoneDark, bed, stain, edging });

/** [floor, accent (FloorAlt), grate over a channel] */
const FLOORS: Partial<Record<AlTheme, readonly [FloorPattern, FloorPattern, FloorPattern]>> = {
  al_lavastrom: [
    f('hex', '#706a70', '#918a8c', '#595459', '#2c2429', '#5a5353'),
    f('hex', '#706a70', '#918a8c', '#595459', '#7a2c18', '#5a5353'),
    f('grate', '#5c534f', '#857b74', '#433b38', '#241210', '#4a403c'),
  ],
  al_glutwerke: [
    f('ashlar', '#847a74', '#a3978c', '#6b625f', '#2c2323', '#4a3f3d'),
    f('plates', '#6d625c', '#94857a', '#584e4a', '#1f1817', '#76452f'),
    f('grate', '#5c534f', '#857b74', '#433b38', '#241210', '#4a403c'),
  ],
  al_kettenschmiede: [
    f('ashlar', '#8b8071', '#ab9e88', '#6f665c', '#33291f', '#5a4e3f'),
    f('crazy', '#746959', '#958872', '#5e5549', '#2e251d', '#4d4234'),
    f('grate', '#5c534f', '#857b74', '#433b38', '#241210', '#4a403c'),
  ],
  al_scheiterfeste: [
    f('ashlar', '#8a817b', '#aca297', '#6f6764', '#332a2a', '#5b5150'),
    f('crazy', '#6b6361', '#877d76', '#58504f', '#2a2324', '#4a4140'),
    f('grate', '#5c534f', '#857b74', '#433b38', '#2c130e', '#4a403c'),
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
    if (cells[i] === 0 || cells[i] === 3) continue;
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
    if (t === Tile.Wall || t === Tile.Void || t === Tile.Pit) continue;
    cells[i] = channel[i] ? 3 : t === Tile.FloorAlt || t === Tile.Cracked ? 2 : 1;
  }
  const spills: NonNullable<GroundPlan['spills']>[number][] = [];
  if (theme === 'al_kettenschmiede') for (const m of molds) spills.push({ x: m.x, y: m.y, r: 6, color: '#8a7a60', dark: '#5a4c38' });
  for (const p of l.props) if (p.def === 'al_forge_furnace') spills.push({ x: p.x, y: p.y + 1.6, r: 2.1, color: '#5d524e', dark: '#372d2c' });
  if (theme === 'al_lavastrom') heat(l, cells);
  else settle(cells, l.w, l.h);
  return { cells, floors, seals: [], spills };
}

const BRIDGE = ['#6d625c', '#574d49', '#1c1413'] as const;
const WASH: Record<AlTheme, Partial<GroundStyle>> = {
  // trodden ash; the paths are plates of dark stone the wind keeps free
  al_aschefeld: { earth: '#8b847e', earthDark: '#6a6361', earthLight: '#aba49a', moss: '#5f5855', mossDark: '#49423f', stone: '#6b6566', stoneLight: '#8b8482', stoneDark: '#555053', pebbles: 1.3, mossiness: 0.3, baseLight: 0.36, dapples: 1.2 },
  al_lavastrom: { earth: '#6b6468', earthDark: '#4c464a', earthLight: '#8b8384', moss: '#4f484a', mossDark: '#393336', stone: '#706a70', stoneLight: '#918a8c', stoneDark: '#595459', pebbles: 0.8, mossiness: 0.2, baseLight: 0.32 },
  al_glutwerke: { earth: '#5d5351', earthDark: '#413937', earthLight: '#7a6e69', moss: '#443a38', mossDark: '#322a29', stone: '#847a74', stoneLight: '#a3978c', stoneDark: '#6b625f', pebbles: 0.4, mossiness: 0.15, baseLight: 0.33 },
  al_kettenschmiede: { earth: '#867760', earthDark: '#65583f', earthLight: '#a6967a', moss: '#5a4d3c', mossDark: '#44392c', stone: '#8b8071', stoneLight: '#ab9e88', stoneDark: '#6f665c', pebbles: 0.5, mossiness: 0.12, baseLight: 0.33 },
  al_scheiterfeste: { earth: '#7b726d', earthDark: '#59514e', earthLight: '#9b9188', moss: '#544b49', mossDark: '#3f3736', stone: '#8a817b', stoneLight: '#aca297', stoneDark: '#6f6764', pebbles: 0.6, mossiness: 0.18, baseLight: 0.33 },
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
