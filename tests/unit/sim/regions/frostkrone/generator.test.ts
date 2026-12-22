/**
 * Room generator of the Frostkrone: validity over many seeds for every theme, room type, staging and arena, the
 * composition rules of tests/unit/sim/world/composition.test.ts, theme shares, ground and hazard quotas.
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
import '../../../../../src/sim/regions/frostkrone';
import { edgeField } from '../../../../../src/sim/world/dressing';
import { generateRoom, roomMeta, type RoomRequest } from '../../../../../src/sim/world/roomgen';
import { cellOf, isBreakable, propRadius, reach, validateRoom, walkMask } from '../../../../../src/sim/world/validate';

finalizeRegistry();
const FK = DB.regions.get('frostkrone');
const make = (o: Partial<RoomRequest> & { roomType: RoomType; seed: number }): RoomLayout => generateRoom({ scene: FK.id, region: FK, roomId: o.seed & 63, exits: 1 + (o.seed % 3), ...o });
const walk = (l: RoomLayout, i: number): boolean => !tileBlocksMove(l.tiles[i], false);
const TYPES: RoomType[] = ['start', 'combat', 'elite', 'treasure', 'merchant', 'event', 'shrine', 'secret', 'challenge', 'rest', 'puzzle', 'story'];
const STORY = ['camp_snow', 'frozen_procession', 'frozen_chapel', 'ice_gallery', 'crypt_ice', 'crypt_ice_after'];
const EVENT = ['frozen_messenger', 'brazier_rest', 'ice_mirror', 'frozen_chapel', 'frozen_procession', 'lantern_snow', 'unknown'];
const PUZZLE = [undefined, 'braziers', 'plates', 'barrier', 'crystals'];
const FIRM: number[] = [Tile.Floor, Tile.FloorAlt];
const count = (l: RoomLayout, t: number): number => l.tiles.reduce((n, v) => n + (v === t ? 1 : 0), 0);
const props = (l: RoomLayout, id: string): number => l.props.filter((p) => p.def === id).length;
const hz = (l: RoomLayout, id: string): number => l.hazards.filter((h) => h.def === id).length;

function check(l: RoomLayout, where: string, errs: string[]): void {
  const meta = roomMeta(l);
  for (const e of validateRoom(l, meta)) errs.push(`${where}: ${e}`);
  for (const w of meta.warnings) if (!w.startsWith('repair')) errs.push(`${where}: ${w}`);
  for (const t of l.tiles) if (t === Tile.Lava || t === Tile.Water || t === Tile.Sand) errs.push(`${where}: foreign tile ${t}`);
  for (const p of l.props) if (!DB.props.find(p.def)) errs.push(`${where}: unknown prop ${p.def}`);
  if (l.lights.length > 40) errs.push(`${where}: ${l.lights.length} lights`);
  if (l.w > 52 || l.h > 40) errs.push(`${where}: ${l.w}×${l.h}`);
  // spawns, doors and entry points stand on firm ground
  for (const p of [...l.spawns, ...meta.exits]) if (!FIRM.includes(l.tiles[cellOf(l, p)])) errs.push(`${where}: door or spawn on tile ${l.tiles[cellOf(l, p)]}`);
  for (const p of meta.enemySpawns) if ([Tile.Cracked, Tile.Bridge].includes(l.tiles[cellOf(l, p)] as 7 | 9)) errs.push(`${where}: enemy on thin ice`);
  // what breaks is never the only way: every door is reachable without bridges and thin plates
  const firm = walkMask(l, meta.gates.flatMap((g) => g.cells).concat(meta.secretWalls.flatMap((s) => s.cells)), true);
  for (let i = 0; i < firm.length; i++) if (l.tiles[i] === Tile.Cracked || l.tiles[i] === Tile.Bridge) firm[i] = 0;
  const seen = reach(l, firm, l.spawns[0]);
  meta.exits.forEach((e, i) => {
    if (!seen[cellOf(l, e)]) errs.push(`${where}: exit ${i} only over thin ice`);
  });
  for (const it of meta.interactables) if (it.tag === 'chest' || it.tag === 'altar' || it.tag === 'story') {
    let ok = false;
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (seen[(Math.floor(it.y) + y) * l.w + Math.floor(it.x) + x]) ok = true;
    if (!ok) errs.push(`${where}: ${it.tag} cut off once the ice has fallen`);
  }
  // braziers can be used
  for (const k of Object.keys(l.tags)) if (/^brazier\d/.test(k)) {
    let ok = false;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.hypot(x, y) < 2 && seen[(Math.floor(l.tags[k].y) + y) * l.w + Math.floor(l.tags[k].x) + x]) ok = true;
    if (!ok) errs.push(`${where}: ${k} out of reach`);
  }
}

describe('validity', () => {
  for (const theme of FK.themes) {
    it(`${theme}: every room type is valid for many seeds`, () => {
      const errs: string[] = [];
      for (const roomType of TYPES) {
        const n = roomType === 'combat' || roomType === 'elite' ? 90 : 24;
        for (let s = 1; s <= n; s++) {
          const staging = roomType === 'story' ? STORY[s % STORY.length] : roomType === 'event' ? EVENT[s % EVENT.length] : undefined;
          const variant = roomType === 'story' && s % 2 === 0 ? 'npc' : roomType === 'puzzle' ? PUZZLE[s % PUZZLE.length] : undefined;
          const l = make({ roomType, seed: s * 7919 + roomType.length, theme, staging, variant, secretExit: s % 5 === 0 && staging !== 'crypt_ice_after' });
          check(l, `${roomType}/${staging ?? ''}/${s}`, errs);
          const m = roomMeta(l);
          if (staging !== 'crypt_ice_after') expect(l.theme).toBe(theme);
          if (m.exits.length !== 1 + ((s * 7919 + roomType.length) % 3)) errs.push(`${roomType}/${s}: ${m.exits.length} exits`);
          if ((roomType === 'combat' || roomType === 'elite') && m.enemySpawns.length < 9) errs.push(`${roomType}/${s}: ${m.enemySpawns.length} entry points`);
          if (s % 5 === 0 && staging !== 'crypt_ice_after' && !m.secretExit) errs.push(`${roomType}/${s}: no hidden exit`);
        }
      }
      expect(errs.slice(0, 12)).toEqual([]);
    }, 120000);
  }

  it('the arenas are valid and carry every tag the fights need', () => {
    const errs: string[] = [];
    const need: Record<string, string[]> = {
      arena_frostwyrm: ['boss', 'center', 'exit', 'p1', 'p2', 'gate', 'brazier1', 'brazier2'],
      arena_eisgardist: ['boss', 'center', 'exit', 'p1', 'p2', 'gate', 'brazier1', 'brazier2'],
      arena_ylvara: ['boss', 'center', 'coffin', 'entry', 'exit', 'npc', 'p1', 'p2', ...[1, 2, 3, 4].map((i) => `brazier${i}`), ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => `pillar${i}`)],
    };
    for (const [arena, tags] of Object.entries(need)) {
      for (let s = 1; s <= 12; s++) {
        const l = make({ roomType: arena === 'arena_ylvara' ? 'boss' : 'miniboss', seed: s, arena, exits: 1 });
        check(l, `${arena}/${s}`, errs);
        for (const t of tags) if (!l.tags[t]) errs.push(`${arena}: no tag ${t}`);
        expect(roomMeta(l).exits.length).toBe(1);
        expect(hz(l, 'hz_frost_aura')).toBe(arena === 'arena_eisgardist' ? 0 : 1);
      }
    }
    expect(errs.slice(0, 12)).toEqual([]);
    const dist = (l: RoomLayout, a: string, b: string): number => Math.hypot(l.tags[a].x - l.tags[b].x, l.tags[a].y - l.tags[b].y);
    const wyrm = make({ roomType: 'miniboss', seed: 5, arena: 'arena_frostwyrm' });
    expect(dist(wyrm, 'brazier1', 'brazier2')).toBeCloseTo(30, 0);
    const tjark = make({ roomType: 'miniboss', seed: 5, arena: 'arena_eisgardist' });
    expect(props(tjark, 'fk_frozen_figure')).toBe(14);
    expect(props(tjark, 'fk_ice_pillar') + props(tjark, 'fk_ice_pillar_cracked')).toBe(6);
    expect(tjark.hazards.filter((h) => h.def === 'hz_freeze_zone').map((h) => h.phase)).toEqual([0, 1.75, 3.5, 5.25]);
    const hall = make({ roomType: 'boss', seed: 5, arena: 'arena_ylvara' });
    expect(dist(hall, 'brazier1', 'brazier3')).toBeGreaterThan(30);
    expect(dist(hall, 'brazier2', 'brazier4')).toBeGreaterThan(30);
    expect(props(hall, 'fk_ice_pillar_cracked')).toBe(8);
    // half of the hall is black ice
    const share = count(hall, Tile.Ice) / hall.tiles.reduce((n, _t, i) => n + (walk(hall, i) ? 1 : 0), 0);
    expect(share).toBeGreaterThan(0.38);
    expect(share).toBeLessThan(0.55);
    // afterwards nothing moves any more
    expect(make({ roomType: 'story', staging: 'crypt_ice_after', seed: 5 }).hazards).toEqual([]);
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
  for (const theme of FK.themes) {
    it(`${theme}: outline, landmark, flank, cover, breakables, finds`, () => {
      const errs: string[] = [];
      const count = [0, 0];
      const cells = [0, 0];
      let flank = 0;
      let finds = 0;
      const N = 60;
      const shapes = new Set<string>();
      for (let s = 1; s <= N; s++) {
        const l = make({ roomType: s % 3 === 0 ? 'elite' : 'combat', seed: s * 104729, theme });
        const b = box(l);
        const at = `${theme}/${s} (${l.w}×${l.h})`;
        if (b.fill > 0.86) errs.push(`${at}: fills ${b.fill.toFixed(2)}`);
        if (b.steps < 7) errs.push(`${at}: outline ${b.steps}`);
        if (!l.tags.landmark) errs.push(`${at}: no landmark`);
        const lm = l.tags.landmark;
        if (lm && !l.props.some((p) => propRadius(p.def) > 0 && Math.hypot(p.x - lm.x, p.y - lm.y) < 3)) errs.push(`${at}: landmark without anything standing there`);
        if (l.props.length > 360) errs.push(`${at}: ${l.props.length} props`);
        const smash = l.props.filter((p) => isBreakable(p.def)).length;
        if (smash < 5) errs.push(`${at}: ${smash} breakables`);
        const solid = l.props.filter((p) => propRadius(p.def) > 0 && walk(l, cellOf(l, p))).length;
        if (solid < 14) errs.push(`${at}: only ${solid} solid pieces`);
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
      expect(errs.slice(0, 12)).toEqual([]);
      const ratio = count[0] / cells[0] / (count[1] / cells[1]);
      expect(ratio).toBeGreaterThan(1.5);
      expect(flank / N).toBeGreaterThan(0.8);
      expect(finds / N).toBeGreaterThan(0.5);
    }, 120000);
  }
});

describe('themes and hazards', () => {
  const share = (exp: string | undefined): Record<string, number> => {
    const n: Record<string, number> = {};
    for (let s = 1; s <= 300; s++) {
      const t = make({ roomType: 'start', seed: s * 31, expeditionId: exp }).theme;
      n[t] = (n[t] ?? 0) + 1 / 300;
    }
    return n;
  };
  it('the expeditions visit their themes in the documented shares', () => {
    const near = (got: Record<string, number>, want: Record<string, number>): void => {
      expect(Object.keys(got).sort()).toEqual(Object.keys(want).sort());
      for (const k of Object.keys(want)) expect(Math.abs(got[k] - want[k]), k).toBeLessThan(0.09);
    };
    near(share('fk_exp1'), { fk_nordpass: 0.45, fk_gefrorener_zug: 0.35, fk_gletscherspalte: 0.2 });
    near(share('fk_exp2'), { fk_hochfirn: 0.7, fk_gletscherspalte: 0.2, fk_gefrorener_zug: 0.1 });
    near(share('fk_exp3'), { fk_stille_halle: 0.65, fk_hochfirn: 0.35 });
    expect(Object.keys(share('free')).length).toBe(5);
  });

  it('ground: abyss, ice, thin plates and bridges where they belong', () => {
    const N = 40;
    const mean = (theme: string, f: (l: RoomLayout, area: number) => number): number => {
      let v = 0;
      for (let s = 1; s <= N; s++) {
        const l = make({ roomType: 'combat', seed: s * 577, theme });
        v += f(l, l.tiles.reduce((n, _t, i) => n + (walk(l, i) ? 1 : 0), 0)) / N;
      }
      return v;
    };
    const ice = (l: RoomLayout, a: number): number => count(l, Tile.Ice) / a;
    const thin = (l: RoomLayout, a: number): number => count(l, Tile.Cracked) / a;
    for (const [t, lo, hi] of [['fk_nordpass', 0.1, 0.25], ['fk_gefrorener_zug', 0.03, 0.1], ['fk_gletscherspalte', 0.17, 0.3], ['fk_hochfirn', 0.05, 0.15], ['fk_stille_halle', 0.2, 0.5]] as const) {
      expect(mean(t, ice), `${t} ice`).toBeGreaterThan(lo);
      expect(mean(t, ice), `${t} ice`).toBeLessThan(hi);
    }
    for (const t of ['fk_nordpass', 'fk_gefrorener_zug', 'fk_gletscherspalte']) expect(mean(t, (l) => count(l, Tile.Pit)), `${t} abyss`).toBeGreaterThan(100);
    for (const t of ['fk_hochfirn', 'fk_stille_halle']) expect(mean(t, (l) => count(l, Tile.Pit)), `${t} no abyss`).toBe(0);
    expect(mean('fk_gletscherspalte', thin)).toBeGreaterThan(0.04);
    expect(mean('fk_gletscherspalte', (l) => count(l, Tile.Bridge))).toBeGreaterThan(20);
    for (const t of ['fk_nordpass', 'fk_gefrorener_zug', 'fk_hochfirn']) expect(mean(t, (l) => count(l, Tile.Cracked) + count(l, Tile.Bridge)), `${t} holds`).toBe(0);
    // the procession: people in marching order and the bier
    expect(mean('fk_gefrorener_zug', (l) => props(l, 'fk_frozen_figure'))).toBeGreaterThan(9);
    expect(mean('fk_gefrorener_zug', (l) => props(l, 'fk_bier_empty'))).toBeGreaterThan(0.95);
    expect(mean('fk_stille_halle', (l) => props(l, 'fk_sarcophagus'))).toBeGreaterThan(3.5);
  }, 60000);

  it('hazards: cold outside and in the hall, beats on thresholds, falling ice only under a roof', () => {
    let storms = 0;
    for (const theme of FK.themes) {
      for (let s = 1; s <= 40; s++) {
        const l = make({ roomType: s % 4 === 0 ? 'elite' : 'combat', seed: s * 911, theme, layer: 5, layers: 10 });
        const cave = theme === 'fk_gletscherspalte' && l.weather === '';
        const at = `${theme}/${s}`;
        expect(hz(l, 'hz_frost_aura'), at).toBe(theme === 'fk_hochfirn' || cave ? 0 : 1);
        expect(hz(l, 'hz_blizzard_gust'), at).toBe(l.weather === 'blizzard' ? 1 : 0);
        if (l.weather === 'blizzard') storms++;
        const beat = hz(l, 'hz_freeze_zone');
        if (theme === 'fk_hochfirn' || theme === 'fk_stille_halle') expect(beat, at).toBeGreaterThanOrEqual(1);
        if (theme === 'fk_nordpass' || theme === 'fk_gletscherspalte') expect(beat, at).toBe(0);
        const falling = l.hazards.filter((h) => h.def === 'hz_collapsing_ice' && h.dir === 1).length;
        expect(falling, at).toBe(theme === 'fk_hochfirn' || cave ? 1 : 0);
        // every thin plate and every bridge lies inside a collapse area
        for (let i = 0; i < l.tiles.length; i++) {
          if (l.tiles[i] !== Tile.Cracked && l.tiles[i] !== Tile.Bridge) continue;
          const x = (i % l.w) + 0.5;
          const y = Math.floor(i / l.w) + 0.5;
          if (!l.hazards.some((h) => h.def === 'hz_collapsing_ice' && h.r > 0 && Math.hypot(h.x - x, h.y - y) <= h.r + 0.8)) expect.fail(`${at}: plate ${x},${y} never breaks`);
        }
      }
    }
    expect(storms).toBeGreaterThan(12);
    // the first room of an expedition explains one thing at a time
    for (let s = 1; s <= 20; s++) expect(hz(make({ roomType: 'combat', seed: s, theme: 'fk_hochfirn', layer: 1, layers: 10 }), 'hz_freeze_zone')).toBe(0);
    for (const roomType of ['start', 'merchant', 'rest', 'event'] as const) for (let s = 1; s <= 20; s++) for (const h of make({ roomType, seed: s }).hazards) expect(h.def).toBe('hz_ice_floor');
  }, 60000);

  it('room types: chests behind ice, the board, the storm, two bowls apart', () => {
    for (let s = 1; s <= 20; s++) {
      expect(props(make({ roomType: 'secret', seed: s }), 'fk_ice_wall')).toBe(3);
      expect(props(make({ roomType: 'treasure', theme: 'fk_hochfirn', seed: s }), 'fk_ice_wall')).toBe(3);
      expect(count(make({ roomType: 'treasure', theme: 'fk_nordpass', seed: s }), Tile.Cracked)).toBeGreaterThan(4);
      const board = make({ roomType: 'challenge', seed: s, variant: 'timed' });
      expect(hz(board, 'hz_freeze_zone')).toBeGreaterThan(6);
      expect(new Set(board.hazards.filter((h) => h.def === 'hz_freeze_zone').map((h) => h.phase))).toEqual(new Set([0, 3.5]));
      const storm = make({ roomType: 'challenge', seed: s, variant: 'survive' });
      expect([storm.weather, hz(storm, 'hz_blizzard_gust'), hz(storm, 'hz_freeze_zone')]).toEqual(['blizzard', 1, 0]);
      const two = make({ roomType: 'puzzle', seed: s, variant: 'braziers' });
      expect(Math.hypot(two.tags.brazier1x.x - two.tags.brazier2x.x, two.tags.brazier1x.y - two.tags.brazier2x.y)).toBeGreaterThan(18);
      expect(roomMeta(two).gates.length).toBe(1);
    }
    for (let s = 1; s <= 6; s++) {
      expect(make({ roomType: 'story', staging: 'ice_gallery', seed: s }).tags.joss).toBeDefined();
      expect(props(make({ roomType: 'story', staging: 'camp_snow', seed: s }), 'fk_bedroll')).toBe(2);
      expect(props(make({ roomType: 'story', staging: 'crypt_ice', seed: s }), 'fk_ice_coffin')).toBe(1);
      expect(['lantern1', 'lantern2', 'lantern3'].every((t) => make({ roomType: 'event', staging: 'frozen_procession', seed: s }).tags[t])).toBe(true);
    }
  });
});
