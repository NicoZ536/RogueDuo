/**
 * Plate tints of the abyss kit: broken crystal, bleached palace stone, chain steel. The creatures' own tones (AM) are
 * reused, so that they look made of the same matter. Corona gold only ever comes from below; magenta sits in cracks.
 */
import { AM } from '../../../models/recipes/abgrund/shared';

export const AB = {
  ...AM,
  /** Scenery is a step greyer than the creatures, so that they lead. */
  crystal: 0x5b5663,
  crystalLight: 0x85808d,
  crystalDark: 0x433f4b,
  /** Lit from below: undersides of everything that hangs over the light. */
  under: 0x7d6a4e,
  underDark: 0x564a46,
  /** Far away, sunk into the haze. */
  far: 0x3b3742,
  farLight: 0x4a4552,
  farDark: 0x2e2a34,
  mirror: 0x646a78,
  mirrorLight: 0x9aa2ae,
  mirrorDark: 0x414652,
  ghost: 0x343540,
  black2: 0x24212e,
  mosaic: 0x9b93a4,
  line: 0xe8dfc8,
} as const;

export type AbTheme = 'ab_rand' | 'ab_schwebende_ruinen' | 'ab_kettengrube' | 'ab_spiegelhalle' | 'ab_kanzel';
export const AB_THEMES: readonly AbTheme[] = ['ab_rand', 'ab_schwebende_ruinen', 'ab_kettengrube', 'ab_spiegelhalle', 'ab_kanzel'];
export const abTheme = (t: string): AbTheme => ((AB_THEMES as readonly string[]).includes(t) ? (t as AbTheme) : 'ab_rand');
/** The mirror hall is the only place with walls all around. */
export const isHall = (t: AbTheme): boolean => t === 'ab_spiegelhalle';

export type AbArena = 'riss' | 'spiegel' | 'kanzel' | null;
/** Which of the three arenas a layout is (by the tags its generator leaves). */
export function abArena(l: { tags: Record<string, unknown> }): AbArena {
  if (l.tags.half_a) return 'riss';
  if (l.tags.twin_a) return 'spiegel';
  if (l.tags.pipes && l.tags.chain1) return 'kanzel';
  return null;
}
