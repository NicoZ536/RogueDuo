/**
 * Composition rules (client feedback 2026-12-21: "einfach ein Viereck und ohne irgendwas"): fighting rooms have an
 * irregular outline, a landmark, a way around the main path, dense edges with a readable middle, things to smash
 * and something to find. Also: the hub layout for every growth stage.
 */
import { describe, expect, it } from 'vitest';
import '../../../../src/data/content/core';
import '../../../../src/data/content/world';
import { DB, finalizeRegistry } from '../../../../src/data/registry';
import { HUB_BUILDING_IDS, type RoomType } from '../../../../src/shared/ids';
import { Tile, type RoomLayout } from '../../../../src/sim/api';
import { circleBlocked, tileBlocksMove } from '../../../../src/sim/movement';
import '../../../../src/sim/world';
import { FIGHT_BLUEPRINTS, makePlan } from '../../../../src/sim/world/blueprints';
import { edgeField } from '../../../../src/sim/world/dressing';
import { HUB_BUILDINGS, HUB_MAX_H, HUB_MAX_W, buildHubLayout } from '../../../../src/sim/world/hub_layout';
import { generateRoom, roomMeta } from '../../../../src/sim/world/roomgen';
import { cellOf, propRadius, reach, walkMask } from '../../../../src/sim/world/validate';
import { Rng } from '../../../../src/shared/rng';

finalizeRegistry();

const SEEDS = 40;
const REGIONS = DB.regions.all();

function room(region: (typeof REGIONS)[number], theme: string, type: RoomType, s: number): RoomLayout {
  return generateRoom({ scene: region.id, region, roomType: type, seed: (s * 7919 + type.length) >>> 0, roomId: s, exits: 1 + (s % 3), theme });
}
const walk = (l: RoomLayout, i: number): boolean => !tileBlocksMove(l.tiles[i], false);

/** Share of the bounding box of all walkable cells that is walkable. */
function boxFill(l: RoomLayout): number {
  let x0 = l.w;
  let x1 = 0;
  let y0 = l.h;
  let y1 = 0;
  let n = 0;
  for (let i = 0; i < l.tiles.length; i++) {
    if (!walk(l, i)) continue;
    const x = i % l.w;
    const y = (i / l.w) | 0;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
    n++;
  }
  return n / ((x1 - x0 + 1) * (y1 - y0 + 1));
}
/** Number of different first walkable columns over all rows: 1–2 for a rectangle. */
function outlineSteps(l: RoomLayout): number {
  const cols = new Set<number>();
  for (let y = 0; y < l.h; y++) {
    for (let x = 0; x < l.w; x++) {
      if (!walk(l, y * l.w + x)) continue;
      cols.add(x);
      break;
    }
  }
  return cols.size;
}
/** Shortest path (cells) on a walk mask, or null. */
function path(l: RoomLayout, mask: Uint8Array, from: number, to: number): number[] | null {
  const prev = new Int32Array(mask.length).fill(-2);
  const q = [from];
  prev[from] = -1;
  for (let k = 0; k < q.length; k++) {
    const c = q[k];
    if (c === to) {
      const out: number[] = [];
      for (let p = to; p >= 0; p = prev[p]) out.push(p);
      return out;
    }
    for (const o of [-1, 1, -l.w, l.w]) {
      const n = c + o;
      if (n < 0 || n >= mask.length || !mask[n] || prev[n] !== -2) continue;
      prev[n] = c;
      q.push(n);
    }
  }
  return null;
}

describe('fighting rooms', () => {
  for (const region of REGIONS) {
    it(`${region.id}: irregular, with landmark, flank, dense edges, breakables and finds`, () => {
      let rooms = 0;
      let flanked = 0;
      let finds = 0;
      const errs: string[] = [];
      for (const theme of region.themes) {
        // dressing per walkable m² at the edges and in the middle, over all rooms of the theme
        const count = [0, 0];
        const cells = [0, 0];
        for (let s = 1; s <= SEEDS; s++) {
          const type: RoomType = s % 3 === 0 ? 'elite' : 'combat';
          const l = room(region, theme, type, s);
          const meta = roomMeta(l);
          const where = `${theme}/${s}`;
          rooms++;
          if (boxFill(l) > 0.86) errs.push(`${where}: fills ${(boxFill(l) * 100) | 0} % of its bounding box`);
          if (outlineSteps(l) < 5) errs.push(`${where}: straight outline`);
          const lm = l.tags.landmark;
          if (!lm) errs.push(`${where}: no landmark`);
          if (l.props.length > 360) errs.push(`${where}: ${l.props.length} props`);
          const breakable = l.props.filter((p) => DB.props.get(p.def).destructible).length;
          if (breakable < 5) errs.push(`${where}: only ${breakable} breakables`);
          const edge = edgeField(l);
          for (let i = 0; i < edge.length; i++) if (edge[i] > 0) cells[edge[i] <= 2 ? 0 : 1]++;
          for (const p of l.props) {
            const e = edge[Math.floor(p.y) * l.w + Math.floor(p.x)];
            if (e > 0) count[e <= 2 ? 0 : 1]++;
          }
          // a way around: block the middle of the shortest path to a door, the door stays reachable
          const mask = walkMask(l, undefined, true);
          const from = cellOf(l, l.spawns[0]);
          const way = path(l, mask, from, cellOf(l, meta.exits[0]));
          if (!way) errs.push(`${where}: no path`);
          else {
            const mid = way[way.length >> 1];
            const mx = mid % l.w;
            const my = (mid / l.w) | 0;
            for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (mx + x >= 0 && mx + x < l.w && my + y >= 0 && my + y < l.h) mask[(my + y) * l.w + mx + x] = 0;
            if (path(l, mask, from, cellOf(l, meta.exits[0]))) flanked++;
          }
          if (meta.interactables.some((i) => i.tag.startsWith('nook_'))) finds++;
        }
        const ratio = count[0] / cells[0] / (count[1] / cells[1]);
        if (ratio < 1.5) errs.push(`${theme}: edges only ${ratio.toFixed(2)}× as dense as the middle`);
      }
      expect(errs.slice(0, 12)).toEqual([]);
      expect(flanked / rooms).toBeGreaterThan(0.8);
      expect(finds / rooms).toBeGreaterThan(0.5);
    }, 120000);
  }

  it('tall things never stand between the camera and nearby walkable ground', () => {
    const fw = DB.regions.get('fluesterwald');
    const errs: string[] = [];
    for (const theme of fw.themes) {
      for (let s = 1; s <= 30; s++) {
        const l = room(fw, theme, 'combat', s);
        for (const p of l.props) {
          const cx = Math.floor(p.x);
          const cy = Math.floor(p.y);
          if (!p.def.startsWith('fw_tree') || walk(l, cy * l.w + cx)) continue; // rim trees only
          for (let k = 1; k <= 4; k++) if (cy - k >= 0 && walk(l, (cy - k) * l.w + cx)) errs.push(`${theme}/${s}: ${p.def} hides (${cx}, ${cy - k})`);
        }
      }
    }
    expect(errs.slice(0, 8)).toEqual([]);
  });

  it('every blueprint has a heart, a nook and reachable ends for any size and door count', () => {
    for (const id of FIGHT_BLUEPRINTS) {
      for (let s = 1; s <= 40; s++) {
        const rng = new Rng(s * 101);
        const o = { w: rng.int(38, 50), h: rng.int(28, 38), exits: 1 + (s % 3) };
        const plan = makePlan(id, rng, o);
        expect(plan.exits.length, id).toBe(o.exits);
        for (let i = 1; i < plan.exits.length; i++) expect(plan.exits[i].x - plan.exits[i - 1].x, id).toBeGreaterThan(6);
        expect(plan.areas.some((a) => a.role === 'heart'), id).toBe(true);
        expect(plan.areas.some((a) => a.role === 'nook') || id === 'twin', id).toBe(true);
        for (const a of plan.areas) {
          expect(a.x > 1 && a.x < o.w - 1 && a.y > 1 && a.y < o.h - 1, `${id} ${a.role}`).toBe(true);
          expect(a.rx > 2 && a.ry > 1.9, `${id} ${a.role} ${a.rx}×${a.ry}`).toBe(true);
        }
      }
    }
  });

  it('brittle edges never decide whether a room can be crossed', () => {
    const ab = DB.regions.get('abgrund');
    let cracked = 0;
    for (let s = 1; s <= 60; s++) {
      const l = room(ab, 'ab_rand', 'combat', s);
      const meta = roomMeta(l);
      const copy: RoomLayout = { ...l, tiles: l.tiles.slice() };
      for (let i = 0; i < copy.tiles.length; i++) {
        if (copy.tiles[i] !== Tile.Cracked) continue;
        cracked++;
        copy.tiles[i] = Tile.Pit;
      }
      const seen = reach(copy, walkMask(copy, undefined, true), copy.spawns[0]);
      for (const e of meta.exits) expect(seen[cellOf(copy, e)], `seed ${s}`).toBe(1);
    }
    expect(cracked).toBeGreaterThan(60);
  });
});

describe('hub layout', () => {
  const all = (n: number): Record<string, number> => Object.fromEntries(HUB_BUILDING_IDS.map((id) => [id, n]));
  const stages: [string, Record<string, number> | undefined][] = [['none', undefined], ['0', {}], ['mixed', { smith: 3, portal: 1, library: 5 }], ...[1, 2, 3, 4, 5].map((n): [string, Record<string, number>] => [String(n), all(n)])];

  for (const [name, levels] of stages) {
    it(`levels ${name}: every building, NPC and quiet corner is reachable`, () => {
      const l = buildHubLayout(levels);
      expect(l.w).toBeLessThanOrEqual(HUB_MAX_W);
      expect(l.h).toBeLessThanOrEqual(HUB_MAX_H);
      const seen = reach(l, walkMask(l), l.spawns[0]);
      const tags = ['portal', 'memorial', 'overlook', ...HUB_BUILDINGS.flatMap((b) => [b.id, b.npc])];
      for (const t of tags) {
        expect(l.tags[t], t).toBeDefined();
        const at = t === 'memorial' || t === 'overlook' ? { x: l.tags[t].x, y: l.tags[t].y + 0.5 } : l.tags[t];
        expect(seen[cellOf(l, at)], `${t} reachable`).toBe(1);
      }
      for (const s of l.spawns) {
        expect(circleBlocked(l, s.x, s.y, 0.45, false)).toBe(false);
        for (const p of l.props) if (propRadius(p.def) > 0) expect(Math.hypot(p.x - s.x, p.y - s.y)).toBeGreaterThan(propRadius(p.def) * p.scale + 0.45);
      }
      expect(boxFill(l)).toBeLessThan(0.86);
      expect(outlineSteps(l)).toBeGreaterThan(5);
    });
  }

  it('grows with the building levels and is deterministic', () => {
    const lo = buildHubLayout({});
    const hi = buildHubLayout(all(5));
    expect(hi.w * hi.h).toBeGreaterThan(lo.w * lo.h * 1.4);
    const n = (l: RoomLayout, def: string): number => l.props.filter((p) => p.def === def).length;
    expect(n(hi, 'banner')).toBeGreaterThan(n(lo, 'banner') + 6);
    expect(n(lo, 'tent')).toBeGreaterThan(3);
    expect(n(hi, 'tent')).toBe(0);
    expect(hi.lights.length).toBeGreaterThan(lo.lights.length);
    const paved = (l: RoomLayout): number => l.tiles.reduce((a, t) => a + (t === Tile.FloorAlt ? 1 : 0), 0) / l.tiles.length;
    expect(paved(hi)).toBeGreaterThan(paved(lo) * 1.3);
    expect(hi.hubLevels).toEqual(all(5));
    const again = buildHubLayout(all(5));
    expect(Array.from(again.tiles)).toEqual(Array.from(hi.tiles));
    expect(again.props).toEqual(hi.props);
  });
});
