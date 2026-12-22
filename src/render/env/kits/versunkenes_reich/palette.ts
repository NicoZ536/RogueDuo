/** Colours of the drowned kingdom: shell lime, verdigris bronze, petrol shade; sunglass gold and pale sea light glow. */
export const VR = {
  lime: 0xa39e8f,
  limeLight: 0xbbb6a5,
  limeDark: 0x7d7a6e,
  /** Crowns of walls and piers: one step below the floor, which stays the lightest stone. */
  limeCap: 0x8f8d80,
  limeWet: 0x56625f,
  petrol: 0x37494f,
  petrolDark: 0x34464f,
  verdi: 0x7f9f92,
  verdiLight: 0xa3bfb0,
  verdiDark: 0x5d7f75,
  bronze: 0x6a5842,
  bronzeLight: 0x9a8156,
  bronzeDark: 0x5a4d3e,
  rust: 0x855040,
  slate: 0x55686e,
  slateDark: 0x3f5057,
  roofBlue: 0x51637a,
  roofRose: 0x8a6a62,
  coral: 0xb06c5e,
  coralLight: 0xd6a493,
  coralDark: 0x7d4a48,
  kelp: 0x4a6350,
  kelpDark: 0x33483f,
  kelpLight: 0x71855c,
  silt: 0x5a6058,
  crest: 0xc9a35e,
  cloth: 0x4e6480,
  clothPale: 0x8c98a0,
  wood: 0x8c7a65,
  woodDark: 0x64574b,
  glass: 0xf0d48a,
  sea: 0x9fd6e6,
  black: 0x12161b,
} as const;

export type VrTheme = 'schleusen' | 'gassen' | 'gaerten' | 'kanal' | 'thron';
export type VrArena = 'gezeiten' | 'hofdame' | 'koenig' | null;

export function vrTheme(theme: string): VrTheme {
  if (/gassen/.test(theme)) return 'gassen';
  if (/gaerten|garten/.test(theme)) return 'gaerten';
  if (/kanal/.test(theme)) return 'kanal';
  if (/thron|hofdame|koenig/.test(theme)) return 'thron';
  return 'schleusen';
}

/** The arenas are told apart by their named points (`theme` only carries the look). */
export function vrArena(tags: Readonly<Record<string, unknown>>): VrArena {
  if (tags.chair && tags.plate1) return 'koenig';
  if (tags.basin1 && tags.lane1) return 'gezeiten';
  if (tags.guard1 && tags.guard2) return 'hofdame';
  return null;
}
