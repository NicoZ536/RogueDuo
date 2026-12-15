import type { IconGlyph } from '../../../shared/icons';

/** Weapons. Format: see ../pathdata.ts (layers split by `|`, `~` round stroke, `^` chiselled stroke). */
export const WEAPONS = {
  // Diagonal one-hander: leaf blade, straight guard, round pommel.
  sword: 'M21.5 2.5L19.8 7.8L10.3 17.3L6.7 13.7L16.2 4.2Z|~2.4M4.8 12.2L11.8 19.2|~2.4M7.6 16.4L4.9 19.1|M3.8 18.3a1.9 1.9 0 1 0 0 3.8a1.9 1.9 0 1 0 0-3.8z',
  // Upright two-hander: broad fullered blade, heavy guard, diamond pommel.
  greatsword: 'M12 1L15.8 5V15.6H8.2V5ZM11.2 6.4h1.6V13.8h-1.6Z|M5 15.6h14l-1.3 2.7H6.3Z|^2.6M12 18V21|M12 19.6l2.3 1.7-2.3 1.7-2.3-1.7Z',
  // Single bearded bit on an upright haft.
  axe: '^2.6M7.5 1.5V22.5|M7.5 5.8C11 6.4 13.6 5.4 16.2 2.4C20.4 6 20.8 11.6 17.2 15.6C14.6 12.6 11.4 10.8 7.5 10.8Z|M7.5 6.4L3.4 8.3L7.5 10.2Z',
  double_axe: '^2.4M12 1.5V22.5|M12 6C14 6 15.8 5 17.4 3.2C21 6.4 21 11.6 17.4 14.8C15.8 13 14 12 12 12Z|M12 6C10 6 8.2 5 6.6 3.2C3 6.4 3 11.6 6.6 14.8C8.2 13 10 12 12 12Z|M10.4 20.5h3.2v2h-3.2z',
  // Smith's hammer: diagonal handle, block head.
  hammer: 'M13 2.6L21.4 11L17 15.4L8.6 7Z|~2.6M12.4 11.6L3.6 20.4',
  // Upright maul: bevelled head with top spike, banded haft.
  warhammer: 'M6.5 4.2h11L20 6.4v4.4L17.5 13h-11L4 10.8V6.4Z|M10.2 4.2L12 1.2L13.8 4.2Z|^2.6M12 13V22.5|M9.6 16.4h4.8v1.8H9.6z',
  // Flanged head on an upright handle.
  mace: 'M12 1L13.7 2.7C15.3 3.1 16.5 4.3 16.9 5.9L18.6 7.6L16.9 9.3C16.5 10.9 15.3 12.1 13.7 12.5L12 14.2L10.3 12.5C8.7 12.1 7.5 10.9 7.1 9.3L5.4 7.6L7.1 5.9C7.5 4.3 8.7 3.1 10.3 2.7ZM9.9 5.2h1.3v4.8H9.9ZM12.8 5.2h1.3v4.8h-1.3Z|^2.8M12 13.6V20|M9.8 15.6h4.4v1.6H9.8z|M12 19a1.9 1.9 0 1 0 0 3.8a1.9 1.9 0 1 0 0-3.8z',
  // Flail: handle, chain, spiked ball.
  morningstar: 'M16 2L17.4 4.7L20.2 3.8L19.3 6.6L22 8L19.3 9.4L20.2 12.2L17.4 11.3L16 14L14.6 11.3L11.8 12.2L12.7 9.4L10 8L12.7 6.6L11.8 3.8L14.6 4.7Z|M10.2 12.4a1.4 1.4 0 1 0 0 2.8a1.4 1.4 0 1 0 0-2.8z|M7.8 14.8a1.4 1.4 0 1 0 0 2.8a1.4 1.4 0 1 0 0-2.8z|~2.8M6 18L3.2 20.8',
  // Short stabbing blade, point down.
  dagger: 'M12 22.8L9 15.5V9.6h6V15.5Z|M6.4 7.4h11.2l-1 2.2H7.4Z|^2.6M12 7.4V4.4|M12 1.4a1.9 1.9 0 1 0 0 3.8a1.9 1.9 0 1 0 0-3.8z',
  // Two crossed short blades.
  daggers: 'M20 3L18 7.6L10.8 14.8L8.6 12.6L15.8 5.4Z|~2M6.6 12.2L11.2 16.8|~2.2M8.2 15.2L4.6 18.8|M4 3L6 7.6L13.2 14.8L15.4 12.6L8.2 5.4Z|~2M17.4 12.2L12.8 16.8|~2.2M15.8 15.2L19.4 18.8',
  // Long curved single-edged blade, small guard, long grip.
  katana: 'M2 2.5C5 8.5 9.8 13.4 15.8 17L17.4 15.2C11.6 12 6.6 8 2 2.5Z|~2.2M18.6 14.2L14.6 18.6|~2.6M17 16.8L21.2 20.8',
  // Top-down: limbs, drawn string, loaded bolt.
  crossbow: '~2.2M3 11.5C4.4 7 8 5.2 12 5.2C16 5.2 19.6 7 21 11.5|^1.5M3 11.5L12 15L21 11.5|^2.6M12 5V22|M12 1.2L14.2 5H9.8Z|M9.8 19h4.4v2h-4.4z',
  // Drawn longbow with nocked arrow.
  bow: '~2.2M7 2.2C16.5 5.8 16.5 18.2 7 21.8|^1.5M7 2.2V21.8|^1.8M3 12H18.5|M22.5 12L17.8 9.2V14.8Z',
  // Broadhead, shaft, fletching.
  arrow: 'M21.5 2.5L20.4 10.4L13.6 3.6Z|^2M17 7L7 17|M4 20V16L7.6 12.4V16.4H11.6L8 20Z',
  // Tall staff: cradle holding an orb.
  staff: '^2.2M12 10.5V22.5|~2M7.6 3.6C7 8 9.4 10.4 12 10.4C14.6 10.4 17 8 16.4 3.6|M12 2.2a2.8 2.8 0 1 0 0 5.6a2.8 2.8 0 1 0 0-5.6z',
  // Short stick, spark at the tip.
  wand: '~2.6M3.6 20.4L13.2 10.8|M17.5 1.5L18.8 5.2L22.5 6.5L18.8 7.8L17.5 11.5L16.2 7.8L12.5 6.5L16.2 5.2Z|M20 13.5L20.7 15.3L22.5 16L20.7 16.7L20 18.5L19.3 16.7L17.5 16L19.3 15.3Z|M8 3L8.7 4.8L10.5 5.5L8.7 6.2L8 8L7.3 6.2L5.5 5.5L7.3 4.8Z',
  // Heavy rod: open diamond head, banded shaft.
  scepter: 'M16.6 1.8L22.2 7.4L16.6 13L11 7.4ZM16.6 5.2L18.8 7.4L16.6 9.6L14.4 7.4Z|~2.8M12.6 11.4L3.8 20.2|~2M5.6 14.6L9.4 18.4',
  // Closed grimoire with emblem and page edge.
  book: 'M7 2.5H18a1.5 1.5 0 0 1 1.5 1.5V21.5H7A2.5 2.5 0 0 1 4.5 19V5A2.5 2.5 0 0 1 7 2.5ZM12 5.4L14.8 9.4L12 13.4L9.2 9.4ZM7.2 17.4H17.6V19.6H7.2a1.1 1.1 0 0 1 0-2.2Z',
  // Open tome with text lines.
  tome: 'M11.2 6.2C9 4.6 5.6 4.2 2 4.8V18.8C5.6 18.2 9 18.6 11.2 20.2ZM4.4 8.6h4.4V10H4.4ZM4.4 12h4.4v1.4H4.4Z|M12.8 6.2C15 4.6 18.4 4.2 22 4.8V18.8C18.4 18.2 15 18.6 12.8 20.2ZM15.2 8.6h4.4V10h-4.4ZM15.2 12h4.4v1.4h-4.4Z',
  // Long snath, sweeping blade.
  scythe: '~2.2M18.6 2.6L11 22|M19.5 1.8C12.6 0.8 6.5 3.6 3 10.8C8 7 13 6 18.2 7Z',
  // Hooked crescent on a short grip.
  sickle: 'M9.6 15.6C5 10.8 6.6 3.8 13.2 2.6C17.8 1.9 21.2 4.8 22 9C19.6 6.4 17 5.6 14.2 6.2C10.4 7.2 9.6 11 12 14Z|~2.8M10.4 15.2L5.4 20.6',
  // Leaf spearhead, cross-binding, long shaft.
  spear: 'M22 2L20.2 9.6L16.6 10.8L13.2 7.4L14.4 3.8Z|^2.2M15 9L3 21|~1.8M10.6 10.2L13.8 13.4',
  // Heater shield: rim and raised field.
  shield: 'M12 1.8L20.5 4.4V11C20.5 16.2 17 20.2 12 22.4C7 20.2 3.5 16.2 3.5 11V4.4ZM12 4.6L6.2 6.4V11C6.2 14.8 8.6 17.8 12 19.5C15.4 17.8 17.8 14.8 17.8 11V6.4ZM12 7.4L15.2 8.4V11C15.2 13.4 14 15.2 12 16.4C10 15.2 8.8 13.4 8.8 11V8.4Z',
  // Upright sword beside a shield.
  sword_shield: 'M6 1.5L8 4.2V13H4V4.2Z|^2M2 14H10|^2.2M6 15V19.4|M6 18.6a1.7 1.7 0 1 0 0 3.4a1.7 1.7 0 1 0 0-3.4z|M17 5L22.5 6.8V12.4C22.5 16.6 20.2 19.6 17 21.4C13.8 19.6 11.5 16.6 11.5 12.4V6.8ZM17 8.6L14.4 9.5V12.6C14.4 14.8 15.4 16.6 17 17.8C18.6 16.6 19.6 14.8 19.6 12.6V9.5Z',
  // Three raking talon marks.
  claw: 'M9.5 2Q10.4 11 3.5 17Q4.8 8.6 9.5 2Z|M15.2 3.5Q16 13 8.6 20Q10.2 10.4 15.2 3.5Z|M20.8 6Q21.2 14.8 14.6 21.6Q16 12.4 20.8 6Z',
  // Clenched gauntlet, knuckles up.
  fist: 'M4.5 5.4a1.875 1.875 0 0 1 3.75 0a1.875 1.875 0 0 1 3.75 0a1.875 1.875 0 0 1 3.75 0a1.875 1.875 0 0 1 3.75 0V11.2a5.5 5.5 0 0 1-5.5 5.5h-4a5.5 5.5 0 0 1-5.5-5.5ZM7.7 5.8h1.1v3.8H7.7ZM11.45 5.8h1.1v3.8h-1.1ZM15.2 5.8h1.1v3.8h-1.1ZM7.4 11.4h7.2a1 1 0 0 1 0 2H7.4Z|M7.4 18h9.2v3H7.4z',
  // Coiled lash with a thick grip.
  whip: '~1.8M8 16C5 10 9.6 3.4 15.4 4.2C20.6 5 21 11.6 16.4 12.4C12.8 13 11.8 9 14.8 8|~3.4M8 16L5 20.6',
  // Round bomb, fuse and spark.
  bomb: 'M10.5 8a7 7 0 1 0 0 14a7 7 0 1 0 0-14zM6.2 14.6a4.4 4.4 0 0 1 3.4-3.6v1.6a2.9 2.9 0 0 0-1.9 2z|M8.5 5.6h4v2.6h-4z|~1.8M10.5 5.6C10.5 3.4 13 2.6 15 4|M18.5 1.5L19.3 3.7L21.5 4.5L19.3 5.3L18.5 7.5L17.7 5.3L15.5 4.5L17.7 3.7Z',
  // Spike trap: plate with three stakes.
  trap: 'M2.5 17.5h19v3.5h-19z|M3.6 16.4L6.6 7.5L9.6 16.4Z|M8.8 16.4L12 3.5L15.2 16.4Z|M14.4 16.4L17.4 7.5L20.4 16.4Z',
} as const satisfies Partial<Record<IconGlyph, string>>;
