/**
 * Plate tints of the Frostkrone kit: ice white, glacier blue, deep ice and dark steel. Ice blue is the only cold
 * light; warm light belongs to braziers, camp fires and lit lanterns, because it means shelter from the cold.
 */
export const FK = {
  snow: 0xb8c7d3,
  snowLight: 0xd3e0e8,
  snowShade: 0x9db0c0,
  /** Snow that lies on the walkable plate: the tone of the plate itself, so that it reads as relief and not as a thing. */
  drift: 0x9caebc,
  rock: 0x67717f,
  rockDark: 0x4d5765,
  rockLight: 0x8792a0,
  ice: 0x9cc4dc,
  iceLight: 0xc4dfec,
  iceDeep: 0x5f8dac,
  iceDark: 0x3c6480,
  milk: 0xbdd3df,
  steel: 0x5e6a79,
  steelDark: 0x49535f,
  steelLight: 0x8796a3,
  steelEdge: 0xa4b4c0,
  tomb: 0x93a0aa,
  tombDark: 0x73818c,
  tombLight: 0xadb9c1,
  silver: 0xa9b7c1,
  king: 0x77828e,
  wood: 0x8a7563,
  woodDark: 0x66564c,
  felt: 0x7c838a,
  cloth: 0x5c6976,
  blue: 0x40597a,
  frozen: 0x8299a9,
  frozenDark: 0x566b7c,
  bone: 0xc6c8bf,
  coal: 0x2a2b33,
  black: 0x10131b,
  glow: 0xa8d8ff,
  fire: 0xff9a4a,
  /** Circle of warmth on the ground: gold. Orange turns pink on blue snow, and pink means danger. */
  hearth: 0xffce6a,
} as const;

export type FkTheme = 'fk_nordpass' | 'fk_gefrorener_zug' | 'fk_gletscherspalte' | 'fk_hochfirn' | 'fk_stille_halle';
export const FK_THEMES: readonly FkTheme[] = ['fk_nordpass', 'fk_gefrorener_zug', 'fk_gletscherspalte', 'fk_hochfirn', 'fk_stille_halle'];
export const fkTheme = (t: string): FkTheme => ((FK_THEMES as readonly string[]).includes(t) ? (t as FkTheme) : 'fk_nordpass');
/** Under a roof: the steel fortress and the tomb below it. */
export const isInside = (t: FkTheme): boolean => t === 'fk_hochfirn' || t === 'fk_stille_halle';
/** Ground made of glacier ice instead of rock (walls of the chasms, colour of the depth). */
export const isGlacier = (t: FkTheme): boolean => t === 'fk_gletscherspalte' || t === 'fk_stille_halle';
