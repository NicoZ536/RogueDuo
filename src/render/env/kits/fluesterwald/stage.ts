/**
 * Staging: what the picture adds to a generated room so that it reads as a place. Works on a copy of the layout and
 * only adds visuals (no collision): ancients that frame the view, living gates at the ways out, root arches over
 * narrow passages, broken rims and rope rails at chasms, reeds and lily pads, wayside finds at the edge of the wood.
 * Deterministic for a layout seed; everything solid-looking stands on the wall mass, never on walkable ground.
 */
import { Tile } from '../../../../sim/api';
import type { PropInst, RoomLayout } from '../../../../sim/api';
import { TileField, isFloor, isMass } from '../../ground/field';
import { Rand } from '../../ground/strokes';
import { ritualDitch } from './ditch';
import { fwTheme } from './look';
import type { FwTheme } from './look';

type XY = { x: number; y: number };
const FRONT = Math.PI / 2;
const d2 = (a: XY, x: number, y: number): number => (a.x - x) ** 2 + (a.y - y) ** 2;

export function stageLayout(src: RoomLayout): RoomLayout {
  const theme = fwTheme(src.theme);
  const rng = new Rand(src.seed * 389 + 77);
  const props: PropInst[] = src.props.slice();
  const add = (def: string, x: number, y: number, rot = FRONT, scale = 1, variant = Math.floor(rng.n() * 97)): void => {
    props.push({ def, x, y, rot, scale, variant, ent: 0 } as PropInst);
  };
  // the sim's lamps are gameplay colours; here they only tint: half as strong, closer to the mood of the room
  const lights = src.lights.map((li) => ({ ...li, color: calm(li.color), intensity: li.intensity * 0.6 }));
  const l: RoomLayout = { ...src, props, lights, tiles: theme === 'grove' ? wayThrough(src) : src.tiles };
  const f: Fields = { l, theme, rng, add, wall: new TileField(src.tiles, src.w, src.h, isMass, 1), at: (x, y) => (x < 0 || y < 0 || x >= src.w || y >= src.h ? Tile.Void : (src.tiles[Math.floor(y) * src.w + Math.floor(x)] as number)), exits: exitsOf(src) };
  // old trees never stand in the light of a door
  for (let i = 0; i < props.length; i++) {
    const p = props[i]!;
    if (/tree|bramble/.test(p.def) && p.scale <= 2.2 && f.exits.some((e) => d2(e, p.x, p.y) < (/giant/.test(p.def) ? 34 : 14))) props[i] = { ...p, def: 'fw_bush', scale: 1 };
  }
  if (theme === 'heart') {
    heartOfTheWood(f);
    ditchBanks(f);
  }
  gates(f);
  chasms(f);
  bridges(f);
  waters(f);
  if (theme === 'roots' || theme === 'grove' || theme === 'heart') arches(f);
  if (theme !== 'temple' && theme !== 'roses') ancients(f);
  finds(f);
  return l;
}

/**
 * The dark grove has no paved trail of its own: old stepping stones lead from the entrance through the middle of the
 * room to every way out (drawing only: a copy of the tiles in which plain floor became paving).
 */
function wayThrough(src: RoomLayout): Uint8Array {
  const { w, h } = src;
  const tiles = new Uint8Array(src.tiles);
  const wall = new TileField(src.tiles, w, h, (t) => !isFloor(t), 2);
  const start = src.spawns[0] ?? { x: w / 2, y: h - 4 };
  const centre = src.tags.center ?? { x: w / 2, y: h / 2 };
  const cell = (p: XY): number => Math.max(0, Math.min(h - 1, Math.floor(p.y))) * w + Math.max(0, Math.min(w - 1, Math.floor(p.x)));
  // cost of the ground: the way keeps clear of walls and water
  const cost = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = src.tiles[y * w + x] as number;
    cost[y * w + x] = !isFloor(t) ? -1 : 1 + wall.at(x + 0.5, y + 0.5) * 14 + (t === Tile.Water ? 6 : 0);
  }
  const distances = (goal: XY): Float32Array => {
    const d = new Float32Array(w * h).fill(1e9);
    d[cell(goal)] = 0;
    // a few sweeps settle a room of this size
    for (let pass = 0, again = true; again && pass < 60; pass++) {
      again = false;
      for (let k = 0; k < w * h; k++) {
        const i = pass % 2 === 0 ? k : w * h - 1 - k;
        const c = cost[i] as number;
        if (c < 0) continue;
        const x = i % w;
        let best = d[i] as number;
        for (const [ox, oy, l] of STEPS) {
          if (x + ox < 0 || x + ox >= w) continue;
          const v = d[i + oy * w + ox];
          if (v !== undefined && v + c * l < best) best = v + c * l;
        }
        if (best < (d[i] as number) - 1e-3) {
          d[i] = best;
          again = true;
        }
      }
    }
    return d;
  };
  const exits = exitsOf(src);
  const field = distances(centre);
  for (const a of [start, ...exits.map((e) => ({ x: e.x, y: e.y + 1 }))]) {
    let i = cell(a);
    for (let n = 0; n < w * h && (field[i] as number) > 0 && (field[i] as number) < 1e8; n++) {
      const x = i % w;
      const y = Math.floor(i / w);
      const wide = 1.35 + 0.45 * Math.sin(n * 0.7 + src.seed);
      for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
        const tx = x + ox;
        const ty = y + oy;
        if (tx < 1 || ty < 1 || tx >= w - 1 || ty >= h - 1 || ox * ox + oy * oy > wide * wide) continue;
        if (tiles[ty * w + tx] === Tile.Floor) tiles[ty * w + tx] = Tile.FloorAlt;
      }
      let next = i;
      for (const [ox, oy] of STEPS) if (x + ox >= 0 && x + ox < w && (field[i + oy * w + ox] ?? 1e9) < (field[next] as number)) next = i + oy * w + ox;
      if (next === i) break;
      i = next;
    }
  }
  return tiles;
}
const STEPS: readonly (readonly [number, number, number])[] = [[-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1], [-1, -1, 1.4], [1, -1, 1.4], [-1, 1, 1.4], [1, 1, 1.4]];

/** A colour pulled a third of the way towards its own grey. */
function calm(c: number): number {
  const ch = [(c >> 16) & 255, (c >> 8) & 255, c & 255] as const;
  const g = ch[0] * 0.3 + ch[1] * 0.55 + ch[2] * 0.15;
  const m = ch.map((x) => Math.round(x + (g - x) * 0.35));
  return ((m[0] as number) << 16) | ((m[1] as number) << 8) | (m[2] as number);
}

interface Fields {
  l: RoomLayout;
  theme: FwTheme;
  rng: Rand;
  wall: TileField;
  at(x: number, y: number): number;
  add(def: string, x: number, y: number, rot?: number, scale?: number, variant?: number): void;
  exits: XY[];
}

function exitsOf(l: RoomLayout): XY[] {
  const out: XY[] = [];
  for (const k of Object.keys(l.tags)) if (/^exit\d/.test(k)) out.push(l.tags[k] as XY);
  return out;
}

/** The tree behind the boss becomes the Herzbaum: real size, its roots reaching around the ritual circle. */
function heartOfTheWood(f: Fields): void {
  const { l } = f;
  let best = -1;
  for (let i = 0; i < l.props.length; i++) if (l.props[i]!.def === 'fw_tree_giant' && l.props[i]!.scale > 2 && (best < 0 || l.props[i]!.scale > l.props[best]!.scale)) best = i;
  if (best < 0) return;
  const p = l.props[best]!;
  l.props[best] = { ...p, def: 'fw_heart_tree', y: p.y - 4.6, scale: 1, rot: FRONT, variant: 0 };
  // roots as thick as trunks run along the rim of the arena
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const x = p.x + s * (5.2 + i * 3.1);
    const y = p.y - 1.2 + i * i * 0.35;
    if (f.wall.at(x, y) > 0.35) f.add('fw_root_bow', x, y, FRONT + s * (0.2 + i * 0.12), 2.4 - i * 0.25);
  }
}

/** Reeds, lilies and stones along the ditch, so the water sits in the ground instead of lying on it. */
function ditchBanks(f: Fields): void {
  const { rng } = f;
  ritualDitch(f.l).forEach((p, i) => {
    if (p.r > 0.75 && i % 4 === 1) f.add('fw_lily', p.x + rng.r(-0.2, 0.2), p.y + rng.r(-0.2, 0.2), rng.r(0, 6.28), rng.r(0.6, 0.85));
    if (i % 2 === 0 && rng.n() < 0.7) f.add(rng.n() < 0.65 ? 'fw_reeds' : 'fw_fern', p.x + rng.r(-0.3, 0.3), p.y - p.r * 1.25 - 0.15, rng.r(0, 6.28), rng.r(0.55, 0.8));
  });
}

function gates(f: Fields): void {
  if (f.theme === 'temple') return;
  for (const e of f.exits) if (f.l.roomType !== 'boss') f.add('fw_gate_living', e.x, e.y - 0.5);
}

/** Broken rock along every edge between ground and chasm: hides the straight tile border. */
function chasms(f: Fields): void {
  const { l } = f;
  const solid = (t: number): boolean => t !== Tile.Pit && t !== Tile.Bridge;
  for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
    if (l.tiles[y * l.w + x] !== Tile.Pit) continue;
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
      if (!solid(f.at(x + dx, y + dy))) continue;
      // model +Z (the drop) points into the pit
      f.add('fw_chasm_lip', x + 0.5 + dx * 0.56, y + 0.5 + dy * 0.56, Math.atan2(-dy, -dx), 1.05);
    }
  }
}

function bridges(f: Fields): void {
  const { l } = f;
  const open = (t: number): boolean => t === Tile.Pit || t === Tile.Water;
  for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
    if (l.tiles[y * l.w + x] !== Tile.Bridge) continue;
    if (open(f.at(x, y - 1))) f.add('fw_bridge_rail', x + 0.5, y + 0.04, FRONT);
    if (open(f.at(x, y + 1))) f.add('fw_bridge_rail', x + 0.5, y + 0.96, -FRONT);
    if (open(f.at(x - 1, y))) f.add('fw_bridge_rail', x + 0.04, y + 0.5, Math.PI);
    if (open(f.at(x + 1, y))) f.add('fw_bridge_rail', x + 0.96, y + 0.5, 0);
  }
}

function waters(f: Fields): void {
  const { l, rng, theme } = f;
  const water = new TileField(l.tiles, l.w, l.h, (t) => t === Tile.Water, 1, 0);
  const lilies: XY[] = [];
  const reed = theme === 'marsh' ? 0.5 : 0.22;
  for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
    const px = x + rng.n();
    const py = y + rng.n();
    const w = water.at(px, py);
    if (w > 0.86 && rng.n() < (theme === 'marsh' ? 0.3 : 0.14) && !lilies.some((p) => d2(p, px, py) < 2.6)) {
      lilies.push({ x: px, y: py });
      f.add('fw_lily', px, py, rng.r(0, 6.28), rng.r(0.9, 1.35));
    }
    // reeds stand where water meets the bank, and in loose groups along the shore
    if (w > 0.12 && w < 0.5 && rng.n() < reed * (f.wall.at(px, py) > 0.12 ? 1 : 0.3)) f.add('fw_reeds', px, py, rng.r(0, 6.28), rng.r(0.7, 1.05));
  }
}

/** Roots that grew over the way: only where the wood stands close on both sides, so their feet are never in the way,
 * and only across the view — seen from the side a bow is just a bent pole. */
function arches(f: Fields): void {
  const { l, rng } = f;
  const spots: { x: number; y: number; gap: number }[] = [];
  for (let y = 3; y < l.h - 3; y++) {
    let start = -1;
    for (let x = 0; x <= l.w; x++) {
      const open = x < l.w && !isMass(f.at(x, y));
      if (open && start < 0) start = x;
      if (!open && start >= 0) {
        const gap = x - start;
        if (gap >= 3 && gap <= 8) spots.push({ x: start + gap / 2, y: y + 0.5, gap });
        start = -1;
      }
    }
  }
  const placed: XY[] = [...f.exits, ...l.spawns];
  const max = f.theme === 'roots' ? 5 : 2;
  for (let i = 0, n = 0; i < 160 && n < max && spots.length > 0; i++) {
    const s = rng.pick(spots);
    if (placed.some((p) => d2(p, s.x, s.y) < 49)) continue;
    placed.push(s);
    n++;
    f.add('fw_root_arch', s.x, s.y, FRONT + rng.r(-0.12, 0.12), Math.max(0.8, (s.gap + 1.5) / 6));
  }
}

/** Two or three really old trees frame the room: beside the entrance, and where the eye goes from there. */
function ancients(f: Fields): void {
  const { l, rng } = f;
  const taken: XY[] = l.props.filter((p) => /giant|arch|statue|heart/.test(p.def));
  taken.push(...f.exits);
  const spawn = l.spawns[0] ?? { x: l.w / 2, y: l.h - 4 };
  const lm = l.tags.landmark ?? l.tags.center ?? { x: l.w / 2, y: l.h / 2 };
  const wants: XY[] = [
    { x: spawn.x - 7, y: spawn.y - 4 },
    { x: spawn.x + 8, y: spawn.y - 5 },
    { x: lm.x + (lm.x < l.w / 2 ? 9 : -9), y: lm.y - 5 },
    { x: lm.x + (lm.x < l.w / 2 ? -7 : 7), y: lm.y - 5 },
  ];
  for (const w of wants) {
    let best: XY | null = null;
    let score = 1e9;
    for (let k = 0; k < 120; k++) {
      const x = w.x + rng.r(-6, 6);
      const y = w.y + rng.r(-5, 5);
      if (x < -2 || x > l.w + 2 || y < -1 || y > l.h) continue;
      const e = f.wall.at(x, y);
      if (e < 0.72) continue;
      // nothing walkable right behind it (north), or the trunk would hide the fight
      let blocks = false;
      for (let n = 1; n <= 8 && !blocks; n++) for (let o = -1; o <= 1; o++) if (isFloor(f.at(x + o, y - n))) blocks = true;
      if (blocks || taken.some((p) => d2(p, x, y) < 34)) continue;
      const s = d2(w, x, y) + (e > 0.97 ? 14 : 0);
      if (s < score) {
        score = s;
        best = { x, y };
      }
    }
    if (!best) continue;
    taken.push(best);
    f.add('fw_tree_giant', best.x, best.y, FRONT + rng.r(-0.35, 0.35), rng.r(1.25, 1.6));
  }
}

/** Small stories at the foot of the bank. */
function finds(f: Fields): void {
  const { l, rng, theme } = f;
  const list = theme === 'temple' ? ['fw_cairn', 'fw_cairn'] : theme === 'roses' ? ['fw_cairn', 'fw_charm'] : theme === 'heart' ? ['fw_charm', 'fw_charm', 'fw_charm', 'fw_charm'] : theme === 'marsh' ? ['fw_charm', 'fw_cart', 'fw_charm'] : theme === 'grove' ? ['fw_charm', 'fw_cairn', 'fw_charm'] : ['fw_cart', 'fw_charm', 'fw_cairn'];
  const taken: XY[] = [...l.props.filter((p) => !/grass|fern|roots|meadow|reeds|lily|chasm|bridge/.test(p.def)), ...f.exits, ...l.spawns];
  for (const id of list) {
    const need = id === 'fw_cart' ? 0.56 : 0.5;
    for (let k = 0; k < 400; k++) {
      const x = rng.r(1, l.w - 1);
      const y = rng.r(1, l.h - 1);
      const e = f.wall.at(x, y);
      if (e < need || e > need + 0.16 || isFloor(f.at(x, y))) continue;
      // open ground in front (south) of it, wood behind
      if (!isFloor(f.at(x, y + 1.6)) || isFloor(f.at(x, y - 1.6))) continue;
      if (taken.some((p) => d2(p, x, y) < 3.4)) continue;
      taken.push({ x, y });
      f.add(id, x, y + 0.15, FRONT + rng.r(-0.5, 0.5), id === 'fw_charm' ? 1.15 : 1);
      break;
    }
  }
}
