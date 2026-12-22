/**
 * Plate tints of the Aschelande kit. Basalt and slag stay readable mid tones (the ink shader needs something to draw
 * on); ember orange is the only luminous colour, soul cyan only marks things two heroes have to do together.
 */
export const AK = {
  basalt: 0x575158,
  basaltDark: 0x3c383f,
  basaltLight: 0x77707a,
  obsidian: 0x3f3a4b,
  obsidianLight: 0x5c5569,
  slag: 0x5a4d48,
  slagDark: 0x3e3636,
  ash: 0x948d86,
  ashDark: 0x6b6460,
  ashLight: 0xb1aaa0,
  brick: 0x8a6c5e,
  brickDark: 0x68524a,
  brickLight: 0xa6846f,
  sandstone: 0x877660,
  sandstoneDark: 0x5f5346,
  sandstoneLight: 0xa3917a,
  fort: 0x6a635f,
  fortDark: 0x4a4547,
  fortLight: 0x89817a,
  iron: 0x564c49,
  ironDark: 0x433c39,
  ironLight: 0x7f736b,
  char: 0x3a3230,
  charLight: 0x57483f,
  wood: 0x5f4a3c,
  leather: 0x6b5a4a,
  brass: 0x9a7843,
  cloth: 0x4c3c38,
  red: 0xa04038,
  water: 0x4b7480,
  black: 0x120e12,
  ember: 0xff6a3c,
  emberHot: 0xffb057,
  cyan: 0x44e6cf,
} as const;

export type AlTheme = 'al_aschefeld' | 'al_lavastrom' | 'al_glutwerke' | 'al_kettenschmiede' | 'al_scheiterfeste';
export const AL_THEMES: readonly AlTheme[] = ['al_aschefeld', 'al_lavastrom', 'al_glutwerke', 'al_kettenschmiede', 'al_scheiterfeste'];
export const alTheme = (t: string): AlTheme => ((AL_THEMES as readonly string[]).includes(t) ? (t as AlTheme) : 'al_aschefeld');
/** Indoors: brick halls with a roof somewhere above them. */
export const isHall = (t: AlTheme): boolean => t === 'al_glutwerke' || t === 'al_kettenschmiede';
