/**
 * The engraving plate of all effects: 64 hand-composed sprites in one 1024² data texture (see pen.ts for the channel
 * layout). Animated matter has several plates (flame, smoke, splash, wisp) that are flipped "on twos", which gives the
 * effects the jumpy life of drawn animation instead of a soft digital blur.
 */
import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, UnsignedByteType } from 'three';
import type { Texture } from 'three';
import { Pen, rnd } from './pen';
import type { Pt } from './pen';

export const CELLS = 8;
const CELL_PX = 128;

/** Cell indices. Multi-frame plates name their first frame. */
export const Cell = {
  Flame: 0, // 4 frames
  Smoke: 4, // 4 frames
  Splash: 8, // 3 frames
  Droplet: 11,
  Wisp: 12, // 3 frames (soul fire)
  Feather: 15,
  Needle: 16,
  LeafGold: 17,
  LeafGoldB: 18,
  IceSplinter: 19,
  IceChip: 20,
  Rock: 21,
  RockB: 22,
  Leaf: 23,
  Bolt: 24, // 4 variants
  Glyph: 28, // 4 variants
  Star: 32,
  StarThin: 33,
  Claw: 34,
  Sun: 35,
  Glint: 36,
  Bubble: 37,
  Swirl: 38,
  Thorn: 39,
  Petal: 40,
  Cross: 41,
  Bone: 42,
  Tear: 43,
  Plate: 44,
  Ember: 45,
  Link: 46,
  Skid: 47,
  Arrow: 48,
  Spear: 49,
  Harpoon: 50,
  Crescent: 51,
  Orb: 52,
  Skull: 53,
  Page: 54,
  Cog: 55,
  Comet: 56,
  Seed: 57,
  Hammer: 58,
  Wave: 59,
  Glass: 60,
  Shield: 61,
  Beetle: 62,
  Urn: 63,
} as const;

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
    [[0, -0.12, 0.4], [-0.32, -0.28, 0.27], [0.34, -0.26, 0.26], [0.1, 0.24, 0.25]],
    [[0, 0.04, 0.48], [-0.46, -0.16, 0.33], [0.46, -0.12, 0.34], [-0.26, 0.42, 0.29], [0.3, 0.46, 0.26], [0.02, -0.44, 0.3]],
    [[-0.44, 0.04, 0.36], [0.45, 0.02, 0.34], [-0.14, 0.52, 0.31], [0.32, 0.5, 0.25], [0.06, -0.46, 0.31], [-0.38, -0.4, 0.24], [0.44, -0.38, 0.22]],
    [[-0.6, 0.12, 0.2], [0.58, 0.16, 0.18], [-0.16, 0.66, 0.17], [0.4, 0.58, 0.12], [0.18, -0.58, 0.17], [-0.42, -0.46, 0.13], [0.62, -0.34, 0.1]],
  ];
  const c = sets[f] as [number, number, number][];
  for (const [x, y, r] of c) {
    p.disc(x, y, r);
    p.fill(0.4);
  }
  for (const [x, y, r] of c) {
    p.disc(x + r * 0.16, y + r * 0.2, r * 0.7);
    p.fill(0.62);
  }
  for (const [x, y, r] of c) {
    p.disc(x + r * 0.26, y + r * 0.34, r * 0.38);
    p.fill(0.82);
  }
  p.g.save();
  p.g.beginPath();
  for (const [x, y, r] of c) {
    p.g.moveTo(x + r, y);
    p.g.arc(x, y, r, 0, Math.PI * 2);
  }
  p.g.clip();
  for (const [x, y, r] of c) for (let i = 0; i < 4; i++) p.cut([[x - r * (0.95 - i * 0.12), y + r * (0.3 - i * 0.3)], [x - r * 0.55, y - r * (0.35 + i * 0.12)], [x + r * (0.1 + i * 0.12), y - r * (0.86 - i * 0.05)]], 0.035);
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
    if (f < 3) {
      const curl: Pt[] = [];
      for (let k = 0; k < 8; k++) {
        const a = 0.6 + ci * 1.7 + k * 0.62;
        const rr = r * (0.62 - k * 0.06);
        curl.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
      }
      p.cut(curl, 0.05);
    }
  });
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

function facet(p: Pen, pts: Pt[], ridge: Pt, tones: readonly number[], w = 0.07): void {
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

function drawAll(p: Pen): void {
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
  p.at(Cell.Arrow, () => {
    p.poly([[-0.045, -0.95], [0.045, -0.95], [0.045, 0.55], [-0.045, 0.55]]);
    p.fill(0.5);
    p.stroke(0.05);
    for (const s of [-1, 1]) {
      const v: Pt[] = [[s * 0.04, -0.4], [s * 0.3, -0.66], [s * 0.3, -1], [s * 0.04, -0.8]];
      p.poly(v);
      p.fill(0.8);
      p.stroke(0.045);
      p.cut([[s * 0.06, -0.56], [s * 0.26, -0.8]], 0.035);
    }
    const h: Pt[] = [[0, 0.98], [0.24, 0.42], [0.06, 0.52], [-0.06, 0.52], [-0.24, 0.42]];
    p.poly(h);
    p.fill(0.95);
    p.poly([[0, 0.98], [0, 0.52], [-0.06, 0.52], [-0.24, 0.42]]);
    p.fill(0.5);
    p.poly(h);
    p.stroke(0.055);
  });
  p.at(Cell.Spear, () => {
    p.poly([[0, -1], [0.05, -0.2], [0, 0.3], [-0.05, -0.2]]);
    p.fill(0.5);
    p.stroke(0.05);
    const h: Pt[] = [[0, 1], [0.17, 0.42], [0.09, 0.2], [0.24, 0.02], [0.05, 0.06], [0, -0.12], [-0.05, 0.06], [-0.24, 0.02], [-0.09, 0.2], [-0.17, 0.42]];
    p.poly(h);
    p.fill(0.68);
    p.poly([[0, 0.94], [0.1, 0.42], [0, 0.1]]);
    p.fill(1);
    p.poly(h);
    p.stroke(0.055);
    p.cut([[0, 0.8], [0, 0.1]], 0.03);
  });
  p.at(Cell.Harpoon, () => {
    p.poly([[-0.06, -1], [0.06, -1], [0.05, 0.5], [-0.05, 0.5]]);
    p.fill(0.42);
    p.stroke(0.05);
    const h: Pt[] = [[0, 0.98], [0.2, 0.3], [0.34, 0.02], [0.07, 0.26], [-0.07, 0.26], [-0.34, 0.02], [-0.2, 0.3]];
    p.poly(h);
    p.fill(0.8);
    p.stroke(0.06);
    p.cut([[0, 0.9], [0, 0.3]], 0.04);
    for (let i = 0; i < 4; i++) p.cut([[-0.1, -0.7 + i * 0.09], [0.1, -0.64 + i * 0.09]], 0.05);
  });
  p.at(Cell.Crescent, () => {
    const c: Pt[] = [[-0.92, -0.3], [-0.72, 0.3], [-0.3, 0.7], [0, 0.78], [0.3, 0.7], [0.72, 0.3], [0.92, -0.3], [0.55, 0.12], [0.22, 0.3], [0, 0.33], [-0.22, 0.3], [-0.55, 0.12]];
    p.curve(c, true, [0, 6]);
    p.fill(0.5);
    p.cut([[-0.8, 0.02], [-0.36, 0.56], [0.36, 0.56], [0.8, 0.02]], 0.17, 1);
    for (let i = -3; i <= 3; i++) p.cut([[i * 0.2, 0.3 - Math.abs(i) * 0.06], [i * 0.23, 0.52 - Math.abs(i) * 0.09]], 0.04);
    p.curve(c, true, [0, 6]);
    p.stroke(0.065);
  });
  p.at(Cell.Orb, () => {
    p.disc(0, 0, 0.72);
    p.fill(0.36);
    p.disc(0.06, 0.08, 0.56);
    p.fill(0.6);
    p.disc(0.12, 0.14, 0.34);
    p.fill(1);
    for (let i = 0; i < 5; i++) {
      const a = 2.2 + i * 0.5;
      p.cut([[Math.cos(a) * 0.68, Math.sin(a) * 0.68], [Math.cos(a + 0.35) * 0.56, Math.sin(a + 0.35) * 0.56], [Math.cos(a + 0.75) * 0.44, Math.sin(a + 0.75) * 0.44]], 0.06);
    }
    p.disc(0, 0, 0.72);
    p.stroke(0.09);
    // licks around the rim
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const l: Pt[] = [[Math.cos(a) * 0.74, Math.sin(a) * 0.74], [Math.cos(a + 0.22) * 0.88, Math.sin(a + 0.22) * 0.88], [Math.cos(a + 0.5) * 0.93, Math.sin(a + 0.5) * 0.93]];
      p.cut(l, 0.12);
      p.cut(l, 0.06, 0.8);
    }
  });
  p.at(Cell.Skull, () => {
    // drawn upright; +y = crown
    const c: Pt[] = [[-0.34, -0.62], [-0.38, -0.3], [-0.66, -0.06], [-0.68, 0.4], [-0.36, 0.8], [0, 0.88], [0.36, 0.8], [0.68, 0.4], [0.66, -0.06], [0.38, -0.3], [0.34, -0.62], [0, -0.74]];
    p.curve(c, true, [0, 10]);
    p.fill(0.74);
    p.hatch(() => p.curve(c, true, [0, 10]), 1.1, 0.13, 0.045, 0.1, 1.1, 1);
    for (const s of [-1, 1]) {
      p.curve([[s * 0.14, 0.06], [s * 0.3, 0.24], [s * 0.52, 0.12], [s * 0.46, -0.14], [s * 0.24, -0.16]], true);
      p.fillInk();
      p.disc(s * 0.32, 0.02, 0.085);
      p.fill(1);
    }
    p.poly([[0, -0.1], [0.08, -0.3], [-0.08, -0.3]]);
    p.fillInk();
    for (let i = -1; i <= 1; i++) p.cut([[i * 0.15, -0.44], [i * 0.15, -0.7]], 0.06);
    p.curve(c, true, [0, 10]);
    p.stroke(0.085);
  });
  p.at(Cell.Page, () => {
    const q: Pt[] = [[-0.6, -0.7], [0.5, -0.8], [0.62, 0.62], [0.36, 0.84], [-0.52, 0.74]];
    p.poly(q);
    p.fill(0.85);
    p.poly([[0.62, 0.62], [0.36, 0.84], [0.34, 0.6]]);
    p.fill(0.4);
    for (let i = 0; i < 7; i++) p.cut([[-0.42, 0.5 - i * 0.17], [0.05, 0.47 - i * 0.17], [0.3 + 0.12 * rnd(i), 0.46 - i * 0.17]], 0.06);
    p.poly(q);
    p.stroke(0.07);
  });
  p.at(Cell.Cog, () => {
    const o: Pt[] = [];
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const r = i % 4 < 2 ? 0.92 : 0.68;
      o.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    p.poly(o);
    p.fill(0.55);
    p.hatch(() => p.poly(o), 0.8, 0.2, 0.05, -1, 0.1);
    p.poly(o);
    p.stroke(0.08);
    p.disc(0, 0, 0.46);
    p.strokeTone(0.95, 0.09);
    p.disc(0, 0, 0.22);
    p.fillInk();
  });
  p.at(Cell.Comet, () => {
    // a bolt of magic: hard bright head, licking tail
    const c: Pt[] = [[0, 0.98], [0.26, 0.6], [0.3, 0.2], [0.16, -0.1], [0.24, -0.42], [0.08, -0.46], [0.02, -0.98], [-0.08, -0.4], [-0.26, -0.62], [-0.18, -0.12], [-0.3, 0.2], [-0.26, 0.6]];
    p.curve(c, true, [0, 4, 6, 8]);
    p.fill(0.42);
    p.curve([[0, 0.9], [0.17, 0.56], [0.17, 0.2], [0.02, -0.4], [-0.17, 0.2], [-0.17, 0.56]], true, [0, 3]);
    p.fill(0.72);
    p.curve([[0, 0.84], [0.1, 0.56], [0, 0.1], [-0.1, 0.56]], true, [0, 2]);
    p.fill(1);
    p.cut([[0.2, 0.3], [0.1, -0.1], [0.06, -0.5]], 0.04);
    p.cut([[-0.2, 0.3], [-0.12, -0.1], [-0.1, -0.36]], 0.04);
    p.curve(c, true, [0, 4, 6, 8]);
    p.stroke(0.065);
  });
  p.at(Cell.Seed, () => {
    const c: Pt[] = [[0, 0.92], [0.42, 0.3], [0.4, -0.3], [0, -0.7], [-0.4, -0.3], [-0.42, 0.3]];
    p.curve(c, true, [0]);
    p.fill(0.5);
    p.curve([[0, 0.8], [0.2, 0.2], [0, -0.4], [-0.1, 0.2]], true, [0]);
    p.fill(0.95);
    for (const s of [-1, 1]) p.cut([[s * 0.1, 0.7], [s * 0.28, 0], [s * 0.1, -0.56]], 0.05);
    for (const s of [-1, 1]) p.cut([[0, -0.66], [s * 0.2, -0.86], [s * 0.46, -0.94]], 0.12, 0.6);
    p.curve(c, true, [0]);
    p.stroke(0.085);
  });
  p.at(Cell.Hammer, () => {
    p.poly([[-0.06, -0.95], [0.06, -0.95], [0.06, 0.3], [-0.06, 0.3]]);
    p.fill(0.45);
    p.stroke(0.05);
    p.poly([[-0.6, 0.2], [0.6, 0.2], [0.7, 0.34], [0.7, 0.7], [0.6, 0.84], [-0.6, 0.84], [-0.7, 0.7], [-0.7, 0.34]]);
    p.fill(0.66);
    p.poly([[-0.6, 0.6], [0.6, 0.6], [0.6, 0.8], [-0.6, 0.8]]);
    p.fill(1);
    p.poly([[-0.6, 0.2], [0.6, 0.2], [0.7, 0.34], [0.7, 0.7], [0.6, 0.84], [-0.6, 0.84], [-0.7, 0.7], [-0.7, 0.34]]);
    p.stroke(0.07);
    p.disc(0, 0.5, 0.13);
    p.fillInk();
  });
  p.at(Cell.Wave, () => {
    // breaking crest seen from above, front towards +y
    const c: Pt[] = [[-0.98, -0.2], [-0.7, 0.3], [-0.3, 0.6], [0, 0.66], [0.3, 0.6], [0.7, 0.3], [0.98, -0.2], [0.5, -0.02], [0, 0.06], [-0.5, -0.02]];
    p.curve(c, true, [0, 6]);
    p.fill(0.46);
    p.cut([[-0.86, 0], [-0.4, 0.46], [0.4, 0.46], [0.86, 0]], 0.15, 1);
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.2;
      const s: Pt[] = [[x, 0.3 - x * x * 0.4], [x * 1.02, -0.1 - x * x * 0.1], [x * 0.96, -0.5 - 0.3 * rnd(i + 9)]];
      p.cut(s, 0.1);
      p.cut(s, 0.05, 0.7);
    }
    p.curve(c, true, [0, 6]);
    p.stroke(0.06);
  });
  p.at(Cell.Glass, () => facet(p, [[-0.4, -0.7], [0.5, -0.4], [0.2, 0.95], [-0.2, 0.2]], [0.06, -0.06], [0.3, 0.9, 0.6, 1], 0.06));
  p.at(Cell.Shield, () => {
    const s: Pt[] = [[-0.62, 0.7], [0, 0.88], [0.62, 0.7], [0.58, -0.05], [0, -0.9], [-0.58, -0.05]];
    p.curve(s, true, [0, 1, 2, 4]);
    p.fill(0.5);
    p.poly([[0, 0.8], [0.52, 0.62], [0.48, -0.05], [0, -0.76]]);
    p.fill(0.78);
    p.disc(0, 0.16, 0.24);
    p.fill(1);
    p.disc(0, 0.16, 0.14);
    p.fillInk();
    p.curve(s, true, [0, 1, 2, 4]);
    p.stroke(0.09);
  });
  p.at(Cell.Beetle, () => {
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.cut([[s * 0.2, 0.2 - i * 0.28], [s * 0.6, 0.3 - i * 0.34], [s * 0.74, 0.06 - i * 0.36]], 0.09);
    p.curve([[0, 0.72], [0.36, 0.3], [0.38, -0.4], [0, -0.8], [-0.38, -0.4], [-0.36, 0.3]], true);
    p.fill(0.5);
    p.stroke(0.08);
    p.cut([[0, 0.6], [0, -0.7]], 0.06);
    p.cut([[0.16, 0.2], [0.2, -0.3]], 0.1, 1);
  });
  p.at(Cell.Urn, () => {
    const c: Pt[] = [[-0.24, 0.8], [0.24, 0.8], [0.16, 0.5], [0.5, 0.2], [0.44, -0.36], [0.2, -0.8], [-0.2, -0.8], [-0.44, -0.36], [-0.5, 0.2], [-0.16, 0.5]];
    p.curve(c, true, [0, 1, 5, 6]);
    p.fill(0.55);
    p.hatch(() => p.curve(c, true, [0, 1, 5, 6]), 1.3, 0.13, 0.045, 0.12, 1.1);
    p.cut([[-0.46, 0.14], [0, 0.04], [0.46, 0.14]], 0.1, 0.95);
    p.curve(c, true, [0, 1, 5, 6]);
    p.stroke(0.085);
  });
}

let shared: Texture | null = null;

/** The plate (built once per page). Without a DOM (unit tests, workers) a 1x1 stand-in is returned. */
export function fxAtlas(): Texture {
  if (shared) return shared;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = CELLS * CELL_PX;
    const g = canvas.getContext('2d');
    if (g) {
      g.fillStyle = '#000';
      g.fillRect(0, 0, canvas.width, canvas.height);
      drawAll(new Pen(g, CELL_PX, CELLS));
      const tex = new CanvasTexture(canvas);
      tex.generateMipmaps = true;
      tex.minFilter = LinearMipmapLinearFilter;
      tex.magFilter = LinearFilter;
      tex.flipY = false;
      tex.anisotropy = 2;
      tex.name = 'rde.fxAtlas';
      shared = tex;
      return tex;
    }
  }
  const tex = new DataTexture(new Uint8Array([255, 0, 160, 255]), 1, 1, RGBAFormat, UnsignedByteType);
  tex.needsUpdate = true;
  shared = tex;
  return tex;
}
