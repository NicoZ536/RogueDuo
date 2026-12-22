/** Reachability helpers: brittle floor is a short cut, never the only way; nobody appears at the rim. */
import { Tile, type RoomLayout } from '../../../api';
import type { Point } from '../../../world/grid';
import type { RoomBuilder } from '../../../world/roomgen';
import { cellOf, propRadius, reach, walkMask } from '../../../world/validate';

/** Distance of every cell to the next void cell in cells (up to 9). */
export function rimField(l: RoomLayout): Uint8Array {
  const n = l.w * l.h;
  const f = new Uint8Array(n).fill(9);
  let ring: number[] = [];
  for (let i = 0; i < n; i++) if (l.tiles[i] === Tile.Pit || l.tiles[i] === Tile.Void) {
    f[i] = 0;
    ring.push(i);
  }
  for (let d = 1; d < 9 && ring.length > 0; d++) {
    const next: number[] = [];
    for (const i of ring) {
      const x = i % l.w;
      for (const o of [x > 0 ? i - 1 : -1, x < l.w - 1 ? i + 1 : -1, i - l.w, i + l.w]) if (o >= 0 && o < n && f[o] > d) {
        f[o] = d;
        next.push(o);
      }
    }
    ring = next;
  }
  return f;
}

/** Everything people have to reach stays in reach when all brittle cells have fallen; where not, they become firm. */
export function secureCracks(b: RoomBuilder): void {
  const { l, meta } = b;
  if (!l.tiles.includes(Tile.Cracked)) return;
  const open = meta.gates.flatMap((g) => g.cells).concat(meta.secretWalls.flatMap((s) => s.cells));
  const goals: Point[] = [...meta.exits, ...meta.interactables, ...Object.values(meta.anchors), ...meta.enemySpawns, ...l.spawns];
  const before = reach(l, walkMask(l, open), l.spawns[0]);
  const { w, h } = l;
  const n = w * h;
  /** Cells that are out of reach once everything brittle but `kept` has fallen. */
  const lost = (kept: Set<number>): number[] => {
    const tiles = l.tiles.map((t, i) => (t === Tile.Cracked ? (kept.has(i) ? Tile.Floor : Tile.Pit) : t)) as typeof l.tiles;
    const after = reach({ ...l, tiles }, walkMask({ ...l, tiles }, open), l.spawns[0]);
    const out: number[] = [];
    for (let i = 0; i < n; i++) if (before[i] && !after[i] && tiles[i] !== Tile.Pit) out.push(i);
    return out;
  };
  /** Size of the cut-off pieces that count: ground worth standing on or a goal on it. */
  const matters = (cells: number[]): number => {
    const set = new Set(cells);
    let worst = 0;
    while (set.size > 0) {
      const first = set.values().next().value as number;
      set.delete(first);
      const piece = [first];
      for (let k = 0; k < piece.length; k++) for (const o of [-1, 1, -w, w]) if (set.delete(piece[k] + o)) piece.push(piece[k] + o);
      const goal = goals.some((g) => piece.includes(Math.floor(g.y) * w + Math.floor(g.x)));
      if (goal || piece.length > REMNANT) worst += piece.length;
    }
    return worst;
  };
  const kept = new Set<number>();
  let cut = matters(lost(kept));
  if (cut > 0) {
    const seen = new Set<number>();
    for (let i = 0; i < n && cut > 0; i++) {
      if (l.tiles[i] !== Tile.Cracked || seen.has(i)) continue;
      const group = [i];
      seen.add(i);
      for (let k = 0; k < group.length; k++) for (const o of [-1, 1, -w, w]) {
        const c = group[k] + o;
        if (l.tiles[c] === Tile.Cracked && !seen.has(c)) {
          seen.add(c);
          group.push(c);
        }
      }
      const next = new Set([...kept, ...group]);
      const v = matters(lost(next));
      if (v >= cut) continue;
      cut = v;
      for (const c of group) kept.add(c);
    }
    // two bridges in a row: neither helps alone
    if (cut > 0) for (let i = 0; i < n; i++) if (l.tiles[i] === Tile.Cracked) kept.add(i);
    for (const c of kept) l.tiles[c] = Tile.Floor;
  }
  // scraps that would be left standing alone fall with the rest: nobody is stranded on them
  for (const c of lost(new Set())) if (l.tiles[c] === Tile.Floor || l.tiles[c] === Tile.FloorAlt) {
    if (!goals.some((g) => Math.hypot(g.x - (c % w) - 0.5, g.y - Math.floor(c / w) - 0.5) < 2)) l.tiles[c] = Tile.Cracked;
  }
}
/** Largest piece of ground that may be cut off by falling cracks. */
const REMNANT = 8;

/** Pieces of ground that props may cut off (a corner behind a wall). */
const CORNER = 2;
/** What belongs to a rule of the room is never the piece that goes. */
const NEEDED = new Set(['ab_echo_bell', 'ab_gravity_pylon', 'ab_mirror_slab']);
/** Dressing never seals a way: whatever stands in the neck between two parts of the room is taken away again. */
export function openWays(b: RoomBuilder): void {
  const { l } = b;
  const ground = reach(l, walkMask({ ...l, props: [] }), l.spawns[0]);
  const size = (seen: Uint8Array): number => seen.reduce((n, v) => n + v, 0);
  const masked = walkMask(l);
  const all = ground.reduce((n, v, i) => n + (v && masked[i] ? 1 : 0), 0);
  for (let pass = 0; pass < 6; pass++) {
    const now = size(reach(l, walkMask(l), l.spawns[0]));
    if (all - now <= CORNER) return;
    let best = now + CORNER;
    let worst = -1;
    for (let i = 0; i < l.props.length; i++) {
      const p = l.props[i];
      if (propRadius(p.def) <= 0 || NEEDED.has(p.def) || !ground[cellOf(l, p)]) continue;
      const got = size(reach(l, walkMask({ ...l, props: l.props.filter((_, k) => k !== i) }), l.spawns[0]));
      if (got > best) {
        best = got;
        worst = i;
      }
    }
    if (worst < 0) return; // several pieces block the same neck: the repair pass of the builder finds the way
    l.props.splice(worst, 1);
  }
}

/** Entry points for enemies: as far from the rim as the room allows, spread out, away from the players. */
export function entries(b: RoomBuilder, want: number, bad: readonly { x: number; y: number; r: number }[] = []): void {
  const { l, rng, meta } = b;
  const rim = rimField(l);
  const free = reach(l, walkMask(l), l.spawns[0]);
  const cells: number[] = [];
  for (let i = 0; i < free.length; i++) if (free[i] && b.mask[i] && (l.tiles[i] === Tile.Floor || l.tiles[i] === Tile.FloorAlt)) cells.push(i);
  const pool = rng.shuffle(cells);
  for (const [min, gap, off] of [[4, 3, 9], [3, 2.6, 8.5], [2, 2.4, 8], [2, 1.6, 7], [1, 1.5, 6.6]] as const) {
    for (const i of pool) {
      if (meta.enemySpawns.length >= want) return;
      if (rim[i] < min) continue;
      const x = (i % l.w) + 0.5;
      const y = Math.floor(i / l.w) + 0.5;
      if (Math.hypot(x - l.spawns[0].x - 0.9, y - l.spawns[0].y) < off || meta.exits.some((e) => Math.hypot(e.x - x, e.y - y) < 3)) continue;
      if (meta.enemySpawns.some((e) => Math.hypot(e.x - x, e.y - y) < gap) || bad.some((c) => Math.hypot(c.x - x, c.y - y) < c.r + 0.8)) continue;
      meta.enemySpawns.push({ x, y });
    }
    if (meta.enemySpawns.length >= Math.min(12, want)) return;
  }
}
