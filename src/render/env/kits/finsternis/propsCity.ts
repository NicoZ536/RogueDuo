/** Props of the city that stopped: stalls without bread, statues without heads, houses with one light too many. */
import { tine } from '../../../models/anatomy';
import { crateBox, sack, sheet } from '../shared/build';
import { archRing, coping, lunette, panel } from '../versunkenes_reich/stone';
import { FI } from './palette';
import { B, at, box, candle, gown, hash, limb, pair, plank, post, seq, st, sunRelief, turn } from './pieces';
import type { P, V } from './pieces';

export function marketStall(v: number): P[] {
  const w = 2.8;
  const out: P[] = [];
  for (const [i, x, z, h] of [[0, -1.3, 0.62, 1.95], [1, 1.3, 0.62, 1.92], [2, -1.3, -0.66, 2.35], [3, 1.3, -0.66, 2.38]] as const) out.push(post([x, 0, z], [x + (hash(i + v) - 0.5) * 0.06, h, z], 0.055, i, FI.wood));
  // counter: boards that sag in the middle, wiped clean
  for (let i = 0; i < 4; i++) out.push(plank([w - 0.1, 0.07, 0.25], [0, 0.88 - (i === 1 ? 0.02 : 0), -0.28 + i * 0.27], i + v * 3, [0, (hash(i + v) - 0.5) * 2, 0], FI.woodLight));
  out.push(plank([w - 0.16, 0.42, 0.06], [0, 0.6, 0.6], 7), plank([w - 0.16, 0.24, 0.06], [0, 0.24, 0.6], 8, [0, 0, 1.6], FI.woodDark));
  // cloth: faded gold, struts showing through, a torn corner
  const torn = v === 1 ? 0.8 : 0.3;
  out.push(sheet((a, b) => {
    const x = (a - 0.5) * (w + 0.5);
    const sag = Math.sin(a * Math.PI * 3) ** 2 * 0.07 + Math.sin(b * Math.PI) * 0.13;
    const rip = a > 0.78 && b > 0.7 ? torn * (b - 0.7) * 2.2 : 0;
    return [x, 2.44 - b * 0.52 - sag - rip, -0.86 + b * 1.92 + Math.sin(a * 9 + v) * 0.03];
  }, 12, 5, v % 2 ? 0x8a6d4e : FI.gold, { band: (a) => (Math.floor(a * 12) % 4 < 2 ? 1 : 0.72) }));
  out.push(sheet((a, b) => [(a - 0.5) * (w + 0.5), 1.9 - b * (0.26 + 0.1 * Math.abs(Math.sin(a * Math.PI * 6))) - Math.sin(a * Math.PI * 3) ** 2 * 0.04, 1.07 + Math.sin(a * 14) * 0.03], 14, 2, v % 2 ? 0x745a44 : FI.goldDark));
  out.push(post([-1.3, 2.38, -0.66], [1.3, 2.4, -0.66], 0.04, 5, FI.wood), post([-1.3, 1.96, 0.62], [1.3, 1.94, 0.62], 0.04, 6, FI.wood));
  // empty baskets, a scale with nothing in it
  out.push(turn([[0.14, 0], [0.24, 0.17], [0.27, 0.2], [0.22, 0.18], [0.13, 0.03], [0, 0.03]], [-0.8, 0.92, 0.1], FI.woodLight, 'wood', 12, { lobes: 12, lobeDepth: 0.05 }), turn([[0.12, 0], [0.2, 0.15], [0.23, 0.18], [0.18, 0.16], [0.11, 0.03], [0, 0.03]], [0.95, 0.92, 0.2], FI.woodLight, 'wood', 12, { lobes: 12, lobeDepth: 0.05 }));
  out.push(turn([[0.1, 0], [0.03, 0.05], [0.02, 0.44], [0, 0.46]], [0.2, 0.92, 0.0], FI.goldLight, 'metal', 7), { shape: 'loft', bone: B, path: [[-0.1, 1.3, 0, 0.012], [0.2, 1.36, 0, 0.018], [0.5, 1.4, 0, 0.012]], sides: 4, color: FI.goldLight, mat: 'metal' }, turn([[0, 0], [0.12, 0.03], [0.13, 0.05]], [-0.1, 1.08, 0], FI.goldLight, 'metal', 9), turn([[0, 0], [0.12, 0.03], [0.13, 0.05]], [0.5, 1.18, 0], FI.goldLight, 'metal', 9));
  if (v !== 1) out.push(...crateBox(-1.7, 0.2, 0.5, 14));
  return out;
}

/** Bearer of the sun, 3.5 m with the disc: arms raised, face turned down. */
export function statueSun(v: number): P[] {
  const c = FI.stone;
  return [
    st([1.7, 0.3, 1.7], [0, 0.12, 0], v + 1, { color: FI.stoneDark }), st([1.34, 0.42, 1.34], [0, 0.46, 0], v + 2, { color: FI.stone, taper: 0.92 }), coping(1.3, 0.6, 0.0, 0.1, 1.32, FI.stoneLight),
    ...at([gown(1.62, 0.46, c, 'stone', { sides: 20, lobes: 10, depth: 0.14 })], [0, 0.68, 0]),
    // mantle over one shoulder, falling to the plinth
    { shape: 'loft', bone: B, path: [[0.3, 2.16, 0.02, 0.12, 0.2], [0.42, 1.8, 0.04, 0.1, 0.24], [0.46, 1.2, 0.06, 0.09, 0.25], [0.5, 0.72, 0.08, 0.07, 0.26]], sides: 7, subdiv: 1, color: FI.stoneLight, mat: 'stone' },
    { shape: 'sphere', bone: B, r: 0.2, detail: 1, squash: [0.84, 1.1, 0.96], pos: [0, 2.42, 0.09], rot: [24, 0, 0], color: FI.stoneLight, mat: 'stone', smooth: 60 },
    { shape: 'shell', bone: B, r: [0.25, 0.3, 0.27], az: [48, 312], pol: [0, 150], thickness: 0.03, segs: [8, 4], pos: [0, 2.42, 0.05], color: c, mat: 'stone' },
    ...pair(limb([[0.3, 2.1, 0.02, 0.12], [0.6, 2.42, 0.1, 0.1], [0.56, 2.84, 0.08, 0.075], [0.42, 3.0, 0.06, 0.06]], c, 'stone', 7)),
    ...pair(limb([[0.36, 2.2, 0, 0.15], [0.62, 2.2, 0.03, 0.17], [0.7, 1.92, 0.02, 0.1]], FI.stoneLight, 'stone', 7)),
    ...sunRelief([0, 3.34, 0.12], 0.5, { rays: 16, ray: 0.26, depth: 0.12, tilt: -34, sides: 20 }),
    ...(v === 1 ? [st([0.36, 0.24, 0.3], [0.8, 0.1, 0.72], 8, { rot: [14, 30, 8] })] : []),
  ];
}

/** Dignitary whose name was struck out: hand on a tablet, the head at his feet. */
export function statueHeadless(v: number): P[] {
  return [
    st([1.3, 0.28, 1.3], [0, 0.11, 0], v + 1, { color: FI.stoneDark, rot: [0, v * 7, v === 2 ? 3 : 0] }), st([1.02, 0.46, 1.02], [0, 0.46, 0], v + 2, { taper: 0.92 }),
    ...at([
      gown(1.66, 0.42, FI.stone, 'stone', { sides: 18, lobes: 9, depth: 0.13 }),
      // throat: clean, lighter break
      turn([[0.13, 1.62], [0.11, 1.74], [0.07, 1.78], [0, 1.74]], [0, 0, 0.02], FI.stoneLight, 'stone', 7, { smooth: 0 }),
      { shape: 'shell', bone: B, r: [0.44, 0.34, 0.32], az: [30, 330], pol: [28, 92], thickness: 0.05, segs: [10, 2], pos: [0, 1.28, 0], color: FI.stoneLight, mat: 'stone' },
      limb([[0.32, 1.44, 0.04, 0.11], [0.46, 1.1, 0.12, 0.1], [0.24, 0.98, 0.36, 0.075], [0.06, 1.04, 0.4, 0.06]], FI.stone, 'stone', 6),
      ...(v === 1 ? [turn([[0.09, 0], [0.05, 0.05], [0, 0.03]], [-0.36, 1.36, 0.02], FI.stoneLight, 'stone', 6, { rot: [0, 0, 70] })] : [limb([[-0.32, 1.44, 0.04, 0.11], [-0.5, 1.12, 0.06, 0.1], [-0.56, 0.78, 0.16, 0.07]], FI.stone, 'stone', 6)]),
      st([0.42, 0.56, 0.08], [0.02, 0.94, 0.42], 5, { color: FI.stoneLight, rot: [-10, 0, 4] }), box([0.26, 0.04, 0.02], [0.02, 1.06, 0.45], FI.goldDark, 'metal', [-10, 0, 4]), box([0.2, 0.04, 0.02], [0.0, 0.95, 0.47], FI.goldDark, 'metal', [-10, 0, 4]),
    ], [0, 0.68, 0], (v - 1) * 9),
    // the head
    { shape: 'sphere', bone: B, r: 0.21, detail: 1, squash: [0.86, 1.14, 0.98], pos: [0.78, 0.17, 0.62], rot: [70, 40 + v * 60, 20], color: FI.stoneLight, mat: 'stone', smooth: 60 },
    turn([[0.2, -0.02], [0.21, 0.05], [0.17, 0.07]], [0.72, 0.24, 0.5], FI.gold, 'metal', 10, { rot: [70, 40 + v * 60, 20] }),
    st([0.22, 0.16, 0.2], [-0.72, 0.06, 0.66], v + 9, { rot: [8, 30, 14] }), st([0.14, 0.12, 0.16], [0.3, 0.05, 0.86], v + 11, { rot: [8, 50, 4] }),
  ];
}

/** Round basin, 4.4 m: the water stands like glass and shows nothing. */
export function fountain(): P[] {
  const out: P[] = [
    turn([[2.3, -0.1], [2.3, 0.14], [2.12, 0.18]], [0, 0, 0], FI.stoneDark, 'stone', 24, { smooth: 20 }),
    turn([[1.86, 0.1], [1.86, 0.46]], [0, 0, 0], FI.stoneDark, 'stone', 20),
    // surface: near-black with two engraved rings that never move
    turn([[1.9, 0.44], [0, 0.44]], [0, 0, 0], 0x1c1728, 'metal', 24, { smooth: 0 }),
    ...[1.25, 0.85].map((r): P => ({ shape: 'torus', bone: B, r, tube: 0.012, segs: 26, sides: 3, pos: [0, 0.445, 0], color: 0x4a4260, mat: 'metal' })),
    turn([[0.42, 0.3], [0.46, 0.52], [0.3, 0.6], [0.2, 0.9], [0.24, 1.3], [0.34, 1.42], [0.62, 1.54], [0.7, 1.62], [0.6, 1.6], [0.2, 1.52], [0, 1.52]], [0, 0, 0], FI.stone, 'stone', 14, { smooth: 30 }),
    turn([[0.13, 1.5], [0.1, 1.72], [0.17, 1.8], [0.1, 1.9], [0, 1.92]], [0, 0, 0], FI.stoneLight, 'stone', 10),
    ...sunRelief([0, 2.22, 0], 0.26, { rays: 12, ray: 0.2, depth: 0.08 }),
  ];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 6.283;
    out.push(st([0.9, 0.46, 0.3], [Math.sin(a) * 2.0, 0.32, Math.cos(a) * 2.0], i, { rot: [0, (a * 180) / Math.PI, 0], color: i % 4 === 1 ? FI.stoneLight : FI.stone }), st([0.94, 0.12, 0.42], [Math.sin(a) * 2.0, 0.6, Math.cos(a) * 2.0], i + 20, { rot: [0, (a * 180) / Math.PI, 0], color: FI.stoneLight, round: 0.4 }));
  }
  out.push(turn([[0.1, 0], [0.13, 0.12], [0.08, 0.26], [0.11, 0.3]], [1.5, 0.66, 1.34], FI.verdi, 'metal', 9, { rot: [0, 0, 4] }));
  return out;
}

/** Window of a dark house; `lit` = somebody is waiting behind it. */
export function pane(x: number, y: number, z: number, w: number, h: number, lit: boolean, seed = 0): P[] {
  const out: P[] = [box([w, h, 0.05], [x, y + h / 2, z], lit ? FI.corona : 0x211b30, lit ? 'crystal' : 'metal')];
  if (lit) out[0] = { ...out[0]!, emissive: 0.55 } as P;
  out.push(box([0.05, h, 0.04], [x, y + h / 2, z + 0.04], FI.woodDark), box([w, 0.05, 0.04], [x, y + h * 0.55, z + 0.04], FI.woodDark));
  for (const s of [-1, 1]) out.push(box([0.09, h + 0.1, 0.12], [x + s * (w / 2 + 0.03), y + h / 2, z + 0.03], FI.woodDark));
  out.push(box([w + 0.3, 0.1, 0.2], [x, y - 0.04, z + 0.06], FI.woodDark), box([w + 0.24, 0.1, 0.14], [x, y + h + 0.05, z + 0.04], FI.woodDark));
  if (!lit) for (const s of [-1, 1]) out.push(plank([w * 0.5, h, 0.05], [x + s * (w * 0.78), y + h / 2, z + 0.09], seed + s, [0, s * -18, 0], FI.verdiDark));
  return out;
}
const tb = (a: V, b: V, r = 0.075, seed = 0): P => post(a, b, r, seed, FI.woodDark);

/** Town house front, 6 m wide and 7 m high: timber frame, jettied storey, steep slate gable. */
export function houseFront(v: number): P[] {
  const c = v === 1 ? FI.plasterDark : FI.plaster;
  const out: P[] = [
    panel({ w: 6, y1: 0.7, seed: v + 3, course: 0.35, bond: 0.6, z: 0.06, color: FI.stoneDark }),
    box([5.9, 2.5, 1.5], [0, 1.4, -0.7], c, 'stone'), box([6.2, 2.1, 1.9], [0, 3.6, -0.74], c, 'stone', undefined, 1.06),
    // gable
    { shape: 'extrude', bone: B, outline: [[-3.1, 0], [3.1, 0], [0, 2.6]], depth: 1.6, pos: [0, 4.6, -0.62], color: c, shade: 1.02, mat: 'stone', smooth: 0 },
    ...pair(tb([3.0, 0.6, 0.06], [3.0, 2.66, 0.06], 0.1)), tb([-3.1, 2.62, 0.16], [3.1, 2.62, 0.16], 0.12, 3), tb([-3.1, 4.62, 0.2], [3.1, 4.62, 0.2], 0.12, 4),
    ...[-3.0, -1.0, 1.0, 3.0].map((x, i) => tb([x, 2.7, 0.21], [x, 4.55, 0.21], 0.085, i)), tb([-2.9, 2.75, 0.21], [-1.1, 4.5, 0.21], 0.06, 8), tb([2.9, 2.75, 0.21], [1.1, 4.5, 0.21], 0.06, 9),
    ...pair(tb([1.1, 4.7, 0.2], [0.06, 6.3, 0.2], 0.06)), tb([0, 4.7, 0.21], [0, 6.9, 0.21], 0.08, 5), tb([-1.5, 5.5, 0.2], [1.5, 5.5, 0.2], 0.07, 6),
    ...[-2.4, -0.8, 0.8, 2.4].map((x, i): P => tine(B, [[x, 2.0, 0.08], [x, 2.36, 0.2], [x, 2.56, 0.44]], 0.09, { sides: 4, subdiv: 0, color: FI.woodDark, mat: 'wood', tip: 0.055, shade: 0.9 + hash(i) * 0.2 })),
    // door stands open on an empty hall
    lunette(-0.6, 0, 1.6, 0.62, 0.08, FI.void, 'metal'), archRing(-0.6, 1.6, 0.08, 0.62, 0.2, 0.16, 9, v, FI.stone), ...[-1, 1].map((s) => st([0.2, 1.6, 0.24], [-0.6 + s * 0.72, 0.8, 0.12], s + 3, { color: FI.stone })),
    plank([0.08, 2.0, 0.66], [0.06, 1.05, 0.44], 3, [0, 14, 0]), st([1.7, 0.2, 0.7], [-0.6, 0.08, 0.44], 4, { color: FI.stoneDark }),
    ...pane(1.7, 1.0, 0.1, 0.8, 1.0, v === 0, v), ...pane(-2.2, 1.06, 0.1, 0.6, 0.86, false, v + 2), ...pane(0, 3.0, 0.22, 0.9, 1.1, false, v + 4), ...pane(-2, 3.1, 0.22, 0.6, 0.9, false, v + 6), ...pane(2, 3.1, 0.22, 0.6, 0.9, false, v + 8), ...pane(0.62, 5.6, 0.2, 0.5, 0.66, false, v + 5),
  ];
  // roof: two steep planes of slate, seen from above
  for (const s of [-1, 1]) for (let r = 0; r < 7; r++) {
    const t = r / 7;
    const x = s * (3.4 - t * 3.4);
    const y = 4.42 + t * 2.86;
    out.push({ shape: 'rbox', bone: B, segs: 0, size: [0.72, 0.1, 2.36], pos: [x - s * 0.22, y + 0.2, -0.5], rot: [0, 0, s * -40.1], round: 0.3, color: r % 2 ? FI.slate : FI.slateDark, shade: 0.9 + hash(v * 9 + r + s) * 0.24, mat: 'stone', smooth: 20 });
  }
  out.push(post([0, 7.46, 0.74], [0, 7.46, -1.7], 0.1, 4, FI.slateDark), tine(B, [[0, 7.5, 0.66], [0, 7.9, 0.72], [0.04, 8.3, 0.66]], 0.06, { sides: 5, color: FI.goldLight, mat: 'metal' }));
  if (v === 2) out.push(turn([[0.3, 0], [0.28, 1.5], [0.36, 1.56], [0.34, 1.72], [0, 1.7]], [-1.9, 5.6, -0.9], FI.stoneDark, 'stone', 4, { rot: [0, 45, 0], smooth: 0 }));
  return out;
}

/** Hand cart with a broken wheel: it stayed where the wheel gave way. */
export function cart(v: number): P[] {
  const wheel = (x: number, y: number, z: number, rot: V, broken: boolean): P[] => {
    const parts: P[] = [
      broken ? { shape: 'loft', bone: B, path: Array.from({ length: 9 }, (_, i): [number, number, number, number, number] => { const a = -0.6 + (i / 8) * 4.3; return [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0, 0.045, 0.05]; }), sides: 4, subdiv: 0, color: FI.wood, mat: 'wood' } : { shape: 'torus', bone: B, r: 0.5, tube: 0.05, segs: 14, sides: 4, rot: [90, 0, 0], color: FI.wood, mat: 'wood' },
      turn([[0.1, -0.09], [0.12, 0], [0.1, 0.09], [0, 0.1]], [0, 0, 0], FI.woodDark, 'wood', 8, { rot: [90, 0, 0] }),
    ];
    for (let i = 0; i < 8; i++) if (!broken || (i !== 6 && i !== 7)) parts.push(post([0, 0, 0], [Math.cos(i * 0.785) * 0.48, Math.sin(i * 0.785) * 0.48, 0], 0.024, i, FI.woodLight));
    return at(parts.map((p) => p), [x, y, z], rot[1]).map((p) => (rot[0] || rot[2] ? { ...p, rot: [(p.rot?.[0] ?? 0) + rot[0], p.rot?.[1] ?? 0, (p.rot?.[2] ?? 0) + rot[2]] } as P : p));
  };
  const body: P[] = [];
  for (let i = 0; i < 5; i++) body.push(plank([1.6, 0.06, 0.2], [0, 0, -0.42 + i * 0.21], i + v, undefined, FI.woodLight));
  for (const s of [-1, 1]) body.push(plank([1.66, 0.2, 0.05], [0, 0.22, s * 0.54], s + 8), plank([1.66, 0.14, 0.05], [0, 0.42, s * 0.57], s + 11), post([-0.7, 0, s * 0.54], [-0.72, 0.54, s * 0.58], 0.035, 3), post([0.7, 0, s * 0.54], [0.72, 0.54, s * 0.58], 0.035, 4), post([0.6, 0, s * 0.42], [1.9, -0.02, s * 0.32], 0.036, s + 6));
  body.push(plank([0.05, 0.42, 1.0], [-0.82, 0.26, 0], 9), post([1.86, -0.02, -0.38], [1.86, -0.02, 0.38], 0.03, 7));
  const tilt = (p: P): P => {
    const a = -0.2;
    const [x, y, z] = p.pos ?? [0, 0, 0];
    if (p.shape === 'loft') return { ...p, path: p.path.map((q) => [q[0], q[1] * Math.cos(a) - q[2] * Math.sin(a) + 0.62, q[1] * Math.sin(a) + q[2] * Math.cos(a), ...q.slice(3)] as typeof q) };
    return { ...p, pos: [x, y * Math.cos(a) - z * Math.sin(a) + 0.62, y * Math.sin(a) + z * Math.cos(a)], rot: [(p.rot?.[0] ?? 0) - 11.5, p.rot?.[1] ?? 0, p.rot?.[2] ?? 0] } as P;
  };
  return [...body.map(tilt), ...wheel(0, 0.52, -0.72, [0, 0, 0], false), ...wheel(0.1, 0.1, 1.05, [78, 0, 16], true), ...sack(-0.36, -0.1, 0.52, 20, FI.linen, 0.6), ...sack(-0.9, 0.86, 0.5, 60, 0x857a72, 0)];
}

/** Baker's stall: board, trough, small loaf boards; a bowl for dough and no dough. */
export function breadStall(): P[] {
  const out: P[] = [];
  for (const [x, z] of [[-1.1, 0.4], [1.1, 0.4], [-1.1, -0.4], [1.1, -0.4]] as const) out.push(post([x, 0, z], [x, 0.86, z], 0.06, x + z, FI.wood));
  for (let i = 0; i < 4; i++) out.push(plank([2.4, 0.08, 0.26], [0, 0.88, -0.4 + i * 0.27], i + 3, undefined, FI.woodLight));
  out.push(sheet((a, b) => [(a - 0.5) * 2.3, 0.94 - b * (0.44 + 0.06 * Math.sin(a * 12)), 0.56 + Math.sin(a * 16) * 0.035 * b], 12, 2, 0xb8ab9c));
  // trough: hollow, scraped to the wood
  out.push({ shape: 'loft', bone: B, path: [[-1.0, 1.02, -0.12, 0.05, 0.16], [-0.94, 1.02, -0.12, 0.1, 0.24], [0.0, 1.02, -0.12, 0.1, 0.24], [0.06, 1.02, -0.12, 0.05, 0.16]], side: [0, 1, 0], sides: 8, power: 3, subdiv: 0, color: FI.wood, mat: 'wood' }, box([0.86, 0.02, 0.32], [-0.47, 1.125, -0.12], FI.void, 'wood'));
  out.push(turn([[0.12, 0], [0.24, 0.12], [0.27, 0.18], [0.23, 0.17], [0.11, 0.04], [0, 0.04]], [0.42, 0.92, 0.1], FI.linen, 'stone', 14));
  for (const [x, r] of [[0.9, 8], [0.84, -14]] as const) out.push(plank([0.36, 0.035, 0.3], [x, 0.95 + (r > 0 ? 0 : 0.045), -0.08], r + 20, [0, r, 0]));
  out.push(...at([{ shape: 'loft', bone: B, path: [[-0.3, 0, 0, 0.02], [-0.2, 0, 0, 0.03], [-0.18, 0, 0, 0.055], [0.18, 0, 0, 0.055], [0.2, 0, 0, 0.03], [0.3, 0, 0, 0.02]], sides: 8, subdiv: 0, color: FI.woodLight, mat: 'wood' }], [0.1, 0.99, 0.32], 24), ...candle(1.06, 0.3, 0.2, 3, true, 0.92));
  return out;
}

/** 12 to 20 candles on the ground, wax run together between them. */
export function candleField(v: number): P[] {
  const r = seq(v * 13 + 7);
  const n = 11 + (v % 3) * 2;
  const out: P[] = [];
  const spots: [number, number][] = [];
  for (let i = 0; spots.length < n && i < 200; i++) {
    const a = r() * 6.283;
    const d = Math.sqrt(r()) * 0.94;
    const p: [number, number] = [Math.cos(a) * d, Math.sin(a) * d];
    if (spots.every(([x, z]) => Math.hypot(x - p[0], z - p[1]) > 0.2)) spots.push(p);
  }
  spots.forEach(([x, z], i) => {
    const h = 0.07 + r() * 0.24 * (1.2 - Math.hypot(x, z));
    out.push(...candle(x, z, h, v * 40 + i, r() < 0.78));
    if (i % 4 === 0) out.push(turn([[0.16 + r() * 0.08, 0], [0, 0.024]], [x, 0, z], FI.wax, 'skin', 7, { shade: 0.8 }));
  });
  if (v % 2 === 0) out.push(turn([[0.1, 0], [0.13, 0.1], [0.09, 0.14], [0, 0.03]], [spots[1]![0] + 0.2, 0, spots[1]![1] + 0.08], FI.goldDark, 'metal', 8));
  return out;
}
