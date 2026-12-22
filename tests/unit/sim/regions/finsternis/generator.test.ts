/**
 * Room generator of the Finsternis: validity over many seeds for every theme, room type, staging and arena, the
 * composition rules, theme choice, the dangers of docs/regions/finsternis.md (E-F01 … E-F09).
 */
import { describe, expect, it } from 'vitest';
import '../../../../../src/data/content/core';
import '../../../../../src/data/content/world';
import '../../../../../src/data/content/enemies';
import { DB, finalizeRegistry } from '../../../../../src/data/registry';
import { FI_THEMES_BY_STAGE } from '../../../../../src/data/content/world/finsternis/region';
import type { RoomType } from '../../../../../src/shared/ids';
import { Tile, type RoomLayout } from '../../../../../src/sim/api';
import { tileBlocksMove } from '../../../../../src/sim/movement';
import '../../../../../src/sim/world';
import '../../../../../src/sim/regions/finsternis';
import { doorField } from '../../../../../src/sim/regions/finsternis/gen/dress';
import { edgeField } from '../../../../../src/sim/world/dressing';
import { generateRoom, roomMeta, type RoomRequest } from '../../../../../src/sim/world/roomgen';
import { cellOf, isBreakable, propRadius, reach, validateRoom, walkMask } from '../../../../../src/sim/world/validate';

finalizeRegistry();
const FI = DB.regions.get('finsternis');
const make = (o: Partial<RoomRequest> & { roomType: RoomType; seed: number }): RoomLayout => generateRoom({ scene: FI.id, region: FI, roomId: o.seed & 63, exits: 1 + (o.seed % 3), ...o });
const walk = (l: RoomLayout, i: number): boolean => !tileBlocksMove(l.tiles[i], false);
const TYPES: RoomType[] = ['start', 'combat', 'elite', 'treasure', 'merchant', 'event', 'shrine', 'secret', 'challenge', 'rest', 'puzzle', 'story'];
const STORY = ['city_square', 'court_hall', 'ritual_court', 'vision', 'threshold', 'threshold_open'];
const EVENT = ['queue_city', 'bakery', 'sundial', 'court_hall', 'lantern_shop', 'fountain_black', 'unknown'];
const has = (l: RoomLayout, def: string): boolean => l.hazards.some((h) => h.def === def);
const lanterns = (l: RoomLayout): { x: number; y: number }[] => Object.keys(l.tags).filter((k) => /^lantern\d+$/.test(k)).map((k) => l.tags[k]);

function check(l: RoomLayout, where: string, errs: string[]): void {
  const meta = roomMeta(l);
  for (const e of validateRoom(l, meta)) errs.push(`${where}: ${e}`);
  for (const w of meta.warnings) if (!w.startsWith('repair')) errs.push(`${where}: ${w}`);
  for (const t of l.tiles) if (t === Tile.Lava || t === Tile.Ice || t === Tile.Sand) errs.push(`${where}: foreign tile ${t}`);
  for (const p of l.props) if (!DB.props.find(p.def)) errs.push(`${where}: unknown prop ${p.def}`);
  if (l.props.some((p) => p.def === 'fi_lantern_post')) errs.push(`${where}: lantern as a prop`);
  if (l.lights.length > 40) errs.push(`${where}: ${l.lights.length} lights`);
  if (l.hazards.length > 0 && ['start', 'rest', 'merchant', 'shrine', 'secret'].includes(l.roomType) && l.hazards.some((h) => h.def !== 'hz_hollow_queue')) errs.push(`${where}: danger in a calm room`);
  const mask = reach(l, walkMask(l, undefined, true), l.spawns[0]);
  // somebody can stand beside it and hold the flame
  for (const p of lanterns(l)) {
    let near = 0;
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) near += mask[cellOf(l, { x: p.x + x, y: p.y + y })];
    if (near < 3) errs.push(`${where}: lantern out of reach`);
  }
}

describe('validity', () => {
  for (const theme of FI.themes) {
    it(`${theme}: every room type is valid for many seeds`, () => {
      const errs: string[] = [];
      for (const roomType of TYPES) {
        const n = roomType === 'combat' || roomType === 'elite' ? 80 : 24;
        for (let s = 1; s <= n; s++) {
          const staging = roomType === 'story' ? STORY[s % STORY.length] : roomType === 'event' ? EVENT[s % EVENT.length] : undefined;
          const variant = roomType === 'story' && s % 2 === 0 ? 'npc' : roomType === 'puzzle' ? [undefined, undefined, 'barrier', 'crystals'][s % 4] : undefined;
          const seed = s * 7919 + roomType.length;
          const l = make({ roomType, seed, theme, staging, variant, secretExit: s % 5 === 0 });
          check(l, `${roomType}/${staging ?? ''}/${s}`, errs);
          const m = roomMeta(l);
          expect(l.theme).toBe(theme);
          if (m.exits.length !== 1 + (seed % 3)) errs.push(`${roomType}/${s}: ${m.exits.length} exits`);
          if ((roomType === 'combat' || roomType === 'elite') && m.enemySpawns.length < 8) errs.push(`${roomType}/${s}: ${m.enemySpawns.length} entry points`);
        }
      }
      expect(errs.slice(0, 16)).toEqual([]);
    }, 120000);
  }

  it('the arenas are valid and carry every tag the fights and the cutscenes need', () => {
    const errs: string[] = [];
    const cam = ['boss', 'center', 'exit', 'exit0', 'seal', 'npc', 'p1', 'p2'];
    const need: Record<string, string[]> = {
      arena_seelenrichter: [...cam, 'plate1', 'plate2', 'lantern1', 'lantern2'],
      arena_knochenkoloss: [...cam, 'half1', 'half2', 'lantern1', 'lantern2', 'lantern3', 'lantern4'],
      arena_nharos: [...cam, 'rune1', 'rune2', ...[1, 2, 3, 4, 5, 6, 7].map((i) => `anchor${i}`)],
    };
    for (const [arena, tags] of Object.entries(need)) {
      for (let s = 1; s <= 12; s++) {
        const l = make({ roomType: arena === 'arena_nharos' ? 'boss' : 'miniboss', seed: s, arena });
        check(l, `${arena}/${s}`, errs);
        for (const t of tags) if (!l.tags[t]) errs.push(`${arena}: no tag ${t}`);
        const seen = reach(l, walkMask(l), l.spawns[0]);
        for (const t of tags) if (!t.startsWith('anchor') && l.tags[t] && !seen[cellOf(l, l.tags[t])]) errs.push(`${arena}/${s}: ${t} cut off`);
        expect(roomMeta(l).exits.length).toBe(1);
        if (arena === 'arena_knochenkoloss') expect(l.props.filter((p) => p.def === 'fi_bone_pile' && walk(l, cellOf(l, p))).length).toBeGreaterThanOrEqual(8);
        if (arena === 'arena_nharos') expect(l.props.filter((p) => p.def === 'fi_chain_anchor').length).toBe(7);
      }
    }
    expect(errs.slice(0, 12)).toEqual([]);
  });

  it('is deterministic', () => {
    for (const roomType of TYPES) {
      const a = make({ roomType, seed: 4711 });
      const b = make({ roomType, seed: 4711 });
      expect(Array.from(b.tiles)).toEqual(Array.from(a.tiles));
      expect(b.props).toEqual(a.props);
      expect(b.hazards).toEqual(a.hazards);
      expect(b.tags).toEqual(a.tags);
    }
  });
});

/** Fill of the bounding box; number of different first and last columns over all rows (2 for a rectangle). */
function box(l: RoomLayout): { fill: number; steps: number } {
  let x0 = l.w, x1 = 0, y0 = l.h, y1 = 0, n = 0;
  const west = new Set<number>();
  const east = new Set<number>();
  for (let y = 0; y < l.h; y++) {
    let first = true;
    let end = -1;
    for (let x = 0; x < l.w; x++) {
      if (!walk(l, y * l.w + x)) continue;
      if (first) west.add(x);
      first = false;
      end = x;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      n++;
    }
    if (end >= 0) east.add(end);
  }
  return { fill: n / ((x1 - x0 + 1) * (y1 - y0 + 1)), steps: west.size + east.size };
}
/** Largest rectangle of plain, prop-free ground (cells): the opposite of a composed room. */
function emptiest(l: RoomLayout): number {
  const mask = walkMask(l);
  const run = new Int32Array(l.w);
  let best = 0;
  for (let y = 0; y < l.h; y++) {
    for (let x = 0; x < l.w; x++) run[x] = mask[y * l.w + x] && l.tiles[y * l.w + x] === Tile.Floor ? run[x] + 1 : 0;
    for (let x = 0; x < l.w; x++) {
      let h = run[x];
      for (let k = x; k < l.w && h > 0; k++) {
        h = Math.min(h, run[k]);
        best = Math.max(best, h * (k - x + 1));
      }
    }
  }
  return best;
}
/** Is there a second way to the door when the middle of the shortest one is closed? */
function around(l: RoomLayout): boolean {
  const mask = walkMask(l, undefined, true);
  const from = cellOf(l, l.spawns[0]);
  const to = cellOf(l, roomMeta(l).exits[0]);
  const prev = new Int32Array(mask.length).fill(-2);
  const q = [from];
  prev[from] = -1;
  for (let k = 0; k < q.length && q[k] !== to; k++) for (const o of [-1, 1, -l.w, l.w]) if (mask[q[k] + o] && prev[q[k] + o] === -2) (prev[q[k] + o] = q[k]), q.push(q[k] + o);
  const way: number[] = [];
  for (let c = to; c >= 0; c = prev[c]) way.push(c);
  const mid = way[way.length >> 1];
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) mask[mid + y * l.w + x] = 0;
  return reach(l, mask, l.spawns[0])[to] === 1;
}

describe('composition', () => {
  for (const theme of FI.themes) {
    it(`${theme}: outline, landmark, flank, cover, breakables, finds`, () => {
      const errs: string[] = [];
      let flank = 0;
      let finds = 0;
      const N = 54;
      const seen = new Set<string>();
      for (let s = 1; s <= N; s++) {
        const l = make({ roomType: s % 3 === 0 ? 'elite' : 'combat', seed: s * 104729, theme });
        const b = box(l);
        const at = `${theme}/${s} (${l.w}×${l.h})`;
        if (b.fill > 0.84) errs.push(`${at}: fills ${b.fill.toFixed(2)}`);
        if (b.steps < 7) errs.push(`${at}: outline ${b.steps}`);
        if (!l.tags.landmark) errs.push(`${at}: no landmark`);
        if (l.props.length > 300) errs.push(`${at}: ${l.props.length} props`);
        const smash = l.props.filter((p) => isBreakable(p.def)).length;
        if (smash < 5) errs.push(`${at}: ${smash} breakables`);
        const solid = l.props.filter((p) => propRadius(p.def) > 0 && walk(l, cellOf(l, p))).length;
        if (solid < (theme === 'fi_schwelle' ? 9 : 14)) errs.push(`${at}: only ${solid} solid pieces`);
        if (emptiest(l) > 150) errs.push(`${at}: ${emptiest(l)} m² of nothing`);
        seen.add(`${b.steps}`);
        if (around(l)) flank++;
        if (roomMeta(l).interactables.some((i) => i.tag.startsWith('nook_'))) finds++;
        expect(edgeField(l).length).toBe(l.w * l.h);
      }
      expect(errs.slice(0, 16)).toEqual([]);
      expect(seen.size).toBeGreaterThan(theme === 'fi_sonnenhof' ? 2 : 5);
      expect(flank / N).toBeGreaterThan(0.75);
      expect(finds / N).toBeGreaterThan(0.5);
    }, 120000);
  }
});

describe('themes and dangers', () => {
  it('every stage builds its own themes', () => {
    for (let e = 1; e <= 3; e++) {
      const n = new Map<string, number>();
      for (let s = 1; s <= 120; s++) {
        const t = make({ roomType: 'combat', seed: s * 31, expeditionId: `fi_exp${e}`, layer: 3, layers: 9 }).theme;
        n.set(t, (n.get(t) ?? 0) + 1);
      }
      expect([...n.keys()].sort()).toEqual([...FI_THEMES_BY_STAGE[e - 1]].sort());
      for (const v of n.values()) expect(v).toBeGreaterThan(20);
    }
  }, 60000);

  it('one or two kinds of danger in the first stage, up to three later; the elite waits under the sun', () => {
    const errs: string[] = [];
    for (let e = 1; e <= 3; e++) {
      const seen = new Set<string>();
      for (let s = 1; s <= 90; s++) {
        const roomType: RoomType = s % 3 === 0 ? 'elite' : 'combat';
        const l = make({ roomType, seed: s * 613, expeditionId: `fi_exp${e}`, layer: 4, layers: 9 });
        const kinds = new Set(l.hazards.map((h) => h.def));
        for (const k of kinds) seen.add(k);
        const at = `exp${e}/${s} ${l.theme}`;
        if (kinds.size > (e === 1 ? 2 : 3)) errs.push(`${at}: ${[...kinds].join()}`);
        if (roomType === 'elite' && !kinds.has('hz_eclipse_pulse')) errs.push(`${at}: no pulse`);
        const lamps = lanterns(l);
        if (lamps.length === 0) errs.push(`${at}: no lantern`);
        if (l.theme === 'fi_knochenfeld') {
          if (lamps.length > 2) errs.push(`${at}: ${lamps.length} lanterns on the bone field`);
          if (kinds.has('hz_seal_fracture') && e < 3) errs.push(`${at}: fracture too early`);
        } else if (kinds.has('hz_eclipse_pulse')) {
          const mask = reach(l, walkMask(l), l.spawns[0]);
          let far = 0;
          for (let i = 0; i < mask.length; i++) if (mask[i]) far = Math.max(far, Math.min(...lamps.map((p) => Math.hypot(p.x - (i % l.w) - 0.5, p.y - Math.floor(i / l.w) - 0.5))));
          if (far > (e === 3 ? 18.8 : 14.8)) errs.push(`${at}: ${far.toFixed(1)} m to the next light`);
        }
        const pools = l.hazards.filter((h) => h.def === 'hz_corruption_pool');
        for (let i = 0; i < pools.length; i++) for (let k = 0; k < i; k++) if (Math.hypot(pools[i].x - pools[k].x, pools[i].y - pools[k].y) < 9.9) errs.push(`${at}: pools touch`);
      }
      expect(seen.has('hz_eclipse_pulse')).toBe(true);
      expect(seen.has('hz_hollow_queue')).toBe(true);
      if (e === 3) expect([...seen].sort()).toEqual(['hz_corruption_pool', 'hz_eclipse_pulse', 'hz_hollow_queue', 'hz_seal_fracture', 'hz_soul_drain']);
    }
    expect(errs.slice(0, 16)).toEqual([]);
  }, 60000);

  it('the row points towards the doors, stands on firm ground and leaves a way past', () => {
    const errs: string[] = [];
    let rows = 0;
    for (const theme of ['fi_auren_gassen', 'fi_richthof', 'fi_sonnenhof', 'fi_schwelle']) {
      for (let s = 1; s <= 60; s++) {
        const l = make({ roomType: 'combat', seed: s * 977, theme, expeditionId: 'fi_exp2', layer: 4, layers: 9 });
        for (const h of l.hazards.filter((q) => q.def === 'hz_hollow_queue')) {
          rows++;
          const at = `${theme}/${s}`;
          const dir = h.dir ?? 0;
          const len = h.r * 2;
          if (len < 5.4 || len > 14.1) errs.push(`${at}: ${len} m`);
          const head = { x: h.x + Math.cos(dir) * h.r, y: h.y + Math.sin(dir) * h.r };
          const tail = { x: h.x - Math.cos(dir) * h.r, y: h.y - Math.sin(dir) * h.r };
          const way = doorField({ ...l, props: l.props.filter((p) => p.def !== 'fi_hollow_citizen') }, roomMeta(l).exits);
          const d = (p: { x: number; y: number }): number => {
            let best = 1e6;
            for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (way[cellOf(l, { x: p.x + x, y: p.y + y })] >= 0) best = Math.min(best, way[cellOf(l, { x: p.x + x, y: p.y + y })]);
            return best;
          };
          if (d(head) > d(tail) + 2) errs.push(`${at}: the row turns its back to the doors`);
          const n = Math.floor(len / 1.1 + 1e-6);
          const people = l.props.filter((p) => p.def === 'fi_hollow_citizen' && Math.hypot(p.x - h.x, p.y - h.y) <= h.r).length;
          if (people < n) errs.push(`${at}: ${people} of ${n}`);
        }
      }
    }
    expect(rows).toBeGreaterThan(80);
    expect(errs.slice(0, 12)).toEqual([]);
  }, 60000);

  it('street rooms have exactly one bread stall with somebody behind it; the threshold keeps its bridges free', () => {
    let without = 0;
    for (let s = 1; s <= 60; s++) {
      const l = make({ roomType: 'combat', seed: s * 331, theme: 'fi_auren_gassen' });
      const n = l.props.filter((p) => p.def === 'fi_bread_stall').length;
      expect(n).toBeLessThanOrEqual(1);
      if (n === 0) without++;
      const q = make({ roomType: 'combat', seed: s * 331, theme: 'fi_schwelle' });
      for (const p of roomMeta(q).enemySpawns) expect([Tile.Floor, Tile.FloorAlt]).toContain(q.tiles[cellOf(q, p)]);
      const thin = Array.from(q.tiles).filter((t) => t === Tile.Cracked).length;
      expect(thin).toBeLessThan(80);
    }
    expect(without).toBeLessThan(4);
  }, 60000);
});
