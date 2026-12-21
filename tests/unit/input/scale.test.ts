import { describe, expect, it } from 'vitest';
import { HUD_SCALE_MAX, HUD_SCALE_MIN, HUD_USER_MAX, HUD_USER_MIN, hudScale, userHudScale, viewportScale } from '@/input/scale';

describe('global HUD scale', () => {
  it('is 1 on the reference phone and follows the height of the visible viewport', () => {
    expect(viewportScale(852, 393)).toBe(1);
    expect(viewportScale(734, 343)).toBeCloseTo(343 / 393, 5);
    expect(viewportScale(932, 430)).toBeCloseTo(430 / 393, 5);
  });

  it('a narrow viewport is limited by its width', () => {
    expect(viewportScale(600, 393)).toBeCloseTo(600 / 760, 5);
  });

  it('is monotonic and clamped', () => {
    let last = 0;
    for (let h = 200; h <= 1200; h += 10) {
      const s = viewportScale(h * 2.16, h);
      expect(s).toBeGreaterThanOrEqual(last);
      expect(s).toBeGreaterThanOrEqual(HUD_SCALE_MIN);
      expect(s).toBeLessThanOrEqual(HUD_SCALE_MAX);
      last = s;
    }
    expect(viewportScale(300, 150)).toBe(HUD_SCALE_MIN);
    expect(viewportScale(2560, 1440)).toBe(HUD_SCALE_MAX);
  });

  it('unknown boxes count as the reference phone', () => {
    expect(viewportScale(0, 0)).toBe(1);
    expect(viewportScale(NaN, 393)).toBe(1);
  });

  it('multiplies the player setting; saves without it (or with rubbish) keep 1', () => {
    expect(userHudScale({})).toBe(1);
    expect(userHudScale({ hudScale: NaN })).toBe(1);
    expect(userHudScale({ hudScale: 9 })).toBe(HUD_USER_MAX);
    expect(userHudScale({ hudScale: 0.1 })).toBe(HUD_USER_MIN);
    expect(hudScale(852, 393, { hudScale: 1.2 })).toBeCloseTo(1.2, 3);
    expect(hudScale(734, 343, { hudScale: 0.8 })).toBeCloseTo(0.698, 3);
  });
});
