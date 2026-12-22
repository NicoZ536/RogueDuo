/** What stands beyond the room, in the dark: roofs, registers, ribs, towers, and everywhere people who wait. */
import { tine } from '../../../models/anatomy';
import { leanParts } from '../../../models/recipes/versunkenes_reich/lean';
import { registerPropVisual } from '../../props';
import { archRing, coping, lunette, panel } from '../versunkenes_reich/stone';
import { citizen } from './citizens';
import { FI } from './palette';
import { B, at, bone, box, hash, head, pair, post, rib, st, sunRelief, turn } from './pieces';
import type { P } from './pieces';
import { bonePile } from './propsBone';
import { pane } from './propsCity';
import { folios } from './propsCourt';

export const FAR = { house: 'fit_house', tower: 'fit_tower', queue: 'fit_queue', shelves: 'fit_shelves', columns: 'fit_columns', ribs: 'fit_ribs', mound: 'fit_mound', dome: 'fit_dome', isle: 'fit_isle', low: 'fit_low' } as const;

/** Block of the old town: body, steep slate roof along x, dormer, chimney. ~4.4 × 3.6 m, 5.5 m high. */
function farHouse(v: number): P[] {
  const c = [FI.plasterDark, 0x776f65, 0x8d8475][v % 3]!;
  const out: P[] = [box([4.0, 3.4, 3.0], [0, 1.6, 0], c, 'stone'), post([-2.05, 3.2, 1.52], [2.05, 3.2, 1.52], 0.1, 1, FI.woodDark), post([-2.05, 1.8, 1.52], [2.05, 1.8, 1.52], 0.08, 2, FI.woodDark)];
  for (const x of [-1.95, -0.65, 0.65, 1.95]) out.push(post([x, 0, 1.52], [x, 3.2, 1.52], 0.07, x + 4, FI.woodDark));
  out.push(...pane(-1.3, 2.1, 1.52, 0.56, 0.7, false, v), ...pane(0, 2.1, 1.52, 0.56, 0.7, v === 2, v + 3), ...pane(1.3, 2.1, 1.52, 0.56, 0.7, false, v + 5));
  out.push({ shape: 'extrude', bone: B, outline: [[-1.75, 0], [1.75, 0], [0, 2.0]], depth: 3.96, pos: [0, 3.25, 0], rot: [0, 90, 0], color: c, mat: 'stone', smooth: 0 });
  for (const s of [-1, 1]) for (let r = 0; r < 5; r++) {
    const t = (r + 0.4) / 5;
    for (let i = 0; i < 4; i++) out.push({ shape: 'rbox', bone: B, segs: 0, size: [1.09, 0.09, 0.66], pos: [-1.65 + i * 1.1, 3.22 + t * 2.08 + 0.06, s * (1.98 - t * 1.98)], rot: [s * 48, 0, (hash(v * 9 + r * 5 + i) - 0.5) * 3], round: 0.3, color: (r + i) % 2 ? FI.slate : FI.slateDark, shade: 0.84 + hash(v + r * 7 + i * 3 + s) * 0.36, mat: 'stone', smooth: 0 });
  }
  out.push(post([-2.2, 5.34, 0], [2.2, 5.34, 0], 0.1, 5, FI.slateDark), box([0.6, 1.5, 0.6], [v === 1 ? -1.3 : 1.2, 5.3, -0.5], FI.stoneDark, 'stone'), box([0.74, 0.16, 0.74], [v === 1 ? -1.3 : 1.2, 6.08, -0.5], FI.stone, 'stone'));
  if (v === 0) out.push({ shape: 'extrude', bone: B, outline: [[-0.5, 0], [0.5, 0], [0.5, 0.5], [0, 1.1], [-0.5, 0.5]], depth: 1.2, pos: [-0.7, 3.7, 1.0], color: c, mat: 'stone', smooth: 0 }, box([0.4, 0.44, 0.04], [-0.7, 4.0, 1.62], 0x2c2c33, 'metal'));
  return out;
}

/** Bell tower / palace turret, 9 m. */
function farTower(v: number): P[] {
  const out: P[] = [
    panel({ w: 2.0, y1: 5.2, seed: v + 2, course: 0.6, bond: 0.9, z: 1.0, color: FI.stoneDark }), box([2.0, 5.2, 2.0], [0, 2.6, 0], FI.stoneDark, 'stone'), coping(2.4, 5.1, 0, 0.26, 2.4, FI.stone),
    ...pair(st([0.36, 1.7, 0.36], [0.86, 6.1, 0.86], 3, { color: FI.stone })), ...pair(st([0.36, 1.7, 0.36], [0.86, 6.1, -0.86], 4, { color: FI.stone })), coping(2.4, 6.9, 0, 0.24, 2.4, FI.stoneLight),
    turn([[1.5, 7.1], [0.9, 8.0], [0.34, 9.4], [0, 10.2]], [0, 0, 0], FI.slate, 'stone', 8, { smooth: 0 }), tine(B, [[0, 10.0, 0], [0, 10.6, 0], [0, 11.2, 0]], 0.08, { sides: 5, color: FI.goldLight, mat: 'metal' }),
    ...sunRelief([0, 4.1, 1.08], 0.44, { rays: 12, ray: 0.34, depth: 0.08, sides: 14 }), lunette(0, 1.6, 2.4, 0.3, 1.09, FI.void, 'metal'), archRing(0, 2.4, 1.06, 0.3, 0.14, 0.12, 7, v, FI.stone),
  ];
  if (v !== 1) out.push(turn([[0.5, 5.7], [0.42, 5.9], [0.3, 6.4], [0, 6.6]], [0, 0, 0], FI.verdi, 'metal', 12));
  return out;
}

/** Seven people in a line along x, all facing the same way. */
function farQueue(v: number): P[] {
  const out: P[] = [st([6.2, 0.16, 1.5], [0, -0.06, 0], v, { color: FI.stoneDark, round: 0.1 })];
  for (let i = 0; i < 7; i++) {
    if (v === 1 && i === 3) continue;
    out.push(...at(citizen((i * 5 + v * 2) % 6).filter((p) => p.shape !== 'torus'), [-2.7 + i * 0.9 + (hash(i + v * 7) - 0.5) * 0.12, 0.02, (hash(i * 3 + v) - 0.5) * 0.2], 90 + (hash(i * 7 + v) - 0.5) * 24));
  }
  return out;
}

/** Shelf canyon: two storeys of registers and a gallery. */
function farShelves(v: number): P[] {
  const out: P[] = [box([4.4, 5.4, 0.9], [0, 2.7, -0.2], FI.woodDark, 'wood')];
  for (let r = 0; r < 8; r++) {
    const y = 0.2 + r * 0.64;
    out.push(box([4.3, 0.07, 0.6], [0, y - 0.03, 0.42], FI.wood, 'wood'));
    for (const x of [-2.05, -0.65, 0.75]) if (hash(v * 7 + r * 3 + x) > 0.14) out.push(...folios(x, x + 1.26, y, 0.42, 0.54, v * 60 + r * 5 + Math.round(x * 3), 0.4).filter((_, i) => i % 5 !== 4));
  }
  for (const x of [-2.16, -0.72, 0.7, 2.16]) out.push(box([0.13, 5.5, 0.72], [x, 2.75, 0.4], FI.woodDark, 'wood'));
  out.push(coping(4.8, 5.36, 0.2, 0.26, 1.3, FI.woodLight, 'wood'), box([4.6, 0.05, 0.03], [0, 5.5, 0.87], FI.goldLight, 'metal'), ...sunRelief([0, 5.98, 0.4], 0.34, { rays: 12, ray: 0.24, depth: 0.07, sides: 14 }));
  return out;
}

function farColumns(v: number): P[] {
  const out: P[] = [st([4.6, 0.4, 1.6], [0, 0.1, 0], v, { color: FI.marble })];
  [-1.7, 0, 1.7].forEach((x, i) => {
    const h = v === 1 && i === 1 ? 2.6 : 5.0;
    out.push(turn([[0.52, 0.3], [0.44, 0.5], [0.38, h * 0.5], [0.34, h]], [x, 0, 0], FI.stone, 'stone', 14, { lobes: 7, lobeDepth: -0.1 }), ...(h > 3 ? [turn([[0.36, h - 0.2], [0.4, h - 0.1], [0.6, h + 0.2], [0, h + 0.2]], [x, 0, 0], FI.goldLight, 'metal', 8)] : []));
  });
  if (v !== 1) out.push(st([4.6, 0.5, 1.2], [0, 5.44, 0], v + 4, { color: FI.stoneLight }), coping(4.8, 5.66, 0, 0.24, 1.4, FI.stone), ...sunRelief([0, 6.4, 0.2], 0.5, { rays: 14, ray: 0.4, depth: 0.1, sides: 16 }));
  return out;
}

/** Rib cage of something as big as a church, half buried. */
function farRibs(v: number): P[] {
  const out: P[] = [];
  for (let i = 0; i < 5; i++) {
    const k = 1 - Math.abs(i - 2) * 0.13;
    const z = -2.4 + i * 1.2;
    if (!(v === 1 && i === 3)) out.push(rib(-1, 1.5 * k, 5.4 * k, 1.5 * k, 0.24 * k, z, { seed: i, lean: 0.3, tip: 0.3, color: i % 2 ? FI.boneMid : FI.bone }));
    out.push(rib(1, 1.5 * k, 5.4 * k * (v === 2 && i === 1 ? 0.6 : 1), 1.5 * k, 0.24 * k, z, { seed: i + 7, lean: 0.3, tip: 0.3, color: i % 2 ? FI.bone : FI.boneMid }));
  }
  return [...out, ...at(bonePile(v + 3, true), [-0.4, 0, 1.2], v * 40, 1.1)];
}
const farMound = (v: number): P[] => [
  { shape: 'sphere', bone: B, r: 1, detail: 1, squash: [2.1, 1.5 + v * 0.3, 1.8], pos: [0, 0, 0], noise: [0.26, 1.2, v + 2], color: FI.boneDark, shade: 0.9, mat: 'bone', smooth: 30 },
  ...Array.from({ length: 9 }, (_, i): P[] => { const a = i * 2.4; const y = 0.3 + hash(i + v) * 1.0; const q = Math.sqrt(Math.max(0.1, 1 - (y / (1.6 + v * 0.3)) ** 2)); return head([Math.cos(a) * 2.0 * q, y, Math.sin(a) * 1.75 * q], 0.54, 90 - (a * 180) / Math.PI, i + v * 20); }).flat(),
  ...[0, 1, 2, 3].map((i) => bone([-1.2 + i * 0.7, 1.2 + hash(i) * 0.3, 0.9 - i * 0.3], [-0.4 + i * 0.7, 1.5 + hash(i + 3) * 0.3, 0.5 - i * 0.3], 0.07, i % 2 === 0)),
  tine(B, [[0.4, 1.0, -0.2], [0.9, 2.6, 0], [0.5, 3.6, 0.3]], 0.16, { sides: 5, color: FI.bone, mat: 'bone' }), tine(B, [[-0.7, 1.0, -0.3], [-1.3, 2.2, -0.2], [-1.0, 3.0, 0.1]], 0.13, { sides: 5, color: FI.boneMid, mat: 'bone' }),
];

/** Palace dome with a broken crown of rays. */
function farDome(v: number): P[] {
  const out: P[] = [turn([[2.3, 0], [2.3, 2.4]], [0, 0, 0], FI.stoneDark, 'stone', 16, { smooth: 0 }), turn([[2.5, 2.3], [2.6, 2.5], [2.4, 2.7]], [0, 0, 0], FI.goldLight, 'metal', 16), turn([[2.3, 2.6], [2.36, 3.2], [2.0, 4.3], [1.2, 5.1], [0.4, 5.4], [0, 5.44]], [0, 0, 0], v ? FI.slate : FI.gold, v ? 'stone' : 'metal', 20, { lobes: 10, lobeDepth: 0.06 }), turn([[0.4, 5.3], [0.36, 6.0], [0.5, 6.1], [0, 6.9]], [0, 0, 0], FI.stoneLight, 'stone', 8)];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; out.push(st([0.34, 2.3, 0.3], [Math.sin(a) * 2.32, 1.2, Math.cos(a) * 2.32], i, { color: FI.stone, rot: [0, (a * 180) / Math.PI, 0] })); }
  return out;
}
/** Broken slab of the last way, drifting in nothing. */
function isle(v: number): P[] {
  const out: P[] = [st([2.6, 0.5, 2.0], [0, 0, 0], v, { color: FI.marble, rot: [4, v * 20, -5] }), { shape: 'cone', bone: B, r: 1.1, h: 1.6, sides: 6, pos: [0, -0.2, 0], rot: [180, 20, 6], color: FI.marbleDark, mat: 'stone', smooth: 0 }];
  if (v === 0) out.push(...at(farColumns(1).slice(1, 2), [1.7, 0.2, 0], 0, 0.7));
  if (v === 1) out.push(...at(citizen(4), [0.2, 0.26, 0.1], 180));
  for (let i = 0; i < 3; i++) out.push(st([0.4, 0.24, 0.34], [1.8 + i * 0.6, 0.1 + i * 0.3, 0.6 - i * 0.5], i + v, { color: FI.marble, rot: [20 * i, 40, 10] }));
  out.push({ shape: 'loft', bone: B, path: [[-1.2, 0.27, 0.3, 0.012], [-0.4, 0.29, -0.1, 0.022], [0.3, 0.27, 0.3, 0.018], [1.1, 0.22, -0.2, 0.01]], sides: 4, subdiv: 0, color: FI.corona, emissive: 0.7 });
  return out;
}
const farLow = (v: number): P[] => [st([1.5, 0.5, 1.0], [0, 0.1, 0], v, { rot: [6, 20 * v, 8], color: FI.stoneDark }), st([0.8, 0.5, 0.7], [1.1, 0.0, 0.5], v + 3, { rot: [16, 60, -8], color: FI.stone }), st([0.5, 0.4, 0.5], [-1.0, 0, 0.6], v + 5, { rot: [16, 30, 14], color: FI.stoneDark }), ...head([0.2, 0.42, 0.7], 0.4, 20, v)];

let done = false;
export function registerTown(): void {
  if (done) return;
  done = true;
  const reg = (id: string, height: number, variants: number, parts: (v: number) => P[]): void => registerPropVisual(id, { variants, castShadow: false, height, parts: (v) => leanParts(parts(v)) });
  reg(FAR.house, 6, 3, farHouse);
  reg(FAR.tower, 11, 2, farTower);
  reg(FAR.queue, 1.8, 3, farQueue);
  reg(FAR.shelves, 6.4, 3, farShelves);
  reg(FAR.columns, 6.8, 2, farColumns);
  reg(FAR.ribs, 5.4, 3, farRibs);
  reg(FAR.mound, 3.4, 3, farMound);
  reg(FAR.dome, 7, 2, farDome);
  reg(FAR.isle, 0.8, 3, isle);
  reg(FAR.low, 0.7, 3, farLow);
}
