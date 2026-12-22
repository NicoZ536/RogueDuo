/** Story and event stages (E-f10). Tags: `beat` (where the scene plays) and the marks named in the document. */
import { AbSite, F, PAVE, PIT, SPAN, TAU, WALL, at } from './site';

const HALF = Math.PI / 2;

/** One long bridge over nothing, five bells on its rail; the voices come from below. */
export function echoBridge(s: AbSite): void {
  const { w, h } = s;
  const c = at(w * 0.5, h * 0.5);
  s.shard(w * 0.5, h - 6, 9, 4.2, { n: 9 });
  s.band([at(w * 0.5 - 7, h - 5), at(w * 0.5 + 7, h - 6)], 2.4);
  s.shard(w * 0.5, 7.5, 9.5, 4.4, { n: 9 });
  s.span(at(c.x, h - 8), at(c.x, 9), 3.4);
  // the middle of the bridge is wide enough to stop
  s.rect(c.x - 3.5, c.y - 2.5, c.x + 2.5, c.y + 1.5, SPAN, { cut: 1 });
  for (let i = 0; i < 5; i++) s.put('ab_echo_bell', c.x + (i % 2 === 0 ? -2.8 : 2.8) * (Math.abs(i - 2) < 1 ? 1.2 : 0.75), h - 11.5 - i * ((h - 23) / 4), 0, 0.9);
  s.c.spots.story = at(c.x, c.y);
  s.c.spots.chor = at(c.x + 9, c.y - 2);
  s.c.spots.lore0 = at(c.x - 5.6, h - 6);
  s.c.spots.lore1 = at(c.x + 6, 7.5);
  s.c.spawn = at(c.x, h - 5.5);
  s.exitsAt({ one: 0.5, two: [0.38, 0.62], three: [0.32, 0.5, 0.68] }, (x) => s.northRow(x));
  for (const k of [-1, 1]) {
    s.hang('ab_chain_link_giant', c.x + k * w * 0.32, c.y - 3, 1.9, 0.6 * k);
    s.hang('ab_statue_inverted', c.x + k * 7.5, c.y + 3, 1.6, HALF);
    s.hang('ab_floating_rock', c.x + k * 10, c.y + 7, 1.5);
  }
  s.area('heart', c.x, h - 7, 4, 2);
}

/** An island, an arch that carries nothing, and the rings of all the others. */
export function floatingRuin(s: AbSite): void {
  const { w, h } = s;
  const c = at(w * 0.5, h * 0.48);
  s.shard(c.x, c.y, 9.4, 7, { n: 10, rough: 0.15 });
  s.shard(c.x, c.y - 0.5, 5.4, 3.8, { n: 7, tile: PAVE, over: [F] });
  s.put('ab_ruin_arch_floating', c.x, c.y - 4, HALF, 1.5);
  s.put('ab_bundring_pile', c.x + 3, c.y - 1.6, 0, 1.5);
  s.put('ab_void_lantern', c.x - 3.6, c.y - 3, 0);
  s.put('ab_void_lantern', c.x + 4.6, c.y - 3.2, 0);
  s.put('ab_statue_inverted', c.x - 6, c.y - 1.8, 0.3, 1.2);
  s.shard(w * 0.42, h - 6, 6, 3.6, { n: 8 });
  s.span(at(w * 0.42, h - 7), at(c.x - 1, c.y + 4), 3);
  s.isle(w * 0.86, h * 0.68, 3.4, 7);
  s.span(at(w * 0.86, h * 0.68), at(c.x + 6, c.y + 2), 2.4);
  s.c.spots.story = at(c.x, c.y - 1.4);
  s.c.spots.memory = at(c.x, c.y - 1.4);
  s.c.spots.lore0 = at(w * 0.86, h * 0.68);
  s.c.spots.lore1 = at(c.x - 5.4, c.y + 1.6);
  s.c.spawn = at(w * 0.42, h - 5.5);
  s.doorways({ one: 0.62, two: [0.36, 0.66], three: [0.26, 0.5, 0.76] }, () => 4.5, [at(c.x + 3, c.y - 5), at(c.x - 4, c.y - 4.6)]);
  s.area('heart', c.x, c.y + 2, 4, 3);
}

/** Six chains are taut, the seventh hangs into the room: its last link is the floor one stands on. */
export function chainPit(s: AbSite): void {
  const { w, h } = s;
  const c = at(w * 0.5, h * 0.66);
  s.disc(c.x, c.y, 8, 6.6, F);
  s.ring(c.x, c.y, 6.4, 5.2, 1.4, PAVE, { over: [F] });
  s.put('ab_anchor_ring', c.x - 4.4, c.y - 1.5, 0, 1.4);
  // the broken link
  const e = at(w * 0.66, h * 0.3);
  s.link(e.x, e.y, -0.7, 6, 3.6, 2.6);
  s.shard(e.x + 5, e.y - 4, 3, 2.4, { n: 5, tile: PIT, over: [PAVE] });
  s.span(at(c.x + 3, c.y - 4), at(e.x - 2.6, e.y + 2.8), 3);
  for (let i = 0; i < 6; i++) s.hang('ab_chain_link_giant', w * (0.08 + i * 0.105), 4.5 + (i % 2) * 2.4, 1.7, HALF + 0.12 * (i - 2.5));
  s.c.spots.story = at(c.x + 1, c.y);
  s.c.spots.altar = at(c.x, c.y);
  s.c.spots.chain7 = at(e.x, e.y);
  s.c.spots.lore0 = at(e.x - 2.6, e.y + 2.6);
  s.c.spots.lore1 = at(c.x - 5.6, c.y + 2);
  s.c.spawn = at(c.x, h - 5);
  s.disc(c.x, h - 5, 4, 2.4, PAVE);
  s.neck([at(c.x, h - 5), c], 4);
  s.doorways({ one: 0.36, two: [0.24, 0.48], three: [0.2, 0.42, 0.84] }, () => 5, [at(c.x - 3, c.y - 5), at(e.x + 1, e.y - 3.4)]);
  s.area('heart', c.x, c.y, 4, 3);
}

/** The hall without dangers; the northern wall is one mirror. */
export function mirrorHall(s: AbSite): void {
  const { w, h } = s;
  const c = at(w * 0.5, h * 0.5);
  s.rect(4, 4, w - 5, h - 4, F, { cut: 5 });
  s.rect(6, 6, w - 7, h - 7, PAVE, { cut: 5 });
  for (const k of [-1, 1]) {
    s.rect(c.x + k * w * 0.27, h * 0.36, c.x + k * w * 0.27, h * 0.44, WALL);
    s.rect(c.x + k * w * 0.27, h * 0.64, c.x + k * w * 0.27, h * 0.72, WALL);
    s.slabs.push({ x: c.x + k * 3.4, y: 6.4, rot: HALF }, { x: c.x + k * (w * 0.4), y: h * 0.56, rot: k * 0.2 });
    s.put('ab_void_lantern', c.x + k * 6.6, 7, 0, 1.1);
    s.put('ab_mirror_broken', c.x + k * (w * 0.36), h * 0.8, 0.4 * k);
  }
  s.slabs.push({ x: c.x, y: 5.8, rot: HALF });
  s.each((_x, _y, t) => (t === PIT ? WALL : t));
  s.l.tiles.forEach((_t, i) => {
    const x = i % w;
    const y = Math.floor(i / w);
    if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) s.l.tiles[i] = WALL;
  });
  s.c.spots.mirror = at(c.x, 6.4);
  s.c.spots.story = at(c.x, 10.5);
  s.c.spots.npc = at(c.x + 1.6, 10);
  s.c.spots.lore0 = at(w * 0.14, h * 0.5);
  s.c.spots.lore1 = at(w * 0.86, h * 0.72);
  s.c.spawn = at(c.x, h - 5.5);
  s.exitsAt({ one: 0.2, two: [0.2, 0.8], three: [0.16, 0.28, 0.8] }, (x) => s.northRow(x));
  s.area('heart', c.x, h * 0.6, 5, 3);
}

/** The forecourt of the pulpit: a rail, a bridge, and beyond it she waits. */
export function pulpitVoid(s: AbSite): void {
  const { w, h } = s;
  const c = at(w * 0.5, h * 0.66);
  s.pulpit(c.x, c.y, 8, 2);
  for (let i = 0; i < 8; i++) {
    if (i === 2 || i === 6) continue;
    const a = (i / 8) * TAU;
    for (let k = -2; k <= 2; k++) s.rails.push({ x: c.x + Math.cos(a) * 7.7 - Math.sin(a) * k * 1.25, y: c.y + Math.sin(a) * 7.7 + Math.cos(a) * k * 1.25, rot: a + HALF });
  }
  s.rect(c.x - 4, h - 7, c.x + 3, h - 4, PAVE, { cut: 1 });
  s.neck([at(c.x, h - 5), c], 4, PAVE);
  // the pulpit itself, far away
  s.shard(c.x, 7, 7, 3.4, { n: 9, rough: 0.12 });
  s.span(at(c.x, c.y - 6), at(c.x, 8), 3.2);
  for (const k of [-1, 1]) {
    s.put('ab_statue_inverted', c.x + k * 3.2, c.y - 5.2, HALF, 1.2);
    s.hang('ab_song_pipes', c.x + k * 8.6, 6.5, 1.8, HALF);
    s.hang('ab_song_pipes', c.x + k * 11, 7.5, 1.5, HALF);
    s.hang('ab_chain_link_giant', c.x + k * 14, h * 0.42, 1.8, k * 0.8);
  }
  s.c.spots.story = at(c.x, c.y - 1);
  s.c.spots.boss_view = at(c.x, 6);
  s.c.spots.npc = at(c.x + 2, c.y - 1.5);
  s.c.spots.lore0 = at(c.x - 5, c.y + 2);
  s.c.spots.lore1 = at(c.x + 5, c.y + 2);
  s.c.spawn = at(c.x, h - 5.5);
  s.exitsAt({ one: 0.5, two: [0.4, 0.6], three: [0.36, 0.5, 0.64] }, (x) => s.northRow(x));
  s.area('heart', c.x, c.y, 4, 3);
}

/** ev: an altar on a plate of its own that never quite holds still. */
export function floatingAltar(s: AbSite): void {
  const { w, h } = s;
  const c = at(w * 0.52, h * 0.44);
  s.pulpit(c.x, c.y, 5.6, 1.6);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + TAU / 8;
    s.put('ab_statue_inverted', c.x + Math.cos(a) * 4, c.y + Math.sin(a) * 3.8, a + Math.PI, 1.2);
  }
  s.shard(w * 0.32, h - 7, 7, 4.2, { n: 8 });
  s.shard(w * 0.78, h * 0.72, 4.6, 3.6, { n: 7 });
  s.span(at(w * 0.34, h - 8), at(c.x - 2, c.y + 4), 2.8);
  s.span(at(w * 0.4, h - 6.4), at(w * 0.74, h * 0.74), 2.4);
  s.span(at(w * 0.78, h * 0.68), at(c.x + 3, c.y + 2), 2.4);
  s.c.spots.altar = c;
  s.nook(w * 0.8, h * 0.72, 2);
  s.c.spawn = at(w * 0.32, h - 6);
  s.doorways({ one: 0.52, two: [0.34, 0.7], three: [0.24, 0.52, 0.8] }, () => 4.5, [at(c.x, c.y - 4), at(c.x - 3, c.y - 3), at(c.x + 3, c.y - 3)]);
  s.area('heart', w * 0.34, h - 8, 4, 2);
}

/** ev: two doors stand in the open, one of them leads nowhere. */
export function twinDoors(s: AbSite): void {
  const { w, h } = s;
  const c = at(w * 0.5, h * 0.6);
  s.plaza(w * 0.24, h * 0.42, w * 0.76, h * 0.8, 3, 4);
  s.shard(c.x, h - 5.6, 5, 3, { n: 7 });
  s.neck([at(c.x, h - 5.6), c], 4);
  for (const k of [-1, 1]) {
    const p = at(c.x + k * w * 0.24, h * 0.32);
    s.shard(p.x, p.y, 4.6, 3.6, { n: 7 });
    s.neck([p, at(c.x + k * 5, h * 0.48)], 3.6, PAVE);
    s.put('ab_ruin_arch_floating', p.x, p.y - 1.4, HALF, 1.3);
    s.put('ab_void_lantern', p.x - 2.4, p.y + 0.6, 0);
    s.put('ab_mirror_broken', c.x + k * 3.6, c.y + 3, 0.5 * k);
  }
  s.c.spots.altar = at(c.x, h * 0.54);
  s.c.spawn = at(c.x, h - 5);
  s.doorways({ one: 0.5, two: [0.26, 0.74], three: [0.24, 0.5, 0.76] }, () => 4.5, [at(c.x - w * 0.24, h * 0.32), at(c.x + w * 0.24, h * 0.32), at(c.x, h * 0.46)]);
  s.nook(w * 0.7, h * 0.7, 2);
  s.area('heart', c.x, c.y, 4, 3);
}

/** ev: a niche in a wall that has lost its building; somebody whispers. */
export function whisperNiche(s: AbSite): void {
  const { w, h } = s;
  const c = at(w * 0.46, h * 0.5);
  s.shard(c.x, c.y, 8.6, 6, { n: 9 });
  s.stroke([at(c.x - 4.6, c.y - 1), at(c.x - 4, c.y - 4.6), at(c.x, c.y - 5.6), at(c.x + 4, c.y - 4.6), at(c.x + 4.6, c.y - 1)], 1.4, WALL);
  s.shard(c.x, c.y - 1.8, 2.8, 2.2, { n: 6, tile: PAVE, over: [F] });
  s.put('ab_echo_bell', c.x - 2.4, c.y - 2.4, 0, 0.8);
  s.put('ab_void_lantern', c.x + 2.6, c.y - 2.6, 0);
  s.put('ab_bundring_pile', c.x - 5.4, c.y + 2.2, 0);
  s.shard(c.x + 2, h - 6, 5, 3.2, { n: 7 });
  s.neck([at(c.x + 2, h - 6), at(c.x, c.y + 3)], 3.8, PAVE);
  s.isle(w * 0.84, h * 0.5, 3.6, 7);
  s.span(at(w * 0.84, h * 0.5), at(c.x + 5, c.y + 1.6), 2.4);
  s.nook(w * 0.84, h * 0.5, 2);
  s.c.spots.altar = at(c.x, c.y - 1.6);
  s.c.spawn = at(c.x + 2, h - 5.5);
  s.doorways({ one: 0.84, two: [0.16, 0.82], three: [0.14, 0.62, 0.86] }, () => 4.5, [at(w * 0.84, h * 0.46), at(c.x - 6.4, c.y), at(c.x + 6, c.y - 1)]);
  s.area('heart', c.x, c.y + 2, 4, 2);
}

/** ev: the last lantern, and behind it nothing. */
export function lanternEdge(s: AbSite): void {
  const { w, h } = s;
  s.poly([at(2, h * 0.5), at(w * 0.3, h * 0.36), at(w * 0.5, h * 0.42), at(w * 0.7, h * 0.32), at(w * 0.8, h * 0.5), at(w * 0.72, h * 0.72), at(w * 0.84, h - 3), at(w * 0.2, h - 3), at(4, h * 0.8)], F);
  s.pieces.push({ kind: 'shard', x: w * 0.46, y: h * 0.66, r: 6 });
  s.band([at(4, h * 0.6), at(w * 0.44, h * 0.56), at(w * 0.72, h * 0.5)], 2.6);
  const e = at(w * 0.86, h * 0.3);
  s.shard(e.x, e.y, 3.6, 3, { n: 6 });
  s.neck([e, at(w * 0.7, h * 0.46)], 2.8);
  s.c.spots.altar = at(w * 0.72, h * 0.46);
  s.put('ab_void_lantern', e.x, e.y - 0.4, 0, 1.4);
  s.put('ab_stair_fragment', w * 0.24, h * 0.58, 0.3);
  s.put('ab_ruin_wall_tilted', w * 0.36, h * 0.5, 1.3);
  s.nook(w * 0.12, h * 0.7, 2);
  s.c.spawn = at(w * 0.46, h - 5);
  s.doorways({ one: 0.34, two: [0.22, 0.52], three: [0.16, 0.36, 0.56] }, () => 4.5, [at(w * 0.3, h * 0.42), at(w * 0.5, h * 0.46), at(w * 0.18, h * 0.5)]);
  s.area('heart', w * 0.46, h * 0.66, 5, 3);
}
