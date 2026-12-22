/** Colours of the Flüsterwald kit (muted plate tints; cyan and gold are the only luminous spots). */
export const FW = {
  bark: 0x6b5a4c,
  barkDark: 0x43383a,
  leafLight: 0x8a9058,
  leaf: 0x66764c,
  leafDeep: 0x45604f,
  leafCore: 0x3a4a38,
  moss: 0x67744c,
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
export const FW_DARK = { leafLight: 0x5d7d68, leaf: 0x3f6257, leafDeep: 0x2f4c4d, leafCore: 0x24393a, moss: 0x4f7460, bark: 0x55525a } as const;
