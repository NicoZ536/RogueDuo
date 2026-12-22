/**
 * Harness: the hand-composed Flüsterwald showcase room ("Lichtung des Sonnentors"). Organic outline from connected
 * sub-areas instead of a rectangle:
 *
 *   plaza (centre)      the paved eclipse court, open fighting space
 *   processional (N)    paved way between columns up to the gate
 *   black mirror (W)    shallow pond that catches the eclipse
 *   camp glade (SW)     fire, crates, fallen giant — reached around the pond on two routes
 *   thicket nook (E)    narrow choke point into a hidden pocket with a chest
 *   shrine pocket (NW)  behind the giant tree
 */
import { Rng } from '../../shared/rng';
import { Tile } from '../../sim/api';
import type { RoomLayout } from '../../sim/api';

const W = 46;
const H = 30;

export function buildShowcaseLayout(theme = 'lichtung', seed = 21): RoomLayout {
  const rng = new Rng(seed);
  const tiles = new Uint8Array(W * H).fill(Tile.Wall);
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= W || y >= H ? Tile.Wall : (tiles[y * W + x] as number));
  const set = (x: number, y: number, t: number): void => {
    if (x > 1 && y > 1 && x < W - 2 && y < H - 2) tiles[y * W + x] = t;
  };
  const wob = Array.from({ length: 16 }, () => rng.range(-1, 1));
  const ragged = (a: number, k: number): number => 1 + 0.1 * Math.sin(a * 3 + (wob[k & 15] as number) * 6) + 0.07 * Math.sin(a * 5 + (wob[(k + 7) & 15] as number) * 6);
  const blob = (cx: number, cy: number, rx: number, ry: number, k: number, t: number = Tile.Floor): void => {
    for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++)
      for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (Math.hypot(dx, dy) < ragged(Math.atan2(dy, dx), k)) set(x, y, t);
      }
  };
  const way = (pts: [number, number][], r: number, t: number): void => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i] as [number, number];
      const [bx, by] = pts[i + 1] as [number, number];
      const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 3);
      for (let s = 0; s <= n; s++) {
        const px = ax + ((bx - ax) * s) / n;
        const py = ay + ((by - ay) * s) / n;
        for (let y = Math.floor(py - r); y <= py + r; y++) for (let x = Math.floor(px - r); x <= px + r; x++) if (Math.hypot(x + 0.5 - px, y + 0.5 - py) <= r) set(x, y, t);
      }
    }
  };
  // ── walkable outline ────────────────────────────────────────────────────────────────────────────────────
  blob(23.6, 13.8, 7.2, 5.6, 1);
  blob(15.6, 12.2, 5.6, 4.4, 2);
  blob(9.6, 17.4, 5.2, 4.2, 3);
  way([[14, 17], [19, 18]], 2.2, Tile.Floor); // southern route past the pond
  way([[23, 9], [22.4, 4]], 3.0, Tile.Floor);
  blob(22.3, 4.6, 3.8, 2.2, 4);
  blob(8.8, 8.2, 2.9, 2.5, 5);
  way([[9.6, 9], [12, 12]], 1.6, Tile.Floor);
  way([[30, 16], [34, 18]], 1.7, Tile.Floor); // choke point
  blob(36.4, 19.0, 3.6, 3.0, 6);
  way([[29, 10], [32, 7.6]], 1.5, Tile.Floor); // small eastern look-out
  blob(33.4, 7.6, 2.4, 1.9, 7);
  // ── water, paving ───────────────────────────────────────────────────────────────────────────────────────
  blob(15.9, 11.9, 3.0, 2.15, 9, Tile.Water);
  way([[23.6, 13.8], [22.9, 9.6], [22.3, 5]], 1.35, Tile.FloorAlt);
  way([[23.6, 14.2], [19.6, 16.6], [14.4, 16.9], [9.8, 17.2]], 0.95, Tile.FloorAlt);
  way([[23.6, 14], [28.4, 15.2], [32.4, 17.2], [35.6, 18.8]], 0.8, Tile.FloorAlt);
  // close single-tile holes / spikes left by the shapes
  for (let y = 2; y < H - 2; y++)
    for (let x = 2; x < W - 2; x++) {
      const n = [at(x + 1, y), at(x - 1, y), at(x, y + 1), at(x, y - 1)].filter((t) => t === Tile.Wall).length;
      if (at(x, y) !== Tile.Wall && n >= 3) tiles[y * W + x] = Tile.Wall;
    }

  const props: RoomLayout['props'] = [];
  const prop = (def: string, x: number, y: number, scale = 1, rotDeg = rng.range(0, 360), variant = rng.int(0, 255)): void => {
    props.push({ def, x, y, rot: (rotDeg * Math.PI) / 180, scale, variant, ent: 0 });
  };
  // ── landmarks ───────────────────────────────────────────────────────────────────────────────────────────
  prop('fw_tree_giant', 12.9, 8.0, 1.25, 30, 0);
  prop('fw_tree_giant', 30.6, 11.4, 1.0, 200, 1);
  prop('fw_ruin_arch', 22.3, 5.9, 1.15, 90);
  prop('fw_ruin_pillar', 19.9, 8.8, 1.05, 0);
  prop('fw_ruin_pillar', 25.7, 8.6, 1.05, 0);
  prop('fw_ruin_pillar_broken', 19.4, 6.4, 1, 20, 1);
  prop('fw_ruin_pillar_broken', 27.0, 10.9, 1.05, 120, 2);
  prop('fw_statue', 18.6, 9.7, 1.0, 74);
  prop('fw_ruin_wall', 29.2, 18.4, 1, 24, 1);
  prop('fw_ruin_wall', 17.0, 19.4, 1, 168, 0);
  prop('fw_ruin_pillar_broken', 28.6, 16.9, 0.95, 40, 0);
  prop('fw_tree_dead', 33.8, 7.0, 1.0, 40);
  // ── camp ────────────────────────────────────────────────────────────────────────────────────────────────
  prop('campfire', 9.6, 17.2);
  prop('fw_log', 8.0, 18.4, 1.1, 30);
  prop('fw_lantern', 13.4, 15.4, 1, 60);
  prop('banner', 7.0, 15.8, 1, 60);
  prop('fw_stump', 11.0, 19.4, 1);
  // ── way markers ─────────────────────────────────────────────────────────────────────────────────────────
  prop('fw_lantern', 26.9, 17.9, 1, 230);
  prop('fw_lantern', 34.4, 16.6, 1, 120);
  prop('bones', 27.6, 12.5, 1, 40);
  prop('bones', 36.8, 20.6, 1, 200);
  // ── flora in groups: at the feet of trees, ruins and along the water, never on the paving ───────────────
  const group = (cx: number, cy: number, r: number, list: [string, number, number, number][]): void => {
    for (const [def, n, s0, s1] of list) for (let i = 0; i < n; i++) {
      const a = rng.range(0, 6.283);
      const d = Math.sqrt(rng.next()) * r;
      prop(def, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, rng.range(s0, s1));
    }
  };
  group(12.2, 9.8, 1.7, [['fw_glowshroom', 3, 1.0, 1.7], ['fw_fern', 4, 0.8, 1.3]]);
  group(12.6, 13.4, 1.3, [['fw_glowflower', 4, 0.8, 1.2], ['fw_fern', 3, 0.8, 1.1]]);
  group(18.4, 14.3, 0.8, [['fw_glowflower', 2, 0.8, 1.1], ['fw_fern', 2, 0.7, 1.0]]);
  group(16.2, 9.2, 1.0, [['fw_fern', 3, 0.8, 1.2], ['fw_rock_mossy', 1, 0.8, 1.0]]);
  group(30.4, 13.2, 1.2, [['fw_glowshroom', 3, 1.0, 1.6], ['fw_fern', 3, 0.8, 1.2]]);
  group(29.4, 9.8, 0.9, [['fw_fern', 2, 0.9, 1.2], ['fw_roots', 2, 1.0, 1.3]]);
  group(18.0, 7.6, 0.9, [['fw_fern', 3, 0.9, 1.2], ['fw_glowflower', 1, 0.8, 1.0]]);
  group(27.4, 7.8, 0.9, [['fw_fern', 3, 0.9, 1.2], ['fw_bush', 1, 0.8, 1.0]]);
  group(24.6, 19.2, 1.4, [['fw_fern', 4, 0.8, 1.2], ['fw_rock_mossy', 1, 0.8, 1.0], ['fw_bush', 1, 0.8, 1]]);
  group(37.6, 17.6, 1.2, [['fw_glowshroom', 3, 1.0, 1.8], ['fw_bush', 1, 0.8, 1]]);
  group(7.6, 8.0, 1.4, [['fw_glowflower', 4, 0.8, 1.2], ['fw_fern', 2, 0.8, 1.1]]);
  group(6.4, 17.6, 1.0, [['fw_fern', 2, 0.9, 1.2], ['fw_rock_mossy', 1, 0.9, 1.1]]);
  group(33.0, 8.4, 1.4, [['fw_glowflower', 3, 0.8, 1.1], ['fw_rock', 1, 0.8, 1.0]]);
  prop('fw_bramble', 31.4, 18.6, 1.1);
  prop('fw_roots', 14.6, 9.0, 1.3);
  const keep = props.filter((p) => {
    const t = at(Math.floor(p.x), Math.floor(p.y));
    if (/tree_giant|arch|pillar|wall|statue|lantern/.test(p.def)) return true;
    if (t === Tile.Wall || t === Tile.Water) return false;
    return !(t === Tile.FloorAlt && /fern|flower|shroom|rock|bush|roots/.test(p.def));
  });
  return {
    roomId: 1,
    scene: 'fluesterwald',
    roomType: 'start',
    theme,
    seed,
    w: W,
    h: H,
    tiles,
    props: keep,
    hazards: [],
    lights: [],
    spawns: [{ x: 21.5, y: 15 }, { x: 24, y: 15.6 }],
    weather: 'none',
    darkness: /hain/.test(theme) ? 1 : 0,
    tags: { center: { x: 23.6, y: 13.8 } },
  };
}
