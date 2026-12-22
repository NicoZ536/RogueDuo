/**
 * Ground painter of the "Kupferstich" look: draws a room's floor as an inked, hand-tinted plate on a 2D canvas
 * (once per room, at load) and bakes the room's light cookie.
 *
 *   colour canvas  calm earth washes, fitted flagstone paths, the eclipse medallion, roots, grass, leaf litter and
 *                  stippled moss — detail gathers at the edges and in the shade, the fighting space stays quiet
 *   light cookie   RGBA8 data: R = eclipse light reaching the ground (light pools, the ring-shaped dapples every
 *                  gap in a canopy projects during an annular eclipse, contact darkening, cast shadows of tall
 *                  props), G / B = baked glow pools (bioluminescence / warm lanterns), A = wetness
 *
 * The ground shader (ink/glsl.ts, INK_GROUND) adds everything that must stay crisp or move: engraved hatching
 * in the shade, dynamic shadows, the reflected eclipse. Region kits configure the painter through a GroundStyle.
 * Build-time code; deterministic for a layout seed.
 */
import { drainSteps } from '../core/steps';
import type { Steps } from '../core/steps';
import { Tile } from '../../sim/api';
import type { RoomLayout } from '../../sim/api';
import { TileField, isFloor, isMass } from './ground/field';
import { MEDALLION_RADIUS, layAshlarSteps, layFlagstonesSteps, layMedallionSteps } from './ground/paving';
import { layPlanSteps } from './ground/plan';
import type { GroundPlan } from './ground/plan';
import { drawSpecialTilesSteps } from './ground/special';
import { Rand, blob, createCanvas, cut, leaf, stroke, wander } from './ground/strokes';
import type { Canvas2D, Ctx } from './ground/strokes';
import type { PitLook } from './ink/terrain';

export { createCanvas } from './ground/strokes';
export type { Canvas2D } from './ground/strokes';

export interface GroundStyle {
  /** CSS colours. */
  earth: string;
  earthDark: string;
  earthLight: string;
  moss: string;
  mossDark: string;
  stone: string;
  stoneLight: string;
  stoneDark: string;
  root: string;
  leaf: string[];
  waterBed: string;
  ink: string;
  /** Corona colour of the engraved sigil. */
  gold: string;
  /** 0..1 amount of eclipse light away from the pools (clearing ~0.34, grove ~0.16). */
  baseLight: number;
  /** Decoration densities per m². */
  tufts: number;
  leaves: number;
  pebbles: number;
  puddles: number;
  /** Draw the eclipse sigil at the centre tag. */
  sigil: boolean;
  /** Moss coverage 0..1 away from the walls. */
  mossiness: number;
  /** Eclipse dapples (small burning rings of light) along the rim of a light pool, per metre of its radius. */
  dapples: number;
  /** Paving: 'crazy' (default) = irregular fitted flagstones, 'ashlar' = laid courses of slabs (temple halls). */
  paving?: 'crazy' | 'ashlar';
  /** Leaf shadows that fray the rim of every light pool into dappled light (0 / omitted = smooth pools, 1 = dense crown). */
  gobo?: number;
  /** 0..1: share of a light pool's strength that open earth takes; paving always takes all of it (omitted = 1). */
  softEarth?: number;
  /** Deliberate standing water (metres): shallow mirrors placed by the kit in addition to the random `puddles`. */
  wet?: readonly { x: number; y: number; r: number }[];
  /** Architecture instead of wild ground: laid floors per tile (replaces paving and roots), see ground/plan.ts. */
  plan?: GroundPlan;
  /** The plate ends with the tile grid and pits run on at its border: the kit draws what lies beyond the room. */
  island?: boolean;
  /** Bridge planks: two tones and the dark between them (omitted = brown timber). */
  bridge?: readonly [string, string, string];
  /** Holes in the floor as shafts with masonry and a visible bottom (omitted = black). */
  pit?: PitLook;
}

/** What the kit tells the painter about a placed prop (positions in metres, sim coordinates). */
export interface GroundProp {
  x: number;
  y: number;
  /** Contact radius (m) for the dark halo; 0 = none. */
  radius: number;
  /** Height (m) for the cast shadow; 0 = none. */
  height: number;
  /** Width (m) of the cast shadow at its far end. */
  shadowWidth: number;
  /** Roots crawling out of the base. */
  roots: number;
  /** Baked glow: channel 'a' (cool) / 'b' (warm), radius (m), strength 0..1. */
  glow?: { ch: 'a' | 'b'; radius: number; strength: number };
  /** Extra light pool at the prop (portals, shrines). */
  pool?: { radius: number; strength: number };
}

export interface GroundArt {
  color: Canvas2D;
  /** Pixels per metre of the colour canvas. */
  ppm: number;
  light: Uint8Array;
  lightW: number;
  lightH: number;
}

export interface LightPool {
  x: number;
  y: number;
  r: number;
  strength: number;
}

export interface PaintOptions {
  ppm: number;
  lightPpm: number;
  /** Direction the shadows fall (unit, sim plane) and their length per metre of height. */
  shadowDir: [number, number];
  shadowLen: number;
  pools: readonly LightPool[];
  /** Paint only this window of the room (whole metres); the colour canvas has its size. Used for tile changes. */
  region?: { x: number; y: number; w: number; h: number };
  /** Rasterise the recorded strokes at every n-th pause (default 12; 0 = never, for workers). */
  flushEvery?: number;
}

/** True when the medallion fits: walkable ground all around the centre. */
export function medallionFits(layout: RoomLayout, x: number, y: number): boolean {
  for (let a = 0; a < 12; a++) for (const r of [1.5, MEDALLION_RADIUS]) {
    const tx = Math.floor(x + Math.cos((a / 12) * 6.283) * r);
    const ty = Math.floor(y + Math.sin((a / 12) * 6.283) * r);
    const t = tx < 0 || ty < 0 || tx >= layout.w || ty >= layout.h ? Tile.Void : (layout.tiles[ty * layout.w + tx] as number);
    if (t !== Tile.Floor && t !== Tile.FloorAlt) return false;
  }
  return true;
}

/** Paint the room. Returns null when no 2D canvas is available (unit tests) — the kit then uses flat colours. */
export function paintGround(layout: RoomLayout, st: GroundStyle, props: readonly GroundProp[], opts: PaintOptions): GroundArt | null {
  return drainSteps(paintGroundSteps(layout, st, props, opts));
}

/**
 * The painter in resumable pieces: same picture, same random numbers, but it can be stopped after every stone. The
 * canvas lives in main memory (`willReadFrequently`) and the recorded strokes are flushed every few pauses, so the
 * raster work is paid along the way instead of in one lump at the first read.
 */
export function* paintGroundSteps(layout: RoomLayout, st: GroundStyle, props: readonly GroundProp[], opts: PaintOptions): Steps<GroundArt | null> {
  const W = layout.w;
  const H = layout.h;
  const S = opts.ppm;
  const win = opts.region ?? { x: 0, y: 0, w: W, h: H };
  const canvas = createCanvas(Math.round(win.w * S), Math.round(win.h * S));
  const ctx = canvas ? (canvas.getContext('2d', { willReadFrequently: true }) as Ctx | null) : null;
  if (!canvas || !ctx) return null;
  const rng = new Rand(layout.seed * 7919 + 13);
  const tiles = layout.tiles;
  const tileAt = (x: number, y: number): number => {
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    return tx < 0 || ty < 0 || tx >= W || ty >= H ? Tile.Void : (tiles[ty * W + tx] as number);
  };
  const wall = new TileField(tiles, W, H, isMass, 1);
  const edge = new TileField(tiles, W, H, isMass, 3);
  const path = new TileField(tiles, W, H, (t) => t === Tile.FloorAlt, 1, 0);
  const water = new TileField(tiles, W, H, (t) => t === Tile.Water, 1, 0);
  const centre = layout.tags.center ?? { x: W / 2, y: H / 2 };
  const sigil = st.sigil && medallionFits(layout, centre.x, centre.y);
  const onSigil = (x: number, y: number): boolean => sigil && (x - centre.x) ** 2 + (y - centre.y) ** 2 < MEDALLION_RADIUS ** 2;
  const light: [number, number] = [-opts.shadowDir[0], -opts.shadowDir[1]];
  const area = W * H;
  const flushEvery = opts.flushEvery ?? 12;
  let pauses = 0;
  let calls = 0;
  function* pause(every = 1): Steps {
    if (++calls % every !== 0) return;
    if (flushEvery > 0 && ++pauses % flushEvery === 0) ctx!.getImageData(0, 0, 1, 1);
    yield;
  }
  /** `fn` at random places; a pause after every `every` of them. */
  function* scatter(perM2: number, every: number, fn: (x: number, y: number) => void): Steps {
    for (let i = 0; i < area * perM2; i++) {
      fn(rng.r(0, W), rng.r(0, H));
      if (i % every === every - 1) yield* pause();
    }
    yield* pause();
  }
  /** Forward a job of the paving module, flushing at every n-th of its stops. */
  function* forward(job: Steps, every: number): Steps {
    while (!job.next().done) yield* pause(every);
  }

  // ── washes: broad, low contrast; moss and damp earth gather towards the edges ─────────────────────────────
  ctx.fillStyle = st.earth;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(-win.x * S, -win.y * S);
  yield* scatter(0.42, 16, (x, y) => blob(ctx, x * S, y * S, rng.r(1.1, 3.0) * S, rng.n() < 0.5 ? st.earthLight : st.earthDark, rng.r(0.12, 0.3)));
  yield* scatter(1.5, 40, (x, y) => {
    const e = edge.at(x, y);
    if (rng.n() > st.mossiness * 0.5 + e * 1.8) return;
    blob(ctx, x * S, y * S, rng.r(0.5, 1.5) * S, rng.n() < 0.6 ? st.moss : st.mossDark, rng.r(0.22, 0.5));
  });

  // ── water: bed colour, a muddy bank, engraved ripples along the shore ─────────────────────────────────────
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tiles[y * W + x] === Tile.Water) {
    blob(ctx, (x + 0.5) * S, (y + 0.5) * S, 1.9 * S, st.earthDark, 0.6);
    yield* pause(12);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tiles[y * W + x] === Tile.Water) {
    blob(ctx, (x + 0.5) * S, (y + 0.5) * S, 1.2 * S, st.waterBed, 0.95);
    yield* pause(16);
  }

  // ── paving ────────────────────────────────────────────────────────────────────────────────────────────────
  const cover = (x: number, y: number): number => {
    let c = path.at(x, y);
    if (sigil) {
      const d = Math.hypot(x - centre.x, y - centre.y);
      c = Math.max(c, 1.05 - Math.max(0, d - MEDALLION_RADIUS) * 0.62);
    }
    return Math.min(c, 1 - wall.at(x, y) * 1.4 - water.at(x, y) * 1.6);
  };
  if (st.plan) yield* forward(layPlanSteps(ctx, layout.seed, st, st.plan, S, W, H, light), 6);
  else for (let y = 0; y < H; y += 0.5) for (let x = 0; x < W; x += 0.5) {
    const c = cover(x, y);
    if (c > 0.35) blob(ctx, x * S, y * S, 0.8 * S, st.earthDark, 0.34 * Math.min(1, c));
    yield* pause(48);
  }
  // the open earth is engraved too: short burin strokes that follow a slow flow, dark and light
  if (!st.plan) yield* scatter(1.5, 40, (x, y) => {
    if (cover(x, y) > 0.35 || !isFloor(tileAt(x, y))) return;
    const a = 0.25 + Math.sin(x * 0.31 + layout.seed) * 0.5 + Math.cos(y * 0.37) * 0.45;
    const len = rng.r(0.18, 0.55) * S;
    const dark = rng.n() < 0.6;
    for (let k = 0; k < 3; k++) {
      const ox = (x + k * 0.05) * S;
      const oy = (y + k * 0.075) * S;
      cut(ctx, ox, oy, ox + Math.cos(a) * len, oy + Math.sin(a) * len, len * 0.06, S * 0.011, dark ? st.ink : st.earthLight, dark ? 0.24 : 0.42);
    }
  });
  if (!st.plan) yield* forward((st.paving === 'ashlar' ? layAshlarSteps : layFlagstonesSteps)(ctx, rng, st, S, W, H, cover, light, onSigil), 5);
  if (sigil) yield* forward(layMedallionSteps(ctx, rng, st, S, centre.x, centre.y, light), 2);

  yield* forward(drawSpecialTilesSteps(ctx, rng, tiles, W, H, S, st), 1);

  // ── roots crawling out of trees and out of the forest wall ────────────────────────────────────────────────
  const drawRoot = (x: number, y: number, a: number, len: number, w: number): void => {
    const pts = wander(rng, x * S, y * S, a, len * S, 9, 0.38);
    stroke(ctx, pts.map((v, i) => v + (i % 2 === 0 ? -light[0] : -light[1]) * w * S * 0.45), w * S * 1.5, w * S * 0.3, st.ink, 0.35);
    stroke(ctx, pts, w * S * 1.45, w * S * 0.3, st.ink, 0.9);
    stroke(ctx, pts, w * S, w * S * 0.12, st.root, 1);
    stroke(ctx, pts.map((v, i) => v + (i % 2 === 0 ? light[0] : light[1]) * w * S * 0.24), w * S * 0.24, 0.4, st.earthLight, 0.7);
  };
  for (const p of props) for (let i = 0; i < p.roots; i++) {
    const a = (i / p.roots) * Math.PI * 2 + rng.r(-0.4, 0.4);
    drawRoot(p.x + Math.cos(a) * p.radius * 0.6, p.y + Math.sin(a) * p.radius * 0.6, a, rng.r(0.9, 1.8) * (0.6 + p.radius), rng.r(0.07, 0.12));
    yield* pause(4);
  }
  if (!st.plan) yield* scatter(0.12, 16, (x, y) => {
    const e = wall.at(x, y);
    if (e < 0.3 || e > 0.6 || cover(x, y) > 0.3) return;
    const g = wall.grad(x, y);
    drawRoot(x, y, Math.atan2(-g[1], -g[0]) + rng.r(-0.7, 0.7), rng.r(0.8, 2.2), rng.r(0.05, 0.1));
  });

  // ── small life, in groups at the edges: moss stipple, grass, leaf litter, pebbles ─────────────────────────
  const free = (x: number, y: number): boolean => isFloor(tileAt(x, y)) && water.at(x, y) < 0.3;
  yield* scatter(0.55, 10, (x, y) => {
    if (!free(x, y) || rng.n() > edge.at(x, y) * 2.4 + 0.08) return;
    ctx.fillStyle = rng.n() < 0.7 ? st.mossDark : st.moss;
    ctx.globalAlpha = 0.75;
    for (let k = 0; k < 26; k++) {
      const a = rng.r(0, 6.28);
      const d = Math.abs(rng.r(-1, 1) + rng.r(-1, 1)) * 0.34;
      ctx.beginPath();
      ctx.arc((x + Math.cos(a) * d) * S, (y + Math.sin(a) * d) * S, Math.max(0.8, rng.r(0.014, 0.034) * S), 0, 6.283);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
  yield* scatter(st.tufts * 0.3, 24, (x, y) => {
    if (!free(x, y)) return;
    const e = edge.at(x, y);
    if (rng.n() > e * 2.6 + 0.05 || (cover(x, y) > 0.4 && rng.n() < 0.9)) return;
    const n = 4 + Math.floor(rng.n() * 5);
    const c0 = rng.n() < 0.5 ? st.moss : st.mossDark;
    const lean = rng.r(-0.35, 0.35);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n - 0.5;
      const bx = (x + t * 0.3 + rng.r(-0.03, 0.03)) * S;
      const by = (y + rng.r(-0.05, 0.05)) * S;
      const a = -Math.PI / 2 + t * 1.5 + lean;
      const len = rng.r(0.16, 0.34) * S;
      const ex = bx + Math.cos(a) * len;
      const ey = by + Math.sin(a) * len;
      cut(ctx, bx + S * 0.012, by + S * 0.012, ex + S * 0.012, ey + S * 0.012, len * 0.1, S * 0.03, st.ink, 0.65);
      cut(ctx, bx, by, ex, ey, len * 0.1, S * 0.021, k % 3 === 0 ? st.earthLight : c0, 1);
    }
  });
  yield* scatter(st.pebbles * 0.5, 40, (x, y) => {
    if (!free(x, y) || (cover(x, y) > 0.5 && rng.n() < 0.9) || rng.n() > 0.25 + edge.at(x, y) * 2) return;
    const r = rng.r(0.03, 0.09) * S;
    ctx.fillStyle = rng.n() < 0.5 ? st.stone : st.stoneDark;
    ctx.beginPath();
    ctx.ellipse(x * S, y * S, r, r * rng.r(0.6, 0.9), rng.r(0, 3), 0, 6.283);
    ctx.fill();
    ctx.strokeStyle = st.ink;
    ctx.lineWidth = Math.max(0.7, S * 0.016);
    ctx.globalAlpha = 0.75;
    ctx.stroke();
    ctx.globalAlpha = 1;
  });
  // leaves drift together in little heaps
  yield* scatter(st.leaves * 0.16, 16, (x, y) => {
    if (!free(x, y) || rng.n() > 0.18 + edge.at(x, y) * 1.6) return;
    const n = 2 + Math.floor(rng.n() * 7);
    for (let k = 0; k < n; k++) leaf(ctx, (x + rng.r(-0.45, 0.45)) * S, (y + rng.r(-0.35, 0.35)) * S, rng.r(0.1, 0.2) * S, rng.r(0, 6.28), rng.pick(st.leaf), st.ink);
  });

  // ── pits: black, with an inked lip ────────────────────────────────────────────────────────────────────────
  // (floors with built outlines have no pits in the drawing: the plate ends at the outline)
  if (!st.plan?.smooth) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (tiles[y * W + x] !== Tile.Pit) continue;
    ctx.fillStyle = '#07050b';
    ctx.fillRect(x * S - 1, y * S - 1, S + 2, S + 2);
  }

  yield* pause();
  const baked = yield* bakeLight(ctx, layout, st, props, opts, rng, wall, sigil);
  yield* pause();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return { color: canvas, ppm: S, ...baked };
}

/** Light through a crown: the shadows of leafy boughs reach into every pool and fray its rim. */
function leafShadows(c: Ctx, pools: readonly LightPool[], rng: Rand, L: number, amount: number): void {
  c.fillStyle = '#383838';
  c.globalCompositeOperation = 'source-over';
  for (const p of pools) {
    const n = Math.round((3 + p.r * 2.4) * amount);
    let a = rng.r(0, 6.283);
    for (let i = 0; i < n; i++) {
      a += (6.283 / n) * rng.r(0.6, 1.4);
      const reach = Math.min(1.9, p.r * rng.r(0.25, 0.6));
      const turn = rng.r(-0.7, 0.7);
      let x = p.x + Math.cos(a) * p.r * 1.02;
      let y = p.y + Math.sin(a) * p.r * 0.94;
      const steps = Math.max(3, Math.round(reach / 0.17));
      for (let k = 0; k < steps; k++) {
        const dir = a + Math.PI + turn * (k / steps);
        x += Math.cos(dir) * 0.17;
        y += Math.sin(dir) * 0.17;
        const len = 0.24 * (1 - (k / steps) * 0.55);
        c.globalAlpha = 0.9;
        for (const s of [-1, 1]) {
          const la = dir + s * 0.95;
          c.beginPath();
          c.ellipse((x + Math.cos(la) * len * 0.8) * L, (y + Math.sin(la) * len * 0.8) * L, len * L, len * 0.4 * L, la, 0, 6.283);
          c.fill();
        }
      }
    }
  }
  c.globalAlpha = 1;
}

function* bakeLight(ground: Ctx, layout: RoomLayout, st: GroundStyle, props: readonly GroundProp[], opts: PaintOptions, rng: Rand, wall: TileField, sigil: boolean): Steps<{ light: Uint8Array; lightW: number; lightH: number }> {
  const W = layout.w;
  const H = layout.h;
  const L = opts.lightPpm;
  const lw = Math.max(2, Math.round(W * L));
  const lh = Math.max(2, Math.round(H * L));
  const light = new Uint8Array(lw * lh * 4);
  const chan = (): Ctx | null => {
    const c = createCanvas(lw, lh);
    const x = c ? (c.getContext('2d', { willReadFrequently: true }) as Ctx | null) : null;
    if (x) {
      x.fillStyle = '#000';
      x.fillRect(0, 0, lw, lh);
    }
    return x;
  };
  const cr = chan();
  const cg = chan();
  const cb = chan();
  const ca = chan();
  if (!cr || !cg || !cb || !ca) {
    for (let i = 0; i < lw * lh; i++) light[i * 4] = 200;
    return { light, lightW: lw, lightH: lh };
  }
  let calls = 0;
  function* pause(c: Ctx, every = 1): Steps {
    if (++calls % every !== 0) return;
    if (opts.flushEvery !== 0) c.getImageData(0, 0, 1, 1);
    yield;
  }
  const centre = layout.tags.center ?? { x: W / 2, y: H / 2 };
  const grey = (v: number): string => {
    const k = Math.max(0, Math.min(255, Math.round(v * 255)));
    return `rgb(${k},${k},${k})`;
  };
  const add = (c: Ctx, x: number, y: number, r: number, v: number): void => {
    c.globalCompositeOperation = 'lighter';
    blob(c, x * L, y * L, r * L, grey(v), 1);
  };
  const dark = (c: Ctx, x: number, y: number, r: number, v: number): void => {
    c.globalCompositeOperation = 'multiply';
    const g = c.createRadialGradient(x * L, y * L, 0, x * L, y * L, r * L);
    g.addColorStop(0, grey(v));
    g.addColorStop(0.55, grey(v + (1 - v) * 0.35));
    g.addColorStop(1, '#fff');
    c.fillStyle = g;
    c.fillRect((x - r) * L, (y - r) * L, r * 2 * L, r * 2 * L);
  };
  cr.fillStyle = grey(st.baseLight);
  cr.fillRect(0, 0, lw, lh);
  for (const pool of opts.pools) {
    add(cr, pool.x, pool.y, pool.r, pool.strength);
    const sat = pool.r > 3 ? 7 : 2;
    for (let i = 0; i < sat; i++) add(cr, pool.x + rng.r(-1, 1) * pool.r * 0.7, pool.y + rng.r(-1, 1) * pool.r * 0.55, pool.r * rng.r(0.35, 0.6), pool.strength * 0.55);
    yield* pause(cr, 2);
  }
  for (const p of props) if (p.pool) add(cr, p.x, p.y, p.pool.radius, p.pool.strength);
  if (st.gobo) leafShadows(cr, opts.pools, rng, L, st.gobo);
  // eclipse dapples: during an annular eclipse every gap in a canopy projects a small burning ring, not a spot
  cr.globalCompositeOperation = 'lighter';
  const ring = (x: number, y: number, r: number, v: number): void => {
    cr.globalAlpha = v;
    cr.strokeStyle = '#fff';
    cr.lineCap = 'round';
    // a crescent, thick in the middle and running out into two points, all of them open to the same side
    for (const [half, w] of [[1.95, 0.16], [1.5, 0.3], [0.95, 0.46]] as const) {
      cr.lineWidth = r * w * L;
      cr.beginPath();
      cr.arc(x * L, y * L, r * L, 4.1 - half, 4.1 + half);
      cr.stroke();
    }
    cr.globalAlpha = 1;
  };
  // they gather where a pool frays out into the shade; a few stray ones mark gaps deeper in the wood
  // (only on stone: on open earth they would drown in the drawing)
  const mote = (x: number, y: number, r: number): void => {
    const t = layout.tiles[Math.max(0, Math.min(H - 1, Math.floor(y))) * W + Math.max(0, Math.min(W - 1, Math.floor(x)))];
    if (wall.at(x, y) < 0.3 && t === Tile.FloorAlt) ring(x, y, r, rng.r(0.7, 1));
  };
  for (const pool of opts.pools) {
    const n = Math.round(pool.r * st.dapples);
    let a = rng.r(0, 6.28);
    for (let i = 0; i < n; i++) {
      a += rng.r(0.25, 0.9);
      const d = pool.r * rng.r(0.72, 1.12) + rng.r(0, 0.5);
      mote(pool.x + Math.cos(a) * d, pool.y + Math.sin(a) * d * 0.9, rng.r(0.11, 0.25));
    }
    yield* pause(cr, 2);
  }
  for (let i = 0; i < (W * H) / 90; i++) {
    const x = rng.r(1, W - 1);
    const y = rng.r(1, H - 1);
    const n = 1 + Math.floor(rng.n() * 3);
    for (let k = 0; k < n; k++) mote(x + k * rng.r(0.4, 0.7), y + rng.r(-0.4, 0.4), rng.r(0.12, 0.24));
    yield* pause(cr, 8);
  }
  cr.globalAlpha = 1;
  // the forest wall leans over the edge
  for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) {
    const t = x < 0 || y < 0 || x >= W || y >= H ? Tile.Void : (layout.tiles[y * W + x] as number);
    if (isMass(t)) {
      dark(cr, x + 0.5, y + 0.5, 1.9, 0.2);
      yield* pause(cr, 32);
    }
  }
  // contact darkening + cast shadows of the props
  const [sdx, sdy] = opts.shadowDir;
  for (const p of props) {
    if (p.radius > 0) dark(cr, p.x, p.y, p.radius * 2.0, 0.2);
    if (p.height > 0.4) {
      const len = Math.min(5.5, p.height * opts.shadowLen);
      const steps = Math.max(3, Math.ceil(len / Math.max(0.3, p.radius * 0.5)));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        dark(cr, p.x + sdx * len * t, p.y + sdy * len * t, Math.max(0.35, p.radius * 1.15 + (p.shadowWidth - p.radius) * t), 0.2 + 0.35 * t);
      }
    }
    yield* pause(cr, 4);
  }
  for (const p of props) if (p.glow) add(p.glow.ch === 'a' ? cg : cb, p.x, p.y, p.glow.radius, p.glow.strength);
  yield* pause(cg);
  yield* pause(cb);
  if (sigil) for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    add(cb, centre.x + Math.cos(a) * 1.05, centre.y + Math.sin(a) * 1.05, 0.8, 0.16);
  }
  // water + puddles
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (layout.tiles[y * W + x] === Tile.Water) {
    add(cg, x + 0.5, y + 0.5, 1.6, 0.08);
  } else if (layout.tiles[y * W + x] === Tile.Lava) add(cb, x + 0.5, y + 0.5, 1.7, 0.55);
  for (let i = 0; i < W * H * st.puddles; i++) {
    const x = rng.r(2, W - 2);
    const y = rng.r(2, H - 2);
    const t = layout.tiles[Math.floor(y) * W + Math.floor(x)] as number;
    if (t !== Tile.Floor || wall.at(x, y) > 0.3 || (sigil && Math.hypot(x - centre.x, y - centre.y) < MEDALLION_RADIUS + 0.6)) continue;
    const rad = rng.r(0.4, 0.85);
    for (let k = 0; k < 3; k++) add(ca, x + rng.r(-1, 1) * rad * 0.7, y + rng.r(-1, 1) * rad * 0.4, rad * rng.r(0.6, 1), 0.75);
    blob(ground, x * opts.ppm, y * opts.ppm, rad * 1.6 * opts.ppm, st.waterBed, 0.7);
  }
  for (const p of st.wet ?? []) {
    for (let k = 0; k < 6; k++) add(ca, p.x + rng.r(-1, 1) * p.r * 0.6, p.y + rng.r(-1, 1) * p.r * 0.42, p.r * rng.r(0.6, 0.95), 0.75);
    blob(ground, p.x * opts.ppm, p.y * opts.ppm, p.r * 1.35 * opts.ppm, st.waterBed, 0.3);
  }
  yield* pause(ca);
  yield* pause(cg);
  yield* pause(cb);
  const water = new TileField(layout.tiles, W, H, (t) => t === Tile.Water, 1, 0);
  const soft = st.softEarth ?? 1;
  const paved = soft < 1 ? new TileField(layout.tiles, W, H, (t) => t === Tile.FloorAlt || t === Tile.Bridge, 1, 0) : null;
  // read back in bands: a full plane would be the longest piece of the whole build
  const BAND = 48;
  for (let y0 = 0; y0 < lh; y0 += BAND) {
    const rows = Math.min(BAND, lh - y0);
    const dr = cr.getImageData(0, y0, lw, rows).data;
    const dg = cg.getImageData(0, y0, lw, rows).data;
    const db = cb.getImageData(0, y0, lw, rows).data;
    const da = ca.getImageData(0, y0, lw, rows).data;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < lw; x++) {
        const i = (y * lw + x) * 4;
        const o = ((y0 + y) * lw + x) * 4;
        const lit = dr[i] as number;
        light[o] = paved && lit > 106 ? 106 + (lit - 106) * (soft + (1 - soft) * Math.max(0, Math.min(1, paved.at((x + 0.5) / L, (y0 + y + 0.5) / L) * 2.2 - 0.35))) : lit;
        light[o + 1] = dg[i] as number;
        light[o + 2] = db[i] as number;
        light[o + 3] = Math.max(da[i] as number, Math.min(255, water.at((x + 0.5) / L, (y0 + y + 0.5) / L) * 255));
      }
      if ((y & 7) === 7) yield;
    }
    yield;
  }
  return { light, lightW: lw, lightH: lh };
}
