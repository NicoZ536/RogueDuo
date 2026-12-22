/**
 * 'gen_vergessene_wueste': drawing → sealed pockets → spawns and doors → stations → finds → quicksand and rails →
 * fixtures, landmark, scenes, cover → enemy spawn points → traps and weather → drifts, urns, light → validation.
 */
import type { RoomType } from '../../../../shared/ids';
import { Rng } from '../../../../shared/rng';
import { Tile, type RoomLayout } from '../../../api';
import { emptyPlan } from '../../../world/compose';
import { backdrop, comfortablePath, edgeField, fringe, pickCluster, placeCluster, placeCover, placeGlow, placeLamps, type Cluster } from '../../../world/dressing';
import { addLight, setTag, type Point } from '../../../world/grid';
import { RoomBuilder, registerRoomGen, type RoomRequest } from '../../../world/roomgen';
import { pickVariant, preStage, stageRoom } from '../../../world/staging';
import { hitsAny, isWalkable } from '../../../world/toolkit';
import { reach, walkMask } from '../../../world/validate';
import type { Composition } from '../../versunkenes_reich/gen/site';
import { Board, mirrorBoard, type Draw } from './board';
import { geheimfach, krypta, lager, nische, schienenhalle, turm, windschatten } from './calm';
import { drifts, placeFixtures, smashables, urnRows, windShelter } from './dress';
import { fightHazards, quicksand, rails, storm, traps } from './hazards';
import { fata, glasgewoelbe, grabfeld, hoersaal, laternenduene, nest, ritual, stundenglas, wegkreuz } from './story';
import { themeFor, themeOf, type SizeRange, type VwTheme } from './themes';

interface Drawing {
  id: string;
  draw: Draw;
  size: SizeRange;
  /** Theme whose dressing it wears (calm rooms do not follow the expedition). */
  theme?: string;
  weather?: string;
  darkness?: number;
}
const DUNE = 'vw_duenenmeer';
const TOWN = 'vw_begrabene_stadt';
const TOMB = 'vw_grabkammern';
const HALL = 'vw_stundenarchiv';
const GLASS = 'vw_glaswueste';

const TOWER: Drawing = { id: 'turm', draw: turm, size: [31, 35, 22, 25], theme: TOWN, weather: 'still_noon' };
const CALM: Partial<Record<RoomType, Drawing>> = {
  start: { id: 'lager', draw: lager, size: [29, 33, 21, 23], theme: DUNE, weather: '' },
  treasure: { id: 'krypta', draw: krypta, size: [30, 33, 25, 27], theme: TOMB },
  merchant: TOWER,
  rest: TOWER,
  shrine: { id: 'nische', draw: nische, size: [30, 33, 24, 27], theme: HALL },
  secret: { id: 'geheimfach', draw: geheimfach, size: [27, 30, 20, 22], theme: HALL },
  challenge: { id: 'windschatten', draw: windschatten, size: [40, 44, 31, 34], theme: DUNE, weather: 'sandstorm' },
  puzzle: { id: 'schienenhalle', draw: schienenhalle, size: [38, 42, 28, 31], theme: HALL },
};
const STAGINGS: Record<string, Drawing> = {
  signpost_ruin: { id: 'wegkreuz', draw: wegkreuz, size: [34, 38, 25, 28], theme: DUNE, weather: 'still_noon' },
  camp_merchant: TOWER,
  lecture_hall_buried: { id: 'hoersaal', draw: hoersaal, size: [36, 40, 26, 29], theme: HALL, darkness: 0.3 },
  vault_glass: { id: 'glasgewoelbe', draw: glasgewoelbe, size: [34, 38, 26, 29], theme: GLASS, weather: 'still_noon', darkness: 0.3 },
  ritual_archive: { id: 'ritual', draw: ritual(false), size: [34, 38, 27, 30], theme: HALL, darkness: 0.35 },
  ritual_archive_after: { id: 'ritual_danach', draw: ritual(true), size: [34, 38, 27, 30], theme: HALL, darkness: 0.05 },
  blank_grave: { id: 'grabfeld', draw: grabfeld, size: [32, 36, 24, 27], theme: DUNE, weather: 'still_noon' },
  hourglass: { id: 'stundenglas', draw: stundenglas, size: [34, 38, 25, 28], theme: HALL },
  mirage: { id: 'fata', draw: fata, size: [34, 38, 25, 28], theme: DUNE, weather: 'heat_shimmer' },
  beetle_nest: { id: 'nest', draw: nest, size: [34, 38, 26, 29], theme: TOMB },
  lantern_dune: { id: 'laternenduene', draw: laternenduene, size: [32, 36, 26, 28], theme: DUNE, weather: 'still_noon', darkness: 0.5 },
};
const NEUTRAL = STAGINGS.signpost_ruin;
const FIGHTS: readonly RoomType[] = ['combat', 'elite'];
const SPAWN_POINTS: Partial<Record<RoomType, number>> = { combat: 16, elite: 18, treasure: 8, event: 8, challenge: 16 };

function chooseTheme(req: RoomRequest, rng: Rng): VwTheme {
  return themeOf(req.theme ?? rng.weighted(themeFor(req.expeditionId, req.layer, req.layers), (m) => m[1])?.[0] ?? DUNE);
}
function chooseDrawing(req: RoomRequest, t: VwTheme, rng: Rng): Drawing {
  if (req.roomType === 'story' || req.roomType === 'event') return STAGINGS[req.staging ?? ''] ?? NEUTRAL;
  if (req.roomType === 'elite') return t.elite;
  return CALM[req.roomType] ?? (rng.weighted(t.fights, (f) => f.w) ?? t.fights[0]);
}

export function buildVw(req: RoomRequest): RoomLayout {
  const pick = new Rng(req.seed ^ 0x3a5dba11);
  const themed = chooseTheme(req, pick);
  const d = chooseDrawing(req, themed, pick);
  const t = d.theme ? themeOf(d.theme) : themed;
  const b = new RoomBuilder(req, pick.int(d.size[0], d.size[1]), pick.int(d.size[2], d.size[3]), { theme: t.id, darkness: d.darkness ?? t.darkness });
  const { l, rng } = b;
  const type = req.roomType;
  const fight = FIGHTS.includes(type);
  l.weather = d.weather ?? (fight ? (rng.weighted(t.weather, (w) => w[1])?.[0] ?? 'still_noon') : 'still_noon');
  const s = new Board(l, rng, req.exits, d.id);
  d.draw(s);
  if (fight && t.id !== GLASS) s.rim();
  s.tidy();
  const { c, n } = s;
  if (rng.chance(0.5)) mirrorBoard(l, c, n);
  const plan = emptyPlan(d.id);
  plan.spawn = c.spawn;
  plan.exits = c.exits;
  plan.areas = c.areas;
  b.plan = plan;

  const puzzle = type === 'puzzle';
  if (puzzle) b.meta.variant = req.variant ?? (rng.chance(0.6) ? 'plates' : pickVariant(b));
  if (puzzle && b.meta.variant === 'barrier') preStage(b, t.style);
  else if (!puzzle) b.meta.variant = type === 'rest' ? 'campfire' : pickVariant(b);
  pockets(b, c);
  b.spawnsAndExits();
  if (puzzle) stagePuzzle(b, t);
  else stations(b, c, t);
  if (fight || type === 'challenge') finds(b);
  b.refreshMask();
  // the ground first: what the sand takes and where the shelves ride decides what may stand elsewhere
  quicksand(b, n);
  rails(b, n.rails);
  if (type === 'treasure') traps(b, n, 3, [1, 0, 0]);
  placeFixtures(b, c);
  b.refreshMask();
  landmark(b, c, t);
  scenes(b, c, t);
  const edge = edgeField(l);
  if (fight) {
    placeCover(b, edge, t.cover, t.coverArea, 9);
    smashables(b, edge, t.breakables, rng.int(5, 7));
  } else if (type !== 'start' && type !== 'challenge') smashables(b, edge, ['vw_urn_scroll'], rng.int(1, 3));
  if (l.weather === 'sandstorm' && fight) windShelter(b, t.id === GLASS ? 'vw_obelisk_blank' : 'vw_sandstone_pillar');
  const count = SPAWN_POINTS[type] ?? 0;
  if (count > 0) {
    // only where a body really gets out between the props
    b.mask = reach(l, walkMask(l), l.spawns[0]);
    b.enemySpawns(count);
    b.refreshMask();
    // a passage still blocked by dressing: the repair clears the way to everyone who stands behind it
    if (b.meta.enemySpawns.length < Math.min(count, 8)) b.enemySpawns(count - b.meta.enemySpawns.length);
  }
  if (fight) fightHazards(b, n, t, req);
  if (type === 'challenge') storm(l, n.wind, true);
  soft(b, n.wind, t, edge, !fight);
  const out = b.finish();
  marks(b, c);
  return out;
}

/** Hidden doors and alcoves go into the side wall that costs the drawing least; two shelves give them away. */
function pockets(b: RoomBuilder, c: Composition): void {
  const { l, req, rng } = b;
  const kind = req.secretExit ? 'exit' : FIGHTS.includes(req.roomType) || req.roomType === 'event' || req.roomType === 'treasure' ? 'alcove' : null;
  if (!kind || (kind === 'alcove' && !rng.chance(0.16))) return;
  const cost = (left: boolean): number => {
    let n = 0;
    for (let y = Math.floor(l.h / 2) - 5; y <= l.h / 2 + 4; y++) for (let k = 1; k <= 6; k++) if (l.tiles[y * l.w + (left ? k : l.w - 1 - k)] !== Tile.Wall) n++;
    const x = left ? 4 : l.w - 4;
    for (const a of c.areas) if (a.role === 'nook' && Math.abs(a.x - x) < 5 && Math.abs(a.y - l.h / 2) < 6) n += 30;
    if (b.meta.anchors.barrier_door && b.meta.anchors.barrier_door.x < l.w / 2 === left) n += 999;
    for (const p of Object.values(c.spots)) if (Math.abs(p.x - x) < 5 && Math.abs(p.y - l.h / 2) < 6) n += 60;
    return n;
  };
  b.secret(kind, cost(true) <= cost(false) ? 'left' : 'right');
  const door = b.meta.anchors[kind === 'exit' ? 'secret_door' : 'secret_approach'];
  for (const k of [-2.6, 2.6]) c.fixtures.push({ def: 'vw_bookshelf', x: door.x, y: door.y + k, rot: door.x < l.w / 2 ? 0 : Math.PI });
}

/** Stations of the room types; tags as in docs/WORLD_GUIDE.md. */
function stations(b: RoomBuilder, c: Composition, t: VwTheme): void {
  const { l, req } = b;
  const at = (tag: string): Point => c.spots[tag] ?? l.tags.center;
  const put = (def: string, tag: string, spot: string, pad = 1.6): Point => {
    const p = at(spot);
    return b.station(def, tag, p.x, p.y, pad);
  };
  const light = (p: Point, color: number, k = 1.2, r = 8, z = 2.2): void => void addLight(l, p.x, p.y, color, k, r, z, 0.08);
  switch (req.roomType) {
    case 'start':
      b.meta.anchors.portal = { x: (l.spawns[0].x + l.spawns[1].x) / 2, y: l.spawns[0].y };
      light(b.meta.anchors.portal, t.style.accent, 1.1, 7);
      break;
    case 'elite': {
      const p = c.areas.find((a) => a.role === 'heart') ?? l.tags.center;
      const e = b.anchor('elite', p.x, p.y, 0);
      b.keepOut.push({ x: e.x, y: e.y, r: 3 });
      break;
    }
    case 'treasure': {
      const v = b.meta.variant;
      light(put(v === 'cursed' ? 'chest_cursed' : v === 'rich' ? 'chest_rich' : 'chest', 'chest', 'chest', 1.4), v === 'cursed' ? 0x9a6be0 : t.style.light);
      break;
    }
    case 'merchant':
      light(put('merchant', 'merchant', 'merchant', 1.8), t.style.light, 1.3, 9);
      break;
    case 'shrine':
      light(put('shrine', 'shrine', 'shrine', 1.6), t.style.accent, 1.5, 10, 2.6);
      break;
    case 'secret':
      light(put('chest_rich', 'chest', 'chest', 1.4), t.style.accent, 1.3, 8);
      put('lore_tablet', 'lore0', 'lore0', 1.2);
      break;
    case 'rest':
      light(put('campfire_rest', 'rest', 'rest', 1.6), 0xff9a4a, 1.5, 10, 1);
      break;
    case 'challenge': {
      light(put('altar', 'altar', 'altar', 2), 0xff5a4a, 1.2, 8);
      const p = at('chest');
      b.anchor('chest', p.x, p.y, 1.4);
      break;
    }
    case 'event':
      light(put('altar', 'altar', 'altar', 1.8), t.style.accent, 1.2, 8);
      break;
    case 'story': {
      const npc = req.variant === 'npc';
      light(put(npc ? 'npc_spot' : 'memory_echo', 'story', 'story', 1.6), npc ? t.style.light : t.style.accent, 1.3, 9);
      put('lore_tablet', 'lore0', 'lore0', 1.2);
      put('lore_tablet', 'lore1', 'lore1', 1.2);
      break;
    }
    default:
      break;
  }
}

/** Two plates in opposite bays, the moving shelves between them; the other variants use the shared pieces. */
function stagePuzzle(b: RoomBuilder, t: VwTheme): void {
  if (b.meta.variant !== 'plates') {
    stageRoom(b, { ...t.style, pillar: undefined });
    return;
  }
  const { l } = b;
  b.northGate('gate');
  const cx = Math.floor(l.w / 2) + 0.5;
  const y = Math.floor(l.h * 0.6) + 0.5;
  for (const [k, tag] of [[-1, 'plate1'], [1, 'plate2']] as const) {
    const p = b.station('plate', tag, cx + k * (l.w / 2 - 8), y, 1.8);
    addLight(l, p.x, p.y, t.style.accent, 0.9, 6, 1.4);
  }
  const off = b.meta.exits.length === 2 ? 0 : Math.round(l.w * 0.15);
  b.meta.interactables.push({ def: 'chest', x: Math.floor(b.cx) + 0.5 + off, y: 2.5, tag: 'chest', early: false });
}

/** Something to discover in the dead ends ('nook_*'). */
function finds(b: RoomBuilder): void {
  let i = 0;
  for (const a of b.plan?.areas ?? []) {
    if (a.role !== 'nook' || !b.rng.chance(i === 0 ? 0.85 : 0.35)) continue;
    // the middle of the nook, or the nearest free spot around it
    let x = 0;
    let y = 0;
    let ok = false;
    for (let k = 0; k < 9 && !ok; k++) {
      const off = k === 0 ? 0 : 1.6;
      x = Math.max(3, Math.min(b.l.w - 3, a.x + Math.cos(k * 0.785) * off));
      y = Math.max(3, Math.min(b.l.h - 3, a.y + Math.sin(k * 0.785) * off));
      ok = !!b.mask[Math.floor(y) * b.l.w + Math.floor(x)] && !hitsAny(b.keepOut, x, y, 1.1);
    }
    if (!ok) continue;
    const r = b.rng.next();
    const [def, tag] = r < 0.45 ? ['chest', 'nook_chest'] : r < 0.72 ? ['cage', 'nook_cage'] : ['lore_tablet', 'nook_lore'];
    b.station(def, `${tag}${i}`, x, y, 1.1);
    i++;
  }
}

function landmark(b: RoomBuilder, c: Composition, t: VwTheme): void {
  const { l } = b;
  const p = c.landmark;
  if (!p || (b.req.roomType !== 'combat' && b.req.roomType !== 'elite')) {
    if (FIGHTS.includes(b.req.roomType)) setTag(l, 'landmark', l.tags.center.x, l.tags.center.y);
    return;
  }
  const k = pickCluster(b, t.landmarks) as Cluster;
  placeCluster(b, k, p.x, p.y, { loose: true, fixed: true });
  b.keepOut.push({ x: p.x, y: p.y, r: k.r });
  setTag(l, 'landmark', p.x, p.y);
}

function scenes(b: RoomBuilder, c: Composition, t: VwTheme): void {
  const used = new Set<Cluster>();
  for (const p of c.scenes) {
    if (!isWalkable(b.l, Math.floor(p.x), Math.floor(p.y)) || b.l.tiles[Math.floor(p.y) * b.l.w + Math.floor(p.x)] === Tile.Sand) continue;
    let k = pickCluster(b, t.scenes.filter((v) => !used.has(v)));
    if (!k) {
      used.clear();
      k = pickCluster(b, t.scenes);
    }
    if (!k) return;
    used.add(k);
    placeCluster(b, k, p.x, p.y, { loose: true });
  }
}

/** Light, drifts, urns and everything that grows along the edges. */
function soft(b: RoomBuilder, wind: number, t: VwTheme, edge: Uint8Array, calm: boolean): void {
  const { l, rng } = b;
  const start = { x: (l.spawns[0].x + l.spawns[1].x) / 2, y: l.spawns[0].y - 0.5 };
  const goals = b.meta.gates.length > 0 ? [b.meta.anchors.gate_door ?? l.tags.center] : b.meta.exits;
  if (t.lamp) {
    const paths = goals.map((g) => comfortablePath(b, edge, start, g)).filter((p) => p.length > 0);
    placeLamps(b, paths, t.lamp, t.warm, calm ? 7 : 8, calm ? 4 : 8);
  } else {
    // outdoors the doors carry the light: a lamp somebody hung up, or the light behind a crest
    for (const e of b.meta.exits) addLight(l, e.x, e.y + 0.5, t.warm, 0.9, 6, 2, 0.1);
  }
  if (t.urns[1] > 0) urnRows(b, calm ? Math.min(4, t.urns[0]) : rng.int(t.urns[0], t.urns[1]));
  drifts(b, wind, t.drifts, calm ? 12 : 24);
  fringe(b, edge, { soft: t.soft, solid: calm ? undefined : t.solid, density: t.growth * (calm ? 0.7 : 1), max: calm ? 40 : 80 });
  backdrop(b, t.backdrop);
  placeGlow(b, edge, 'vw_gold_tablet', t.glow, calm ? 2 : Math.max(3, Math.round(b.area / 190)));
}

/** Camera marks for the cutscenes of the region. */
function marks(b: RoomBuilder, c: Composition): void {
  const { l } = b;
  const m = b.meta;
  if (b.req.roomType !== 'story' && b.req.roomType !== 'event') return;
  const stage = m.anchors.story ?? m.anchors.altar ?? l.tags.center;
  l.tags.p1 = { ...l.spawns[0] };
  l.tags.p2 = { ...l.spawns[1] };
  l.tags.boss = { ...(c.spots.boss ?? { x: stage.x, y: stage.y - 1.5 }) };
  l.tags.npc = { ...(c.spots.npc ?? { x: stage.x + 2.6, y: stage.y + 1.6 }) };
  l.tags.exit = { ...(m.exits[0] ?? { x: l.w / 2, y: 3 }) };
  l.tags.seal = { x: stage.x, y: stage.y };
}

registerRoomGen('gen_vergessene_wueste', buildVw);
