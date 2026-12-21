/**
 * The ONE size factor of everything on the game screen (HUD, touch controls, coach marks, overlays).
 *
 * It follows the visible viewport — 1.0 on the reference phone (iPhone 15 Pro landscape, 393 px high), smaller
 * inside a browser with visible chrome, a little larger on big phones — and is multiplied by the player's
 * "HUD-Größe". GameScreen publishes it as the CSS custom property `--rd-hud`; stylesheets size with
 * `calc(<px at 393> * var(--u))` where `--u: calc(var(--rd-hud) * 1px)`. The touch layout uses the same number.
 */
import type { ControlSettings } from '../save/schema';

export const HUD_REF_HEIGHT = 393;
/** Below this width a phone is "short and narrow": the width limits the scale instead of the height. */
export const HUD_REF_WIDTH = 760;
export const HUD_SCALE_MIN = 0.72;
export const HUD_SCALE_MAX = 1.15;
/** Range of the user setting. */
export const HUD_USER_MIN = 0.8;
export const HUD_USER_MAX = 1.25;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Scale of a viewport in CSS px (unknown / empty boxes count as the reference phone). */
export function viewportScale(w: number, h: number): number {
  if (!(w > 0) || !(h > 0)) return 1;
  return clamp(Math.min(h / HUD_REF_HEIGHT, w / HUD_REF_WIDTH), HUD_SCALE_MIN, HUD_SCALE_MAX);
}

/** The player's own multiplier (settings.controls.hudScale; missing or broken = 1). */
export function userHudScale(c: Pick<ControlSettings, 'hudScale'>): number {
  const s = c.hudScale;
  return typeof s === 'number' && Number.isFinite(s) && s > 0 ? clamp(s, HUD_USER_MIN, HUD_USER_MAX) : 1;
}

export function hudScale(w: number, h: number, c: Pick<ControlSettings, 'hudScale'>): number {
  return Math.round(viewportScale(w, h) * userHudScale(c) * 1000) / 1000;
}
