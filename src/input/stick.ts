/**
 * Virtual joystick math (pure, no DOM): dead zone, analog magnitude, rim clamp and "follow the thumb".
 * Coordinates are CSS pixels in the coordinate space of the touch layer.
 */
export interface StickConfig {
  /** Travel radius in px at which the output reaches full magnitude. */
  radius: number;
  /** Dead zone as a fraction of the radius (0..0.9). */
  deadzone: number;
  /** Floating stick: the base is dragged along when the thumb moves past the rim. */
  follow: boolean;
}

export interface StickState {
  active: boolean;
  pointerId: number;
  /** Base centre. */
  cx: number;
  cy: number;
  /** Knob offset from the base centre, clamped to the radius. */
  kx: number;
  ky: number;
  /** Output: each -1..1, length <= 1 (analog). Screen axes: x right, y down. */
  x: number;
  y: number;
  mag: number;
}

export function createStick(): StickState {
  return { active: false, pointerId: -1, cx: 0, cy: 0, kx: 0, ky: 0, x: 0, y: 0, mag: 0 };
}

/**
 * Map a raw offset to the analog output. Inside the dead zone the output is 0; between dead zone and rim the
 * magnitude is rescaled to 0..1 (so there is no jump at the edge of the dead zone); beyond the rim it is clamped.
 */
export function applyDeadzone(dx: number, dy: number, radius: number, deadzone: number, out: { x: number; y: number; mag: number }): void {
  const len = Math.sqrt(dx * dx + dy * dy);
  const dz = Math.max(0, Math.min(0.9, deadzone));
  const t = radius > 0 ? len / radius : 0;
  if (len < 1e-6 || t <= dz) {
    out.x = 0;
    out.y = 0;
    out.mag = 0;
    return;
  }
  const mag = Math.min(1, (t - dz) / (1 - dz));
  out.x = (dx / len) * mag;
  out.y = (dy / len) * mag;
  out.mag = mag;
}

/** Thumb down at (x, y); the base is placed at (baseX, baseY) (floating: the touch point, fixed: the base). */
export function stickStart(s: StickState, cfg: StickConfig, pointerId: number, baseX: number, baseY: number, x: number, y: number): void {
  s.active = true;
  s.pointerId = pointerId;
  s.cx = baseX;
  s.cy = baseY;
  stickMove(s, cfg, x, y);
}

export function stickMove(s: StickState, cfg: StickConfig, x: number, y: number): void {
  if (!s.active) return;
  let dx = x - s.cx;
  let dy = y - s.cy;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len > cfg.radius && len > 0) {
    const over = len - cfg.radius;
    if (cfg.follow) {
      // drag the base behind the thumb so reversing direction never needs a long way back
      s.cx += (dx / len) * over;
      s.cy += (dy / len) * over;
    }
    dx = (dx / len) * cfg.radius;
    dy = (dy / len) * cfg.radius;
  }
  s.kx = dx;
  s.ky = dy;
  applyDeadzone(dx, dy, cfg.radius, cfg.deadzone, s);
}

/** Release / cancel: the stick is neutral immediately. */
export function stickEnd(s: StickState): void {
  s.active = false;
  s.pointerId = -1;
  s.kx = 0;
  s.ky = 0;
  s.x = 0;
  s.y = 0;
  s.mag = 0;
}

/**
 * Rotate a screen-space stick vector (x right, y down) into world axes for the camera yaw.
 * CameraControl.yaw = 0 means screen-right = world +x and screen-down = world +y (see src/render/api.ts).
 */
export function screenToWorld(sx: number, sy: number, yaw: number, out: { x: number; y: number }): void {
  if (yaw === 0) {
    out.x = sx;
    out.y = sy;
    return;
  }
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  out.x = sx * c + sy * s;
  out.y = -sx * s + sy * c;
}
