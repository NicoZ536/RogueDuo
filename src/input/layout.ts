/**
 * Control layout: default thumb-zone placement, custom positions from settings.controls.layout and mirroring
 * for left-handed players. Pure functions (no DOM) so the mapping can be unit-tested.
 *
 * Stored entries are normalised to the SAFE AREA (0..1 of its width / height, centre of the control) and always
 * describe the right-handed layout; the left-handed mode mirrors x at resolve time. A control without an entry
 * uses the default, which is defined in px (at HUD scale 1) from the bottom corner, so the cluster stays under the
 * thumb on every phone. Sizes and default offsets are multiplied by the global HUD scale (scale.ts).
 */
import type { ControlSettings } from '../save/schema';
import { CONTROL_IDS, type ControlId } from './types';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Resolved position: centre in px (touch-layer coordinates) and diameter. */
export interface Placement {
  x: number;
  y: number;
  size: number;
}

export interface LayoutEntry {
  x: number;
  y: number;
  scale: number;
}

export type LayoutMap = Record<ControlId, Placement>;

export const SCALE_MIN = 0.6;
export const SCALE_MAX = 1.6;
/** Smallest visible diameter of a control. */
export const MIN_SIZE = 34;
/** Smallest touch target: smaller controls get invisible hit slop up to this diameter (input.css). */
export const MIN_TOUCH = 44;

interface DefaultSpec {
  /** Anchor corner of the safe area: bottom-left or bottom-right. */
  side: 'l' | 'r';
  /** Offset of the centre from that corner in px (dx towards the screen centre is positive, dy up is positive). */
  dx: number;
  dy: number;
  /** Diameter in px at scale 1. */
  size: number;
}

/**
 * Ergonomic arc: the attack button sits under the resting thumb; dash and the three skills lie on a 100 px ring
 * around it (34° apart, 10 px gaps). Everything that needs a deliberate reach is kept at the screen edge so the
 * middle of the picture stays free: the ultimate above the skills, potion and soul act in the bottom row. The
 * contextual interact button takes the free spot between skills and picture, where the eyes are.
 */
export const DEFAULT_LAYOUT: Record<ControlId, DefaultSpec> = {
  stick: { side: 'l', dx: 92, dy: 88, size: 100 },
  attack: { side: 'r', dx: 54, dy: 54, size: 70 },
  dash: { side: 'r', dx: 153.8, dy: 47, size: 48 },
  skill1: { side: 'r', dx: 140.6, dy: 104, size: 48 },
  skill2: { side: 'r', dx: 97.8, dy: 143.9, size: 48 },
  skill3: { side: 'r', dx: 40.1, dy: 153, size: 48 },
  ultimate: { side: 'r', dx: 77.8, dy: 204, size: 52 },
  soul: { side: 'r', dx: 256, dy: 42, size: 42 },
  potion: { side: 'r', dx: 206.5, dy: 42, size: 38 },
  interact: { side: 'r', dx: 160, dy: 164, size: 50 },
};

export function createLayoutMap(): LayoutMap {
  const map = {} as LayoutMap;
  for (const id of CONTROL_IDS) map[id] = { x: 0, y: 0, size: 0 };
  return map;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function groupScale(id: ControlId, c: ControlSettings): number {
  const s = id === 'stick' ? c.joystickSize : c.buttonScale;
  return Number.isFinite(s) && s > 0 ? clamp(s, 0.5, 2) : 1;
}

/** Accept only well-formed entries (saves may contain anything after imports / older versions). */
export function sanitizeEntry(e: unknown): LayoutEntry | null {
  if (!e || typeof e !== 'object') return null;
  const o = e as Record<string, unknown>;
  const x = Number(o.x);
  const y = Number(o.y);
  const scale = o.scale === undefined ? 1 : Number(o.scale);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(scale)) return null;
  return { x: clamp(x, 0, 1), y: clamp(y, 0, 1), scale: clamp(scale, SCALE_MIN, SCALE_MAX) };
}

/** Default placement of one control in px (right-handed unless `c.leftHanded`). */
export function defaultPlacement(id: ControlId, c: ControlSettings, safe: Rect, out: Placement, hud = 1): Placement {
  const d = DEFAULT_LAYOUT[id];
  const k = groupScale(id, c) * hud;
  const right = (d.side === 'r') !== c.leftHanded;
  out.size = Math.max(MIN_SIZE, d.size * k);
  out.x = right ? safe.x + safe.w - d.dx * k : safe.x + d.dx * k;
  out.y = safe.y + safe.h - d.dy * k;
  return out;
}

/** Resolve one control: custom entry if present, default otherwise. The control always stays inside the safe area. */
export function resolvePlacement(id: ControlId, c: ControlSettings, safe: Rect, out: Placement, hud = 1): Placement {
  const entry = sanitizeEntry(c.layout ? c.layout[id] : undefined);
  if (!entry) {
    defaultPlacement(id, c, safe, out, hud);
  } else {
    const nx = c.leftHanded ? 1 - entry.x : entry.x;
    out.size = Math.max(MIN_SIZE, DEFAULT_LAYOUT[id].size * groupScale(id, c) * hud * entry.scale);
    out.x = safe.x + nx * safe.w;
    out.y = safe.y + entry.y * safe.h;
  }
  const half = out.size / 2;
  if (safe.w >= out.size) out.x = clamp(out.x, safe.x + half, safe.x + safe.w - half);
  if (safe.h >= out.size) out.y = clamp(out.y, safe.y + half, safe.y + safe.h - half);
  return out;
}

export function resolveLayout(c: ControlSettings, safe: Rect, out: LayoutMap, hud = 1): LayoutMap {
  for (let i = 0; i < CONTROL_IDS.length; i++) {
    const id = CONTROL_IDS[i] as ControlId;
    resolvePlacement(id, c, safe, out[id], hud);
  }
  return out;
}

/** Convert a px centre (as shown on screen, i.e. already mirrored for left-handed players) to a stored entry. */
export function toEntry(px: number, py: number, scale: number, safe: Rect, leftHanded: boolean): LayoutEntry {
  const nx = safe.w > 0 ? clamp((px - safe.x) / safe.w, 0, 1) : 0.5;
  const ny = safe.h > 0 ? clamp((py - safe.y) / safe.h, 0, 1) : 0.5;
  const round = (v: number): number => Math.round(v * 10000) / 10000;
  return { x: round(leftHanded ? 1 - nx : nx), y: round(ny), scale: Math.round(clamp(scale, SCALE_MIN, SCALE_MAX) * 100) / 100 };
}

/** The entry that reproduces the default placement on the given screen (starting point in the layout editor). */
export function defaultEntry(id: ControlId, c: ControlSettings, safe: Rect, hud = 1): LayoutEntry {
  const p = defaultPlacement(id, c, safe, { x: 0, y: 0, size: 0 }, hud);
  return toEntry(p.x, p.y, 1, safe, c.leftHanded);
}
