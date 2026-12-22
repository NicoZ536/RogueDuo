/**
 * Calm and special rooms of the desert, every one a place of its own:
 *   lager        camp between two dunes (start)            krypta        burial chamber, chest in a ring of plates (treasure)
 *   turm         top of a buried tower with a stall (merchant / rest)    nische    reading niche of two scribes (shrine)
 *   geheimfach   store room behind the shelves (secret)    windschatten  dune arena in an endless storm (challenge)
 *   schienenhalle  archive hall with two plates across a rail (puzzle)
 */
import { Tile } from '../../../api';
import type { Board } from './board';

const F = Tile.Floor;
const ALT = Tile.FloorAlt;
const WALL = Tile.Wall;
const PIT = Tile.Pit;
const PLANK = Tile.Bridge;
const FRONT = Math.PI / 2;
const EXITS = { one: 0.5, two: [0.28, 0.72], three: [0.2, 0.5, 0.8] } as const;

export function lager(s: Board): void {
  const { w, h, rng, c, n } = s;
  // a hollow between two crescents; the way out climbs between their horns
  s.disc(w * 0.5, h * 0.58, w * 0.4, h * 0.36, F, { rough: 2.2 });
  s.disc(w * 0.34, h * 0.36, w * 0.24, h * 0.26, F, { rough: 1.8 });
  s.disc(w * 0.68, h * 0.36, w * 0.24, h * 0.26, F, { rough: 1.8 });
  s.barchan(w * 0.3, h * 0.42, 3.6, n.wind);
  s.barchan(w * 0.72, h * 0.36, 3, n.wind + 0.3);
  s.caravan([{ x: w * 0.5, y: h - 4 }, { x: w * 0.52, y: h * 0.62 }, { x: w * 0.5, y: h * 0.36 }, { x: w * 0.5, y: 4 }], 2.6);
  const k = rng.pick([-1, 1]);
  const x = w * 0.5 + k * 5;
  const y = h * 0.62;
  s.fix('campfire', x, y, 0);
  s.fix('tent', x + k * 3, y - 1.4, k > 0 ? Math.PI - 0.4 : 0.4);
  s.fix('vw_awning_tattered', x + k * 0.6, y - 3, FRONT);
  s.fix('crate', x + k * 2.4, y + 1.6, 0.4);
  s.fix('vw_urn_scroll', x + k * 3.4, y + 1.2);
  s.fix('vw_signpost_blank', w * 0.5 - k * 2.4, h * 0.42, FRONT);
  s.fix('vw_rib_arch', w * 0.5 - k * 7, h * 0.7, 0.3);
  c.scenes.push({ x: w * 0.5 - k * 6.4, y: h * 0.56, r: 2 });
  c.spawn = { x: w * 0.5, y: h - 4.5 };
  s.exitsAt(EXITS, (v) => s.northRow(v));
}

export function krypta(s: Board): void {
  const { w, h, rng, c, n } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.4) + 0.5;
  // stair, ante-room, octagonal chamber with four burial niches
  s.rect(cx - 5, h - 8, cx + 5, h - 3, F, { cut: 2 });
  s.rect(cx - 1.5, cy + 4, cx + 1.4, h - 6, F);
  s.rect(cx - 8, cy - 6, cx + 8, cy + 5.4, F, { cut: 5 });
  for (const k of [-1, 1]) {
    s.rect(cx + k * 8, cy - 2, cx + k * 11, cy + 1.4, F, { cut: 1 });
    s.rect(cx + k * 5, h - 7, cx + k * 9, h - 5, F);
    s.rect(cx + k * 9, h - 9, cx + k * 11, h - 4, F, { cut: 1 });
    s.fix('vw_statue_scribe', cx + k * 6.4, cy - 3.4, FRONT);
    s.fix('vw_brazier', cx + k * 3.6, h - 7.4);
    for (let i = 0; i < 3; i++) s.fix('vw_urn_scroll', cx + k * (10.4 - (i % 2) * 0.8), cy - 1.4 + i * 1.1);
  }
  s.disc(cx, cy, 4.6, 3.8, ALT);
  // the plates lie in the ring, the lever hangs in the ante-room and is seen from the chest
  for (const a of [-Math.PI / 2, Math.PI / 6, (Math.PI * 5) / 6]) s.trap(cx + Math.cos(a) * 3.4, cy + Math.sin(a) * 2.9, a);
  const k = rng.pick([-1, 1]);
  n.levers.push({ x: cx + k * 10, y: h - 6.5 });
  s.fix('vw_gold_tablet', cx - k * 10, h - 6.4, FRONT);
  c.scenes.push({ x: cx - k * 10, y: h - 7.6, r: 1.6 });
  s.spot('chest', cx, cy);
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.4, 0.6], three: [0.34, 0.5, 0.66] }, (v) => s.northRow(v));
}

/** The tower top; the merchant's stall and the rest camp use the same ground, never the same furniture. */
export function turm(s: Board): void {
  const { w, h, rng, c, n } = s;
  const rest = s.l.roomType === 'rest';
  const k = rng.pick([-1, 1]);
  const cx = w * 0.5;
  s.disc(cx, h * 0.55, w * 0.42, h * 0.38, F, { rough: 2 });
  s.disc(cx - k * w * 0.22, h * 0.36, w * 0.2, h * 0.24, F, { rough: 1.6 });
  // the drift that buried the tower leans against it from up-wind
  s.barchan(cx + k * 1.5, h * 0.36, 4.4, n.wind);
  s.disc(cx, h * 0.56, 6, 3.8, ALT, { over: [F], rough: 1 });
  s.fix('vw_tower_top', cx - k * 3.6, h * 0.45, FRONT, 1.15);
  s.fix('vw_awning_tattered', cx, h * 0.45, FRONT, 1.1);
  s.fix('vw_rib_arch', cx - k * 8.4, h * 0.64, 0.4);
  if (rest) {
    s.spot('rest', cx + 0.5, h * 0.57);
    s.fix('tent', cx + k * 4.4, h * 0.52, k > 0 ? Math.PI - 0.3 : 0.3);
    s.fix('vw_bookshelf', cx + k * 6, h * 0.66, FRONT);
    s.fix('vw_scroll_heap', cx - k * 3, h * 0.66);
  } else {
    s.spot('merchant', cx + 0.5, h * 0.54);
    s.spot('altar', cx + 0.5, h * 0.54);
    s.spot('story', cx + 0.5, h * 0.54);
    s.spot('lore0', cx - w * 0.3, h * 0.56);
    s.spot('lore1', cx + w * 0.26, h * 0.5);
    s.spot('npc', cx + 3, h * 0.62);
    s.fix('crate', cx + k * 3.4, h * 0.5, 0.2);
    s.fix('crate', cx + k * 4.6, h * 0.52, 0.8);
    s.fix('vw_urn_scroll', cx + k * 3.6, h * 0.56);
    s.fix('vw_urn_scroll', cx + k * 4.5, h * 0.59);
    s.fix('campfire', cx - k * 4, h * 0.66, 0);
    s.fix('vw_brazier', cx + k * 2.4, h * 0.46);
  }
  c.scenes.push({ x: cx - k * w * 0.27, y: h * 0.4, r: 2 }, { x: cx + k * w * 0.3, y: h * 0.62, r: 2 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ ...EXITS, one: 0.5 - k * 0.22 }, (v) => s.northRow(v));
}

export function nische(s: Board): void {
  const { w, h, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  // a horseshoe of shelves around the lectern, an entrance hall, two reading cabinets
  s.disc(cx, h * 0.42, w * 0.36, h * 0.32, F);
  s.rect(cx - 4, h * 0.5, cx + 4, h - 3, F, { cut: 1 });
  for (const k of [-1, 1]) {
    s.rect(cx + k * w * 0.3, h * 0.36, cx + k * (w * 0.5 - 3.5), h * 0.36 + 3.6, F, { cut: 1 });
    s.fix('vw_statue_scribe', cx + k * 3.6, h * 0.36, k > 0 ? Math.PI : 0, 1.15);
    s.fix('vw_brazier', cx + k * 2.6, h * 0.62);
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + k * (0.62 + i * 0.5);
      s.fix('vw_bookshelf', cx + Math.cos(a) * w * 0.31, h * 0.42 + Math.sin(a) * h * 0.26, a + Math.PI);
    }
    s.fix('vw_gold_tablet', cx + k * 1.4, h * 0.7, FRONT);
    c.scenes.push({ x: cx + k * (w * 0.5 - 5.4), y: h * 0.36 + 2, r: 1.6 });
  }
  s.disc(cx, h * 0.4, 3.4, 2.8, ALT);
  s.fix('vw_lectern', cx, h * 0.4 - 2.4, FRONT);
  s.spot('shrine', cx, h * 0.41);
  s.rect(cx - w * 0.34, 4, cx + w * 0.34, 6, F, { cut: 1 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.3, 0.7], three: [0.24, 0.5, 0.76] }, (v) => s.northRow(v));
}

export function geheimfach(s: Board): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const k = rng.pick([-1, 1]);
  // an L of store rooms: shelves on both sides, the oldest lamp still burns
  s.rect(cx - 7, h * 0.46, cx + 7, h - 3, F, { cut: 2 });
  s.rect(cx + (k > 0 ? -1 : -10), 4, cx + (k > 0 ? 10 : 1), h * 0.6, F, { cut: 2 });
  s.rect(cx - k * 7, h * 0.56, cx - k * 10, h * 0.56 + 3.4, F, { cut: 1 });
  s.rect(cx + k * 2, 5, cx + k * 7, h * 0.5, ALT, { over: [F], cut: 1 });
  for (let i = 0; i < 3; i++) s.fix('vw_bookshelf', cx - k * (1.4 + i * 2.6) + k, h * 0.46 + 1, FRONT);
  for (let i = 0; i < 2; i++) s.fix('vw_bookshelf', cx + k * 9.4, 7 + i * 3, k > 0 ? Math.PI : 0);
  s.fix('vw_hourglass_large', cx + k * 1.4, 7, 0, 0.9);
  s.fix('vw_clockwork_servant', cx + k * 7.6, h * 0.58, k > 0 ? Math.PI : 0);
  s.fix('vw_scroll_heap', cx - k * 5.4, h - 5.4);
  s.fix('vw_urn_scroll', cx + k * 6.2, h - 5);
  s.fix('vw_urn_scroll', cx + k * 5.2, h - 4.4);
  s.fix('vw_gold_tablet', cx + k * 4.6, 10.4, FRONT);
  s.spot('chest', cx + k * 4.6, 7.6);
  s.spot('lore0', cx - k * 8.6, h * 0.56 + 1.8);
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5 + k * 0.14, two: [0.5 + (k > 0 ? 0.04 : -0.24), 0.5 + (k > 0 ? 0.24 : -0.04)], three: [0.42, 0.5, 0.58] }, (v) => s.northRow(v));
}

/** Six shelves in open ground and a storm that never ends: the only shelter moves with the wind. */
export function windschatten(s: Board): void {
  const { w, h, rng, c, n } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.52) + 0.5;
  s.disc(cx, cy, w * 0.41, h * 0.4, F, { rough: 1.8 });
  s.disc(cx - w * 0.3, cy - 2, w * 0.17, h * 0.24, F, { rough: 1.6 });
  s.disc(cx + w * 0.3, cy + 2, w * 0.17, h * 0.24, F, { rough: 1.6 });
  s.ring(cx, cy, 8, 6.4, 1.6, ALT, { over: [F] });
  // crescents outside the ring: they shelter nothing but close the view
  for (const [u, v] of [[-0.33, 0.3], [0.33, -0.3], [-0.2, -0.36], [0.2, 0.36]]) s.barchan(cx + w * u, cy + h * v, 2.9, n.wind);
  const a0 = rng.range(0, 1);
  for (let i = 0; i < 6; i++) {
    const a = a0 + (i / 6) * Math.PI * 2;
    s.fix('vw_bookshelf', cx + Math.cos(a) * 8.6, cy + Math.sin(a) * 6.8, a + Math.PI / 2 + rng.range(-0.3, 0.3));
  }
  s.fix('vw_rib_arch', cx - 12, cy + 3, 0.5);
  s.spot('altar', cx, cy);
  s.spot('chest', cx, cy - h * 0.29);
  s.area('heart', cx, cy, 8, 6);
  c.scenes.push({ x: cx - w * 0.36, y: cy - 1, r: 1.8 }, { x: cx + w * 0.36, y: cy + 1, r: 1.8 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt(EXITS, (v) => s.northRow(v));
}

/** Two bays with a plate each; the rail between them carries the shelves that part the pair. */
export function schienenhalle(s: Board): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  s.rect(4, 7, w - 5, h - 3, F, { cut: 3 });
  const my = Math.floor(h * 0.6) + 0.5;
  // bays: the side walls bulge into the hall above and below them
  for (const k of [-1, 1]) {
    s.rect(cx + k * (w / 2 - 4), 13, cx + k * (w / 2 - 8 + rng.int(0, 1)), 14, WALL);
    s.rect(cx + k * (w / 2 - 4), h - 6, cx + k * (w / 2 - 8 + rng.int(0, 1)), h - 5, WALL);
    s.rect(cx + k * 8 - 0.5, my - 3, cx + k * 8 + 0.5, my - 2, WALL);
    s.rect(cx + k * 8 - 0.5, my + 2, cx + k * 8 + 0.5, my + 3, WALL);
    s.fix('vw_lectern', cx + k * (w / 2 - 6), my - 2.4, k > 0 ? Math.PI : 0);
    s.fix('vw_bookshelf', cx + k * (w / 2 - 6.4), my + 3, FRONT);
    c.scenes.push({ x: cx + k * (w / 2 - 7), y: 10.6, r: 1.6 });
  }
  s.rail(cx, my, 1.5, Math.min(6, h * 0.22), Math.PI / 2, 2);
  // gear shaft in the southern hall, planked
  s.rect(cx + 3, h - 7, cx + 6, h - 6, PIT, { over: [F] });
  s.rect(cx + 4, h - 7, cx + 5, h - 6, PLANK, { over: [PIT] });
  s.fix('vw_hourglass_large', cx - 5, my + 4, 0);
  s.fix('vw_clockwork_servant', cx + 5.4, 11, FRONT);
  s.fix('vw_gear_pile', cx + 7.6, h - 5.6);
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.3, 0.7], three: [0.2, 0.5, 0.8] }, () => 2);
}
