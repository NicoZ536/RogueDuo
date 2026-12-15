/**
 * Icon glyph library: one hand-authored single-colour SVG glyph per name in ICON_GLYPHS (src/shared/icons.ts),
 * rendered as inline SVG with optional frames (ability octagon, talent circle, item square, small round disc).
 *
 *   iconSvg('flame:fire', { frame: 'ability', size: 48 })   -> '<svg …>…</svg>'  (safe for innerHTML)
 *   iconEl('gem', { frame: 'item', rarity: 'epic' })        -> SVGSVGElement
 *
 * Notes for callers:
 * - Frame 'none' without a tint draws in `currentColor`, so the glyph follows the CSS text colour.
 * - Framed icons carry one gradient whose id is unique per call, so the returned string differs between two calls
 *   with identical arguments. Compare icon ids / options, not markup, when diffing.
 * - Unknown glyph names render 'rune1'; nothing in here throws.
 */
import { ICON_TINTS } from '../../shared/icons';
import { RARITY_COLORS, type Rarity } from '../../shared/ids';
import { desaturate, isHex, mix } from './color';
import { GLYPHS } from './glyphs';
import { parseLayers } from './pathdata';

export type IconFrame = 'none' | 'ability' | 'talent' | 'item' | 'round';

export interface IconOpts {
  /** Rendered width/height in CSS px. Default: 24 (none), 28 (round), 48 (ability/talent/item). */
  size?: number;
  frame?: IconFrame;
  /** Item frame border colour. Default: the rarity named by the tint, else 'common'. */
  rarity?: Rarity;
  /** Key of ICON_TINTS or #hex; overrides the tint given in the id. */
  tint?: string;
  /** Desaturated / locked look. */
  dim?: boolean;
  /** Accessible name (adds role="img" + <title>). Without it the icon is aria-hidden. */
  title?: string;
}

export const FALLBACK_GLYPH = 'rune1';

const INK = '#0b0a10';
const BONE = '#e8dfc8';
const PAPER = '#fff8ea';
const BRONZE = '#8a6a3a';
const GOLD = '#d9b36a';
/** Ground colour of framed icons without a tint (night violet). */
const NEUTRAL = '#7d72a8';
const DIM_GLYPH = '#7f7b8c';

const COLOR_SLOT = '{c}';
const ID_SLOT = '{g}';

const hasOwn = Object.prototype.hasOwnProperty;
const glyphTable: Record<string, string> = GLYPHS;

export function hasIcon(glyph: string): boolean {
  return typeof glyph === 'string' && hasOwn.call(glyphTable, glyph);
}

/** Resolves a tint name (ICON_TINTS key) or #hex to a hex colour; undefined when unknown. */
export function resolveTint(tint: string | undefined): string | undefined {
  if (!tint) return undefined;
  if (hasOwn.call(ICON_TINTS, tint)) return ICON_TINTS[tint];
  return isHex(tint) ? tint.toLowerCase() : undefined;
}

/** Splits an icon id into its (existing) glyph name and resolved tint colour. */
export function parseIconId(id: string): { glyph: string; tint: string | undefined; tintName: string | undefined } {
  const s = typeof id === 'string' ? id : '';
  const colon = s.indexOf(':');
  const name = colon < 0 ? s : s.slice(0, colon);
  const tintName = colon < 0 ? undefined : s.slice(colon + 1);
  return { glyph: hasIcon(name) ? name : FALLBACK_GLYPH, tint: resolveTint(tintName), tintName };
}

// ---------------------------------------------------------------------------------------------------------------
// Glyph bodies (colour-templated, built once per glyph)
// ---------------------------------------------------------------------------------------------------------------

const bodyCache = new Map<string, string>();

function glyphBody(glyph: string): string {
  let body = bodyCache.get(glyph);
  if (body !== undefined) return body;
  const layers = parseLayers(glyphTable[glyph] ?? glyphTable[FALLBACK_GLYPH]!);
  let fills = '';
  let strokes = '';
  for (let i = 0; i < layers.length; i++) {
    const l = layers[i]!;
    if (l.kind === 'fill') {
      fills += `<path d="${l.d}"/>`;
    } else {
      const w = l.width === 2 ? '' : ` stroke-width="${l.width}"`;
      const sharp = l.sharp ? ' stroke-linecap="butt" stroke-linejoin="miter" stroke-miterlimit="2"' : '';
      strokes += `<path${w}${sharp} d="${l.d}"/>`;
    }
  }
  body = '';
  if (fills) body += `<g fill="${COLOR_SLOT}" fill-rule="evenodd">${fills}</g>`;
  if (strokes) {
    body += `<g fill="none" stroke="${COLOR_SLOT}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${strokes}</g>`;
  }
  bodyCache.set(glyph, body);
  return body;
}

function paint(body: string, color: string): string {
  return body.split(COLOR_SLOT).join(color);
}

// ---------------------------------------------------------------------------------------------------------------
// Frames (48×48 design grid)
// ---------------------------------------------------------------------------------------------------------------

interface FrameArt {
  /** Markup behind the glyph; may contain ID_SLOT. */
  back: string;
  glyphColor: string;
  /** Glyph placement: offset + scale of the 24-grid inside the 48-grid. */
  offset: number;
  scale: number;
  shadow: boolean;
}

function stops(list: readonly (readonly [number, string])[]): string {
  let s = '';
  for (let i = 0; i < list.length; i++) s += `<stop offset="${list[i]![0]}" stop-color="${list[i]![1]}"/>`;
  return s;
}

function radial(a: string, b: string, c: string): string {
  return `<defs><radialGradient id="${ID_SLOT}" cx="50%" cy="38%" r="72%">${stops([[0, a], [0.55, b], [1, c]])}</radialGradient></defs>`;
}

function dimBase(base: string): string {
  return mix(desaturate(base, 0.92), '#2a2733', 0.62);
}

function frameAbility(tint: string | undefined, dim: boolean): FrameArt {
  const base = dim ? dimBase(tint ?? NEUTRAL) : tint ?? NEUTRAL;
  const edge = dim ? '#3d3947' : mix(base, BRONZE, 0.5);
  const back =
    radial(mix(base, INK, 0.36), mix(base, INK, 0.66), mix(base, INK, 0.9)) +
    `<path d="M14 1h20l13 13v20L34 47H14L1 34V14z" fill="${edge}"/>` +
    `<path d="M14.9 3.2h18.2l11.7 11.7v18.2L33.1 44.8H14.9L3.2 33.1V14.9z" fill="url(#${ID_SLOT})"/>` +
    `<path d="M15.7 5h16.6L43 15.7v16.6L32.3 43H15.7L5 32.3V15.7z" fill="none" stroke="${mix(base, PAPER, 0.3)}" stroke-opacity=".3"/>`;
  return { back, glyphColor: dim ? DIM_GLYPH : mix(base, PAPER, 0.8), offset: 9, scale: 1.25, shadow: true };
}

function frameTalent(tint: string | undefined, dim: boolean): FrameArt {
  const base = dim ? dimBase(tint ?? NEUTRAL) : tint ?? NEUTRAL;
  const ring = dim ? '#45414f' : mix(base, GOLD, tint ? 0.4 : 0.85);
  const back =
    radial(mix(base, INK, 0.4), mix(base, INK, 0.7), mix(base, INK, 0.92)) +
    `<circle cx="24" cy="24" r="23" fill="${ring}"/>` +
    `<circle cx="24" cy="24" r="20.8" fill="${mix(base, INK, 0.93)}"/>` +
    `<circle cx="24" cy="24" r="19.2" fill="url(#${ID_SLOT})"/>`;
  return { back, glyphColor: dim ? DIM_GLYPH : mix(base, PAPER, 0.8), offset: 10.2, scale: 1.15, shadow: true };
}

function frameItem(tint: string | undefined, rarity: Rarity, dim: boolean): FrameArt {
  const rar = dim ? dimBase(RARITY_COLORS[rarity]) : RARITY_COLORS[rarity];
  const border = dim ? '#45414f' : rar;
  const back =
    `<defs><linearGradient id="${ID_SLOT}" x1="0" y1="0" x2="0" y2="1">${stops([[0, mix(rar, INK, 0.58)], [0.5, mix(rar, INK, 0.8)], [1, mix(rar, INK, 0.92)]])}</linearGradient></defs>` +
    `<rect x="1" y="1" width="46" height="46" rx="8" fill="${border}"/>` +
    `<rect x="3.4" y="3.4" width="41.2" height="41.2" rx="5.8" fill="url(#${ID_SLOT})"/>` +
    `<path d="M5.4 13V9.4a4 4 0 0 1 4-4H13zM42.6 35v3.6a4 4 0 0 1-4 4H35z" fill="${border}" fill-opacity=".55"/>`;
  const glyphColor = dim ? DIM_GLYPH : tint ? mix(tint, PAPER, 0.3) : mix(rar, PAPER, 0.82);
  return { back, glyphColor, offset: 8.4, scale: 1.3, shadow: true };
}

function frameRound(tint: string | undefined, dim: boolean): FrameArt {
  const base = dim ? dimBase(tint ?? NEUTRAL) : tint ?? NEUTRAL;
  const back = `<circle cx="24" cy="24" r="22.6" fill="${mix(base, INK, 0.82)}" stroke="${mix(base, INK, dim ? 0.3 : 0.42)}" stroke-width="1.8"/>`;
  return { back, glyphColor: dim ? DIM_GLYPH : tint ? mix(tint, PAPER, 0.2) : BONE, offset: 10.8, scale: 1.1, shadow: false };
}

// ---------------------------------------------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------------------------------------------

const DEFAULT_SIZE: Record<IconFrame, number> = { none: 24, round: 28, ability: 48, talent: 48, item: 48 };
const FRAMES: readonly IconFrame[] = ['none', 'ability', 'talent', 'item', 'round'];
const RARITY_KEYS: readonly string[] = Object.keys(RARITY_COLORS);

const CACHE_LIMIT = 4000;
/** Markup per (id, opts) key, pre-split at the gradient-id slots. */
const markupCache = new Map<string, string[]>();
let idCounter = 0;

function escapeXml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => (ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : '&#39;'));
}

function build(id: string, o: IconOpts): string {
  const parsed = parseIconId(id);
  const frame: IconFrame = o.frame && FRAMES.includes(o.frame) ? o.frame : 'none';
  const tint = resolveTint(o.tint) ?? parsed.tint;
  const dim = o.dim === true;
  const size = typeof o.size === 'number' && o.size > 0 && Number.isFinite(o.size) ? o.size : DEFAULT_SIZE[frame];
  const title = o.title ? escapeXml(o.title) : '';
  const a11y = title ? ` role="img" aria-label="${title}"` : ' aria-hidden="true"';
  const head =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" class="rd-icon rd-icon--${frame}${dim ? ' rd-icon--dim' : ''}"` +
    ` data-glyph="${parsed.glyph}" focusable="false"${a11y}`;
  const titleEl = title ? `<title>${title}</title>` : '';
  const body = glyphBody(parsed.glyph);

  if (frame === 'none') {
    const color = tint ? (dim ? mix(desaturate(tint, 0.9), INK, 0.35) : tint) : 'currentColor';
    const inner = paint(body, color);
    return `${head} viewBox="0 0 24 24">${titleEl}${dim && !tint ? `<g opacity=".42">${inner}</g>` : inner}</svg>`;
  }

  let art: FrameArt;
  if (frame === 'ability') art = frameAbility(tint, dim);
  else if (frame === 'talent') art = frameTalent(tint, dim);
  else if (frame === 'round') art = frameRound(tint, dim);
  else {
    const named = o.tint && RARITY_KEYS.includes(o.tint) ? o.tint : parsed.tintName;
    const rarity: Rarity = o.rarity && RARITY_KEYS.includes(o.rarity) ? o.rarity : named && RARITY_KEYS.includes(named) ? (named as Rarity) : 'common';
    art = frameItem(tint, rarity, dim);
  }
  const place = `translate(${art.offset} ${art.offset}) scale(${art.scale})`;
  const shadow = art.shadow ? `<g transform="translate(${art.offset} ${art.offset + 1.1}) scale(${art.scale})" opacity=".55">${paint(body, INK)}</g>` : '';
  return `${head} viewBox="0 0 48 48">${titleEl}${art.back}${shadow}<g transform="${place}">${paint(body, art.glyphColor)}</g></svg>`;
}

/**
 * Complete inline `<svg>` markup for an icon id ('<glyph>' or '<glyph>:<tint>').
 * Never throws; unknown glyphs fall back to 'rune1', unknown tints/frames to the defaults.
 */
export function iconSvg(id: string, opts?: IconOpts): string {
  const o = opts ?? {};
  const key = `${id}|${o.size ?? ''}|${o.frame ?? ''}|${o.rarity ?? ''}|${o.tint ?? ''}|${o.dim ? 1 : 0}|${o.title ?? ''}`;
  let parts = markupCache.get(key);
  if (!parts) {
    let markup: string;
    try {
      markup = build(id, o);
    } catch {
      markup = build(FALLBACK_GLYPH, {});
    }
    parts = markup.split(ID_SLOT);
    if (markupCache.size >= CACHE_LIMIT) markupCache.clear();
    markupCache.set(key, parts);
  }
  if (parts.length === 1) return parts[0]!;
  // Unique gradient id per render: hundreds of icons can share a document without id collisions.
  return parts.join('rdi' + (idCounter++).toString(36));
}

let parseHost: HTMLElement | undefined;

/** Same as iconSvg but as a detached SVG element (requires a DOM). */
export function iconEl(id: string, opts?: IconOpts): SVGSVGElement {
  parseHost ??= document.createElement('div');
  parseHost.innerHTML = iconSvg(id, opts);
  const el = parseHost.firstElementChild as SVGSVGElement;
  el.remove();
  return el;
}
