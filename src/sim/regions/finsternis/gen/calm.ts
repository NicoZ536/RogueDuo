/**
 * Compositions of the calm rooms (E-F06). Each of them shows another thing the people of Auren still do.
 *   torgasse   a bend of the street, the row passes at its edge (start)
 *   schalter   the counter at the end of the row: the chest lies behind it (treasure)
 *   brotmarkt  half circle of bread stalls, one of them open for business (merchant)
 *   nische     chapel of the sun: octagon, aisle, four fields of candles (shrine)
 *   aktenkeller / hinterhof   (secret)
 *   rundhof    round yard, one lantern in the middle, the sun above it (challenge)
 *   laternenkreis   three posts around a fire (rest)
 *   spalier    avenue with the row in its middle, a plate on either side (puzzle)
 */
import { F, FRONT, PAVE, THIN, WALL, type Board } from './board';

const THREE = [0.2, 0.5, 0.8] as const;

export function torgasse(s: Board): void {
  const { w, h, c } = s;
  const x = Math.round(w * 0.34) + 0.5;
  const path = [{ x, y: h - 4 }, { x, y: h * 0.62 }, { x: w * 0.5, y: h * 0.46 }, { x: w * 0.62, y: h * 0.4 }, { x: w * 0.64, y: 4 }];
  s.stroke(path, 6.4, F);
  s.stroke([{ x: 4, y: 5 }, { x: w - 5, y: 5 }], 4.2, F);
  s.rect(w * 0.7, h * 0.4, w - 4, h - 5, F, { cut: 2 });
  s.stroke([{ x: w * 0.6, y: h * 0.45 }, { x: w * 0.76, y: h * 0.56 }], 3.6, F);
  s.rect(3, h * 0.46, 6, h * 0.46 + 3, F, { cut: 1 });
  s.rect(6, h * 0.46 + 1, x - 2, h * 0.46 + 2, F);
  s.stroke(path, 2.6, PAVE, { over: [F] });
  s.start(x, h - 4);
  s.exitsAt({ one: 0.64, two: [0.2, 0.64], three: [0.18, 0.5, 0.82] }, () => 4);
  s.row(w * 0.16, 6.4, w * 0.5, 6.4);
  s.lamp([w * 0.5 - 2, h * 0.36]);
  s.fix('fi_cart', w * 0.76, h - 6.4, 0.4);
  s.fix('fi_statue_headless', w * 0.72, h * 0.46, FRONT);
  s.fix('fi_market_stall', x - 2, h * 0.36, 0.2);
  s.scene(4.6, h * 0.46 + 1.6, 1.8);
  c.landmark = null;
}

export function schalter(s: Board): void {
  const { w, h, rng } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const side = rng.chance(0.5) ? 1 : -1;
  // hall of the counter; the chest stands in the vault behind it, the row leads there
  s.rect(cx - 9, h * 0.34, cx + 9, h - 7, F, { cut: 2 });
  s.rect(cx - 4, h - 8, cx + 4, h - 3, F, { cut: 1 });
  s.rect(cx + side * 9, h * 0.44, cx + side * 14, h * 0.44 + 6, F, { cut: 1 });
  s.rect(cx - side * 13, h * 0.5, cx - side * 9, h * 0.5 + 4, F, { cut: 1 });
  s.rect(cx - 12, 3, cx + 12, 6, F, { cut: 1 });
  for (const k of [-1, 1]) s.rect(cx + k * 7, 6, cx + k * 7 + 1, h * 0.36, F);
  for (const k of [-1, 1]) for (const y of [h * 0.46, h * 0.64]) s.rect(cx + k * 5.5 - 0.5, y, cx + k * 5.5 + 0.5, y + 1, WALL);
  const vy = Math.floor(h * 0.44 + 3) + 0.5;
  s.stroke([{ x: cx, y: h - 4 }, { x: cx, y: vy }, { x: cx + side * 12, y: vy }], 2.4, PAVE, { over: [F] });
  s.spot('chest', cx + side * 11.6, vy);
  s.start(cx, h - 4.5);
  s.exitsAt({ one: 0.5, two: [0.3, 0.7], three: [0.26, 0.5, 0.74] }, () => 4);
  s.row(cx - side * 2.4, vy + 1.9, cx + side * 6.6, vy + 1.9);
  s.lamp([cx + side * 9, vy - 2], [cx - side * 3, h * 0.38]);
  s.fix('fi_judge_desk', cx, h * 0.34 + 1.8, FRONT);
  s.fix('fi_register_shelf', cx - side * 11, h * 0.5 + 0.6, FRONT, 0.9);
  s.fix('fi_corona_shard', cx + side * 13, vy - 2);
  s.fix('fi_corona_shard', cx + side * 13, vy + 2.2);
  s.fix('fi_candle_field', cx + side * 10, vy - 2.2);
  s.scene(cx - side * 11, h * 0.5 + 2.4, 1.8);
}

export function brotmarkt(s: Board): void {
  const { w, h } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.5) + 0.5;
  s.disc(cx, cy, w * 0.33, h * 0.32, F);
  s.stroke([{ x: cx, y: cy }, { x: cx, y: h - 4 }], 5, F);
  s.stroke([{ x: 4, y: cy + 3 }, { x: w - 5, y: cy + 1 }], 4, F);
  s.rect(3, cy, 6, cy + 5, F, { cut: 1 });
  s.rect(w - 7, cy - 2, w - 4, cy + 3, F, { cut: 1 });
  s.rect(5, 3, w - 6, 5, F, { cut: 1 });
  for (const k of [-1, 1]) s.stroke([{ x: cx + k * w * 0.24, y: 5 }, { x: cx + k * w * 0.22, y: cy }], 3.2, F);
  s.ring(cx, cy, w * 0.2, h * 0.19, 1.6, PAVE, { over: [F] });
  s.stroke([{ x: cx, y: h - 4 }, { x: cx, y: cy + 4 }], 2.4, PAVE, { over: [F] });
  s.spot('merchant', cx, cy - 1.4);
  s.start(cx, h - 4.5);
  s.exitsAt({ one: 0.27, two: [0.27, 0.73], three: [0.27, 0.5, 0.73] }, () => 4);
  // the real stall between the dead ones
  s.fix('fi_market_stall', cx, cy - 4, FRONT);
  s.fix('fi_bread_stall', cx - 4.4, cy - 2.6, FRONT + 0.4);
  s.fix('fi_bread_stall', cx + 4.4, cy - 2.6, FRONT - 0.4);
  s.fix('fi_bread_stall', cx - 6.6, cy + 1.4, FRONT + 1.2);
  s.fix('fi_bread_stall', cx + 6.6, cy + 1.4, FRONT - 1.2);
  for (const k of [-1, 1]) {
    s.fix('fi_hollow_citizen', cx + k * 4.4, cy - 3.8, FRONT);
    s.fix('fi_hollow_citizen', cx + k * 7.8, cy + 1.6, k > 0 ? Math.PI : 0);
  }
  s.lamp([cx - 2.6, cy + 3.4], [cx + 8, cy - 2.4]);
  s.fix('fi_cart', w - 6, cy + 2, 1.2);
  s.scene(4.8, cy + 3, 1.8);
}

export function nische(s: Board): void {
  const { w, h } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.44) + 0.5;
  const r = Math.min(w, h) * 0.32;
  s.poly(cx, cy, r, 8, F, Math.PI / 8);
  for (const k of [-1, 1]) {
    s.disc(cx + k * (r + 1), cy, 3, 3.4, F);
    s.rect(cx + k * (r - 1), cy - 1, cx + k * (r + 1), cy + 1, F);
    s.stroke([{ x: cx + k * r * 0.7, y: cy - r * 0.6 }, { x: cx + k * r, y: 4 }], 3.4, F);
  }
  s.rect(cx - 2.5, cy + r - 2, cx + 2.5, h - 3, F);
  s.rect(cx - 4, h - 7, cx + 4, h - 3, F, { cut: 1 });
  s.rect(cx - r, 3, cx + r, 5, F, { cut: 1 });
  s.rect(cx - 3, 5, cx + 3, cy - r + 1, WALL);
  s.ring(cx, cy, r * 0.7, r * 0.7, 1.4, PAVE, { over: [F] });
  s.rect(cx - 1, cy + 3, cx + 1, h - 4, PAVE, { over: [F] });
  s.spot('shrine', cx, cy);
  s.start(cx, h - 4.5);
  s.exitsAt({ one: 0.5, two: [0.3, 0.7], three: [0.26, 0.5, 0.74] }, () => 4);
  s.fix('fi_statue_sun', cx, cy - r + 2.4, FRONT, 1.15);
  for (const [x, y] of [[-1, -0.5], [1, -0.5], [-1, 0.55], [1, 0.55]]) s.fix('fi_candle_field', cx + x * r * 0.62, cy + y * r, 0, 1.2);
  s.lamp([cx - r * 0.62, cy + r * 0.2]);
  s.fix('fi_statue_headless', cx - r - 1.6, cy - 1.6, 0);
  s.fix('fi_statue_headless', cx + r + 1.6, cy - 1.6, Math.PI);
  s.scene(cx - r - 1.4, cy + 1.2, 1.6);
  s.scene(cx + r + 1.4, cy + 1.2, 1.6);
}

export function aktenkeller(s: Board): void {
  const { w, h, rng } = s;
  const cx = Math.floor(w / 2) + 0.5;
  // four stacks between low walls, the last one holds the chest
  s.rect(4, 5, w - 5, h - 4, F, { cut: 2 });
  s.rect(cx - 3, 3, cx + 3, 5, F, { cut: 1 });
  for (const [k, top] of [[-6, 0], [5, 1]] as const) {
    s.rect(cx + k, top ? 5 : 8, cx + k + 1, top ? h - 9 : h - 5, WALL);
  }
  s.rect(3, h * 0.42, 5, h * 0.42 + 3, F);
  s.rect(w - 6, h * 0.3, w - 3, h * 0.3 + 3, F, { cut: 1 });
  s.spot('chest', w - 6.5, h * 0.36);
  s.spot('lore0', 6.5, h * 0.48);
  s.start(cx, h - 4.5);
  s.exitsAt({ one: 0.5, two: [0.3, 0.7], three: THREE }, (x) => s.northRow(x));
  for (const y of [7, 10.5]) s.fix('fi_register_shelf', 7, y, FRONT, 0.9);
  s.fix('fi_register_shelf', cx - 1.6, 8.6, 0, 0.9);
  s.fix('fi_register_shelf', w - 8, h - 6.4, FRONT, 0.9);
  s.fix('fi_judge_desk', cx + 1.4, 11.4, FRONT, 0.8);
  s.fix('fi_candle_field', cx + 3, 8);
  s.fix('fi_candle_field', w - 8.4, h * 0.36 - 1.4);
  for (let i = 0; i < 3; i++) s.set(rng.int(7, w - 8), rng.int(7, h - 6), THIN, [F]);
  s.lamp([cx + 3, h - 6.4]);
}

export function hinterhof(s: Board): void {
  const { w, h } = s;
  const cx = Math.floor(w / 2) + 0.5;
  s.rect(4, 6, cx + 2, h - 6, F, { cut: 2 });
  s.rect(cx - 4, h - 8, cx + 4, h - 3, F, { cut: 1 });
  s.rect(cx, h - 10, w - 5, h - 5, F, { cut: 2 });
  s.rect(w - 9, 6, w - 5, h - 8, F, { cut: 1 });
  s.rect(cx - 3, 3, cx + 3, 6, F);
  s.rect(7, h * 0.44, 10, h * 0.44 + 2, WALL);
  s.spot('chest', w - 7, 8);
  s.spot('lore0', 6.5, 8.5);
  s.start(cx, h - 4.5);
  s.exitsAt({ one: 0.5, two: [0.3, 0.5], three: [0.28, 0.5, 0.78] }, (x) => s.northRow(x));
  s.fix('fi_cart', 6.6, h - 8, 0.3);
  s.fix('fi_bread_stall', cx + 6, h - 9, FRONT);
  s.fix('fi_hollow_citizen', cx + 6.2, h - 10, FRONT);
  s.fix('fi_market_stall', 6.4, h * 0.44 + 4.4, 0);
  s.fix('fi_candle_field', w - 6.4, 9.6);
  s.fix('fi_statue_headless', cx + 0.6, 8.4, FRONT);
  s.lamp([w - 6.4, h - 9]);
  s.scene(cx - 3, 8, 1.6);
}

export function rundhof(s: Board): void {
  const { w, h } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.48) + 0.5;
  s.disc(cx, cy, 14, 14, F);
  // bays from which they come: six, none of them opposite another
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    if (Math.sin(a) > 0.86 || Math.sin(a) < -0.9) continue;
    s.disc(cx + Math.cos(a) * 14.5, cy + Math.sin(a) * 14, 2.6, 2.6, F);
  }
  s.rect(cx - 3, cy + 12, cx + 3, h - 3, F, { cut: 1 });
  s.ring(cx, cy, 9, 9, 1.8, PAVE, { over: [F] });
  s.ring(cx, cy, 3.4, 3.4, 1.4, PAVE, { over: [F] });
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    s.rect(cx + Math.cos(a) * 11 - 0.5, cy + Math.sin(a) * 11 - 0.5, cx + Math.cos(a) * 11 + 0.5, cy + Math.sin(a) * 11 + 0.5, WALL);
    s.fix('fi_candle_field', cx + Math.cos(a) * 9.4, cy + Math.sin(a) * 9.4);
  }
  s.spot('altar', cx, cy + 3.4);
  s.spot('chest', cx, cy - 4);
  s.start(cx, h - 4.5);
  s.exitsAt({ one: 0.5, two: [0.36, 0.64], three: [0.3, 0.5, 0.7] }, (x) => s.northRow(x));
  s.lamp([cx, cy]);
  s.fix('fi_cracked_bell', cx - 10.6, cy + 1.6);
  s.fix('fi_statue_headless', cx + 11, cy - 1.4, Math.PI);
}

export function laternenkreis(s: Board): void {
  const { w, h, rng } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.5) + 0.5;
  const side = rng.chance(0.5) ? 1 : -1;
  s.disc(cx, cy, 7.6, 5.8, F, { rough: 0.8 });
  s.rect(cx - 3, cy + 4, cx + 3, h - 3, F, { cut: 1 });
  s.rect(cx - 9, 3, cx + 9, 5, F, { cut: 1 });
  s.rect(cx - 2, 5, cx + 1, cy - 3, F);
  // the kitchen of a house without a front wall, and its bedroom
  s.rect(cx + side * 7, cy - 3, cx + side * 12, cy + 2, F, { cut: 1 });
  s.rect(cx - side * 12, cy - 1, cx - side * 6, cy + 4, F, { cut: 1 });
  s.rect(cx - side * 9, cy - 1, cx - side * 9, cy + 1, WALL);
  s.ring(cx, cy, 4.4, 3.6, 1.3, PAVE, { over: [F] });
  s.spot('rest', cx, cy);
  s.start(cx, h - 4.5);
  s.exitsAt({ one: 0.5, two: [0.32, 0.68], three: [0.28, 0.5, 0.72] }, () => 4);
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) * Math.PI * 2) / 3;
    s.lamp([cx + Math.cos(a) * 4.6, cy + Math.sin(a) * 3.8]);
  }
  s.fix('fi_market_stall', cx + side * 10.4, cy - 1.8, FRONT, 0.9);
  s.fix('fi_bread_stall', cx + side * 9.6, cy + 1.4, FRONT);
  s.fix('fi_cart', cx - side * 11, cy + 2.6, 0.2, 0.9);
  s.fix('fi_candle_field', cx - side * 10.6, cy);
  s.fix('fi_banner_black_sun', cx - side * 5, cy - 3.4, FRONT);
}

export function spalier(s: Board): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.56) + 0.5;
  s.rect(cx - 4, 7, cx + 4, h - 3, F, { cut: 1 });
  // chapels left and right, tied to the avenue by two doorways each
  for (const k of [-1, 1]) {
    const o = k * w * 0.27;
    s.disc(cx + o, cy, 6.2, 6, F, { rough: 0.8 });
    s.rect(cx + k * 3, cy - 5 + (k > 0 ? 1 : 0), cx + o, cy - 3 + (k > 0 ? 1 : 0), F);
    s.rect(cx + k * 3, cy + 3 - (k > 0 ? 1 : 0), cx + o, cy + 5 - (k > 0 ? 1 : 0), F);
    s.disc(cx + k * w * 0.4, cy + (k > 0 ? -3 : 3), 3, 3, F);
    s.fix('fi_statue_headless', cx + o, cy - 4.4, FRONT);
    s.fix('fi_candle_field', cx + o + k * 3, cy + 3);
    s.scene(cx + k * w * 0.41, cy + (k > 0 ? -3 : 3), 1.8);
  }
  s.rect(cx - 1, 8, cx + 1, h - 4, PAVE, { over: [F] });
  s.spot('plate1', cx - w * 0.27, cy);
  s.spot('plate2', cx + w * 0.27, cy);
  s.start(cx, h - 4.5);
  s.exitsAt({ one: 0.5, two: [0.32, 0.68], three: [0.26, 0.5, 0.74] }, () => 2);
  s.row(cx + 0.02, cy + 5, cx + 0.02, cy - 6);
  s.lamp([cx - 3.2, h - 9], [cx + 3.2, 11]);
  void rng;
  c.landmark = null;
}
