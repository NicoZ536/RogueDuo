/**
 * Room generation framework.
 *
 *   registerRoomGen(id, gen)   generators keyed by RegionDef.roomGen ('gen_fluesterwald', 'gen_generic', …)
 *   registerArena(id, gen)     boss / seal-warden arenas keyed by BossDef.arena ('arena_waldhueter', …)
 *   generateRoom(req)          resolves generator / arena (with fallbacks) and returns a valid RoomLayout
 *
 * A generator receives a RoomRequest and returns a RoomLayout; structured staging data (exits, enemy spawn
 * points, interactables to spawn, gates, secret walls) travels in a RoomMeta attached to the layout
 * (`roomMeta(layout)`), the important points are mirrored into RoomLayout.tags for cutscene cameras.
 *
 * RoomBuilder drives the shared pipeline: shape → secrets → spawns + exits → staging anchors → enemy spawn
 * points → dressing → finish (validation + repair). Region generators only provide shapes and dressing
 * (see ./regiongen.ts and docs/WORLD_GUIDE.md).
 */
import type { RegionDef } from '../../data/types';
import type { RoomType, SceneId } from '../../shared/ids';
import { Rng } from '../../shared/rng';
import { Tile, type RoomLayout } from '../api';
import { tileBlocksMove } from '../movement';
import { carveLink, type RoomPlan } from './compose';
import { addProp, createLayout, floodFill, type Point } from './grid';
import { Noise } from './noise';
import { clearOfWalls, clampRoomSize, hitsAny, isWalkable, nearestWalkable, pickPoints, walkableArea, type Circle } from './toolkit';
import { cellOf, keyPoints, propRadius, reach, safeGround, sealedPockets, validateRoom, walkMask } from './validate';

export type PuzzleVariant = 'plates' | 'barrier' | 'crystals';
export type ChallengeVariant = 'timed' | 'survive' | 'nohit';

export interface RoomRequest {
  /** RoomLayout.scene (region id). */
  scene: SceneId;
  region: RegionDef | null;
  roomType: RoomType;
  seed: number;
  roomId: number;
  /** Theme to use (RegionDef.themes entry); omitted = the generator picks one from the seed. */
  theme?: string;
  /** Number of exit doors to prepare (0..3). */
  exits: number;
  /** Additionally prepare a hidden exit behind a secret wall (map nodes with `hidden`). */
  secretExit?: boolean;
  /** Story / event staging hint (StoryBeatDef.staging, EventRoomDef.staging). */
  staging?: string;
  /** Arena id (BossDef.arena) for boss / miniboss rooms. */
  arena?: string;
  /** Puzzle / challenge / treasure variant ('plates' | 'barrier' | 'crystals', 'cursed' …); omitted = seeded pick. */
  variant?: string;
  /** Expedition context (theme choice, hazard quota): expedition id ('free' for free runs), layer and layer count. */
  expeditionId?: string;
  layer?: number;
  layers?: number;
  /** Story flags of the campaign that change how the region looks (omitted = none). */
  flags?: ReadonlySet<string>;
  /** Hub only. */
  hubLevels?: Record<string, number>;
}

export interface MetaInteractable {
  def: string;
  x: number;
  y: number;
  /** Role within the room ('chest', 'plate1', 'altar', …). */
  tag: string;
  /** Reachable before gates / secret walls open. */
  early: boolean;
}

export interface MetaGate {
  tag: string;
  x: number;
  y: number;
  /** Wall cells that turn into floor when the gate opens. */
  cells: number[];
}

export interface MetaSecret {
  kind: 'alcove' | 'exit';
  /** Centre of the wall plug (where the secret_wall interactable stands). */
  x: number;
  y: number;
  cells: number[];
  /** Centre of the hidden area. */
  inside: Point;
}

export interface RoomMeta {
  exits: Point[];
  secretExit: Point | null;
  enemySpawns: Point[];
  anchors: Record<string, Point>;
  interactables: MetaInteractable[];
  gates: MetaGate[];
  secretWalls: MetaSecret[];
  /** Variant actually built (puzzle / challenge / treasure). */
  variant: string;
  /** Problems the repair pass had to fix or could not fix (empty for a clean room). */
  warnings: string[];
}

export type RoomGen = (req: RoomRequest) => RoomLayout;

const gens = new Map<string, RoomGen>();
const arenas = new Map<string, RoomGen>();
const metas = new WeakMap<RoomLayout, RoomMeta>();

/** Register (or replace) a room generator for RegionDef.roomGen. */
export function registerRoomGen(id: string, gen: RoomGen): void {
  gens.set(id, gen);
}
export function getRoomGen(id: string): RoomGen | undefined {
  return gens.get(id);
}
/** Register (or replace) an arena generator for BossDef.arena. */
export function registerArena(id: string, gen: RoomGen): void {
  arenas.set(id, gen);
}
export function getArena(id: string): RoomGen | undefined {
  return arenas.get(id);
}

export function emptyMeta(): RoomMeta {
  return { exits: [], secretExit: null, enemySpawns: [], anchors: {}, interactables: [], gates: [], secretWalls: [], variant: '', warnings: [] };
}
/** Staging data of a generated layout (an empty meta for layouts built by hand). */
export function roomMeta(l: RoomLayout): RoomMeta {
  let m = metas.get(l);
  if (!m) {
    m = emptyMeta();
    metas.set(l, m);
  }
  return m;
}

export const GENERIC_GEN = 'gen_generic';
export const GENERIC_ARENA = 'arena_generic';

/**
 * Build a room: boss / miniboss rooms use the arena registered for `req.arena` (fallbacks: `arena_<regionId>`,
 * then the generic circular arena), everything else the region's generator (fallback: 'gen_generic').
 */
export function generateRoom(req: RoomRequest): RoomLayout {
  if (req.roomType === 'boss' || req.roomType === 'miniboss') {
    const arena = (req.arena ? arenas.get(req.arena) : undefined) ?? (req.region ? arenas.get(`arena_${req.region.id}`) : undefined) ?? arenas.get(GENERIC_ARENA);
    if (arena) return arena(req);
  }
  const gen = (req.region ? gens.get(req.region.roomGen) : undefined) ?? gens.get(GENERIC_GEN);
  if (!gen) throw new Error('[world] no room generator registered (gen_generic missing)');
  return gen(req);
}

/** Room size range per room type: [wMin, wMax, hMin, hMax]. */
export const ROOM_SIZES: Record<RoomType, readonly [number, number, number, number]> = {
  start: [26, 32, 18, 22],
  combat: [38, 48, 28, 36],
  elite: [40, 50, 30, 38],
  treasure: [28, 36, 20, 26],
  merchant: [28, 34, 20, 24],
  event: [30, 36, 22, 26],
  shrine: [28, 34, 20, 26],
  secret: [24, 28, 18, 20],
  challenge: [38, 46, 28, 34],
  rest: [28, 34, 20, 24],
  puzzle: [34, 40, 26, 30],
  story: [30, 36, 22, 26],
  miniboss: [38, 46, 30, 36],
  boss: [46, 52, 36, 40],
};

const COMBAT_TYPES: readonly RoomType[] = ['combat', 'elite', 'treasure', 'event', 'challenge', 'miniboss', 'boss'];

const r2 = (v: number): number => Math.round(v * 100) / 100;
/** Round placements to centimetres: the layout travels to the partner as JSON once per room. */
export function compact(l: RoomLayout): void {
  for (const p of l.props) {
    p.x = r2(p.x);
    p.y = r2(p.y);
    p.rot = r2(p.rot);
    p.scale = r2(p.scale);
  }
  for (const h of l.hazards) {
    h.x = r2(h.x);
    h.y = r2(h.y);
    h.r = r2(h.r);
    if (h.phase !== undefined) h.phase = r2(h.phase);
  }
  for (const li of l.lights) {
    li.x = r2(li.x);
    li.y = r2(li.y);
  }
}

export class RoomBuilder {
  readonly l: RoomLayout;
  readonly rng: Rng;
  readonly meta: RoomMeta;
  /** Circles later placements must stay out of (spawns, exits, anchors, blocking props). */
  readonly keepOut: Circle[] = [];
  /** Fairness circles for hazards: player spawns, exits, stations (a subset of keepOut). */
  readonly fair: Circle[] = [];
  /** Cells later carving must not touch (secret alcoves and their wall plugs). */
  readonly protect: Uint8Array;
  /** Reach mask of the main area (valid after spawnsAndExits). */
  mask: Uint8Array;
  /** Walkable area in m² (valid after spawnsAndExits). */
  area = 0;
  /** Approach points of sealed pockets, connected to the main area by spawnsAndExits. */
  readonly approaches: Point[] = [];
  /** Composition the room was carved from (null for hand-built shapes such as arenas). */
  plan: RoomPlan | null = null;
  readonly cx: number;
  readonly cy: number;

  constructor(
    readonly req: RoomRequest,
    w: number,
    h: number,
    opts?: { theme?: string; darkness?: number; weather?: string; /** Arenas: take the size as it is (up to 52 × 52). */ exact?: boolean },
  ) {
    const s = opts?.exact ? { w, h } : clampRoomSize(w, h);
    this.rng = new Rng(req.seed ^ 0x51ab3c);
    this.l = createLayout(s.w, s.h, req.scene, req.roomType, { roomId: req.roomId, seed: req.seed, theme: opts?.theme ?? req.theme ?? 'default', fill: Tile.Wall, weather: opts?.weather, darkness: opts?.darkness });
    this.l.spawns = [];
    this.meta = roomMeta(this.l);
    this.protect = new Uint8Array(s.w * s.h);
    this.mask = new Uint8Array(s.w * s.h);
    this.cx = s.w / 2;
    this.cy = s.h / 2;
  }

  /** Seeded size for a room type. */
  static size(req: RoomRequest): { w: number; h: number } {
    const r = ROOM_SIZES[req.roomType] ?? ROOM_SIZES.combat;
    const rng = new Rng(req.seed ^ 0x2f6e2b1);
    return { w: rng.int(r[0], r[1]), h: rng.int(r[2], r[3]) };
  }

  // ── carving that respects protected cells ────────────────────────────────
  private setCell(cx: number, cy: number, tile: number): void {
    const l = this.l;
    if (cx < 1 || cy < 1 || cx >= l.w - 1 || cy >= l.h - 1) return;
    const i = cy * l.w + cx;
    if (!this.protect[i]) l.tiles[i] = tile;
  }
  /** Open a disc of plain floor. */
  pad(x: number, y: number, r: number, tile: number = Tile.Floor): void {
    for (let cy = Math.floor(y - r); cy <= Math.ceil(y + r); cy++) {
      for (let cx = Math.floor(x - r); cx <= Math.ceil(x + r); cx++) {
        const dx = cx + 0.5 - x;
        const dy = cy + 0.5 - y;
        if (dx * dx + dy * dy <= r * r) this.setCell(cx, cy, tile);
      }
    }
  }
  /** Make `b` reachable from `a`: a winding corridor through rock (holes become bridges), else a straight L. */
  connect(a: Point, b: Point, width = 3): void {
    const l = this.l;
    const target = cellOf(l, b);
    if (this.joined(a, target)) return;
    const before = l.tiles.slice();
    carveLink(l, { a, b, width: width + 0.4, bend: this.rng.range(-0.8, 0.8) }, new Noise(this.req.seed | 0));
    for (let i = 0; i < before.length; i++) if (this.protect[i]) l.tiles[i] = before[i];
    if (this.joined(a, target)) return;
    const hw = width / 2;
    this.cut(Math.min(a.x, b.x) - hw, a.y - hw, Math.abs(b.x - a.x) + width, width);
    this.cut(b.x - hw, Math.min(a.y, b.y) - hw, width, Math.abs(b.y - a.y) + width);
  }
  /** Is a cell reachable from `a` over safe ground (props ignored)? */
  private joined(a: Point, target: number): boolean {
    const l = this.l;
    const ground = new Uint8Array(l.tiles.length);
    for (let i = 0; i < ground.length; i++) ground[i] = safeGround(l.tiles[i]) ? 1 : 0;
    return reach(l, ground, a)[target] === 1;
  }
  private cut(x0: number, y0: number, w: number, h: number): void {
    const l = this.l;
    for (let y = Math.floor(y0); y < Math.floor(y0 + h); y++) {
      for (let x = Math.floor(x0); x < Math.floor(x0 + w); x++) {
        if (x < 1 || y < 1 || x >= l.w - 1 || y >= l.h - 1) continue;
        const t = l.tiles[y * l.w + x];
        if (t === Tile.Wall) this.setCell(x, y, Tile.Floor);
        else if (t === Tile.Pit || t === Tile.Void) this.setCell(x, y, Tile.Bridge);
        else if (t === Tile.Lava) this.setCell(x, y, Tile.FloorAlt);
      }
    }
  }

  // ── sealed pockets (secrets, puzzle chambers) ────────────────────────────
  /**
   * 3×3 pocket in the left / right wall, sealed by a 2×3 wall plug. Call after the shape was carved and before
   * spawnsAndExits (which connects the approach cell). Returns the plug cells, the pocket centre and the
   * approach point in front of the plug.
   */
  pocket(side: 'left' | 'right', yFrac = 0.5): { cells: number[]; inside: Point; door: Point; plug: Point } {
    const l = this.l;
    const ym = Math.max(11, Math.min(l.h - 10, Math.floor(l.h * yFrac) + this.rng.int(-2, 1)));
    const left = side === 'left';
    const col = (k: number): number => (left ? 1 + k : l.w - 2 - k); // k = distance from the outer wall
    // solid block: 6 columns × 7 rows
    for (let y = ym - 3; y <= ym + 3; y++) for (let k = 0; k <= 5; k++) l.tiles[y * l.w + col(k)] = Tile.Wall;
    const cells: number[] = [];
    for (let y = ym - 1; y <= ym + 1; y++) {
      for (let k = 0; k <= 2; k++) l.tiles[y * l.w + col(k)] = Tile.Floor; // pocket 3×3
      for (let k = 3; k <= 4; k++) cells.push(y * l.w + col(k)); // plug 2×3
    }
    for (let y = ym - 3; y <= ym + 3; y++) for (let k = 0; k <= 4; k++) this.protect[y * l.w + col(k)] = 1;
    const inside = { x: col(1) + 0.5, y: ym + 0.5 };
    const door = { x: col(5) + 0.5, y: ym + 0.5 };
    // approach cells in front of the plug (connected to the main area by spawnsAndExits)
    for (let y = ym - 1; y <= ym + 1; y++) l.tiles[y * l.w + col(5)] = Tile.Floor;
    this.approaches.push(door);
    this.keepOut.push({ x: door.x, y: door.y, r: 2.2 });
    return { cells, inside, door, plug: { x: (col(3) + col(4)) / 2 + 0.5, y: ym + 0.5 } };
  }

  /**
   * Hidden pocket behind a secret wall. kind 'exit' prepares the hidden exit, 'alcove' a bonus chest.
   * Call after the shape was carved and before spawnsAndExits.
   */
  secret(kind: 'alcove' | 'exit', side: 'left' | 'right'): void {
    const left = side === 'left';
    const p = this.pocket(side);
    this.meta.secretWalls.push({ kind, x: p.plug.x, y: p.plug.y, cells: p.cells, inside: p.inside });
    this.meta.anchors[kind === 'exit' ? 'secret_door' : 'secret_approach'] = p.door;
    if (kind === 'exit') this.meta.secretExit = p.inside;
    else this.meta.interactables.push({ def: 'chest', x: p.inside.x, y: p.inside.y, tag: 'secret_chest', early: false });
    this.meta.interactables.push({ def: 'secret_wall', x: p.door.x + (left ? -0.45 : 0.45), y: p.door.y, tag: `secret_wall${this.meta.secretWalls.length - 1}`, early: true });
  }

  /**
   * Chamber closed by a barrier gate (puzzle rooms): a pocket whose plug is registered as gate `tag`.
   * Returns the pocket centre (place the lever / reward there with `interact(…, early = false)`).
   */
  chamber(tag: string, side: 'left' | 'right'): Point {
    const p = this.pocket(side);
    this.meta.gates.push({ tag, x: p.plug.x, y: p.plug.y, cells: p.cells });
    this.meta.anchors[`${tag}_door`] = p.door;
    this.meta.interactables.push({ def: 'gate', x: p.plug.x, y: p.plug.y, tag, early: false });
    return p.inside;
  }

  /**
   * Seal the exits behind a gate: the north strip (rows 1–4) becomes a corridor joining all door alcoves, rows 5–6
   * a solid wall with a 3-cell gate in the middle. Call after spawnsAndExits; gates open through the scene.
   */
  northGate(tag = 'gate'): Point {
    const l = this.l;
    const gx = Math.floor(this.cx);
    // corridor behind the gate, just wide enough for the doors and the reward chest
    let xa = gx - 3;
    let xb = gx + Math.round(l.w * 0.15) + 2;
    for (const e of this.meta.exits) {
      xa = Math.min(xa, Math.floor(e.x) - 2);
      xb = Math.max(xb, Math.floor(e.x) + 2);
    }
    for (let y = 1; y <= 4; y++) {
      for (let x = 1; x < l.w - 1; x++) if (!this.protect[y * l.w + x]) l.tiles[y * l.w + x] = x >= xa && x <= xb ? Tile.Floor : Tile.Wall;
    }
    const cells: number[] = [];
    for (let y = 5; y <= 6; y++) {
      for (let x = 0; x < l.w; x++) {
        l.tiles[y * l.w + x] = Tile.Wall;
        this.protect[y * l.w + x] = 1;
        if (x >= gx - 1 && x <= gx + 1) cells.push(y * l.w + x);
      }
    }
    const approach = { x: gx + 0.5, y: 8.5 };
    this.pad(approach.x, approach.y, 2);
    this.connect(approach, l.tags.center);
    this.meta.gates.push({ tag, x: gx + 0.5, y: 6, cells });
    this.meta.anchors[`${tag}_door`] = approach;
    this.meta.interactables.push({ def: 'gate', x: gx + 0.5, y: 6, tag, early: false });
    this.keepOut.push({ x: approach.x, y: approach.y, r: 2.6 });
    this.refreshMask();
    this.area = walkableArea(l);
    return approach;
  }

  // ── spawns & exits ───────────────────────────────────────────────────────
  /**
   * Player spawns at the south end, `req.exits` doors on the north side, everything connected to the main
   * area; unreachable pockets are filled. Sets `mask` and `area`.
   */
  spawnsAndExits(): void {
    const l = this.l;
    const plan = this.plan;
    const main = nearestWalkable(l, this.cx, this.cy, 30) ?? { x: this.cx, y: this.cy };
    if (!plan) this.pad(main.x, main.y, 1.5);
    const sp = plan ? { x: Math.floor(plan.spawn.x) + 0.5, y: Math.floor(plan.spawn.y) + 0.5 } : { x: Math.floor(this.cx) + 0.5, y: l.h - 3.5 };
    this.pad(sp.x, sp.y, 2.4);
    this.connect(sp, main);
    l.spawns = [
      { x: sp.x - 0.9, y: sp.y },
      { x: sp.x + 0.9, y: sp.y },
    ];
    this.keepOut.push({ x: sp.x, y: sp.y, r: 3.4 });
    this.fair.push({ x: sp.x, y: sp.y, r: 3.4 });
    const n = Math.max(0, Math.min(3, this.req.exits | 0));
    const fr = n === 1 ? [0.5] : n === 2 ? [0.3, 0.7] : [0.2, 0.5, 0.8];
    for (let i = 0; i < n; i++) {
      const hint = plan ? plan.exits[i] : undefined;
      const ex = hint ? { x: Math.floor(hint.x) + 0.5, y: Math.floor(hint.y) + 0.5 } : { x: Math.floor(l.w * fr[i]) + 0.5, y: 2.5 };
      // the door stands against solid rock; a 3×3 alcove in front of it
      const row = Math.floor(ex.y);
      for (let y = 1; y < row - 1; y++) for (let x = -2; x <= 2; x++) this.setCell(Math.floor(ex.x) + x, y, Tile.Wall);
      for (let y = row - 1; y <= row + 1; y++) for (let x = -1; x <= 1; x++) this.setCell(Math.floor(ex.x) + x, y, Tile.Floor);
      this.meta.exits.push(ex);
      this.keepOut.push({ x: ex.x, y: ex.y, r: 3 });
      this.fair.push({ x: ex.x, y: ex.y, r: 2 });
    }
    for (const ex of this.meta.exits) this.connect(ex, main);
    for (const a of this.approaches) this.connect(a, main);
    this.refreshMask();
    // fill unreachable pockets (hidden pockets are protected)
    for (let i = 0; i < l.tiles.length; i++) if (!this.mask[i] && !this.protect[i] && !tileBlocksMove(l.tiles[i], false)) l.tiles[i] = Tile.Wall;
    this.area = walkableArea(l);
    l.tags.center = { x: main.x, y: main.y };
  }

  refreshMask(): void {
    this.mask = floodFill(this.l, this.l.spawns[0].x, this.l.spawns[0].y).mask;
  }

  // ── anchors / interactables ──────────────────────────────────────────────
  /** Reserve a staging point near (x, y): snapped to the main area, with a cleared floor pad around it. */
  anchor(tag: string, x: number, y: number, pad = 1.6, tile: number = Tile.Floor): Point {
    const l = this.l;
    let p: Point | null = null;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (cx >= 2 && cy >= 2 && cx < l.w - 2 && cy < l.h - 2 && this.mask[cy * l.w + cx]) p = { x: cx + 0.5, y: cy + 0.5 };
    if (!p) {
      // nearest cell of the main area
      let bd = Infinity;
      for (let yy = 2; yy < l.h - 2; yy++) {
        for (let xx = 2; xx < l.w - 2; xx++) {
          if (!this.mask[yy * l.w + xx]) continue;
          const d = (xx + 0.5 - x) * (xx + 0.5 - x) + (yy + 0.5 - y) * (yy + 0.5 - y);
          if (d < bd) {
            bd = d;
            p = { x: xx + 0.5, y: yy + 0.5 };
          }
        }
      }
    }
    if (!p) p = { x: this.cx, y: this.cy };
    if (pad > 0) {
      this.pad(p.x, p.y, pad, tile);
      this.refreshMask();
    }
    this.meta.anchors[tag] = p;
    this.keepOut.push({ x: p.x, y: p.y, r: pad + 0.4 });
    if (pad > 0) this.fair.push({ x: p.x, y: p.y, r: pad });
    return p;
  }
  /** Declare an interactable the scene should spawn. */
  interact(def: string, tag: string, p: Point, early = true): void {
    this.meta.interactables.push({ def, x: p.x, y: p.y, tag, early });
  }
  /** Anchor + interactable in one call. */
  station(def: string, tag: string, x: number, y: number, pad = 1.8, early = true): Point {
    const p = this.anchor(tag, x, y, pad);
    this.interact(def, tag, p, early);
    return p;
  }

  /** Place a single prop when the spot is free (walkable, clear of walls and keep-out circles). */
  prop(def: string, x: number, y: number, opts?: { rot?: number; scale?: number; force?: boolean }): boolean {
    const l = this.l;
    const r = propRadius(def) * (opts?.scale ?? 1);
    if (!opts?.force) {
      if (!isWalkable(l, Math.floor(x), Math.floor(y))) return false;
      if (r > 0 && (!clearOfWalls(l, x, y, r + 1.1) || hitsAny(this.keepOut, x, y, r + 0.2))) return false;
    }
    addProp(l, def, x, y, { rot: opts?.rot ?? this.rng.range(0, Math.PI * 2), scale: opts?.scale ?? 1, variant: this.rng.int(0, 255) });
    if (r > 0) this.keepOut.push({ x, y, r: r + 1.3 });
    return true;
  }

  /** Enemy spawn points: spread over the main area, ≥ 6 m from the player spawns, off the anchors. */
  enemySpawns(count: number): void {
    const l = this.l;
    const sp = { x: (l.spawns[0].x + l.spawns[1].x) / 2, y: l.spawns[0].y };
    const avoid: Circle[] = [{ x: sp.x, y: sp.y, r: 7.2 }];
    for (const c of this.keepOut) avoid.push({ x: c.x, y: c.y, r: Math.min(c.r, 2) });
    const tiles = [Tile.Floor, Tile.FloorAlt, Tile.Bridge, Tile.Water];
    let pts = pickPoints(l, this.rng, count, { keepOut: avoid, spacing: 3, clearance: 0.9, mask: this.mask, reserve: false, tries: 40, tiles });
    if (pts.length < Math.min(count, 6)) {
      // narrow rooms (paths, islands): accept tighter spots
      const more = pickPoints(l, this.rng, count - pts.length, { keepOut: [avoid[0]], spacing: 1.6, clearance: 0.55, mask: this.mask, reserve: false, tries: 80, tiles });
      pts = pts.concat(more);
    }
    for (const p of pts) {
      this.meta.enemySpawns.push(p);
      this.keepOut.push({ x: p.x, y: p.y, r: 1 });
    }
  }
  wantsEnemies(): boolean {
    return COMBAT_TYPES.includes(this.req.roomType);
  }

  // ── finish ───────────────────────────────────────────────────────────────
  /** Validate, repair (remove blocking props / carve), write tags. Always returns a valid layout. */
  finish(): RoomLayout {
    const l = this.l;
    const meta = this.meta;
    compact(l);
    this.repair();
    meta.exits.forEach((e, i) => (l.tags[`exit${i}`] = { x: e.x, y: e.y }));
    if (meta.secretExit) l.tags.exit_secret = { x: meta.secretExit.x, y: meta.secretExit.y };
    meta.enemySpawns.forEach((e, i) => (l.tags[`enemy${i}`] = { x: e.x, y: e.y }));
    for (const k of Object.keys(meta.anchors)) l.tags[k] = { x: meta.anchors[k].x, y: meta.anchors[k].y };
    for (const it of meta.interactables) if (!l.tags[it.tag]) l.tags[it.tag] = { x: it.x, y: it.y };
    return l;
  }

  private repair(): void {
    const l = this.l;
    const meta = this.meta;
    const open: number[] = [];
    for (const g of meta.gates) for (const c of g.cells) open.push(c);
    for (const s of meta.secretWalls) for (const c of s.cells) open.push(c);
    // 1) props must not block exits
    const exits = meta.secretExit ? meta.exits.concat([meta.secretExit]) : meta.exits;
    for (let i = l.props.length - 1; i >= 0; i--) {
      const p = l.props[i];
      const pr = propRadius(p.def) * p.scale;
      if (pr <= 0) continue;
      for (const e of exits) {
        const min = pr + 1.5;
        if ((p.x - e.x) * (p.x - e.x) + (p.y - e.y) * (p.y - e.y) < min * min) {
          l.props.splice(i, 1);
          break;
        }
      }
    }
    // 2) enemy spawns too close to the players are dropped
    for (let i = meta.enemySpawns.length - 1; i >= 0; i--) {
      const e = meta.enemySpawns[i];
      for (const s of l.spawns) {
        if ((e.x - s.x) * (e.x - s.x) + (e.y - s.y) * (e.y - s.y) < 36.5) {
          meta.enemySpawns.splice(i, 1);
          break;
        }
      }
    }
    // 3) hazards covering a spawn are dropped
    for (let i = l.hazards.length - 1; i >= 0; i--) {
      const hz = l.hazards[i];
      const r = (hz.shape === 'circle' ? hz.r : Math.max(hz.r, hz.h ?? hz.r)) + 1.05;
      for (const s of l.spawns) {
        if ((hz.x - s.x) * (hz.x - s.x) + (hz.y - s.y) * (hz.y - s.y) < r * r) {
          l.hazards.splice(i, 1);
          break;
        }
      }
    }
    // 4) reachability for a 0.45 m circle: clear the cheapest way through blocking props to unreachable points
    for (let pass = 0; pass < 4; pass++) {
      const full = reach(l, walkMask(l, open, true), l.spawns[0]);
      const early = reach(l, walkMask(l), l.spawns[0]);
      let bad = 0;
      const pts = keyPoints(l, meta);
      for (let k = pts.length - 1; k >= 0; k--) {
        const p = pts[k];
        const c = cellOf(l, p);
        if (full[c] && (!p.early || early[c])) continue;
        bad++;
        const removed = this.clearWay(p.early ? null : open, p);
        if (removed > 0) meta.warnings.push(`repair: removed ${removed} props on the way to ${p.name}`);
        else if (pass < 2) continue; // an earlier removal of this pass may already have opened the way
        else if (p.name.startsWith('enemy')) meta.enemySpawns.splice(Number(p.name.slice(5)), 1);
        else if (pass === 3) meta.warnings.push(`unreachable: ${p.name}`);
      }
      if (bad === 0) break;
    }
    // 5) no sealed pockets: open every place that only props cut off from the rest of the room
    for (let pass = 0; pass < 3; pass++) {
      let opened = 0;
      for (const p of sealedPockets(l, open)) opened += this.clearWay(open, p, true);
      if (opened === 0) break;
    }
    const left = validateRoom(l, meta);
    for (const e of left) meta.warnings.push(e);
  }
  /** Remove the props on the way from the spawn to `p` that crosses the fewest of them (`smash`: destructible ones do not count). Returns how many. */
  private clearWay(open: readonly number[] | null, p: Point, smash = false): number {
    const l = this.l;
    const w = l.w;
    const free = walkMask(l, open ?? undefined, smash);
    const n = free.length;
    const ground = new Uint8Array(n);
    for (let i = 0; i < n; i++) ground[i] = safeGround(l.tiles[i]) ? 1 : 0;
    if (open) for (const c of open) ground[c] = 1;
    // 0-1 BFS: cells covered by props cost 1
    const dist = new Int32Array(n).fill(0x7fffffff);
    const prev = new Int32Array(n).fill(-1);
    let cur: number[] = [cellOf(l, l.spawns[0])];
    let next: number[] = [];
    dist[cur[0]] = 0;
    const goal = cellOf(l, p);
    for (let d = 0; cur.length > 0 && dist[goal] > d; d++) {
      for (let q = 0; q < cur.length; q++) {
        const c = cur[q];
        if (dist[c] !== d) continue;
        for (const o of [-1, 1, -w, w]) {
          const m = c + o;
          if (m < 0 || m >= n || !ground[m]) continue;
          const nd = d + (free[m] ? 0 : 1);
          if (nd >= dist[m]) continue;
          dist[m] = nd;
          prev[m] = c;
          (nd === d ? cur : next).push(m);
        }
      }
      cur = next;
      next = [];
    }
    if (dist[goal] === 0x7fffffff) return 0;
    let removed = 0;
    for (let c = goal; c >= 0; c = prev[c]) {
      if (free[c]) continue;
      const cx = (c % w) + 0.5;
      const cy = ((c / w) | 0) + 0.5;
      for (let i = l.props.length - 1; i >= 0; i--) {
        const r = propRadius(l.props[i].def) * l.props[i].scale;
        if (r <= 0) continue;
        const dx = l.props[i].x - cx;
        const dy = l.props[i].y - cy;
        if (dx * dx + dy * dy < (r + 0.71) * (r + 0.71)) {
          l.props.splice(i, 1);
          removed++;
        }
      }
    }
    return removed;
  }
}
