/**
 * Later forms of Nharos. Clip files only reach the bones of the archetype; the parts of forms III to V sit on standing
 * extra bones (recipe.spinners, spin 0). Their scale is written once per rig into the compiled base clips of a set, so
 * a phase costs one constant track per bone and allocates nothing while it plays. Without it, form I is still complete.
 */
import '../../../anim';
import { ANIM_IDS } from '../../../../data/types';
import { TRACK_SCALE } from '../../../anim/clip';
import { getCompiledClip } from '../../../anim/clipsets';
import { getModel } from '../../registry';
import { SEED } from './nharos';

const GONE = 0.01;
const OUT = 1 / SEED;
const ARMS = { iii_ul: GONE, iii_fl: GONE, iii_ur: GONE, iii_fr: GONE };
export const FORMS: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  fi_nharos_4: { ...ARMS, iv_a: OUT, iv_a_arm: OUT, iv_b: OUT, iv_b_arm: OUT, iv_band: OUT },
  fi_nharos_5: { ...ARMS, v_door: OUT },
};
/** Clips that are always sampled at full weight underneath everything else. */
const BASE = ['idle', 'death', 'downed'] as const;

/** Idempotent; builds the model if nobody has done so yet. */
export function armForms(): void {
  const rig = getModel('boss_nharos').rig;
  for (const set of Object.keys(FORMS)) for (const anim of BASE) {
    const clip = getCompiledClip(set, ANIM_IDS.indexOf(anim), rig);
    const bones = FORMS[set] as Readonly<Record<string, number>>;
    for (const name of Object.keys(bones)) {
      const bone = rig.index.get(name);
      if (bone === undefined || clip.tracks.some((t) => t.bone === bone && t.kind === TRACK_SCALE)) continue;
      const s = bones[name] as number;
      clip.tracks.push({ bone, kind: TRACK_SCALE, count: 1, times: new Float32Array(1), values: new Float32Array([s, s, s]), ease: new Uint8Array(1), lower: false });
    }
  }
}
