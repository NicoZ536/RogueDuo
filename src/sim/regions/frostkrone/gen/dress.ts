/** Placement passes of the region: fixtures of the drawing, bowls of fire, people at the edges, banners, smashables. */
import { Tile } from '../../../api';
import { addLight, addProp } from '../../../world/grid';
import type { RoomBuilder } from '../../../world/roomgen';
import { hitsAny, isWalkable, type Circle } from '../../../world/toolkit';
import { cellOf, propRadius, reach, walkMask } from '../../../world/validate';
import type { FkSite } from './site';

const HALF = Math.PI / 2;
const FIRE = 0xff9a4a;

function nearUse(b: RoomBuilder, x: number, y: number, r: number): boolean {
  for (const it of b.meta.interactables) if (Math.hypot(it.x - x, it.y - y) < r + 1.1) return true;
  for (const e of b.meta.exits) if (Math.hypot(e.x - x, e.y - y) < r + 1.8) return true;
  for (const s of b.l.spawns) if (Math.hypot(s.x - x, s.y - y) < r + 1.2) return true;
  return false;
}
/** What may stand in a wall or over a drop because it belongs there. */
const BUILT_IN = new Set(['fk_steel_gate', 'fk_banner_hochfirn', 'fk_statue_king', 'fk_sarcophagus', 'fk_ice_pillar', 'fk_ice_coffin', 'fk_ice_bridge', 'fk_ice_wall']);

/** Props that belong to the drawing: placed where it says, dropped if they would block something people use. */
export function placeFixtures(b: RoomBuilder, s: FkSite): void {
  const { l, rng } = b;
  const own: Circle[] = [];
  const put = (def: string, x: number, y: number, rot: number, scale: number): void => {
    const r = propRadius(def) * scale;
    if (x < 1.5 || y < 1.5 || x > l.w - 1.5 || y > l.h - 1.5) return;
    const i = cellOf(l, { x, y });
    if (b.protect[i] || (!isWalkable(l, Math.floor(x), Math.floor(y)) && !BUILT_IN.has(def))) return;
    if (r > 0 && (nearUse(b, x, y, r) || (def !== 'fk_ice_wall' && hitsAny(own, x, y, r + 0.05)))) return;
    addProp(l, def, x, y, { rot, scale, variant: rng.int(0, 255) });
    if (r > 0) {
      own.push({ x, y, r });
      b.keepOut.push({ x, y, r: r + 0.9 });
    }
  };
  for (const f of s.c.fixtures) put(f.def, f.x, f.y, f.rot ?? rng.range(0, 6.28), f.scale ?? 1);
  for (const p of s.c.columns) put(rng.chance(0.3) ? 'fk_ice_pillar_cracked' : 'fk_ice_pillar', p.x, p.y, rng.range(0, 6.28), 1);
}

/**
 * Bowls of fire. In rooms where somebody can put them out or light them they are interactables (tags `brazierN`, out:
 * `brazierNx`; spawned by the region script), everywhere else they are part of the scenery.
 */
export function placeFires(b: RoomBuilder, s: FkSite, live: boolean, max: number): void {
  const { l, rng } = b;
  // never in an alcove nobody knows about yet
  const seen = reach(l, walkMask(l, b.meta.gates.flatMap((g) => g.cells), true), l.spawns[0]);
  let n = 0;
  for (const f of s.fires) {
    if (n >= max) break;
    let p: { x: number; y: number } | null = null;
    // the drawing means a place, not a coordinate: the nearest free firm spot
    for (let r = 0; r <= 3 && !p; r += 0.5) {
      for (let k = 0; k < (r === 0 ? 1 : 10) && !p; k++) {
        const x = f.x + Math.cos((k / 10) * 6.283) * r;
        const y = f.y + Math.sin((k / 10) * 6.283) * r;
        const t = l.tiles[cellOf(l, { x, y })];
        if ((t !== Tile.Floor && t !== Tile.FloorAlt) || !b.mask[cellOf(l, { x, y })] || !seen[cellOf(l, { x, y })] || nearUse(b, x, y, 1) || hitsAny(b.keepOut, x, y, 0.3)) continue;
        p = { x, y };
      }
    }
    if (!p) continue;
    n++;
    if (live) b.meta.anchors[`brazier${n}${f.lit ? '' : 'x'}`] = p;
    else addProp(l, 'fk_brazier', p.x, p.y, { rot: rng.range(0, 6.28), variant: f.lit ? 1 : 0 });
    if (f.lit) addLight(l, p.x, p.y, FIRE, 1.2, 8, 1.6, 0.25);
    b.keepOut.push({ x: p.x, y: p.y, r: 2.1 });
  }
}

/** Frozen people along the walls, singly or in pairs, always looking into the room. */
export function people(b: RoomBuilder, count: number): void {
  const { l, rng } = b;
  let n = 0;
  for (let t = 0; t < count * 40 && n < count; t++) {
    const x = rng.int(3, l.w - 4);
    const y = rng.int(3, l.h - 5);
    const side = rng.int(0, 2);
    const [bx, by, face] = side === 0 ? [0, -1, HALF] : side === 1 ? [-1, 0, 0] : [1, 0, Math.PI];
    if (!isWalkable(l, x, y) || l.tiles[y * l.w + x] === Tile.Bridge || l.tiles[(y + by) * l.w + x + bx] !== Tile.Wall) continue;
    if (nearUse(b, x + 0.5, y + 0.5, 0.6) || hitsAny(b.keepOut, x + 0.5, y + 0.5, 0.3)) continue;
    addProp(l, 'fk_frozen_figure', x + 0.5 + bx * 0.1, y + 0.5 + by * 0.1, { rot: face + rng.range(-0.2, 0.2), scale: rng.range(0.94, 1.06), variant: rng.int(0, 255) });
    b.keepOut.push({ x: x + 0.5, y: y + 0.5, r: 2 });
    n++;
  }
}

export function banners(b: RoomBuilder, count: number): void {
  const { l, rng } = b;
  const taken: Circle[] = [];
  for (let t = 0; t < count * 30 && taken.length < count; t++) {
    const x = rng.int(3, l.w - 4);
    const y = rng.int(2, l.h - 5);
    if (!isWalkable(l, x, y) || l.tiles[(y - 1) * l.w + x] !== Tile.Wall || hitsAny(taken, x, y, 4) || nearUse(b, x + 0.5, y, 0.4)) continue;
    addProp(l, 'fk_banner_hochfirn', x + 0.5, y + 0.15, { rot: HALF, variant: rng.int(0, 255) });
    taken.push({ x, y, r: 0.5 });
  }
}

/** Groups of smashable things in corners and along edges. */
export function smashables(b: RoomBuilder, edge: Uint8Array, defs: readonly string[], groups: number): void {
  const { l, rng } = b;
  let placed = 0;
  for (let t = 0; t < groups * 90 && placed < groups; t++) {
    const x = rng.range(2, l.w - 2);
    const y = rng.range(2, l.h - 2);
    const i = Math.floor(y) * l.w + Math.floor(x);
    if (!b.mask[i] || edge[i] < 1 || edge[i] > 2 || l.tiles[i] === Tile.Bridge || l.tiles[i] === Tile.Cracked || hitsAny(b.keepOut, x, y, 0.4)) continue;
    const n = rng.int(2, 3);
    for (let k = 0; k < n; k++) {
      const px = x + (k === 0 ? 0 : rng.range(-1.1, 1.1));
      const py = y + (k === 0 ? 0 : rng.range(-0.9, 0.9));
      const tile = l.tiles[Math.floor(py) * l.w + Math.floor(px)];
      if (!isWalkable(l, Math.floor(px), Math.floor(py)) || tile === Tile.Bridge || tile === Tile.Cracked) continue;
      addProp(l, k === 0 ? rng.pick(defs) : 'urn', px, py, { rot: rng.range(0, 6.28), scale: rng.range(0.9, 1.1), variant: rng.int(0, 255) });
    }
    b.keepOut.push({ x, y, r: 2.2 });
    placed++;
  }
}
