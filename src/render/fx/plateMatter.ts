/** Engraved plates, first half: matter, light and signs (cells 0..47). Build-time only. */
import { Cell } from './cells';
import { Pen, rnd } from './pen';
import type { Pt } from './pen';

function flame(p: Pen, f: number): void {
  // three tongues out of one root that lean, lick and tear off at the tips
  const h = [0.5, 1.0, 0.86, 0.3][f] as number;
  const w = [0.46, 0.6, 0.56, 0.34][f] as number;
  const lean = [0.0, 0.12, 0.3, 0.14][f] as number;
  const y = (k: number): number => -0.9 + k * 0.92 * h * 1.95;
  const body: Pt[] = [
    [0.05, -0.95], [w * 0.75, -0.82], [w, y(0.24)], [w * 0.86, y(0.42)], [w * 0.98 + lean * 0.6, y(0.72)], [w * 0.6 + lean * 0.3, y(0.5)],
    [w * 0.42 + lean * 0.7, y(0.62)], [0.06 + lean * 1.2, y(1)], [-w * 0.1, y(0.66)], [-w * 0.22 + lean * 0.2, y(0.46)],
    [-w * 0.72 + lean * 0.4, y(0.8)], [-w * 0.86, y(0.44)], [-w * 1.02, y(0.22)], [-w * 0.66, -0.84],
  ];
  const sharp = [4, 5, 7, 9, 10];
  const shape = (): void => p.curve(body, true, sharp);
  shape();
  p.fill(0.3);
  const inner = (k: number): Pt[] => body.map(([bx, by]): Pt => [bx * k + 0.02 + lean * (1 - k) * 0.4, (by + 0.95) * k - 0.92]);
  p.curve(inner(0.78), true, sharp);
  p.fill(0.6);
  p.curve(inner(0.5), true, sharp);
  p.fill(0.84);
  p.curve(inner(0.3), true, sharp);
  p.fill(1);
  // burin lines run with the draught, one bundle per tongue
  for (let i = 0; i < 7; i++) {
    const k = (i / 6) * 2 - 1;
    const top = y(0.46 + 0.22 * (1 - Math.abs(k)) + 0.1 * (i % 2));
    p.cut([[k * w * 0.6, -0.74], [k * w * 0.84, y(0.26)], [k * w * 0.66 + lean * 0.6, top]], 0.034);
  }
  shape();
  p.stroke(0.062);
  const n = [0, 2, 4, 6][f] as number;
  for (let i = 0; i < n; i++) {
    const fx = lean + (rnd(i * 3 + f) - 0.5) * 1.3;
    const fy = Math.min(0.82, y(0.75) + rnd(i * 5 + f * 2) * 0.7);
    const s = 0.05 + 0.06 * rnd(i * 9 + f);
    const d: Pt[] = [[fx, fy - s * 1.4], [fx + s, fy], [fx + s * 0.4, fy + s * 2], [fx - s, fy + s * 0.3]];
    p.curve(d, true, [2]);
    p.fill(0.8);
    p.stroke(0.045);
  }
}

function smoke(p: Pen, f: number): void {
  // scrolled clouds as in old maps: bundled circles, contour only on the outside, hatching on the shaded side
  const sets: [number, number, number][][] = [
    [[0.04, -0.06, 0.46], [-0.42, -0.26, 0.24], [0.44, -0.28, 0.2]],
    [[0.06, 0.08, 0.56], [-0.46, -0.2, 0.36], [0.56, -0.24, 0.27], [-0.32, 0.36, 0.25]],
    [[0.06, 0.12, 0.54], [-0.52, -0.16, 0.36], [0.62, -0.2, 0.27], [-0.36, 0.44, 0.25]],
    [[0.04, 0.16, 0.5], [-0.58, -0.1, 0.32], [0.66, -0.16, 0.25], [-0.4, 0.5, 0.22]],
  ];
  const c = sets[f] as [number, number, number][];
  const union = (dx: number, dy: number, k: number): void => {
    p.g.beginPath();
    for (const [x, y, r] of c) {
      p.g.moveTo(x + dx + r * k, y + dy);
      p.g.arc(x + dx, y + dy, r * k, 0, Math.PI * 2);
    }
  };
  // one mass with one light, not a bunch of balls: the tones are the whole outline pushed towards the light
  union(0, 0, 1);
  p.fill(0.42);
  p.g.save();
  p.g.clip();
  union(0.1, 0.16, 0.96);
  p.fill(0.6);
  union(0.2, 0.34, 0.8);
  p.fill(0.8);
  for (let i = 0; i < 7; i++) p.cut([[-1 + i * 0.27, -0.3 - (i % 2) * 0.08], [-0.86 + i * 0.27, -0.48], [-0.62 + i * 0.27, -0.66]], 0.035);
  p.g.restore();
  // contour: arcs of each circle that lie outside of all others, plus an inward curl
  c.forEach(([x, y, r], ci) => {
    let run: Pt[] = [];
    const flush = (): void => {
      if (run.length > 3) p.cut([run[0] as Pt, ...run.filter((_, i) => i % 3 === 1), run[run.length - 1] as Pt], 0.085);
      run = [];
    };
    for (let k = 0; k <= 48; k++) {
      const a = (k / 48) * Math.PI * 2 + ci;
      const q: Pt = [x + Math.cos(a) * r, y + Math.sin(a) * r];
      const hidden = c.some(([ox, oy, or], oi) => oi !== ci && Math.hypot(q[0] - ox, q[1] - oy) < or - 0.01);
      if (hidden) flush();
      else run.push(q);
    }
    flush();
    if (f < 2 && ci < 2) {
      const curl: Pt[] = [];
      for (let k = 0; k < 8; k++) {
        const a = 2.6 + ci * 0.5 - k * 0.66;
        const rr = r * (0.62 - k * 0.06);
        curl.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
      }
      p.cut(curl, 0.05);
    }
  });
  // drying out: the cloud is eaten from the shaded side until only its lit crescents are left
  if (f >= 2) {
    const bite = f === 2 ? 0.8 : 1.02;
    for (const [x, y, r] of c) {
      const bx = x - r * 0.3;
      const by = y - r * (f === 2 ? 0.52 : 0.34);
      p.disc(bx, by, r * bite);
      p.g.fillStyle = '#000';
      p.fillRaw();
    }
    for (const [x, y, r] of c) {
      const bx = x - r * 0.3;
      const by = y - r * (f === 2 ? 0.52 : 0.34);
      const arc: Pt[] = [];
      for (let k = 0; k <= 6; k++) {
        const a = 0.15 + k * 0.42;
        const q: Pt = [bx + Math.cos(a) * r * bite, by + Math.sin(a) * r * bite];
        if (c.some(([ox, oy, or]) => Math.hypot(q[0] - ox + or * 0.3, q[1] - oy + or * (f === 2 ? 0.52 : 0.34)) < or * bite - 0.02)) continue;
        arc.push(q);
      }
      if (arc.length > 2) p.cut(arc, 0.07);
    }
  }
}

function splash(p: Pen, f: number): void {
  // a crown of liquid seen from the side: tendrils thrown up and out, beads at their ends
  const n = 7;
  const h = [0.62, 1, 0.85][f] as number;
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1;
    const a = Math.PI / 2 - u * 1.05;
    const len = h * (1.5 - Math.abs(u) * 0.55 + 0.25 * rnd(i + f * 7)) * 0.95;
    const bx = u * 0.34;
    const tip: Pt = [bx + Math.cos(a) * len * 0.72 + u * 0.1, -0.82 + Math.sin(a) * len - (f === 2 ? Math.abs(u) * 0.2 : 0)];
    const mid: Pt = [bx + Math.cos(a) * len * 0.3, -0.82 + Math.sin(a) * len * 0.56];
    if (f < 2) {
      p.cut([[bx, -0.98], [bx, -0.8], mid, tip], 0.27 - Math.abs(u) * 0.06, -1);
      p.cut([[bx, -0.96], [bx, -0.8], mid, tip], 0.2 - Math.abs(u) * 0.05, 0.5);
      p.cut([[bx + 0.03, -0.9], [bx + 0.03, -0.7], [mid[0] + 0.02, mid[1]]], 0.06, 0.95);
    }
    const r = (0.075 + 0.05 * rnd(i * 3 + f)) * (f === 2 ? 1.15 : 1);
    p.disc(tip[0], tip[1], r + 0.03);
    p.fillInk();
    p.disc(tip[0], tip[1], r);
    p.fill(0.52);
    p.disc(tip[0] + r * 0.25, tip[1] + r * 0.3, r * 0.42);
    p.fill(1);
  }
  if (f < 2) {
    const foot: Pt[] = [[-0.62, -0.92], [-0.3, -0.72], [0, -0.66], [0.3, -0.72], [0.62, -0.92], [0, -0.98]];
    p.curve(foot, true, [0, 4]);
    p.fill(0.46);
    p.stroke(0.05);
    p.cut([[-0.4, -0.84], [0, -0.74], [0.4, -0.84]], 0.04);
  }
}

function wisp(p: Pen, f: number): void {
  // soul fire: a bead of light with a long, waving tail
  const w = [0.16, -0.18, 0.05][f] as number;
  const body: Pt[] = [[0, -0.92], [0.3, -0.76], [0.36, -0.42], [0.2, -0.08], [0.06 + w, 0.26], [w * 0.4 + 0.06, 0.6], [-w, 0.96], [w * 0.2 - 0.07, 0.56], [w - 0.12, 0.22], [-0.24, -0.1], [-0.36, -0.44], [-0.28, -0.78]];
  p.curve(body, true, [6]);
  p.fill(0.45);
  p.disc(0, -0.5, 0.27);
  p.fill(0.7);
  p.disc(0.02, -0.52, 0.16);
  p.fill(1);
  p.cut([[-0.2, -0.3], [-0.1 + w * 0.4, 0.06], [w * 0.6, 0.4]], 0.045);
  p.cut([[0.16, -0.24], [0.06 + w * 0.5, 0.1], [w * 0.5 + 0.02, 0.32]], 0.035);
  p.curve(body, true, [6]);
  p.stroke(0.07);
}

function flake(p: Pen, pts: Pt[], fold: Pt[], hot: number): void {
  p.poly(pts);
  p.fill(0.55);
  p.poly(fold);
  p.fill(hot);
  p.poly(pts);
  p.stroke(0.09);
  p.cut([fold[0] as Pt, fold[fold.length - 1] as Pt], 0.05);
}

export function facet(p: Pen, pts: Pt[], ridge: Pt, tones: readonly number[], w = 0.07): void {
  for (let i = 0; i < pts.length; i++) {
    p.poly([pts[i] as Pt, pts[(i + 1) % pts.length] as Pt, ridge]);
    p.fill(tones[i % tones.length] as number);
  }
  for (let i = 0; i < pts.length; i += 2) p.cut([pts[i] as Pt, ridge], 0.035);
  p.poly(pts);
  p.stroke(w);
}

function boltPlate(p: Pen, v: number): void {
  const pts: Pt[] = [];
  const n = 7;
  for (let i = 0; i <= n; i++) pts.push([i === 0 || i === n ? 0 : (rnd(i * 7 + v * 31) - 0.5) * 0.85, -1.04 + (i / n) * 2.08]);
  const line = (w: number, t: number): void => {
    p.poly(pts, false);
    p.g.lineJoin = 'miter';
    if (t < 0) p.stroke(w);
    else p.strokeTone(t, w);
  };
  const branch: Pt[][] = [];
  for (let b = 0; b < 2; b++) {
    const o = pts[2 + b * 2 + (v % 2)] as Pt;
    const s = rnd(v + b * 5) > 0.5 ? 1 : -1;
    branch.push([o, [o[0] + s * 0.22, o[1] + 0.16], [o[0] + s * 0.3, o[1] + 0.36], [o[0] + s * 0.52, o[1] + 0.46]]);
  }
  for (const b of branch) p.cut(b, 0.17);
  line(0.24, -1);
  for (const b of branch) p.cut(b, 0.1, 0.6);
  line(0.15, 0.55);
  line(0.075, 1);
}

function glyph(p: Pen, v: number): void {
  const strokes: Pt[][][] = [
    [[[0, -0.8], [0, 0.8]], [[0, 0.5], [0.45, 0.1], [0, -0.1]], [[-0.4, -0.45], [0.4, -0.45]]],
    [[[-0.4, -0.8], [0, 0.8], [0.4, -0.8]], [[-0.22, -0.1], [0.5, 0.2]], [[0, 0.8], [-0.4, 0.45]]],
    [[[-0.35, 0.75], [0.35, 0.75], [-0.2, 0.1], [0.4, -0.2], [-0.1, -0.8]], [[-0.45, -0.25], [-0.1, -0.35]]],
    [[[0, -0.8], [0, 0.35]], [[-0.45, 0.05], [0, 0.4], [0.45, 0.05]], [[-0.3, 0.75], [0.3, 0.75]], [[-0.3, -0.5], [0.3, -0.5]]],
  ];
  const s = strokes[v] as Pt[][];
  p.g.lineJoin = 'miter';
  p.g.lineCap = 'butt';
  for (const l of s) {
    p.poly(l, false);
    p.stroke(0.36);
  }
  for (const l of s) {
    p.poly(l, false);
    p.strokeTone(0.62, 0.21);
  }
  for (const l of s) {
    p.poly(l, false);
    p.strokeTone(1, 0.09);
  }
}

function star(p: Pen, rays: number, inner: number, uneven: number, seed: number): void {
  const make = (k: number, ki: number): Pt[] => {
    const out: Pt[] = [];
    for (let i = 0; i < rays * 2; i++) {
      const a = (i / (rays * 2)) * Math.PI * 2 + Math.PI / 2;
      const r = i % 2 === 0 ? (1 - uneven * rnd(i + seed)) * k : inner * ki * (0.8 + 0.4 * rnd(i * 3 + seed));
      out.push([Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95]);
    }
    return out;
  };
  p.poly(make(1, 1));
  p.g.lineJoin = 'miter';
  p.fill(0.5);
  p.stroke(0.05);
  p.poly(make(0.72, 0.78));
  p.fill(0.8);
  p.poly(make(0.5, 0.66));
  p.fill(1);
}

function sunEmblem(p: Pen): void {
  // the eclipse: black disc, ring, uneven drawn rays
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const r = i % 2 === 0 ? 0.96 : 0.74 + 0.1 * rnd(i);
    const w = i % 2 === 0 ? 0.075 : 0.05;
    const c = Math.cos(a);
    const s = Math.sin(a);
    p.poly([[c * 0.54 - s * w, s * 0.54 + c * w], [c * r, s * r], [c * 0.54 + s * w, s * 0.54 - c * w]]);
    p.fill(i % 2 === 0 ? 0.9 : 0.6);
    p.stroke(0.03);
  }
  p.disc(0, 0, 0.54);
  p.fill(0.95);
  p.stroke(0.05);
  p.disc(0, 0, 0.43);
  p.fillInk();
}

export function drawMatter(p: Pen): void {
  for (let f = 0; f < 4; f++) p.at(Cell.Flame + f, () => flame(p, f));
  for (let f = 0; f < 4; f++) p.at(Cell.Smoke + f, () => smoke(p, f));
  for (let f = 0; f < 3; f++) p.at(Cell.Splash + f, () => splash(p, f), 0.78);
  for (let f = 0; f < 3; f++) p.at(Cell.Wisp + f, () => wisp(p, f));
  for (let v = 0; v < 4; v++) p.at(Cell.Bolt + v, () => boltPlate(p, v), 1);
  for (let v = 0; v < 4; v++) p.at(Cell.Glyph + v, () => glyph(p, v));

  p.at(Cell.Droplet, () => {
    const d: Pt[] = [[0, -0.8], [0.44, -0.52], [0.4, -0.05], [0.12, 0.45], [0, 0.92], [-0.12, 0.45], [-0.4, -0.05], [-0.44, -0.52]];
    p.curve(d, true, [4]);
    p.fill(0.45);
    p.curve(d.map(([x, y]): Pt => [x * 0.66 + 0.05, y * 0.66 - 0.12]), true, [4]);
    p.fill(0.66);
    p.disc(0.12, -0.36, 0.13);
    p.fill(1);
    p.curve(d, true, [4]);
    p.stroke(0.1);
  });
  p.at(Cell.Feather, () => {
    const v: Pt[] = [[0, -0.94], [0.12, -0.6], [0.34, -0.2], [0.36, 0.3], [0.1, 0.94], [-0.2, 0.5], [-0.3, 0.05], [-0.2, -0.45]];
    p.curve(v, true, [0, 4]);
    p.fill(0.72);
    p.hatch(() => p.curve(v, true, [0, 4]), 0.75, 0.15, 0.045, -1.2, 1.2, 1);
    p.cut([[0, -0.98], [0.06, -0.1], [0.08, 0.8]], 0.09);
    p.curve(v, true, [0, 4]);
    p.stroke(0.06);
  });
  p.at(Cell.Needle, () => {
    p.poly([[0, -1], [0.3, 0.2], [0, 1], [-0.3, 0.2]]);
    p.fill(0.6);
    p.poly([[0, -0.6], [0.14, 0.25], [0, 0.86], [-0.14, 0.25]]);
    p.fill(1);
    p.poly([[0, -1], [0.3, 0.2], [0, 1], [-0.3, 0.2]]);
    p.stroke(0.09);
  });
  p.at(Cell.LeafGold, () => flake(p, [[-0.6, -0.5], [0.1, -0.78], [0.72, -0.2], [0.5, 0.5], [-0.1, 0.8], [-0.74, 0.2]], [[-0.6, -0.5], [0.1, -0.78], [0.72, -0.2], [-0.1, 0.05]], 1));
  p.at(Cell.LeafGoldB, () => flake(p, [[-0.3, -0.85], [0.4, -0.5], [0.3, 0.1], [0.6, 0.6], [-0.05, 0.85], [-0.42, 0.2]], [[-0.42, 0.2], [0.3, 0.1], [0.6, 0.6], [-0.05, 0.85]], 0.95));
  p.at(Cell.IceSplinter, () => facet(p, [[-0.16, -0.95], [0.2, -0.9], [0.3, 0.35], [0.04, 0.98], [-0.3, 0.45]], [0.04, 0.2], [0.35, 0.55, 0.85, 1, 0.68], 0.075));
  p.at(Cell.IceChip, () => facet(p, [[-0.6, -0.4], [0.1, -0.75], [0.7, -0.1], [0.2, 0.75], [-0.5, 0.45]], [0.05, 0.1], [0.4, 0.6, 1, 0.8, 0.55], 0.1));
  p.at(Cell.Rock, () => facet(p, [[-0.7, -0.35], [-0.1, -0.72], [0.66, -0.4], [0.72, 0.25], [0.1, 0.7], [-0.6, 0.4]], [0.1, 0.18], [0.2, 0.3, 0.5, 0.8, 0.62, 0.36], 0.11));
  p.at(Cell.RockB, () => facet(p, [[-0.5, -0.65], [0.45, -0.6], [0.6, 0.35], [-0.2, 0.75]], [0, 0.15], [0.25, 0.5, 0.8, 0.45], 0.11));
  p.at(Cell.Leaf, () => {
    const l: Pt[] = [[0, -0.92], [0.42, -0.4], [0.4, 0.2], [0, 0.94], [-0.42, 0.2], [-0.4, -0.42]];
    p.curve(l, true, [0, 3]);
    p.fill(0.68);
    p.g.save();
    p.g.beginPath();
    p.g.rect(-1, -1, 1, 2);
    p.g.clip();
    p.curve(l, true, [0, 3]);
    p.fill(0.36);
    p.g.restore();
    for (let i = 0; i < 4; i++) {
      p.cut([[0, -0.6 + i * 0.32], [0.18, -0.42 + i * 0.32], [0.34, -0.34 + i * 0.32]], 0.05);
      p.cut([[0, -0.6 + i * 0.32], [-0.18, -0.42 + i * 0.32], [-0.34, -0.34 + i * 0.32]], 0.05);
    }
    p.cut([[0, -1], [0.02, 0], [0, 0.86]], 0.08);
    p.curve(l, true, [0, 3]);
    p.stroke(0.075);
  });
  p.at(Cell.Star, () => star(p, 9, 0.3, 0.42, 5));
  p.at(Cell.StarThin, () => star(p, 4, 0.13, 0.3, 2));
  p.at(Cell.Claw, () => {
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.44;
      const l = i === 0 ? 0.95 : 0.74;
      const s: Pt[] = [[x - 0.2, -l], [x + 0.02, -l * 0.3], [x + 0.06, l * 0.3], [x - 0.06, l]];
      p.cut(s, 0.3);
      p.cut(s, 0.2, 0.55);
      p.cut(s, 0.1, 1);
    }
  });
  p.at(Cell.Sun, () => sunEmblem(p));
  p.at(Cell.Glint, () => {
    p.poly([[0, 1], [0.1, 0.1], [0.62, 0], [0.1, -0.1], [0, -1], [-0.1, -0.1], [-0.62, 0], [-0.1, 0.1]]);
    p.fill(1);
  });
  p.at(Cell.Bubble, () => {
    p.disc(0, 0, 0.72);
    p.fill(0.34);
    p.disc(0.08, 0.1, 0.52);
    p.fill(0.56);
    p.disc(0.26, 0.3, 0.15);
    p.fill(1);
    p.cut([[-0.46, 0.1], [-0.36, -0.3], [0, -0.48], [0.36, -0.34]], 0.09, 0.85);
    p.disc(0, 0, 0.72);
    p.stroke(0.11);
  });
  p.at(Cell.Swirl, () => {
    // a gust: three long lines rolling up at the end
    for (let i = 0; i < 3; i++) {
      const y = -0.5 + i * 0.42;
      const s: Pt[] = [[-0.95, y - 0.1], [-0.4, y + 0.04], [0.2, y], [0.62 - i * 0.12, y + 0.12], [0.6 - i * 0.12, y + 0.34], [0.38 - i * 0.12, y + 0.3], [0.42 - i * 0.12, y + 0.18]];
      p.cut(s, 0.17);
      p.cut(s, 0.09, 0.8);
    }
  });
  p.at(Cell.Thorn, () => {
    const t: Pt[] = [[-0.3, -0.92], [0.3, -0.88], [0.26, -0.2], [0.34, 0.4], [0.5, 0.95], [0, 0.5], [-0.24, -0.1]];
    p.curve(t, true, [0, 1, 4]);
    p.fill(0.5);
    p.cut([[0.12, -0.8], [0.12, -0.1], [0.36, 0.7]], 0.12, 0.85);
    for (let i = 0; i < 4; i++) p.cut([[-0.24 + i * 0.03, -0.7 + i * 0.24], [-0.04, -0.62 + i * 0.24], [0.06, -0.5 + i * 0.24]], 0.045);
    p.curve(t, true, [0, 1, 4]);
    p.stroke(0.09);
  });
  p.at(Cell.Petal, () => {
    const l: Pt[] = [[0, -0.9], [0.4, -0.3], [0.52, 0.35], [0.22, 0.82], [0, 0.62], [-0.22, 0.82], [-0.52, 0.35], [-0.4, -0.3]];
    p.curve(l, true, [0, 4]);
    p.fill(0.6);
    p.curve(l.map(([x, y]): Pt => [x * 0.55, y * 0.6 - 0.18]), true, [0, 4]);
    p.fill(0.95);
    for (let i = -1; i <= 1; i++) p.cut([[0, -0.7], [i * 0.16, 0], [i * 0.3, 0.5]], 0.045);
    p.curve(l, true, [0, 4]);
    p.stroke(0.08);
  });
  p.at(Cell.Cross, () => {
    // healing mark: a young shoot with two leaves and a light at its tip
    p.cut([[0, -0.95], [0.04, -0.4], [0, 0.3]], 0.2);
    p.cut([[0, -0.9], [0.04, -0.4], [0, 0.25]], 0.1, 0.7);
    for (const s of [-1, 1]) {
      const l: Pt[] = [[0, -0.42 + s * 0.06], [s * 0.4, -0.3], [s * 0.82, 0.14], [s * 0.42, 0.16], [s * 0.1, -0.12]];
      p.curve(l, true, [0, 2]);
      p.fill(s > 0 ? 0.74 : 0.5);
      p.cut([[0, -0.36], [s * 0.4, -0.08], [s * 0.7, 0.1]], 0.05);
      p.curve(l, true, [0, 2]);
      p.stroke(0.075);
    }
    p.poly([[0, 0.98], [0.1, 0.62], [0.42, 0.52], [0.1, 0.42], [0, 0.06], [-0.1, 0.42], [-0.42, 0.52], [-0.1, 0.62]]);
    p.fill(1);
    p.stroke(0.05);
  });
  p.at(Cell.Bone, () => {
    for (const s of [1, -1]) {
      p.disc(-0.18, 0.7 * s, 0.24);
      p.fillInk();
      p.disc(0.18, 0.72 * s, 0.24);
      p.fillInk();
    }
    p.poly([[-0.2, -0.7], [0.2, -0.7], [0.15, 0], [0.2, 0.7], [-0.2, 0.7], [-0.15, 0]]);
    p.fill(0.75);
    p.stroke(0.1);
    for (const s of [1, -1]) {
      p.disc(-0.18, 0.7 * s, 0.17);
      p.fill(0.8);
      p.disc(0.18, 0.72 * s, 0.17);
      p.fill(0.9);
    }
    p.cut([[-0.07, -0.5], [-0.05, 0], [-0.07, 0.5]], 0.06);
  });
  p.at(Cell.Tear, () => {
    // a rent in the world: black slit, burning rim, stitches of light
    const t: Pt[] = [[0, -1], [0.24, -0.5], [0.14, -0.14], [0.34, 0.2], [0.12, 0.6], [0, 1], [-0.2, 0.52], [-0.12, 0.16], [-0.34, -0.16], [-0.14, -0.6]];
    p.poly(t);
    p.g.lineJoin = 'miter';
    p.strokeTone(0.7, 0.26);
    p.strokeTone(1, 0.12);
    p.fillInk();
  });
  p.at(Cell.Plate, () => {
    const h: Pt[] = [];
    for (let i = 0; i < 6; i++) h.push([Math.cos((i * Math.PI) / 3 + 0.52) * 0.86, Math.sin((i * Math.PI) / 3 + 0.52) * 0.86]);
    p.poly(h);
    p.fill(0.3);
    p.hatch(() => p.poly(h), 0.7, 0.24, 0.05);
    p.poly(h);
    p.strokeTone(0.95, 0.12);
    p.stroke(0.03);
  });
  p.at(Cell.Ember, () => {
    p.disc(0, 0, 0.6);
    p.fill(0.6);
    p.disc(0.06, 0.06, 0.34);
    p.fill(1);
    p.disc(0, 0, 0.6);
    p.stroke(0.12);
  });
  p.at(Cell.Link, () => {
    p.g.beginPath();
    p.g.ellipse(0, 0, 0.42, 0.78, 0, 0, Math.PI * 2);
    p.stroke(0.42);
    p.g.beginPath();
    p.g.ellipse(0, 0, 0.42, 0.78, 0, 0, Math.PI * 2);
    p.strokeTone(0.5, 0.26);
    p.g.beginPath();
    p.g.ellipse(-0.03, 0.02, 0.42, 0.78, 0, Math.PI * 0.55, Math.PI * 1.4);
    p.strokeTone(0.95, 0.1);
  });
  p.at(Cell.Skid, () => {
    // dust thrown up by a foot or a dash: low roll of clouds with a drawn-out tail
    const d: Pt[] = [[-0.95, -0.72], [-0.3, -0.5], [0.05, -0.1], [0.32, 0.12], [0.62, -0.02], [0.86, -0.3], [0.8, -0.7], [0.2, -0.82]];
    p.curve(d, true, [0]);
    p.fill(0.5);
    p.disc(0.52, -0.34, 0.24);
    p.fill(0.74);
    p.cut([[-0.7, -0.68], [0, -0.42], [0.4, -0.02]], 0.05);
    p.cut([[-0.4, -0.74], [0.2, -0.5], [0.58, -0.12], [0.62, -0.42], [0.42, -0.4]], 0.05);
    p.curve(d, true, [0]);
    p.stroke(0.075);
  });

  // ── projectiles: +y = flight direction ───────────────────────────────────────────────────────────────────
}
