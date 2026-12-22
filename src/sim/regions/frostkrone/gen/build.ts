/**
 * 'gen_frostkrone': drawing → sealed pockets → spawns and doors → stations → finds → fixtures, fires, landmark, scenes,
 * cover → enemy spawn points → trees, drifts, light → hazards → validation and repair (docs/regions/frostkrone.md f).
 */
import type { RoomType } from '../../../../shared/ids';
import { Rng } from '../../../../shared/rng';
import { Tile, type RoomLayout } from '../../../api';
import { emptyPlan } from '../../../world/compose';
import { backdrop, comfortablePath, edgeField, fringe, pickCluster, placeCluster, placeCover, placeGlow, placeLamps, type Cluster } from '../../../world/dressing';
import { addLight, addProp, setTag, type Point } from '../../../world/grid';
import { RoomBuilder, getArena, registerRoomGen, type RoomRequest } from '../../../world/roomgen';
import { pickVariant, preStage, stageRoom } from '../../../world/staging';
import { hitsAny, isWalkable } from '../../../world/toolkit';
import { cellOf, propRadius, reach, sealedPockets, walkMask } from '../../../world/validate';
import { eisgruft, eisring, huette, kammer, lager, rast, schachbrett, vorsprung, zweifeuer } from './calm';
import { banners, people, placeFires, placeFixtures, smashables } from './dress';
import { cold, freezeFields, gusts, iceFloor, thinIce } from './hazards';
import { FkSite } from './site';
import { bote, camp, galerie, gruft, kapelle, schale, senke, spiegel, zug } from './story';
import { themeMix, themeOf, type FkTheme, type SizeRange } from './themes';
import { blockedWays, secureWays } from './ways';

interface Drawing {
  id: string;
  draw: (s: FkSite) => void;
  size: SizeRange;
  /** Drawn for one handedness only. */
  fixed?: boolean;
  darkness?: number;
  weather?: string;
}

const CALM: Partial<Record<RoomType, Drawing>> = {
  start: { id: 'rast', draw: rast, size: [27, 30, 20, 22] },
  merchant: { id: 'lager', draw: lager, size: [31, 35, 22, 25], weather: 'snow_still' },
  shrine: { id: 'eisring', draw: eisring, size: [27, 30, 25, 28], weather: 'diamond_dust' },
  secret: { id: 'eisgruft', draw: eisgruft, size: [27, 30, 25, 28], weather: '', darkness: 0.3 },
  challenge: { id: 'schachbrett', draw: schachbrett, size: [40, 44, 28, 31] },
  rest: { id: 'huette', draw: huette, size: [30, 33, 23, 25], weather: '', darkness: 0.2 },
  puzzle: { id: 'zweifeuer', draw: zweifeuer, size: [38, 42, 29, 31], weather: 'snow_still' },
};
const VORSPRUNG: Drawing = { id: 'vorsprung', draw: vorsprung, size: [34, 38, 27, 30], weather: 'snow_still' };
const KAMMER: Drawing = { id: 'kammer', draw: kammer, size: [33, 37, 26, 29] };

const STAGINGS: Record<string, Drawing> = {
  camp_snow: { id: 'camp', draw: camp, size: [32, 36, 23, 26], weather: 'snow_still' },
  frozen_procession: { id: 'zug', draw: zug, size: [42, 46, 24, 26], weather: 'snow_still', darkness: 0 },
  frozen_chapel: { id: 'kapelle', draw: kapelle, size: [36, 40, 27, 30], darkness: 0.2 },
  ice_gallery: { id: 'galerie', draw: galerie, size: [44, 48, 25, 27], darkness: 0.2 },
  crypt_ice: { id: 'gruft', draw: gruft, size: [34, 38, 28, 31], darkness: 0.15, weather: 'snow_still' },
  frozen_messenger: { id: 'bote', draw: bote, size: [34, 38, 24, 27], weather: 'snow_still', darkness: 0 },
  brazier_rest: { id: 'schale', draw: schale, size: [31, 35, 23, 26] },
  ice_mirror: { id: 'spiegel', draw: spiegel, size: [33, 37, 26, 29], darkness: 0.1, weather: 'diamond_dust' },
  lantern_snow: { id: 'senke', draw: senke, size: [27, 30, 20, 22], darkness: 0.3, weather: 'snow_still' },
};
const NEUTRAL: Drawing = { id: 'schale', draw: schale, size: [31, 35, 23, 26] };

const FIGHTS: readonly RoomType[] = ['combat', 'elite'];
const SPAWN_POINTS: Partial<Record<RoomType, number>> = { combat: 24, elite: 26, treasure: 8, event: 8, challenge: 16 };
const FIRE = 0xffa35a;

function chooseTheme(req: RoomRequest, rng: Rng): FkTheme {
  return themeOf(req.theme ?? rng.weighted(themeMix(req.expeditionId), (m) => m[1])?.[0] ?? 'fk_nordpass');
}
function chooseDrawing(req: RoomRequest, t: FkTheme, rng: Rng): Drawing {
  if (req.roomType === 'story' || req.roomType === 'event') return STAGINGS[req.staging ?? ''] ?? NEUTRAL;
  if (req.roomType === 'treasure') return t.roofed ? KAMMER : VORSPRUNG;
  return CALM[req.roomType] ?? (rng.weighted(t.fights, (f) => f.w) ?? t.fights[0]);
}

export function buildFk(req: RoomRequest): RoomLayout {
  // the hall after the fight is the hall of the fight
  const hall = req.roomType === 'story' && req.staging === 'crypt_ice_after' ? getArena('arena_ylvara') : undefined;
  if (hall) return hall(req);
  const pick = new Rng(req.seed ^ 0x3f0c1d77);
  const t = chooseTheme(req, pick);
  const d = chooseDrawing(req, t, pick);
  const fight = FIGHTS.includes(req.roomType);
  const more = req.roomType === 'elite' ? 2 : 0;
  // half of the crevasses lie under a roof of ice
  const cave = t.id === 'fk_gletscherspalte' && fight && pick.chance(0.5);
  const b = new RoomBuilder(req, pick.int(d.size[0], d.size[1]) + more, pick.int(d.size[2], d.size[3]) + more, { theme: t.id, darkness: d.darkness ?? (cave ? 0.3 : t.darkness) });
  const { l, rng } = b;
  l.weather = d.weather ?? (cave ? '' : rng.weighted(t.weather, (v) => v[1])?.[0] ?? '');
  const s = new FkSite(l, rng, req.exits, d.id, cave);
  s.roofed = t.roofed;
  d.draw(s);
  s.tidy();
  if (!d.fixed && rng.chance(0.5)) s.flip();
  const c = s.c;
  const plan = emptyPlan(d.id);
  plan.spawn = c.spawn;
  plan.exits = c.exits;
  plan.areas = c.areas;
  b.plan = plan;

  const puzzle = req.roomType === 'puzzle';
  if (puzzle && !req.variant && rng.chance(0.4)) b.meta.variant = 'braziers';
  else if (puzzle && req.variant !== 'braziers') preStage(b, t.style);
  else b.meta.variant = req.roomType === 'rest' ? 'campfire' : pickVariant(b);
  // the endurance test takes place in the storm
  const storm = req.roomType === 'challenge' && b.meta.variant === 'survive';
  if (storm) l.weather = 'blizzard';
  const twin = puzzle && b.meta.variant === 'braziers';
  pockets(b, s);
  b.spawnsAndExits();
  if (twin) stageFires(b, t);
  else if (puzzle) stageRoom(b, { ...t.style, pillar: undefined });
  else stations(b, s, t);
  const open = fight || req.roomType === 'challenge';
  if (open) placeFinds(b);
  placeFixtures(b, s);
  if (twin || !puzzle) placeFires(b, s, open || twin, twin ? 2 : req.roomType === 'elite' || b.l.w >= 36 ? 4 : 2);
  b.refreshMask();
  lanterns(b, s);
  landmark(b, s, t);
  scenes(b, s, t);
  const edge = edgeField(l);
  if (open) {
    placeCover(b, edge, t.cover, 80, 9);
    smashables(b, edge, t.breakables, rng.int(t.smash[0], t.smash[1]));
    people(b, rng.int(t.people[0], t.people[1]));
  } else if (req.roomType !== 'start') smashables(b, edge, ['urn', 'crate'], rng.int(1, 2));
  const n = SPAWN_POINTS[req.roomType] ?? 0;
  if (n > 0) {
    b.enemySpawns(n);
    // nobody starts on something that breaks or inside a rock (the repair would take the rock away)
    const near = reach(l, walkMask(l), l.spawns[0]);
    const all = reach(l, walkMask(l, undefined, true), l.spawns[0]);
    const size = (m: Uint8Array): number => m.reduce((v, c) => v + c, 0);
    // something still bars the way (the repair will open it): then everything behind it counts too
    const free = size(near) > size(all) * 0.7 ? near : walkMask(l).map((v, i) => v & all[i]);
    b.meta.enemySpawns = b.meta.enemySpawns.filter((p) => free[cellOf(l, p)] === 1 && l.tiles[cellOf(l, p)] !== Tile.Bridge);
    if (fight && b.meta.enemySpawns.length < 12) moreEntries(b, free, 12);
  }
  soft(b, s, t, edge, !open);
  secureWays(b, [...s.fires, ...s.c.areas.filter((a) => a.role === 'nook')]);
  hazards(b, s, t, storm);
  const out = b.finish();
  marks(b, s);
  if (fight) rewardSpots(b);
  return out;
}

/** What drops at the centre after a fight lands beside the landmark, never inside it: firm, open, in reach. */
function rewardSpots(b: RoomBuilder): void {
  const { l, meta } = b;
  const mask = walkMask(l);
  const free = reach(l, mask, l.spawns[0]);
  const beside = (p: Point): Point => {
    let best = p;
    let bd = Infinity;
    for (let y = 2; y < l.h - 2; y++) {
      for (let x = 2; x < l.w - 2; x++) {
        const d = (x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2;
        if (d >= bd) continue;
        let ok = true;
        for (let k = 0; ok && k < 9; k++) {
          const i = (y + Math.floor(k / 3) - 1) * l.w + x + (k % 3) - 1;
          ok = free[i] === 1 && l.tiles[i] !== Tile.Cracked && l.tiles[i] !== Tile.Bridge;
        }
        if (!ok) continue;
        bd = d;
        best = { x: x + 0.5, y: y + 0.5 };
      }
    }
    return best;
  };
  l.tags.center = beside(l.tags.center);
  if (!meta.anchors.elite) return;
  meta.anchors.elite = beside(meta.anchors.elite);
  l.tags.elite = { ...meta.anchors.elite };
}

/** Hidden doors and alcoves go into the side wall that costs the drawing least. */
function pockets(b: RoomBuilder, s: FkSite): void {
  const { l, req, rng } = b;
  const kind = req.secretExit ? 'exit' : FIGHTS.includes(req.roomType) || req.roomType === 'event' || req.roomType === 'treasure' ? 'alcove' : null;
  if (!kind || (kind === 'alcove' && !rng.chance(0.16))) return;
  const cost = (left: boolean): number => {
    let n = 0;
    for (let y = Math.floor(l.h / 2) - 5; y <= l.h / 2 + 4; y++) for (let k = 1; k <= 6; k++) {
      const t = l.tiles[y * l.w + (left ? k : l.w - 1 - k)];
      if (t !== Tile.Wall && t !== Tile.Pit && t !== Tile.Void) n++;
    }
    const x = left ? 4 : l.w - 4;
    for (const a of s.c.areas) if (a.role === 'nook' && Math.abs(a.x - x) < 5 && Math.abs(a.y - l.h / 2) < 6) n += 30;
    if (b.meta.anchors.barrier_door && b.meta.anchors.barrier_door.x < l.w / 2 === left) n += 999;
    for (const p of [...Object.values(s.c.spots), s.c.spawn]) if (Math.abs(p.x - x) < 6 && Math.abs(p.y - l.h / 2) < 7) n += 60;
    return n;
  };
  b.secret(kind, cost(true) <= cost(false) ? 'left' : 'right');
}

/** Stations of the room types; tags as in docs/WORLD_GUIDE.md. */
function stations(b: RoomBuilder, s: FkSite, t: FkTheme): void {
  const { l, req } = b;
  const at = (tag: string): Point => s.c.spots[tag] ?? l.tags.center;
  const put = (def: string, tag: string, spot: string, pad = 1.6, early = true): Point => {
    const p = at(spot);
    return b.station(def, tag, p.x, p.y, pad, early);
  };
  const light = (p: Point, color: number, k = 1.2, r = 8, z = 2.2): void => void addLight(l, p.x, p.y, color, k, r, z, 0.08);
  switch (req.roomType) {
    case 'start':
      b.meta.anchors.portal = { x: (l.spawns[0].x + l.spawns[1].x) / 2, y: l.spawns[0].y };
      light(b.meta.anchors.portal, t.style.accent, 1.1, 7);
      break;
    case 'elite': {
      const p = s.c.areas.find((a) => a.role === 'heart') ?? l.tags.center;
      const e = b.anchor('elite', p.x, p.y, 0);
      b.keepOut.push({ x: e.x, y: e.y, r: 2 });
      break;
    }
    case 'treasure': {
      const v = b.meta.variant;
      // behind the slabs of ice the chest is only reachable after somebody has broken them
      const p = put(v === 'cursed' ? 'chest_cursed' : v === 'rich' ? 'chest_rich' : 'chest', 'chest', 'chest', 1.3, !t.roofed);
      light(p, v === 'cursed' ? 0x9a6be0 : FIRE);
      break;
    }
    case 'merchant':
      light(put('merchant', 'merchant', 'merchant', 1.8), FIRE, 1.3, 9);
      break;
    case 'shrine':
      light(put('shrine', 'shrine', 'shrine', 1.8), t.style.accent, 1.5, 10, 2.6);
      break;
    case 'secret':
      light(put('chest_rich', 'chest', 'chest', 1.4, false), t.style.accent, 1.3, 8);
      put('lore_tablet', 'lore0', 'lore0', 1.2);
      break;
    case 'rest':
      light(put('campfire_rest', 'rest', 'rest', 1.8), 0xff9a4a, 1.6, 11, 1);
      break;
    case 'challenge': {
      light(put('altar', 'altar', 'altar', 2), 0xff5a4a, 1.2, 8);
      const p = at('chest');
      b.anchor('chest', p.x, p.y, 1.4);
      break;
    }
    case 'event':
      light(put('altar', 'altar', 'altar', 1.8), s.c.id === 'senke' ? 0xffd27a : t.style.accent, s.c.id === 'senke' ? 1.8 : 1.2, 8);
      break;
    case 'story': {
      const npc = req.variant === 'npc';
      light(put(npc ? 'npc_spot' : 'memory_echo', 'story', 'story', 1.8), npc ? FIRE : t.style.accent, 1.3, 9);
      put('lore_tablet', 'lore0', 'lore0', 1.2);
      put('lore_tablet', 'lore1', 'lore1', 1.2);
      break;
    }
    default:
      break;
  }
}

/** Soul puzzle „Zwei Feuerschalen“: only the gate and the chest behind it; the bowls belong to the drawing. */
function stageFires(b: RoomBuilder, t: FkTheme): void {
  const { l } = b;
  b.northGate('gate');
  addLight(l, l.w / 2, 8.5, t.style.accent, 1.1, 7, 2.4);
  const off = b.meta.exits.length === 2 ? 0 : Math.round(l.w * 0.15);
  b.meta.interactables.push({ def: 'chest', x: Math.floor(b.cx) + 0.5 + off, y: 2.5, tag: 'chest', early: false });
}

/** Something to discover in the dead ends ('nook_*'). */
function placeFinds(b: RoomBuilder): void {
  let i = 0;
  for (const a of b.plan?.areas ?? []) {
    if (a.role !== 'nook' || !b.rng.chance(i === 0 ? 0.85 : 0.4)) continue;
    let x = Math.max(3, Math.min(b.l.w - 3, a.x));
    let y = Math.max(3, Math.min(b.l.h - 3, a.y));
    let ok = false;
    for (let r = 0; r <= a.rx && !ok; r += 0.7) for (let k = 0; k < 8 && !ok; k++) {
      const px = x + Math.cos(k * 0.785) * r;
      const py = y + Math.sin(k * 0.785) * r;
      const c = Math.floor(py) * b.l.w + Math.floor(px);
      if (!b.mask[c] || b.l.tiles[c] === Tile.Cracked || b.l.tiles[c] === Tile.Bridge || hitsAny(b.keepOut, px, py, 0.9)) continue;
      ok = true;
      x = px;
      y = py;
    }
    if (!ok) continue;
    const r = b.rng.next();
    const [def, tag] = r < 0.45 ? ['chest', 'nook_chest'] : r < 0.72 ? ['cage', 'nook_cage'] : ['lore_tablet', 'nook_lore'];
    b.station(def, `${tag}${i}`, x, y, 0.8);
    i++;
  }
}

function landmark(b: RoomBuilder, s: FkSite, t: FkTheme): void {
  const { l } = b;
  const at = s.c.landmark;
  if (!at) {
    if (FIGHTS.includes(b.req.roomType)) setTag(l, 'landmark', l.tags.center.x, l.tags.center.y);
    return;
  }
  const k = pickCluster(b, t.landmarks) as Cluster;
  const marks = [l.props.length, l.lights.length, b.keepOut.length];
  const pockets = (): number => sealedPockets(l, []).length;
  const before = blockedWays(b);
  const sealed = pockets();
  // the drawing names a place; if the piece would block a way there it stands a step beside it
  for (const [ox, oy] of [[0, 0], [2, 0], [-2, 0], [0, -2], [0, 2], [3, -2], [-3, -2], [3, 2], [-3, 2], [0, 0]]) {
    const x = at.x + ox;
    const y = at.y + oy;
    placeCluster(b, k, x, y, { loose: true, fixed: true });
    const stands = l.props.slice(marks[0]).some((p) => propRadius(p.def) > 0.6 && Math.hypot(p.x - x, p.y - y) < 1.2) || t.id === 'fk_gefrorener_zug';
    if (stands && blockedWays(b) <= before && pockets() <= sealed) {
      b.keepOut.push({ x, y, r: k.r });
      setTag(l, 'landmark', x, y);
      return;
    }
    l.props.length = marks[0];
    l.lights.length = marks[1];
    b.keepOut.length = marks[2];
  }
  setTag(l, 'landmark', at.x, at.y);
}
function scenes(b: RoomBuilder, s: FkSite, t: FkTheme): void {
  const used = new Set<Cluster>();
  for (const p of s.c.scenes) {
    if (!isWalkable(b.l, Math.floor(p.x), Math.floor(p.y))) continue;
    const k = pickCluster(b, t.scenes.filter((v) => !used.has(v)));
    if (!k) return;
    used.add(k);
    placeCluster(b, k, p.x, p.y, { loose: true });
  }
}

/** Crowded rooms: further entry points on whatever firm ground is left. */
function moreEntries(b: RoomBuilder, free: Uint8Array, want: number): void {
  const { l, rng, meta } = b;
  for (let t = 0; t < 900 && meta.enemySpawns.length < want; t++) {
    const i = rng.int(0, free.length - 1);
    const x = (i % l.w) + 0.5;
    const y = Math.floor(i / l.w) + 0.5;
    if (!free[i] || !b.mask[i] || (l.tiles[i] !== Tile.Floor && l.tiles[i] !== Tile.FloorAlt)) continue;
    if (Math.hypot(x - l.spawns[0].x, y - l.spawns[0].y) < 8 || meta.enemySpawns.some((e) => Math.hypot(e.x - x, e.y - y) < 2)) continue;
    meta.enemySpawns.push({ x, y });
  }
}

/** Trees and rocks beyond the edge, drifts in the corners, light. */
function soft(b: RoomBuilder, s: FkSite, t: FkTheme, edge: Uint8Array, calm: boolean): void {
  const { l } = b;
  const start = { x: (l.spawns[0].x + l.spawns[1].x) / 2, y: l.spawns[0].y - 0.5 };
  const goals = b.meta.gates.length > 0 ? [b.meta.anchors.gate_door ?? l.tags.center] : b.meta.exits;
  const paths = goals.map((g) => comfortablePath(b, edge, start, g)).filter((p) => p.length > 0);
  // one lantern in the snow is one lantern
  if (s.c.id !== 'senke' && t.lamp) placeLamps(b, paths, t.lamp, FIRE, calm ? 9 : 12, calm ? 3 : 4);
  banners(b, calm ? Math.min(3, t.banners) : t.banners);
  fringe(b, edge, { soft: t.soft, density: t.growth * (calm ? 0.8 : 1), max: calm ? 30 : 55 });
  backdrop(b, t.backdrop);
  if (s.c.id !== 'senke') placeGlow(b, edge, undefined, t.glow, calm ? 2 : Math.max(3, Math.round(b.area / 180)));
}

function hazards(b: RoomBuilder, s: FkSite, t: FkTheme, storm: boolean): void {
  const { l, req } = b;
  const fight = FIGHTS.includes(req.roomType);
  const more = req.roomType === 'elite' ? 1 : 0;
  // the first rooms of an expedition explain one thing at a time
  const quiet = fight && req.layer !== undefined && req.layer <= 1;
  if (fight) {
    iceFloor(b, s);
    thinIce(b, s, (t.icicles || s.cave) && !quiet);
    if (t.fields[1] > 0 && !quiet) freezeFields(b, s, t.fields[0], Math.min(s.fields.length, t.fields[1] + more));
    if (t.aura && !s.cave) {
      cold(l);
      gusts(l);
    }
  } else if (req.roomType === 'challenge') {
    iceFloor(b, s);
    if (storm) {
      cold(l);
      gusts(l);
    } else freezeFields(b, s, s.fields.length, s.fields.length);
  } else if (req.roomType === 'treasure' || req.roomType === 'puzzle') {
    iceFloor(b, s);
    thinIce(b, s, false);
  } else if (req.roomType === 'shrine' || s.c.id === 'spiegel' || s.c.id === 'gruft' || s.c.id === 'galerie') iceFloor(b, s);
}

/** Camera marks for the cutscenes and the places the staging of an event refers to. */
function marks(b: RoomBuilder, s: FkSite): void {
  const { l, meta: m } = b;
  if (b.req.roomType !== 'story' && b.req.roomType !== 'event') return;
  const stage = m.anchors.story ?? m.anchors.altar ?? l.tags.center;
  l.tags.p1 = { ...l.spawns[0] };
  l.tags.p2 = { ...l.spawns[1] };
  l.tags.boss = { ...(s.c.spots.coffin ?? { x: stage.x, y: stage.y - 1.5 }) };
  l.tags.npc = { ...(s.c.spots.npc ?? { x: l.tags.center.x + 3, y: l.tags.center.y }) };
  l.tags.exit = { ...(m.exits[0] ?? { x: l.w / 2, y: 3 }) };
  for (const k of ['joss', 'coffin']) if (s.c.spots[k]) l.tags[k] = { ...s.c.spots[k] };
}

/** Lanterns the players can light during the funeral procession (E-R6). */
function lanterns(b: RoomBuilder, s: FkSite): void {
  const { l } = b;
  const before = blockedWays(b);
  for (const k of ['lantern1', 'lantern2', 'lantern3']) {
    const p = s.c.spots[k];
    if (!p) continue;
    const n = l.props.length;
    for (const [ox, oy] of [[0, 0], [0, -1], [1.5, 0], [-1.5, 0], [0, 1], [3, 0], [-3, 0], [1.5, -5.5], [-1.5, -5.5]]) {
      const x = p.x + ox;
      const y = p.y + oy;
      if (!isWalkable(l, Math.floor(x), Math.floor(y)) || hitsAny(b.keepOut, x, y, 0.2)) continue;
      addProp(l, 'fk_lantern_procession', x, y, { rot: 0 });
      if (blockedWays(b) <= before) {
        addLight(l, x, y, FIRE, 0.7, 5, 1.2, 0.1);
        l.tags[k] = { x, y };
        b.keepOut.push({ x, y, r: 1.2 });
        break;
      }
      l.props.length = n;
    }
  }
}

registerRoomGen('gen_frostkrone', buildFk);
