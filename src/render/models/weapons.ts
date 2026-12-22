/**
 * Held items by weapon family. Weapons are authored in "weapon space": the grip is at the origin and the weapon
 * extends along +Y. `inHand()` mounts them in a hammer grip (weapon perpendicular to the forearm, pointing forward
 * while the arm hangs); clips and grip poses rotate the hand bone to aim the weapon.
 *
 * Colours use the wielder's palette ('metal', 'accent', …) so a weapon always matches its character.
 * The model agent adds the remaining families with registerWeapon().
 */
import type { WeaponFamilyId } from '../../shared/ids';
import { arcPoints, tine } from './anatomy';
import { place, radial } from './compose';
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

/** Dark steel tones shared by the heavy weapons: bright worn edge, blued flat, gilt fittings. */
const STEEL = 0xa9adb8;
const BLUED = 0x343743;
const GILT = 0xc6924a;

// ── Vernichter ─────────────────────────────────────────────────────────────────────────────────────────────

registerWeapon('grossschwert', () => {
  // a slab of a sword: hooked ricasso, waisted blade that broadens towards a clipped point
  const right: [number, number][] = [[0.055, 0], [0.06, 0.1], [0.17, 0.17], [0.115, 0.27], [0.1, 0.5], [0.115, 0.95], [0.15, 1.2], [0.1, 1.38], [0, 1.58]];
  const outline: [number, number][] = [...right, ...right.slice(0, -1).reverse().map(([x, y]): [number, number] => [-x, y])];
  const w: P[] = [
    { shape: 'loft', bone: '', path: [[0, -0.22, 0, 0.034], [0, -0.05, 0, 0.03], [0, 0.12, 0, 0.034], [0, 0.26, 0, 0.032]], sides: 7, color: 'dark', mat: 'leather' },
    { shape: 'torus', bone: '', r: 0.035, tube: 0.012, segs: 8, sides: 4, pos: [0, 0.03, 0], color: GILT, mat: 'metal', gloss: 0.7 },
    { shape: 'sphere', bone: '', r: 0.065, detail: 1, squash: [1, 0.8, 1], pos: [0, -0.26, 0], color: GILT, mat: 'metal', gloss: 0.8 },
    // guard: two downswept horns
    { ...tine('', [[0, 0.27, 0], [0.14, 0.3, 0], [0.27, 0.27, 0], [0.33, 0.17, 0]], 0.06, { color: GILT, mat: 'metal', sides: 6 }) },
    { ...tine('', [[0, 0.27, 0], [-0.14, 0.3, 0], [-0.27, 0.27, 0], [-0.33, 0.17, 0]], 0.06, { color: GILT, mat: 'metal', sides: 6 }) },
    { shape: 'extrude', bone: '', outline, depth: 0.062, bevel: 0.05, pos: [0, 0.3, 0], color: STEEL, mat: 'metal', gloss: 0.8, smooth: 20 },
    { shape: 'extrude', bone: '', outline: [[-0.045, 0.12], [0.045, 0.12], [0.036, 1.05], [0, 1.2], [-0.036, 1.05]], depth: 0.075, pos: [0, 0.3, 0], color: BLUED, mat: 'metal', gloss: 0.4, smooth: 20 },
    ...[0.24, 0.45, 0.66, 0.87].map((y, i): P => ({ shape: 'extrude', bone: '', outline: i % 2 === 0 ? [[-0.018, 0], [0.018, 0.04], [0.018, 0.13], [-0.018, 0.09]] : [[0.018, 0], [0.018, 0.09], [-0.018, 0.13], [-0.018, 0.04]], depth: 0.088, pos: [0, 0.3 + y, 0], color: 'accent', emissive: 1, smooth: 0 })),
    { shape: 'crystal', bone: '', r: 0.05, h: 0.12, pos: [0, 0.28, 0.045], color: 'accent', emissive: 1 },
  ];
  return held('twohand', inHand(w));
});

registerWeapon('kriegshammer', () => {
  const w: P[] = [
    { shape: 'loft', bone: '', path: [[0, -0.3, 0, 0.03], [0, 0.1, 0, 0.033], [0, 0.7, 0, 0.036], [0, 1.0, 0, 0.045]], sides: 7, color: 'dark', mat: 'wood' },
    ...[-0.24, 0.16, 0.5].map((y): P => ({ shape: 'lathe', bone: '', profile: [[0.038, -0.035], [0.052, 0], [0.038, 0.035]], sides: 9, pos: [0, y, 0], color: GILT, mat: 'metal', gloss: 0.7 })),
    { ...tine('', [[0, -0.3, 0], [0, -0.38, 0], [0, -0.46, 0]], 0.045, { color: STEEL, mat: 'metal', sides: 6, subdiv: 0 }) },
    // head: striking face on one side, a hooked beak on the other, an ember furnace in the middle
    { shape: 'loft', bone: '', path: [[-0.12, 1.1, 0, 0.15, 0.15], [0.06, 1.1, 0, 0.135, 0.135], [0.18, 1.1, 0, 0.16, 0.16], [0.3, 1.1, 0, 0.205, 0.205], [0.37, 1.1, 0, 0.2, 0.2]], side: [0, 0, 1], sides: 10, power: 5, capStart: 'flat', capEnd: 'flat', color: BLUED, mat: 'metal', gloss: 0.5, smooth: 24 },
    { shape: 'loft', bone: '', path: [[0.345, 1.1, 0, 0.225, 0.225], [0.415, 1.1, 0, 0.215, 0.215]], side: [0, 0, 1], sides: 10, power: 5, capStart: 'flat', capEnd: 'flat', color: STEEL, mat: 'metal', gloss: 0.8, smooth: 20 },
    { shape: 'loft', bone: '', path: [[-0.1, 1.12, 0, 0.13, 0.12], [-0.24, 1.13, 0, 0.1, 0.085], [-0.38, 1.08, 0, 0.055, 0.05], [-0.47, 0.98, 0, 0.006]], side: [0, 0, 1], sides: 7, subdiv: 1, capStart: 'flat', color: STEEL, mat: 'metal', gloss: 0.8 },
    { shape: 'extrude', bone: '', outline: [[-0.07, -0.05], [0.07, -0.05], [0.05, 0.05], [-0.05, 0.05]], depth: 0.33, pos: [0.03, 1.1, 0], color: 'accent', emissive: 1, smooth: 0 },
    { shape: 'lathe', bone: '', profile: [[0.07, 0.86], [0.09, 0.94], [0.07, 1.0]], sides: 9, color: GILT, mat: 'metal', gloss: 0.7 },
    { ...tine('', [[0.02, 1.22, 0], [0.02, 1.34, 0], [0.02, 1.48, 0]], 0.06, { color: STEEL, mat: 'metal', sides: 6, subdiv: 0 }) },
  ];
  return held('twohand', inHand(w));
});

registerWeapon('doppelaxt', () => {
  // two great crescents with hooked horns, cut out towards the shaft
  const outer = arcPoints(0.04, 0, 0.42, -62, 62, 7);
  const inner: [number, number][] = [[0.06, 0.13], [0.03, 0.05], [0.03, -0.05], [0.06, -0.13]];
  const blade: [number, number][] = [...outer, [0.15, 0.2], ...inner, [0.15, -0.2]];
  const flip = (o: [number, number][]): [number, number][] => o.map(([x, y]): [number, number] => [-x, y]).reverse();
  const edge: [number, number][] = [...arcPoints(0.04, 0, 0.445, -64, 64, 7), ...arcPoints(0.04, 0, 0.375, -62, 62, 7).reverse()];
  const w: P[] = [
    { shape: 'loft', bone: '', path: [[0, -0.32, 0, 0.032], [0, 0.2, 0, 0.034], [0, 0.8, 0, 0.034], [0, 1.24, 0, 0.03]], sides: 7, color: 'dark', mat: 'wood' },
    ...[-0.26, 0.12, 0.46].map((y): P => ({ shape: 'lathe', bone: '', profile: [[0.038, -0.035], [0.052, 0], [0.038, 0.035]], sides: 9, pos: [0, y, 0], color: GILT, mat: 'metal', gloss: 0.7 })),
    { shape: 'extrude', bone: '', outline: blade, depth: 0.05, bevel: 0.02, pos: [0, 1.0, 0], color: BLUED, mat: 'metal', gloss: 0.5, smooth: 20 },
    { shape: 'extrude', bone: '', outline: flip(blade), depth: 0.05, bevel: 0.02, pos: [0, 1.0, 0], color: BLUED, mat: 'metal', gloss: 0.5, smooth: 20 },
    { shape: 'extrude', bone: '', outline: edge, depth: 0.034, bevel: 0.012, pos: [0, 1.0, 0], color: STEEL, mat: 'metal', gloss: 0.9, smooth: 20 },
    { shape: 'extrude', bone: '', outline: flip(edge), depth: 0.034, bevel: 0.012, pos: [0, 1.0, 0], color: STEEL, mat: 'metal', gloss: 0.9, smooth: 20 },
    { shape: 'loft', bone: '', path: [[0, 0.82, 0, 0.05], [0, 1.0, 0, 0.078], [0, 1.18, 0, 0.05]], sides: 8, subdiv: 1, color: GILT, mat: 'metal', gloss: 0.7 },
    { ...tine('', [[0, 1.2, 0], [0, 1.34, 0], [0, 1.5, 0]], 0.05, { color: STEEL, mat: 'metal', sides: 6, subdiv: 0 }) },
    { shape: 'crystal', bone: '', r: 0.055, h: 0.15, pos: [0, 1.0, 0.07], color: 'accent', emissive: 1 },
    { shape: 'crystal', bone: '', r: 0.055, h: 0.15, pos: [0, 1.0, -0.07], color: 'accent', emissive: 1 },
    ...[-1, 1].map((s): P => ({ shape: 'extrude', bone: '', outline: arcPoints(0.04 * s, 0, 0.29, s > 0 ? -34 : 146, s > 0 ? 34 : 214, 3).concat(arcPoints(0.04 * s, 0, 0.255, s > 0 ? 34 : 214, s > 0 ? -34 : 146, 3)), depth: 0.062, pos: [0, 1.0, 0], color: 'accent', emissive: 1, smooth: 0 })),
  ];
  return held('twohand', inHand(w));
});

// ── Arkanistin ─────────────────────────────────────────────────────────────────────────────────────────────

/** A small eclipse as a focus: black orb inside a gilt, open crescent (weapon space, centre at `y`). */
const eclipseFocus = (y: number, r: number): P[] => [
  { shape: 'sphere', bone: '', r: r * 0.56, detail: 2, pos: [0, y, 0], color: 0x120d1c, mat: 'crystal', gloss: 0.9 },
  { shape: 'torus', bone: '', r: r * 0.68, tube: r * 0.075, segs: 20, sides: 5, pos: [0, y, 0], rot: [90, 0, 0], color: 'accent', emissive: 1 },
  { shape: 'loft', bone: '', path: [[r * 0.62, y + r * 0.92, 0, 0.006], [r * 1.02, y + r * 0.35, 0, r * 0.13, r * 0.1], [r * 0.9, y - r * 0.5, 0, r * 0.19, r * 0.13], [0, y - r * 1.05, 0, r * 0.22, r * 0.15], [-r * 0.9, y - r * 0.5, 0, r * 0.19, r * 0.13], [-r * 1.02, y + r * 0.35, 0, r * 0.13, r * 0.1], [-r * 0.62, y + r * 0.92, 0, 0.006]], side: [0, 0, 1], sides: 6, subdiv: 2, color: 'metal', gloss: 0.8 },
];

registerWeapon('zauberstab', () => {
  const w: P[] = [
    { shape: 'loft', bone: '', path: [[0, -0.12, 0, 0.026], [0.012, 0.08, 0, 0.022], [-0.01, 0.26, 0, 0.018], [0, 0.42, 0, 0.02]], sides: 6, subdiv: 1, color: 'dark', mat: 'wood' },
    { shape: 'lathe', bone: '', profile: [[0.022, -0.05], [0.04, 0], [0.022, 0.05]], sides: 8, pos: [0, 0.06, 0], color: 'metal', gloss: 0.8 },
    ...radial({ ...tine('', [[0, 0, 0], [0, 0.07, 0.06], [0, 0.16, 0.05]], 0.018, { color: 'metal', mat: 'metal', sides: 5, subdiv: 0 }) } as P, 3, 0.012, { y: 0.4 }),
    { shape: 'crystal', bone: '', r: 0.062, h: 0.26, pos: [0, 0.58, 0], color: 'accent', emissive: 1, sides: 5, mid: 0.36 },
  ];
  return held('onehand', inHand(w, 'R', 1.15));
});

registerWeapon('magierstab', () => {
  const w: P[] = [
    { shape: 'loft', bone: '', path: [[0, -0.95, 0, 0.018], [0.015, -0.4, 0, 0.027], [-0.012, 0.2, 0, 0.025], [0, 0.74, 0, 0.034]], sides: 7, subdiv: 1, color: 'dark', mat: 'wood' },
    { ...tine('', [[0, -0.92, 0], [0, -1.0, 0], [0, -1.08, 0]], 0.034, { color: 'metal', mat: 'metal', sides: 6, subdiv: 0 }) },
    ...[0.02, 0.5, 0.72].map((y): P => ({ shape: 'lathe', bone: '', profile: [[0.03, -0.035], [0.05, 0], [0.03, 0.035]], sides: 9, pos: [0, y, 0], color: 'metal', gloss: 0.8 })),
    ...eclipseFocus(1.0, 0.22),
  ];
  return held('staff', inHand(w));
});

registerWeapon('runenbuch', () => {
  // an open tome floating over the left palm; leaves lift off the page, the right hand stays free for gestures
  const leafOf = (side: number, k: number): P => ({
    shape: 'loft',
    bone: '',
    path: [[0, 0.025 + k * 0.012, 0, 0.19, 0.006], [side * 0.07, 0.06 + k * 0.03, 0, 0.19, 0.006], [side * (0.17 - k * 0.02), 0.045 + k * 0.05, 0, 0.185, 0.005], [side * (0.25 - k * 0.05), 0.02 + k * 0.085, 0, 0.18, 0.004]],
    side: [0, 0, 1],
    sides: 4,
    subdiv: 0,
    capStart: 'flat',
    capEnd: 'flat',
    color: 'bone',
    mat: 'cloth',
    smooth: 40,
  });
  const cover: P[] = [
    { shape: 'rbox', bone: '', size: [0.27, 0.03, 0.43], pos: [0.14, 0.0, 0], rot: [0, 0, 7], round: 0.5, color: 'secondary', mat: 'leather' },
    { shape: 'rbox', bone: '', size: [0.27, 0.03, 0.43], pos: [-0.14, 0.0, 0], rot: [0, 0, -7], round: 0.5, color: 'secondary', mat: 'leather' },
    { shape: 'cyl', bone: '', r: 0.032, h: 0.44, sides: 7, pos: [0, -0.012, 0], rot: [90, 0, 0], color: 'metal', gloss: 0.7 },
    ...[-1, 1].flatMap((s) => [-1, 1].map((t): P => ({ shape: 'crystal', bone: '', r: 0.03, h: 0.05, pos: [s * 0.265, 0.03, t * 0.205], color: 'metal', gloss: 0.8 }))),
    ...[0, 1, 2].flatMap((k) => [leafOf(1, k), leafOf(-1, k)]),
    // glowing script and a circle rising off the page
    ...[-1, 1].flatMap((s) => [0, 1, 2].map((i): P => ({ shape: 'box', bone: '', size: [0.13 - i * 0.02, 0.008, 0.022], pos: [s * 0.12, 0.096 + (s > 0 ? 0 : 0.004), -0.1 + i * 0.085], color: 'accent', emissive: 1 }))),
    { shape: 'torus', bone: '', r: 0.13, tube: 0.01, segs: 20, sides: 4, pos: [0, 0.3, 0], color: 'accent', emissive: 1 },
    { shape: 'crystal', bone: '', r: 0.04, h: 0.13, pos: [0, 0.3, 0], color: 'accent', emissive: 1 },
  ];
  // with the 'book' grip the left forearm is roughly horizontal: hand +Z is "up"
  const book = place(cover, { bone: 'hand_L', pos: [0, -0.12, 0.14], rot: [90, 0, 0] });
  const spark = place([{ shape: 'crystal', bone: '', r: 0.035, h: 0.1, color: 'accent', emissive: 1 }], { bone: 'hand_R', pos: [0, -0.15, 0.06] });
  return held('book', [...book, ...spark]);
});
