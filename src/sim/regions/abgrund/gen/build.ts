/**
 * 'gen_abgrund': drawing → brittle rims → sealed pockets → spawns and doors → stations → finds → fixtures → hazards that
 * need room → landmark, scenes, cover → entry points → light, litter, drifting things → validation and repair
 * (docs/regions/abgrund.md, section f). Outside the mirror halls no room has walls: where the ground ends, the void begins.
 */
import type { RoomType } from '../../../../shared/ids';
import { Rng } from '../../../../shared/rng';
import { Tile, type RoomLayout } from '../../../api';
import { emptyPlan } from '../../../world/compose';
import { comfortablePath, edgeField, pickCluster, placeCluster, placeCover, placeGlow, placeLamps, type Cluster } from '../../../world/dressing';
import { addLight, addProp, setTag, type Point } from '../../../world/grid';
import { RoomBuilder, getArena, registerRoomGen, type RoomRequest } from '../../../world/roomgen';
import { pickVariant } from '../../../world/staging';
import { hitsAny, isWalkable } from '../../../world/toolkit';
import { cellOf, propRadius, sealedPockets } from '../../../world/validate';
import { ankerring, ankunft, gelaender, insel, kettenprobe, nische, plattenprobe, scholle, spiegelpaar, zwillingsinseln } from './calm';
import { drift, litter, placeFixtures, smashables } from './dress';
import { kampfinsel } from './elite';
import { bells, bubbles, fields, gravity, panels, pylons, voidEdge, steadyPanels } from './hazards';
import { AbSite, F, PAVE, PIT, SPAN, WALL } from './site';
import { chainPit, echoBridge, floatingAltar, floatingRuin, lanternEdge, mirrorHall, pulpitVoid, twinDoors, whisperNiche } from './story';
import { STYLE, lookOf, themeMix, type AbTheme, type SizeRange } from './themes';
import { entries, openWays, secureCracks } from './ways';

interface Drawing {
  id: string;
  draw: (s: AbSite) => void;
  size: SizeRange;
  /** Closed hall instead of an island. */
  hall?: boolean;
  /** Mirrored bridges and gates have to stay in the middle. */
  fixed?: boolean;
  weather?: string;
}

const CALM: Partial<Record<RoomType, Drawing>> = {
  start: { id: 'ankunft', draw: ankunft, size: [30, 34, 22, 25] },
  treasure: { id: 'scholle', draw: scholle, size: [34, 38, 24, 28] },
  merchant: { id: 'nische', draw: nische, size: [31, 35, 23, 26], weather: 'stillness' },
  shrine: { id: 'ankerring', draw: ankerring, size: [32, 36, 26, 29], weather: 'stillness' },
  secret: { id: 'insel', draw: insel, size: [31, 34, 25, 28] },
  rest: { id: 'gelaender', draw: gelaender, size: [28, 32, 26, 29], weather: 'stillness' },
};
const PLATES: Drawing = { id: 'zwillingsinseln', draw: zwillingsinseln, size: [38, 42, 28, 30], fixed: true };
const CRYSTALS: Drawing = { id: 'spiegelpaar', draw: spiegelpaar, size: [40, 44, 28, 30], fixed: true };
const TILES: Drawing = { id: 'plattenprobe', draw: plattenprobe, size: [38, 42, 28, 30], hall: true };
const CHAIN: Drawing = { id: 'kettenprobe', draw: kettenprobe, size: [38, 42, 30, 33] };
const ELITE: Drawing = { id: 'kampfinsel', draw: kampfinsel, size: [40, 46, 34, 38] };

const STAGINGS: Record<string, Drawing> = {
  echo_bridge: { id: 'echo_bridge', draw: echoBridge, size: [32, 36, 36, 38], weather: 'stillness' },
  floating_ruin: { id: 'floating_ruin', draw: floatingRuin, size: [36, 40, 27, 30], weather: 'stillness' },
  chain_pit: { id: 'chain_pit', draw: chainPit, size: [36, 40, 29, 32], weather: 'stillness' },
  mirror_hall: { id: 'mirror_hall', draw: mirrorHall, size: [34, 38, 25, 28], hall: true, weather: '' },
  pulpit_void: { id: 'pulpit_void', draw: pulpitVoid, size: [34, 38, 35, 38], weather: 'stillness' },
  floating_altar: { id: 'floating_altar', draw: floatingAltar, size: [36, 40, 28, 31] },
  twin_doors: { id: 'twin_doors', draw: twinDoors, size: [35, 39, 27, 30] },
  whisper_niche: { id: 'whisper_niche', draw: whisperNiche, size: [35, 39, 27, 30] },
  lantern_edge: { id: 'lantern_edge', draw: lanternEdge, size: [35, 39, 24, 27] },
};
const NEUTRAL = STAGINGS.floating_altar;
const STAGES: Record<string, number> = { ab_exp1: 1, ab_exp2: 2, ab_exp3: 3 };
const FIGHTS: readonly RoomType[] = ['combat', 'elite'];
const SPAWN_POINTS: Partial<Record<RoomType, number>> = { combat: 24, elite: 24, treasure: 8, event: 8, challenge: 16 };
const FIRE = 0xffa35a;
const RIFT = 0x7a4fd0;

function choose(req: RoomRequest, rng: Rng): { t: AbTheme; d: Drawing; variant: string } {
  let t = lookOf(req.theme ?? rng.weighted(themeMix(req.expeditionId, req.layer ?? 5), (m) => m[1])?.[0] ?? 'ab_rand');
  let variant = req.variant ?? '';
  let d: Drawing;
  switch (req.roomType) {
    case 'combat':
      d = rng.weighted(t.fights, (f) => f.w) ?? t.fights[0];
      break;
    case 'elite':
      d = t.hall ? (rng.weighted(t.fights, (f) => f.w) ?? t.fights[0]) : ELITE;
      break;
    case 'story':
    case 'event':
      d = STAGINGS[req.staging ?? ''] ?? NEUTRAL;
      break;
    case 'puzzle':
      if (variant !== 'plates' && variant !== 'crystals') variant = t.hall || rng.chance(0.4) ? 'crystals' : 'plates';
      d = variant === 'crystals' ? CRYSTALS : PLATES;
      break;
    case 'challenge':
      d = t.hall || (t.id !== 'ab_kettengrube' && rng.chance(0.5)) ? TILES : CHAIN;
      break;
    default:
      d = CALM[req.roomType] ?? NEUTRAL;
  }
  // a hall belongs under a roof, an island into the open
  if (d.hall) t = lookOf('ab_spiegelhalle');
  else if (t.hall && !FIGHTS.includes(req.roomType)) t = lookOf('ab_schwebende_ruinen');
  return { t, d, variant };
}

/** Shares of void_drift, echo_rain, gravity_storm (fights only) and stillness, before and after the seal. */
const WEATHER = [55, 20, 15, 10] as const;
const WEATHER_AFTER = [36, 14, 10, 40] as const;

function weatherOf(req: RoomRequest, d: Drawing, t: AbTheme, stage: number, rng: Rng): string {
  if (d.weather !== undefined) return d.weather;
  if (t.hall) return '';
  const storm = stage > 1 && (req.layer ?? 9) > 3 && FIGHTS.includes(req.roomType);
  // with the seal back in place the abyss is quiet in two of five rooms
  const w = req.flags?.has('seal_6_restored') ? WEATHER_AFTER : WEATHER;
  return rng.weighted([['void_drift', w[0]], ['echo_rain', w[1]], ['gravity_storm', storm ? w[2] : 0], ['stillness', w[3]]] as const, (v) => v[1])?.[0] ?? 'void_drift';
}

export function buildAb(req: RoomRequest): RoomLayout {
  // after the last verse the pulpit stays what the fight has left of it
  const after = req.roomType === 'story' && req.staging === 'pulpit_void_after' ? getArena('arena_stimme_der_leere') : undefined;
  if (after) return after(req);
  const pick = new Rng(req.seed ^ 0x2b7e1516);
  const { t, d, variant } = choose(req, pick);
  const stage = STAGES[req.expeditionId ?? ''] ?? 2;
  const fight = FIGHTS.includes(req.roomType);
  const open = fight || req.roomType === 'challenge';
  const more = req.roomType === 'elite' && t.hall ? 2 : 0;
  const b = new RoomBuilder(req, pick.int(d.size[0], d.size[1]) + more, pick.int(d.size[2], d.size[3]) + (t.hall ? more : 0), { theme: t.id, darkness: fight ? t.darkness : t.darkness * 0.6 });
  const { l, rng } = b;
  l.weather = weatherOf(req, d, t, stage, pick);
  const s = new AbSite(l, rng, req.exits, d.id);
  d.draw(s);
  smooth(l);
  if (!d.fixed && rng.chance(0.5)) s.flip();
  const c = s.c;
  if (fight && t.crumble > 0) s.crumble(t.crumble, [c.spawn, ...c.exits, ...s.fields, ...s.spans.flatMap((p) => [p.a, p.b])]);
  if (c.spots.brittle) brittle(s, c.spots.brittle);
  const plan = emptyPlan(d.id);
  plan.spawn = c.spawn;
  plan.exits = c.exits;
  plan.areas = c.areas;
  b.plan = plan;
  b.meta.variant = variant || pickVariant(b);
  pockets(b, s);
  const before = l.tiles.slice();
  b.spawnsAndExits();
  if (!t.hall) openRim(b, before);
  if (req.roomType === 'puzzle') lightBridge(b, s);
  stations(b, s, t);
  if (open) finds(b);
  placeFixtures(b, s);
  b.refreshMask();
  hazards(b, s, t, stage);
  landmark(b, s, t);
  scenes(b, s, t);
  if (open) {
    placeCover(b, edgeField(l), t.cover, t.coverArea, 8);
    smashables(b, t.breakables, rng.int(t.smash[0], t.smash[1]));
  } else if (req.roomType !== 'start' && req.roomType !== 'story') smashables(b, ['urn', 'crate'], rng.int(1, 2));
  openWays(b);
  const n = SPAWN_POINTS[req.roomType] ?? 0;
  if (n > 0) entries(b, n, l.hazards.filter((h) => h.def === 'hz_shifting_arena' || h.def === 'hz_teleport_field').map((h) => ({ x: h.x, y: h.y, r: Math.max(h.r, h.h ?? 0) })));
  soft(b, s, t, !open);
  steadyPanels(l);
  secureCracks(b);
  if (!t.hall) s.abyss(9);
  drift(b, s, t.drift);
  const out = b.finish();
  // the last repair may have had to take a bell: no echo without one
  for (let i = l.hazards.length - 1; i >= 0; i--) {
    const h = l.hazards[i];
    if (h.def === 'hz_echo_zone' && !l.props.some((p) => p.def === 'ab_echo_bell' && Math.hypot(p.x - h.x, p.y - h.y) < 0.5)) l.hazards.splice(i, 1);
  }
  marks(b, s);
  return out;
}

/** Straight edges yes, single teeth and pinholes no. */
function smooth(l: RoomLayout): void {
  const { w, h } = l;
  for (let pass = 0; pass < 2; pass++) {
    const src = l.tiles.slice();
    const ground = (i: number): boolean => src[i] !== PIT && src[i] !== WALL && src[i] !== Tile.Void;
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
      const i = y * w + x;
      const n = (ground(i - 1) ? 1 : 0) + (ground(i + 1) ? 1 : 0) + (ground(i - w) ? 1 : 0) + (ground(i + w) ? 1 : 0);
      if (src[i] === PIT && n >= 3) l.tiles[i] = src[i - 1] === SPAN || src[i + 1] === SPAN || src[i - w] === SPAN || src[i + w] === SPAN ? SPAN : F;
      else if ((src[i] === F || src[i] === PAVE) && n <= 1) l.tiles[i] = src[i - 1] === WALL || src[i + 1] === WALL || src[i - w] === WALL || src[i + w] === WALL ? WALL : PIT;
    }
  }
}
/** The bridge to the chest has seen better days (the second one holds). */
function brittle(s: AbSite, p: Point): void {
  s.each((x, y, t) => (t === SPAN && Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) < 3.4 ? Tile.Cracked : t));
}
/** Cells the builder closed because nobody can reach them are void here, not rock. Door frames stay. */
function openRim(b: RoomBuilder, before: Uint8Array): void {
  const { l } = b;
  for (let i = 0; i < l.tiles.length; i++) {
    if (l.tiles[i] !== WALL || before[i] === WALL || b.protect[i]) continue;
    const x = (i % l.w) + 0.5;
    const y = Math.floor(i / l.w);
    if (b.meta.exits.some((e) => Math.abs(e.x - x) < 2.6 && y < e.y && y > e.y - 3)) continue;
    l.tiles[i] = PIT;
  }
}

/** Hidden doors and alcoves hang where they cost the drawing least. */
function pockets(b: RoomBuilder, s: AbSite): void {
  const { l, req, rng } = b;
  const kind = req.secretExit ? 'exit' : FIGHTS.includes(req.roomType) || req.roomType === 'event' || req.roomType === 'treasure' ? 'alcove' : null;
  if (!kind || (kind === 'alcove' && !rng.chance(0.16))) return;
  const cost = (left: boolean): number => {
    let n = 0;
    for (let y = Math.floor(l.h / 2) - 5; y <= l.h / 2 + 4; y++) for (let k = 1; k <= 6; k++) {
      const t = l.tiles[y * l.w + (left ? k : l.w - 1 - k)];
      if (t !== WALL && t !== PIT) n++;
    }
    const x = left ? 4 : l.w - 4;
    for (const p of [...Object.values(s.c.spots), s.c.spawn, ...s.fields, ...s.c.exits]) if (Math.abs(p.x - x) < 5.5 && Math.abs(p.y - l.h / 2) < 7) n += 60;
    for (const a of s.c.areas) if (a.role === 'nook' && Math.abs(a.x - x) < 5 && Math.abs(a.y - l.h / 2) < 6) n += 30;
    return n;
  };
  b.secret(kind, cost(true) <= cost(false) ? 'left' : 'right');
}

/** Soul puzzle: the way north does not exist yet. Its cells are the gate; opened, they become a bridge. */
function lightBridge(b: RoomBuilder, s: AbSite): void {
  const { l, meta } = b;
  const gate = s.c.spots.gate;
  const front = s.c.spots.front;
  const gx = Math.floor(l.w / 2);
  // whatever the pipeline has built between the two shores is taken away again
  let top = 0;
  for (let y = Math.floor(gate.y); y < front.y; y++) if (l.tiles[y * l.w + gx] === PIT || l.tiles[y * l.w + gx] === SPAN) {
    top = y;
    break;
  }
  if (top === 0) top = Math.floor(gate.y);
  let foot = top;
  while (foot < l.h - 4 && (l.tiles[foot * l.w + gx] === PIT || l.tiles[foot * l.w + gx] === SPAN)) foot++;
  for (let y = top; y < foot; y++) for (let x = 0; x < l.w; x++) if (l.tiles[y * l.w + x] === SPAN && Math.abs(x - gx) < 12 && y < front.y - 1) l.tiles[y * l.w + x] = PIT;
  const cells: number[] = [];
  for (let y = top; y < foot; y++) for (let x = gx - 1; x <= gx + 1; x++) {
    const i = y * l.w + x;
    if (l.tiles[i] !== PIT) continue;
    cells.push(i);
  }
  const door = { x: gx + 0.5, y: foot + 1.5 };
  meta.gates.push({ tag: 'gate', x: gx + 0.5, y: (top + foot) / 2, cells });
  meta.anchors.gate_door = door;
  b.keepOut.push({ x: door.x, y: door.y, r: 2 }, { x: door.x, y: top - 1, r: 2 });
  meta.interactables.push({ def: 'chest', x: gx + 0.5 + (meta.exits.some((e) => Math.abs(e.x - gx - 0.5) < 2) ? 3 : 0), y: 6.5, tag: 'chest', early: false });
  addLight(l, gx + 0.5, top + 1, STYLE.accent, 1.2, 8, 1.2, 0.1);
  addLight(l, gx + 0.5, foot - 0.5, STYLE.accent, 1, 6, 1.2, 0.1);
  b.refreshMask();
}

/** Stations of the room types; tags as in docs/WORLD_GUIDE.md. */
function stations(b: RoomBuilder, s: AbSite, t: AbTheme): void {
  const { l, req } = b;
  const spot = (tag: string): Point => s.c.spots[tag] ?? l.tags.center;
  const put = (def: string, tag: string, name: string, pad = 1.4, early = true): Point => {
    const p = spot(name);
    return b.station(def, tag, p.x, p.y, pad, early);
  };
  const light = (p: Point, color: number, k = 1.2, r = 8, z = 2.2): void => void addLight(l, p.x, p.y, color, k, r, z, 0.08);
  switch (req.roomType) {
    case 'start': {
      const a = { x: (l.spawns[0].x + l.spawns[1].x) / 2, y: l.spawns[0].y };
      b.meta.anchors.portal = a;
      light(a, STYLE.accent, 1.1, 7);
      const c = spot('camp');
      addProp(l, 'campfire', c.x, c.y, { rot: 0 });
      addProp(l, 'banner', c.x - 2.4, c.y - 1.6, { rot: 0 });
      addProp(l, 'crate', c.x + 2, c.y - 1, { rot: 0.4 });
      light(c, 0xff9a4a, 1.3, 8, 1);
      b.keepOut.push({ x: c.x, y: c.y, r: 2.6 });
      break;
    }
    case 'elite': {
      const p = s.c.areas.find((a) => a.role === 'heart') ?? l.tags.center;
      const e = b.anchor('elite', p.x, p.y, 0);
      b.keepOut.push({ x: e.x, y: e.y, r: 2 });
      break;
    }
    case 'treasure': {
      const v = b.meta.variant;
      light(put(v === 'cursed' ? 'chest_cursed' : v === 'rich' ? 'chest_rich' : 'chest', 'chest', 'chest', 1.2), v === 'cursed' ? 0x9a6be0 : FIRE);
      break;
    }
    case 'merchant':
      light(put('merchant', 'merchant', 'merchant', 1.6), FIRE, 1.3, 9);
      break;
    case 'shrine':
      light(put('shrine', 'shrine', 'shrine', 1.6), STYLE.accent, 1.5, 10, 2.6);
      break;
    case 'secret':
      light(put('chest_rich', 'chest', 'chest', 1.2), STYLE.accent, 1.3, 8);
      put('lore_tablet', 'lore0', 'lore0', 1.1);
      break;
    case 'rest':
      b.meta.variant = 'campfire';
      light(put('campfire_rest', 'rest', 'rest', 1.6), 0xff9a4a, 1.6, 11, 1);
      break;
    case 'challenge': {
      light(put('altar', 'altar', 'altar', 1.6), 0xff5a4a, 1.2, 8);
      const p = spot('chest');
      b.anchor('chest', p.x, p.y, 1.2);
      break;
    }
    case 'puzzle': {
      const crystals = b.meta.variant === 'crystals';
      for (const k of [1, 2]) light(put(crystals ? 'soul_crystal' : 'plate', `${crystals ? 'crystal' : 'plate'}${k}`, `${crystals ? 'crystal' : 'plate'}${k}`, 1.4), STYLE.accent, 0.9, 6, 1.4);
      break;
    }
    case 'event':
      light(put('altar', 'altar', 'altar', 1.5), s.c.id === 'lantern_edge' ? 0xffd27a : STYLE.accent, 1.3, 8);
      break;
    case 'story': {
      const npc = req.variant === 'npc';
      light(put(npc ? 'npc_spot' : 'memory_echo', 'story', 'story', 1.4), npc ? FIRE : STYLE.accent, 1.3, 9);
      put('lore_tablet', 'lore0', 'lore0', 1.1);
      put('lore_tablet', 'lore1', 'lore1', 1.1);
      break;
    }
    default:
      break;
  }
  void t;
}

/** Something to discover in the dead ends ('nook_*'). */
function finds(b: RoomBuilder): void {
  let i = 0;
  for (const a of b.plan?.areas ?? []) {
    if (a.role !== 'nook' || !b.rng.chance(i === 0 ? 0.85 : 0.45)) continue;
    for (let k = 0; k < 17; k++) {
      const d = k === 0 ? 0 : k < 9 ? 0.8 : 1.6;
      const x = a.x + Math.cos(k * 0.785) * d;
      const y = a.y + Math.sin(k * 0.785) * d;
      const c = cellOf(b.l, { x, y });
      if (!b.mask[c] || b.l.tiles[c] === Tile.Cracked || b.l.tiles[c] === Tile.Bridge || hitsAny(b.keepOut, x, y, 0.9)) continue;
      const r = b.rng.next();
      const [def, tag] = r < 0.45 ? ['chest', 'nook_chest'] : r < 0.72 ? ['cage', 'nook_cage'] : ['lore_tablet', 'nook_lore'];
      b.station(def, `${tag}${i}`, x, y, 0);
      b.keepOut.push({ x, y, r: 1.4 });
      b.fair.push({ x, y, r: 1.2 });
      i++;
      break;
    }
  }
}

function hazards(b: RoomBuilder, s: AbSite, t: AbTheme, stage: number): void {
  const { l, req, rng } = b;
  const type = req.roomType;
  const layer = req.layer ?? 9;
  const quiet = layer <= 1; // the first rooms of an expedition explain one thing at a time
  if (type === 'start' || type === 'story' || type === 'event' || type === 'merchant' || type === 'shrine' || type === 'rest') {
    if (!t.hall) voidEdge(l);
    return;
  }
  voidEdge(l);
  if (type === 'treasure') return;
  if (type === 'secret') {
    fields(b, s, 1);
    return;
  }
  if (type === 'puzzle') return;
  if (type === 'challenge') {
    if (t.hall) panels(b, s);
    else {
      gravity(l);
      pylons(b, s, 1);
    }
    return;
  }
  if (type === 'elite' && !t.hall) {
    // exactly one danger besides the rim
    if (stage === 1) bubbles(b, s, 1, 1);
    else if (stage === 2) {
      gravity(l);
      pylons(b, s, 1);
    } else bells(b, s, 1);
    return;
  }
  // combat rooms and elite halls
  fields(b, s, quiet ? 1 : 3);
  if (s.bells.length > 0 && (t.hall || rng.chance(0.5))) bells(b, s, t.hall ? 2 : 1);
  else if (!quiet && (t.id !== 'ab_rand' || layer >= 3)) bubbles(b, s, t.id === 'ab_kanzel' ? 1 : rng.int(t.bubbles[0], t.bubbles[1]), stage === 1 ? 1 : t.slowShare);
  if (!t.hall) {
    const g = l.weather === 'gravity_storm' || (t.gravity === 'always' && !quiet) || (t.gravity === 'late' && stage > 1 && !quiet && rng.chance(0.5));
    if (g) gravity(l);
    if (s.pylons.length > 0) pylons(b, s, 2);
  }
  panels(b, s);
}

function blocked(b: RoomBuilder): number {
  return sealedPockets(b.l, b.meta.gates.flatMap((g) => g.cells).concat(b.meta.secretWalls.flatMap((v) => v.cells))).length;
}
function landmark(b: RoomBuilder, s: AbSite, t: AbTheme): void {
  const { l } = b;
  const at = s.c.landmark;
  if (!at) {
    if (FIGHTS.includes(b.req.roomType)) setTag(l, 'landmark', l.tags.center.x, l.tags.center.y);
    return;
  }
  const k = pickCluster(b, t.landmarks) as Cluster;
  const marks = [l.props.length, l.lights.length, b.keepOut.length];
  const before = blocked(b);
  for (const [ox, oy] of [[0, 0], [1.6, 0], [-1.6, 0], [0, -1.6], [0, 1.6], [2.4, -1.6], [-2.4, -1.6], [2.4, 1.6], [-2.4, 1.6]]) {
    const x = at.x + ox;
    const y = at.y + oy;
    if (!isWalkable(l, Math.floor(x), Math.floor(y))) continue;
    placeCluster(b, k, x, y, { loose: true, fixed: true });
    const own = l.props.slice(marks[0]);
    const bridges = own.some((p) => propRadius(p.def) > 0 && s.spans.some((q) => segDist(p, q.a, q.b) < q.w / 2 + propRadius(p.def) * p.scale - 0.4 && l.tiles[cellOf(l, p)] === SPAN));
    if (own.some((p) => propRadius(p.def) > 0.6) && !bridges && blocked(b) <= before) {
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
function segDist(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
}
function scenes(b: RoomBuilder, s: AbSite, t: AbTheme): void {
  const used = new Set<Cluster>();
  for (const p of s.c.scenes) {
    const x = Math.floor(p.x);
    const y = Math.floor(p.y);
    if (!isWalkable(b.l, x, y) || b.l.tiles[y * b.l.w + x] === SPAN || hitsAny(b.keepOut, p.x, p.y, 0.8)) continue;
    const k = pickCluster(b, t.scenes.filter((v) => !used.has(v)));
    if (!k) return;
    used.add(k);
    placeCluster(b, k, p.x, p.y);
  }
}

/** Light along the ways, loose things at the rim, a glow in the cracks. */
function soft(b: RoomBuilder, s: AbSite, t: AbTheme, calm: boolean): void {
  const { l } = b;
  const edge = edgeField(l);
  const start = { x: (l.spawns[0].x + l.spawns[1].x) / 2, y: l.spawns[0].y - 0.5 };
  const goals = b.meta.gates.length > 0 ? [b.meta.anchors.gate_door] : b.meta.exits;
  const paths = goals.map((g) => comfortablePath(b, edge, start, g)).filter((p) => p.length > 0);
  const n = l.lights.length;
  const m = l.props.length;
  placeLamps(b, paths, 'ab_void_lantern', STYLE.light, calm ? 9 : 11, calm ? 3 : t.lamps);
  // no lamp on a bridge (two metres are for two people) and none on floor that comes and goes
  const panel = (p: Point): boolean => l.hazards.some((h) => h.def === 'hz_shifting_arena' && Math.abs(p.x - h.x) < h.r + 0.4 && Math.abs(p.y - h.y) < (h.h ?? h.r) + 0.4);
  for (let i = l.props.length - 1; i >= m; i--) if (l.tiles[cellOf(l, l.props[i])] === SPAN || panel(l.props[i])) l.props.splice(i, 1);
  for (let i = n; i < l.lights.length; i++) l.lights[i].intensity = 1.3;
  for (const p of l.props) if (p.def === 'ab_rift_tear') addLight(l, p.x, p.y, RIFT, 0.8, 4, 1.2, 0.15);
  litter(b, t.soft, calm ? 26 : 20);
  placeGlow(b, edge, undefined, RIFT, calm ? 2 : Math.max(3, Math.round(b.area / 160)));
  void s;
}

/** Camera marks for the cutscenes and the places a story stage refers to. */
function marks(b: RoomBuilder, s: AbSite): void {
  const { l, meta: m } = b;
  if (b.req.roomType !== 'story' && b.req.roomType !== 'event') return;
  const stage = m.anchors.story ?? m.anchors.altar ?? l.tags.center;
  l.tags.p1 = { ...l.spawns[0] };
  l.tags.p2 = { ...l.spawns[1] };
  l.tags.beat = { ...stage };
  l.tags.boss = { ...(s.c.spots.boss_view ?? { x: stage.x, y: stage.y - 1.5 }) };
  l.tags.npc = { ...(s.c.spots.npc ?? { x: stage.x + 2, y: stage.y }) };
  l.tags.exit = { ...(m.exits[0] ?? { x: l.w / 2, y: 3 }) };
  for (const k of ['chor', 'memory', 'chain7', 'mirror', 'boss_view']) if (s.c.spots[k]) l.tags[k] = { ...s.c.spots[k] };
}

registerRoomGen('gen_abgrund', buildAb);
