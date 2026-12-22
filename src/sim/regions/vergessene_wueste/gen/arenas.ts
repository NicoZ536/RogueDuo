/**
 * The three arenas of the desert (docs/regions/vergessene_wueste.md (f)). Coordinates of the drawings are those of
 * the document; an offset shifts them so that niches, porches and piers fit around the fighting ground.
 *   arena_grabwaechter      ante-chamber of the tomb: four trap lanes, two key plates behind walls on rails
 *   arena_skarabaeenmutter  collapsed reading hall: an oval with six egg sacs and the torch lane in the east
 *   arena_sandverschlinger  the rotunda: turning ring of shelves around the glass dome; the belly beside it
 */
import { Tile, type RoomLayout } from '../../../api';
import { emptyPlan } from '../../../world/compose';
import { backdrop, edgeField, fringe, type BackdropSpec } from '../../../world/dressing';
import { addHazard, addLight, addProp } from '../../../world/grid';
import { RoomBuilder, registerArena, type RoomRequest } from '../../../world/roomgen';
import { walkableArea } from '../../../world/toolkit';
import { ON_DEMAND } from '../traps';
import { Board } from './board';
import { drifts } from './dress';

const F = Tile.Floor;
const ALT = Tile.FloorAlt;
const WALL = Tile.Wall;
const HALF = Math.PI / 2;
const TEAL = 0x3fd0c0;
const OIL = 0xffb46a;

interface Frame {
  b: RoomBuilder;
  s: Board;
  l: RoomLayout;
  rect(x0: number, y0: number, x1: number, y1: number, tile: number, cut?: number): void;
  prop(def: string, x: number, y: number, rot?: number, scale?: number): void;
  tag(name: string, x: number, y: number): void;
  light(x: number, y: number, color: number, k: number, r: number): void;
}
type Pt = readonly [number, number];
let ox = 0;
let oy = 0;

function open(req: RoomRequest, w: number, h: number, dx: number, dy: number, id: string, theme: string, darkness: number): Frame {
  ox = dx;
  oy = dy;
  const b = new RoomBuilder({ ...req, exits: 0 }, w, h, { theme, darkness, weather: 'still_noon' });
  const { l } = b;
  const s = new Board(l, b.rng, 0, id);
  b.plan = emptyPlan(id);
  return {
    b,
    s,
    l,
    rect: (x0, y0, x1, y1, tile, cut) => void s.rect(x0 + dx, y0 + dy, x1 + dx, y1 + dy, tile, { cut }),
    prop: (def, x, y, rot, scale) => void addProp(l, def, x + dx, y + dy, { rot: rot ?? b.rng.range(0, 6.28), scale, variant: b.rng.int(0, 255) }),
    tag: (name, x, y) => void (b.meta.anchors[name] = { x: x + dx, y: y + dy }),
    light: (x, y, color, k, r) => void addLight(l, x + dx, y + dy, color, k, r, 2.2, 0.1),
  };
}
/** Spawns, the one door, centre and the reach mask — what the shared pipeline would work out from a plan. */
function people(f: Frame, p1: Pt, p2: Pt, exit: Pt, center: Pt): void {
  const { b, l } = f;
  l.spawns = [{ x: p1[0] + ox, y: p1[1] + oy }, { x: p2[0] + ox, y: p2[1] + oy }];
  const e = { x: exit[0] + ox, y: exit[1] + oy };
  b.meta.exits.push(e);
  l.tags.center = { x: center[0] + ox, y: center[1] + oy };
  b.refreshMask();
  b.area = walkableArea(l);
  for (const q of l.spawns) b.fair.push({ x: q.x, y: q.y, r: 3 });
  b.fair.push({ ...e, r: 2 });
  f.tag('p1', p1[0], p1[1]);
  f.tag('p2', p2[0], p2[1]);
  f.tag('exit', exit[0], exit[1]);
}
/** Entry points of summoned enemies. */
function entries(f: Frame, pts: readonly Pt[]): void {
  for (const [x, y] of pts) f.b.meta.enemySpawns.push({ x: x + ox, y: y + oy });
}
function plate(f: Frame, tag: string, x: number, y: number, color: number): void {
  f.b.meta.interactables.push({ def: 'plate', x: x + ox, y: y + oy, tag, early: true });
  f.tag(tag, x, y);
  f.light(x, y, color, 0.7, 5);
}
const CRYPT: BackdropSpec = { tall: ['vw_statue_scribe', 'vw_sandstone_pillar'], low: ['vw_sandstone_pillar_broken', 'vw_dune_ridge'], chance: 0.16, scale: [0.9, 1.2] };
const STACKS: BackdropSpec = { tall: ['vw_bookshelf', 'vw_bookshelf', 'vw_hourglass_large'], low: ['vw_scroll_heap', 'vw_dune_ridge'], chance: 0.34, scale: [0.95, 1.2] };
function finish(f: Frame, growth: number, soft: readonly string[], back: BackdropSpec, sand: number): RoomLayout {
  const { b, l } = f;
  for (const it of b.meta.interactables) b.keepOut.push({ x: it.x, y: it.y, r: 2 });
  drifts(b, b.rng.range(-0.4, 0.4), 0.5, sand);
  fringe(b, edgeField(l), { soft, density: growth, max: 50 });
  backdrop(b, back);
  return b.finish();
}

export function grabwaechter(req: RoomRequest): RoomLayout {
  const f = open(req, 36, 29, 3, 4, 'arena_grabwaechter', 'vw_grabkammern', 0.3);
  const { rect, prop, tag, light, l } = f;
  rect(0, 0, 29, 21, F, 2);
  // the sealed gate in the north, urn niches along the side walls between the lanes, the stair in the south
  rect(12, -2, 17, -1, F);
  for (const x of [3, 7, 21, 25]) rect(x, -1, x + 1, -1, F);
  for (const y of [7, 11, 15]) for (const x of [-1, 30]) rect(x, y - 0.4, x, y + 0.4, F);
  rect(11, 22, 18, 22, F, 1);
  for (const x of [5, 23]) rect(x, 21, x + 2, 22, F);
  // four inlaid lanes, exactly as wide as the volleys
  for (const [i, y] of [5, 9, 13, 17].entries()) {
    rect(0, y - 1, 29, y, ALT);
    tag(`lane${i + 1}`, 0.4, y);
    for (const x of [-0.4, 30.4]) light(x, y, TEAL, 0.45, 3.4);
  }
  people(f, [13.5, 20.4], [16.5, 20.4], [15, -0.6], [15, 11]);
  tag('boss', 15, 4);
  tag('seal', 15, -0.4);
  tag('npc', 18.4, 19.4);
  plate(f, 'key1', 5, 11, TEAL);
  plate(f, 'key2', 25, 11, TEAL);
  // walls on rails between the middle and the plates: they always leave one way round, north or south
  for (const [i, x] of [8.2, 21.8].entries()) {
    const start = i === 0 ? -1 : 1;
    addHazard(l, 'hz_shifting_room', 'rect', x + ox, 11 + oy, 1.4, { h: 6.6, dir: start < 0 ? HALF : -HALF, phase: ON_DEMAND });
    tag(`rail${i + 1}`, x, 11);
    for (let k = 0; k < 3; k++) prop('vw_bookshelf_rail', x, 11 + start * (5.2 - k * 2.6), 0, 1);
    for (const y of [4.6, 17.4]) prop('vw_gold_tablet', x, y, HALF, 0.8);
  }
  for (const [x, y] of [[11.4, 7], [18.6, 7], [11.4, 15], [18.6, 15]]) prop('vw_sandstone_pillar', x, y);
  for (const k of [-1, 1]) {
    prop('vw_statue_scribe', 15 + k * 4.4, 1.4, HALF, 1.25);
    prop('vw_brazier', 15 + k * 2.6, 0.6);
    light(15 + k * 2.6, 0.8, OIL, 1, 7);
    prop('vw_brazier', 15 + k * 5.4, 20.6);
    light(15 + k * 5.4, 20.4, OIL, 0.8, 6);
    prop('vw_clockwork_servant', 15 + k * 12.6, 2.4, HALF);
    prop('vw_gear_pile', 15 + k * 13, 19.6);
    for (let i = 0; i < 3; i++) prop('vw_urn_scroll', 15 + k * (10.8 - i * 0.9), 20.6 + (i % 2) * 0.3);
  }
  for (const x of [3.5, 4.5, 7.5, 8.5, 21.5, 22.5, 25.5, 26.5]) prop('vw_urn_scroll', x, -0.4);
  light(15, 11, TEAL, 0.8, 9);
  entries(f, [[4, 7], [26, 7], [4, 15], [26, 15], [10, 3], [20, 3]]);
  return finish(f, 0.35, ['vw_gold_tablet', 'vw_dune_ridge', 'bones'], CRYPT, 8);
}

export function skarabaeenmutter(req: RoomRequest): RoomLayout {
  const f = open(req, 41, 33, 3.5, 3.5, 'arena_skarabaeenmutter', 'vw_stundenarchiv', 0.3);
  const { s, rect, prop, tag, light } = f;
  const cx = 17;
  const cy = 13;
  s.disc(cx + ox, cy + oy, 17, 13, F);
  // reading alcoves in the wall of the hall; two of them have caved in
  for (const [a, open_] of [[-2.55, 1], [-0.62, 1], [0.62, 0], [2.55, 1], [Math.PI, 1], [-1.2, 0], [1.94, 1]] as const) {
    const x = cx + Math.cos(a) * 17;
    const y = cy + Math.sin(a) * 13;
    if (open_) s.disc(x + ox, y + oy, 2.6, 2.2, F);
    else s.disc(x + ox, y + oy, 2.6, 2.1, WALL, { rough: 1 });
  }
  rect(-1, 11, 3, 15, F);
  // heaps of rubble trodden flat
  for (const [x, y, rx, ry] of [[9, 9, 4, 2.6], [24, 18, 4.6, 2.8], [15, 20, 3.4, 2], [22, 6.6, 3.4, 2]]) s.disc(x + ox, y + oy, rx, ry, ALT, { rough: 1.2, over: [F] });
  people(f, [2.5, 12], [2.5, 14], [18.8, 1.8], [cx, cy]);
  tag('boss', cx, cy - 2);
  tag('npc', 5.4, 15.4);
  tag('seal', 18.8, 1.8);
  for (const [i, [x, y]] of ([[8.6, 4.4], [14.6, 2.7], [23.4, 3.6], [9.4, 22], [17, 23.4], [24.4, 22]] as const).entries()) {
    tag(`egg${i + 1}`, x, y);
    prop('vw_egg_sac', x, y);
    light(x, y, 0x9ec86a, 0.5, 4);
    f.b.keepOut.push({ x: x + ox, y: y + oy, r: 1.6 });
  }
  // the torch lane: a strip of dark stone, the braziers stand on its outer side
  for (let i = 0; i < 5; i++) {
    const y = 7 + i * 3;
    tag(`torch${i + 1}`, 28.6, y);
    prop('vw_brazier', 30.3, y, 0, 1.1);
    light(30.3, y, OIL, 0.45, 4);
  }
  rect(28, 6, 29, 19, ALT);
  for (const [x, y] of [[10.6, 8.2], [23.4, 9.4], [9.6, 17.4], [22.6, 17.8]]) prop('vw_sandstone_pillar_broken', x, y);
  prop('vw_bookshelf', 16.6, 6.6, HALF);
  prop('vw_bookshelf', 16, 19.4, HALF);
  for (const [x, y, r] of [[5.4, 8.6, 0.4], [6, 18.4, 2.8]]) prop('vw_lectern', x, y, r);
  for (const [x, y] of [[3.8, 7.6], [12, 21.8], [25.6, 6.6], [20.6, 23]]) prop('vw_scroll_heap', x, y);
  prop('vw_clockwork_servant', 4.6, 17.2, 0);
  light(cx, cy, TEAL, 0.8, 10);
  entries(f, [[8, 13], [13, 6], [21, 20.6], [25.4, 13], [12.6, 19], [20, 5.6]]);
  return finish(f, 0.45, ['vw_gold_tablet', 'vw_dune_ridge', 'bones'], STACKS, 12);
}

const SIX = [0, 1, 2, 3, 4, 5] as const;
export function sandverschlinger(req: RoomRequest): RoomLayout {
  const f = open(req, 52, 40, 0, 0, 'arena_sandverschlinger', 'vw_stundenarchiv', 0.3);
  const { s, rect, prop, tag, light } = f;
  const cx = 20;
  const cy = 20;
  const at = (deg: number, r: number): Pt => [cx + Math.cos((deg * Math.PI) / 180) * r, cy + Math.sin((deg * Math.PI) / 180) * r];
  s.disc(cx, cy, 18, 18, F);
  // seams of the turning ring and the glass dome below the sand
  s.ring(cx, cy, 9.6, 9.6, 1.1, ALT, { over: [F] });
  s.ring(cx, cy, 17, 17, 1, ALT, { over: [F] });
  s.disc(cx, cy, 4.2, 4.2, ALT);
  // piers of the rotunda at the borders of the segments; the way in and the way out stay open
  for (const i of SIX) {
    const deg = 30 + i * 60;
    if (deg === 90 || deg === 270) continue;
    const [x, y] = at(deg, 17.4);
    s.block(x, y, 1.1, 1.6, (deg * Math.PI) / 180, WALL);
    const [px, py] = at(deg, 15.6);
    prop('vw_brazier', px, py);
    light(px, py, OIL, 0.8, 7);
  }
  // reading alcoves between the piers
  for (const i of SIX) {
    const [x, y] = at(i * 60, 17.6);
    s.disc(x, y, 1.6, 1.6, F, { over: [WALL] });
  }
  people(f, [19, 35.4], [21, 35.4], [20, 3.4], [cx, cy]);
  tag('boss', cx, cy);
  tag('seal', cx, cy);
  tag('npc', 23, 34.4);
  for (const i of SIX) {
    const deg = i * 60;
    const seg = at(deg, 14);
    const shelf = at(deg, 12.4);
    const syl = at(deg, 15.6);
    const isle = at(deg + 30, 11);
    tag(`segment${i + 1}`, seg[0], seg[1]);
    tag(`shelf${i + 1}`, shelf[0], shelf[1]);
    prop('vw_bookshelf', shelf[0], shelf[1], (deg * Math.PI) / 180 + Math.PI);
    plate(f, `syl${i + 1}`, syl[0], syl[1], TEAL);
    tag(`island${i + 1}`, isle[0], isle[1]);
    f.b.keepOut.push({ x: isle[0], y: isle[1], r: 2.4 });
  }
  for (let i = 0; i < 4; i++) {
    const [x, y] = at(45 + i * 90, 8);
    tag(`glass${i + 1}`, x, y);
    prop('vw_hourglass_large', x, y, 0, 1);
    light(x, y, TEAL, 0.8, 6);
  }
  // the belly: ribs of the worm, half digested shelves; nobody walks in here
  s.disc(45, cy, 4.7, 4.7, F, { rough: 0.8 });
  rect(43, cy - 3, 46, cy + 2, ALT, 2);
  tag('belly', 45, cy);
  for (const [x, y, r] of [[41.8, cy - 2.8, 0.7], [48.2, cy - 2.8, 2.4], [41.8, cy + 2.9, 5.5], [48.2, cy + 2.9, 3.9]]) prop('vw_rib_arch', x, y, r, 0.9);
  prop('vw_scroll_heap', 45.4, cy + 3.6);
  prop('bones', 43.4, cy + 2.6);
  light(45, cy, 0xb0543a, 1, 8);
  light(cx, cy, TEAL, 0.9, 11);
  const spots: Pt[] = [at(20, 6.6), at(160, 6.6), at(200, 6.6), at(340, 6.6), at(150, 14), at(30, 14)];
  entries(f, spots);
  return finish(f, 0.35, ['vw_dune_ridge', 'vw_gold_tablet', 'bones'], STACKS, 14);
}

registerArena('arena_grabwaechter', grabwaechter);
registerArena('arena_skarabaeenmutter', skarabaeenmutter);
registerArena('arena_sandverschlinger', sandverschlinger);
