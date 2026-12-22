/**
 * Room generator of the Vergessene Wüste: validity over many seeds for every theme, room type, staging and
 * arena, the composition rules of tests/unit/sim/world/composition.test.ts, theme choice and hazard quotas.
 */
import { describe, expect, it } from 'vitest';
import '../../../../../src/data/content/core';
import '../../../../../src/data/content/world';
import '../../../../../src/data/content/enemies';
import { DB, finalizeRegistry } from '../../../../../src/data/registry';
import type { RoomType } from '../../../../../src/shared/ids';
import { Tile, type RoomLayout } from '../../../../../src/sim/api';
import { tileBlocksMove } from '../../../../../src/sim/movement';
import '../../../../../src/sim/world';
import '../../../../../src/sim/regions/vergessene_wueste';
import { edgeField } from '../../../../../src/sim/world/dressing';
import { generateRoom, roomMeta, type RoomRequest } from '../../../../../src/sim/world/roomgen';
import { cellOf, isBreakable, propRadius, reach, sealedPockets, validateRoom, walkMask } from '../../../../../src/sim/world/validate';

finalizeRegistry();
const VW = DB.regions.get('vergessene_wueste');
const make = (o: Partial<RoomRequest> & { roomType: RoomType; seed: number }): RoomLayout => generateRoom({ scene: VW.id, region: VW, roomId: o.seed & 63, exits: 1 + (o.seed % 3), ...o });
const walk = (l: RoomLayout, i: number): boolean => !tileBlocksMove(l.tiles[i], false);
const TYPES: RoomType[] = ['start', 'combat', 'elite', 'treasure', 'merchant', 'event', 'shrine', 'secret', 'challenge', 'rest', 'puzzle', 'story'];
const STORY = ['signpost_ruin', 'camp_merchant', 'lecture_hall_buried', 'vault_glass', 'ritual_archive', 'ritual_archive_after'];
const EVENT = ['blank_grave', 'hourglass', 'mirage', 'beetle_nest', 'camp_merchant', 'lantern_dune', 'unknown'];

function check(l: RoomLayout, where: string, errs: string[]): void {
  const meta = roomMeta(l);
  for (const e of validateRoom(l, meta)) errs.push(`${where}: ${e}`);
  for (const w of meta.warnings) if (!w.startsWith('repair')) errs.push(`${where}: ${w}`);
  if (sealedPockets(l, [...meta.gates, ...meta.secretWalls].flatMap((g) => g.cells)).length > 0) errs.push(`${where}: sealed pocket`);
  if (l.w > 52 || l.h > 40) errs.push(`${where}: ${l.w}×${l.h}`);
  // sand is always quicksand and quicksand always looks like it
  const sinks = l.hazards.filter((h) => h.def === 'hz_quicksand');
  for (let i = 0; i < l.tiles.length; i++) {
    const t = l.tiles[i];
    if (t === Tile.Lava || t === Tile.Water) errs.push(`${where}: foreign tile ${t}`);
    if (t === Tile.Sand && !sinks.some((h) => Math.hypot(h.x - (i % l.w) - 0.5, h.y - Math.floor(i / l.w) - 0.5) <= h.r + 0.1)) errs.push(`${where}: harmless sand`);
  }
  // nobody starts in a trap, and whoever finds traps finds their lever
  for (const h of l.hazards) for (const s of l.spawns) if (h.shape === 'circle' && Math.hypot(h.x - s.x, h.y - s.y) < h.r + 0.5) errs.push(`${where}: spawn in ${h.def}`);
  if (l.hazards.some((h) => h.def.startsWith('hz_hidden_trap')) && !meta.interactables.some((i) => i.tag === 'disarm')) errs.push(`${where}: traps without a lever`);
  // enemies come from a distance
  for (const e of meta.enemySpawns) for (const s of l.spawns) if (Math.hypot(e.x - s.x, e.y - s.y) < 6) errs.push(`${where}: entry point ${Math.hypot(e.x - s.x, e.y - s.y).toFixed(1)} m from the start`);
  for (const p of l.props) if (!DB.props.find(p.def)) errs.push(`${where}: unknown prop ${p.def}`);
  if (l.lights.length > 40) errs.push(`${where}: ${l.lights.length} lights`);
}

describe('validity', () => {
  for (const theme of VW.themes) {
    it(`${theme}: every room type is valid for many seeds`, () => {
      const errs: string[] = [];
      for (const roomType of TYPES) {
        const n = roomType === 'combat' || roomType === 'elite' ? 80 : 24;
        for (let s = 1; s <= n; s++) {
          const staging = roomType === 'story' ? STORY[s % STORY.length] : roomType === 'event' ? EVENT[s % EVENT.length] : undefined;
          const variant = roomType === 'story' && s % 2 === 0 ? 'npc' : undefined;
          const l = make({ roomType, seed: s * 7919 + roomType.length, theme, staging, variant, secretExit: s % 5 === 0 });
          check(l, `${roomType}/${staging ?? ''}/${s}`, errs);
          const m = roomMeta(l);
          if (m.exits.length !== 1 + ((s * 7919 + roomType.length) % 3)) errs.push(`${roomType}/${s}: ${m.exits.length} exits`);
          if ((roomType === 'combat' || roomType === 'elite') && m.enemySpawns.length < 6) errs.push(`${roomType}/${s}: ${m.enemySpawns.length} entry points`);
          if ((roomType === 'combat' || roomType === 'elite') && l.theme !== theme) errs.push(`${roomType}/${s}: ${l.theme}`);
        }
      }
      expect([...new Set(errs)].slice(0, 12)).toEqual([]);
    }, 120000);
  }

  it('the arenas are valid and carry every tag the fights and the cutscenes need', () => {
    const errs: string[] = [];
    const cam = ['boss', 'center', 'exit', 'npc', 'p1', 'p2', 'seal'];
    const row = (t: string, n: number): string[] => Array.from({ length: n }, (_, i) => `${t}${i + 1}`);
    const need: Record<string, string[]> = {
      arena_grabwaechter: [...cam, 'key1', 'key2', ...row('lane', 3), ...row('rail', 2)],
      arena_skarabaeenmutter: [...cam, ...row('egg', 6), ...row('torch', 5)],
      arena_sandverschlinger: [...cam, 'belly', ...row('segment', 6), ...row('shelf', 6), ...row('syl', 6), ...row('island', 6), ...row('glass', 4)],
    };
    for (const [arena, tags] of Object.entries(need)) {
      for (let s = 1; s <= 12; s++) {
        const l = make({ roomType: arena === 'arena_sandverschlinger' ? 'boss' : 'miniboss', seed: s, arena });
        check(l, `${arena}/${s}`, errs);
        for (const t of tags) if (!l.tags[t]) errs.push(`${arena}: no tag ${t}`);
        const seen = reach(l, walkMask(l), l.spawns[0]);
        for (const t of ['boss', 'key1', 'key2', ...row('torch', 5), ...row('syl', 6), ...row('island', 6)]) if (l.tags[t] && !seen[cellOf(l, l.tags[t])]) errs.push(`${arena}/${s}: ${t} cut off`);
        expect(roomMeta(l).exits.length).toBe(1);
      }
    }
    expect([...new Set(errs)].slice(0, 12)).toEqual([]);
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
  for (const theme of VW.themes) {
    it(`${theme}: outline, landmark, flank, cover, breakables, finds`, () => {
      const errs: string[] = [];
      const count = [0, 0];
      const cells = [0, 0];
      let flank = 0;
      let finds = 0;
      const N = 45;
      const shapes = new Set<string>();
      for (let s = 1; s <= N; s++) {
        const l = make({ roomType: s % 3 === 0 ? 'elite' : 'combat', seed: s * 104729, theme });
        const b = box(l);
        const at = `${theme}/${s} (${l.w}×${l.h})`;
        if (b.fill > 0.86) errs.push(`${at}: fills ${b.fill.toFixed(2)}`);
        // the tombs are built of straight walls: few different columns, but never one closed block
        if (b.steps < (theme === 'vw_grabkammern' ? 5 : 7)) errs.push(`${at}: outline ${b.steps}`);
        if (!l.tags.landmark) errs.push(`${at}: no landmark`);
        if (l.props.length > 360) errs.push(`${at}: ${l.props.length} props`);
        const smash = l.props.filter((p) => isBreakable(p.def)).length;
        if (smash < 5) errs.push(`${at}: ${smash} breakables`);
        const solid = l.props.filter((p) => propRadius(p.def) > 0 && walk(l, cellOf(l, p))).length;
        if (solid < 12) errs.push(`${at}: only ${solid} solid pieces`);
        if (emptiest(l) > 190) errs.push(`${at}: ${emptiest(l)} m² of nothing`);
        const kinds = new Set(Array.from(l.tiles));
        shapes.add(`${kinds.size}`);
        if (kinds.size < 3) errs.push(`${at}: one kind of ground`);
        if (around(l)) flank++;
        if (roomMeta(l).interactables.some((i) => i.tag.startsWith('nook_'))) finds++;
        const edge = edgeField(l);
        for (let i = 0; i < edge.length; i++) if (edge[i] > 0) cells[edge[i] <= 2 ? 0 : 1]++;
        for (const p of l.props) {
          const e = edge[cellOf(l, p)];
          if (e > 0) count[e <= 2 ? 0 : 1]++;
        }
      }
      expect([...new Set(errs)].slice(0, 12)).toEqual([]);
      const ratio = count[0] / cells[0] / (count[1] / cells[1]);
      expect(ratio).toBeGreaterThan(1.5);
      expect(flank / N).toBeGreaterThan(0.8);
      expect(finds / N).toBeGreaterThan(0.5);
    }, 120000);
  }
});

describe('themes and hazards', () => {
  const themes = (exp: string | undefined, layer: number, layers: number): string[] => {
    const n = new Set<string>();
    for (let s = 1; s <= 60; s++) n.add(make({ roomType: 'combat', seed: s * 31, expeditionId: exp, layer, layers }).theme);
    return [...n].sort();
  };
  it('the expeditions descend: dunes to tombs, tombs to archive, glass to archive', () => {
    expect(themes('vw_exp1', 1, 8)).toEqual(['vw_begrabene_stadt', 'vw_duenenmeer']);
    expect(themes('vw_exp1', 6, 8)).toEqual(['vw_grabkammern']);
    expect(themes('vw_exp1', 4, 8)).toContain('vw_begrabene_stadt');
    expect(themes('vw_exp2', 1, 10)).toEqual(['vw_begrabene_stadt', 'vw_grabkammern']);
    expect(themes('vw_exp2', 7, 10)).toContain('vw_stundenarchiv');
    expect(themes('vw_exp3', 2, 11)).toEqual(['vw_glaswueste']);
    expect(themes('vw_exp3', 8, 11)).toEqual(['vw_stundenarchiv']);
    expect(themes('free', 4, 8).length).toBe(5);
  });
  it('every theme brings its own dangers', () => {
    const per = (theme: string, layer: number): Record<string, number> => {
      const o: Record<string, number> = {};
      for (let s = 1; s <= 40; s++) for (const h of make({ roomType: 'combat', seed: s * 911, theme, layer, layers: 10 }).hazards) o[h.def.replace(/_(blade|floor)$/, '')] = (o[h.def.replace(/_(blade|floor)$/, '')] ?? 0) + 1 / 40;
      return o;
    };
    const dune = per('vw_duenenmeer', 5);
    expect(dune.hz_quicksand).toBeGreaterThan(1);
    expect(dune.hz_sandstorm).toBeGreaterThan(0.2);
    expect(per('vw_grabkammern', 5).hz_hidden_trap).toBeGreaterThan(1.5);
    expect(per('vw_stundenarchiv', 5).hz_shifting_room).toBeGreaterThan(1);
    expect(per('vw_glaswueste', 5).hz_glass_shards).toBeGreaterThan(1.5);
    expect(per('vw_begrabene_stadt', 5).hz_quicksand).toBeGreaterThan(0.3);
  });
});
