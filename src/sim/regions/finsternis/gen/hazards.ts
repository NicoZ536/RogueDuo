/** Which dangers a fighting room gets (E-F, "Gefahren je Kampfraum") and where they lie. */
import { Tile } from '../../../api';
import { addHazard, addLight, addProp } from '../../../world/grid';
import type { RoomBuilder, RoomRequest } from '../../../world/roomgen';
import { hitsAny, type Circle } from '../../../world/toolkit';
import type { Board } from './board';
import type { FiTheme } from './themes';

export type Danger = 'rows' | 'pulse' | 'fracture' | 'pools' | 'drain';

/** Stage of the region the room belongs to (1–3). */
export function stageOf(req: RoomRequest): number {
  const m = /^fi_exp([1-3])$/.exec(req.expeditionId ?? '');
  if (m) return Number(m[1]);
  const layers = Math.max(1, req.layers ?? 1);
  return req.layer === undefined ? 2 : 1 + Math.min(2, Math.floor((req.layer / layers) * 3));
}
/** One or two kinds of danger, from the second stage on up to three; an elite room always has the pulse. */
export function chooseDangers(b: RoomBuilder, t: FiTheme, stage: number): Set<Danger> {
  const { rng, req } = b;
  const out = new Set<Danger>();
  if (req.roomType === 'elite') out.add('pulse');
  // the first fights of an expedition teach the enemies: only the people who wait are there
  if (req.layer !== undefined && req.layer <= 1 && req.roomType === 'combat') {
    if (t.dangers.rows) out.add('rows');
    return out;
  }
  const n = stage >= 2 ? rng.int(2, 3) : rng.int(1, 2);
  const pool = (Object.keys(t.dangers) as Danger[]).filter((k) => !out.has(k) && (k !== 'drain' || stage >= 2 || t.id !== 'fi_auren_gassen') && (k !== 'fracture' || stage >= 3 || t.id !== 'fi_knochenfeld'));
  while (out.size < n && pool.length > 0) {
    const k = rng.weighted(pool, (q) => t.dangers[q] ?? 0);
    if (!k) break;
    pool.splice(pool.indexOf(k), 1);
    out.add(k);
  }
  return out;
}

const ROOMWIDE = (b: RoomBuilder, def: string): void => void addHazard(b.l, def, 'rect', b.l.w / 2, b.l.h / 2, 0, { h: 0 });
export function pulse(b: RoomBuilder): void {
  ROOMWIDE(b, 'hz_eclipse_pulse');
}
export function fracture(b: RoomBuilder): void {
  ROOMWIDE(b, 'hz_seal_fracture');
}

/** Round danger at a noted place or, if that is taken, near it. */
function spots(b: RoomBuilder, notes: readonly { x: number; y: number }[], count: number, r: number, gap: number, taken: Circle[]): { x: number; y: number }[] {
  const { l, rng } = b;
  const out: { x: number; y: number }[] = [];
  const good = (x: number, y: number): boolean => {
    for (let a = 0; a < 8; a++) {
      const cx = Math.floor(x + Math.cos(a * 0.785) * r * 0.7);
      const cy = Math.floor(y + Math.sin(a * 0.785) * r * 0.7);
      const t = l.tiles[cy * l.w + cx];
      if (t !== Tile.Floor && t !== Tile.FloorAlt) return false;
    }
    for (const s of l.spawns) if (Math.hypot(s.x - x, s.y - y) < r + 4.5) return false;
    for (const e of b.meta.exits) if (Math.hypot(e.x - x, e.y - y) < r + 2) return false;
    for (const it of b.meta.interactables) if (Math.hypot(it.x - x, it.y - y) < r + 1.2) return false;
    return !hitsAny(taken, x, y, r + gap);
  };
  const order = rng.shuffle(notes.slice());
  for (let i = 0; i < order.length && out.length < count; i++) {
    for (let t = 0; t < 10; t++) {
      const x = order[i].x + (t === 0 ? 0 : rng.range(-3, 3));
      const y = order[i].y + (t === 0 ? 0 : rng.range(-3, 3));
      if (!good(x, y)) continue;
      out.push({ x, y });
      taken.push({ x, y, r });
      break;
    }
  }
  return out;
}
/** Pools of corruption keep 5 m between their rims; growths stand at two of them. */
export function pools(b: RoomBuilder, board: Board, count: number, taken: Circle[]): number {
  const list = spots(b, board.n.pools, count, 2.5, 5, taken);
  for (const p of list) {
    addHazard(b.l, 'hz_corruption_pool', 'circle', p.x, p.y, 2.5);
    addLight(b.l, p.x, p.y, 0x9a6be0, 0.5, 4, 0.5, 0.2);
  }
  let n = 0;
  for (const p of list) {
    if (n >= 3) break;
    for (let t = 0; t < 12; t++) {
      const a = b.rng.range(0, 6.28);
      const x = p.x + Math.cos(a) * 3.4;
      const y = p.y + Math.sin(a) * 3.4;
      const i = Math.floor(y) * b.l.w + Math.floor(x);
      if (!b.mask[i] || b.l.tiles[i] === Tile.Bridge || hitsAny(b.keepOut, x, y, 0.8)) continue;
      addProp(b.l, 'fi_void_growth', x, y, { rot: a, variant: b.rng.int(0, 255) });
      b.keepOut.push({ x, y, r: 1.7 });
      n++;
      break;
    }
  }
  return list.length;
}
export function drains(b: RoomBuilder, board: Board, count: number, taken: Circle[]): number {
  const list = spots(b, board.n.drains, count, 3.2, 1.5, taken);
  for (const p of list) addHazard(b.l, 'hz_soul_drain', 'circle', p.x, p.y, 4);
  return list.length;
}
