/** Colours of the Flüsterwald kit (muted plate tints; cyan and gold are the only luminous spots). */
export const FW = {
  bark: 0x6b5a4c,
  barkDark: 0x43383a,
  leafLight: 0x9aa25c,
  leaf: 0x6f8450,
  leafDeep: 0x4b6a52,
  leafCore: 0x35463a,
  moss: 0x66724a,
  stone: 0x98917f,
  stoneDark: 0x6a6664,
  stoneLight: 0xbcb297,
  bone: 0xd9cfb4,
  cyan: 0x44e6cf,
  gold: 0xffc45e,
  ember: 0xff6a2c,
  blood: 0x9c2f2c,
  iron: 0x4a4852,
  wood: 0x8a6c4c,
  woodDark: 0x54412f,
  disc: 0x0c0a12,
} as const;
/** Closed-canopy tones of the dark grove: everything shifts towards teal ink. */
export const FW_DARK = { leafLight: 0x5d7d68, leaf: 0x3f6257, leafDeep: 0x3b6064, leafCore: 0x30505a, moss: 0x4f7460, bark: 0x55525a } as const;

/** Foliage and bark of one wood: light / middle / deep leaf, the dark heart of a crown, bark, moss. */
export interface Tones {
  leaf: readonly [number, number, number];
  core: number;
  bark: number;
  moss: number;
}
/** Every theme has its own wood, so a room is recognisable by its crowns alone. */
export const TONES = {
  /** lichtung: olive summer wood */
  clearing: { leaf: [FW.leafLight, FW.leaf, FW.leafDeep], core: 0x33452f, bark: FW.bark, moss: FW.moss },
  /** dunkelhain: teal, closed */
  dark: { leaf: [FW_DARK.leafLight, FW_DARK.leaf, FW_DARK.leafDeep], core: 0x33565f, bark: FW_DARK.bark, moss: FW_DARK.moss },
  /** tempelruine: silver leaves over pale stone */
  silver: { leaf: [0xa2ab98, 0x74887e, 0x52676c], core: 0x38474c, bark: 0x716a6c, moss: 0x66785c },
  /** wurzelpfad: old copper beeches, eternal autumn */
  copper: { leaf: [0x9c7a52, 0x865a42, 0x6a4740], core: 0x4a302c, bark: 0x735f54, moss: 0x7c7248 },
  /** dornenhof: smoke-bush purple gone dusty */
  wine: { leaf: [0x9a7a78, 0x755a62, 0x564654], core: 0x352b36, bark: 0x6a5e60, moss: 0x6c7054 },
  /** sumpf: sallow willows */
  marsh: { leaf: [0x97976a, 0x777d56, 0x57634a], core: 0x3b442e, bark: 0x5c5648, moss: 0x808646 },
} as const satisfies Record<string, Tones>;
export type ToneId = keyof typeof TONES;
