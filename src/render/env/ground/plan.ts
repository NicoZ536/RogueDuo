/**
 * Laid floors: a kit that builds architecture instead of wild ground hands the painter a floor plan — one pattern
 * index per tile — and every pattern is laid up to the exact edge of its tiles, with an edging of cut stone where
 * the higher floor ends. Plain data (it travels to the ground worker), build-time code, deterministic.
 */
import type { Steps } from '../../core/steps';
import type { GroundStyle } from '../inkGround';
import { layHexSteps } from './basalt';
import { outlines } from './contour';
import { kerbSteps, layDiagonalSteps, laySettsSteps, rimPath, shadeRim } from './masonry';
import { layAshlarSteps, layFlagstonesSteps, slab } from './paving';
import { Rand, blob, cut, stroke, wander } from './strokes';
import type { Ctx } from './strokes';

export interface FloorPattern {
  /** ashlar / crazy = laid stone, cobble = fan-laid setts, plates = riveted metal, grate = bars over a dark duct,
   *  marble = polished diamonds in two tones, inlay = dark marble with a gold band, lawn = combed blades,
   *  hex = heads of basalt columns (basalt.ts); the calm ones (masonry.ts): setts = rows of worn street stones,
   *  diagonal = large polished slabs set on the corner. */
  kind: 'ashlar' | 'crazy' | 'cobble' | 'plates' | 'grate' | 'marble' | 'inlay' | 'lawn' | 'hex' | 'setts' | 'diagonal';
  stone: string;
  stoneLight: string;
  stoneDark: string;
  /** What shows in the joints. */
  bed: string;
  /** Weathering in the joints and stains. */
  stain: string;
  /** Level: where two floors meet, the higher one gets an edging. */
  level: number;
  /** Width of the edging in metres (default 0.3; 0 = none). */
  edging?: number;
  /** Colour of seams and cuts (default: the ink of the style); a softer one keeps a floor behind the figures. */
  ink?: string;
  /** With `smooth`: lies flush with the lower floor around it, so its outline throws no shade. */
  flush?: boolean;
}

export interface GroundPlan {
  /** Pattern index + 1 per tile (0 = leave the ground as it is). */
  cells: Uint8Array;
  floors: readonly FloorPattern[];
  /** Round inlaid seals: rings of cut stone with waves and a crown of rays. */
  seals: readonly { x: number; y: number; r: number; floor: number; metal: string }[];
  /** Loose sand, ash or soot that drifted over the paving: closed in the middle, ragged at the rim. */
  spills?: readonly { x: number; y: number; r: number; color: string; dark: string }[];
  /** Built outlines (contour.ts): slanted, chamfered edges with a kerb instead of the staircase of tiles. */
  smooth?: boolean;
  /** With `smooth`: 1 = a hole or deep water next to the floor; it gets the same outline and a kerb. */
  open?: Uint8Array;
  /** With `smooth`: holes keep the edges of their tiles (the kit lines them tile by tile). */
  squareHoles?: boolean;
  /** With `smooth`: the edges below masonry are slanted too (the kit builds its walls on the same outline). */
  wallEdges?: boolean;
}

const NONE = -1;

export function* layPlanSteps(ctx: Ctx, seed: number, st: GroundStyle, plan: GroundPlan, S: number, W: number, H: number, light: [number, number]): Steps {
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= W || y >= H ? NONE : (plan.cells[y * W + x] as number) - 1);
  if (plan.smooth) {
    yield* laySmooth(ctx, seed, st, plan, at, S, W, H, light);
    yield* finish(ctx, seed, st, plan, S, light);
    return;
  }
  for (let k = 0; k < plan.floors.length; k++) {
    const f = plan.floors[k] as FloorPattern;
    const rng = new Rand(seed * 31 + k * 977 + 5);
    let any = false;
    ctx.save();
    ctx.beginPath();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; ) {
      if (at(x, y) !== k) {
        x++;
        continue;
      }
      let e = x + 1;
      while (e < W && at(e, y) === k) e++;
      ctx.rect(x * S - 0.5, y * S - 0.5, (e - x) * S + 1, S + 1);
      any = true;
      x = e;
    }
    if (!any) {
      ctx.restore();
      continue;
    }
    ctx.clip();
    const near = (x: number, y: number): number => {
      const tx = Math.floor(x);
      const ty = Math.floor(y);
      if (at(tx, ty) === k) return 1;
      for (const [dx, dy] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]] as const) if (at(Math.floor(x + dx), Math.floor(y + dy)) === k) return 1;
      return 0;
    };
    yield* fillFloor(ctx, rng, st, f, S, W, H, near, light);
    ctx.restore();
    yield;
  }
  yield* edges(ctx, new Rand(seed * 57 + 11), st, plan, at, S, W, H, light);
  yield* finish(ctx, seed, st, plan, S, light);
}

/** What lies on top of the laid floors. */
function* finish(ctx: Ctx, seed: number, st: GroundStyle, plan: GroundPlan, S: number, light: [number, number]): Steps {
  for (const s of plan.spills ?? []) yield* spill(ctx, new Rand(seed * 19 + Math.round(s.x * 31 + s.y * 7)), s, S);
  for (const s of plan.seals) yield* seal(ctx, new Rand(seed * 13 + 3), st, plan.floors[s.floor] as FloorPattern, s, S, light);
}

/** Floors with built outlines: from the lowest to the highest, each one laid over the edge of the one below. */
function* laySmooth(ctx: Ctx, seed: number, st: GroundStyle, plan: GroundPlan, at: (x: number, y: number) => number, S: number, W: number, H: number, light: [number, number]): Steps {
  const floorOf = (i: number): FloorPattern | undefined => plan.floors[(plan.cells[i] as number) - 1];
  const order = plan.floors.map((_, k) => k).filter((k) => plan.cells.includes(k + 1)).sort((a, b) => (plan.floors[a] as FloorPattern).level - (plan.floors[b] as FloorPattern).level || a - b);
  let below = -99;
  for (const k of order) {
    const f = plan.floors[k] as FloorPattern;
    const rng = new Rand(seed * 31 + k * 977 + 5);
    // a second floor of the same level is let into the first one along its tiles
    const inlaid = f.level === below;
    const rims = outlines(W, H, inlaid ? (i) => plan.cells[i] === k + 1 : (i) => (floorOf(i)?.level ?? -99) >= f.level, (_, o) => !inlaid && o >= 0 && ((plan.cells[o] as number) > 0 || plan.open?.[o] === 1));
    if (!inlaid && !f.flush && below > -99) shadeRim(ctx, rims, st.ink, S, light);
    ctx.save();
    rimPath(ctx, rims, S);
    ctx.clip('evenodd');
    const near = (x: number, y: number): number => {
      for (const [dx, dy] of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]] as const) if (at(Math.floor(x + dx), Math.floor(y + dy)) === k) return 1;
      return 0;
    };
    yield* fillFloor(ctx, rng, st, f, S, W, H, near, light);
    ctx.restore();
    const cell = (x: number, y: number): 'lower' | 'open' | 'none' => {
      if (x < 0 || y < 0 || x >= W || y >= H) return 'none';
      const i = Math.floor(y) * W + Math.floor(x);
      if (plan.open?.[i]) return 'open';
      const o = floorOf(i);
      return o && o.level < f.level ? 'lower' : 'none';
    };
    if (!inlaid) yield* kerbSteps(ctx, new Rand(seed * 57 + k), st, f, plan.floors[0] as FloorPattern, rims, cell, S, light);
    below = f.level;
    yield;
  }
}

/** One floor inside the current clip: bed, pattern, damp. */
function* fillFloor(ctx: Ctx, rng: Rand, st: GroundStyle, f: FloorPattern, S: number, W: number, H: number, near: (x: number, y: number) => number, light: [number, number]): Steps {
  ctx.fillStyle = f.bed;
  ctx.fillRect(0, 0, W * S, H * S);
  const own: GroundStyle = { ...st, stone: f.stone, stoneLight: f.stoneLight, stoneDark: f.stoneDark, moss: f.stain, mossDark: f.stain, ink: f.ink ?? st.ink };
  if (f.kind === 'setts') yield* laySettsSteps(ctx, rng, own, S, W, H, near, light);
  else if (f.kind === 'diagonal') yield* layDiagonalSteps(ctx, rng, own, S, W, H, near, light);
  else if (f.kind === 'ashlar') yield* layAshlarSteps(ctx, rng, own, S, W, H, near, light);
  else if (f.kind === 'crazy') yield* layFlagstonesSteps(ctx, rng, own, S, W, H, near, light);
  else if (f.kind === 'hex') yield* layHexSteps(ctx, own, f, S, W, H, near, light);
  else if (f.kind === 'cobble') yield* cobbles(ctx, rng, own, f, S, W, H, near, light);
  else if (f.kind === 'plates') yield* plates(ctx, rng, own, f, S, W, H, near);
  else if (f.kind === 'grate') yield* grate(ctx, rng, own, f, S, W, H, near);
  else if (f.kind === 'lawn') yield* lawn(ctx, rng, own, f, S, W, H, near);
  else yield* marble(ctx, rng, own, f, S, W, H, near, f.kind === 'inlay');
  // broad tides of damp: the floor of a flooded place is never one colour
  for (let i = 0; i < W * H * 0.22; i++) {
    const x = rng.r(0, W);
    const y = rng.r(0, H);
    if (near(x, y) > 0) blob(ctx, x * S, y * S, rng.r(0.8, 2.6) * S, rng.n() < 0.62 ? f.stain : f.stoneLight, rng.r(0.1, 0.26));
    if (i % 24 === 23) yield;
  }
}

function* spill(ctx: Ctx, rng: Rand, s: { x: number; y: number; r: number; color: string; dark: string }, S: number): Steps {
  for (let i = 0; i < 90; i++) {
    const a = i * 2.4;
    const d = s.r * 0.86 * Math.sqrt((i + 0.5) / 90);
    blob(ctx, (s.x + Math.cos(a) * d) * S, (s.y + Math.sin(a) * d) * S, s.r * rng.r(0.16, 0.34) * S, s.color, rng.r(0.6, 0.95));
    if (i % 24 === 23) yield;
  }
  // raked and trodden: short dark cuts, single grains beyond the rim
  for (let i = 0; i < s.r * 26; i++) {
    const a = rng.r(0, 6.283);
    const d = s.r * Math.sqrt(rng.n()) * 1.12;
    const x = s.x + Math.cos(a) * d;
    const y = s.y + Math.sin(a) * d;
    const l = i % 3 === 0 ? rng.r(0.12, 0.34) : 0.03;
    cut(ctx, (x - l) * S, y * S, (x + l) * S, (y + rng.r(-0.05, 0.05)) * S, rng.r(-0.03, 0.03) * S, S * 0.022, s.dark, 0.55);
    if (i % 40 === 39) yield;
  }
}

/** Setts in overlapping fans, each one a little cushion with its own light. */
function* cobbles(ctx: Ctx, rng: Rand, st: GroundStyle, f: FloorPattern, S: number, W: number, H: number, near: (x: number, y: number) => number, light: [number, number]): Steps {
  const R = 1.5;
  let n = 0;
  for (let gy = -1; gy < H / (R * 0.5) + 2; gy++) for (let gx = -1; gx < W / R + 1; gx++) {
    const cx = (gx + (((gy % 2) + 2) % 2) * 0.5) * R;
    const cy = gy * R * 0.5;
    for (let ring = 1; ring <= 5; ring++) {
      const r = (ring / 5) * R * 0.52;
      const m = Math.max(3, Math.round((Math.PI * r) / 0.27));
      for (let i = 0; i < m; i++) {
        const a = Math.PI + ((i + 0.5) / m) * Math.PI;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (near(x, y) === 0) continue;
        const w = 0.115 * rng.r(0.85, 1.12) * S;
        const h = 0.085 * rng.r(0.85, 1.12) * S;
        ctx.save();
        ctx.translate(x * S, y * S);
        ctx.rotate(a + Math.PI / 2 + rng.r(-0.12, 0.12));
        ctx.beginPath();
        ctx.ellipse(0, 0, w, h, 0, 0, 6.283);
        const t = rng.n();
        ctx.fillStyle = t < 0.3 ? f.stoneDark : t > 0.8 ? f.stoneLight : f.stone;
        ctx.fill();
        ctx.lineWidth = Math.max(0.9, S * 0.022);
        ctx.strokeStyle = st.ink;
        ctx.globalAlpha = 0.85;
        ctx.stroke();
        ctx.restore();
        ctx.globalAlpha = 1;
        cut(ctx, (x + light[0] * 0.05 - 0.05) * S, (y + light[1] * 0.045 + 0.012) * S, (x + light[0] * 0.05 + 0.05) * S, (y + light[1] * 0.045 - 0.012) * S, -S * 0.014, S * 0.014, f.stoneLight, 0.7);
        if (++n % 40 === 0) yield;
      }
    }
  }
}

/** Bolted plates in running bond: seams, rivets, tread cuts, verdigris runs. */
function* plates(ctx: Ctx, rng: Rand, st: GroundStyle, f: FloorPattern, S: number, W: number, H: number, near: (x: number, y: number) => number): Steps {
  const ph = 1;
  for (let j = 0; j * ph < H; j++) {
    let x = -rng.r(0, 1.6);
    while (x < W) {
      const w = rng.pick([1.4, 1.8, 2.2]);
      const y = j * ph;
      if (near(x + w / 2, y + 0.5) > 0 || near(x + 0.2, y + 0.5) > 0 || near(x + w - 0.2, y + 0.5) > 0) {
        const g = 0.025;
        const t = rng.n();
        ctx.fillStyle = t < 0.3 ? f.stoneDark : t > 0.8 ? f.stoneLight : f.stone;
        ctx.fillRect((x + g) * S, (y + g) * S, (w - g * 2) * S, (ph - g * 2) * S);
        blob(ctx, (x + rng.r(0.2, w - 0.2)) * S, (y + rng.r(0.2, 0.8)) * S, rng.r(0.4, 0.8) * S, f.stain, rng.r(0.2, 0.55));
        // tread: rows of crossed cuts
        for (let ty = y + 0.2; ty < y + 0.85; ty += 0.16) for (let tx = x + 0.2; tx < x + w - 0.15; tx += 0.2) {
          const d = ((Math.round(tx * 5) + Math.round(ty * 6.25)) & 1) === 0 ? 1 : -1;
          cut(ctx, (tx - 0.045) * S, (ty - 0.03 * d) * S, (tx + 0.045) * S, (ty + 0.03 * d) * S, 0, S * 0.012, d > 0 ? f.stoneLight : st.ink, d > 0 ? 0.55 : 0.4);
        }
        ctx.strokeStyle = f.stoneLight;
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = Math.max(1, S * 0.03);
        ctx.beginPath();
        ctx.moveTo((x + g * 2) * S, (y + ph - g * 2) * S);
        ctx.lineTo((x + g * 2) * S, (y + g * 2) * S);
        ctx.lineTo((x + w - g * 2) * S, (y + g * 2) * S);
        ctx.stroke();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = st.ink;
        ctx.lineWidth = Math.max(1, S * 0.028);
        ctx.strokeRect((x + g) * S, (y + g) * S, (w - g * 2) * S, (ph - g * 2) * S);
        ctx.globalAlpha = 1;
        const nr = Math.round(w / 0.36);
        for (let i = 0; i < nr; i++) for (const ry of [0.1, ph - 0.1]) {
          const rx = x + 0.12 + (i / (nr - 1)) * (w - 0.24);
          ctx.beginPath();
          ctx.arc(rx * S, (y + ry) * S, S * 0.032, 0, 6.283);
          ctx.fillStyle = f.stoneLight;
          ctx.fill();
          ctx.lineWidth = Math.max(0.7, S * 0.014);
          ctx.stroke();
        }
        yield;
      }
      x += w;
    }
  }
}

/** Bars over a dark duct. */
function* grate(ctx: Ctx, rng: Rand, st: GroundStyle, f: FloorPattern, S: number, W: number, H: number, near: (x: number, y: number) => number): Steps {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (near(x + 0.5, y + 0.5) === 0) continue;
    ctx.fillStyle = f.bed;
    ctx.fillRect(x * S, y * S, S, S);
    for (let i = 0; i < 6; i++) {
      const bx = (x + (i + 0.5) / 6) * S;
      ctx.fillStyle = rng.n() < 0.25 ? f.stain : f.stone;
      ctx.fillRect(bx - S * 0.042, (y + 0.03) * S, S * 0.084, S * 0.94);
      ctx.fillStyle = f.stoneLight;
      ctx.globalAlpha = 0.75;
      ctx.fillRect(bx - S * 0.042, (y + 0.03) * S, S * 0.022, S * 0.94);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = f.stoneDark;
    for (const k of [0, 0.47, 0.94]) ctx.fillRect(x * S, (y + k) * S, S, S * 0.07);
    ctx.strokeStyle = st.ink;
    ctx.lineWidth = Math.max(0.8, S * 0.02);
    ctx.strokeRect(x * S, y * S, S, S);
    if ((x & 7) === 7) yield;
  }
}

/** Polished slabs set on the diagonal, veined; `band` = dark ground with a thin gold line along the border. */
function* marble(ctx: Ctx, rng: Rand, st: GroundStyle, f: FloorPattern, S: number, W: number, H: number, near: (x: number, y: number) => number, band: boolean): Steps {
  const d = band ? 0.62 : 0.78;
  for (let j = -1; j * d < H + d; j++) for (let i = -1; i * d < W + d; i++) {
    const odd = ((i + j) & 1) !== 0;
    const x = i * d;
    const y = j * d;
    if (near(x, y) === 0 && near(x + d * 0.7, y) === 0 && near(x - d * 0.7, y) === 0 && near(x, y + d * 0.7) === 0 && near(x, y - d * 0.7) === 0) continue;
    if (odd) continue;
    // one big diamond and the small stone between four of them
    for (const [cx, cy, r, dark] of [[x, y, d * 0.98, false], [x + d, y, d * 0.98, true]] as const) {
      ctx.beginPath();
      ctx.moveTo(cx * S, (cy - r) * S);
      ctx.lineTo((cx + r) * S, cy * S);
      ctx.lineTo(cx * S, (cy + r) * S);
      ctx.lineTo((cx - r) * S, cy * S);
      ctx.closePath();
      ctx.fillStyle = dark ? f.stoneDark : rng.n() < 0.3 ? f.stoneLight : f.stone;
      ctx.fill();
      ctx.save();
      ctx.clip();
      for (let v = 0; v < 2; v++) stroke(ctx, wander(rng, (cx + rng.r(-0.5, 0.5) * r) * S, (cy - r * 0.8) * S, rng.r(0.7, 2.4), r * 1.8 * S, 6, 0.5), S * 0.02, S * 0.005, dark ? f.stone : f.stoneDark, 0.55);
      ctx.restore();
      ctx.lineWidth = Math.max(0.9, S * 0.018);
      ctx.strokeStyle = st.ink;
      ctx.globalAlpha = 0.75;
      ctx.stroke();
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = f.stoneLight;
      ctx.beginPath();
      ctx.moveTo((cx - r + 0.04) * S, cy * S);
      ctx.lineTo(cx * S, (cy - r + 0.04) * S);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if ((i & 7) === 7) yield;
  }
}

/** Combed blades: sea grass that lies where the last current left it. */
function* lawn(ctx: Ctx, rng: Rand, st: GroundStyle, f: FloorPattern, S: number, W: number, H: number, near: (x: number, y: number) => number): Steps {
  for (let i = 0; i < W * H * 16; i++) {
    const x = rng.r(0, W);
    const y = rng.r(0, H);
    if (near(x, y) === 0) continue;
    const a = 0.5 + Math.sin(x * 0.5 + y * 0.23) * 0.7 + Math.cos(y * 0.6) * 0.5;
    const len = rng.r(0.22, 0.5);
    const t = rng.n();
    const ex = x + Math.cos(a) * len;
    const ey = y + Math.sin(a) * len;
    cut(ctx, x * S, (y + 0.02) * S, ex * S, (ey + 0.02) * S, len * 0.2 * S, S * 0.026, st.ink, 0.4);
    cut(ctx, x * S, y * S, ex * S, ey * S, len * 0.2 * S, S * 0.022, t < 0.3 ? f.stoneDark : t > 0.82 ? f.stoneLight : f.stone, 0.95);
    if (i % 60 === 59) yield;
  }
}

/** Where two floors of different level meet: cut stone on the upper side, a wet, dark seam on the lower one. */
function* edges(ctx: Ctx, rng: Rand, st: GroundStyle, plan: GroundPlan, at: (x: number, y: number) => number, S: number, W: number, H: number, light: [number, number]): Steps {
  const level = (x: number, y: number): number => {
    const k = at(x, y);
    return k < 0 ? -9 : (plan.floors[k] as FloorPattern).level;
  };
  let n = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = at(x, y);
    if (k < 0) continue;
    const f = plan.floors[k] as FloorPattern;
    const own: GroundStyle = { ...st, stone: f.stoneLight, stoneLight: f.stoneLight, stoneDark: f.stone, moss: f.stain };
    const w = f.edging ?? 0.3;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      if (at(x + dx, y + dy) < 0) continue; // walls and open water have their own edge
      if (level(x + dx, y + dy) >= f.level) continue;
      const cx = x + 0.5 + dx * 0.5;
      const cy = y + 0.5 + dy * 0.5;
      // the drop: shade that falls onto the lower floor
      const g = ctx.createLinearGradient(cx * S, cy * S, (cx + dx * 0.5) * S, (cy + dy * 0.5) * S);
      g.addColorStop(0, st.ink);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = g;
      if (dx !== 0) ctx.fillRect((dx > 0 ? cx : cx - 0.5) * S, y * S, 0.5 * S, S);
      else ctx.fillRect(x * S, (dy > 0 ? cy : cy - 0.5) * S, S, 0.5 * S);
      ctx.globalAlpha = 1;
      if (w > 0) {
        const cutAt = rng.r(0.35, 0.65);
        for (const [a, b] of [[0.01, cutAt - 0.012], [cutAt + 0.012, 0.99]] as const) {
          const p = dx !== 0 ? [cx - dx * w, y + a, cx, y + a, cx, y + b, cx - dx * w, y + b] : [x + a, cy - dy * w, x + b, cy - dy * w, x + b, cy, x + a, cy];
          slab(ctx, rng, p.map((v) => v * S), own, S, rng.n() < 0.2 ? 0.5 : 0, light);
        }
      }
      if (++n % 8 === 0) yield;
    }
  }
}

/** The seal of the drowned house: rings of voussoirs, a band of waves, a crown with eight rays. */
function* seal(ctx: Ctx, rng: Rand, st: GroundStyle, f: FloorPattern, s: { x: number; y: number; r: number; metal: string }, S: number, light: [number, number]): Steps {
  const own: GroundStyle = { ...st, stone: f.stone, stoneLight: f.stoneLight, stoneDark: f.stoneDark, moss: f.stain };
  const cx = s.x * S;
  const cy = s.y * S;
  const R = s.r;
  ctx.fillStyle = f.bed;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.03 * S, 0, 6.283);
  ctx.fill();
  const ring = (r0: number, r1: number, n: number, gone: number, tone: GroundStyle): void => {
    const off = rng.n();
    for (let i = 0; i < n; i++) {
      if (rng.n() < gone) continue;
      const a0 = ((i + off) / n) * 6.283 + 0.024 / r1;
      const a1 = ((i + 1 + off) / n) * 6.283 - 0.024 / r1;
      const p: number[] = [];
      for (let q = 0; q <= 3; q++) p.push(cx + Math.cos(a0 + ((a1 - a0) * q) / 3) * r1 * S, cy + Math.sin(a0 + ((a1 - a0) * q) / 3) * r1 * S);
      for (let q = 3; q >= 0; q--) p.push(cx + Math.cos(a0 + ((a1 - a0) * q) / 3) * r0 * S, cy + Math.sin(a0 + ((a1 - a0) * q) / 3) * r0 * S);
      slab(ctx, rng, p, tone, S, rng.n() < 0.25 ? 0.4 : 0, light);
    }
  };
  ring(R * 0.84, R, Math.round(R * 8), 0.1, own);
  yield;
  ring(R * 0.42, R * 0.6, Math.round(R * 4), 0.04, own);
  yield;
  // waves between the rings: dark stone with a metal inlay that swings around the seal
  ctx.lineCap = 'round';
  for (const [dr, w, c] of [[0, 0.1, st.ink], [0, 0.06, s.metal], [-0.012, 0.018, f.stoneLight]] as const) {
    ctx.beginPath();
    for (let i = 0; i <= 160; i++) {
      const a = (i / 160) * 6.283;
      const r = (R * (0.72 + dr) + Math.sin(a * 14) * R * 0.055) * S;
      if (i === 0) ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      else ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.strokeStyle = c;
    ctx.lineWidth = w * S;
    ctx.stroke();
  }
  // the crown seen from above: a band and eight spikes
  ctx.fillStyle = f.stoneDark;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.4 * S, 0, 6.283);
  ctx.fill();
  ctx.lineWidth = Math.max(1, S * 0.03);
  ctx.strokeStyle = st.ink;
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + 0.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a - 0.2) * R * 0.17 * S, cy + Math.sin(a - 0.2) * R * 0.17 * S);
    ctx.lineTo(cx + Math.cos(a) * R * 0.37 * S, cy + Math.sin(a) * R * 0.37 * S);
    ctx.lineTo(cx + Math.cos(a + 0.2) * R * 0.17 * S, cy + Math.sin(a + 0.2) * R * 0.17 * S);
    ctx.closePath();
    ctx.fillStyle = s.metal;
    ctx.fill();
    ctx.lineWidth = Math.max(0.8, S * 0.014);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.15 * S, 0, 6.283);
  ctx.fillStyle = s.metal;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.09 * S, 0, 6.283);
  ctx.fillStyle = f.stoneDark;
  ctx.fill();
  ctx.stroke();
  stroke(ctx, wander(rng, cx - R * 0.8 * S, cy + R * 0.3 * S, -0.3, R * 1.6 * S, 12, 0.4), S * 0.026, S * 0.008, st.ink, 0.75);
  yield;
}
