/**
 * Held items by weapon family. Weapons are authored in "weapon space": the grip is at the origin and the weapon
 * extends along +Y. `inHand()` mounts them in a hammer grip (weapon perpendicular to the forearm, pointing forward
 * while the arm hangs); clips and grip poses rotate the hand bone to aim the weapon.
 *
 * Colours use the wielder's palette ('metal', 'accent', …) so a weapon always matches its character.
 * The model agent adds the remaining families with registerWeapon().
 */
import type { WeaponFamilyId } from '../../shared/ids';
import { bladeOutline, place } from './compose';
import type { GripStyle, HeldSet, PartDef } from './types';

type P = PartDef;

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

// ── Vernichter ─────────────────────────────────────────────────────────────────────────────────────────────

registerWeapon('grossschwert', () => {
  const w: P[] = [
    { shape: 'cyl', bone: '', r: 0.032, h: 0.4, pos: [0, 0.04, 0], color: 'dark', sides: 6 },
    { shape: 'crystal', bone: '', r: 0.06, h: 0.12, pos: [0, -0.2, 0], color: 'metal', sides: 4, mid: 0.5 },
    { shape: 'box', bone: '', size: [0.4, 0.07, 0.09], pos: [0, 0.27, 0], color: 'metal', taper: [1.15, 1], bevel: 0.2 },
    { shape: 'horn', bone: '', r: 0.035, len: 0.14, curve: 50, pos: [0.19, 0.27, 0], rot: [0, 0, -70], color: 'metal', sides: 4 },
    { shape: 'horn', bone: '', r: 0.035, len: 0.14, curve: 50, pos: [-0.19, 0.27, 0], rot: [0, 0, 70], color: 'metal', sides: 4 },
    { shape: 'extrude', bone: '', outline: bladeOutline(0.1, 0.125, 1.2, 0.3), depth: 0.06, bevel: 0.045, pos: [0, 0.3, 0], color: 'metal', shade: 1.15 },
    // glowing fuller
    { shape: 'box', bone: '', size: [0.03, 0.7, 0.066], pos: [0, 0.74, 0], color: 'accent', emissive: 1 },
    { shape: 'crystal', bone: '', r: 0.045, h: 0.1, pos: [0, 0.27, 0.05], color: 'accent', emissive: 1 },
  ];
  return held('twohand', inHand(w));
});

registerWeapon('kriegshammer', () => {
  const w: P[] = [
    { shape: 'cyl', bone: '', r: 0.034, h: 1.3, pos: [0, 0.4, 0], color: 'dark', sides: 6 },
    { shape: 'cyl', bone: '', r: 0.05, r2: 0.04, h: 0.1, pos: [0, -0.27, 0], color: 'metal', sides: 6 },
    { shape: 'cyl', bone: '', r: 0.05, h: 0.08, pos: [0, 0.86, 0], color: 'metal', sides: 6 },
    // head: a broad block with two faces
    { shape: 'box', bone: '', size: [0.56, 0.3, 0.3], pos: [0, 1.08, 0], color: 'metal', bevel: 0.18, shade: 0.95 },
    { shape: 'box', bone: '', size: [0.08, 0.36, 0.36], pos: [0.3, 1.08, 0], color: 'metal', bevel: 0.2, shade: 1.2 },
    { shape: 'box', bone: '', size: [0.08, 0.36, 0.36], pos: [-0.3, 1.08, 0], color: 'metal', bevel: 0.2, shade: 1.2 },
    { shape: 'cone', bone: '', r: 0.07, h: 0.2, pos: [0, 1.22, 0], color: 'metal', sides: 4 },
    // rune band
    { shape: 'box', bone: '', size: [0.2, 0.08, 0.32], pos: [0, 1.08, 0], color: 'accent', emissive: 1 },
  ];
  return held('twohand', inHand(w));
});

registerWeapon('doppelaxt', () => {
  const crescent: [number, number][] = [
    [0.03, -0.12],
    [0.2, -0.34],
    [0.37, -0.16],
    [0.4, 0.14],
    [0.22, 0.36],
    [0.03, 0.12],
  ];
  const crescentL = crescent.map(([x, y]) => [-x, y] as [number, number]).reverse();
  const w: P[] = [
    { shape: 'cyl', bone: '', r: 0.032, h: 1.3, pos: [0, 0.4, 0], color: 'dark', sides: 6 },
    { shape: 'cyl', bone: '', r: 0.05, r2: 0.036, h: 0.1, pos: [0, -0.27, 0], color: 'metal', sides: 6 },
    { shape: 'extrude', bone: '', outline: crescent, depth: 0.05, bevel: 0.035, pos: [0, 0.98, 0], color: 'metal', shade: 1.12 },
    { shape: 'extrude', bone: '', outline: crescentL, depth: 0.05, bevel: 0.035, pos: [0, 0.98, 0], color: 'metal', shade: 1.12 },
    { shape: 'box', bone: '', size: [0.1, 0.26, 0.1], pos: [0, 0.98, 0], color: 'dark', bevel: 0.2 },
    { shape: 'cone', bone: '', r: 0.045, h: 0.24, pos: [0, 1.1, 0], color: 'metal', sides: 4 },
    { shape: 'crystal', bone: '', r: 0.05, h: 0.12, pos: [0, 0.98, 0.06], color: 'accent', emissive: 1 },
    { shape: 'crystal', bone: '', r: 0.05, h: 0.12, pos: [0, 0.98, -0.06], color: 'accent', emissive: 1 },
  ];
  return held('twohand', inHand(w));
});

// ── Arkanistin ─────────────────────────────────────────────────────────────────────────────────────────────

registerWeapon('zauberstab', () => {
  const w: P[] = [
    { shape: 'cyl', bone: '', r: 0.024, r2: 0.016, h: 0.52, pos: [0, 0.2, 0], color: 'dark', sides: 5 },
    { shape: 'cyl', bone: '', r: 0.034, h: 0.05, pos: [0, -0.04, 0], color: 'metal', sides: 6 },
    { shape: 'torus', bone: '', r: 0.05, tube: 0.012, pos: [0, 0.44, 0], color: 'metal', segs: 6, sides: 3 },
    { shape: 'crystal', bone: '', r: 0.06, h: 0.24, pos: [0, 0.56, 0], color: 'accent', emissive: 1, sides: 4, mid: 0.3 },
  ];
  return held('onehand', inHand(w));
});

registerWeapon('magierstab', () => {
  const w: P[] = [
    { shape: 'cyl', bone: '', r: 0.026, r2: 0.032, h: 1.75, pos: [0, -0.05, 0], color: 'dark', sides: 6 },
    { shape: 'cone', bone: '', r: 0.035, h: 0.12, pos: [0, -0.92, 0], rot: [180, 0, 0], color: 'metal', sides: 5 },
    { shape: 'cyl', bone: '', r: 0.045, h: 0.07, pos: [0, 0.78, 0], color: 'metal', sides: 6 },
    // crescent prongs cradle the crystal
    { shape: 'horn', bone: '', r: 0.035, len: 0.42, curve: 95, pos: [0.03, 0.82, 0], rot: [0, 90, -38], color: 'metal', sides: 4, segs: 5 },
    { shape: 'horn', bone: '', r: 0.035, len: 0.42, curve: 95, pos: [-0.03, 0.82, 0], rot: [0, -90, 38], color: 'metal', sides: 4, segs: 5 },
    { shape: 'crystal', bone: '', r: 0.1, h: 0.3, pos: [0, 1.04, 0], color: 'accent', emissive: 1, sides: 4, mid: 0.42 },
    { shape: 'torus', bone: '', r: 0.07, tube: 0.012, pos: [0, 0.6, 0], color: 'accent', emissive: 1, segs: 6, sides: 3 },
  ];
  return held('staff', inHand(w));
});

registerWeapon('runenbuch', () => {
  // an open tome floating over the left palm; the right hand stays free for gestures
  const cover: P[] = [
    { shape: 'box', bone: '', size: [0.2, 0.03, 0.28], pos: [0.1, 0, 0], rot: [0, 0, 16], color: 'secondary' },
    { shape: 'box', bone: '', size: [0.2, 0.03, 0.28], pos: [-0.1, 0, 0], rot: [0, 0, -16], color: 'secondary' },
    { shape: 'box', bone: '', size: [0.18, 0.03, 0.25], pos: [0.1, 0.028, 0], rot: [0, 0, 16], color: 'bone' },
    { shape: 'box', bone: '', size: [0.18, 0.03, 0.25], pos: [-0.1, 0.028, 0], rot: [0, 0, -16], color: 'bone' },
    { shape: 'box', bone: '', size: [0.04, 0.05, 0.29], pos: [0, -0.02, 0], color: 'metal' },
    // glowing glyphs
    { shape: 'box', bone: '', size: [0.1, 0.012, 0.14], pos: [0.1, 0.05, 0], rot: [0, 0, 16], color: 'accent', emissive: 1 },
    { shape: 'box', bone: '', size: [0.1, 0.012, 0.14], pos: [-0.1, 0.05, 0], rot: [0, 0, -16], color: 'accent', emissive: 1 },
    { shape: 'crystal', bone: '', r: 0.04, h: 0.1, pos: [0, 0.2, 0], color: 'accent', emissive: 1 },
  ];
  // with the 'book' grip the left forearm is roughly horizontal: hand +Z is "up"
  const book = place(cover, { bone: 'hand_L', pos: [0, -0.1, 0.12], rot: [90, 0, 0] });
  const spark = place([{ shape: 'crystal', bone: '', r: 0.035, h: 0.09, color: 'accent', emissive: 1 }], { bone: 'hand_R', pos: [0, -0.12, 0.06] });
  return held('book', [...book, ...spark]);
});
