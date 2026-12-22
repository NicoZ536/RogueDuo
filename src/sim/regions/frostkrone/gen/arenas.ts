/**
 * The three arenas (E-R7 … E-R9). Coordinates are those of docs/regions/frostkrone.md shifted by the frame `O`.
 *   arena_frostwyrm    oval plateau over the abyss, gate in the north, two bowls 30 m apart
 *   arena_eisgardist   gallery with fourteen niches, two rows of pillars, glazed strips along the walls
 *   arena_ylvara       the Stille Halle: three rings in eight sectors, coffin, eight pillars, four bowls
 */
import { Tile, type RoomLayout } from '../../../api';
import { emptyPlan } from '../../../world/compose';
import { backdrop, edgeField, fringe } from '../../../world/dressing';
import { addHazard, addLight, addProp } from '../../../world/grid';
import { RoomBuilder, registerArena, type RoomRequest } from '../../../world/roomgen';
import { walkableArea } from '../../../world/toolkit';
import { cold, gusts } from './hazards';
import { FkSite } from './site';

const O = 2;
const F = Tile.Floor;
const PATH = Tile.FloorAlt;
const WALL = Tile.Wall;
const PIT = Tile.Pit;
const ICE = Tile.Ice;
const HALF = Math.PI / 2;
const TAU = Math.PI * 2;
const FIRE = 0xff9a4a;
const PALE = 0x9fd8f0;

interface Frame {
  /** Frame of rock around the drawing. */
  O: number;
  b: RoomBuilder;
  s: FkSite;
  l: RoomLayout;
  rect(x0: number, y0: number, x1: number, y1: number, tile: number, cut?: number, over?: readonly number[]): void;
  prop(def: string, x: number, y: number, rot?: number, scale?: number): void;
  tag(name: string, x: number, y: number): void;
  light(x: number, y: number, color: number, k: number, r: number): void;
}
function open(req: RoomRequest, w: number, h: number, id: string, theme: string, darkness: number, weather: string, O = 2): Frame {
  const b = new RoomBuilder({ ...req, exits: 0 }, w + O * 2, h + O * 2, { theme, darkness, weather });
  const { l } = b;
  const s = new FkSite(l, b.rng, 0, id);
  b.plan = emptyPlan(id);
  return {
    O,
    b,
    s,
    l,
    rect: (x0, y0, x1, y1, tile, cut, over) => void s.rect(x0 + O, y0 + O, x1 + O, y1 + O, tile, { cut, over }),
    prop: (def, x, y, rot, scale) => void addProp(l, def, x + O, y + O, { rot: rot ?? b.rng.range(0, 6.28), scale, variant: b.rng.int(0, 255) }),
    tag: (name, x, y) => void (b.meta.anchors[name] = { x: x + O, y: y + O }),
    light: (x, y, color, k, r) => void addLight(l, x + O, y + O, color, k, r, 2.2, 0.15),
  };
}
type P2 = readonly [number, number];
function peopleAt(f: Frame, p1: P2, p2: P2, exit: P2, center: P2): void {
  const { b, l, O } = f;
  l.spawns = [{ x: p1[0] + O, y: p1[1] + O }, { x: p2[0] + O, y: p2[1] + O }];
  const e = { x: exit[0] + O, y: exit[1] + O };
  b.meta.exits.push(e);
  l.tags.center = { x: center[0] + O, y: center[1] + O };
  b.refreshMask();
  b.area = walkableArea(l);
  for (const s of l.spawns) b.keepOut.push({ x: s.x, y: s.y, r: 3 });
  b.keepOut.push({ ...e, r: 2.4 });
  for (const n of ['boss', 'coffin', 'brazier1', 'brazier2', 'brazier3', 'brazier4']) {
    const t = b.meta.anchors[n];
    if (t) b.keepOut.push({ x: t.x, y: t.y, r: 2.2 });
  }
  f.tag('p1', p1[0], p1[1]);
  f.tag('p2', p2[0], p2[1]);
  f.tag('exit', exit[0], exit[1]);
}
function entries(f: Frame, pts: readonly P2[]): void {
  for (const [x, y] of pts) f.b.meta.enemySpawns.push({ x: x + f.O, y: y + f.O });
}
function sheets(f: Frame, pts: readonly (readonly [number, number, number])[]): void {
  for (const [x, y, r] of pts) addHazard(f.l, 'hz_ice_floor', 'circle', x + f.O, y + f.O, r);
}

registerArena('arena_frostwyrm', (req) => {
  const f = open(req, 44, 32, 'frostwyrm', 'fk_nordpass', 0, 'snow_still');
  const { s, b, l, prop, tag, light } = f;
  const X = 22 + O;
  const Y = 16 + O;
  s.air();
  s.disc(X, Y, 19, 13, F, { rough: 1.6 });
  // rock face with the gate in the north; two shoulders of rock step into the oval
  s.rect(9 + O, 0, 35 + O, 3 + O, WALL);
  s.disc(9 + O, 4 + O, 4, 2.6, WALL, { rough: 1.4, over: [PIT, F] });
  s.disc(36 + O, 4.6 + O, 3.6, 2.8, WALL, { rough: 1.4, over: [PIT, F] });
  s.rect(19 + O, 3 + O, 24 + O, 6 + O, F);
  s.rect(20.5 + O, 2 + O, 22.5 + O, 3 + O, F);
  // the approach: a tongue of the pass
  s.disc(X, 28 + O, 5, 3.2, F, { rough: 0.6 });
  s.stroke([{ x: X, y: 28 + O }, { x: X - 1.6, y: 22 + O }, { x: X + 1, y: 16 + O }, { x: X, y: 4 + O }], 2.6, PATH, { over: [F], wobble: 0.6 });
  for (const [x, y] of [[13, 20], [31, 19], [28, 9.5]]) s.disc(x + O, y + O, 3, 3, ICE, { over: [F] });
  s.abyss(3, 6);
  s.tidy();
  tag('boss', 22, 11);
  tag('gate', 22, 3);
  tag('brazier1', 7, 16);
  tag('brazier2', 37, 16);
  peopleAt(f, [20, 28], [24, 28], [22, 3.5], [22, 16]);
  for (const k of [-1, 1]) {
    prop('fk_steel_gate', 22 + k * 4, 2.6, HALF);
    prop('fk_banner_hochfirn', 22 + k * 5.6, 4.2, HALF);
    light(22 + k * 15, 16, FIRE, 1.3, 9);
  }
  // lee: pines and pillars, set so that every third of the plateau has some
  prop('fk_pine_frozen', 10.5, 11.5, undefined, 1.2);
  prop('fk_pine_frozen', 33.5, 13, undefined, 1.2);
  prop('fk_pine_frozen', 27, 23.5, undefined, 1.1);
  prop('fk_ice_pillar', 16.5, 15, 0);
  prop('fk_ice_pillar', 27.6, 16.4, 0);
  prop('fk_wyrm_bones', 12, 24, 0.5, 1.5);
  prop('fk_wyrm_bones', 34.4, 22, 2.4, 1.1);
  for (const [x, y, k] of [[7.5, 20.4, 1], [15, 7.6, 1.1], [31, 6.8, 0.9], [36.4, 11.6, 1.1]]) prop('fk_rock_frost', x, y, undefined, k);
  for (const [x, y] of [[9.4, 13.4], [14, 25.6], [19, 24.6], [30.6, 24.6], [36, 19.6], [25.6, 6.4], [17.4, 8], [5.6, 17.8]]) prop('fk_snow_drift', x, y, undefined, b.rng.range(0.9, 1.4));
  entries(f, [[12, 14], [32, 15.5], [16, 21], [27, 13], [22, 18.5], [17, 11.5]]);
  sheets(f, [[13, 20, 3], [31, 19, 3], [28, 9.5, 3]]);
  cold(l);
  gusts(l, 0);
  fringe(b, edgeField(l), { soft: ['fk_snow_drift'], density: 0.5, max: 30 });
  backdrop(b, { tall: ['fk_rock_frost', 'fk_pine_frozen'], low: ['fk_snow_drift'], chance: 0.25, scale: [0.9, 1.5] });
  return b.finish();
});

registerArena('arena_eisgardist', (req) => {
  const f = open(req, 46, 26, 'eisgardist', 'fk_hochfirn', 0.25, 'diamond_dust');
  const { b, l, rect, prop, tag, light } = f;
  rect(2, 3, 43, 22, F, 2);
  rect(3, 4, 42, 6, ICE, 0, [F]);
  rect(3, 19, 42, 21, ICE, 0, [F]);
  rect(2, 11, 43, 14, PATH);
  // the vestibule in the west and the gate in the east stand back
  rect(1, 9, 2, 16, F);
  rect(43, 11, 45, 14, F);
  // niches: the garrison
  for (let i = 0; i < 7; i++) {
    const x = 6 + i * 5.6;
    const c = Math.floor(x);
    rect(c - 1, 1, c + 1, 3, F);
    rect(c - 1, 22, c + 1, 24, F);
    prop('fk_frozen_figure', c + 0.5, 2.3, HALF);
    prop('fk_frozen_figure', c + 0.5, 23.7, -HALF);
  }
  [13, 23, 33].forEach((x, i) => {
    prop(i % 2 === 0 ? 'fk_ice_pillar' : 'fk_ice_pillar_cracked', x, 9, 0);
    prop(i % 2 === 0 ? 'fk_ice_pillar_cracked' : 'fk_ice_pillar', x, 16, 0);
  });
  tag('boss', 36, 13);
  tag('gate', 44, 13);
  tag('brazier1', 4, 13);
  tag('brazier2', 42, 13);
  // the bowl of the west stands beside the entrance, not in it
  b.meta.anchors.brazier1.y = 9.5 + O;
  b.meta.anchors.brazier1.x = 4.5 + O;
  b.meta.anchors.brazier2.x = 41 + O;
  b.meta.anchors.brazier2.y = 16.5 + O;
  peopleAt(f, [5, 12], [5, 14], [43.5, 12.5], [23, 13]);
  for (const k of [-1, 1]) {
    prop('fk_steel_gate', 44.6, 13 + k * 4, 0);
    prop('fk_weapon_rack_frozen', 9.4, 13 + k * 8.4, k < 0 ? HALF : -HALF);
    for (const x of [9.3, 20.4, 31.6]) prop('fk_banner_hochfirn', x, k < 0 ? 3.2 : 22.6, HALF);
    prop('fk_snow_drift', 14 + k * 3, 13 + k * 8, undefined, 1.1);
    prop('fk_snow_drift', 38 + k * 2, 13 - k * 8, undefined, 1.2);
  }
  light(4.5, 9.5, FIRE, 1.3, 9);
  light(41, 16.5, FIRE, 1.3, 9);
  for (const x of [13, 23, 33]) light(x, 12.5, PALE, 0.7, 7);
  entries(f, [[14, 6], [20, 20], [26, 6], [30, 20], [38, 8], [38, 18]]);
  for (let i = 0; i < 6; i++) sheets(f, [[8 + i * 6.4, 5.5, 3], [8 + i * 6.4, 20.5, 3]]);
  // the wave of frost that wanders through the gallery in phase 2
  [10, 19, 28, 37].forEach((x, i) => addHazard(l, 'hz_freeze_zone', 'rect', x + O, 13 + O, 1.5, { h: 4, phase: i * 1.75 }));
  fringe(b, edgeField(l), { soft: ['fk_snow_drift'], density: 0.3, max: 24 });
  return b.finish();
});

registerArena('arena_ylvara', (req) => {
  const after = req.staging === 'crypt_ice_after';
  // the room is as tall as a room can be: the circle touches the frame
  const O = 0;
  const f = open(req, 40, 40, 'ylvara', 'fk_stille_halle', 0.15, 'snow_still', O);
  const { b, l, s, prop, tag, light } = f;
  const C = 20;
  // the hall, buttresses along its wall
  s.disc(C, C, 18, 18, F);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + TAU / 32;
    if (Math.abs(a - HALF) < 0.4 || Math.abs(a - HALF * 3) < 0.3) continue;
    s.disc(C + Math.cos(a) * 18.3, C + Math.sin(a) * 18.3, 1.5, 1.5, WALL, { over: [F] });
  }
  // eight sectors per ring, ice and stone in turn, shifted from ring to ring
  s.each((x, y, t) => {
    if (t !== F) return t;
    const dx = x + 0.5 - C;
    const dy = y + 0.5 - C;
    const r = Math.sqrt(dx * dx + dy * dy);
    if (r > 18) return t;
    const ring = r < 7 ? 0 : r < 12.5 ? 1 : 2;
    const sector = Math.floor(((Math.atan2(dy, dx) + TAU + Math.PI / 8) % TAU) / (Math.PI / 4));
    return (sector + ring) % 2 === 0 ? ICE : F;
  });
  s.ring(C, C, 4.4, 4.4, 1.2, PATH, { over: [F, ICE] });
  s.disc(20, 36.4, 3.6, 3, PATH, { over: [ICE, F] });
  // light stone in front of every door
  for (const x of [20, 13.5, 27.5].slice(0, after ? req.exits : 1)) s.disc(x, x === 20 ? 3 : 4.6, 2.4, 2, PATH, { over: [ICE, F] });
  tag('coffin', 20, 20);
  tag('boss', 20, 23);
  tag('entry', 20, 37);
  tag('npc', 23, 24);
  // opposite each other through the coffin; the northern and the southern bowl stand beside the doors
  [[24, 4.1], [36.3, 20], [15.8, 35.7], [3.7, 20]].forEach(([x, y], i) => {
    tag(`brazier${i + 1}`, x, y);
    light(x, y, FIRE, 1.2, 9);
  });
  peopleAt(f, [19, 36], [21, 36], [19.5, 2.5], [20, 20]);
  prop('fk_ice_coffin', 20, 20, 0);
  light(20, 20, PALE, 1.5, 11);
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 8 + (i * Math.PI) / 4;
    const x = 20 + Math.cos(a) * 10;
    const y = 20 + Math.sin(a) * 10;
    prop('fk_ice_pillar_cracked', x, y, a);
    tag(`pillar${i + 1}`, x, y);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + TAU / 32;
    if (Math.abs(a - HALF) < 0.3 || Math.abs(a - HALF * 3) < 0.3) continue;
    const def = i % 4 === 0 ? 'fk_statue_king' : i % 2 === 0 ? 'fk_sarcophagus' : i % 4 === 1 ? 'fk_frozen_figure' : 'fk_snow_drift';
    prop(def, 20 + Math.cos(a) * 17.6, 20 + Math.sin(a) * 17.6, a + Math.PI, def === 'fk_sarcophagus' ? 0.8 : def === 'fk_statue_king' ? 0.9 : 1);
  }
  entries(f, [[13, 13], [27, 13], [13, 27], [27, 27], [20, 9], [9, 20], [31, 20]]);
  if (!after) {
    for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 8; i++) {
      if ((i + ring) % 2 !== 0) continue;
      const a = (i * Math.PI) / 4;
      const r = [4.6, 9.8, 15.2][ring];
      sheets(f, [[20 + Math.cos(a) * r, 20 + Math.sin(a) * r, [2.2, 3, 3.2][ring]]]);
    }
    for (let i = 0; i < 4; i++) {
      const d = Math.PI / 4 + i * HALF;
      addHazard(l, 'hz_freeze_zone', 'circle', C + Math.cos(d) * 14.5, C + Math.sin(d) * 14.5, 2.5, { phase: i * 1.75 });
      addHazard(l, 'hz_freeze_zone', 'circle', C + Math.cos(i * HALF) * 9.5, C + Math.sin(i * HALF) * 9.5, 2.5, { phase: i * 1.75 });
    }
    addHazard(l, 'hz_collapsing_ice', 'circle', C, C, 0, { dir: 1 });
    cold(l);
  } else {
    // the snow stands still, nobody fights any more
    l.weather = '';
    b.station(req.variant === 'npc' ? 'npc_spot' : 'memory_echo', 'story', 20 + O, 25 + O, 0);
    // as many ways out as the map wants
    for (const x of [13, 27].slice(0, Math.max(0, req.exits - 1))) b.meta.exits.push({ x: x + 0.5 + O, y: 4.5 + O });
  }
  fringe(b, edgeField(l), { soft: ['fk_snow_drift'], density: 0.18, max: 20 });
  return b.finish();
});
