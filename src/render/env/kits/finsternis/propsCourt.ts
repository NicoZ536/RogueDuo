/** Set pieces of justice and of the palace: desk, registers, anchors, dial, brazier, banner, gate. */
import { tine } from '../../../models/anatomy';
import { archRing, chainLinks, coping, lunette, panel, pilaster } from '../versunkenes_reich/stone';
import { hanging, flame } from '../shared/build';
import { FI } from './palette';
import { B, box, candle, hash, links, pair, plank, post, shift, st, sunRelief, turn } from './pieces';
import type { P, V } from './pieces';

const SPINES = [FI.cloth, FI.gold, 0x4a4562, FI.woodLight, 0x4f5a4c, FI.clothDark] as const;
/** Row of folios standing on a board, spines to the front. */
export function folios(x0: number, x1: number, y: number, z: number, h: number, seed: number, d = 0.3): P[] {
  const out: P[] = [];
  let x = x0;
  for (let i = 0; x < x1 - 0.05 && i < 40; i++) {
    const w = Math.min(x1 - x, 0.11 + hash(seed + i * 3) * 0.12);
    const t = h * (0.74 + hash(seed + i * 7) * 0.26);
    const c = SPINES[Math.floor(hash(seed + i * 5) * SPINES.length)]!;
    if (hash(seed + i * 11) > 0.1) {
      const lean = hash(seed + i * 13) < 0.12 ? 9 : 0;
      out.push({ shape: 'box', bone: B, size: [w * 0.9, t, d], pos: [x + w / 2, y + t / 2, z], rot: [0, 0, lean], color: c, shade: 0.86 + hash(seed + i) * 0.3, mat: 'leather' });
      if (i % 3 === 0) out.push({ shape: 'box', bone: B, size: [w * 0.94, 0.03, 0.02], pos: [x + w / 2, y + t * 0.72, z + d / 2], color: FI.goldLight, mat: 'metal' });
    }
    x += w;
  }
  return out;
}

export function openBook(pos: V, s: number, tilt = -24): P[] {
  const page = (m: number): P => ({ shape: 'loft', bone: B, path: [[0, 0.02, 0, 0.012, 0.34], [m * 0.2, 0.075, 0, 0.014, 0.34], [m * 0.44, 0.02, 0, 0.012, 0.34]], side: [0, 1, 0], sides: 6, power: 6, subdiv: 2, color: FI.paper, mat: 'cloth' });
  const parts: P[] = [
    box([0.98, 0.05, 0.76], [0, -0.03, 0], FI.cloth, 'leather'), page(-1), page(1),
    ...[-0.22, -0.1, 0.02, 0.14].flatMap((z, i): P[] => [-1, 1].map((m): P => ({ shape: 'box', bone: B, size: [0.28 - (i % 2) * 0.07, 0.006, 0.02], pos: [m * 0.23, 0.088, z], color: FI.woodDark, mat: 'cloth' }))),
    ...pair(box([0.05, 0.07, 0.2], [0.49, -0.02, 0], FI.goldLight, 'metal')),
  ];
  const a = (-tilt * Math.PI) / 180;
  return parts.map((p) => {
    const [x, y, z] = p.pos ?? [0, 0, 0];
    return { ...p, pos: [pos[0] + x * s, pos[1] + (y * Math.cos(a) - z * Math.sin(a)) * s, pos[2] + (y * Math.sin(a) + z * Math.cos(a)) * s], rot: [(p.rot?.[0] ?? 0) - tilt, 0, 0], scale: s } as P;
  });
}

/** Judge's desk: too high for anybody who has to look up at it. */
export function judgeDesk(): P[] {
  const out: P[] = [
    st([3.5, 0.24, 2.0], [0, 0.1, 0.05], 2, { color: FI.stoneDark }), st([3.1, 0.18, 1.7], [0, 0.29, 0], 3, { color: FI.stone }),
    box([2.7, 1.24, 1.1], [0, 0.98, -0.04], FI.woodDark),
    ...[-0.96, -0.32, 0.32, 0.96].flatMap((x, i): P[] => [plank([0.56, 0.92, 0.07], [x, 0.94, 0.54], i), { shape: 'rbox', bone: B, segs: 0, size: [0.34, 0.62, 0.04], round: 0.4, pos: [x, 0.94, 0.59], color: FI.woodLight, mat: 'wood', shade: 0.82 }]),
    ...pair(st([0.2, 1.36, 0.24], [1.36, 1.0, 0.5], 5, { color: FI.wood, mat: 'wood' })),
    plank([3.06, 0.13, 1.5], [0, 1.66, -0.02], 6, [6, 0, 0], FI.woodLight),
    coping(3.0, 1.48, 0.62, 0.11, 0.14, FI.goldLight, 'metal'),
    ...sunRelief([0, 0.98, 0.66], 0.3, { rays: 14, ray: 0.2, depth: 0.05 }),
    ...openBook([0.1, 1.86, 0.12], 1.25, -20),
    ...shift(folios(0, 0.7, 0, 0, 0.42, 8), -1.32, 1.74, -0.3), ...candle(1.12, 0.22, 0.32, 3, true, 1.7), ...candle(1.28, -0.04, 0.2, 4, true, 1.72), ...candle(-1.3, 0.3, 0.24, 6, true, 1.68),
    // block and hammer of bone
    turn([[0.15, 0], [0.16, 0.05], [0.12, 0.08], [0, 0.08]], [0.86, 1.7, 0.42], FI.woodDark, 'wood', 10),
    { shape: 'loft', bone: B, path: [[0.72, 1.84, 0.42, 0.06], [0.98, 1.84, 0.42, 0.06]], sides: 7, capStart: 'flat', capEnd: 'flat', color: FI.bone, mat: 'bone' }, { shape: 'loft', bone: B, path: [[0.86, 1.84, 0.42, 0.018], [0.9, 1.8, 0.84, 0.024]], sides: 5, color: FI.bone, mat: 'bone' },
    // back rest with two ribs that hold nobody
    ...pair(tine(B, [[0.7, 1.5, -0.7], [1.02, 2.5, -0.9], [0.62, 3.3, -0.84]], 0.09, { sides: 6, color: FI.bone, mat: 'bone' })),
  ];
  return out;
}

export function registerShelf(v: number): P[] {
  const w = 3.2;
  const h = 3.6;
  const out: P[] = [box([w, h - 0.1, 0.1], [0, h / 2, -0.34], FI.woodDark), ...pair(plank([0.16, h, 0.78], [w / 2 - 0.08, h / 2, 0], 3)), plank([0.12, h - 0.4, 0.7], [v === 1 ? 0.3 : -0.24, h / 2, -0.02], 5), plank([w, 0.2, 0.82], [0, 0.1, 0], 7, undefined, FI.woodDark)];
  const rows = 5;
  const gap = (h - 0.55) / rows;
  const mid = v === 1 ? 0.3 : -0.24;
  for (let i = 0; i < rows; i++) {
    const y = 0.22 + i * gap;
    if (i > 0) out.push(plank([w - 0.3, 0.06, 0.7], [0, y - 0.03, 0], i + 20));
    out.push(...folios(-w / 2 + 0.2, mid - 0.09, y, -0.02 + hash(i) * 0.04, gap - 0.12, v * 40 + i * 9, 0.46), ...folios(mid + 0.09, w / 2 - 0.2, y, 0.0, gap - 0.12, v * 40 + i * 9 + 5, 0.46));
  }
  // cornice with the eye of the court, scrolls and a heap of what no longer fits
  out.push(coping(w + 0.24, h - 0.16, 0.06, 0.16, 0.9, FI.woodLight, 'wood'), ...sunRelief([0, h + 0.24, 0.1], 0.2, { rays: 10, ray: 0.14, depth: 0.05 }), ...pair(turn([[0.1, 0], [0.12, 0.08], [0.05, 0.14], [0.1, 0.26], [0, 0.36]], [w / 2 - 0.1, h, 0.1], FI.goldLight, 'metal', 8)));
  for (let i = 0; i < 4; i++) out.push({ shape: 'box', bone: B, size: [0.42, 0.13, 0.32], pos: [-0.9 + v * 0.8 + (hash(i) - 0.5) * 0.1, 0.06 + i * 0.13, 0.62], rot: [0, hash(i + v) * 50 - 25, 0], color: SPINES[(i + v) % 6]!, mat: 'leather' });
  // ladder
  if (v === 0) {
    for (const x of [0.86, 1.28]) out.push(post([x, 0, 0.94], [x, 3.2, 0.42], 0.035, x * 10, FI.woodLight));
    for (let i = 1; i < 8; i++) out.push(post([0.86, i * 0.38, 0.94 - i * 0.062], [1.28, i * 0.38, 0.94 - i * 0.062], 0.022, i, FI.woodLight));
  }
  return out;
}

/** Anchor of one of the seven chains. v: 0 taut chain, 1 empty (gold ring), 2 fallen. */
export function chainAnchor(v: number): P[] {
  const out: P[] = [
    turn([[1.24, -0.1], [1.22, 0.2], [1.1, 0.26], [1.08, 0.4], [0, 0.4]], [0, 0, 0], FI.stoneDark, 'stone', 14, { smooth: 20 }),
    ...Array.from({ length: 9 }, (_, i): P => { const a = (i / 9) * 6.283; return st([0.72, 0.34, 0.42], [Math.sin(a) * 0.92, 0.42, Math.cos(a) * 0.92], i, { rot: [0, (a * 180) / Math.PI, 0], color: i % 3 === 1 ? FI.stoneLight : FI.stone }); }),
    turn([[0.7, 0.38], [0.62, 0.8], [0.68, 0.88], [0.6, 1.0], [0, 1.02]], [0, 0, 0], FI.stone, 'stone', 8, { smooth: 0 }),
  ];
  // cramps of old gold over the drum
  for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283 + 0.785; out.push({ shape: 'box', bone: B, size: [0.17, 0.7, 0.08], pos: [Math.sin(a) * 0.63, 0.66, Math.cos(a) * 0.63], rot: [-6, (a * 180) / Math.PI, 0], color: FI.gold, mat: 'metal' }); }
  if (v === 1) {
    // one ring came free; nobody has worn it since
    out.push({ shape: 'torus', bone: B, r: 0.44, tube: 0.075, segs: 16, sides: 6, pos: [0.06, 1.12, 0.06], rot: [10, 0, -6], color: FI.corona, emissive: 0.7 }, ...pair(st([0.16, 0.3, 0.3], [0.3, 1.1, -0.28], 4, { color: FI.iron, mat: 'metal' })));
    return out;
  }
  out.push({ shape: 'torus', bone: B, r: 0.4, tube: 0.085, segs: 14, sides: 6, pos: [0, 1.34, 0], rot: [90, 0, 0], color: FI.ironLight, mat: 'metal' }, ...pair(st([0.18, 0.44, 0.34], [0.36, 1.14, 0], 4, { color: FI.iron, mat: 'metal' })));
  if (v === 2) out.push(...links([0, 1.3, 0.1], [0.9, 0.36, 1.2], 0.2, 4, 0.19, FI.ironLight), ...links([0.8, 0.12, 1.3], [-1.3, 0.1, 1.55], 0, 7, 0.19, FI.ironLight, 0.5, 3));
  // steeply up towards the middle of the court (+Z), with a slow sag
  else out.push(...links([0, 1.62, 0.1], [0, 6.4, 3.5], 0.34, 16, 0.21, FI.ironLight, 0.85, 3));
  return out;
}

/** Sun dial without a sun: the gnomon casts nothing (the prop casts no shadow either). */
export function sunDial(): P[] {
  const out: P[] = [
    turn([[1.3, -0.1], [1.3, 0.18], [1.16, 0.24], [1.14, 0.42], [1.24, 0.5], [1.22, 0.6], [1.1, 0.62], [0, 0.62]], [0, 0, 0], FI.stone, 'stone', 24, { smooth: 26 }),
    { shape: 'torus', bone: B, r: 1.06, tube: 0.03, segs: 26, sides: 3, pos: [0, 0.625, 0], color: FI.goldLight, mat: 'metal' }, { shape: 'torus', bone: B, r: 0.72, tube: 0.018, segs: 22, sides: 3, pos: [0, 0.625, 0], color: FI.gold, mat: 'metal' },
    { shape: 'extrude', bone: B, outline: [[-0.62, 0], [0.5, 0], [0.42, 0.12], [-0.42, 1.48], [-0.5, 1.5]], depth: 0.07, bevel: 0.02, pos: [0, 0.62, 0], rot: [0, 62, 0], color: FI.verdi, mat: 'metal', smooth: 0 },
    turn([[0.24, 0.6], [0.2, 0.68], [0, 0.68]], [0, 0, 0], FI.goldLight, 'metal', 12),
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283;
    out.push({ shape: 'box', bone: B, size: [i % 3 === 0 ? 0.07 : 0.035, 0.022, i % 3 === 0 ? 0.3 : 0.2], pos: [Math.sin(a) * 0.9, 0.632, Math.cos(a) * 0.9], rot: [0, (a * 180) / Math.PI, 0], color: FI.goldLight, mat: 'metal' });
  }
  out.push(st([2.9, 0.12, 2.9], [0, 0.0, 0], 4, { color: FI.stoneDark, rot: [0, 12, 0] }));
  return out;
}

export function banner(v: number): P[] {
  const out = hanging(1.2, 3.0, v % 2 ? FI.clothDark : FI.gold, [0, 3.6, 0.12], { seed: v + 3, torn: 0.55, emblem: false });
  out.push(...sunRelief([0, 2.35, 0.24], 0.3, { rays: 12, ray: 0.2, depth: 0.03, gold: v % 2 ? FI.gold : FI.clothDark, sides: 16 }), ...pair(turn([[0.05, 0], [0.09, 0.07], [0, 0.2]], [0.7, 3.58, 0.12], FI.goldLight, 'metal', 6)), post([0, 3.62, 0.12], [0, 3.62, -0.2], 0.04, 2, FI.iron));
  return out;
}

export function ritualBrazier(): P[] {
  const out: P[] = [
    turn([[0.12, 0.92], [0.3, 0.98], [0.5, 1.18], [0.54, 1.28], [0.46, 1.27], [0.3, 1.14], [0, 1.1]], [0, 0, 0], FI.iron, 'metal', 14), { shape: 'torus', bone: B, r: 0.51, tube: 0.035, segs: 16, sides: 4, pos: [0, 1.27, 0], color: FI.goldLight, mat: 'metal' },
    { shape: 'torus', bone: B, r: 0.3, tube: 0.022, segs: 12, sides: 3, pos: [0, 0.44, 0], color: FI.gold, mat: 'metal' },
  ];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 6.283 + 0.5;
    const s = Math.sin(a);
    const c = Math.cos(a);
    out.push(tine(B, [[s * 0.44, 1.24, c * 0.44], [s * 0.2, 0.72, c * 0.2], [s * 0.3, 0.3, c * 0.3], [s * 0.56, 0.0, c * 0.56]], 0.05, { sides: 5, color: FI.ironLight, mat: 'metal', tip: 0.055 }), { shape: 'horn', bone: B, r: 0.05, len: 0.34, curve: 50, segs: 3, sides: 5, pos: [s * 0.52, 1.26, c * 0.52], rot: [0, (a * 180) / Math.PI, 0], color: FI.bone, mat: 'bone' });
  }
  for (let i = 0; i < 5; i++) out.push({ shape: 'sphere', bone: B, r: 0.12, detail: 0, pos: [Math.sin(i * 1.3) * 0.22, 1.2, Math.cos(i * 1.3) * 0.22], color: i % 2 ? FI.void : FI.ash, ...(i % 2 ? { mat: 'stone' as const } : { emissive: 0.5 }) });
  // cold fire, pale as ash: red and gold both mean something in this region
  out.push(...flame(0, 1.18, 0, 0.5, 3, 0xa89f8e, 0xf0e6d0));
  return out;
}

/**
 * Palace gate, 7 m wide and 8 m high. The leaves stand a hand apart and what lies behind them is dark; the arena
 * lights the gap when the colossus breaks (kits/finsternis/arena.ts).
 */
export function gatePalace(): P[] {
  const w = 1.72;
  const y = 4.2;
  const out: P[] = [
    panel({ w: 7, y1: 8.0, seed: 5, course: 0.6, bond: 1.1, z: -0.1, color: FI.stone, holes: [[-2.05, 0, 2.05, 4.6], [-1.6, 4.5, 1.6, 6.4]] }),
    lunette(0, 0, y, 1.86, -0.34, FI.void, 'metal', 0, 12),
    archRing(0, y, -0.06, 1.84, 0.44, 0.3, 15, 4, FI.stoneLight), archRing(0, y, 0.06, 2.3, 0.2, 0.26, 21, 9, FI.gold, 0, 180, 'metal'),
    ...pair(st([0.56, y, 0.6], [2.12, y / 2, 0.02], 6, { color: FI.stoneLight })), st([4.9, 0.24, 1.2], [0, 0.06, 0.3], 7, { color: FI.stoneDark }),
    ...[-3.1, 3.1].flatMap((x) => pilaster(x, 0.2, 0, 7.0, 0.34, FI.stoneLight, FI.gold)),
    coping(7.3, 7.0, 0.16, 0.34, 0.8, FI.stoneLight), coping(7.5, 7.5, 0.1, 0.5, 0.7, FI.stone),
  ];
  // leaves: iron-bound boards that follow the arch
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const x = s * (0.12 + (i + 0.5) * (w / 5));
    const top = y + Math.sqrt(Math.max(0, 1.84 ** 2 - (Math.abs(x) + 0.12) ** 2));
    out.push(plank([w / 5 - 0.02, top, 0.16], [x, top / 2, -0.16], i + s * 9, undefined, FI.wood));
  }
  for (const s of [-1, 1]) for (const yy of [0.5, 2.0, 3.5]) {
    out.push({ shape: 'box', bone: B, size: [1.62, 0.17, 0.07], pos: [s * 0.96, yy, -0.05], color: FI.gold, mat: 'metal' });
    for (let i = 0; i < 4; i++) out.push({ shape: 'sphere', bone: B, r: 0.055, detail: 0, pos: [s * (0.34 + i * 0.4), yy, 0.0], color: FI.goldLight, mat: 'metal' });
  }
  for (const s of [-1, 1]) out.push({ shape: 'torus', bone: B, r: 0.2, tube: 0.04, segs: 12, sides: 4, pos: [s * 0.42, 1.36, 0.06], rot: [80, 0, 0], color: FI.ironLight, mat: 'metal' });
  // the sun over it: relief as wide as a man is tall
  out.push(...sunRelief([0, 6.72, 0.5], 0.62, { rays: 18, ray: 0.62, depth: 0.12, sides: 22 }));
  // threshold: chains across the stone, cut long ago
  out.push(...chainLinks([-2.3, 1.3, 0.34], [-1.0, 0.16, 0.7], 0.1, 5, 0.14, FI.ironLight), ...chainLinks([2.3, 1.3, 0.34], [1.3, 0.14, 0.8], 0.1, 5, 0.14, FI.ironLight));
  return out;
}
