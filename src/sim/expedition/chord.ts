/**
 * "Zweiklang": co-op form of the crystal puzzle. Each crystal answers only to one kind of hit (melee, ranged or a
 * damage type). The two kinds always differ and are drawn from what the current duo has equipped, one per player. No
 * equipped ability answers both ("Fernkampf" and "Natur" would be one and the same seed shot): it takes two different ones.
 * Pure rules; the room logic (./puzzle.ts) keeps the state and shows the kinds on the crystals.
 */
import { DAMAGE_TYPES } from '../../shared/ids';
import type { Rng } from '../../shared/rng';
import { Slot } from '../api';
import type { ResolvedAbility } from '../build/ability';
import type { PlayerState } from '../players/player';

/** Chord kinds: 0 = any hit, 1 = melee, 2 = ranged, 3 + n = DAMAGE_TYPES[n]. */
export const CHORD_ANY = 0;
export const CHORD_MELEE = 1;
export const CHORD_RANGED = 2;
const CHORD_ELEMENT = 3;
export const CHORD_KINDS = CHORD_ELEMENT + DAMAGE_TYPES.length;

const ELEMENT_NAMES: Record<(typeof DAMAGE_TYPES)[number], string> = {
  physical: 'Wucht',
  fire: 'Feuer',
  frost: 'Frost',
  lightning: 'Blitz',
  poison: 'Gift',
  shadow: 'Schatten',
  holy: 'Licht',
  soul: 'Seelenkraft',
  arcane: 'Arkanmagie',
  nature: 'Naturkraft',
};

export function chordName(kind: number): string {
  if (kind === CHORD_ANY) return '';
  if (kind === CHORD_MELEE) return 'Nahkampf';
  if (kind === CHORD_RANGED) return 'Fernkampf';
  return ELEMENT_NAMES[DAMAGE_TYPES[kind - CHORD_ELEMENT]!];
}

const NEEDS: readonly string[] = Array.from({ length: CHORD_KINDS }, (_, kind) => (kind === CHORD_ANY ? '' : `Braucht ${chordName(kind)}`));
/** What a crystal of this kind asks for ('' = nothing special). */
export function chordNeed(kind: number): string {
  return NEEDS[kind] ?? '';
}

/** Does a strike with this ability make a crystal of this kind ring? */
export function chordMatches(kind: number, ab: ResolvedAbility): boolean {
  if (kind === CHORD_ANY) return true;
  if (kind === CHORD_MELEE) return ab.tags.includes('melee');
  if (kind === CHORD_RANGED) return !ab.tags.includes('melee') && (ab.tags.includes('ranged') || ab.tags.includes('projectile') || ab.tags.includes('spell'));
  return ab.dtype === DAMAGE_TYPES[kind - CHORD_ELEMENT];
}

/** Can the player strike a crystal with this kind: basic attack or one of the three skills that is aimed at enemies. */
export function chordOffers(p: PlayerState, kind: number): boolean {
  for (let i = Slot.Basic; i <= Slot.Skill3; i++) {
    const ab = p.slots[i]!.ab;
    if (!ab || !chordMatches(kind, ab)) continue;
    const t = ab.def.targeting;
    if (t !== 'self' && t !== 'ally') return true;
  }
  return false;
}

/** The duo can still ring both crystals, one player each. */
export function chordPossible(a: PlayerState, b: PlayerState, k1: number, k2: number): boolean {
  return (chordOffers(a, k1) && chordOffers(b, k2)) || (chordOffers(a, k2) && chordOffers(b, k1));
}

/** One of the player's abilities would ring both crystals. */
function answersBoth(p: PlayerState, k1: number, k2: number): boolean {
  for (let i = Slot.Basic; i <= Slot.Skill3; i++) {
    const ab = p.slots[i]!.ab;
    if (ab && chordMatches(k1, ab) && chordMatches(k2, ab)) return true;
  }
  return false;
}

/** Two different kinds the duo can play together, or null. 'physical' is left out: melee already stands for it. */
export function pickChord(a: PlayerState, b: PlayerState, rng: Rng): [number, number] | null {
  const pairs: [number, number][] = [];
  for (let i = CHORD_MELEE; i < CHORD_KINDS; i++) {
    for (let k = CHORD_MELEE; k < CHORD_KINDS; k++) {
      if (i === k || chordName(i) === ELEMENT_NAMES.physical || chordName(k) === ELEMENT_NAMES.physical) continue;
      if (chordPossible(a, b, i, k) && !answersBoth(a, i, k) && !answersBoth(b, i, k)) pairs.push([i, k]);
    }
  }
  return pairs.length > 0 ? rng.pick(pairs) : null;
}
