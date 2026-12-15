/**
 * Canonical icon glyph vocabulary. Content data references icons as `<glyph>` or `<glyph>:<tint>` where tint is
 * an element / rarity / named colour (e.g. 'flame:fire', 'skull:soul', 'shield:holy', 'gem:legendary').
 * The UI icon library (src/ui/icons) provides one SVG glyph per name; unknown names fall back to 'rune1'.
 */
export const ICON_GLYPHS = [
  // weapons
  'sword', 'greatsword', 'axe', 'double_axe', 'hammer', 'warhammer', 'mace', 'morningstar', 'dagger', 'daggers',
  'katana', 'crossbow', 'bow', 'arrow', 'staff', 'wand', 'scepter', 'book', 'tome', 'scythe', 'sickle', 'spear',
  'shield', 'sword_shield', 'claw', 'fist', 'whip', 'bomb', 'trap',
  // armour / items
  'helm', 'armor', 'gloves', 'boots', 'amulet', 'ring', 'belt', 'cloak', 'crown', 'mask', 'gem', 'crystal',
  'potion', 'flask', 'elixir', 'scroll', 'key', 'coin', 'coins', 'chest', 'bag', 'ore', 'ingot', 'herb', 'bone',
  'feather', 'fang', 'scale', 'essence', 'shard', 'dust', 'cloth', 'leather', 'rune_stone', 'relic', 'mirror',
  'lens', 'lantern', 'bell', 'horn', 'chalice', 'idol', 'orb', 'totem',
  // elements & effects
  'flame', 'fireball', 'meteor', 'ember', 'snowflake', 'icicle', 'frost_nova', 'bolt', 'chain_lightning', 'storm',
  'drop', 'poison', 'cloud', 'skull', 'soul', 'ghost', 'curse', 'eye', 'void', 'rift', 'star', 'sun', 'moon',
  'eclipse', 'light_ray', 'halo', 'cross', 'leaf', 'root', 'thorn', 'flower', 'tree', 'seed', 'paw', 'wolf',
  'bear', 'raven', 'serpent', 'spider', 'bat', 'wind', 'tornado', 'wave', 'rock', 'quake', 'blood', 'heart',
  'heart_broken', 'wing', 'hourglass', 'chain', 'lock', 'unlock', 'target', 'crosshair', 'explosion', 'spiral',
  'beam', 'barrier', 'aura', 'portal', 'teleport', 'dash', 'footsteps', 'leap', 'spin', 'slash', 'cleave',
  'stab', 'smash', 'roar', 'taunt', 'stealth', 'clone', 'summon', 'skeleton', 'zombie', 'golem', 'hand',
  'handshake', 'link', 'duo', 'revive', 'heal', 'regen', 'armor_up', 'armor_down', 'speed', 'slow', 'stun',
  'crit', 'power', 'focus', 'rage', 'mana', 'energy', 'faith', 'time',
  // ui & meta
  'rune1', 'rune2', 'rune3', 'rune4', 'rune5', 'rune6', 'rune7', 'rune8', 'seal', 'banner', 'trophy', 'map',
  'compass', 'quest', 'journal', 'anvil', 'cauldron', 'library', 'training', 'gate', 'campfire', 'tent', 'tower',
  'door', 'stairs', 'question', 'exclaim', 'plus', 'minus', 'check', 'close', 'gear', 'menu', 'back', 'info',
  'warning', 'swap', 'sort', 'filter', 'trash', 'upgrade', 'star_empty', 'wifi', 'qr', 'camera', 'user', 'users',
  'volume', 'music', 'pause', 'play', 'home', 'backpack', 'talent', 'stats', 'dice',
] as const;
export type IconGlyph = (typeof ICON_GLYPHS)[number];

/** Named tints usable after the colon. Hex colours (#rrggbb) are also allowed. */
export const ICON_TINTS: Record<string, string> = {
  physical: '#c9c2b0',
  fire: '#ff7a3c',
  frost: '#7fd4ff',
  lightning: '#ffe45c',
  poison: '#8fd94a',
  shadow: '#9a6be0',
  holy: '#ffe9a8',
  soul: '#6fe3e1',
  arcane: '#d06bff',
  nature: '#5fbf6a',
  blood: '#c8384a',
  void: '#7a4fd0',
  gold: '#d9b36a',
  bone: '#e8dfc8',
  common: '#b8b4a8',
  uncommon: '#5fbf6a',
  rare: '#4f8fe8',
  epic: '#a45ee6',
  legendary: '#f0a030',
  mythic: '#ff4d6d',
};
