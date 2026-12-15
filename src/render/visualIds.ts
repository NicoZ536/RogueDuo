/**
 * Visual id grammar (see ./api.ts): `<archetype>[_<element>][_<variant>]`.
 * Pure string logic, no Three.js — unit tested in tests/unit/render/visualIds.test.ts.
 */

export const PROJECTILE_ARCHETYPES = ['bolt', 'orb', 'arrow', 'shard', 'skull', 'wave', 'lob', 'blade', 'spear', 'seed', 'beam'] as const;
export const ZONE_ARCHETYPES = ['field', 'circle', 'cloud', 'storm', 'trap', 'aura', 'wall', 'rune', 'pool'] as const;
export const VFX_ARCHETYPES = [
  'hit',
  'explosion',
  'cast',
  'burst',
  'nova',
  'slash',
  'pillar',
  'beam',
  'chain',
  'aura',
  'spawn',
  'death',
  'heal',
  'shield',
  'levelup',
  'pickup',
  'teleport',
  'shatter',
  'ground_crack',
] as const;

export const ELEMENTS = [
  'physical',
  'fire',
  'frost',
  'lightning',
  'poison',
  'shadow',
  'holy',
  'soul',
  'arcane',
  'nature',
  'blood',
  'void',
  'sand',
  'water',
  'lava',
] as const;
export type ElementId = (typeof ELEMENTS)[number];

/** Linear-ish display colours per element (0xRRGGBB, sRGB). Matches ICON_TINTS where both exist. */
export const ELEMENT_COLORS: Record<ElementId, number> = {
  physical: 0xc9c2b0,
  fire: 0xff7a3c,
  frost: 0x7fd4ff,
  lightning: 0xffe45c,
  poison: 0x8fd94a,
  shadow: 0x9a6be0,
  holy: 0xffe9a8,
  soul: 0x6fe3e1,
  arcane: 0xd06bff,
  nature: 0x5fbf6a,
  blood: 0xc8384a,
  void: 0x7a4fd0,
  sand: 0xd9b36a,
  water: 0x4fa8d8,
  lava: 0xff5a1c,
};

/** Art-direction constants shared by default visuals. */
export const ART = {
  ink: 0x0b0a10,
  bronze: 0x8a6a3a,
  coronaGold: 0xd9b36a,
  bone: 0xe8dfc8,
  blood: 0xb3373f,
  ember: 0xff6a3c,
  soulCyan: 0x6fe3e1,
  eclipseViolet: 0x7a4fd0,
} as const;

export interface ParsedVisualId {
  /** The full original id. */
  id: string;
  /** Matched archetype, or the given fallback. */
  archetype: string;
  /** True when the archetype was found in the id. */
  matched: boolean;
  element: ElementId;
  /** True when an element token was present. */
  hasElement: boolean;
  /** Remaining tokens joined by '_' ('' when none), e.g. 'big'. */
  variant: string;
  color: number;
  /** Size multiplier derived from common variant tokens (small / big / huge). */
  size: number;
}

const ELEMENT_SET: ReadonlySet<string> = new Set(ELEMENTS);
const cache = new Map<string, ParsedVisualId>();

/**
 * Parse an id against a list of archetypes. Multi-token archetypes ('ground_crack') are supported, the archetype may
 * appear anywhere (so 'vn_slash_fire' still resolves to 'slash'), the first element token wins.
 * Results are cached and must be treated as immutable.
 */
export function parseVisualId(id: string, archetypes: readonly string[], fallback: string): ParsedVisualId {
  const key = fallback + '|' + archetypes.length + '|' + id;
  const hit = cache.get(key);
  if (hit) return hit;

  const tokens = (typeof id === 'string' ? id : '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  let archetype = fallback;
  let matched = false;
  let from = -1;
  let to = -1;
  // longest archetype first so 'ground_crack' beats nothing shorter
  for (let i = 0; i < tokens.length && !matched; i++) {
    for (const a of archetypes) {
      const parts = a.split('_');
      let ok = true;
      for (let k = 0; k < parts.length; k++) {
        if (tokens[i + k] !== parts[k]) {
          ok = false;
          break;
        }
      }
      if (ok && (!matched || parts.length > to - from)) {
        archetype = a;
        matched = true;
        from = i;
        to = i + parts.length;
      }
    }
  }
  let element: ElementId = 'physical';
  let hasElement = false;
  const rest: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    if (i >= from && i < to) continue;
    const t = tokens[i] as string;
    if (!hasElement && ELEMENT_SET.has(t)) {
      element = t as ElementId;
      hasElement = true;
    } else if (matched && i > from) {
      rest.push(t);
    }
  }
  let size = 1;
  for (const t of rest) {
    if (t === 'small' || t === 'minor') size = 0.7;
    else if (t === 'big' || t === 'large' || t === 'major') size = 1.4;
    else if (t === 'huge' || t === 'giant') size = 1.9;
  }
  const parsed: ParsedVisualId = {
    id,
    archetype,
    matched,
    element,
    hasElement,
    variant: rest.join('_'),
    color: ELEMENT_COLORS[element],
    size,
  };
  if (cache.size < 2048) cache.set(key, parsed);
  return parsed;
}

export function parseProjectileId(id: string): ParsedVisualId {
  return parseVisualId(id, PROJECTILE_ARCHETYPES, 'bolt');
}
export function parseZoneId(id: string): ParsedVisualId {
  return parseVisualId(id, ZONE_ARCHETYPES, 'circle');
}
export function parseVfxId(id: string): ParsedVisualId {
  return parseVisualId(id, VFX_ARCHETYPES, 'burst');
}

/** Element colour for a damage type / element name; unknown names give the physical colour. */
export function elementColor(name: string | undefined | null): number {
  if (name && ELEMENT_SET.has(name)) return ELEMENT_COLORS[name as ElementId];
  return ELEMENT_COLORS.physical;
}

/**
 * Generic registry with grammar resolution: exact id → archetype → default.
 * Used for projectile / zone / interactable / prop visuals and VFX handlers.
 */
export class VisualRegistry<T> {
  private exact = new Map<string, T>();
  private resolved = new Map<string, T>();
  private fallback: T;

  constructor(
    readonly name: string,
    private readonly archetypes: readonly string[],
    private readonly defaultArchetype: string,
    fallback: T,
  ) {
    this.fallback = fallback;
  }

  /** Register a handler under an exact id or an archetype name. Later registrations win. */
  register(idOrArchetype: string, value: T): void {
    this.exact.set(idOrArchetype, value);
    this.resolved.clear();
  }
  setDefault(value: T): void {
    this.fallback = value;
    this.resolved.clear();
  }
  has(id: string): boolean {
    return this.exact.has(id);
  }
  parse(id: string): ParsedVisualId {
    return parseVisualId(id, this.archetypes, this.defaultArchetype);
  }
  /** Never throws; unknown ids resolve to the archetype handler or the default. */
  resolve(id: string): T {
    const key = typeof id === 'string' ? id : '';
    const cached = this.resolved.get(key);
    if (cached !== undefined) return cached;
    let value = this.exact.get(key);
    if (value === undefined) {
      const p = this.parse(key);
      if (p.hasElement) value = this.exact.get(p.archetype + '_' + p.element);
      if (value === undefined) value = this.exact.get(p.archetype);
    }
    if (value === undefined) value = this.fallback;
    if (this.resolved.size < 4096) this.resolved.set(key, value);
    return value;
  }
  ids(): string[] {
    return Array.from(this.exact.keys());
  }
}
