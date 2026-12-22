/**
 * 'gen_versunkenes_reich': drawing → sealed pockets → spawns and doors → stations → finds → columns, landmark,
 * scenes, cover → enemy spawn points → rails, lamps, undergrowth → hazards → validation and repair.
 */
import type { RoomType } from '../../../../shared/ids';
import { Rng } from '../../../../shared/rng';
import { Tile, type RoomLayout } from '../../../api';
import { emptyPlan } from '../../../world/compose';
import { backdrop, comfortablePath, edgeField, fringe, pickCluster, placeCluster, placeCover, placeGlow, placeLamps, type Cluster } from '../../../world/dressing';
import { addLight, addProp, setTag, type Point } from '../../../world/grid';
import { RoomBuilder, registerRoomGen, type RoomRequest } from '../../../world/roomgen';
import { pickVariant, preStage, stageRoom } from '../../../world/staging';
import { hitsAny, isWalkable } from '../../../world/toolkit';
import { cellOf } from '../../../world/validate';
import { doppelschleuse, gewoelbe, kai, kapelle, steg, takt, truhe, wachstube } from './calm';
import { banners, capacitors, courtiers, placeFixtures, rails, smashables } from './dress';
import { current, deepWater, electrify, flood, fairRect, raftsOf, themeHazards } from './hazards';
import { Site, mirror, type Composition } from './site';
import { archiv, bankett, brunnen, kinderzimmer, laternenkai, platz, schleusenrad, thronsaal, vorzimmer } from './story';
import { themeMix, themeOf, type SizeRange, type VrTheme } from './themes';

interface Drawing {
  id: string;
  draw: (s: Site) => void;
  size: SizeRange;
  /** Drawn for one handedness only. */
  fixed?: boolean;
  darkness?: number;
  weather?: string;
}

const CALM: Partial<Record<RoomType, Drawing>> = {
  start: { id: 'steg', draw: steg, size: [27, 31, 19, 21] },
  treasure: { id: 'truhe', draw: truhe, size: [30, 35, 24, 27], weather: 'caustics' },
  merchant: { id: 'kai', draw: kai, size: [31, 35, 21, 23], weather: 'mist_lake' },
  shrine: { id: 'kapelle', draw: kapelle, size: [27, 30, 25, 28], weather: 'caustics' },
  secret: { id: 'gewoelbe', draw: gewoelbe, size: [27, 30, 20, 22], weather: 'caustics' },
  challenge: { id: 'takt', draw: takt, size: [38, 42, 29, 32] },
  rest: { id: 'wachstube', draw: wachstube, size: [30, 33, 21, 23], weather: 'caustics' },
  puzzle: { id: 'doppelschleuse', draw: doppelschleuse, size: [38, 42, 29, 31] },
};
const SQUARE: SizeRange = [32, 36, 25, 28];
const STAGINGS: Record<string, Drawing> = {
  flooded_plaza: { id: 'platz', draw: platz, size: SQUARE },
  herald_post: { id: 'platz', draw: platz, size: SQUARE },
  nursery_ruin: { id: 'kinderzimmer', draw: kinderzimmer, size: [27, 30, 18, 20], fixed: true },
  throne_antechamber: { id: 'vorzimmer', draw: vorzimmer, size: [34, 38, 26, 29], darkness: 0.15 },
  archive_flooded: { id: 'archiv', draw: archiv, size: [34, 38, 25, 28], darkness: 0.15 },
  throne_hall: { id: 'thronsaal', draw: thronsaal(false), size: [38, 40, 28, 30], fixed: true, weather: 'still_rain' },
  vision: { id: 'thronsaal_hell', draw: thronsaal(true), size: [38, 40, 28, 30], fixed: true, weather: '', darkness: 0 },
  well_sunken: { id: 'brunnen', draw: brunnen, size: SQUARE, weather: 'caustics' },
  sluice_wheel: { id: 'schleusenrad', draw: schleusenrad, size: SQUARE },
  banquet_sunken: { id: 'bankett', draw: bankett, size: [34, 38, 25, 28], darkness: 0.15 },
  lantern_quay: { id: 'laternenkai', draw: laternenkai, size: [34, 38, 25, 28], darkness: 0.4 },
};
const NEUTRAL: Drawing = { id: 'brunnen', draw: brunnen, size: SQUARE };

const FIGHTS: readonly RoomType[] = ['combat', 'elite'];
const SPAWN_POINTS: Partial<Record<RoomType, number>> = { combat: 16, elite: 18, treasure: 8, event: 8, challenge: 16 };

function chooseTheme(req: RoomRequest, rng: Rng): VrTheme {
  const id = req.theme ?? rng.weighted(themeMix(req.expeditionId, req.layer, req.layers), (m) => m[1])?.[0];
  return themeOf(id ?? 'vr_kronschleusen');
}
function chooseDrawing(req: RoomRequest, t: VrTheme, rng: Rng): Drawing {
  if (req.roomType === 'story' || req.roomType === 'event') return STAGINGS[req.staging ?? ''] ?? NEUTRAL;
  return CALM[req.roomType] ?? (rng.weighted(t.fights, (f) => f.w) ?? t.fights[0]);
}

export function buildVr(req: RoomRequest): RoomLayout {
  const pick = new Rng(req.seed ^ 0x5eadba11);
  const t = chooseTheme(req, pick);
  const d = chooseDrawing(req, t, pick);
  const b = new RoomBuilder(req, pick.int(d.size[0], d.size[1]), pick.int(d.size[2], d.size[3]), { theme: t.id, darkness: d.darkness ?? (d === NEUTRAL ? 0 : t.darkness) });
  const { l, rng } = b;
  l.weather = d.weather ?? rng.pick(t.weather);
  const s = new Site(l, rng, req.exits, d.id);
  d.draw(s);
  if (FIGHTS.includes(req.roomType)) s.rim();
  s.tidy();
  const c = s.c;
  if (!d.fixed && rng.chance(0.5)) mirror(l, c);
  const plan = emptyPlan(d.id);
  plan.spawn = c.spawn;
  plan.exits = c.exits;
  plan.areas = c.areas;
  b.plan = plan;

  const puzzle = req.roomType === 'puzzle';
  if (puzzle && !req.variant && rng.chance(0.4)) b.meta.variant = 'sluice';
  else if (puzzle && req.variant !== 'sluice') preStage(b, t.style);
  else b.meta.variant = req.roomType === 'rest' ? 'campfire' : pickVariant(b);
  pockets(b, c);
  for (const i of c.islands) protectDisc(b, i, i.r);
  b.spawnsAndExits();

  const fight = FIGHTS.includes(req.roomType);
  if (puzzle) stagePuzzle(b, c, t);
  else stations(b, c, t);
  const finds = fight || req.roomType === 'challenge' ? placeFinds(b) : 0;
  placeFixtures(b, c);
  const sluice = fight ? sluiceWheel(b, c) : null;
  b.refreshMask();
  landmark(b, c, t);
  scenes(b, c, t);
  const edge = edgeField(l);
  if (fight || req.roomType === 'challenge') {
    placeCover(b, edge, t.cover, 95, 7);
    smashables(b, edge, t.breakables, rng.int(5, 7));
    const [lo, hi] = t.capacitors;
    capacitors(b, c, Math.max(rng.int(lo, hi), req.roomType === 'elite' ? 1 : 0), req.roomType === 'elite' ? l.tags.center : undefined);
  } else if (req.roomType !== 'start') smashables(b, edge, ['vr_amphora'], rng.int(1, 2));
  if (fight || req.roomType === 'event') courtiers(b, rng.int(t.court[0], t.court[1]));
  const n = SPAWN_POINTS[req.roomType] ?? 0;
  if (n > 0) b.enemySpawns(n);
  soft(b, c, t, edge, !fight);
  hazards(b, c, t, sluice);
  for (const i of c.islands) for (const k of [-0.7, 0.7]) addProp(l, 'vr_treasure_coffer', i.x + k, i.y, { rot: Math.PI / 2, variant: rng.int(0, 255) });
  void finds;
  const out = b.finish();
  marks(b, c);
  return out;
}

/** Hidden doors and alcoves go into the side wall that costs the drawing least. */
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
}
function protectDisc(b: RoomBuilder, p: Point, r: number): void {
  const { l } = b;
  for (let y = Math.floor(p.y - r); y <= p.y + r; y++) for (let x = Math.floor(p.x - r); x <= p.x + r; x++) if (x > 0 && y > 0 && x < l.w && y < l.h && l.tiles[y * l.w + x] !== Tile.Pit) b.protect[y * l.w + x] = 1;
}

/** Stations of the room types; tags as in docs/WORLD_GUIDE.md. */
function stations(b: RoomBuilder, c: Composition, t: VrTheme): void {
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
      // the drawing stays as it is: the elite only needs a free spot, not a cleared one
      const e = b.anchor('elite', p.x, p.y, 0);
      b.keepOut.push({ x: e.x, y: e.y, r: 2 });
      break;
    }
    case 'treasure': {
      const v = b.meta.variant;
      const p = put(v === 'cursed' ? 'chest_cursed' : v === 'rich' ? 'chest_rich' : 'chest', 'chest', 'chest', 1.4);
      light(p, v === 'cursed' ? 0x9a6be0 : t.style.light);
      break;
    }
    case 'merchant':
      light(put('merchant', 'merchant', 'merchant', 1.8), t.style.light, 1.3, 9);
      break;
    case 'shrine':
      light(put('shrine', 'shrine', 'shrine', 1.8), t.style.accent, 1.5, 10, 2.6);
      break;
    case 'secret':
      light(put('chest_rich', 'chest', 'chest', 1.4), t.style.accent, 1.3, 8);
      put('lore_tablet', 'lore0', 'lore0', 1.2);
      break;
    case 'rest':
      light(put('campfire_rest', 'rest', 'rest', 1.8), 0xff9a4a, 1.5, 10, 1);
      break;
    case 'challenge': {
      light(put('altar', 'altar', 'altar', 2.2), 0xff5a4a, 1.2, 8);
      const p = at('chest');
      b.anchor('chest', p.x, p.y, 1.4);
      break;
    }
    case 'event':
      light(put('altar', 'altar', 'altar', 2), t.style.accent, 1.2, 8);
      break;
    case 'story': {
      const npc = req.variant === 'npc';
      light(put(npc ? 'npc_spot' : 'memory_echo', 'story', 'story', 1.8), npc ? t.style.light : t.style.accent, 1.3, 9);
      put('lore_tablet', 'lore0', 'lore0', 1.2);
      put('lore_tablet', 'lore1', 'lore1', 1.2);
      break;
    }
    default:
      break;
  }
}

function stagePuzzle(b: RoomBuilder, c: Composition, t: VrTheme): void {
  if (b.meta.variant !== 'sluice') {
    stageRoom(b, { ...t.style, pillar: undefined });
    return;
  }
  const { l } = b;
  b.northGate('gate');
  for (const [spot, tag] of [['sluiceL', 'lock1'], ['sluiceR', 'lock2']]) {
    const p = c.spots[spot];
    const at = b.station('lever', tag, p.x, p.y, 1.4);
    addLight(l, at.x, at.y, t.style.accent, 0.9, 6, 1.6);
  }
  const off = b.meta.exits.length === 2 ? 0 : Math.round(l.w * 0.15);
  b.meta.interactables.push({ def: 'chest', x: Math.floor(b.cx) + 0.5 + off, y: 2.5, tag: 'chest', early: false });
}

/** Something to discover in the dead ends ('nook_*'). */
function placeFinds(b: RoomBuilder): number {
  let i = 0;
  for (const a of b.plan?.areas ?? []) {
    if (a.role !== 'nook' || !b.rng.chance(i === 0 ? 0.85 : 0.35)) continue;
    const x = Math.max(3, Math.min(b.l.w - 3, a.x));
    const y = Math.max(3, Math.min(b.l.h - 3, a.y));
    if (!b.mask[Math.floor(y) * b.l.w + Math.floor(x)] || hitsAny(b.keepOut, x, y, 1.1)) continue;
    const r = b.rng.next();
    const [def, tag] = r < 0.45 ? ['chest', 'nook_chest'] : r < 0.72 ? ['cage', 'nook_cage'] : ['lore_tablet', 'nook_lore'];
    b.station(def, `${tag}${i}`, x, y, 1.1);
    i++;
  }
  return i;
}

/** One wheel per room, beside its canal. The lever stays only if a current runs (see hazards). */
function sluiceWheel(b: RoomBuilder, c: Composition): Point | null {
  const spots = c.sluices.filter((p) => isWalkable(b.l, Math.floor(p.x), Math.floor(p.y)) && b.mask[cellOf(b.l, p)] && !hitsAny(b.keepOut, p.x, p.y, 0.7) && !hitsAny(b.fair, p.x, p.y, 1));
  if (spots.length === 0) return null;
  const p = b.rng.pick(spots);
  b.keepOut.push({ x: p.x, y: p.y, r: 2.2 });
  return p;
}

function landmark(b: RoomBuilder, c: Composition, t: VrTheme): void {
  const { l, rng } = b;
  if (!c.landmark) {
    if (b.req.roomType === 'combat' || b.req.roomType === 'elite') setTag(l, 'landmark', l.tags.center.x, l.tags.center.y);
    return;
  }
  const k = pickCluster(b, t.landmarks) as Cluster;
  placeCluster(b, k, c.landmark.x, c.landmark.y, { loose: true, fixed: true });
  b.keepOut.push({ x: c.landmark.x, y: c.landmark.y, r: k.r });
  setTag(l, 'landmark', c.landmark.x, c.landmark.y);
  void rng;
}

function scenes(b: RoomBuilder, c: Composition, t: VrTheme): void {
  const used = new Set<Cluster>();
  for (const p of c.scenes) {
    if (!isWalkable(b.l, Math.floor(p.x), Math.floor(p.y))) continue;
    const k = pickCluster(b, t.scenes.filter((v) => !used.has(v)));
    if (!k) return;
    used.add(k);
    placeCluster(b, k, p.x, p.y, { loose: true });
  }
}

/** Light, balustrades, growth. */
function soft(b: RoomBuilder, c: Composition, t: VrTheme, edge: Uint8Array, calm: boolean): void {
  const { l, rng } = b;
  rails(b, c.rafts, calm ? 0.3 : 0.4);
  const start = { x: (l.spawns[0].x + l.spawns[1].x) / 2, y: l.spawns[0].y - 0.5 };
  const goals = b.meta.gates.length > 0 ? [b.meta.anchors.gate_door ?? l.tags.center] : b.meta.exits;
  const paths = goals.map((g) => comfortablePath(b, edge, start, g)).filter((p) => p.length > 0);
  // the quay with the single lantern has exactly one
  if (c.id !== 'laternenkai') placeLamps(b, paths, 'vr_sunglass_lamp', t.lamp, calm ? 8 : 9, calm ? 4 : 9);
  banners(b, calm ? Math.min(2, t.banners) : t.banners);
  fringe(b, edge, { soft: t.soft, density: t.growth * (calm ? 0.7 : 1), max: calm ? 45 : 95 });
  backdrop(b, t.backdrop);
  if (c.id !== 'laternenkai') placeGlow(b, edge, undefined, t.glow, calm ? 2 : Math.max(3, Math.round(b.area / 170)));
  void rng;
}

function hazards(b: RoomBuilder, c: Composition, t: VrTheme, sluice: Point | null): void {
  const { l, rng, req } = b;
  deepWater(l);
  switch (req.roomType) {
    case 'combat':
    case 'elite': {
      const flowing = themeHazards(b, c, t, req);
      if (sluice) {
        // a dead wheel is still worth looking at
        if (flowing > 0) {
          b.interact('lever', 'sluice', sluice);
          addLight(l, sluice.x, sluice.y, 0x57c9c4, 0.8, 5, 1.4);
          wheelProp(b, sluice);
        } else wheelProp(b, sluice);
      }
      break;
    }
    case 'treasure':
      // the causeway comes up with the first low water
      flood(l, 12);
      break;
    case 'challenge':
      c.basins.forEach((r, i) => {
        const f = fairRect(b, r, 3);
        if (f) electrify(l, f, 0.4 + i * 1.5);
      });
      break;
    case 'puzzle':
      raftsOf(b, c, 1, 1);
      if (b.meta.variant === 'sluice')
        for (const r of c.lanes) {
          const f = fairRect(b, r);
          if (f) current(l, { ...f, dir: r.dir });
        }
      break;
    case 'event':
    case 'story':
      if (c.id === 'schleusenrad') for (const r of c.lanes) {
        const f = fairRect(b, r);
        if (f) current(l, { ...f, dir: r.dir });
      }
      break;
    default:
      break;
  }
  void rng;
}
/** The wheel itself leans against the nearest wall or stands at the water's edge. */
function wheelProp(b: RoomBuilder, p: Point): void {
  const { l } = b;
  for (const [dx, dy, rot] of [[0, -1, Math.PI / 2], [-1, 0, 0], [1, 0, Math.PI], [0, 1, -Math.PI / 2]]) {
    const x = p.x + dx * 1.7;
    const y = p.y + dy * 1.7;
    const tile = l.tiles[cellOf(l, { x, y })];
    if (tile === Tile.Wall || tile === Tile.Pit) {
      addProp(l, 'vr_sluice_wheel', x, y, { rot, scale: 0.8, variant: 0 });
      return;
    }
  }
}

/** Camera marks for the cutscenes of the region and the ford of the treasure room. */
function marks(b: RoomBuilder, c: Composition): void {
  const { l } = b;
  const m = b.meta;
  const stage = m.anchors.story ?? m.anchors.altar ?? m.anchors.shrine ?? m.anchors.chest ?? l.tags.center;
  if (c.spots.ford0) l.tags.ford0 = { ...c.spots.ford0 };
  if (b.req.roomType !== 'story' && b.req.roomType !== 'event') return;
  l.tags.p1 = { ...l.spawns[0] };
  l.tags.p2 = { ...l.spawns[1] };
  l.tags.boss = { ...(c.spots.boss ?? { x: stage.x, y: stage.y - 1.5 }) };
  l.tags.npc = { ...(c.spots.npc ?? { x: l.tags.center.x + 3, y: l.tags.center.y }) };
  l.tags.exit = { ...(m.exits[0] ?? { x: l.w / 2, y: 3 }) };
  for (const k of ['chair', 'seal']) if (c.spots[k]) l.tags[k] = { ...c.spots[k] };
}

registerRoomGen('gen_versunkenes_reich', buildVr);
