/** Colours of the realm of darkness: bone, dyed stone, old gold. Gold light = safe, crimson = danger, violet = corruption. */
export const FI = {
  bone: 0xd9ceb4,
  boneMid: 0xb3a78c,
  boneDark: 0x7e7565,
  stone: 0x958e89,
  stoneLight: 0xb5ada1,
  stoneDark: 0x6a6467,
  plaster: 0xa0968c,
  plasterDark: 0x7b7272,
  slate: 0x56515d,
  slateDark: 0x403c49,
  marble: 0x5a5560,
  marbleDark: 0x403c48,
  wood: 0x584a43,
  woodDark: 0x3f3633,
  woodLight: 0x736153,
  gold: 0x9a7840,
  goldLight: 0xcfa85e,
  goldDark: 0x5f4b2e,
  iron: 0x3e3844,
  ironLight: 0x625a68,
  verdi: 0x6d8468,
  verdiDark: 0x47584a,
  cloth: 0x6a3039,
  clothDark: 0x46242d,
  linen: 0x9a8f86,
  paper: 0xd8c9a2,
  void: 0x121017,
  crimson: 0xe02a42,
  corona: 0xffb648,
  violet: 0x8a56dc,
  wax: 0xc4b899,
} as const;

export type FiTheme = 'gassen' | 'richthof' | 'knochenfeld' | 'sonnenhof' | 'schwelle';
export type FiArena = 'richter' | 'koloss' | 'nharos' | null;
export const FI_THEME_IDS: Record<FiTheme, string> = { gassen: 'fi_auren_gassen', richthof: 'fi_richthof', knochenfeld: 'fi_knochenfeld', sonnenhof: 'fi_sonnenhof', schwelle: 'fi_schwelle' };

export function fiTheme(theme: string): FiTheme {
  if (/richthof|gericht/.test(theme)) return 'richthof';
  if (/knochenfeld|koloss/.test(theme)) return 'knochenfeld';
  if (/sonnenhof|nharos/.test(theme)) return 'sonnenhof';
  if (/schwelle/.test(theme)) return 'schwelle';
  return 'gassen';
}
/** The arenas are told apart by their named points (`theme` only carries the look). */
export function fiArena(tags: Readonly<Record<string, unknown>>): FiArena {
  if (tags.anchor7) return 'nharos';
  if (tags.half1 && tags.half2) return 'koloss';
  if (tags.plate1 && tags.plate2) return 'richter';
  return null;
}
