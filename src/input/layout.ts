/**
 * Control layout: default thumb-zone placement, custom positions from settings.controls.layout and mirroring
 * for left-handed players. Pure functions (no DOM) so the mapping can be unit-tested.
 *
 * Stored entries are normalised to the SAFE AREA (0..1 of its width / height, centre of the control) and always
 * describe the right-handed layout; the left-handed mode mirrors x at resolve time. A control without an entry
 * uses the default, which is defined in px from the bottom corner so the cluster keeps its ergonomic size on
 * every phone.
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
/** Smallest diameter a control may shrink to (touch target rule). */
export const MIN_SIZE = 44;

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
 * Ergonomic arc: the large attack button sits under the resting thumb; dash and the three skills lie on a
 * 114 px ring around it (33° apart, ≥ 8 px gaps), ultimate / soul act / potion on a second ring that needs a
 * deliberate reach, the contextual interact button above the cluster.
 */
export const DEFAULT_LAYOUT: Record<ControlId, DefaultSpec> = {
  stick: { side: 'l', dx: 112, dy: 104, size: 112 },
  attack: { side: 'r', dx: 64, dy: 66, size: 88 },
  dash: { side: 'r', dx: 177.7, dy: 58, size: 56 },
  skill1: { side: 'r', dx: 163.7, dy: 121.3, size: 56 },
  skill2: { side: 'r', dx: 117.5, dy: 166.7, size: 56 },
  skill3: { side: 'r', dx: 54.1, dy: 179.6, size: 56 },
  ultimate: { side: 'r', dx: 197.4, dy: 204.1, size: 60 },
  soul: { side: 'r', dx: 246, dy: 112, size: 52 },
  potion: { side: 'r', dx: 246, dy: 50, size: 48 },
  interact: { side: 'r', dx: 56, dy: 250, size: 58 },
};

export function createLayoutMap(): LayoutMap {
  const map = {} as LayoutMap;
  for (const id of CONTROL_IDS) map[id] = { x: 0, y: 0, size: 0 };
  return map;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Shrinks the default cluster a little on very small screens so it never collides with the top HUD. */
export function fitFactor(safe: Rect): number {
  return clamp(Math.min(safe.h / 350, safe.w / 600), 0.75, 1);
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
export function defaultPlacement(id: ControlId, c: ControlSettings, safe: Rect, out: Placement): Placement {
  const d = DEFAULT_LAYOUT[id];
  const k = groupScale(id, c) * fitFactor(safe);
  const right = (d.side === 'r') !== c.leftHanded;
  out.size = Math.max(MIN_SIZE, d.size * k);
  out.x = right ? safe.x + safe.w - d.dx * k : safe.x + d.dx * k;
  out.y = safe.y + safe.h - d.dy * k;
  return out;
}

/** Resolve one control: custom entry if present, default otherwise. The control always stays inside the safe area. */
export function resolvePlacement(id: ControlId, c: ControlSettings, safe: Rect, out: Placement): Placement {
  const entry = sanitizeEntry(c.layout ? c.layout[id] : undefined);
  if (!entry) {
    defaultPlacement(id, c, safe, out);
  } else {
    const nx = c.leftHanded ? 1 - entry.x : entry.x;
    out.size = Math.max(MIN_SIZE, DEFAULT_LAYOUT[id].size * groupScale(id, c) * entry.scale);
    out.x = safe.x + nx * safe.w;
    out.y = safe.y + entry.y * safe.h;
  }
  const half = out.size / 2;
  if (safe.w >= out.size) out.x = clamp(out.x, safe.x + half, safe.x + safe.w - half);
  if (safe.h >= out.size) out.y = clamp(out.y, safe.y + half, safe.y + safe.h - half);
  return out;
}

export function resolveLayout(c: ControlSettings, safe: Rect, out: LayoutMap): LayoutMap {
  for (let i = 0; i < CONTROL_IDS.length; i++) {
    const id = CONTROL_IDS[i] as ControlId;
    resolvePlacement(id, c, safe, out[id]);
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
export function defaultEntry(id: ControlId, c: ControlSettings, safe: Rect): LayoutEntry {
  const p = defaultPlacement(id, c, safe, { x: 0, y: 0, size: 0 });
  return toEntry(p.x, p.y, fitFactor(safe), safe, c.leftHanded);
}
