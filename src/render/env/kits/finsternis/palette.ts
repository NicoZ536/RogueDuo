/**
 * Colours of the realm of darkness: bone, slate, old gold. Gold light = safe, crimson = danger, violet = corruption and
 * nothing else (the violet night is the abyss next door).
 */
export const FI = {
  bone: 0xd9ceb4,
  boneMid: 0xb3a78c,
  boneDark: 0x7e7565,
  stone: 0x9b958b,
  stoneLight: 0xbcb3a1,
  stoneDark: 0x716d6b,
  plaster: 0xaea491,
  plasterDark: 0x8a8277,
  slate: 0x62656c,
  slateDark: 0x4e515a,
  marble: 0x646369,
  marbleDark: 0x4b4a52,
  wood: 0x67594a,
  woodDark: 0x4d443b,
  woodLight: 0x85735c,
  gold: 0x9a7840,
  goldLight: 0xcfa85e,
  goldDark: 0x5f4b2e,
  iron: 0x45434a,
  ironLight: 0x6b686f,
  verdi: 0x6d8468,
  verdiDark: 0x47584a,
  cloth: 0x6a3039,
  clothDark: 0x46242d,
  linen: 0x9a8f86,
  paper: 0xd8c9a2,
  void: 0x1a191f,
  crimson: 0xe02a42,
  corona: 0xffb648,
  violet: 0x8a56dc,
  wax: 0xc4b899,
  /** Cold fire in the bowls of the court. */
  ash: 0xd8ccb2,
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
