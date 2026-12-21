/**
 * Pan / zoom math of the tree canvas. Pure functions — the canvas applies the result as one CSS transform.
 *
 *   screen = world × z + (x, y)
 */

export interface View {
  x: number;
  y: number;
  z: number;
}

export interface Size {
  width: number;
  height: number;
}

/** Parts of the viewport covered by overlays (detail sheet on the right); content is centred in the rest. */
export interface Insets {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export const NO_INSETS: Insets = { left: 0, right: 0, top: 0, bottom: 0 };
export const MAX_ZOOM = 1.6;
/** The default zoom: node frames are 58 px (≥ 56 px), names 12 px; about 2½ tiers fit into 393 px height. */
export const HOME_ZOOM = 0.9;
/** How far the content may be dragged past the viewport edge (lets edge nodes clear the zoom buttons). */
const SLACK = 72;

/** Zoom at which the whole world is visible. */
export function fitZoom(world: Size, viewport: Size, insets: Insets = NO_INSETS): number {
  const w = Math.max(1, viewport.width - insets.left - insets.right);
  const h = Math.max(1, viewport.height - insets.top - insets.bottom);
  if (world.width <= 0 || world.height <= 0) return HOME_ZOOM;
  return Math.min(w / world.width, h / world.height);
}

/** Smallest zoom the user can reach: the whole tree fits the free area; never above the home zoom. */
export function minZoom(world: Size, viewport: Size, insets: Insets = NO_INSETS): number {
  return Math.max(0.1, Math.min(HOME_ZOOM, fitZoom(world, viewport, insets)));
}

export function clampZoom(z: number, world: Size, viewport: Size, insets: Insets = NO_INSETS): number {
  return Math.max(minZoom(world, viewport, insets), Math.min(MAX_ZOOM, z));
}

function clampAxis(pos: number, content: number, lo: number, hi: number): number {
  const avail = hi - lo;
  if (content <= avail) return lo + (avail - content) / 2; // smaller than the free area: keep it centred
  const min = hi - content - SLACK;
  const max = lo + SLACK;
  return Math.max(min, Math.min(max, pos));
}

/** Keep the world reachable: centred when it fits, otherwise limited to a small overscroll. */
export function clampView(v: View, world: Size, viewport: Size, insets: Insets = NO_INSETS): View {
  const z = clampZoom(v.z, world, viewport, insets);
  return {
    z,
    x: clampAxis(v.x, world.width * z, insets.left, viewport.width - insets.right),
    y: clampAxis(v.y, world.height * z, insets.top, viewport.height - insets.bottom),
  };
}

/** Zoom to `z` keeping the world point under the screen point (sx, sy) fixed. */
export function zoomAt(v: View, z: number, sx: number, sy: number, world: Size, viewport: Size, insets: Insets = NO_INSETS): View {
  const nz = clampZoom(z, world, viewport, insets);
  const wx = (sx - v.x) / v.z;
  const wy = (sy - v.y) / v.z;
  return clampView({ z: nz, x: sx - wx * nz, y: sy - wy * nz }, world, viewport, insets);
}

/** View that shows the world point (wx, wy) in the middle of the free area. */
export function centerOn(wx: number, wy: number, z: number, world: Size, viewport: Size, insets: Insets = NO_INSETS): View {
  const cx = insets.left + (viewport.width - insets.left - insets.right) / 2;
  const cy = insets.top + (viewport.height - insets.top - insets.bottom) / 2;
  return clampView({ z, x: cx - wx * z, y: cy - wy * z }, world, viewport, insets);
}

/** View that shows the whole world. */
export function fitView(world: Size, viewport: Size, insets: Insets = NO_INSETS): View {
  return centerOn(world.width / 2, world.height / 2, minZoom(world, viewport, insets), world, viewport, insets);
}

/** Is the world point inside the free area (with a margin in screen px)? */
export function isVisible(v: View, wx: number, wy: number, viewport: Size, insets: Insets = NO_INSETS, margin = 0): boolean {
  const sx = wx * v.z + v.x;
  const sy = wy * v.z + v.y;
  return sx >= insets.left + margin && sx <= viewport.width - insets.right - margin && sy >= insets.top + margin && sy <= viewport.height - insets.bottom - margin;
}

/** Does the world overflow the viewport at this zoom (then the mini-map is useful)? */
export function overflows(v: View, world: Size, viewport: Size): boolean {
  return world.width * v.z > viewport.width + 1 || world.height * v.z > viewport.height + 1;
}

/** World rectangle currently visible (for the mini-map frame). */
export function visibleRect(v: View, world: Size, viewport: Size): { x: number; y: number; w: number; h: number } {
  const x0 = Math.max(0, -v.x / v.z);
  const y0 = Math.max(0, -v.y / v.z);
  const x1 = Math.min(world.width, (viewport.width - v.x) / v.z);
  const y1 = Math.min(world.height, (viewport.height - v.y) / v.z);
  return { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
}
