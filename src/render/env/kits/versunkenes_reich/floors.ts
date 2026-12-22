/** Floor plans of the five themes and three arenas for the ground painter (ground/plan.ts). */
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import type { FloorPattern, GroundPlan } from '../../ground/plan';
import type { GroundStyle } from '../../inkGround';
import { hash } from '../fluesterwald/growth';
import type { VrArena, VrTheme } from './palette';
import type { Site } from './site';

const f = (kind: FloorPattern['kind'], level: number, stone: string, stoneLight: string, stoneDark: string, bed: string, stain: string, edging?: number): FloorPattern => ({ kind, level, stone, stoneLight, stoneDark, bed, stain, edging });

/** [quay, low ground, bed under water, accent on the low ground] */
const FLOORS: Record<VrTheme, readonly [FloorPattern, FloorPattern, FloorPattern, FloorPattern]> = {
  schleusen: [
    f('ashlar', 2, '#a5a294', '#c4bfad', '#8b8b82', '#3b4448', '#66786f', 0.34),
    f('ashlar', 1, '#6f7f7d', '#8b9a94', '#5a6b6c', '#222e34', '#3f5a56', 0),
    f('ashlar', 0, '#55696a', '#6d807d', '#455a5e', '#1a2529', '#34504d', 0),
    f('grate', 1, '#5f8478', '#93b5a5', '#4a3f34', '#0d1418', '#7a5240', 0),
  ],
  gassen: [
    f('crazy', 2, '#9f9d92', '#bdb8a8', '#85877f', '#39424a', '#62726a', 0.34),
    f('cobble', 1, '#6e7a7c', '#94a09c', '#566468', '#1f2a31', '#40564f', 0),
    f('cobble', 0, '#52666a', '#74888a', '#43565c', '#172227', '#33504c', 0),
    f('cobble', 1, '#6e7a7c', '#94a09c', '#566468', '#1f2a31', '#40564f', 0),
  ],
  gaerten: [
    f('crazy', 2, '#ada793', '#cbc4ae', '#928f80', '#46504a', '#7b8867', 0.3),
    f('lawn', 1, '#8a9a72', '#c0c491', '#6a8468', '#54705c', '#6d8f74', 0),
    f('crazy', 0, '#5a7069', '#748a7e', '#495f5a', '#1b2927', '#3b5a4b', 0),
    f('lawn', 1, '#8a9a72', '#c0c491', '#6a8468', '#54705c', '#6d8f74', 0),
  ],
  kanal: [
    f('plates', 2, '#7d786a', '#a59d87', '#686556', '#262a2a', '#56796c', 0.26),
    f('grate', 1, '#5c7a70', '#8fb0a2', '#4b4236', '#0c1216', '#7a5240', 0),
    f('plates', 0, '#4c5f60', '#677b79', '#3e5053', '#151f22', '#37584f', 0),
    f('grate', 1, '#5c7a70', '#8fb0a2', '#4b4236', '#0c1216', '#7a5240', 0),
  ],
  thron: [
    f('marble', 2, '#a2a69f', '#b9bcb0', '#869294', '#39444c', '#6d8081', 0.34),
    f('inlay', 1, '#76868f', '#8b989d', '#687983', '#3a4854', '#5c7478', 0),
    f('inlay', 0, '#546770', '#66797f', '#4b5e67', '#18242b', '#38525a', 0),
    f('inlay', 1, '#76868f', '#8b989d', '#687983', '#3a4854', '#5c7478', 0),
  ],
};

/** Style of the plate: washes are hidden under the laid floors, small life stays rare. */
export function groundStyle(theme: VrTheme, plan: GroundPlan): GroundStyle {
  return {
    earth: '#4a5452', earthDark: '#2c383b', earthLight: '#6c7670', moss: '#566f5c', mossDark: '#3a5348', stone: '#8f9088', stoneLight: '#b7b3a4', stoneDark: '#6d726e',
    root: '#4a5148', leaf: ['#4d6652', '#5f7a5c', '#3c5548'], waterBed: '#22343a', ink: '#0f1620', gold: '#c9a35e',
    baseLight: theme === 'kanal' ? 0.2 : theme === 'thron' ? 0.27 : 0.33,
    tufts: theme === 'gaerten' ? 3 : 0.8, leaves: theme === 'gaerten' ? 0.5 : 0.25, pebbles: 0.5, puddles: theme === 'schleusen' ? 0 : 0.004,
    sigil: false, mossiness: 0.3, dapples: 0, plan, island: true,
  };
}

export function floorPlan(l: RoomLayout, s: Site, theme: VrTheme, arena: VrArena): GroundPlan {
  const { w, h, tiles } = l;
  const [quay, low, bed, accent] = FLOORS[theme];
  const floors: FloorPattern[] = [quay, low, bed, accent];
  // the six islands of the throne hall stand above the water like the dais does
  if (arena === 'koenig') floors[1] = { ...quay, stone: '#8d989b', stoneLight: '#a6b0ad', stoneDark: '#76858d', level: 1, edging: 0.34 };
  if (arena === 'hofdame') floors[1] = { ...quay, stone: '#8a969a', stoneLight: '#a1acaa', stoneDark: '#6f8089', level: 1, edging: 0.36 };
  const cells = new Uint8Array(w * h);
  for (let i = 0; i < cells.length; i++) {
    const t = tiles[i] as number;
    if (s.wall[i] || s.lake[i] || s.terrace[i] || s.raft[i] || t === Tile.Pit) continue;
    cells[i] = t === Tile.FloorAlt ? 2 : t === Tile.Water || t === Tile.Bridge ? 3 : 1;
  }
  if (theme === 'schleusen') {
    // drains: bronze gratings, two cells long, set into the low ground
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 2; x++) {
      if ((x + y * 2) % 7 !== 0 || hash(x * 31 + y * 17 + l.seed) < 0.35) continue;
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
  return { cells, floors, seals };
}
