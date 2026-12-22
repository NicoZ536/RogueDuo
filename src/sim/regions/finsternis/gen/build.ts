/**
 * 'gen_finsternis': drawing → hidden pockets → spawns and doors → stations → finds → fixtures, rows, lanterns →
 * landmark, scenes, cover → enemy spawn points → fronts, growth, candles → dangers → validation and repair.
 */
import type { RoomType } from '../../../../shared/ids';
import { Rng } from '../../../../shared/rng';
import { FI_THEMES_BY_STAGE } from '../../../../data/content/world/finsternis/region';
import { Tile, type RoomLayout } from '../../../api';
import { emptyPlan } from '../../../world/compose';
import { backdrop, edgeField, fringe, pickCluster, placeCluster, placeCover, type Cluster } from '../../../world/dressing';
import { addLight, addProp, setTag, type Point } from '../../../world/grid';
import { RoomBuilder, registerRoomGen, type RoomRequest } from '../../../world/roomgen';
import { pickVariant, preStage, stageRoom } from '../../../world/staging';
import { hitsAny, isWalkable, type Circle } from '../../../world/toolkit';
import { Board, FRONT, mirrorBoard } from './board';
import { aktenkeller, brotmarkt, hinterhof, laternenkreis, nische, rundhof, schalter, spalier, torgasse } from './calm';
import { GOLD, banners, breadStall, checkRows, clearLanterns, houseFronts, placeFixtures, placeLanterns, placeRows, smallLights, smashables, strew } from './dress';
import { chooseDangers, drains, fracture, pools, pulse, stageOf, type Danger } from './hazards';
import { baeckerei, brunnen, gerichtssaal, koronaring, laternenladen, ritualplatz, schlange, schwellenhof, sonnenuhr, stadtplatz, vision } from './story';
import { STYLE, themeOf, type FiTheme, type SizeRange } from './themes';

interface Drawing {
  id: string;
  draw: (s: Board) => void;
  size: SizeRange;
  /** Theme whose dressing the room wears (default: the theme of the request). */
  as?: string;
  fixed?: boolean;
  rim?: boolean;
  darkness?: number;
  weather?: string;
}

const CITY = 'fi_auren_gassen';
const COURT = 'fi_richthof';
const PALACE = 'fi_sonnenhof';
const EDGE = 'fi_schwelle';
const CALM: Partial<Record<RoomType, Drawing>> = {
  start: { id: 'torgasse', draw: torgasse, size: [27, 30, 18, 20], as: CITY },
  treasure: { id: 'schalter', draw: schalter, size: [34, 37, 25, 27], as: COURT },
  merchant: { id: 'brotmarkt', draw: brotmarkt, size: [32, 36, 23, 25], as: CITY, weather: 'silence' },
  shrine: { id: 'nische', draw: nische, size: [29, 32, 26, 28], as: PALACE },
  challenge: { id: 'rundhof', draw: rundhof, size: [38, 40, 38, 39], as: PALACE },
  rest: { id: 'laternenkreis', draw: laternenkreis, size: [31, 34, 21, 23], as: CITY, weather: 'silence' },
  puzzle: { id: 'spalier', draw: spalier, size: [40, 44, 28, 31], as: PALACE },
};
const VAULTS: readonly Drawing[] = [
  { id: 'aktenkeller', draw: aktenkeller, size: [28, 30, 20, 21], as: COURT },
  { id: 'hinterhof', draw: hinterhof, size: [28, 30, 21, 23], as: CITY },
];
const SQUARE: SizeRange = [35, 38, 27, 29];
const HALL: SizeRange = [33, 36, 27, 29];
const YARD: SizeRange = [36, 38, 33, 35];
const STAGINGS: Record<string, Drawing> = {
  city_square: { id: 'stadtplatz', draw: stadtplatz, size: SQUARE, as: CITY },
  court_hall: { id: 'gerichtssaal', draw: gerichtssaal, size: HALL, as: COURT },
  ritual_court: { id: 'ritualplatz', draw: ritualplatz, size: YARD, as: PALACE, fixed: true },
  threshold: { id: 'schwellenhof', draw: schwellenhof, size: YARD, as: PALACE, fixed: true },
  threshold_open: { id: 'koronaring', draw: koronaring, size: [40, 40, 36, 36], as: EDGE, fixed: true, weather: '', darkness: 0.2 },
  vision: { id: 'vision', draw: vision, size: [36, 38, 29, 31], as: EDGE, fixed: true, weather: '', darkness: 0 },
  queue_city: { id: 'schlange', draw: schlange, size: SQUARE, as: CITY },
  bakery: { id: 'baeckerei', draw: baeckerei, size: SQUARE, as: CITY },
  sundial: { id: 'sonnenuhr', draw: sonnenuhr, size: SQUARE, as: PALACE },
  lantern_shop: { id: 'laternenladen', draw: laternenladen, size: SQUARE, as: CITY },
  fountain_black: { id: 'brunnen', draw: brunnen, size: SQUARE, as: CITY },
};
const NEUTRAL: Drawing = STAGINGS.fountain_black;

const FIGHTS: readonly RoomType[] = ['combat', 'elite'];
const SPAWN_POINTS: Partial<Record<RoomType, number>> = { combat: 16, elite: 18, treasure: 8, event: 8, challenge: 16 };

function chooseTheme(req: RoomRequest, rng: Rng): string {
  return req.theme ?? rng.pick(FI_THEMES_BY_STAGE[stageOf(req) - 1]);
}
function chooseDrawing(req: RoomRequest, t: FiTheme, rng: Rng): Drawing {
  if (req.roomType === 'story' || req.roomType === 'event') return STAGINGS[req.staging ?? ''] ?? NEUTRAL;
  if (req.roomType === 'secret') return t.id === COURT ? VAULTS[0] : t.id === CITY ? VAULTS[1] : rng.pick(VAULTS);
  return CALM[req.roomType] ?? (rng.weighted(t.fights, (f) => f.w) ?? t.fights[0]);
}

export function buildFi(req: RoomRequest): RoomLayout {
  const pick = new Rng(req.seed ^ 0x0bacfe11);
  const asked = themeOf(chooseTheme(req, pick));
  const d = chooseDrawing(req, asked, pick);
  const t = d.as ? themeOf(d.as) : asked;
  const b = new RoomBuilder(req, pick.int(d.size[0], d.size[1]), pick.int(d.size[2], d.size[3]), { theme: d.as && !req.theme ? d.as : asked.id, darkness: d.darkness ?? t.darkness, weather: d.weather ?? t.weather });
  const { l, rng } = b;
  const fight = FIGHTS.includes(req.roomType);
  const s = new Board(l, rng, req.exits, d.id);
  d.draw(s);
  if (d.rim) s.rim();
  s.tidy();
  if (!d.fixed && rng.chance(0.5)) mirrorBoard(s);
  const c = s.c;
  const plan = emptyPlan(d.id);
  plan.spawn = c.spawn;
  plan.exits = c.exits;
  plan.areas = c.areas;
  b.plan = plan;

  const puzzle = req.roomType === 'puzzle';
  const shared = puzzle && (req.variant === 'barrier' || req.variant === 'crystals');
  if (shared) preStage(b, STYLE);
  else b.meta.variant = puzzle ? 'plates' : req.roomType === 'rest' ? 'campfire' : pickVariant(b);
  pockets(b, s);
  b.spawnsAndExits();
  // the threshold knows only one ground
  if (t.id === EDGE) for (let i = 0; i < l.tiles.length; i++) if (l.tiles[i] === Tile.Floor && !b.protect[i]) l.tiles[i] = Tile.FloorAlt;
  if (shared) stageRoom(b, { ...STYLE, pillar: undefined });
  else if (puzzle) stagePlates(b, s);
  else stations(b, s);
  if (fight) placeFinds(b);

  placeFixtures(b, s);
  if (s.n.bread && fight) breadStall(b, s.n.bread);
  b.refreshMask();
  const stage = stageOf(req);
  const dangers = fight ? chooseDangers(b, t, stage) : new Set<Danger>();
  if (dangers.has('rows')) placeRows(b, s, t.rows);
  else if (['start', 'treasure', 'puzzle', 'event', 'story'].includes(req.roomType)) placeRows(b, s, 2, 11);
  const pulsing = dangers.has('pulse');
  const scarce = t.cover === 0;
  placeLanterns(b, s, fight ? t.lanterns : 8, fight && pulsing && !scarce ? (stage >= 3 ? Math.max(14, t.cover) : 14) : 0);
  landmark(b, s, t);
  scenes(b, s, t);
  const edge = edgeField(l);
  if (fight) {
    strew(b, edge, ['fi_bone_pile'], rng.int(t.piles[0], t.piles[1]), 4, [2, 4]);
    placeCover(b, edge, t.shelter, t.coverArea, t.coverMax);
    smashables(b, edge, t.breakables, rng.int(4, 6));
    strew(b, edge, ['fi_corona_shard'], rng.int(t.shards[0], t.shards[1]), 6, [1, 3]);
  } else if (req.roomType === 'challenge') {
    smashables(b, edge, ['urn'], 3);
    strew(b, edge, ['fi_corona_shard'], 2, 8, [1, 3]);
  } else if (req.roomType !== 'start' && d.id !== 'vision' && d.id !== 'koronaring') smashables(b, edge, ['urn', 'crate'], rng.int(1, 2));
  const n = SPAWN_POINTS[req.roomType] ?? 0;
  if (n > 0) spawnPoints(b, n);
  houseFronts(b, fight ? t.houses : Math.min(6, t.houses), 0.72);
  banners(b, fight ? t.banners : Math.min(3, t.banners));
  if (d.id !== 'vision') fringe(b, edge, { soft: t.soft, density: t.growth * (fight ? 1 : 0.7), max: fight ? 90 : 45 });
  if ((t.backdrop.chance ?? 0) > 0) backdrop(b, t.backdrop);
  if (t.id === EDGE) drift(b, fight ? 7 : 4);
  smallLights(b, fight ? 9 : 6);

  const taken: Circle[] = [];
  if (pulsing) pulse(b);
  if (dangers.has('fracture')) fracture(b);
  if (dangers.has('pools')) pools(b, s, rng.int(t.pools[0], t.pools[1]), taken);
  if (dangers.has('drain')) drains(b, s, t.id === 'fi_knochenfeld' ? rng.int(1, 2) : 1, taken);
  if (req.roomType === 'challenge') pulse(b);
  clearLanterns(b);
  const out = b.finish();
  checkRows(b);
  marks(b, s);
  return out;
}

/** Hidden doors and alcoves go into the side wall that costs the drawing least. */
function pockets(b: RoomBuilder, s: Board): void {
  const { l, req, rng } = b;
  const kind = req.secretExit ? 'exit' : FIGHTS.includes(req.roomType) || req.roomType === 'event' ? 'alcove' : null;
  if (!kind || (kind === 'alcove' && !rng.chance(0.16))) return;
  const cost = (left: boolean): number => {
    let n = 0;
    for (let y = Math.floor(l.h / 2) - 5; y <= l.h / 2 + 4; y++) for (let k = 1; k <= 6; k++) if (l.tiles[y * l.w + (left ? k : l.w - 1 - k)] !== Tile.Wall && l.tiles[y * l.w + (left ? k : l.w - 1 - k)] !== Tile.Pit) n++;
    const x = left ? 4 : l.w - 4;
    for (const a of s.c.areas) if ((a.role === 'nook' || a.role === 'entry') && Math.abs(a.x - x) < 5 && Math.abs(a.y - l.h / 2) < 6) n += 30;
    if (b.meta.anchors.barrier_door && b.meta.anchors.barrier_door.x < l.w / 2 === left) n += 999;
    for (const p of Object.values(s.c.spots)) if (Math.abs(p.x - x) < 5 && Math.abs(p.y - l.h / 2) < 6) n += 60;
    return n;
  };
  b.secret(kind, cost(true) <= cost(false) ? 'left' : 'right');
}

/** Stations of the room types; tags as in docs/WORLD_GUIDE.md. */
function stations(b: RoomBuilder, s: Board): void {
  const { l, req } = b;
  const { c } = s;
  const at = (tag: string): Point => c.spots[tag] ?? l.tags.center;
  const put = (def: string, tag: string, spot: string, pad = 1.6): Point => {
    const p = at(spot);
    // the ground stays what it is: gold stays gold
    const tile = l.tiles[Math.floor(p.y) * l.w + Math.floor(p.x)];
    const q = b.anchor(tag, p.x, p.y, pad, tile === Tile.FloorAlt ? Tile.FloorAlt : Tile.Floor);
    b.interact(def, tag, q);
    return q;
  };
  const light = (p: Point, color: number, k = 1.2, r = 8, z = 2.2): void => void addLight(l, p.x, p.y, color, k, r, z, 0.08);
  switch (req.roomType) {
    case 'start':
      b.meta.anchors.portal = { x: (l.spawns[0].x + l.spawns[1].x) / 2, y: l.spawns[0].y };
      light(b.meta.anchors.portal, STYLE.accent, 1.1, 7);
      break;
    case 'elite': {
      // it waits beside the sun dial or the brazier of the room
      const p = c.landmark ?? c.areas.find((a) => a.role === 'heart') ?? l.tags.center;
      const e = b.anchor('elite', p.x, p.y + 4, 0);
      b.keepOut.push({ x: e.x, y: e.y, r: 1.6 });
      break;
    }
    case 'treasure': {
      const v = b.meta.variant;
      light(put(v === 'cursed' ? 'chest_cursed' : v === 'rich' ? 'chest_rich' : 'chest', 'chest', 'chest', 1.4), v === 'cursed' ? 0xc2263a : GOLD);
      break;
    }
    case 'merchant':
      light(put('merchant', 'merchant', 'merchant', 1.8), GOLD, 1.3, 9);
      break;
    case 'shrine':
      light(put('shrine', 'shrine', 'shrine', 1.8), GOLD, 1.5, 10, 2.6);
      break;
    case 'secret':
      light(put('chest_rich', 'chest', 'chest', 1.4), STYLE.accent, 1.3, 8);
      put('lore_tablet', 'lore0', 'lore0', 1.2);
      break;
    case 'rest':
      light(put('campfire_rest', 'rest', 'rest', 1.6), 0xff9a4a, 1.5, 10, 1);
      break;
    case 'challenge': {
      light(put('altar', 'altar', 'altar', 1.6), 0xc2263a, 1, 7);
      const p = at('chest');
      b.anchor('chest', p.x, p.y, 1.4);
      break;
    }
    case 'event':
      light(put('altar', 'altar', 'altar', 1.6), STYLE.accent, 1.2, 8);
      break;
    case 'story': {
      const npc = req.variant === 'npc';
      light(put(npc ? 'npc_spot' : 'memory_echo', 'story', 'story', 1.6), npc ? GOLD : STYLE.accent, 1.3, 9);
      put('lore_tablet', 'lore0', 'lore0', 1.1);
      put('lore_tablet', 'lore1', 'lore1', 1.1);
      break;
    }
    default:
      break;
  }
}

/** Two plates left and right of the row; both have to be held without disturbing it (solo: soul echo). */
function stagePlates(b: RoomBuilder, s: Board): void {
  const { l } = b;
  b.northGate('gate');
  for (const tag of ['plate1', 'plate2']) {
    const p = s.c.spots[tag];
    const q = b.station('plate', tag, p.x, p.y, 1.8);
    addLight(l, q.x, q.y, GOLD, 0.9, 6, 1.4);
  }
  const off = b.meta.exits.length === 2 ? 0 : Math.round(l.w * 0.15);
  b.meta.interactables.push({ def: 'chest', x: Math.floor(b.cx) + 0.5 + off, y: 2.5, tag: 'chest', early: false });
}

/** Something to discover in the dead ends ('nook_*'). */
function placeFinds(b: RoomBuilder): void {
  let i = 0;
  for (const a of b.plan?.areas ?? []) {
    if (a.role !== 'nook' || !b.rng.chance(i === 0 ? 0.85 : 0.35)) continue;
    const x = Math.max(3, Math.min(b.l.w - 3, a.x));
    const y = Math.max(3, Math.min(b.l.h - 3, a.y));
    if (!b.mask[Math.floor(y) * b.l.w + Math.floor(x)] || hitsAny(b.keepOut, x, y, 1.1)) continue;
    const r = b.rng.next();
    const [def, tag] = r < 0.45 ? ['chest', 'nook_chest'] : r < 0.72 ? ['cage', 'nook_cage'] : ['lore_tablet', 'nook_lore'];
    const p = b.anchor(`${tag}${i}`, x, y, 0);
    b.keepOut.push({ x: p.x, y: p.y, r: 1.5 });
    b.interact(def, `${tag}${i}`, p);
    i++;
  }
}

function landmark(b: RoomBuilder, s: Board, t: FiTheme): void {
  const { l } = b;
  const p = s.c.landmark;
  if (!p || !(FIGHTS.includes(b.req.roomType))) {
    if (FIGHTS.includes(b.req.roomType)) setTag(l, 'landmark', l.tags.center.x, l.tags.center.y);
    return;
  }
  const k = pickCluster(b, t.landmarks) as Cluster;
  placeCluster(b, k, p.x, p.y, { loose: true, fixed: true });
  b.keepOut.push({ x: p.x, y: p.y, r: k.r });
  setTag(l, 'landmark', p.x, p.y);
}
function scenes(b: RoomBuilder, s: Board, t: FiTheme): void {
  const used = new Set<Cluster>();
  for (const p of s.c.scenes) {
    if (!isWalkable(b.l, Math.floor(p.x), Math.floor(p.y))) continue;
    const k = pickCluster(b, t.scenes.filter((v) => !used.has(v)));
    if (!k) return;
    used.add(k);
    placeCluster(b, k, p.x, p.y, { loose: true });
  }
}

/** They step out of the ground, never out of a bridge or out of a row. */
function spawnPoints(b: RoomBuilder, n: number): void {
  b.enemySpawns(n);
  const { l, meta } = b;
  const firm = meta.enemySpawns.filter((p) => {
    const t = l.tiles[Math.floor(p.y) * l.w + Math.floor(p.x)];
    return t === Tile.Floor || t === Tile.FloorAlt;
  });
  if (firm.length >= 4) {
    meta.enemySpawns.length = 0;
    meta.enemySpawns.push(...firm);
  }
}
/** Schwelle: anchors and pieces of statues drift in the emptiness around the islands. */
function drift(b: RoomBuilder, count: number): void {
  const { l, rng } = b;
  let n = 0;
  for (let t = 0; t < count * 40 && n < count; t++) {
    const x = rng.range(2, l.w - 2);
    const y = rng.range(2, l.h - 2);
    let clear = true;
    for (let oy = -3; oy <= 3 && clear; oy++) {
      for (let ox = -3; ox <= 3; ox++) {
        const cx = Math.floor(x) + ox;
        const cy = Math.floor(y) + oy;
        if (cx >= 0 && cy >= 0 && cx < l.w && cy < l.h && l.tiles[cy * l.w + cx] !== Tile.Pit) clear = false;
      }
    }
    if (!clear || hitsAny(b.keepOut, x, y, 2)) continue;
    addProp(l, rng.pick(['fi_chain_anchor', 'fi_chain_anchor', 'fi_statue_headless', 'fi_house_front']), x, y, { rot: rng.range(0, 6.28), scale: rng.range(0.6, 0.95), variant: rng.int(0, 255) });
    b.keepOut.push({ x, y, r: 3 });
    n++;
  }
}

/** Camera marks for the cutscenes of the region. */
function marks(b: RoomBuilder, s: Board): void {
  const { l } = b;
  const m = b.meta;
  if (b.req.roomType !== 'story' && b.req.roomType !== 'event') return;
  const stage = m.anchors.story ?? m.anchors.altar ?? l.tags.center;
  l.tags.p1 = { ...l.spawns[0] };
  l.tags.p2 = { ...l.spawns[1] };
  l.tags.boss = { ...(s.c.spots.boss ?? { x: stage.x, y: stage.y - 1.5 }) };
  l.tags.npc = { ...(s.c.spots.npc ?? { x: stage.x + 3, y: stage.y }) };
  l.tags.exit = { ...(m.exits[0] ?? { x: l.w / 2, y: 3 }) };
  for (let i = 1; i <= 7; i++) {
    const p = s.c.spots[`anchor${i}`];
    if (p) l.tags[`anchor${i}`] = { ...p };
  }
  void FRONT;
}

registerRoomGen('gen_finsternis', buildFi);
