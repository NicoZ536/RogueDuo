/**
 * Region generator kit: a region generator is a list of ThemeLooks (pure data: compositions, clusters,
 * vegetation, lamps, hazards) handed to `makeRegionGen`. The shared pipeline does the rest:
 *
 *   size → plan (./blueprints.ts) → carve (./compose.ts) → sealed pockets → spawns and doors → room-type staging
 *   (./staging.ts) → landmark, vignettes and cover → enemy spawn points → vegetation, lamps, hazards (./dressing.ts)
 *   → validation and repair (./roomgen.ts)
 *
 * A look can add its own touches with `extra`. Regions without a generator of their own use 'gen_generic'
 * (./gen_generic.ts), which picks the looks of ./region_looks.ts or derives one from the registry.
 */
import type { RoomType } from '../../shared/ids';
import { Tile, type RoomLayout } from '../api';
import { FIGHT_BLUEPRINTS, makePlan, type BlueprintId } from './blueprints';
import { carvePlan, wallCells, type Area, type RoomPlan } from './compose';
import {
  applyHazards,
  backdrop,
  comfortablePath,
  edgeField,
  fringe,
  groundPatches,
  paintTrail,
  pickCluster,
  placeCluster,
  placeCover,
  placeGlow,
  placeLamps,
  placePools,
  type BackdropSpec,
  type Cluster,
  type FringeSpec,
  type HazardRule,
} from './dressing';
import { addProp, setTag, type Point } from './grid';
import { RoomBuilder, type RoomGen, type RoomRequest } from './roomgen';
import { preStage, stageRoom, type StageStyle } from './staging';
import { hitsAny, isWalkable, pickPoints, type Circle } from './toolkit';
import { cellOf, keyPoints, propRadius, reach, walkMask } from './validate';

export interface ThemeLook {
  id: string;
  darkness?: number;
  weather?: readonly string[];
  /** Props and lights of the room-type stations. */
  style: StageStyle;
  /** Chance for a hidden bonus alcove in combat-like rooms (default 0.16). */
  secretChance?: number;
  /** Weighted compositions of fighting rooms. */
  shapes: readonly (readonly [BlueprintId, number])[];
  /** Compositions of calm rooms (default: 'grove', built themes 'cloister'). */
  calm?: readonly BlueprintId[];
  /** Built spaces (halls) instead of organic ones. */
  square?: boolean;
  /** Outline displacement in metres (default 1.7). */
  rough?: number;
  /** Lakes, ravines, the abyss between islands (default Pit) and the narrow crossings over them (default Bridge). */
  sea?: number;
  bridge?: number;
  /** Worn path from the entrance to the doors (default true). */
  trail?: boolean;
  /** Share of alternate ground 0..1 (default 0.25). */
  patches?: number;
  pools?: { tile: number; count: readonly [number, number]; size: readonly [number, number]; chance?: number };
  /** Chance per edge cell next to a hole to be brittle (Tile.Cracked). Fighting rooms only. */
  crumble?: number;
  backdrop: BackdropSpec;
  fringe: FringeSpec;
  cover: readonly Cluster[];
  landmarks: readonly Cluster[];
  vignettes: readonly Cluster[];
  /** Lamp prop along the trail and at the doors. */
  lamp?: string;
  lampColor: number;
  /** Small glowing thing near the edges. */
  glow?: string;
  glowColor: number;
  /** Destructible clutter, placed in groups near the edges. */
  breakables: readonly string[];
  /** Destructible that explodes: placed next to fighting lanes. */
  explosive?: { def: string; max: number };
  /** Prop standing on the ruined wall runs of a courtyard. */
  wallProp?: string;
  /** Frame around every door (must not collide: radius 0). */
  doorProp?: string;
  hazards: readonly HazardRule[];
  /** Own composition of a room; null = pick one of `shapes` / `calm`. */
  plan?(b: RoomBuilder, calm: boolean): RoomPlan | null;
  /** Region specific solid pieces, placed after stations and finds, before landmark, cover and enemy spawns. */
  solids?(b: RoomBuilder, calm: boolean): void;
  extra?(b: RoomBuilder, calm: boolean): void;
}

const CALM: readonly RoomType[] = ['start', 'merchant', 'shrine', 'rest', 'secret', 'story', 'event', 'treasure', 'puzzle'];
const SECRET_OK: readonly RoomType[] = ['combat', 'elite', 'event', 'treasure'];
const SPAWN_POINTS: Partial<Record<RoomType, number>> = { combat: 16, elite: 18, treasure: 8, event: 8, challenge: 16, secret: 0 };
/** Room types whose nooks hide a small find (chest, tablet, cage). */
const FIND_ROOMS: readonly RoomType[] = ['combat', 'elite', 'challenge'];

export function isCalm(type: RoomType): boolean {
  return CALM.includes(type);
}

/** Pick and carve the composition of a room (deterministic per seed). */
export function composeRoom(b: RoomBuilder, look: ThemeLook, calm: boolean): void {
  const { l, rng, req } = b;
  const own = look.plan ? look.plan(b, calm) : null;
  if (own) {
    b.plan = own;
    carvePlan(l, own, { seed: req.seed | 0, rough: calm ? Math.min(1.3, look.rough ?? 1.3) : look.rough, protect: b.protect });
    return;
  }
  let id: BlueprintId;
  if (req.roomType === 'puzzle') id = 'duo';
  else if (calm) id = rng.pick(look.calm ?? (look.square ? (['cloister'] as const) : (['grove'] as const)));
  else id = rng.weighted(look.shapes, (s) => s[1])?.[0] ?? FIGHT_BLUEPRINTS[0];
  const plan = makePlan(id, rng, {
    w: l.w,
    h: l.h,
    exits: req.exits,
    sea: look.sea,
    bridge: look.bridge,
    square: look.square || id === 'cloister',
    flatExits: req.roomType === 'puzzle',
  });
  b.plan = plan;
  carvePlan(l, plan, { seed: req.seed | 0, rough: calm ? 1.3 : look.rough, protect: b.protect });
}

/** The shared room pipeline. */
export function buildRoom(req: RoomRequest, look: ThemeLook): RoomLayout {
  const size = RoomBuilder.size(req);
  const b = new RoomBuilder(req, size.w, size.h, { theme: look.id, darkness: look.darkness ?? 0 });
  const calm = isCalm(req.roomType);
  if (look.weather && look.weather.length > 0) b.l.weather = b.rng.pick(look.weather);
  composeRoom(b, look, calm);
  preStage(b, look.style);
  const side = b.rng.chance(0.5) ? 'left' : 'right';
  const barrierSide = b.meta.anchors.barrier_door ? (b.meta.anchors.barrier_door.x < b.cx ? 'left' : 'right') : null;
  const free = barrierSide === null ? side : barrierSide === 'left' ? 'right' : 'left';
  if (req.secretExit) b.secret('exit', free);
  else if (SECRET_OK.includes(req.roomType) && b.rng.chance(look.secretChance ?? 0.16)) b.secret('alcove', free);
  b.spawnsAndExits();
  stageRoom(b, look.style);
  const finds = placeFinds(b);
  if (look.solids) look.solids(b, calm);
  const ground = dressSolids(b, look, calm, finds);
  const n = SPAWN_POINTS[req.roomType] ?? 0;
  if (n > 0) b.enemySpawns(n);
  dressSoft(b, look, calm, ground);
  if (look.extra) look.extra(b, calm);
  if (look.crumble && !calm) crumble(b, look.crumble);
  return b.finish();
}

// ─────────────────────────────────────────────────────────────────────────────
// Dressing
// ─────────────────────────────────────────────────────────────────────────────

/** Dead ends of fighting rooms hold something: a small chest, a tablet or a caged soul ('nook_*' tags). */
function placeFinds(b: RoomBuilder): Set<Area> {
  const used = new Set<Area>();
  if (!b.plan || !FIND_ROOMS.includes(b.req.roomType)) return used;
  let i = 0;
  for (const a of b.plan.areas) {
    if (a.role !== 'nook') continue;
    if (!b.rng.chance(i === 0 ? 0.75 : 0.35)) continue;
    const r = b.rng.next();
    const [def, tag] = r < 0.45 ? ['chest', 'nook_chest'] : r < 0.72 ? ['cage', 'nook_cage'] : ['lore_tablet', 'nook_lore'];
    // a protected pocket may have swallowed the nook: then the anchor snaps far away — leave it out
    const x = Math.max(3, Math.min(b.l.w - 3, a.x));
    const y = Math.max(3, Math.min(b.l.h - 3, a.y));
    if (!b.mask[Math.floor(y) * b.l.w + Math.floor(x)] || hitsAny(b.keepOut, x, y, 1.2)) continue;
    b.station(def, `${tag}${i}`, x, y, 1.2);
    used.add(a);
    i++;
  }
  return used;
}

/** Overlay a wall prop on the ruined wall runs of the plan. */
function dressWalls(b: RoomBuilder, prop: string): void {
  if (!b.plan) return;
  const l = b.l;
  for (const run of b.plan.walls) {
    const dir = Math.atan2(run.b.y - run.a.y, run.b.x - run.a.x);
    let last: Point | null = null;
    for (const c of wallCells(l, run)) {
      if (last && Math.hypot(c.x - last.x, c.y - last.y) < 1.9) continue;
      if (l.tiles[cellOf(l, c)] !== Tile.Wall) continue;
      addProp(l, prop, c.x, c.y, { rot: dir + Math.PI / 2 + b.rng.range(-0.05, 0.05), scale: b.rng.range(0.82, 0.95), variant: b.rng.int(0, 255) });
      last = c;
    }
  }
}

interface Ground {
  paths: number[][];
  pools: Circle[];
}

/** Ground, landmark, vignettes, cover, breakables: everything that shapes the fight. */
function dressSolids(b: RoomBuilder, look: ThemeLook, calm: boolean, finds: Set<Area>): Ground {
  const { l, rng } = b;
  b.refreshMask();
  const edge = edgeField(l);
  // where people walk: from the entrance to every door (or to the closed gate)
  const start = { x: (l.spawns[0].x + l.spawns[1].x) / 2, y: l.spawns[0].y - 0.5 };
  const goals: Point[] = b.meta.gates.length > 0 ? [b.meta.anchors.gate_door ?? l.tags.center] : b.meta.exits;
  const paths = goals.map((g) => comfortablePath(b, edge, start, g)).filter((p) => p.length > 0);

  // ground
  groundPatches(b, look.patches ?? 0.25);
  let pools: Circle[] = [];
  const before = look.pools?.tile === Tile.Lava ? l.tiles.slice() : null;
  if (look.pools && !calm && rng.chance(look.pools.chance ?? 1)) pools = placePools(b, look.pools.tile, rng.int(look.pools.count[0], look.pools.count[1]), look.pools.size);
  if (before && pools.length > 0 && !allReachable(b)) {
    l.tiles.set(before); // a lava pool filled a corridor
    pools = [];
  }
  if (look.trail !== false) for (const p of paths) paintTrail(b, p);
  if (look.wallProp) dressWalls(b, look.wallProp);

  // landmark
  if (!calm && look.landmarks.length > 0) {
    const c = pickCluster(b, look.landmarks) as Cluster;
    const mass = b.plan ? b.plan.masses.find((m) => m.landmark) : undefined;
    let at: Point | null = mass ? { x: mass.x, y: mass.y } : null;
    const court = b.plan ? b.plan.court : undefined;
    if (!at && court && !hitsAny(b.keepOut, court.x, court.y, 1.5) && isWalkable(l, Math.floor(court.x), Math.floor(court.y))) at = { x: court.x, y: court.y };
    // otherwise on open ground, with less and less elbow room
    for (const k of [0.8, 0.5, 0.2]) {
      if (at) break;
      at = pickPoints(l, rng, 1, { keepOut: b.keepOut.map((o) => ({ x: o.x, y: o.y, r: o.r + c.r * k })), clearance: 1 + c.r * k, mask: b.mask, reserve: false, tries: 120 })[0] ?? null;
    }
    if (at) {
      placeCluster(b, c, at.x, at.y, { loose: !!mass });
      setTag(l, 'landmark', at.x, at.y);
      if (!mass) b.keepOut.push({ x: at.x, y: at.y, r: c.r });
    }
  }
  // little scenes off the main path
  if (b.plan && look.vignettes.length > 0) {
    const last = new Set<Cluster>();
    for (const a of b.plan.areas) {
      if (a.role !== 'nook' && a.role !== 'glade') continue;
      if (calm && b.req.roomType === 'puzzle') continue;
      const c = pickCluster(b, look.vignettes.filter((v) => !last.has(v)));
      if (!c || !isWalkable(l, Math.floor(a.x), Math.floor(a.y)) || (a.role === 'glade' && !rng.chance(0.8))) continue;
      if (a.role === 'glade' && hitsAny(b.fair, a.x, a.y, c.r * 0.5)) continue;
      last.add(c);
      placeCluster(b, c, a.x, a.y, { loose: finds.has(a) });
    }
  }
  placeCover(b, edge, look.cover, calm ? 260 : 85, calm ? 2 : 10);
  if (look.breakables.length > 0) breakables(b, edge, look.breakables, calm ? rng.int(1, 2) : rng.int(4, 6));
  if (look.explosive && !calm) {
    const keep = b.keepOut.concat(b.fair.map((c) => ({ x: c.x, y: c.y, r: c.r + 3 })));
    const pts = pickPoints(l, rng, rng.int(Math.min(2, look.explosive.max), look.explosive.max), { keepOut: keep, spacing: 4, clearance: 1.6, mask: b.mask, reserve: false, tries: 20 });
    for (const p of pts) {
      addProp(l, look.explosive.def, p.x, p.y, { rot: rng.range(0, Math.PI * 2), variant: rng.int(0, 255) });
      b.keepOut.push({ x: p.x, y: p.y, r: propRadius(look.explosive.def) + 1.3 });
    }
  }
  return { paths, pools };
}

/** Vegetation, backdrop, light and hazards. */
function dressSoft(b: RoomBuilder, look: ThemeLook, calm: boolean, g: Ground): void {
  const { l, rng } = b;
  const { paths, pools } = g;
  const edge = edgeField(l);
  fringe(b, edge, calm ? { ...look.fringe, max: Math.min(60, look.fringe.max ?? 60) } : look.fringe);
  backdrop(b, look.backdrop);
  if (look.doorProp && b.meta.gates.length === 0) for (const e of b.meta.exits) addProp(l, look.doorProp, e.x, e.y - 0.9, { rot: Math.PI / 2, variant: rng.int(0, 255) });
  placeLamps(b, paths, look.lamp, look.lampColor, calm ? 7 : 9, calm ? 4 : 8);
  placeGlow(b, edge, look.glow, look.glowColor, calm ? 2 : Math.max(3, Math.round(b.area / 150)));
  if (!calm) applyHazards(b, look.hazards, pools);
}

/** Groups of 2–4 smashable things near the edges. */
function breakables(b: RoomBuilder, edge: Uint8Array, defs: readonly string[], groups: number): void {
  const { l, rng } = b;
  let placed = 0;
  for (let t = 0; t < groups * 40 && placed < groups; t++) {
    const x = rng.range(2, l.w - 2);
    const y = rng.range(2, l.h - 2);
    const i = Math.floor(y) * l.w + Math.floor(x);
    if (!b.mask[i] || edge[i] < 1 || edge[i] > 2 || l.tiles[i] === Tile.Bridge || hitsAny(b.keepOut, x, y, 0.5)) continue;
    const n = rng.int(2, 4);
    for (let k = 0; k < n; k++) {
      const px = x + (k === 0 ? 0 : rng.range(-1.1, 1.1));
      const py = y + (k === 0 ? 0 : rng.range(-1.1, 1.1));
      if (!isWalkable(l, Math.floor(px), Math.floor(py))) continue;
      addProp(l, rng.pick(defs), px, py, { rot: rng.range(0, Math.PI * 2), variant: rng.int(0, 255) });
    }
    b.keepOut.push({ x, y, r: 2.4 });
    placed++;
  }
}

/** Can everything that must be reachable from the start be reached (enemy spawn points aside)? */
function allReachable(b: RoomBuilder): boolean {
  const seen = reach(b.l, walkMask(b.l), b.l.spawns[0]);
  for (const p of keyPoints(b.l, b.meta)) if (p.early && !p.name.startsWith('enemy') && !seen[cellOf(b.l, p)]) return false;
  return true;
}

/** Brittle ground along holes — reverted when a collapse could cut the room in two. */
function crumble(b: RoomBuilder, chance: number): void {
  const { l, rng } = b;
  const w = l.w;
  const cells: number[] = [];
  for (let y = 1; y < l.h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (l.tiles[i] !== Tile.Floor || !b.mask[i]) continue;
      if (l.tiles[i - 1] !== Tile.Pit && l.tiles[i + 1] !== Tile.Pit && l.tiles[i - w] !== Tile.Pit && l.tiles[i + w] !== Tile.Pit) continue;
      if (hitsAny(b.fair, x + 0.5, y + 0.5, 1) || !rng.chance(chance)) continue;
      cells.push(i);
    }
  }
  if (cells.length === 0) return;
  for (const c of cells) l.tiles[c] = Tile.Pit;
  const ok = allReachable(b);
  for (const c of cells) l.tiles[c] = ok ? Tile.Cracked : Tile.Floor;
}

/** Build a RoomGen from looks. `pick` chooses the look for a request (default: req.theme, else seeded). */
export function makeRegionGen(looks: readonly ThemeLook[], pick?: (req: RoomRequest, looks: readonly ThemeLook[]) => ThemeLook | undefined): RoomGen {
  return (req) => {
    let look = req.theme ? looks.find((t) => t.id === req.theme) : undefined;
    if (!look && pick) look = pick(req, looks);
    if (!look) look = seededLook(req, looks);
    return buildRoom(req, look);
  };
}
export function seededLook(req: RoomRequest, looks: readonly ThemeLook[]): ThemeLook {
  return looks[(((req.seed >>> 0) ^ (req.roomId * 7919)) >>> 0) % looks.length] as ThemeLook;
}
