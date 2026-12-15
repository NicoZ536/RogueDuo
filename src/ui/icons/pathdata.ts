/**
 * Glyph data format + path-data analysis.
 *
 * A glyph is one compact string of *layers* separated by `|`, drawn on a 24×24 grid in a single colour:
 *
 *   `M…`        filled layer (fill-rule evenodd — a sub-path inside another one cuts a hole)
 *   `~M…`       stroked layer, width 2, round caps + joins
 *   `~1.6M…`    stroked layer with explicit width
 *   `^M…`       stroked layer, width 2, butt caps + miter joins (chiselled look for runes, blades, bars)
 *   `^2.4M…`    … with explicit width
 *
 * Layers are unioned visually (all share the same colour), so overlapping layers are fine while overlapping
 * sub-paths *within* one filled layer knock each other out.
 */

export const GLYPH_BOX = 24;
export const DEFAULT_STROKE = 2;
/** Thinnest stroke allowed in the set (keeps glyphs readable at 20 px). */
export const MIN_STROKE = 1.5;

export interface GlyphLayer {
  kind: 'fill' | 'stroke';
  /** Stroke layers only: butt caps + miter joins instead of round. */
  sharp: boolean;
  /** Stroke width in grid units (0 for fill layers). */
  width: number;
  d: string;
}

const LAYER_RE = /^([~^])(\d*\.?\d+)?\s*/;

export function parseLayers(data: string): GlyphLayer[] {
  const out: GlyphLayer[] = [];
  const parts = data.split('|');
  for (let i = 0; i < parts.length; i++) {
    const raw = parts[i]!.trim();
    if (!raw) continue;
    const m = LAYER_RE.exec(raw);
    if (m) {
      out.push({ kind: 'stroke', sharp: m[1] === '^', width: m[2] ? Number(m[2]) : DEFAULT_STROKE, d: raw.slice(m[0].length) });
    } else {
      out.push({ kind: 'fill', sharp: false, width: 0, d: raw });
    }
  }
  return out;
}

export interface PathInfo {
  ok: boolean;
  error?: string;
  /** Number of drawing commands. */
  commands: number;
  /** Bounding box of the geometry (curves are flattened; stroke width not included). */
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

const ARG_COUNT: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
const TOKEN_RE = /([MmLlHhVvCcSsQqTtAaZz])|([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)|([\s,]+)/y;

interface Token {
  cmd?: string;
  num?: number;
}

function tokenize(d: string): Token[] | string {
  const tokens: Token[] = [];
  TOKEN_RE.lastIndex = 0;
  let pos = 0;
  while (pos < d.length) {
    TOKEN_RE.lastIndex = pos;
    const m = TOKEN_RE.exec(d);
    if (!m) return `unexpected character '${d[pos]}' at ${pos}`;
    if (m[1]) tokens.push({ cmd: m[1] });
    else if (m[2]) {
      const n = Number(m[2]);
      if (!Number.isFinite(n)) return `bad number '${m[2]}' at ${pos}`;
      tokens.push({ num: n });
    }
    pos = TOKEN_RE.lastIndex;
  }
  return tokens;
}

/** Validates SVG path data and computes its geometric bounding box. Never throws. */
export function analyzePath(d: string): PathInfo {
  const info: PathInfo = { ok: false, commands: 0, minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const tokens = tokenize(d);
  if (typeof tokens === 'string') {
    info.error = tokens;
    return info;
  }
  if (tokens.length === 0 || (tokens[0]!.cmd !== 'M' && tokens[0]!.cmd !== 'm')) {
    info.error = 'path must start with M';
    return info;
  }
  const add = (x: number, y: number): void => {
    if (x < info.minX) info.minX = x;
    if (x > info.maxX) info.maxX = x;
    if (y < info.minY) info.minY = y;
    if (y > info.maxY) info.maxY = y;
  };
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  // Last control point for S/T reflection.
  let cx = 0;
  let cy = 0;
  let prev = '';
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i]!;
    if (!t.cmd) {
      info.error = `number without command at token ${i}`;
      return info;
    }
    const cmd = t.cmd;
    const upper = cmd.toUpperCase();
    const rel = cmd !== upper;
    const n = ARG_COUNT[upper]!;
    i++;
    if (n === 0) {
      x = sx;
      y = sy;
      prev = 'Z';
      info.commands++;
      continue;
    }
    let first = true;
    // A command may be followed by several argument groups (implicit repetition).
    while (first || (i < tokens.length && tokens[i]!.num !== undefined)) {
      const a: number[] = [];
      for (let k = 0; k < n; k++) {
        const tk = tokens[i + k];
        if (!tk || tk.num === undefined) {
          info.error = `command ${cmd} expects ${n} numbers`;
          return info;
        }
        a.push(tk.num);
      }
      i += n;
      info.commands++;
      const ox = rel ? x : 0;
      const oy = rel ? y : 0;
      switch (upper) {
        case 'M': {
          x = a[0]! + ox;
          y = a[1]! + oy;
          if (first) {
            sx = x;
            sy = y;
          }
          add(x, y);
          break;
        }
        case 'L':
        case 'T': {
          x = a[0]! + ox;
          y = a[1]! + oy;
          add(x, y);
          break;
        }
        case 'H': {
          x = a[0]! + ox;
          add(x, y);
          break;
        }
        case 'V': {
          y = a[0]! + oy;
          add(x, y);
          break;
        }
        case 'C': {
          flattenCubic(x, y, a[0]! + ox, a[1]! + oy, a[2]! + ox, a[3]! + oy, a[4]! + ox, a[5]! + oy, add);
          cx = a[2]! + ox;
          cy = a[3]! + oy;
          x = a[4]! + ox;
          y = a[5]! + oy;
          break;
        }
        case 'S': {
          const c1x = prev === 'C' || prev === 'S' ? 2 * x - cx : x;
          const c1y = prev === 'C' || prev === 'S' ? 2 * y - cy : y;
          flattenCubic(x, y, c1x, c1y, a[0]! + ox, a[1]! + oy, a[2]! + ox, a[3]! + oy, add);
          cx = a[0]! + ox;
          cy = a[1]! + oy;
          x = a[2]! + ox;
          y = a[3]! + oy;
          break;
        }
        case 'Q': {
          const qx = a[0]! + ox;
          const qy = a[1]! + oy;
          const ex = a[2]! + ox;
          const ey = a[3]! + oy;
          flattenCubic(x, y, x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), ex + (2 / 3) * (qx - ex), ey + (2 / 3) * (qy - ey), ex, ey, add);
          cx = qx;
          cy = qy;
          x = ex;
          y = ey;
          break;
        }
        case 'A': {
          if ((a[3] !== 0 && a[3] !== 1) || (a[4] !== 0 && a[4] !== 1)) {
            info.error = 'arc flags must be 0 or 1';
            return info;
          }
          const ex = a[5]! + ox;
          const ey = a[6]! + oy;
          flattenArc(x, y, Math.abs(a[0]!), Math.abs(a[1]!), a[2]!, a[3] === 1, a[4] === 1, ex, ey, add);
          x = ex;
          y = ey;
          break;
        }
        default:
          break;
      }
      if (upper === 'M' && first) {
        // Subsequent pairs after M are implicit line-tos; handled by the same branch.
      }
      prev = upper;
      first = false;
    }
  }
  if (info.minX === Infinity) {
    info.error = 'empty path';
    return info;
  }
  info.ok = true;
  return info;
}

const STEPS = 12;

function flattenCubic(
  x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number,
  add: (x: number, y: number) => void,
): void {
  for (let s = 1; s <= STEPS; s++) {
    const t = s / STEPS;
    const u = 1 - t;
    const b0 = u * u * u;
    const b1 = 3 * u * u * t;
    const b2 = 3 * u * t * t;
    const b3 = t * t * t;
    add(b0 * x0 + b1 * x1 + b2 * x2 + b3 * x3, b0 * y0 + b1 * y1 + b2 * y2 + b3 * y3);
  }
}

/** Endpoint → centre parameterisation (SVG 1.1 F.6.5), then sampled. */
function flattenArc(
  x0: number, y0: number, rx: number, ry: number, rotDeg: number, large: boolean, sweep: boolean, x1: number, y1: number,
  add: (x: number, y: number) => void,
): void {
  if (rx === 0 || ry === 0 || (x0 === x1 && y0 === y1)) {
    add(x1, y1);
    return;
  }
  const phi = (rotDeg * Math.PI) / 180;
  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);
  const dx = (x0 - x1) / 2;
  const dy = (y0 - y1) / 2;
  const xp = cosP * dx + sinP * dy;
  const yp = -sinP * dx + cosP * dy;
  const lambda = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
  if (lambda > 1) {
    const s = Math.sqrt(lambda);
    rx *= s;
    ry *= s;
  }
  const num = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp;
  const den = rx * rx * yp * yp + ry * ry * xp * xp;
  let coef = den === 0 ? 0 : Math.sqrt(Math.max(0, num / den));
  if (large === sweep) coef = -coef;
  const cxp = (coef * rx * yp) / ry;
  const cyp = (-coef * ry * xp) / rx;
  const cx = cosP * cxp - sinP * cyp + (x0 + x1) / 2;
  const cy = sinP * cxp + cosP * cyp + (y0 + y1) / 2;
  const a0 = Math.atan2((yp - cyp) / ry, (xp - cxp) / rx);
  let da = Math.atan2((-yp - cyp) / ry, (-xp - cxp) / rx) - a0;
  if (sweep && da < 0) da += 2 * Math.PI;
  else if (!sweep && da > 0) da -= 2 * Math.PI;
  const steps = Math.max(4, Math.ceil(Math.abs(da) / (Math.PI / 16)));
  for (let s = 1; s <= steps; s++) {
    const ang = a0 + (da * s) / steps;
    const ex = rx * Math.cos(ang);
    const ey = ry * Math.sin(ang);
    add(cx + cosP * ex - sinP * ey, cy + sinP * ex + cosP * ey);
  }
}

export interface GlyphInfo {
  ok: boolean;
  errors: string[];
  layers: number;
  /** Bounding box including stroke half-widths. */
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Validates a whole glyph string (all layers) and returns its ink bounding box. */
export function analyzeGlyph(data: string): GlyphInfo {
  const layers = parseLayers(data);
  const g: GlyphInfo = { ok: true, errors: [], layers: layers.length, minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  if (layers.length === 0) {
    g.ok = false;
    g.errors.push('no layers');
    return g;
  }
  for (let i = 0; i < layers.length; i++) {
    const l = layers[i]!;
    const p = analyzePath(l.d);
    if (!p.ok) {
      g.ok = false;
      g.errors.push(`layer ${i}: ${p.error}`);
      continue;
    }
    if (l.kind === 'stroke' && !(l.width >= MIN_STROKE && l.width <= 4)) {
      g.ok = false;
      g.errors.push(`layer ${i}: stroke width ${l.width} outside ${MIN_STROKE}..4`);
    }
    const pad = l.width / 2;
    g.minX = Math.min(g.minX, p.minX - pad);
    g.minY = Math.min(g.minY, p.minY - pad);
    g.maxX = Math.max(g.maxX, p.maxX + pad);
    g.maxY = Math.max(g.maxY, p.maxY + pad);
  }
  return g;
}
