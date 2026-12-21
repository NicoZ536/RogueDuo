import { it } from 'vitest';
import { ANIM_IDS } from '../../../../src/data/types';
import '../../../../src/render/models';
import { hasOwnClip, clipSetNames } from '../../../../src/render/anim/clipsets';
it('probe', () => {
  console.log(ANIM_IDS.join(' '));
  for (const s of clipSetNames()) {
    const missing = ANIM_IDS.filter((a) => !hasOwnClip(s, a));
    console.log(s, 'GENERIC:', missing.join(' '));
  }
});
