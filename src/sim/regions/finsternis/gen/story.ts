/**
 * Stagings of the story and of the events (docs/STORY_BIBLE.md, region VII): city_square, court_hall, ritual_court,
 * vision, threshold, threshold_open · queue_city, bakery, sundial, lantern_shop, fountain_black.
 */
import { F, FRONT, PAVE, PIT, WALL, type Board } from './board';
import { anchorAt } from './sonnenhof';

const DOORS = { one: 0.5, two: [0.3, 0.7], three: [0.22, 0.5, 0.78] } as const;

/** A square with four streets; what stands in its middle is told by the staging. */
function square(s: Board, rx: number, ry: number): { cx: number; cy: number } {
  const { w, h } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.5) + 0.5;
  s.disc(cx, cy, w * rx, h * ry, F);
  s.rect(cx - 3, cy, cx + 3, h - 3, F, { cut: 1 });
  s.rect(4, 3, w - 5, 6, F, { cut: 1 });
  s.stroke([{ x: 4, y: cy - 1 }, { x: cx, y: cy }], 4.4, F);
  s.stroke([{ x: w - 5, y: cy + 3 }, { x: cx, y: cy }], 4.4, F);
  for (const k of [-1, 1]) s.stroke([{ x: cx + k * w * 0.3, y: 5 }, { x: cx + k * w * 0.22, y: cy }], 3.6, F);
  s.rect(3, cy - 4, 6, cy + 1, F, { cut: 1 });
  s.rect(w - 7, cy + 1, w - 4, cy + 6, F, { cut: 1 });
  s.ring(cx, cy, w * rx * 0.7, h * ry * 0.7, 1.5, PAVE, { over: [F] });
  s.stroke([{ x: cx, y: h - 4 }, { x: cx, y: cy + h * ry * 0.7 }], 2.4, PAVE, { over: [F] });
  s.start(cx, h - 4.5);
  s.exitsAt(DOORS, () => 4);
  s.spot('lore0', 5, cy - 1.6);
  s.spot('lore1', w - 5, cy + 3.6);
  s.spot('npc', cx + 3, cy + 1);
  return { cx, cy };
}

export function stadtplatz(s: Board): void {
  const { cx, cy } = square(s, 0.32, 0.31);
  const { w } = s;
  // the baker's stall in the centre of everything: the only one that smells of nothing
  s.fix('fi_bread_stall', cx, cy - 2.4, FRONT, 1.2);
  s.fix('fi_hollow_citizen', cx, cy - 3.5, FRONT);
  s.spot('story', cx, cy + 0.4);
  s.row(cx - 7.6, cy + 3.8, cx - 7.6 + 2.6, cy - 4);
  s.fix('fi_market_stall', cx + 7, cy - 3, FRONT + 0.4);
  s.fix('fi_market_stall', cx + 7.6, cy + 3.4, -FRONT - 0.4);
  s.fix('fi_cart', cx - 9.4, cy + 2.4, 0.4);
  s.fix('fi_sun_dial', cx + 4.4, cy + 4.6, FRONT);
  s.lamp([cx - 3, cy + 3], [cx + 4, cy - 4.2], [w * 0.2, cy - 2.6], [w * 0.8, cy + 1]);
  s.spot('boss', cx, cy - 1.4);
}

export function gerichtssaal(s: Board): void {
  const { w, h, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.4) + 0.5;
  s.rect(cx - 9, 5, cx + 9, h - 6, F, { cut: 2 });
  s.rect(cx - 4, h - 7, cx + 4, h - 3, F, { cut: 1 });
  // galleries behind piers
  for (const k of [-1, 1]) {
    s.rect(cx + k * 9, 8, cx + k * 13, h - 9, F, { cut: 1 });
    for (let y = 7; y < h - 7; y += 4) s.rect(cx + k * 8.5 - 0.5, y, cx + k * 8.5 + 0.5, y + 1, WALL);
    s.fix('fi_register_shelf', cx + k * 12.4, h * 0.42, FRONT);
    s.fix('fi_register_shelf', cx + k * 12.4, h * 0.42 + 4, FRONT);
    s.fix('fi_banner_black_sun', cx + k * 4, 6, FRONT);
    s.fix('fi_candle_field', cx + k * 3.4, cy + 0.4);
  }
  s.rect(cx - 12, 3, cx + 12, 5, F, { cut: 1 });
  s.rect(cx - 1, cy + 1, cx + 1, h - 4, PAVE, { over: [F] });
  // the open book lies on the desk
  s.fix('fi_judge_desk', cx, cy - 2.4, FRONT, 1.1);
  s.spot('story', cx, cy + 0.6);
  s.spot('altar', cx, cy + 0.6);
  s.spot('lore0', cx - 11, h - 11);
  s.spot('lore1', cx + 11, h - 11);
  s.spot('npc', cx + 3, cy + 2);
  s.spot('boss', cx, cy - 1);
  s.start(cx, h - 4.5);
  s.exitsAt({ one: 0.5, two: [0.3, 0.7], three: [0.26, 0.5, 0.74] }, () => 4);
  s.row(cx + 4.4, h - 9, cx + 4.4, cy + 2);
  s.lamp([cx - 5, cy - 1.6], [cx + 5, cy - 1.6], [cx - 5, h - 9]);
  c.scenes.push({ x: cx - 11, y: 9.6, r: 1.6 });
}

function court(s: Board): { cx: number; cy: number; r: number } {
  const { w, h } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.48) + 0.5;
  const r = Math.min(w, h) * 0.38;
  s.poly(cx, cy, r + 0.6, 8, F, Math.PI / 8);
  for (const k of [-1, 1]) {
    s.disc(cx + k * (r + 1.4), cy, 3, 4, F);
    s.stroke([{ x: cx + k * r * 0.7, y: cy - r * 0.6 }, { x: cx + k * r * 0.9, y: 4 }], 3.6, F);
  }
  s.rect(cx - 3, cy + r - 2, cx + 3, h - 3, F, { cut: 1 });
  s.rect(cx - r, 3, cx + r, 5, F, { cut: 1 });
  s.rect(cx - 2, 4, cx + 2, cy - r + 2, F);
  s.ring(cx, cy, r * 0.72, r * 0.72, 1.6, PAVE, { over: [F] });
  s.start(cx, h - 4.5);
  s.exitsAt({ one: 0.5, two: [0.3, 0.7], three: [0.26, 0.5, 0.74] }, (x) => s.northRow(x));
  for (let i = 1; i <= 7; i++) {
    const p = anchorAt(cx, cy, r * 0.72, i);
    s.spot(`anchor${i}`, p.x, p.y);
    if (i < 7) s.fix('fi_chain_anchor', p.x, p.y, Math.atan2(cy - p.y, cx - p.x), 0.8);
  }
  s.spot('lore0', cx - r - 1.8, cy + 0.6);
  s.spot('lore1', cx + r + 1.8, cy + 0.6);
  s.spot('boss', cx, cy - 2);
  for (const k of [-1, 1]) s.fix('fi_ritual_brazier', cx + k * r * 0.86, cy - 2.4);
  return { cx, cy, r };
}
export function ritualplatz(s: Board): void {
  const { cx, cy, r } = court(s);
  s.fix('fi_sun_dial', cx, cy - 2.6, FRONT, 1.2);
  s.spot('story', cx, cy + 0.6);
  s.spot('altar', cx, cy + 0.6);
  s.spot('npc', cx + 3, cy + 1);
  s.lamp([cx - r * 0.5, cy + r * 0.5], [cx + r * 0.5, cy + r * 0.5], [cx - r * 0.5, cy - r * 0.5], [cx + r * 0.5, cy - r * 0.5]);
}
/** The seventh anchor is empty; somebody stands next to it. */
export function schwellenhof(s: Board): void {
  const { cx, cy, r } = court(s);
  s.fix('fi_gate_palace', cx, 1.4, FRONT, 0.9);
  s.spot('story', cx, cy + r * 0.72 - 0.4);
  s.spot('npc', cx + 2, cy + r * 0.72 - 0.4);
  s.fix('fi_candle_field', cx - 2.2, cy + r * 0.72);
  s.fix('fi_candle_field', cx + 2.2, cy + r * 0.72 + 1.2);
  s.lamp([cx - r * 0.4, cy + r * 0.3], [cx + r * 0.4, cy + r * 0.3]);
}

/** A memory without people: three pieces of the ring in full light. */
export function vision(s: Board): void {
  const { w, h } = s;
  s.void();
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.46) + 0.5;
  s.disc(cx, cy, w * 0.24, h * 0.23, PAVE);
  s.ring(cx, cy, w * 0.4, h * 0.38, 4, PAVE, { from: 0.9, arc: 1.6 });
  s.ring(cx, cy, w * 0.4, h * 0.38, 4, PAVE, { from: Math.PI + 0.35, arc: Math.PI - 0.7 });
  s.stroke([{ x: cx, y: cy }, { x: cx, y: h - 5 }], 3, PAVE);
  s.stroke([{ x: cx, y: cy }, { x: cx, y: 5 }], 3, PAVE);
  for (const k of [-1, 1]) s.disc(cx + k * w * 0.36, cy + 3, 2.6, 2.4, PAVE), s.stroke([{ x: cx + k * w * 0.2, y: cy + 1 }, { x: cx + k * w * 0.34, y: cy + 3 }], 2, PAVE);
  s.rect(cx - 5, h - 7, cx + 5, h - 3, PAVE, { cut: 2 });
  s.start(cx, h - 4.5);
  s.exitsAt({ one: 0.5, two: [0.34, 0.66], three: [0.28, 0.5, 0.72] }, (x) => s.northRow(x));
  s.spot('story', cx, cy);
  s.spot('lore0', cx - w * 0.36, cy + 3);
  s.spot('lore1', cx + w * 0.36, cy + 3);
  s.spot('npc', cx + 3, cy);
  s.spot('boss', cx, cy - 2);
  s.lamp([cx - 3.6, cy + 2.4], [cx + 3.6, cy + 2.4]);
}

/** What the court looks like when it is over: a ring of gold around nothing. */
export function koronaring(s: Board): void {
  const { w, h } = s;
  s.void();
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h / 2) + 0.5;
  const r = Math.min(w, h) / 2 - 5;
  s.ring(cx, cy, r, r, 5, PAVE);
  s.rect(cx - 4, h - 7, cx + 4, h - 3, PAVE, { cut: 1 });
  s.rect(cx - 6, 3, cx + 6, 7, PAVE, { cut: 1 });
  for (const k of [-1, 1]) s.disc(cx + k * (r + 0.6), cy, 3, 3.6, PAVE);
  s.start(cx, h - 4.5);
  s.exitsAt({ one: 0.5, two: [0.42, 0.58], three: [0.36, 0.5, 0.64] }, (x) => s.northRow(x));
  s.spot('story', cx, cy - r + 1.4);
  s.spot('altar', cx, cy - r + 1.4);
  s.spot('lore0', cx - r - 1, cy);
  s.spot('lore1', cx + r + 1, cy);
  s.spot('npc', cx + 3, cy - r + 1);
  s.spot('boss', cx, cy - r);
  void PIT;
}

// ── events ───────────────────────────────────────────────────────────────────
export function schlange(s: Board): void {
  const { cx, cy } = square(s, 0.3, 0.27);
  s.spot('altar', cx, cy);
  s.row(cx - 9, cy + 2.6, cx - 2, cy - 4.4);
  s.row(cx + 3, cy + 5.4, cx + 7.6, cy - 3.4);
  s.fix('fi_statue_headless', cx - 5, cy + 4.4, FRONT);
  s.fix('fi_market_stall', cx + 8.6, cy + 2.4, 0);
  s.lamp([cx - 2.8, cy + 2.4], [cx + 4.4, cy - 4.4], [cx + 10, cy + 3]);
}
export function baeckerei(s: Board): void {
  const { w, h } = s;
  const { cx, cy } = square(s, 0.27, 0.25);
  // the shop is open towards the square: oven room, counter, store
  s.rect(cx - 7, cy - 6, cx + 7, cy - 2, F, { cut: 1 });
  s.rect(cx - 7, cy - 2, cx - 4, cy - 2, WALL);
  s.rect(cx + 4, cy - 2, cx + 7, cy - 2, WALL);
  s.fix('fi_bread_stall', cx - 2.4, cy - 3.4, FRONT, 1.1);
  s.fix('fi_bread_stall', cx + 2.4, cy - 3.4, FRONT, 1.1);
  s.fix('fi_hollow_citizen', cx - 0.2, cy - 4.8, FRONT);
  s.fix('fi_market_stall', cx + 5.4, cy - 4.4, FRONT, 0.8);
  s.fix('fi_candle_field', cx - 5.6, cy - 4.6);
  s.spot('altar', cx, cy);
  s.row(cx + 3.6, cy + 5, cx + 3.6, cy - 0.6);
  s.fix('fi_cart', cx - 5.6, cy + 2.6, 0.6);
  s.lamp([cx - 3, cy + 1.4], [cx + 6.4, cy + 1.6], [w * 0.2, h * 0.36]);
}
export function sonnenuhr(s: Board): void {
  const { cx, cy } = square(s, 0.31, 0.3);
  s.ring(cx, cy, 5.4, 4.6, 1.2, PAVE, { over: [F] });
  s.fix('fi_sun_dial', cx, cy - 2.8, FRONT, 1.5);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    if (i % 3 === 0) s.fix('fi_ritual_brazier', cx + Math.cos(a) * 6.6, cy + Math.sin(a) * 5.4 + 0.2);
    else s.fix('fi_candle_field', cx + Math.cos(a) * 6.6, cy + Math.sin(a) * 5.4, a, 0.8);
  }
  s.spot('altar', cx, cy);
  s.lamp([cx - 3.4, cy + 1.6], [cx + 3.4, cy + 1.6], [cx + 9, cy - 2]);
}
export function laternenladen(s: Board): void {
  const { w, h } = s;
  const { cx, cy } = square(s, 0.25, 0.25);
  s.rect(cx + 5, cy - 5, w - 6, cy, F, { cut: 1 });
  s.rect(cx + 6, cy - 3, cx + 6, cy, WALL);
  s.fix('fi_market_stall', cx + 9.6, cy - 3.6, FRONT, 0.9);
  s.fix('fi_candle_field', cx + 8, cy - 1.4);
  s.fix('fi_candle_field', cx + 11, cy - 1);
  s.fix('fi_hollow_citizen', cx + 9.4, cy - 2, FRONT, 0.7);
  s.spot('altar', cx, cy - 0.6);
  // nobody lights as many as he does
  s.lamp([cx - 3, cy - 2.6], [cx + 3, cy - 2.6], [cx - 3, cy + 2.4], [cx + 3, cy + 2.4], [w * 0.2, h * 0.4], [cx + 8, cy + 2.6]);
  s.row(cx - 7, cy + 3, cx - 7, cy - 3.6);
}
export function brunnen(s: Board): void {
  const { cx, cy } = square(s, 0.31, 0.3);
  s.fix('fi_fountain_black', cx, cy - 3.4, FRONT);
  for (const [x, y, r] of [[-3.4, -2.4, 0.3], [3.4, -2.2, Math.PI - 0.3], [-1.6, -6.6, FRONT]] as const) s.fix('fi_hollow_citizen', cx + x, cy + y, r);
  s.spot('altar', cx, cy + 0.8);
  s.fix('fi_statue_headless', cx - 7.4, cy - 2, 0);
  s.fix('fi_statue_headless', cx + 7.4, cy - 2, Math.PI);
  s.fix('fi_cart', cx + 6.6, cy + 3.6, 2.6);
  s.lamp([cx - 3.4, cy + 2.6], [cx + 3.6, cy + 2.6], [cx + 9, cy - 1.6]);
}
