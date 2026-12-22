/**
 * Theme fi_sonnenhof — the palace. Everything is symmetrical and everything looks at the middle.
 *   ritualhof   the court of the seven anchors: a round yard, inlaid ring, chapels in the wall, cloister behind it
 *   galerie     two black mirrors between colonnades, stairs at both ends, a cross walk
 *   vorhof      forecourt of the gate: three terraces that narrow towards the palace
 */
import { F, FRONT, PAVE, PIT, POOL, WALL, type Board } from './board';

/** Places of the anchors: the seventh lies in the south, the others clockwise from there. */
export function anchorAt(cx: number, cy: number, r: number, i: number): { x: number; y: number } {
  const a = Math.PI / 2 + ((i % 7) / 7) * Math.PI * 2;
  return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
}

export function ritualhof(s: Board): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.47) + 0.5;
  const r = Math.min(w, h) * 0.41;
  s.poly(cx, cy, r, 8, F, Math.PI / 8);
  // cloister: a walk behind the wall with four openings into the court
  const o = Math.min(w / 2 - 3.6, r + 3.4);
  s.ring(cx, cy, o, h * 0.44, 3, F, { from: Math.PI * 0.62, arc: Math.PI * 1.76 });
  s.ring(cx, cy, r + 0.6, r + 0.6, 1.3, WALL, { over: [F] });
  for (const a of [Math.PI, 0, -Math.PI * 0.28, -Math.PI * 0.72]) s.stroke([{ x: cx + Math.cos(a) * (r - 1), y: cy + Math.sin(a) * (r - 1) }, { x: cx + Math.cos(a) * (o + 0.6), y: cy + Math.sin(a) * h * 0.44 }], 3.6, F);
  s.rect(cx - 3, cy + r - 2, cx + 3, h - 3, F, { cut: 1 });
  s.rect(cx - 3, 3, cx + 3, cy - r + 2, F);
  s.ring(cx, cy, r * 0.66, r * 0.66, 1.8, PAVE, { over: [F] });
  s.rect(cx - 1, cy + r * 0.7, cx + 1, h - 4, PAVE);
  s.rect(cx - 1, 4, cx + 1, cy - r * 0.7, PAVE);
  // cracks of the seal: the only depths of the palace
  const len = rng.int(6, 8);
  for (const k of [-1, 1]) if (rng.chance(0.75)) s.rect(cx + k * r * 0.84, cy + 2, cx + k * r * 0.84, cy + 2 + len, PIT, { over: [F] });
  for (let i = 1; i <= 7; i++) {
    const p = anchorAt(cx, cy, r * 0.66, i);
    if (i < 7) s.fix('fi_chain_anchor', p.x, p.y, Math.atan2(cy - p.y, cx - p.x), 0.9);
  }
  c.landmark = { x: cx, y: cy };
  s.nook(cx - o * 0.96, cy + 5, 1.8);
  s.nook(cx + o * 0.96, cy + 5, 1.8);
  s.start(cx, h - 5);
  s.area('entry', cx, h - 5, 3, 3);
  s.area('heart', cx, cy + 4, r * 0.6, r * 0.5);
  s.exitsAt({ one: 0.5, two: [0.26, 0.74], three: [0.22, 0.5, 0.78] }, (x) => s.northRow(x));
  s.row(cx - 3.4, cy + r * 0.5, cx - 3.4, cy - r * 0.62);
  s.lamp([cx - r * 0.5, cy - r * 0.5], [cx + r * 0.5, cy - r * 0.5], [cx - r * 0.8, cy + r * 0.44], [cx + r * 0.8, cy + r * 0.44]);
  s.pool([cx - r * 0.4, cy + 0.6], [cx + r * 0.42, cy + 0.6]);
}

export function galerie(s: Board): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.48) + 0.5;
  s.rect(5, 6, w - 6, h - 9, F, { cut: 3 });
  // exedrae at both ends, bays along the long walls
  s.disc(6, cy, 4, 5, F);
  s.disc(w - 6, cy, 4, 5, F);
  for (const x of [cx - 13, cx + 13]) {
    s.rect(x - 2.5, 4, x + 2.5, 6, F, { cut: 1 });
    s.rect(x - 2.5, h - 9, x + 2.5, h - 6, F, { cut: 1 });
  }
  s.rect(cx - 4, h - 9, cx + 4, h - 3, F, { cut: 2 });
  s.rect(cx - 5, 3, cx + 5, 7, F, { cut: 1 });
  // the mirrors
  for (const k of [-1, 1]) {
    const mx = cx + k * 9.5;
    s.rect(mx - 5, cy - 2, mx + 5, cy + 1.6, POOL);
    // colonnades: piers between the water and the walks
    for (const ox of [-5.5, -1.8, 1.8, 5.5]) for (const oy of [-4.6, 4]) s.rect(mx + ox - 0.5, cy + oy, mx + ox - 0.5, cy + oy, WALL);
    if (rng.chance(0.7)) s.rect(mx + k * 7.6, cy - 6, mx + k * 7.6, cy - 1, PIT, { over: [F] });
  }
  s.rect(cx - 1, 4, cx + 1, h - 4, PAVE, { over: [F] });
  s.rect(9, cy - 7, w - 10, cy - 6, PAVE, { over: [F] });
  s.rect(9, cy + 6, w - 10, cy + 6.9, PAVE, { over: [F] });
  c.landmark = { x: cx, y: cy };
  s.nook(4.6, cy, 1.9);
  s.nook(w - 4.6, cy, 1.9);
  s.scene(cx - 13, 5.6, 1.8);
  s.scene(cx + 13, 5.6, 1.8);
  s.start(cx, h - 5);
  s.area('entry', cx, h - 5, 3.4, 3);
  s.area('heart', cx, cy + 4, 4, 3);
  s.exitsAt({ one: 0.5, two: [0.24, 0.76], three: [0.24, 0.5, 0.76] }, (x) => s.northRow(x));
  s.row(cx - 14, cy - 8.2, cx - 5, cy - 8.2);
  s.lamp([cx - 9.5, cy + 6.8], [cx + 9.5, cy + 6.8], [cx - 9.5, cy - 6.4], [cx + 9.5, cy - 6.4]);
  s.pool([cx - 15.4, cy + 5.4], [cx + 15.4, cy + 5.4]);
  for (const k of [-1, 1]) s.fix('fi_ritual_brazier', cx + k * 5.2, cy - 3.4), s.fix('fi_ritual_brazier', cx + k * 5.2, cy + 3);
}

export function vorhof(s: Board): void {
  const { w, h, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  // three terraces; steps of paving between them, walls with gaps left and right
  const t1 = h * 0.64;
  const t2 = h * 0.36;
  s.rect(4, t1, w - 5, h - 7, F, { cut: 3 });
  s.rect(cx - 5, h - 8, cx + 5, h - 3, F, { cut: 2 });
  s.rect(w * 0.12, t2, w * 0.88, t1 - 2, F, { cut: 2 });
  s.rect(w * 0.22, 4, w * 0.78, t2 - 2, F, { cut: 2 });
  for (const [y, ds] of [[t1 - 2, [0, w * 0.3]], [t2 - 2, [0, w * 0.21]]] as const) {
    for (const d of ds) for (const k of d === 0 ? [0] : [-1, 1]) s.rect(cx + k * d - (d === 0 ? 3 : 1.6), y - 1, cx + k * d + (d === 0 ? 3 : 1.6), y + 2, d === 0 ? PAVE : F);
  }
  // side towers with a way around
  for (const k of [-1, 1]) {
    s.disc(cx + k * w * 0.41, t1 - 4, 3.6, 4.4, F);
    s.disc(cx + k * w * 0.32, t2 - 5, 3, 3.6, F);
    s.rect(cx + k * w * 0.24, t1 + 3, cx + k * w * 0.24 + 1, t1 + 4, WALL);
    s.rect(cx + k * w * 0.17, t2 + 3, cx + k * w * 0.17 + 1, t2 + 4, WALL);
    s.rect(cx + k * 9, h - 9, cx + k * 9 + k * 5, h - 9, PIT, { over: [F] });
  }
  s.rect(cx - 1, 4, cx + 1, h - 4, PAVE, { over: [F] });
  c.landmark = { x: cx, y: (t1 + t2) / 2 - 1 };
  s.nook(cx - w * 0.42, t1 - 4, 1.8);
  s.nook(cx + w * 0.42, t1 - 4, 1.8);
  s.start(cx, h - 5);
  s.area('entry', cx, h - 5, 3.4, 3);
  s.area('heart', cx, t1 - 5, 7, 4);
  s.exitsAt({ one: 0.5, two: [0.34, 0.66], three: [0.32, 0.5, 0.68] }, () => 4);
  s.row(cx + 3, t1 + 5, cx + 3, t2 + 2.4);
  s.lamp([cx - w * 0.3, t1 + 2], [cx + w * 0.3, t1 + 2], [cx - w * 0.21, t2 + 1], [cx + w * 0.21, t2 + 1], [cx - 6, t2 - 5], [cx + 6, t2 - 5]);
  s.pool([cx - w * 0.27, h - 10.6], [cx + w * 0.27, h - 10.6]);
  for (const k of [-1, 1]) {
    s.fix('fi_statue_sun', cx + k * 5.4, t2 - 1.6 + 3.2, FRONT);
    s.fix('fi_ritual_brazier', cx + k * 4.2, t1 + 1.6);
  }
}
