/** Shared vocabulary of the hero weapons: metals, mounting, small ornaments. */
import type { WeaponFamilyId } from '../../../../../shared/ids';
import { tine } from '../../../anatomy';
import type { GripStyle, HeldSet, PartDef } from '../../../types';
import { registerWeapon } from '../../../weapons';

export type P = PartDef;

/** Dark steel tones shared by the heavy weapons: bright worn edge, blued flat, gilt fittings. */
export const STEEL = 0xa9adb8;
export const BLUED = 0x343743;
export const GILT = 0xc6924a;
export const DISC = 0x120d1c;

/** Register a hero weapon together with its move set (`hero_<family>`, see ../anim). */
export function heroWeapon(family: WeaponFamilyId, grip: GripStyle, parts: () => PartDef[]): void {
  registerWeapon(family, (): HeldSet => ({ grip, parts: parts(), set: 'hero_' + family }));
}

/** Gilt / steel rings around a haft at the given heights. */
export const collars = (ys: readonly number[], r = 0.038, color: number | 'metal' = GILT): P[] => ys.map((y): P => ({ shape: 'lathe', bone: '', profile: [[r, -r * 0.92], [r * 1.37, 0], [r, r * 0.92]], sides: 8, pos: [0, y, 0], color, mat: 'metal', gloss: 0.7 }));

/** Straight steel spike from y0 to y1. */
export const spike = (y0: number, y1: number, r: number, color: number | 'metal' = STEEL): P => tine('', [[0, y0, 0], [0, (y0 + y1) / 2, 0], [0, y1, 0]], r, { color, mat: 'metal', sides: 6, subdiv: 0 });

/** Haft or grip as a slightly waisted loft: [y, radius] pairs. */
export const haft = (stations: readonly [number, number][], mat: 'wood' | 'leather' | 'bone' = 'wood', color: P['color'] = 'dark', sides = 7): P => ({ shape: 'loft', bone: '', path: stations.map(([y, r]): [number, number, number, number] => [0, y, 0, r]), sides, color, mat });

/** Mirror an outline at the Y axis (counter-clockwise stays counter-clockwise). */
export const flip = (o: readonly [number, number][]): [number, number][] => o.map(([x, y]): [number, number] => [-x, y]).reverse();
