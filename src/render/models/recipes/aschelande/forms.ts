/**
 * Bosses that wear their phase: some parts sit on bones of their own (recipe.spinners that do not spin) and are folded
 * away or let out by the clip set of a phase (ModelAnimHints.phases). Clip files only reach the bones of the archetype,
 * so the scale of these extra bones is written into the compiled idle and death clips of a set, once per rig. Without
 * it a model shows its first phase. Playing a clip costs one constant track more and allocates nothing.
 */
import '../../../anim';
import { ANIM_IDS } from '../../../../data/types';
import { TRACK_SCALE } from '../../../anim/clip';
import { getCompiledClip } from '../../../anim/clipsets';
import { getModel } from '../../registry';
import { SEED } from './seed';

interface Form {
  set: string;
  /** Scale of the extra bones while the set is in use. */
  bones: Readonly<Record<string, number>>;
}
const GONE = 0.01;
export const FORMS: Readonly<Record<string, readonly Form[]>> = {
  al_mb_schlackenbestie: [{ set: 'al_bestie_offen', bones: { panzer_brust: GONE, panzer_ruecken: GONE, panzer_huefte: GONE } }],
  al_mb_aschepriester: [{ set: 'al_priester_oelung', bones: { mitra: 1 / SEED } }],
  boss_malgrath: [
    { set: 'al_marschall_glut', bones: { naehte: 1 / SEED } },
    { set: 'al_marschall_brand', bones: { naehte: 1 / SEED, brand: 1 / SEED, brand_l: 1 / SEED, brand_r: 1 / SEED } },
  ],
};
/** Clips that are always sampled at full weight underneath everything else. */
const BASE = ['idle', 'death', 'downed'] as const;

/** Prepare the later forms of a boss (idempotent; builds the model if nobody has done so yet). */
export function armForms(id: string): void {
  const forms = FORMS[id];
  if (!forms) return;
  const rig = getModel(id).rig;
  for (const f of forms) for (const anim of BASE) {
    const clip = getCompiledClip(f.set, ANIM_IDS.indexOf(anim), rig);
    for (const name of Object.keys(f.bones)) {
      const bone = rig.index.get(name);
      if (bone === undefined || clip.tracks.some((t) => t.bone === bone && t.kind === TRACK_SCALE)) continue;
      const s = f.bones[name] as number;
      clip.tracks.push({ bone, kind: TRACK_SCALE, count: 1, times: new Float32Array(1), values: new Float32Array([s, s, s]), ease: new Uint8Array(1), lower: false });
    }
  }
}
