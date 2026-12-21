/**
 * Region generator kit: a region generator is a list of ThemeSpecs (shape + dressing + staging style) handed to
 * `makeRegionGen`. The shared pipeline (`buildRoom`) does everything else: size, secrets, spawns and exits,
 * room-type staging, enemy spawn points, validation and repair.
 *
 * Also registers 'gen_generic', a parametrised fallback that works for any RegionDef (or none): it derives props
 * and hazards from the registry by `PropDef.region` / `RegionDef.hazards`.
 */
import { DB } from '../../data/registry';
import type { RoomType } from '../../shared/ids';
import { Tile, type RoomLayout } from '../api';
import { GENERIC_GEN, RoomBuilder, registerRoomGen, type RoomGen, type RoomRequest } from './roomgen';
import { DEFAULT_STYLE, preStage, stageRoom, type StageStyle } from './staging';
import { carveBlob, carveHall, carveIslands, carvePath, decorateRim, paintPatches, placeHazards, placeLights, scatterByDensity } from './toolkit';
import type { Point } from './grid';

export type ShapeKind = 'blob' | 'hall' | 'path' | 'islands';

export interface ThemeSpec {
  id: string;
  darkness?: number;
  weather?: readonly string[];
  style: StageStyle;
  /** Carve the walkable shape into the wall-filled layout. `calm` = small non-combat room. */
  shape(b: RoomBuilder, calm: boolean): void;
  /** Props, hazards, lights, ground patches. Runs after staging and enemy spawn points. */
  dress(b: RoomBuilder, calm: boolean): void;
  /** Chance for a hidden bonus alcove in combat-like rooms (default 0.12). */
  secretChance?: number;
}

const CALM: readonly RoomType[] = ['start', 'merchant', 'shrine', 'rest', 'secret', 'story', 'event', 'treasure', 'puzzle'];
const SECRET_OK: readonly RoomType[] = ['combat', 'elite', 'event', 'treasure'];
const SPAWN_POINTS: Partial<Record<RoomType, number>> = { combat: 12, elite: 14, treasure: 8, event: 8, challenge: 12, secret: 0 };

export function isCalm(type: RoomType): boolean {
  return CALM.includes(type);
}

/** Shared carving helper for the common shape grammars. */
export function carveShape(b: RoomBuilder, kind: ShapeKind, opts?: { fill?: number; core?: number; chamfer?: number; alcoves?: number; sea?: number; nodes?: number; width?: number }): void {
  const l = b.l;
  const rng = b.rng;
  switch (kind) {
    case 'hall':
      carveHall(l, rng, { margin: 2, chamfer: opts?.chamfer ?? rng.int(0, 3), alcoves: opts?.alcoves ?? 0 });
      break;
    case 'path':
      carvePath(l, rng, { nodes: opts?.nodes ?? rng.int(3, 5), width: opts?.width ?? 5, clearing: [Math.min(4, l.h / 6), Math.min(6.5, l.h / 4.5)] });
      break;
    case 'islands': {
      const pts: Point[] = [];
      const n = l.w >= 36 ? 5 : 4;
      pts.push({ x: l.w / 2, y: l.h - 5 });
      for (let i = 1; i < n - 1; i++) pts.push({ x: rng.range(7, l.w - 7), y: l.h - 5 - (i / (n - 1)) * (l.h - 11) });
      pts.push({ x: l.w / 2 + rng.range(-3, 3), y: 6 });
      carveIslands(l, rng, pts, { sea: opts?.sea ?? Tile.Pit, radius: [3.6, Math.min(6, l.h / 5)], bridge: 3 });
      break;
    }
    default:
      carveBlob(l, rng, { fill: opts?.fill ?? 0.42, steps: 4, margin: 2, core: opts?.core ?? 0.5 });
      break;
  }
}

/** The shared room pipeline. */
export function buildRoom(req: RoomRequest, theme: ThemeSpec): RoomLayout {
  const size = RoomBuilder.size(req);
  const b = new RoomBuilder(req, size.w, size.h, { theme: theme.id, darkness: theme.darkness ?? 0 });
  const calm = isCalm(req.roomType);
  if (theme.weather && theme.weather.length > 0) b.l.weather = b.rng.pick(theme.weather);
  theme.shape(b, calm);
  preStage(b, theme.style);
  const side = b.rng.chance(0.5) ? 'left' : 'right';
  const barrierSide = b.meta.anchors.barrier_door ? (b.meta.anchors.barrier_door.x < b.cx ? 'left' : 'right') : null;
  const free = barrierSide === null ? side : barrierSide === 'left' ? 'right' : 'left';
  if (req.secretExit) b.secret('exit', free);
  else if (SECRET_OK.includes(req.roomType) && b.rng.chance(theme.secretChance ?? 0.12)) b.secret('alcove', free);
  b.spawnsAndExits();
  stageRoom(b, theme.style);
  const n = SPAWN_POINTS[req.roomType] ?? 0;
  if (n > 0) b.enemySpawns(n);
  theme.dress(b, calm);
  return b.finish();
}

/** Build a RoomGen from themes. `pick` chooses the theme for a request (default: req.theme, else seeded). */
export function makeRegionGen(themes: readonly ThemeSpec[], pick?: (req: RoomRequest, themes: readonly ThemeSpec[]) => ThemeSpec | undefined): RoomGen {
  return (req) => {
    let theme = req.theme ? themes.find((t) => t.id === req.theme) : undefined;
    if (!theme && pick) theme = pick(req, themes);
    if (!theme) theme = themes[(((req.seed >>> 0) ^ (req.roomId * 7919)) >>> 0) % themes.length] as ThemeSpec;
    return buildRoom(req, theme);
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// gen_generic — parametrised fallback
// ─────────────────────────────────────────────────────────────────────────────

/** Hazard scripts that can be dropped as free-standing circles without extra layout support. */
const PLACEABLE = new Set(['damage_zone', 'periodic', 'periodic_zone', 'eruption', 'snare', 'darkness', 'cloud', 'quicksand', 'gravity_well']);

interface RegionKit {
  tall: string[];
  low: string[];
  decor: string[];
  clutter: string[];
  hazards: string[];
  light: number;
}
const kits = new Map<string, RegionKit>();

function parseColor(hex: string | undefined, fallback: number): number {
  if (!hex || hex.length !== 7 || hex[0] !== '#') return fallback;
  const v = parseInt(hex.slice(1), 16);
  return Number.isFinite(v) ? v : fallback;
}
function brighten(c: number): number {
  const r = Math.min(255, ((c >> 16) & 255) + 110);
  const g = Math.min(255, ((c >> 8) & 255) + 110);
  const b = Math.min(255, (c & 255) + 110);
  return (r << 16) | (g << 8) | b;
}

function regionKit(req: RoomRequest): RegionKit {
  const key = req.region ? req.region.id : '';
  let kit = kits.get(key);
  // rebuilt whenever the registry grew (content registered later, tests)
  if (kit && (kit as RegionKit & { size?: number }).size === DB.props.size + DB.hazards.size) return kit;
  kit = { tall: [], low: [], decor: [], clutter: [], hazards: [], light: 0xffc27a };
  for (const p of DB.props.all()) {
    if (p.destructible) {
      if (!p.region || p.region === key) kit.clutter.push(p.id);
      continue;
    }
    if (!key || p.region !== key) continue;
    if (p.radius <= 0) kit.decor.push(p.id);
    else if (p.radius > 1.4) continue; // set pieces are placed by hand
    else if (p.tall) kit.tall.push(p.id);
    else kit.low.push(p.id);
  }
  if (req.region) {
    for (const id of req.region.hazards) {
      const def = DB.hazards.find(id);
      if (def && PLACEABLE.has(def.script)) kit.hazards.push(id);
    }
    kit.light = brighten(parseColor(req.region.color, 0x6a5a4a));
  }
  (kit as RegionKit & { size?: number }).size = DB.props.size + DB.hazards.size;
  kits.set(key, kit);
  return kit;
}

const GENERIC_SHAPES: readonly ShapeKind[] = ['blob', 'blob', 'blob', 'hall', 'hall', 'path', 'islands'];

function genericTheme(req: RoomRequest): ThemeSpec {
  const kit = regionKit(req);
  const themes = req.region ? req.region.themes : [];
  const id = req.theme ?? (themes.length > 0 ? (themes[(((req.seed >>> 0) ^ (req.roomId * 7919)) >>> 0) % themes.length] as string) : 'default');
  const style: StageStyle = { ...DEFAULT_STYLE, light: kit.light, pillar: kit.tall[0], statue: kit.tall[1] ?? kit.tall[0], clutter: kit.clutter.length > 0 ? kit.clutter : DEFAULT_STYLE.clutter, decor: kit.decor.length > 0 ? kit.decor : DEFAULT_STYLE.decor };
  return {
    id,
    weather: req.region ? req.region.weather : undefined,
    style,
    shape(b, calm) {
      const kind = calm ? (b.rng.chance(0.5) ? 'hall' : 'blob') : b.rng.pick(GENERIC_SHAPES);
      carveShape(b, kind, { core: calm ? 0.62 : 0.48, fill: calm ? 0.36 : 0.42 });
    },
    dress(b, calm) {
      const l = b.l;
      const rng = b.rng;
      if (kit.tall.length > 0) {
        decorateRim(l, rng, kit.tall, 0.25);
        scatterByDensity(l, rng, { defs: kit.tall, density: calm ? 0.5 : 1.1, spacing: 5, radius: 0.8 }, b.keepOut, b.area, b.mask);
      }
      if (kit.low.length > 0) scatterByDensity(l, rng, { defs: kit.low, density: calm ? 0.5 : 1, spacing: 4, radius: 0.8 }, b.keepOut, b.area, b.mask);
      if (!calm && kit.clutter.length > 0) scatterByDensity(l, rng, { defs: kit.clutter, density: 0.8, spacing: 2.5, radius: 0.5, max: 8 }, b.keepOut, b.area, b.mask);
      if (kit.decor.length > 0) scatterByDensity(l, rng, { defs: kit.decor, density: 3, spacing: 1.6 }, b.keepOut, b.area, b.mask);
      if (!calm) {
        paintPatches(l, rng, rng.int(1, 3), Tile.Floor, Tile.FloorAlt, [2, 4], []);
        for (const hz of kit.hazards) {
          if (!rng.chance(0.6)) continue;
          placeHazards(l, rng, { def: hz, count: rng.int(1, 2), radius: [1.4, 2.4], margin: 2.5 }, b.fair, b.mask);
        }
      }
      placeLights(l, rng, Math.max(2, Math.round(b.area / 140)), kit.light, 0.9, 7, b.keepOut, { mask: b.mask });
    },
  };
}

registerRoomGen(GENERIC_GEN, (req) => buildRoom(req, genericTheme(req)));
