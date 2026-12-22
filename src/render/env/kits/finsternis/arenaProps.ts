/** Set pieces that exist once: the window of the court, the gap in the gate, the faces and chains of the last arena. */
import { FI_PALETTE, mask } from '../../../models/recipes/finsternis/shared';
import { leanParts } from '../../../models/recipes/versunkenes_reich/lean';
import { registerPropVisual } from '../../props';
import { archRing, coping, pilaster } from '../versunkenes_reich/stone';
import { FI } from './palette';
import { B, at, bone, box, hash, head, links, pair, rib, st, sunRelief, turn } from './pieces';
import type { P } from './pieces';

export const SET = { window: 'fia_window', sun: 'fia_window_sun', gap: 'fia_gate_gap', face: 'fia_face', chain: 'fia_chain', none: 'fia_none', stone: 'fia_threshold', rim: 'fia_rim' } as const;

/** Tall window behind the desk: tracery like ribs around an empty circle in which the black sun hangs. 5 m wide, 8 m high. */
function window(): P[] {
  const out: P[] = [
    box([5.0, 7.6, 0.2], [0, 3.8, -0.3], FI.void, 'metal'), ...pair(st([0.5, 6.0, 0.6], [2.5, 3.0, 0], 3, { color: FI.stoneLight })),
    archRing(0, 5.4, -0.2, 2.35, 0.5, 0.5, 17, 5, FI.stoneLight), archRing(0, 5.4, -0.05, 2.2, 0.14, 0.4, 21, 7, FI.goldLight, 0, 180, 'metal'),
    st([5.8, 0.4, 0.9], [0, 1.5, 0.1], 6, { color: FI.stone }), ...[-3.0, 3.0].flatMap((x) => pilaster(x, 0.12, 0, 6.6, 0.3, FI.stone, FI.goldLight)), coping(1.1, 6.7, 0.1, 0.3, 0.8, FI.stoneLight, 'stone', -3.0), coping(1.1, 6.7, 0.1, 0.3, 0.8, FI.stoneLight, 'stone', 3.0),
    { shape: 'torus', bone: B, r: 1.42, tube: 0.13, segs: 28, sides: 5, pos: [0, 5.3, 0.02], rot: [90, 0, 0], color: FI.stoneLight, mat: 'stone' },
  ];
  for (const x of [-1.5, -0.75, 0, 0.75, 1.5]) out.push({ shape: 'loft', bone: B, path: [[x, 1.6, 0, 0.07], [x, 3.4 - Math.abs(x) * 0.2, 0, 0.055], [x * 0.94, 4.2 + Math.abs(x) * 0.42, 0, 0.05]], sides: 5, subdiv: 1, color: FI.stone, mat: 'stone' });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 + 0.26; out.push({ shape: 'loft', bone: B, path: [[Math.cos(a) * 1.5, 5.3 + Math.sin(a) * 1.5, 0, 0.055], [Math.cos(a) * 2.25, 5.3 + Math.sin(a) * 2.25, 0, 0.03]], sides: 4, subdiv: 0, color: FI.stone, mat: 'stone' }); }
  return out;
}
const windowSun = (): P[] => sunRelief([0, 5.3, -0.1], 0.86, { rays: 22, ray: 0.46, rim: 0.07, glow: 0.95, gold: FI.corona, depth: 0.04, sides: 28 }).map((p) => (p.shape === 'extrude' && p.color === FI.corona ? ({ ...p, emissive: 0.6 } as P) : p));

/** Light in the gap of the palace gate. */
const gap = (): P[] => [
  { shape: 'extrude', bone: B, outline: [[-0.34, 0], [0.34, 0], [0.3, 4.6], [0, 6.1], [-0.3, 4.6]], depth: 0.04, color: FI.corona, emissive: 1, smooth: 0 },
  ...pair({ shape: 'extrude', bone: B, outline: [[0.38, 0], [0.62, 0], [0.42, 4.2]], depth: 0.03, color: FI.corona, emissive: 0.7, smooth: 0 } as P),
];

/** Face that Nharos has worn: twice the height of a man, chained to the rim of the disc. */
function face(v: number): P[] {
  const out: P[] = mask(B, [0, 1.7, 0.2], 6.4, [-16, (v - 1) * 4, (hash(v) - 0.5) * 14], { slit: 1.3, color: v % 2 ? FI.boneMid : FI.bone });
  const r = [-0.9, -0.45, 0, 0.45, 0.9];
  r.forEach((x, i) => out.push({ shape: 'loft', bone: B, path: [[x * 0.9, 2.9 - Math.abs(x) * 0.5, 0, 0.12], [x * 1.5, 3.9 - Math.abs(x) * 0.7 + hash(v + i) * 0.3, -0.3, 0.09], [x * 1.7, 4.5 - Math.abs(x) * 0.9 + hash(v * 3 + i) * 0.4, -0.1, 0.02]], sides: 5, subdiv: 1, color: i % 2 ? FI.boneMid : FI.gold, mat: i % 2 ? 'bone' : 'metal' }));
  out.push({ shape: 'shell', bone: B, r: [1.5, 2.2, 1.1], az: [70, 290], pol: [10, 170], thickness: 0.1, segs: [9, 5], pos: [0, 1.7, 0], color: 0x2c2440, mat: 'cloth' });
  for (const s of [-1, 1]) out.push(...at(links([0, 0, 0], [s * 0.9, 1.6, 1.2], -0.1, 6, 0.2, FI.ironLight), [s * 0.8, 0.5, 0.1]));
  return out;
}

/** One of the seven chains, along +Z from the anchor (z 0, y 1.4) to the wound in the sky above the court. */
const chain = (): P[] => links([0, 1.5, 0], [0, 7.4, 14.5], 0.35, 46, 0.23, FI.ironLight, 0.7, 6);

const threshold = (): P[] => [
  turn([[0.96, -0.1], [0.94, 0.16], [0.8, 0.22], [0.78, 0.5], [0.86, 0.6], [0.8, 0.7], [0, 0.72]], [0, 0, 0], FI.stoneLight, 'stone', 16, { smooth: 24 }),
  { shape: 'torus', bone: B, r: 0.66, tube: 0.03, segs: 22, sides: 4, pos: [0, 0.725, 0], color: FI.goldLight, mat: 'metal' },
  // hand worn into the stone, gold where the skin was
  ...[-0.17, -0.06, 0.05, 0.16].map((x, i): P => ({ shape: 'loft', bone: B, path: [[x * 0.8, 0.73, 0.02, 0.04, 0.012], [x * 1.3, 0.735, -0.3 - (i === 1 || i === 2 ? 0.07 : 0), 0.034, 0.012]], sides: 5, subdiv: 0, color: FI.corona, emissive: 0.8 })),
  { shape: 'loft', bone: B, path: [[0.12, 0.73, 0.16, 0.045, 0.012], [0.34, 0.735, 0.0, 0.036, 0.012]], sides: 5, subdiv: 0, color: FI.corona, emissive: 0.8 },
  { shape: 'sphere', bone: B, r: 0.17, detail: 1, squash: [1, 0.1, 1.05], pos: [0, 0.73, 0.14], color: FI.corona, emissive: 0.8 },
  ...pair(rib(1, 0.92, 1.5, 0.3, 0.08, -0.2, { tip: 0.0556, seed: 3 })), ...head([0.98, 0.16, 0.5], 0.3, 40, 4), bone([-1.1, 0.06, 0.5], [-0.7, 0.08, 0.86], 0.04),
];

/** Torn inner edge of the ring once the disc has fallen, radius 17, seen from inside. */
function rim(): P[] {
  const out: P[] = [];
  const n = 72;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    const at = (r: number, y: number): [number, number, number] => [Math.cos(a) * r, y, Math.sin(a) * r];
    const yaw = -(a * 180) / Math.PI + 90;
    // three broken courses; what looks away from the camera (south side) keeps only its lip
    out.push(box([1.5, 0.34, 0.5], at(17.12, -0.2), FI.stone, 'stone', [0, yaw, 0]));
    if (Math.sin(a) > 0.35) continue;
    out.push(box([1.46, 0.7 + hash(i) * 0.3, 0.44], at(17.3, -0.7), FI.stoneDark, 'stone', [0, yaw, (hash(i + 4) - 0.5) * 5]));
    if (hash(i * 3) < 0.75) out.push(box([1.1 + hash(i) * 0.4, 1.0 + hash(i + 9) * 0.9, 0.4], at(17.5, -1.6), FI.marbleDark, 'stone', [0, yaw, (hash(i + 7) - 0.5) * 14]));
  }
  return out;
}

let done = false;
export function registerArenaProps(): void {
  if (done) return;
  done = true;
  registerPropVisual(SET.window, { parts: () => window(), castShadow: false, height: 8 });
  registerPropVisual(SET.sun, { parts: windowSun, castShadow: false, height: 7 });
  registerPropVisual(SET.gap, { parts: gap, castShadow: false, height: 6 });
  registerPropVisual(SET.face, { variants: 3, palette: FI_PALETTE, parts: (v) => leanParts(face(v)), castShadow: false, height: 4 });
  registerPropVisual(SET.chain, { parts: chain, castShadow: false, height: 12 });
  registerPropVisual(SET.stone, { parts: threshold, castShadow: true, height: 1.5 });
  registerPropVisual(SET.rim, { parts: rim, castShadow: false, height: 0.1 });
  registerPropVisual(SET.none, { hidden: true, parts: [] });
}
