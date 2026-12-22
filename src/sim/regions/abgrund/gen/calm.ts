/** Rooms without a normal fight (E-f9): arrival, treasure, merchant, shrine, secret, trial, rest and the soul puzzle. */
import type { Point } from '../../../world/grid';
import { plates } from './halle';
import { AbSite, F, ICE, PAVE, PIT, TAU, WALL, at, mix } from './site';

/** start: the last landing of the stair from the city above. */
export function ankunft(s: AbSite): void {
  const { w, h } = s;
  s.shard(w * 0.44, h * 0.62, w * 0.34, h * 0.32, { n: 9, rough: 0.16 });
  s.band([at(w * 0.16, h * 0.76), at(w * 0.46, h * 0.68), at(w * 0.72, h * 0.72)], 3);
  // the stair that ends in mid air
  s.neck([at(w * 0.3, h * 0.4), at(w * 0.24, h * 0.2)], 4, PAVE);
  s.put('ab_stair_fragment', w * 0.2, h * 0.24, 0.4);
  s.isle(w * 0.84, h * 0.4, 3.4);
  s.span(at(w * 0.84, h * 0.4), at(w * 0.62, h * 0.55), 2.4);
  s.nook(w * 0.84, h * 0.4, 2);
  s.c.spawn = at(w * 0.44, h - 5.5);
  s.doorways({ one: 0.5, two: [0.34, 0.66], three: [0.22, 0.5, 0.78] }, () => 4.5, [at(w * 0.46, h * 0.46), at(w * 0.26, h * 0.3), at(w * 0.8, h * 0.36)]);
  s.c.landmark = at(w * 0.28, h * 0.62);
  s.c.spots.camp = at(w * 0.6, h * 0.66);
  s.area('heart', w * 0.46, h * 0.6, 4, 3);
}

/** treasure: a small plate behind a bridge that may not hold. */
export function scholle(s: AbSite): void {
  const { w, h, rng } = s;
  s.shard(w * 0.3, h * 0.66, w * 0.24, h * 0.26, { n: 8 });
  s.shard(w * 0.46, h * 0.3, w * 0.17, h * 0.17, { n: 7 });
  s.neck([at(w * 0.34, h * 0.55), at(w * 0.42, h * 0.36)], 4, PAVE);
  const c = at(w * 0.8, h * 0.56);
  s.isle(c.x, c.y, 5, 8);
  s.span(at(w * 0.42, h * 0.62), c, 2.8);
  s.span(at(w * 0.54, h * 0.34), at(c.x - 1, c.y - 3), 2.4);
  s.c.spots.chest = at(c.x + 1, c.y - 0.6);
  s.put('ab_crystal_spire', c.x + 0.8, c.y - 3, 0, 1.1);
  s.put('ab_crystal_spire', c.x + 3.4, c.y + 0.8, 0, 0.9);
  s.nook(w * 0.12, h * 0.6, 2);
  s.c.spawn = at(w * 0.3, h - 5.5);
  s.doorways({ one: 0.46, two: [0.3, 0.6], three: [0.2, 0.46, 0.72] }, () => 4.5, [at(w * 0.46, h * 0.28), at(w * 0.4, h * 0.3)]);
  s.c.landmark = at(w * 0.24, h * 0.6);
  s.area('heart', w * 0.34, h * 0.62, 4, 3);
  s.area('glade', c.x, c.y, 3, 3);
  s.area('glade', w * 0.46, h * 0.3, 3, 2);
  if (rng.chance(0.3)) s.c.spots.brittle = mix(at(w * 0.42, h * 0.62), c, 0.45);
}

/** merchant: a ruined niche, three walls against the wind that is not there. */
export function nische(s: AbSite): void {
  const { w, h } = s;
  const c = at(w * 0.5, h * 0.48);
  s.plaza(w * 0.22, h * 0.26, w * 0.78, h * 0.74, 2, 4);
  s.shard(w * 0.5, h * 0.8, 6, 3.4, { n: 8 });
  s.neck([at(w * 0.5, h * 0.8), c], 5);
  const m = at(c.x, h * 0.4);
  s.c.spots.merchant = m;
  s.put('ab_ruin_wall_tilted', m.x - 4.4, m.y - 0.4, 0.25);
  s.put('ab_ruin_wall_tilted', m.x, m.y - 3.2, Math.PI / 2);
  s.put('ab_ruin_wall_tilted', m.x + 4.4, m.y - 0.4, -0.25);
  for (const [x, y] of [[-2.6, 1.6], [2.8, 1.4], [-3, -1.8]]) s.put(x < 0 && y > 0 ? 'crate' : 'urn', m.x + x, m.y + y);
  s.put('ab_void_lantern', m.x + 2.6, m.y - 1.8, 0);
  s.put('ab_void_lantern', m.x - 5.6, m.y + 2.6, 0);
  s.isle(w * 0.1, h * 0.5, 3, 6);
  s.span(at(w * 0.1, h * 0.5), at(w * 0.28, h * 0.5), 2.4);
  s.nook(w * 0.11, h * 0.5, 2);
  s.c.spawn = at(w * 0.5, h - 5.5);
  s.doorways({ one: 0.62, two: [0.3, 0.7], three: [0.22, 0.5, 0.78] }, () => 4.5, [at(w * 0.32, h * 0.32), at(w * 0.68, h * 0.32), at(w * 0.6, h * 0.3)]);
  s.area('heart', c.x, c.y + 2, 4, 3);
}

/** shrine: the ring of an anchor, six lights around it. */
export function ankerring(s: AbSite): void {
  const { w, h } = s;
  const c = at(w * 0.5, h * 0.5);
  s.disc(c.x, c.y, 8.4, 7.6, F);
  s.ring(c.x, c.y, 6.6, 6, 1.6, PAVE, { over: [F] });
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * TAU;
    s.put('ab_void_lantern', c.x + Math.cos(a) * 6.4, c.y + Math.sin(a) * 5.8, 0, 1.1);
  }
  s.c.spots.shrine = at(c.x, c.y - 0.5);
  s.link(w * 0.5, h - 6.5, 0, 6, 3.6, 2.6);
  s.disc(w * 0.5, h - 6, 2.6, 2.2, PAVE);
  s.span(at(c.x, h - 8), at(c.x, c.y + 5), 3.2);
  s.link(w * 0.12 + 1, c.y, Math.PI / 2, 5, 3, 2.2);
  s.link(w * 0.88 - 1, c.y, Math.PI / 2, 5, 3, 2.2);
  s.span(at(w * 0.2, c.y), at(c.x - 7, c.y), 2.4);
  s.span(at(w * 0.8, c.y), at(c.x + 7, c.y), 2.4);
  s.nook(w * 0.12, c.y - 3.6, 1.6);
  s.c.spawn = at(w * 0.5, h - 5.5);
  s.doorways({ one: 0.5, two: [0.32, 0.68], three: [0.22, 0.5, 0.78] }, () => 4.5, [at(c.x, c.y - 6), at(c.x - 4, c.y - 5), at(c.x + 4, c.y - 5)]);
  s.area('heart', c.x, c.y, 4, 4);
}

/** secret: an island with no way to it but the field behind the mirror. */
export function insel(s: AbSite): void {
  const { w, h } = s;
  const a = at(w * 0.34, h * 0.7);
  s.shard(a.x, a.y, 7, 5, { n: 8 });
  const c = at(w * 0.64, h * 0.32);
  s.shard(c.x, c.y, 6.4, 4.8, { n: 9, rough: 0.14 });
  s.shard(c.x, c.y, 3.6, 2.6, { n: 6, tile: PAVE, over: [F] });
  s.span(at(a.x + 3, a.y - 2), at(c.x - 2, c.y + 2), 2.4);
  s.c.spots.chest = at(c.x, c.y - 0.5);
  s.c.spots.lore0 = at(c.x - 4, c.y + 1.5);
  s.put('ab_bundring_pile', c.x + 2.4, c.y + 1.2, 0, 1.3);
  s.put('ab_statue_inverted', c.x - 2.2, c.y - 2.6, Math.PI / 2, 1.2);
  s.put('ab_statue_inverted', c.x + 2.4, c.y - 2.6, Math.PI / 2, 1.2);
  s.pair(at(a.x - 4, a.y + 0.5), at(c.x + 4, c.y - 0.5));
  s.c.spawn = at(a.x, h - 6);
  s.shard(a.x, h - 6, 4.6, 3, { n: 7 });
  s.doorways({ one: 0.3, two: [0.22, 0.5], three: [0.2, 0.44, 0.72] }, () => 4.5, [at(a.x - 3, a.y - 3), at(c.x - 3, c.y - 1), at(c.x + 2, c.y - 2)]);
  s.area('heart', a.x, a.y, 4, 3);
}

/** challenge I: the hall whose floor never rests. */
export function plattenprobe(s: AbSite): void {
  const { w, h } = s;
  s.rect(3, 5, w - 4, h - 4, F, { cut: 4 });
  s.rect(w * 0.5 - 5, 2, w * 0.5 + 4, 6, F, { cut: 1 });
  const c = at(w * 0.5, h * 0.52);
  s.c.spawn = at(w * 0.5, h - 5);
  plates(s, 4, 6, Math.floor((w - 7) / 5), Math.floor((h - 10) / 5), 4, 0.62, [s.c.spawn, c, at(w * 0.5, 4)]);
  for (const [u, v, r] of [[0.24, 0.3, 0.7], [0.76, 0.3, -0.7], [0.24, 0.74, -0.7], [0.76, 0.74, 0.7]]) s.slabs.push({ x: w * u, y: h * v, rot: r });
  s.each((_x, _y, t) => (t === PIT ? WALL : t));
  s.l.tiles.forEach((_t, i) => {
    const x = i % w;
    const y = Math.floor(i / w);
    if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) s.l.tiles[i] = WALL;
  });
  s.exitsAt({ one: 0.5, two: [0.4, 0.6], three: [0.24, 0.5, 0.76] }, (x) => s.northRow(x));
  s.c.spots.altar = c;
  s.c.spots.chest = at(w * 0.5, h * 0.3);
  s.area('heart', c.x, c.y, 5, 4);
  for (const u of [0.18, 0.82]) s.area('glade', w * u, h * 0.5, 3, 3);
}
/** challenge II: one great link, and gravity changes its mind every twelve seconds. */
export function kettenprobe(s: AbSite): void {
  const { w, h, rng } = s;
  const c = at(w * 0.5, h * 0.5);
  s.link(c.x, c.y, 0, w * 0.4, h * 0.36, 5.6);
  s.shard(c.x, c.y, 4.4, 3.4, { n: 8, rough: 0.1 });
  s.span(at(c.x, c.y), at(c.x - w * 0.3, c.y), 2.6);
  s.span(at(c.x, c.y), at(c.x + w * 0.3, c.y), 2.6);
  s.c.spots.altar = at(c.x, h - 9);
  s.c.spots.chest = at(c.x, c.y);
  s.c.spawn = at(c.x - 6, h - 6);
  s.disc(c.x - 6, h - 6, 4, 2.8, PAVE);
  s.pylons.push(at(c.x + (rng.chance(0.5) ? 9 : -9), h * 0.24));
  s.doorways({ one: 0.5, two: [0.34, 0.66], three: [0.24, 0.5, 0.76] }, () => 4.5, [at(c.x, h * 0.2), at(c.x - 6, h * 0.2), at(c.x + 6, h * 0.2)]);
  s.area('heart', c.x, h * 0.78, 5, 3);
  s.area('glade', c.x - w * 0.33, c.y, 3, 4);
  s.area('glade', c.x + w * 0.33, c.y, 3, 4);
}

/** rest: a paved terrace with a rail all the way round. */
export function gelaender(s: AbSite): void {
  const { w, h } = s;
  const c = at(w * 0.5, h * 0.52);
  s.pulpit(c.x, c.y, 9, 2.4);
  for (let i = 0; i < 8; i++) {
    if (i === 2) continue; // the way in; the doors have their own gap
    const a = (i / 8) * TAU;
    if (i === 6) continue;
    for (let k = -2; k <= 2; k++) s.rails.push({ x: c.x + Math.cos(a) * 8.6 - Math.sin(a) * k * 1.3, y: c.y + Math.sin(a) * 8.6 + Math.cos(a) * k * 1.3, rot: a + Math.PI / 2 });
  }
  const south = at(c.x, h - 5.5);
  s.rect(south.x - 4, south.y - 2, south.x + 4, south.y + 2, PAVE, { cut: 1 });
  s.neck([south, c], 4.4, PAVE);
  s.c.spots.rest = at(c.x, c.y - 0.5);
  s.c.spots.fountain = at(c.x + 4.4, c.y - 2.4);
  s.put('ab_ruin_wall_tilted', c.x - 5, c.y - 3.4, 0.7);
  s.put('tent', c.x - 4.4, c.y + 1.6, 0.5);
  s.put('ab_void_lantern', c.x + 5.4, c.y + 2.6, 0);
  s.put('crate', c.x - 2.8, c.y - 3.8);
  s.c.spawn = south;
  s.doorways({ one: 0.5, two: [0.36, 0.64], three: [0.24, 0.5, 0.76] }, () => 4.5, [at(c.x, c.y - 7), at(c.x - 2.5, c.y - 6), at(c.x + 2.5, c.y - 6)], 3);
  s.area('heart', c.x, c.y, 4, 4);
}

/**
 * puzzle I: two islands with a plate each; together they hold a bridge of light to the northern plate (gate cells =
 * the cells of the bridge, which stay void until then).
 */
export function zwillingsinseln(s: AbSite): void {
  const { w, h } = s;
  const c = at(w * 0.5, h * 0.62);
  s.pulpit(c.x, c.y, 6, 1.6);
  s.shard(c.x, h - 6, 5, 3.2, { n: 7 });
  s.neck([at(c.x, h - 6), c], 4);
  const a = at(w * 0.17, h * 0.52);
  const b = at(w * 0.83, h * 0.52);
  s.shard(a.x, a.y, 5, 4.4, { n: 8, rough: 0.12 });
  s.shard(b.x, b.y, 5, 4.4, { n: 8, rough: 0.12 });
  s.span(a, at(c.x - 4, c.y), 2.6);
  s.span(b, at(c.x + 4, c.y), 2.6);
  s.c.spots.plate1 = a;
  s.c.spots.plate2 = b;
  s.put('ab_statue_inverted', a.x - 2.6, a.y - 2, 0.4, 1.3);
  s.put('ab_statue_inverted', b.x + 2.6, b.y - 2, Math.PI - 0.4, 1.3);
  s.c.spawn = at(c.x, h - 5.5);
  north(s, at(c.x, c.y - 5));
  s.c.landmark = null;
  s.area('heart', c.x, c.y, 3, 3);
  s.nook(a.x - 1.5, a.y + 2, 1.6);
}
/** puzzle II: the same void, but two crystals behind mirrors: both have to ring at once. */
export function spiegelpaar(s: AbSite): void {
  const { w, h } = s;
  const c = at(w * 0.5, h * 0.66);
  s.plaza(w * 0.3, h * 0.5, w * 0.7, h - 4, 0, 3);
  for (const k of [-1, 1]) {
    const p = at(c.x + k * w * 0.33, h * 0.56);
    s.pulpit(p.x, p.y, 5, 1.4);
    s.span(p, at(c.x + k * 5, c.y - 1), 2.8);
    s.c.spots[k < 0 ? 'crystal1' : 'crystal2'] = at(p.x + k * 1, p.y - 1.4);
    s.slabs.push({ x: p.x + k * 2.6, y: p.y + 2, rot: k * 0.8 }, { x: c.x + k * 5, y: h * 0.56, rot: -k * 0.8 });
  }
  s.each((x, y, t) => (t === PAVE && Math.abs(x + 0.5 - c.x) < 1.1 && y > h * 0.52 && y < h * 0.76 ? ICE : t));
  s.c.spawn = at(c.x, h - 5.5);
  north(s, at(c.x, h * 0.5 + 0.5));
  s.area('heart', c.x, c.y, 4, 3);
  s.nook(c.x - w * 0.33, h * 0.56 + 2.6, 1.6);
}
/** The far plate with the doors and the chest, and the void in front of it. */
function north(s: AbSite, front: Point): void {
  const { w } = s;
  const n = Math.max(1, Math.min(3, s.doors));
  const x0 = w * 0.5 - 8 - (n > 1 ? 3 : 0);
  s.rect(x0, 3, w - 1 - x0, 7, PAVE, { cut: 2 });
  s.shard(w * 0.5, 7, 4.4, 2.6, { n: 7 });
  s.c.spots.gate = at(w * 0.5, 8.5);
  s.c.spots.front = front;
  s.exitsAt({ one: 0.5, two: [0.38, 0.62], three: [0.32, 0.5, 0.68] }, (x) => s.northRow(x));
}
