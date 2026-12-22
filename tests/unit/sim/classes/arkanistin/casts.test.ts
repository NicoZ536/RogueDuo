/** Cast animations of the Feuerball forms: the two big ones wind up heavier than the ordinary throw. */
import { describe, expect, it } from 'vitest';
import { ANIM_IDS } from '../../../../../src/data/types';
import { Slot, cast, lab, target } from './kit';

const animOf = (talents: Record<string, number>): string => {
  const l = lab({ talents, skills: ['ar_feuerball', 'ar_frostnova', 'ar_arkaner_strahl'] });
  target(l.w, 11, 9, 'core_dummy');
  cast(l, Slot.Skill1);
  l.sim.step();
  return ANIM_IDS[l.a.anim]!;
};

describe('Feuerball: cast animation', () => {
  it('meteor is called down, the flame vortex is thrown with both hands, all others keep the light throw', () => {
    expect(animOf({})).toBe('cast1');
    expect(animOf({ arm_fb_meteor: 1 })).toBe('cast_ground');
    expect(animOf({ arm_fb_flammenwirbel: 1 })).toBe('cast2');
  });
});
