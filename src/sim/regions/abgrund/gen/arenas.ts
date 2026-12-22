/**
 * The three arenas (docs/regions/abgrund.md, E-f11 … E-f13):
 *   arena_risswandler        broken palace floor with a mosaic ring and three pairs of rift fields
 *   arena_spiegelzwilling    closed mirror hall with broken corners, chapels and two apses, six by four plates of glass,
 *                            four free standing mirrors
 *   arena_stimme_der_leere   the Kanzel: an octagon over nothing, no rail, no cover; its wedges can fall
 * Their state changes (closed fields, broken plates, fallen wedges) belong to the mechanics of the bosses.
 */
import { Tile, type RoomLayout } from '../../../api';
import { emptyPlan } from '../../../world/compose';
import { addHazard, addLight, addProp } from '../../../world/grid';
import { RoomBuilder, registerArena, type RoomRequest } from '../../../world/roomgen';
import { walkableArea } from '../../../world/toolkit';
import { segmentAt } from '../segments';
import { CYAN, MAGENTA, PALE_GOLD, VIOLET } from './clusters';
import { drift } from './dress';
import { voidEdge } from './hazards';
import { AbSite, F, PAVE, PIT, TAU, WALL, at } from './site';

const HALF = Math.PI / 2;
type P2 = readonly [number, number];

interface Frame {
  b: RoomBuilder;
  s: AbSite;
  l: RoomLayout;
  prop(def: string, x: number, y: number, rot?: number, scale?: number): void;
  tag(name: string, x: number, y: number): void;
  light(x: number, y: number, color: number, k: number, r: number, z?: number): void;
}
function open(req: RoomRequest, w: number, h: number, id: string, theme: string, weather: string): Frame {
  const b = new RoomBuilder({ ...req, exits: 0 }, w, h, { theme, darkness: 0, weather });
  const { l } = b;
  const s = new AbSite(l, b.rng, 0, id);
  b.plan = emptyPlan(id);
  return {
    b,
    s,
    l,
    prop: (def, x, y, rot, scale) => void addProp(l, def, x, y, { rot: rot ?? b.rng.range(0, TAU), scale: scale ?? 1, variant: b.rng.int(0, 255) }),
    tag: (name, x, y) => void (b.meta.anchors[name] = { x, y }),
    light: (x, y, color, k, r, z) => void addLight(l, x, y, color, k, r, z ?? 2.2, 0.15),
  };
}
/** Spawns, the way out, the middle; what the later passes have to keep free. */
function people(f: Frame, p1: P2, p2: P2, exits: readonly P2[], center: P2, spots: readonly P2[]): void {
  const { b, l } = f;
  l.spawns = [at(p1[0], p1[1]), at(p2[0], p2[1])];
  for (const e of exits) b.meta.exits.push(at(e[0], e[1]));
  l.tags.center = at(center[0], center[1]);
  b.refreshMask();
  b.area = walkableArea(l);
  for (const s of l.spawns) b.keepOut.push({ ...s, r: 3 });
  f.tag('center', center[0], center[1]);
  f.tag('p1', p1[0], p1[1]);
  f.tag('p2', p2[0], p2[1]);
  f.tag('exit', exits[0][0], exits[0][1]);
  for (const [x, y] of spots) b.meta.enemySpawns.push({ x, y });
}

registerArena('arena_risswandler', (req) => {
  const W = 36;
  const H = 34;
  const f = open(req, W, H, 'risswandler', 'ab_schwebende_ruinen', 'void_drift');
  const { s, l, b, prop, tag, light } = f;
  const X = 18;
  const Y = 17;
  // the plate: an octagon somebody has let fall
  const rough = [0, 1, -0.6, 0.5, -0.8, 0.8, -0.4, 0.6];
  s.poly(Array.from({ length: 8 }, (_, i) => at(X + Math.cos(((i + 0.5) / 8) * TAU) * (15.1 + rough[i]), Y + Math.sin(((i + 0.5) / 8) * TAU) * (13 + rough[(i + 3) % 8] * 0.7))), F);
  for (const [x, y, rx, ry] of [[4.6, 9, 2, 2.4], [31.6, 25, 2.2, 2], [27, 5, 2.4, 1.6], [9.4, 28.4, 2, 1.5]]) s.shard(x, y, rx, ry, { n: 5, tile: PIT, over: [F] });
  s.ring(X, Y, 6.5, 6.5, 1, PAVE, { over: [F] });
  for (let i = 0; i < 4; i++) {
    const a = i * HALF + TAU / 8;
    s.stroke([at(X + Math.cos(a) * 7, Y + Math.sin(a) * 7), at(X + Math.cos(a) * 11, Y + Math.sin(a) * 10.4)], 1.4, PAVE, { over: [F] });
  }
  s.disc(X, Y, 1.8, 1.8, PAVE);
  // the approach in the south
  s.rect(X - 3, Y + 10, X + 2, Y + 13, F, { cut: 1 });
  tag('boss', X, Y);
  tag('half_a', X - 5, Y);
  tag('half_b', X + 5, Y);
  const pairs: readonly (readonly [P2, P2])[] = [[[X - 10, Y], [X + 10, Y]], [[X, Y - 8], [X, Y + 8]], [[X - 2.8, Y - 2.8], [X + 2.8, Y + 2.8]]];
  people(f, [X - 1.4, Y + 11.6], [X + 1.4, Y + 11.6], [[X + 0.5, Y - 10.5]], [X, Y], [[X - 9, Y - 5], [X + 9, Y - 5], [X - 9, Y + 5], [X + 9, Y + 5], [X - 5, Y - 7], [X + 5, Y - 7]]);
  voidEdge(l);
  pairs.forEach(([p, q], i) => {
    for (const [k, c] of [['a', p], ['b', q]] as const) {
      addHazard(l, 'hz_teleport_field', 'circle', c[0], c[1], 1.2, { phase: i });
      light(c[0], c[1], MAGENTA, 0.6, 3, 0.8);
      tag(`tp_${i}${k}`, c[0], c[1]);
    }
  });
  prop('ab_bundring_pile', X, Y, 0, 1.3);
  for (let i = 0; i < 4; i++) {
    const a = i * HALF + TAU / 8;
    const x = X + Math.cos(a) * 10.4;
    const y = Y + Math.sin(a) * 9.6;
    prop('ab_void_lantern', x, y, 0, 1.1);
    light(x, y, MAGENTA, 1.4, 7);
  }
  // two arches that belonged to the hall, out of reach
  s.hang('ab_ruin_arch_floating', X - 8, 2, 1.7, HALF);
  s.hang('ab_ruin_arch_floating', X + 8, 2, 1.7, HALF);
  s.hang('ab_rift_tear', X - 1, 1.6, 1.6, HALF);
  light(X, 3, VIOLET, 1.2, 9, 3);
  drift(b, s, ['ab_floating_rock', 'ab_stair_fragment', 'ab_debris_drift', 'ab_floating_rock'], 12);
  return b.finish();
});

registerArena('arena_spiegelzwilling', (req) => {
  const f = open(req, 44, 34, 'spiegelzwilling', 'ab_spiegelhalle', '');
  const { s, l, b, prop, tag, light } = f;
  const X = 22;
  const Y = 17;
  const SIDES = [-1, 1] as const;
  l.tiles.fill(WALL);
  // one metre of firm floor around six by four plates of five metres; the corners are broken off in steps
  s.rect(X - 16, Y - 11, X + 15, Y + 10, F);
  s.rect(X - 15, Y - 10, X + 14, Y + 9, PAVE);
  const steps = [6, 4, 3, 1, 1];
  steps.forEach((n, row) => {
    for (let k = 0; k < n; k++) for (const x of [X - 16 + k, X + 15 - k]) for (const y of [Y - 11 + row, Y + 10 - row]) s.set(x, y, WALL);
  });
  // vestibule and choir: half rounds at both ends
  for (const sx of SIDES) {
    s.disc(X + sx * 15.5, Y, 4.6, 5.2, F, { over: [WALL] });
    s.ring(X + sx * 15.5, Y, 3.1, 3.7, 1, PAVE, { over: [F] });
  }
  // three chapels in each long wall, the middle one a transept; piers stand between them
  for (const sy of SIDES) {
    const row = (d: number): number => Y - 0.5 + sy * (d + 0.5); // d = rows beyond the hall
    s.rect(X - 4, row(11), X + 3, row(13), F);
    for (const x of [X - 4, X + 3]) s.set(x, row(13), WALL);
    s.rect(X - 2, row(11), X + 1, row(12), PAVE);
    for (const sx of SIDES) {
      const cx = X - 0.5 + sx * 8.5;
      s.rect(cx - 1.5, row(11), cx + 1.5, row(12), F);
      for (const px of [5, 6]) s.set(X - 0.5 + sx * (px + 0.5), row(10), WALL);
    }
  }
  // the floor once showed a sun: a ring and its rays, laid over the plates
  s.ring(X, Y, 5.2, 5.2, 1, F, { over: [PAVE] });
  s.disc(X, Y, 1.7, 1.7, F);
  for (const sx of SIDES) for (const sy of SIDES) s.stroke([at(X + sx * 4.4, Y + sy * 3.6), at(X + sx * 11.5, Y + sy * 8.4)], 1, F, { over: [PAVE] });
  tag('boss', X, Y - 4);
  tag('twin_a', X, Y - 9);
  tag('twin_b', X, Y + 9);
  tag('echo', X + 3, Y);
  people(f, [X - 16.5, Y - 1.5], [X - 16.5, Y + 1.5], [[X + 17.5, Y + 0.5]], [X, Y], [[X - 4, Y - 7], [X + 4, Y - 7], [X - 4, Y + 7], [X + 4, Y + 7], [X + 11.5, Y - 6], [X + 11.5, Y + 6]]);
  voidEdge(l);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) addHazard(l, 'hz_shifting_arena', 'rect', X - 12.5 + c * 5, Y - 7.5 + r * 5, 2.5, { h: 2.5, phase: -1 });
  for (const sx of SIDES) for (const sy of SIDES) prop('ab_mirror_slab', X + sx * 8, Y + sy * 5, Math.atan2(sy * 5, sx * 8), 1);
  for (const sy of SIDES) {
    const face = sy < 0 ? HALF : -HALF;
    // the transepts: in the north the great mirror, in the south the rings of those who looked into it
    prop('ab_mirror_broken', X, Y + sy * 13.2, face, 1.3);
    for (const sx of SIDES) {
      if (sy < 0) prop('ab_statue_inverted', X + sx * 2.6, Y + sy * 13, face, 0.9);
      else prop('ab_crystal_cluster', X + sx * 2.7, Y + sy * 12.7, 0, 0.75);
      prop('ab_mirror_broken', X + sx * 8.5, Y + sy * 13.1, face, 0.9);
      prop('ab_void_lantern', X + sx * 14.6, Y + sy * 5.9, 0, 0.9);
      prop('ab_debris_drift', X + sx * 7.2, Y + sy * 11.4);
      prop('ab_debris_drift', X + sx * 12, Y + sy * 7.7);
      light(X + sx * 8.5, Y + sy * 11, CYAN, 0.8, 7);
    }
    prop(sy < 0 ? 'ab_rift_tear' : 'ab_bundring_pile', X, Y + sy * 11.8, face, 1.1);
    light(X, Y + sy * 11.5, sy < 0 ? VIOLET : PALE_GOLD, 1, 8);
  }
  for (const sy of SIDES) {
    prop('urn', X - 18.4, Y + sy * 3.2);
    prop('ab_crystal_spire', X + 18, Y + sy * 3.6, 0, 0.8);
  }
  light(X, Y, CYAN, 1, 11, 4);
  light(X - 16, Y, MAGENTA, 0.8, 7);
  light(X + 16.5, Y, MAGENTA, 0.8, 7);
  return b.finish();
});

/** Wedges the fight has torn out of the pulpit when the story comes back to it. */
const FALLEN: readonly number[] = [0, 3, 8, 11, 14];

registerArena('arena_stimme_der_leere', (req) => {
  const after = req.roomType === 'story';
  const f = open(req, 40, 40, 'stimme_der_leere', 'ab_kanzel', after ? 'stillness' : 'void_drift');
  const { s, l, b, prop, tag, light } = f;
  const C = 20;
  const edge = (r: number): { x: number; y: number }[] => Array.from({ length: 8 }, (_, i) => at(C + Math.cos(((i + 0.5) / 8) * TAU) * r, C + Math.sin(((i + 0.5) / 8) * TAU) * r));
  s.poly(edge(17.9), F);
  // the seams between the wedges are part of the floor: whoever reads them knows where it will break
  s.each((x, y, t) => {
    if (t !== F) return t;
    const dx = x + 0.5 - C;
    const dy = y + 0.5 - C;
    const r = Math.hypot(dx, dy);
    if (r > 17.5) return PAVE;
    if (r < 5 && r > 3.8) return PAVE;
    const k = segmentAt(dx, dy);
    return k >= 0 && k % 2 === (k < 8 ? 0 : 1) ? PAVE : F;
  });
  if (after) s.each((x, y, t) => {
    const k = segmentAt(x + 0.5 - C, y + 0.5 - C);
    return (t === F || t === PAVE) && FALLEN.includes(k) ? PIT : t;
  });
  tag('boss', C, C - 6);
  tag('pipes', C, 2);
  tag('crystal_l', C - 12, C);
  tag('crystal_r', C + 12, C);
  // six chains hold it (the corners in the north and in the south are free)
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => i !== 5 && i !== 1);
  corners.forEach((i, n) => {
    const a = ((i + 0.5) / 8) * TAU;
    tag(`chain${n + 1}`, C + Math.cos(a) * 17.2, C + Math.sin(a) * 17.2);
    s.hang('ab_chain_link_giant', C + Math.cos(a) * 21.5, C + Math.sin(a) * 21.5, 1.5, a);
  });
  for (let k = 0; k < 16; k++) {
    const r = k < 8 ? 8 : 13.6;
    const a = ((k % 8) + 0.5) * (TAU / 8) + (k < 8 ? 0 : TAU / 16);
    tag(k < 8 ? `seg_i${k}` : `seg_o${k - 8}`, C + Math.cos(a) * r, C - Math.sin(a) * r);
  }
  const doors: readonly P2[] = after ? ([[C + 0.5, 4.5], [C - 4.5, 5.5], [C + 5.5, 5.5]] as const).slice(0, Math.max(1, req.exits)) : [[C + 0.5, 4.5]];
  people(f, [C - 1.5, C + 12], [C + 1.5, C + 12], doors, [C, C], after ? [] : [[C - 9, C - 4], [C + 9, C - 4], [C - 6, C + 5], [C + 6, C + 5], [C - 5, C - 11], [C + 5, C - 11]]);
  voidEdge(l);
  if (after) {
    // she is gone; the seal lies where she stood
    tag('seal', C, C - 3);
    tag('beat', C, C - 1);
    b.station(req.variant === 'npc' ? 'npc_spot' : 'memory_echo', 'story', C, C - 1, 0);
    b.interact('lore_tablet', 'lore0', at(C - 3.5, C + 2.5));
    light(C, C - 3, PALE_GOLD, 1.6, 12);
  } else light(C, C - 6, PALE_GOLD, 1.3, 11);
  for (const [k, d] of [[-7.2, 2.2], [-3.6, 1.6], [0, 1.3], [3.6, 1.6], [7.2, 2.2]]) addProp(l, 'ab_song_pipes', C + k, Math.max(1.2, d - 0.1), { rot: HALF, scale: k === 0 ? 1.1 : 0.95, variant: 1 });
  for (let i = 0; i < 4; i++) {
    const a = i * HALF + TAU / 8;
    light(C + Math.cos(a) * 12, C + Math.sin(a) * 12, i % 2 === 0 ? MAGENTA : VIOLET, 0.9, 9, 3);
  }
  light(C - 12, C, CYAN, 0.6, 5, 1.4);
  light(C + 12, C, CYAN, 0.6, 5, 1.4);
  drift(b, s, ['ab_floating_rock', 'ab_debris_drift', 'ab_statue_inverted'], 14);
  if (l.tiles.includes(Tile.Wall)) for (let i = 0; i < l.tiles.length; i++) if (l.tiles[i] === WALL) l.tiles[i] = PIT;
  return b.finish();
});
