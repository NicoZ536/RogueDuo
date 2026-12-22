/**
 * Held items by weapon family. Weapons are authored in "weapon space": the grip is at the origin and the weapon
 * extends along +Y. `inHand()` mounts them in a hammer grip (weapon perpendicular to the forearm, pointing forward
 * while the arm hangs); clips and grip poses rotate the hand bone to aim the weapon.
 *
 * Colours use the wielder's palette ('metal', 'accent', …) so a weapon always matches its character.
 * This file is only the registry; the 18 hero weapons live in recipes/classes/weapons/*.
 */
import type { WeaponFamilyId } from '../../shared/ids';
import { place } from './compose';
import type { GripStyle, HeldSet, PartDef } from './types';

/** Mount weapon-space parts in a hand. */
export function inHand(parts: readonly PartDef[], hand: 'R' | 'L' = 'R', scale = 1): PartDef[] {
  return place(parts, { bone: 'hand_' + hand, pos: [0, -0.07, 0.03], rot: [90, 0, 0], scale });
}

const builders = new Map<string, () => HeldSet>();

/** Register (or replace) the held set of a weapon family. */
export function registerWeapon(family: WeaponFamilyId | string, build: () => HeldSet): void {
  builders.set(family, build);
}
export function hasWeapon(family: string): boolean {
  return builders.has(family);
}
/** Held set for a weapon family; unknown families give a plain one-handed club so nothing breaks. */
export function weaponSet(family: WeaponFamilyId | string): HeldSet {
  const b = builders.get(family);
  if (b) return b();
  return held('onehand', inHand([{ shape: 'cyl', bone: '', r: 0.035, r2: 0.05, h: 0.7, pos: [0, 0.25, 0], color: 'metal' }]));
}
/** Convenience for class recipes: { family: HeldSet } for a list of families. */
export function weaponSets(families: readonly WeaponFamilyId[]): Partial<Record<WeaponFamilyId, HeldSet>> {
  const out: Partial<Record<WeaponFamilyId, HeldSet>> = {};
  for (const f of families) out[f] = weaponSet(f);
  return out;
}

function held(grip: GripStyle, parts: PartDef[]): HeldSet {
  return { grip, parts };
}
