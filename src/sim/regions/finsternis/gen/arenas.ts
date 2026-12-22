/**
 * The three arenas of the region (E-F07 … E-F09). The drawings use the coordinates of docs/regions/finsternis.md; `O`
 * shifts them so that galleries, valley mouths and the outer court fit around the fighting ground.
 *   arena_seelenrichter   court room: four piers, two plates, desk in the north, galleries of files behind the walls
 *   arena_knochenkoloss   oval before the palace gate: ramparts of bones, eight piles, four lanterns on the diagonals
 *   arena_nharos          the court of the seven anchors, r 22, outside of it nothing
 * What changes during the fights (plates, split, pools, chains, floor) is the work of the mechanics; the arenas give
 * them places by tag.
 */
import type { RoomLayout } from '../../../api';
import { emptyPlan } from '../../../world/compose';
import { backdrop, edgeField, fringe, type BackdropSpec } from '../../../world/dressing';
import { addLight, addProp } from '../../../world/grid';
import { RoomBuilder, registerArena, type RoomRequest } from '../../../world/roomgen';
import { Tile } from '../../../api';
import { walkableArea } from '../../../world/toolkit';
import { Board, F, FRONT, PAVE, WALL } from './board';
import { CRIMSON, GOLD } from './dress';
import { anchorAt } from './sonnenhof';

const O = 2;

interface Frame {
  b: RoomBuilder;
  s: Board;
  l: RoomLayout;
  /** Rectangle in document metres, upper bounds exclusive. */
  rect(x0: number, y0: number, x1: number, y1: number, tile: number, cut?: number): void;
  prop(def: string, x: number, y: number, rot?: number, scale?: number): void;
  tag(name: string, x: number, y: number): void;
  light(x: number, y: number, color: number, k: number, r: number, z?: number): void;
  lantern(i: number, x: number, y: number): void;
}
function open(req: RoomRequest, w: number, h: number, id: string, theme: string): Frame {
  // the sky holds its breath until the fight begins (the boss scripts bring the weather)
  const b = new RoomBuilder({ ...req, exits: 0 }, w + O * 2, h + O * 2, { theme, darkness: 0.35, weather: 'silence', exact: true });
  const { l } = b;
  const s = new Board(l, b.rng, 0, id);
  b.plan = emptyPlan(id);
  const tag = (name: string, x: number, y: number): void => void (b.meta.anchors[name] = { x: x + O, y: y + O });
  const light = (x: number, y: number, color: number, k: number, r: number, z = 2.4): void => void addLight(l, x + O, y + O, color, k, r, z, 0.1);
  return {
    b,
    s,
    l,
    tag,
    light,
    rect: (x0, y0, x1, y1, tile, cut) => void s.rect(x0 + O, y0 + O, x1 + O - 1, y1 + O - 1, tile, { cut }),
    prop: (def, x, y, rot, scale) => {
      addProp(l, def, x + O, y + O, { rot: rot ?? b.rng.range(0, 6.28), scale, variant: b.rng.int(0, 255) });
      b.keepOut.push({ x: x + O, y: y + O, r: 1.6 });
    },
    lantern: (i, x, y) => {
      tag(`lantern${i}`, x, y);
      light(x, y, GOLD, 1.4, 6, 2.2);
      b.keepOut.push({ x: x + O, y: y + O, r: 1.4 });
    },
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
  for (const s of l.spawns) b.fair.push({ x: s.x, y: s.y, r: 3 }), b.keepOut.push({ x: s.x, y: s.y, r: 3 });
  b.fair.push({ ...e, r: 2 });
  b.keepOut.push({ ...e, r: 3 });
  f.tag('p1', p1[0], p1[1]);
  f.tag('p2', p2[0], p2[1]);
  f.tag('exit', exit[0], exit[1]);
  f.tag('seal', exit[0], exit[1]);
}
/** Entry points of summoned enemies. */
function entries(f: Frame, pts: readonly (readonly [number, number])[]): void {
  for (const [x, y] of pts) f.b.meta.enemySpawns.push({ x: x + O, y: y + O });
}
function finish(f: Frame, soft: readonly string[], density: number, back: BackdropSpec | null): RoomLayout {
  const { b, l } = f;
  if (soft.length > 0) fringe(b, edgeField(l), { soft, density, max: 60 });
  if (back) backdrop(b, back);
  return b.finish();
}

registerArena('arena_seelenrichter', (req) => {
  const f = open(req, 36, 26, 'seelenrichter', 'fi_richthof');
  const { rect, prop, tag, light, lantern } = f;
  rect(3, 3, 33, 24, F, 2);
  // the bench of the judges stands in an apse, the public came in through the porch
  rect(12, 1, 24, 4, F, 2);
  rect(14, 23, 22, 26, F, 1);
  // galleries of files behind the long walls, open at their ends
  for (const k of [0, 1]) {
    const x = (v: number): number => (k === 0 ? v : 36 - v);
    const r = (a: number, b: number, c: number, d: number, t: number, cut?: number): void => rect(Math.min(x(a), x(c)), b, Math.max(x(a), x(c)), d, t, cut);
    r(0, 5, 3, 9, F);
    r(0, 17, 3, 21, F);
    r(1, 11, 3, 15, F);
    r(4, 0, 9, 3, F, 1);
    prop('fi_register_shelf', x(1.2), 7, FRONT, 0.9);
    prop('fi_register_shelf', x(1.2), 19, FRONT, 0.9);
    if (k === 0) prop('fi_register_shelf', x(6.4), 1.3, 0, 0.9);
    prop('fi_ritual_brazier', x(2), 13);
    light(x(2), 13, CRIMSON, 0.8, 4, 1.2);
    prop('fi_statue_headless', x(11.4), 2.6, FRONT);
    prop('fi_banner_black_sun', x(14.4), 1.2, FRONT);
    prop('fi_candle_field', x(9), 4.2);
    prop('fi_candle_field', x(4.4), 15.8);
  }
  // four piers in a rectangle of 16 × 10 around the centre: cover against the beam
  for (const x of [10, 26]) for (const y of [8, 18]) rect(x - 1, y - 1, x + 1, y + 1, WALL);
  // the runner; when the verdict falls it becomes the line of the seal
  rect(16, 6, 20, 25, PAVE);
  rect(8, 12, 28, 14, PAVE);
  people(f, [16, 22], [20, 22], [29.5, 1.5], [18, 13]);
  tag('boss', 18, 6);
  tag('npc', 21.5, 6);
  tag('plate1', 9, 13);
  tag('plate2', 27, 13);
  prop('fi_judge_desk', 18, 2.6, FRONT, 1.3);
  light(18, 3, CRIMSON, 1.1, 8, 2.6);
  lantern(1, 5.5, 21.5);
  lantern(2, 30.5, 21.5);
  entries(f, [[6, 6], [30, 6], [5, 12], [31, 12], [12, 5], [24, 5], [8, 16], [28, 16]]);
  return finish(f, ['fi_candle_field', 'bones'], 0.2, { tall: ['fi_register_shelf', 'fi_statue_headless'], low: ['fi_candle_field'], chance: 0.16, scale: [0.9, 1.1] });
});

registerArena('arena_knochenkoloss', (req) => {
  const f = open(req, 40, 34, 'knochenkoloss', 'fi_knochenfeld');
  const { s, prop, tag, light, lantern, rect } = f;
  s.disc(20 + O, 17 + O, 18.4, 14.6, F, { rough: 1.6 });
  // valleys between the ramparts: they lead nowhere, but something came out of them
  for (const [x, y, r] of [[3.4, 9, 3.4], [36.6, 8.4, 3.2], [2.6, 23, 3.2], [37.4, 24, 3.4]] as const) s.disc(x + O, y + O, r, r * 0.9, F, { rough: 0.6 });
  rect(16, 28, 24, 33, F, 1);
  rect(15, 1, 25, 5, F, 2);
  // trodden ground from the gate to the entrance, and the ring the giant walks
  s.stroke([{ x: 20 + O, y: 2 + O }, { x: 19 + O, y: 12 + O }, { x: 21 + O, y: 24 + O }, { x: 20 + O, y: 31 + O }], 3, PAVE, { over: [F], wobble: 0.8 });
  s.ring(20 + O, 17 + O, 11, 9.4, 1.6, PAVE, { over: [F] });
  people(f, [18, 30], [22, 30], [20.5, 4.5], [20, 17]);
  tag('boss', 20, 14);
  tag('npc', 20, 8);
  tag('half1', 13, 17);
  tag('half2', 27, 17);
  const d = 11 / Math.SQRT2;
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([kx, ky], i) => lantern(i + 1, 20 + kx * d, 17 + ky * d));
  prop('fi_gate_palace', 20, -0.6, FRONT, 1);
  light(20, 2, GOLD, 0.9, 7, 2.6);
  // eight piles near the rim; whoever hides behind one is wrong
  for (const [x, y, k] of [[5.4, 13, 1], [34.8, 13, 1], [4.6, 18.6, 0.9], [35.4, 19, 0.9], [10, 6.4, 1], [30.2, 6.4, 1], [10.4, 28.4, 1.05], [29.8, 28.2, 1.05]] as const) prop('fi_bone_pile', x, y, undefined, k);
  prop('fi_bone_arch', 3, 9, 0.6, 1.2);
  prop('fi_bone_arch', 37, 8.4, 2.4, 1.2);
  prop('fi_cracked_bell', 2.6, 23.4);
  prop('fi_statue_headless', 37.4, 24, Math.PI);
  prop('fi_candle_field', 14.6, 3.2);
  prop('fi_candle_field', 25.4, 3.2);
  entries(f, [[8, 10], [32, 10], [7, 22], [33, 22], [13, 8], [27, 8], [12, 25], [28, 25]]);
  return finish(f, ['bones', 'bones', 'fi_candle_field'], 0.6, { tall: ['fi_bone_arch', 'fi_bone_pile'], low: ['bones', 'fi_bone_pile'], chance: 0.45, scale: [0.95, 1.6] });
});

registerArena('arena_nharos', (req) => {
  const f = open(req, 48, 48, 'nharos', 'fi_sonnenhof');
  const { s, l, prop, tag, light } = f;
  l.tiles.fill(Tile.Void);
  const c = 24 + O;
  s.disc(c, c, 22, 22, F);
  // gold inlay: the ring at 12 m and seven rays that end at the anchors
  s.ring(c, c, 12, 12, 1.6, PAVE, { over: [F] });
  for (let i = 1; i <= 7; i++) {
    const p = anchorAt(c, c, 15.6, i);
    const q = anchorAt(c, c, 12.6, i);
    s.stroke([q, p], 1.4, PAVE, { over: [F] });
  }
  s.disc(c, c, 2.6, 2.6, PAVE, { over: [F] });
  people(f, [22, 43], [26, 43], [24.5, 4.5], [24, 24]);
  tag('boss', 24, 24);
  tag('npc', 24, 38);
  for (let i = 1; i <= 7; i++) {
    const p = anchorAt(24, 24, 18, i);
    tag(`anchor${i}`, p.x, p.y);
    prop('fi_chain_anchor', p.x, p.y, Math.atan2(24 - p.y, 24 - p.x), 1);
    // the seventh is empty: no light either
    if (i < 7) light(p.x, p.y, GOLD, 0.7, 5, 2);
  }
  tag('rune1', 4.5, 24);
  tag('rune2', 43.5, 24);
  for (const k of [0.5, 2.5, 4.5, 6.5]) {
    const a = Math.PI / 2 + (k / 7) * Math.PI * 2;
    const x = 24 + Math.cos(a) * 20;
    const y = 24 + Math.sin(a) * 20;
    prop('fi_ritual_brazier', x, y, 0, 1.2);
    light(x, y, CRIMSON, 0.8, 4, 1.2);
  }
  light(24, 24, 0x9a6be0, 1.1, 14, 6);
  // between the anchors
  entries(f, [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5].map((k) => [24 + Math.cos(Math.PI / 2 + (k / 7) * Math.PI * 2) * 17, 24 + Math.sin(Math.PI / 2 + (k / 7) * Math.PI * 2) * 17] as const));
  return finish(f, ['fi_candle_field'], 0.3, null);
});
