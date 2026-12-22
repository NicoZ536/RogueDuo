/**
 * Which effects of a player matter most when there is little room (buff row, partner frame). DOM-free; the session
 * layer uses the same order to choose what the partner's device is told.
 */
import type { BuffHud } from '@/sim/api';

/** Effects that carry a reading instead of stacks: they get a meter of their own and never show up as a chip. */
export const COLD_METER = 'fk_cold';
export const COLD_MAX = 100;
/** Readings at which the cold slows the player (docs/regions/frostkrone.md). */
export const COLD_MARKS = [50, 80] as const;

/** The player cannot act or has to be freed: the partner should come. */
const HELPLESS = new Set(['freeze', 'stun', 'root', 'fear', 'confuse', 'silence', 'fk_eisgefaengnis', 'vw_versunken', 'vw_treibsand']);
/** Statuses that change what the player should do next. */
const ALERTING = new Set(['mark', 'curse', 'blind', 'vulnerable', 'voidtouched', 'soulrot', 'sanded']);
/** The remaining harmful statuses: ordinary damage over time and light slows. */
const ORDINARY = new Set(['burn', 'poison', 'bleed', 'chill', 'shock', 'slow', 'weaken', 'wet']);

export const TOP_WEIGHT = 3;

/** 3 = helpless, 2 = effect of a region or boss, 1 = alerting status, 0 = everyday status. Higher is shown first. */
export function debuffWeight(id: string): number {
  if (HELPLESS.has(id)) return 3;
  if (ORDINARY.has(id)) return 0;
  return ALERTING.has(id) ? 1 : 2;
}

/** Copy the debuffs of `src` into `out`, most important first, at most `max`. Allocation free. Returns the count. */
export function topDebuffs(src: readonly BuffHud[], out: BuffHud[], max: number): number {
  let n = 0;
  for (let w = TOP_WEIGHT; w >= 0 && n < max; w--) {
    for (let i = 0; i < src.length && n < max; i++) {
      const b = src[i] as BuffHud;
      if (b.debuff && debuffWeight(b.id) === w) out[n++] = b;
    }
  }
  out.length = n;
  return n;
}
