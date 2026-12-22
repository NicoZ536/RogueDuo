/** Colours of the forgotten desert: bleached sandstone and linen, dull brass, sunglass; turquoise is the only light. */
export const VW = {
  sand: 0xbda27a,
  sandLight: 0xcfb68e,
  sandDark: 0xa9835f,
  stone: 0xb79a6c,
  stoneLight: 0xd2ba8d,
  stoneMid: 0xa08560,
  stoneDark: 0x7d6549,
  stoneDeep: 0x594839,
  band: 0x9a6f4c,
  gold: 0xd2a75a,
  brass: 0x9c7a3c,
  brassLight: 0xc4a05c,
  brassDark: 0x5f4a2b,
  linen: 0xcfc3a4,
  linenDark: 0x8f866f,
  paper: 0xe6dcc2,
  paperDark: 0xbcae8c,
  wood: 0x80674f,
  woodDark: 0x655146,
  woodLight: 0x8b6c50,
  ink: 0x3a2f26,
  /** Openings and backs of shelves: the darkest tone, still brown. */
  black: 0x4a3c36,
  glass: 0xe6c987,
  glassDark: 0xb08e52,
  bone: 0xe6dcc4,
  boneDark: 0xb9aa8a,
  teal: 0x3fd0c0,
  ember: 0xff7a3c,
  cloth: 0x8a5a44,
  clothBlue: 0x5a6a72,
} as const;

export type VwTheme = 'duenen' | 'stadt' | 'gruft' | 'archiv' | 'glas';
export type VwArena = 'grab' | 'lesesaal' | 'rotunde' | null;
export const VW_THEMES: readonly VwTheme[] = ['duenen', 'stadt', 'gruft', 'archiv', 'glas'];

export function vwTheme(theme: string): VwTheme {
  if (/stadt/.test(theme)) return 'stadt';
  if (/grab|gruft/.test(theme)) return 'gruft';
  if (/archiv|stunden/.test(theme)) return 'archiv';
  if (/glas/.test(theme)) return 'glas';
  return 'duenen';
}
/** The arenas are told apart by their named points (`theme` only carries the look). */
export function vwArena(tags: Readonly<Record<string, unknown>>): VwArena {
  if (tags.syl1 && tags.segment1) return 'rotunde';
  if (tags.egg1 && tags.torch1) return 'lesesaal';
  if (tags.key1 && tags.lane1) return 'grab';
  return null;
}
/** Halls have a ceiling: no wind, no sun but through cracks. */
export const isHall = (t: VwTheme): boolean => t === 'gruft' || t === 'archiv';
