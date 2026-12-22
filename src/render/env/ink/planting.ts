/**
 * What grows (or stands) on the wall mass of a room, planted by dart throwing with per-species spacing: a lit
 * fringe, a first row of big silhouettes, darker layers behind. South of walkable ground only low species appear.
 * Region looks configure it with a species table (fw/look.ts is the reference).
 */
import { drainSteps } from '../../core/steps';
import type { Steps } from '../../core/steps';
import type { RoomLayout } from '../../../sim/api';
import { Rand } from '../ground/strokes';
import { propVisuals } from '../props';
import type { ChunkedMesh } from './chunks';
import { Bank } from './terrain';

export interface Species {
  /** Prop visual id. */
  id: string;
  /** Range of the wall field (0.5 = edge of the clearing, 1 = deep) and distance limits. */
  from: number;
  to: number;
  spacing: number;
  /** Candidates per m². */
  density: number;
  scale: [number, number];
  /** Brightness multiplier (depth layers get darker). */
  tint: number;
  /** Hides figures behind it: only planted away from the camera side, gets the see-through window. */
  tall?: boolean;
  /** May grow where the bank must stay low. */
  low?: boolean;
  /** Metres the piece is sunk into the bank (or lifted, when negative). */
  sink?: number;
  /** Thinned out by QualitySettings.envDetail. */
  detail?: boolean;
  /** Clear radius around a tall piece in metres (default 0.6). */
  clear?: number;
  /** Faces the camera side instead of a random direction. */
  faces?: boolean;
  /** Reach beyond the edge of the open ground in metres (default 5). */
  reach?: number;
  /** Counts as overhead (crowns): ignores the spacing to trunks. */
  overhead?: boolean;
  /** Only in the foreground (between the southern end of the open ground and the camera): the dark lower rim of the picture. */
  front?: boolean;
  /** Flattened on the camera side. */
  squash?: number;
  /** Tall pieces: metres of closed wall that must lie north of it, so its crown never leans over walkable ground. */
  veil?: number;
}

/** Plant the wall mass of a room with the look's species. */
export function plantWall(chunks: ChunkedMesh, layout: RoomLayout, list: readonly Species[], detail: number, rise = 1): void {
  drainSteps(plantWallSteps(chunks, layout, list, detail, rise));
}

/** The same in resumable pieces (one plant at a time). */
export function* plantWallSteps(chunks: ChunkedMesh, layout: RoomLayout, list: readonly Species[], detail: number, rise = 1): Steps {
  const rng = new Rand(layout.seed * 131 + 9);
  const bank = new Bank(layout, false, rise);
  const W = layout.w;
  const H = layout.h;
  // what the layout already placed: planting fills in between, it never doubles or crowds
  const tallAt: [number, number, number][] = [];
  const taken: [number, number][] = [];
  for (const p of layout.props) {
    if (/tree|pillar|arch|statue|wall|lantern/.test(p.def)) tallAt.push([p.x, p.y, /giant|arch/.test(p.def) ? 2.0 : 1.0]);
    else taken.push([p.x, p.y]);
  }
  // the ways out stay readable: no trunk, branch or thicket in front of a door
  const doors: { x: number; y: number }[] = [];
  for (const k of Object.keys(layout.tags)) if (/^exit\d/.test(k)) doors.push(layout.tags[k] as { x: number; y: number });
  const PAD = 5;
  for (const sp of list) {
    const placed: [number, number][] = [];
    const n = Math.round((W + PAD * 2) * (H + PAD * 2) * sp.density * (sp.detail ? 0.35 + 0.65 * detail : 1));
    for (let i = 0; i < n; i++) {
      if ((i & 31) === 31) yield;
      const x = rng.r(-PAD, W + PAD);
      const y = rng.r(-PAD, H + PAD);
      const variant = Math.floor(rng.n() * 97);
      const size = rng.r(sp.scale[0], sp.scale[1]);
      const yaw = rng.r(0, 6.283);
      const e = bank.inside(x, y);
      if (e < sp.from || e > sp.to) continue;
      if (sp.front && bank.foreground(x, y) < 0.5) continue;
      const low = bank.lowness(x, y);
      if (low > 0.25 && !sp.low) continue;
      if (!sp.detail && doors.some((d) => (d.x - x) ** 2 + (d.y - y) ** 2 < (sp.tall ? 12 + (sp.clear ?? 0) * 12 : 4.5))) continue;
      if (sp.veil && !closedNorth(bank, x, y, sp.veil * size)) continue;
      if (!sp.tall && taken.some((p) => (p[0] - x) ** 2 + (p[1] - y) ** 2 < 0.36)) continue;
      if (placed.some((p) => (p[0] - x) ** 2 + (p[1] - y) ** 2 < sp.spacing ** 2)) continue;
      const isCanopy = sp.overhead === true;
      if (sp.tall && !isCanopy && tallAt.some((p) => (p[0] - x) ** 2 + (p[1] - y) ** 2 < (p[2] + 0.7) ** 2)) continue;
      // nothing far out: only what the camera can reach from walkable ground
      if (e > 0.995 && nearestOpen(bank, x, y) > (sp.reach ?? 5)) continue;
      placed.push([x, y]);
      if (sp.tall && !isCanopy) tallAt.push([x, y, sp.clear ?? 0.6]);
      const id = sp.id;
      const sv = propVisuals.resolve(id);
      const geo = propVisuals.geometry(id, propVisuals.variantOf(sv, variant));
      if (!geo) continue;
      const squash = low > 0.5 ? (sp.squash ?? 1) : 1;
      const h = bank.height(x, y) - (sp.sink ?? 0) + (isCanopy ? variant * 0.012 : 0);
      chunks.add(geo, x, h, y, sp.faces ? rng.r(-0.5, 0.5) : yaw, size, size * squash, sp.tint, sp.tall === true);
      yield;
    }
  }
}

/** True when nothing walkable lies within `reach` metres north of a point (three lanes, half a metre steps). */
function closedNorth(bank: Bank, x: number, y: number, reach: number): boolean {
  for (let d = 0.5; d <= reach; d += 0.5) for (let o = -1; o <= 1; o++) if (bank.inside(x + o * 1.2, y - d) < 0.5) return false;
  return true;
}

/** Rough distance (m) to open ground, probed in rings. */
function nearestOpen(bank: Bank, x: number, y: number): number {
  for (let r = 1; r <= 7; r++) for (let a = 0; a < 12; a++) if (bank.inside(x + Math.cos(a * 0.5236) * r, y + Math.sin(a * 0.5236) * r) < 0.5) return r;
  return 9;
}
