/**
 * Passages and sacred things: exits, shrine, altar, fountain, runes, crystals, tablets, echoes. Variant 0 is the state
 * at rest, variant 1 the state behind EntFlag.Active (open, lit, used up); index.ts maps the flag.
 */
import { tine } from '../../../models/anatomy';
import { place, radial } from '../../../models/compose';
import { hash } from '../fluesterwald/growth';
import { at, B, beam, block, boards, candle, flame, glyph, pair, rays, RK, rubble, sheet, sun, voussoirs } from './build';
import type { P } from './build';

/** Way out of a room: two piers, an arch, iron-bound leaves that stand open and let the corona in. */
export const exitDoor = (v: number): P[] => {
  const open = v === 1;
  const out: P[] = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) out.push(block(i % 2 ? 0.62 : 0.74, 0.44, i % 2 ? 0.78 : 0.88, s * 1.24, i * 0.44 + 0.16, 0, i * 9 + (s > 0 ? 60 : 7)));
    out.push(block(0.98, 0.18, 1.08, s * 1.24, 0, 0, 80 + s, { tone: RK.stoneDark }), block(0.92, 0.16, 1.0, s * 1.22, 2.36, 0, 90 + s, { tone: RK.stoneDark }));
    // guardian lamps on the piers
    out.push(...at([{ shape: 'crystal', bone: B, r: 0.075, h: 0.22, sides: 5, color: open ? RK.gold : 0x8a7a5a, emissive: open ? 1 : undefined, gloss: 0.6 }, { shape: 'torus', bone: B, r: 0.12, tube: 0.016, segs: 12, sides: 4, rot: [90, 0, 0], color: RK.gilt, mat: 'metal', gloss: 0.7 }], [s * 1.24, 1.62, 0.52]));
  }
  out.push(...voussoirs(0, 2.42, 0, 1.12, 9, { size: [0.36, 0.5, 0.72], key: true, seed: 31 }), block(2.6, 0.14, 1.5, 0, -0.02, 0.24, 120, { tone: RK.stoneDark }), block(2.1, 0.12, 0.5, 0, -0.02, 1.16, 121));
  out.push(...sun(0.17, [0, 3.6, 0.46], [90, 0, 0], RK.corona, 1), ...rays(9, 0.24, 0.46, 0.035, [0, 3.6, 0.42], { a0: -78, arc: 156 }));
  // the opening: daylight of the corona (open) or black (closed)
  out.push({ shape: 'extrude', bone: B, outline: [[-0.92, 0.12], [0.92, 0.12], [0.92, 2.4], [0.76, 2.92], [0.42, 3.22], [0, 3.32], [-0.42, 3.22], [-0.76, 2.92], [-0.92, 2.4]], depth: 0.04, pos: [0, 0, -0.3], color: open ? 0xf2b75c : 0x15101e, emissive: open ? 1 : undefined, mat: open ? undefined : 'stone', smooth: 0 });
  if (open) out.push(...rays(11, 0.3, 1.0, 0.06, [0, 1.5, -0.26], { a0: -90, arc: 180, color: 0xffe9bd, emissive: 1, depth: 0.02 }));
  const leaf: P[] = [...boards(4, 0.22, 0.09, 2.5, [0.44, 1.38, 0], [90, 0, 0], 3), ...[0.62, 2.06].map((y): P => ({ shape: 'box', bone: B, size: [0.86, 0.1, 0.13], pos: [0.44, y, 0], color: RK.iron, mat: 'metal', gloss: 0.5 })), { shape: 'torus', bone: B, r: 0.09, tube: 0.018, segs: 10, sides: 4, pos: [0.74, 1.3, 0.09], rot: [90, 0, 0], color: RK.gilt, mat: 'metal', gloss: 0.7 }];
  out.push(...at(leaf, [-0.92, 0, 0.02], open ? -74 : 0), ...at(leaf.map((p) => ({ ...p, pos: [-(p.pos?.[0] ?? 0), p.pos?.[1] ?? 0, p.pos?.[2] ?? 0] }) as P), [0.92, 0, 0.02], open ? 70 : 0));
  return out;
};

/** Standing ring around a black sun. Dormant: a dark hoop; awake: burning rim, rays and lit runes. */
export const exitPortal = (v: number): P[] => {
  const on = v === 1;
  const y = 1.72;
  const out: P[] = [...voussoirs(0, y, 0, 1.36, 13, { a0: -90, a1: 270, size: [0.62, 0.42, 0.56], seed: 11 }), block(3.4, 0.2, 1.7, 0, 0, 0.1, 301, { tone: RK.stoneDark }), block(2.7, 0.19, 1.15, 0, 0.19, 0.02, 302), ...rubble(4, 1.7, 2.1, 9, -60, 60)];
  out.push({ shape: 'cyl', bone: B, r: 1.1, h: 0.05, sides: 32, pos: [0, y, 0], rot: [90, 0, 0], color: RK.disc, mat: 'metal', gloss: 0.3 });
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    out.push(glyph(i, [Math.cos(a) * 1.36, y + Math.sin(a) * 1.36, 0.3], [0, 0, (a * 180) / Math.PI - 90], 1.35, on ? RK.cyan : 0x4d6a70, on ? 1 : 0));
  }
  if (on) {
    out.push(
      { shape: 'torus', bone: B, r: 1.09, tube: 0.052, segs: 34, sides: 5, pos: [0, y, 0.06], rot: [90, 0, 0], color: RK.cyan, emissive: 1 },
      ...rays(24, 0.98, 0.66, 0.045, [0, y, 0.05], { color: 0xbdfbee, emissive: 1, depth: 0.02 }),
      { shape: 'torus', bone: B, r: 0.5, tube: 0.012, segs: 26, sides: 3, pos: [0, y, 0.05], rot: [90, 0, 0], color: RK.cyan, emissive: 1 },
    );
  }
  return out;
};

/** Shrine: two horns of stone hold a floating eclipse. Used up: the disc has sunk into the bowl, the light is gone. */
export const shrine = (v: number): P[] => {
  const spent = v === 1;
  const out: P[] = [
    { shape: 'cyl', bone: B, r: 0.92, r2: 0.86, h: 0.16, sides: 12, pos: [0, 0.08, 0], color: RK.stoneDark, mat: 'stone', smooth: 20 },
    { shape: 'cyl', bone: B, r: 0.68, r2: 0.62, h: 0.18, sides: 12, pos: [0, 0.25, 0], color: RK.stone, mat: 'stone', smooth: 20 },
    { shape: 'lathe', bone: B, profile: [[0.2, 0.34], [0.14, 0.46], [0.3, 0.62], [0.34, 0.66], [0.27, 0.63], [0.02, 0.56]], sides: 14, color: RK.stoneLight, mat: 'stone' },
    ...pair({ shape: 'loft', bone: B, path: [[0.24, 0.3, -0.04, 0.17, 0.15], [0.56, 0.62, -0.06, 0.15, 0.13], [0.7, 1.14, -0.04, 0.12, 0.1], [0.58, 1.66, 0, 0.08, 0.07], [0.32, 2.02, 0.03, 0.012]], sides: 8, subdiv: 2, power: 2.8, color: RK.stoneLight, mat: 'stone' } as P),
    ...pair({ shape: 'loft', bone: B, path: [[0.42, 0.52, 0.09, 0.02], [0.6, 0.9, 0.07, 0.022], [0.64, 1.3, 0.08, 0.018], [0.5, 1.72, 0.07, 0.006]], sides: 5, subdiv: 1, color: RK.gilt, mat: 'metal', gloss: 0.7 } as P),
    ...radial({ shape: 'box', bone: B, size: [0.12, 0.05, 0.04], color: spent ? 0x6b6257 : RK.gold, emissive: spent ? undefined : 1, mat: spent ? 'stone' : undefined }, 12, 0.67, { y: 0.27 }),
    ...candle(-0.5, 0.16, 0.6, 0.2, !spent),
    ...candle(-0.62, 0.16, 0.5, 0.12, !spent),
    ...candle(0.56, 0.16, 0.56, 0.15, !spent),
  ];
  if (spent) {
    out.push({ shape: 'sphere', bone: B, r: 0.24, detail: 2, squash: [1, 0.92, 1], pos: [0.04, 0.8, 0.02], color: 0x2a2630, mat: 'stone', gloss: 0.055 }, ...rubble(3, 0.4, 0.7, 31, -50, 50));
  } else {
    out.push(
      { shape: 'sphere', bone: B, r: 0.26, detail: 2, pos: [0, 1.3, 0.02], color: RK.disc, mat: 'metal', gloss: 0.5 },
      { shape: 'torus', bone: B, r: 0.36, tube: 0.03, segs: 30, sides: 5, pos: [0, 1.3, 0.02], rot: [68, 0, 10], color: RK.gold, emissive: 1 },
      ...place(radial({ shape: 'crystal', bone: B, r: 0.022, h: 0.16, sides: 4, rot: [90, 0, 0], color: RK.corona, emissive: 1 }, 10, 0.5), { bone: B, pos: [0, 1.3, 0.02], rot: [68, 0, 10] }),
    );
  }
  return out;
};

/** Altar: a cloth-covered slab before a stone corona. Used: the candles are out, the offering burns in the bowl. */
export const altar = (v: number): P[] => {
  const used = v === 1;
  const out: P[] = [
    block(2.5, 0.16, 1.5, 0, 0, 0, 401, { tone: RK.stoneDark }),
    block(2.0, 0.14, 1.1, 0, 0.16, -0.05, 402),
    block(0.42, 0.62, 0.6, -0.58, 0.3, -0.06, 403),
    block(0.42, 0.62, 0.6, 0.58, 0.3, -0.06, 404),
    block(0.6, 0.62, 0.42, 0, 0.3, -0.1, 405, { tone: RK.stoneDark }),
    block(1.86, 0.17, 0.92, 0, 0.92, -0.05, 406, { tone: RK.stoneLight }),
    // cloth runner with a gilt hem
    sheet((u, w) => { const x = (u - 0.5) * 0.72; const y = w < 0.5 ? 1.1 : 1.1 - (w - 0.5) * 1.35; const z = w < 0.5 ? -0.46 + w * 1.76 : 0.42 + Math.sin(u * 13) * 0.02 * (w - 0.4); return [x, y, z]; }, 6, 8, RK.plum, { band: (_u, w) => (w > 0.88 ? 1.5 : 1) }),
    ...sun(0.12, [0, 0.72, 0.46], [90, 0, 0], RK.gilt, used ? 0 : 1),
    // stone corona behind
    ...voussoirs(0, 1.16, -0.52, 0.84, 9, { size: [0.3, 0.26, 0.24], seed: 51 }),
    ...rays(9, 0.98, 1.42, 0.07, [0, 1.16, -0.52], { a0: -80, arc: 160, color: RK.stoneLight, depth: 0.09 }).map((p) => ({ ...p, mat: 'stone', gloss: undefined }) as P),
    { shape: 'lathe', bone: B, profile: [[0.1, 1.1], [0.07, 1.16], [0.22, 1.26], [0.25, 1.3], [0.2, 1.27], [0.01, 1.2]], sides: 14, color: RK.gilt, mat: 'metal', gloss: 0.8 },
    ...candle(-0.72, 1.09, 0.1, 0.24, !used),
    ...candle(-0.6, 1.09, -0.16, 0.34, !used),
    ...candle(0.7, 1.09, 0.02, 0.3, !used),
    ...candle(0.58, 1.09, 0.22, 0.14, !used),
    ...candle(0.8, 1.09, -0.2, 0.18, !used),
  ];
  if (used) out.push(...flame(0, 1.24, 0, 0.56, 5));
  else out.push({ shape: 'crystal', bone: B, r: 0.06, h: 0.2, sides: 5, pos: [0, 1.36, 0], rot: [0, 20, 14], color: RK.gold, emissive: 1 });
  return out;
};

/** Healing spring: a worn basin fed by a stone chalice. Dry: grey bed, no light. */
export const fountain = (v: number): P[] => {
  const dry = v === 1;
  const water = dry ? 0x4c5360 : RK.cyan;
  const out: P[] = [];
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push({ ...block(0.6, 0.42, 0.26, Math.sin(a) * 0.98, 0, Math.cos(a) * 0.98, 501 + i * 3, { rot: [0, (a * 180) / Math.PI, 0] }) });
    out.push({ ...block(0.64, 0.1, 0.36, Math.sin(a) * 0.98, 0.42, Math.cos(a) * 0.98, 560 + i * 3, { rot: [0, (a * 180) / Math.PI, 0], tone: i === 4 ? RK.stoneDark : RK.stoneLight }) });
  }
  out.push(
    { shape: 'cyl', bone: B, r: 0.9, h: 0.04, sides: 26, pos: [0, dry ? 0.08 : 0.34, 0], color: dry ? 0x5b555c : 0x173b48, mat: dry ? 'stone' : 'crystal', gloss: dry ? 0.055 : 0.9 },
    { shape: 'lathe', bone: B, profile: [[0.26, 0], [0.2, 0.2], [0.1, 0.34], [0.1, 0.72], [0.17, 0.82], [0.5, 1.0], [0.55, 1.05], [0.44, 1.02], [0.02, 0.94]], sides: 24, subdiv: 1, lobes: 8, lobeDepth: 0.05, color: RK.stoneLight, mat: 'stone' },
  );
  if (!dry) {
    for (const r of [0.34, 0.56, 0.78]) out.push({ shape: 'torus', bone: B, r, tube: 0.011, segs: 26, sides: 3, pos: [0, 0.366, 0], color: water, emissive: 1 });
    out.push({ shape: 'cyl', bone: B, r: 0.43, h: 0.02, sides: 20, pos: [0, 1.02, 0], color: water, emissive: 1 });
    // falling threads of water and the drop that hovers above
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      out.push({ shape: 'loft', bone: B, path: [[Math.sin(a) * 0.52, 1.04, Math.cos(a) * 0.52, 0.024], [Math.sin(a) * 0.62, 0.84, Math.cos(a) * 0.62, 0.02], [Math.sin(a) * 0.66, 0.36, Math.cos(a) * 0.66, 0.012]], sides: 4, capStart: 'none', capEnd: 'none', color: 0xa9f5e8, emissive: 1 });
    }
    out.push({ shape: 'crystal', bone: B, r: 0.1, h: 0.36, sides: 6, mid: 0.36, pos: [0, 1.4, 0], color: 0xbdfbee, emissive: 1 }, { shape: 'torus', bone: B, r: 0.2, tube: 0.012, segs: 20, sides: 3, pos: [0, 1.38, 0], rot: [16, 0, 8], color: RK.gold, emissive: 1 });
  } else out.push(...rubble(4, 0.1, 0.6, 77));
  return out;
};

/** Rune stone: leaning menhir. At rest one faint heart rune; awake every glyph burns and a halo floats at the tip. */
export const runeStone = (v: number): P[] => {
  const on = v === 1;
  const c = on ? RK.cyan : 0x7fa9a6;
  const out: P[] = [
    { shape: 'loft', bone: B, path: [[0, -0.05, 0, 0.5, 0.27], [0.02, 0.5, 0, 0.46, 0.25], [0.06, 1.24, -0.03, 0.36, 0.2], [0.14, 1.78, -0.06, 0.17, 0.12]], sides: 9, subdiv: 1, power: 3, noise: [0.05, 2.4, 6], color: RK.stone, mat: 'stone', smooth: 30 },
    glyph(0, [0.05, 1.3, 0.185], [-6, 0, 3], 1.7, c, on ? 1 : 0),
    glyph(1, [0.03, 0.86, 0.235], [-4, 0, 3], 1.8, RK.cyan, 1),
    glyph(2, [0.0, 0.44, 0.255], [-2, 0, 2], 1.6, c, on ? 1 : 0),
    ...rubble(6, 0.52, 0.78, 41),
  ];
  if (on) out.push({ shape: 'torus', bone: B, r: 0.32, tube: 0.02, segs: 24, sides: 4, pos: [0.13, 1.98, -0.05], rot: [10, 0, -8], color: RK.cyan, emissive: 1 }, { shape: 'crystal', bone: B, r: 0.05, h: 0.2, sides: 5, pos: [0.13, 2.0, -0.05], color: 0xbdfbee, emissive: 1 });
  return out;
};

/** Soul crystal in a claw of black iron: smoky and cracked, or burning with cyan light. */
export const soulCrystal = (v: number): P[] => {
  const lit = v === 1;
  const c = lit ? RK.cyan : 0x55657a;
  const cr = (r: number, h: number, x: number, y: number, z: number, rx: number, rz: number): P => ({ shape: 'crystal', bone: B, r, h, sides: 6, mid: 0.4, pos: [x, y, z], rot: [rx, 20, rz], color: c, emissive: lit ? 1 : undefined, mat: lit ? undefined : 'crystal', gloss: 0.8, smooth: 0 });
  const out: P[] = [
    { shape: 'cyl', bone: B, r: 0.52, r2: 0.46, h: 0.16, sides: 8, pos: [0, 0.08, 0], color: RK.stoneDark, mat: 'stone', smooth: 20 },
    { shape: 'lathe', bone: B, profile: [[0.36, 0.16], [0.22, 0.3], [0.3, 0.46], [0.24, 0.5]], sides: 12, color: RK.stone, mat: 'stone' },
    ...radial({ ...tine(B, [[0, 0.4, 0.2], [0, 0.6, 0.36], [0, 0.94, 0.34], [0, 1.16, 0.2]], 0.055, { color: RK.iron, mat: 'metal', sides: 5, subdiv: 1, tip: 0.008 }) } as P, 4, 0, { startDeg: 45 }),
    cr(0.21, 1.1, 0, 1.06, 0, 0, 4),
    cr(0.1, 0.5, 0.17, 0.78, 0.08, 12, -26),
    cr(0.09, 0.42, -0.16, 0.74, 0.06, 10, 24),
  ];
  if (lit) out.push({ shape: 'torus', bone: B, r: 0.44, tube: 0.016, segs: 26, sides: 4, pos: [0, 1.12, 0], rot: [18, 0, 12], color: RK.cyan, emissive: 1 }, ...place(radial({ shape: 'crystal', bone: B, r: 0.03, h: 0.12, sides: 4, color: 0xbdfbee, emissive: 1 }, 5, 0.44), { bone: B, pos: [0, 1.12, 0], rot: [18, 0, 12] }));
  return out;
};

/** Inscribed slab with its candles; read: the script has cooled, one candle still burns. */
export const loreTablet = (v: number): P[] => {
  const read = v === 1;
  const out: P[] = [
    block(1.2, 0.18, 0.72, 0, 0, 0, 601, { tone: RK.stoneDark }),
    { shape: 'loft', bone: B, path: [[0, 0.14, -0.02, 0.46, 0.1], [0.01, 0.9, -0.1, 0.45, 0.095], [0.02, 1.24, -0.14, 0.4, 0.09], [0.03, 1.46, -0.17, 0.2, 0.08]], side: [1, 0, 0], sides: 10, power: 5, noise: [0.018, 4, 9], color: RK.stoneLight, mat: 'stone', smooth: 26 },
    ...sun(0.1, [0.02, 1.2, -0.015], [84, 0, 2], read ? RK.gilt : RK.corona, read ? 0 : 1),
    ...candle(-0.46, 0.18, 0.22, 0.2, true),
    ...candle(-0.36, 0.18, 0.3, 0.1, !read),
    ...candle(0.47, 0.18, 0.2, 0.14, !read),
    ...rubble(3, 0.55, 0.8, 13, 30, 160),
  ];
  for (let i = 0; i < 5; i++) {
    const w = [0.56, 0.62, 0.5, 0.6, 0.36][i] as number;
    let x = -w / 2;
    let k = 0;
    while (x < w / 2 - 0.03) {
      const l = 0.05 + hash(i * 7 + k * 3) * 0.08;
      out.push({ shape: 'box', bone: B, size: [l, 0.034, 0.03], pos: [x + l / 2, 0.98 - i * 0.13, -0.015 + i * 0.013], rot: [-6, 0, 0], color: read ? 0x5c5560 : RK.gold, emissive: read ? undefined : 1, mat: read ? 'stone' : undefined });
      x += l + 0.03;
      k++;
    }
  }
  return out;
};

/** Memory: a shattered mirror whose shards still show somebody. Heard: the shards hang dull and still. */
export const memoryEcho = (v: number): P[] => {
  const spent = v === 1;
  const c = spent ? 0x6e7a88 : 0x9df3e6;
  const out: P[] = [
    { shape: 'cyl', bone: B, r: 0.46, r2: 0.4, h: 0.14, sides: 10, pos: [0, 0.07, 0], color: RK.stoneDark, mat: 'stone', smooth: 20 },
    ...pair({ ...tine(B, [[0.3, 0.1, 0], [0.5, 0.6, -0.02], [0.52, 1.2, 0], [0.3, 1.74, 0]], 0.06, { color: RK.gilt, mat: 'metal', sides: 6, subdiv: 1, tip: 0.02 }), gloss: 0.7 } as P),
  ];
  // figure of light: head, shoulders, long coat
  if (!spent) out.push({ shape: 'sphere', bone: B, r: 0.1, detail: 1, squash: [0.9, 1.15, 0.9], pos: [0.01, 1.36, 0], color: c, emissive: 1 }, { shape: 'lathe', bone: B, profile: [[0.0, 0.42], [0.2, 0.5], [0.13, 0.9], [0.18, 1.12], [0.05, 1.24]], sides: 10, lobes: 5, lobeDepth: 0.12, squash: [1, 0.6], color: RK.cyan, emissive: 1 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    const r = 0.3 + hash(i * 3 + 1) * 0.12;
    const s = 0.13 + hash(i + 7) * 0.12;
    out.push({ shape: 'extrude', bone: B, outline: [[-s * 0.6, -s], [s * 0.5, -s * 0.6], [s * 0.7, s * 0.5], [-s * 0.1, s * 1.2], [-s * 0.8, s * 0.2]], depth: 0.018, pos: [Math.cos(a) * r, 0.98 + Math.sin(a) * r * 1.6 - (spent ? 0.06 : 0), 0.14 + hash(i) * 0.12], rot: [(hash(i + 2) - 0.5) * 40, (hash(i + 4) - 0.5) * 50, hash(i + 5) * 60], color: spent ? c : i % 3 === 0 ? 0xbdfbee : 0x6f97a8, emissive: !spent && i % 3 === 0 ? 1 : undefined, mat: !spent && i % 3 === 0 ? undefined : 'crystal', gloss: 0.9, smooth: 0 });
  }
  return out;
};

/** Rune lectern of the training hall: an orb over a tilted dial. */
export const trainingConsole = (_v: number): P[] => [
  block(0.9, 0.14, 0.9, 0, 0, 0, 701, { tone: RK.stoneDark }),
  { shape: 'lathe', bone: B, profile: [[0.32, 0.14], [0.18, 0.28], [0.14, 0.66], [0.22, 0.84]], sides: 16, lobes: 8, lobeDepth: -0.06, color: RK.stone, mat: 'stone' },
  ...place(
    [
      { shape: 'cyl', bone: B, r: 0.42, h: 0.09, sides: 20, color: RK.stoneLight, mat: 'stone', gloss: 0.055, smooth: 30 },
      { shape: 'torus', bone: B, r: 0.42, tube: 0.026, segs: 24, sides: 5, pos: [0, 0.03, 0], color: RK.gilt, mat: 'metal', gloss: 0.8 },
      { shape: 'torus', bone: B, r: 0.3, tube: 0.012, segs: 24, sides: 3, pos: [0, 0.05, 0], color: RK.cyan, emissive: 1 },
      ...radial({ shape: 'box', bone: B, size: [0.03, 0.02, 0.09], color: RK.cyan, emissive: 1 }, 8, 0.36, { y: 0.05 }),
      { shape: 'sphere', bone: B, r: 0.13, detail: 2, pos: [0, 0.24, 0], color: RK.disc, mat: 'crystal', gloss: 0.9 },
      { shape: 'torus', bone: B, r: 0.19, tube: 0.016, segs: 22, sides: 4, pos: [0, 0.24, 0], rot: [30, 0, 12], color: RK.cyan, emissive: 1 },
    ],
    { bone: B, pos: [0, 0.92, 0.02], rot: [24, 0, 0] },
  ),
  beam([-0.36, 0, -0.3], [-0.4, 0.9, -0.34], 0.035, 3),
];
