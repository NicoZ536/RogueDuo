/**
 * The three arenas of the region (E-F9 … E-F11). Coordinates of the drawings are those of docs/regions/
 * versunkenes_reich.md; `O` shifts them, so that niches, gate towers and an apse fit around the fighting ground.
 *   arena_gezeitenwaechter      lock chamber between two quays: low floor that floods, three basins, four lanes
 *   arena_ertrunkene_hofdame    mirror hall: an oval of ankle-deep water, six columns, niches for the guard
 *   arena_letzter_koenig        throne hall: dais in the east, petitioners' plates, wheels, six platforms, small chair
 */
import { Tile, type RoomLayout } from '../../../api';
import { emptyPlan } from '../../../world/compose';
import { backdrop, edgeField, fringe } from '../../../world/dressing';
import { addHazard, addLight, addProp } from '../../../world/grid';
import { RoomBuilder, registerArena, type RoomRequest } from '../../../world/roomgen';
import { walkableArea } from '../../../world/toolkit';
import { Site } from './site';

const O = 2;
const F = Tile.Floor;
const LOW = Tile.FloorAlt;
const SEA = Tile.Water;
const WALL = Tile.Wall;
const HALF = Math.PI / 2;
const GLASS = 0xf2d27a;
const PEARL = 0x9fd6e6;

interface Frame {
  b: RoomBuilder;
  s: Site;
  l: RoomLayout;
  /** Rectangle in document cells, inclusive. */
  rect(x0: number, y0: number, x1: number, y1: number, tile: number, cut?: number): void;
  prop(def: string, x: number, y: number, rot?: number, scale?: number): void;
  tag(name: string, x: number, y: number): void;
  light(x: number, y: number, color: number, k: number, r: number): void;
}
function open(req: RoomRequest, w: number, h: number, id: string, theme: string, darkness: number, weather: string): Frame {
  const b = new RoomBuilder({ ...req, exits: 0 }, w + O * 2, h + O * 2, { theme, darkness, weather });
  const { l } = b;
  const s = new Site(l, b.rng, 0, id);
  b.plan = emptyPlan(id);
  return {
    b,
    s,
    l,
    rect: (x0, y0, x1, y1, tile, cut) => void s.rect(x0 + O, y0 + O, x1 + O, y1 + O, tile, { cut }),
    prop: (def, x, y, rot, scale) => void addProp(l, def, x + O, y + O, { rot: rot ?? b.rng.range(0, 6.28), scale, variant: b.rng.int(0, 255) }),
    tag: (name, x, y) => void (b.meta.anchors[name] = { x: x + O, y: y + O }),
    light: (x, y, color, k, r) => void addLight(l, x + O, y + O, color, k, r, 2.4, 0.1),
  };
}
/** Spawns, the one door, centre and the reach mask — everything the shared pipeline would work out from a plan. */
function people(f: Frame, p1: readonly [number, number], p2: readonly [number, number], exit: readonly [number, number], center: readonly [number, number]): void {
  const { b, l } = f;
  l.spawns = [{ x: p1[0] + O, y: p1[1] + O }, { x: p2[0] + O, y: p2[1] + O }];
  const e = { x: exit[0] + O, y: exit[1] + O };
  b.meta.exits.push(e);
  l.tags.center = { x: center[0] + O, y: center[1] + O };
  b.refreshMask();
  b.area = walkableArea(l);
  for (const s of l.spawns) b.fair.push({ x: s.x, y: s.y, r: 3 });
  b.fair.push({ ...e, r: 2 });
  f.tag('p1', p1[0], p1[1]);
  f.tag('p2', p2[0], p2[1]);
  f.tag('exit', exit[0], exit[1]);
}
/** Entry points of summoned enemies. */
function entries(f: Frame, pts: readonly (readonly [number, number])[]): void {
  for (const [x, y] of pts) f.b.meta.enemySpawns.push({ x: x + O, y: y + O });
}
/** Long lane in strips: a strip never reaches into the circle validate.ts keeps free around the players. */
function lane(f: Frame, x0: number, y0: number, x1: number, y1: number, dir: number, strips: number): void {
  const along = Math.abs(Math.cos(dir)) > 0.5;
  const len = (along ? x1 - x0 : y1 - y0) / strips;
  for (let i = 0; i < strips; i++) {
    const cx = along ? x0 + len * (i + 0.5) : (x0 + x1) / 2;
    const cy = along ? (y0 + y1) / 2 : y0 + len * (i + 0.5);
    addHazard(f.l, 'hz_current', 'rect', cx + O, cy + O, along ? len / 2 : (x1 - x0) / 2, { h: along ? (y1 - y0) / 2 : len / 2, dir, phase: -1 });
  }
}
function finish(f: Frame, growth: number, soft: readonly string[]): RoomLayout {
  const { b, l } = f;
  for (const it of b.meta.interactables) b.keepOut.push({ x: it.x, y: it.y, r: 2 });
  fringe(b, edgeField(l), { soft, density: growth, max: 60 });
  backdrop(b, { tall: ['vr_column_verdigris', 'vr_bronze_statue'], low: ['vr_shell_heap', 'vr_kelp'], chance: 0.2, scale: [0.8, 1.1] });
  return b.finish();
}
function station(f: Frame, def: string, tag: string, x: number, y: number): void {
  f.b.meta.interactables.push({ def, x: x + O, y: y + O, tag, early: true });
  f.tag(tag, x, y);
}

registerArena('arena_gezeitenwaechter', (req) => {
  const f = open(req, 30, 24, 'gezeitenwaechter', 'vr_kronschleusen', 0, 'drizzle');
  const { rect, prop, tag, light, l } = f;
  // chamber floor, the lock gates at both ends stand back between their towers
  rect(1, 5, 28, 18, LOW);
  rect(0, 8, 0, 15, LOW);
  rect(29, 8, 29, 15, LOW);
  // quays with gate towers, pump niches and the bastions of the two wheels
  rect(1, 1, 28, 4, F);
  rect(1, 19, 28, 22, F);
  rect(1, 1, 1, 2, WALL);
  rect(27, 1, 28, 1, WALL);
  rect(1, 22, 2, 22, WALL);
  rect(28, 21, 28, 22, WALL);
  for (const x of [7, 21]) rect(x, 0, x + 2, 0, F);
  rect(5, 23, 7, 23, F);
  rect(22, 23, 24, 23, F);
  rect(12, 22, 17, 23, F); // porch
  rect(1, 5, 4, 5, F, 0);
  rect(2, 5, 3, 5, F);
  rect(25, 18, 28, 18, F);
  rect(13, 0, 16, 0, F);
  // basins
  [[5, 9], [12, 9], [19, 9]].forEach(([x, y], i) => {
    rect(x, y, x + 5, y + 5, SEA);
    addHazard(l, 'hz_electrified_water', 'rect', x + 3 + O, y + 3 + O, 3, { h: 3, phase: -1 });
    tag(`basin${i + 1}`, x + 3, y + 3);
    for (const [ox, oy] of [[-0.5, -0.5], [6.5, -0.5], [-0.5, 6.5], [6.5, 6.5]]) prop('vr_pipe_conduit', x + ox, y + oy, 0, 0.55);
    light(x + 3, y + 3, PEARL, 0.7, 6);
  });
  // every lane is drawn in the direction it flows
  lane(f, 1, 6, 29, 9, 0, 3);
  lane(f, 1, 15, 29, 18, Math.PI, 4);
  lane(f, 1, 6, 5, 18, HALF, 1);
  lane(f, 25, 6, 29, 18, -HALF, 1);
  tag('lane1', 15, 7.5);
  tag('lane2', 15, 16.5);
  tag('lane3', 3, 12);
  tag('lane4', 27, 12);
  people(f, [13.5, 22.6], [16.5, 22.6], [15.5, 1.5], [15, 12]);
  station(f, 'lever', 'wheel1', 3.5, 3.2);
  station(f, 'lever', 'wheel2', 26.5, 20.8);
  prop('vr_sluice_wheel', 3.4, 1.5, HALF, 0.9);
  prop('vr_sluice_wheel', 26.6, 22.5, -HALF, 0.9);
  tag('boss', 15, 8);
  tag('npc', 18, 20.5);
  tag('chamber_n', 15, 5);
  tag('chamber_s', 15, 19);
  tag('seal', 15.5, 1.5);
  for (const [x, y] of [[8.5, 3.6], [15, 3.6], [21.5, 3.6], [8.5, 20.4], [15, 20.2], [21.5, 20.4]]) {
    prop('vr_sunglass_lamp', x + (y > 12 && x === 15 ? 4.6 : x === 15 ? 3.4 : 0), y);
    light(x, y, GLASS, 0.9, 7);
  }
  prop('vr_bell', 8.5, 0.6, HALF, 0.9);
  prop('vr_bell', 22.5, 0.6, HALF, 0.9);
  // balustrades with three broad gaps on each side
  for (const [y, xs] of [[4.8, [6.4, 9.6, 12.8, 17.4, 20.6, 24.4]], [19.2, [5.6, 8.8, 12, 18, 21.2, 23.6]]] as const) for (const x of xs) prop('vr_bridge_rail', x, y, HALF);
  for (const [x, y] of [[6, 23.2], [22.6, 23.2], [23.6, 23.4], [1.6, 20], [28, 4]]) prop('vr_amphora', x, y);
  entries(f, [[4, 12], [26, 12], [8.5, 16.8], [21.5, 16.8], [8, 7], [22, 7]]);
  return finish(f, 0.6, ['vr_kelp', 'vr_kelp', 'vr_shell_heap']);
});

registerArena('arena_ertrunkene_hofdame', (req) => {
  const f = open(req, 28, 22, 'hofdame', 'vr_thronhalle', 0.1, 'caustics');
  const { rect, prop, tag, light, l, s } = f;
  // octagonal hall; its parquet lies just above the mirror and goes under in the second phase
  rect(1, 1, 26, 20, LOW, 4);
  // window niches in the long walls, door recesses of the guard in the short ones, the porch in the south
  for (const x of [6, 11, 15, 20]) rect(x, 0, x + 1, 0, LOW);
  for (const x of [6, 20]) rect(x, 21, x + 1, 21, LOW);
  rect(-0, 9, 0, 12, LOW);
  rect(27, 9, 27, 12, LOW);
  rect(10, 21, 17, 21, F);
  rect(10, 19, 17, 20, LOW);
  rect(13, 0, 14, 0, LOW);
  s.disc(14 + O, 11 + O, 10, 7, SEA, { over: [LOW] });
  people(f, [12.5, 20], [15.5, 20], [14.5, 1.5], [14, 11]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    prop('vr_column_verdigris', 14 + Math.cos(a) * 8, 11 + Math.sin(a) * 5);
    if (i % 2 === 0) light(14 + Math.cos(a) * 8, 11 + Math.sin(a) * 5, PEARL, 0.8, 6);
  }
  tag('boss', 14, 7.5);
  tag('guard1', 2.4, 11);
  tag('guard2', 25.6, 11);
  tag('door', 14, 20.5);
  tag('npc', 17, 17.5);
  tag('seal', 14.5, 1.5);
  // the audience behind the glass: courtiers in the niches, facing the hall
  for (const x of [7, 12, 16, 21]) prop('vr_hollow_courtier', x, 0.7, HALF);
  for (const x of [7, 21]) prop('vr_hollow_courtier', x, 21.4, -HALF);
  prop('vr_hollow_courtier', 4.6, 3.6, 0.8);
  prop('vr_hollow_courtier', 23.4, 3.6, Math.PI - 0.8);
  for (const x of [4.6, 9.6, 18.4, 23.4]) prop('vr_banner_elar', x, x < 5 || x > 23 ? 4.4 : 1.2, HALF);
  for (const [x, y] of [[5, 5.2], [23, 5.2], [5, 16.8], [23, 16.8]]) {
    prop('vr_sunglass_lamp', x, y);
    light(x, y, GLASS, 0.9, 7);
  }
  prop('vr_bench_court', 3.2, 14.6, 0, 0.9);
  prop('vr_bench_court', 24.8, 14.6, Math.PI, 0.9);
  for (const [x, y] of [[2.6, 7.4], [25.2, 7.2], [25.8, 8.1]]) prop('vr_amphora', x, y);
  entries(f, [[2.4, 11], [25.6, 11], [7, 4], [21, 4], [6.5, 16.5], [21.5, 16.5]]);
  void l;
  return finish(f, 0.45, ['vr_shell_heap', 'vr_kelp']);
});

/** Centre points of the six platforms. */
const PLATS = [[7, 9], [7, 19], [15, 9], [15, 19], [23, 6], [23, 22]] as const;

registerArena('arena_letzter_koenig', (req) => {
  const f = open(req, 36, 28, 'letzter_koenig', 'vr_thronhalle', 0, 'still_rain');
  const { rect, prop, tag, light, l, s } = f;
  rect(1, 1, 34, 26, SEA, 2);
  // chapels of the court between the wall piers
  for (const x of [4, 10, 22, 28]) {
    rect(x, -0, x + 3, 0, SEA);
    rect(x, 27, x + 3, 27, SEA);
  }
  // vestibule in the west, apse behind the throne
  rect(0, 11, 0, 17, F);
  rect(1, 10, 5, 18, F, 2);
  s.disc(33.5 + O, 14 + O, 2.6, 6, F);
  // dais with its corners cut, steps towards the hall
  rect(27, 9, 34, 18, F, 1);
  rect(26, 12, 26, 16, F);
  // the bubble around the small chair
  s.disc(31 + O, 21 + O, 2.3, 2.3, F);
  // quays of the two wheels
  rect(16, 1, 19, 2, F);
  rect(16, 25, 19, 26, F);
  PLATS.forEach(([x, y], i) => {
    rect(x - 2, y - 2, x + 2, y + 2, LOW);
    tag(`plat${i + 1}`, x + 0.5, y + 0.5);
  });
  people(f, [4, 12.5], [4, 16], [1.5, 14.5], [17, 14]);
  station(f, 'plate', 'plate1', 21.5, 11);
  station(f, 'plate', 'plate2', 21.5, 17);
  station(f, 'lever', 'wheelN', 18, 2.2);
  station(f, 'lever', 'wheelS', 18, 25.8);
  prop('vr_sluice_wheel', 16.4, 1.4, HALF, 0.8);
  prop('vr_sluice_wheel', 16.4, 26.6, -HALF, 0.8);
  tag('boss', 31, 14);
  tag('chair', 31, 21);
  tag('seal', 26, 14);
  tag('npc', 29, 21);
  tag('door', 1.5, 14.5);
  [[2, 2], [34, 2], [2, 26], [34, 26]].forEach(([x, y], i) => {
    tag(`conduit${i + 1}`, x, y);
    prop('vr_pipe_conduit', x + (x < 9 ? 1.2 : -1.2), y + (y < 9 ? 1.2 : -1.2), 0, 1.2);
    light(x, y, PEARL, 0.8, 7);
  });
  [6, 12, 24, 30].forEach((x, i) => {
    tag(`court${i + 1}`, x, 2.4);
    tag(`court${i + 5}`, x, 25.6);
  });
  for (const x of [5, 11, 19.6, 30]) for (const y of [4.4, 23.6]) prop('vr_column_verdigris', x, y);
  // the court stands in its chapels, twelve on each side
  for (const y of [0.55, 27.45]) for (const x of [4.6, 5.8, 7, 10.6, 11.8, 13, 22.6, 23.8, 25, 28.6, 29.8, 31]) prop('vr_hollow_courtier', x, y, y < 9 ? HALF : -HALF);
  for (const [x, y] of [[28.2, 10.2], [28.2, 17.8]]) {
    prop('vr_sunglass_lamp', x, y);
    light(x, y, GLASS, 1, 8);
  }
  for (const y of [10.4, 17.6]) prop('vr_banner_elar', 34.2, y, Math.PI);
  light(32, 14, GLASS, 1.4, 10);
  light(31, 21, GLASS, 1.1, 6);
  light(17, 14, PEARL, 0.8, 14);
  prop('vr_bronze_statue', 1.7, 10.6, 0, 0.9);
  prop('vr_bronze_statue', 1.7, 18.4, 0, 0.9);
  for (const [x, y] of [[2.4, 8.6], [2.2, 20.8]]) prop('vr_amphora', x, y);
  entries(f, [[12, 6], [12, 22.6], [24, 9.5], [24, 18.5], [13, 14], [20, 14]]);
  return finish(f, 0.35, ['vr_shell_heap', 'vr_kelp']);
});
