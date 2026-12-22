/** Columns and rows of the effect plate (see atlas.ts). */
export const CELLS = 8;
export const ROWS = 11;

/** Cell indices. Multi-frame plates name their first frame. */
export const Cell = {
  Flame: 0, // 4 frames
  Smoke: 4, // 4 frames
  Splash: 8, // 3 frames
  Droplet: 11,
  Wisp: 12, // 3 frames (soul fire)
  Feather: 15,
  Needle: 16,
  LeafGold: 17,
  LeafGoldB: 18,
  IceSplinter: 19,
  IceChip: 20,
  Rock: 21,
  RockB: 22,
  Leaf: 23,
  Bolt: 24, // 4 variants
  Glyph: 28, // 4 variants
  Star: 32,
  StarThin: 33,
  Claw: 34,
  Sun: 35,
  Glint: 36,
  Bubble: 37,
  Swirl: 38,
  Thorn: 39,
  Petal: 40,
  Cross: 41,
  Bone: 42,
  Tear: 43,
  Plate: 44,
  Ember: 45,
  Link: 46,
  Skid: 47,
  Arrow: 48,
  Spear: 49,
  Harpoon: 50,
  Crescent: 51,
  Orb: 52,
  Skull: 53,
  Page: 54,
  Cog: 55,
  Comet: 56,
  Seed: 57,
  Hammer: 58,
  Wave: 59,
  Glass: 60,
  Shield: 61,
  Beetle: 62,
  Urn: 63,
  // figures and signs (plateSigns.ts)
  Courtier: 64,
  Echo: 65,
  CrackStar: 66,
  LinkHalf: 67,
  IcoMark: 68,
  IcoVulnerable: 69,
  IcoRoot: 70,
  IcoSilence: 71,
  IcoThorns: 72,
  IcoBarrier: 73,
  IcoSlow: 74,
  IcoHaste: 75,
  IcoBlind: 76,
  IcoMight: 77,
  IcoUnstoppable: 78,
  IcoSanded: 79,
  CourtierBack: 80,
} as const;
