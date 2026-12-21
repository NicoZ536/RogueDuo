/**
 * Tile colours used by the default environment kit, per scene. Override with registerTilePalette().
 */
export interface TilePalette {
  floor: number;
  alt: number;
  wall: number;
  wallTop: number;
  pit: number;
  water: number;
  ice: number;
  sand: number;
  lava: number;
  bridge: number;
  /** Colour the rock mass fades into away from the room. */
  far: number;
}

export const BASE_TILES: TilePalette = {
  floor: 0x33303a,
  alt: 0x423c44,
  wall: 0x24222b,
  wallTop: 0x34313c,
  pit: 0x050408,
  water: 0x16303c,
  ice: 0x8fb4c8,
  sand: 0x8a7450,
  lava: 0xff5a1c,
  bridge: 0x4a3a2a,
  far: 0x08070c,
};

const tilePalettes = new Map<string, TilePalette>([
  ['fluesterwald', { ...BASE_TILES, floor: 0x37443b, alt: 0x4b4b3d, wall: 0x2b322f, wallTop: 0x36523c, pit: 0x080b0d, water: 0x164646, far: 0x050c0b }],
  ['aschelande', { ...BASE_TILES, floor: 0x35292a, alt: 0x47352f, wall: 0x1e1719, wallTop: 0x2e2425, far: 0x0a0504 }],
  ['versunkenes_reich', { ...BASE_TILES, floor: 0x29403f, alt: 0x3a4f48, wall: 0x1b2a2c, wallTop: 0x2c4a44, water: 0x12414c, far: 0x040a0d }],
  ['frostkrone', { ...BASE_TILES, floor: 0x76879c, alt: 0x8c9cb0, wall: 0x3a4658, wallTop: 0xa8bccc, far: 0x0a0e18 }],
  ['vergessene_wueste', { ...BASE_TILES, floor: 0x7c6644, alt: 0x8e7650, wall: 0x54432e, wallTop: 0x8a7350, far: 0x0e0a05 }],
  ['abgrund', { ...BASE_TILES, floor: 0x241d30, alt: 0x30263e, wall: 0x14101c, wallTop: 0x261c38, far: 0x05030a }],
  ['finsternis', { ...BASE_TILES, floor: 0x2c2628, alt: 0x3a3032, wall: 0x151214, wallTop: 0x2a2224, far: 0x040203 }],
  ['hub', { ...BASE_TILES, floor: 0x3e3836, alt: 0x4e453c, wall: 0x282428, wallTop: 0x3a3436, far: 0x0a080c }],
  ['training', { ...BASE_TILES, floor: 0x383a44, alt: 0x464a56, wall: 0x22242c, wallTop: 0x30343e, far: 0x08080c }],
]);

/** Override the tile colours the default kit uses for a scene. */
export function registerTilePalette(scene: string, palette: Partial<TilePalette>): void {
  tilePalettes.set(scene, { ...(tilePalettes.get(scene) ?? BASE_TILES), ...palette });
}

/** Tile colours for a scene (falls back to the neutral base palette). */
export function tilePaletteFor(scene: string): TilePalette {
  return tilePalettes.get(scene) ?? BASE_TILES;
}
