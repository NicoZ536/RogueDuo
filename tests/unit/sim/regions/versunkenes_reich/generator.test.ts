/**
 * Room generator of the Versunkenes Königreich: validity over many seeds for every theme, room type, staging and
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
import '../../../../../src/sim/regions/versunkenes_reich';
import { edgeField } from '../../../../../src/sim/world/dressing';
import { generateRoom, roomMeta, type RoomRequest } from '../../../../../src/sim/world/roomgen';
import { cellOf, isBreakable, propRadius, reach, validateRoom, walkMask } from '../../../../../src/sim/world/validate';

finalizeRegistry();
const VR = DB.regions.get('versunkenes_reich');
const make = (o: Partial<RoomRequest> & { roomType: RoomType; seed: number }): RoomLayout => generateRoom({ scene: VR.id, region: VR, roomId: o.seed & 63, exits: 1 + (o.seed % 3), ...o });
const walk = (l: RoomLayout, i: number): boolean => !tileBlocksMove(l.tiles[i], false);
const TYPES: RoomType[] = ['start', 'combat', 'elite', 'treasure', 'merchant', 'event', 'shrine', 'secret', 'challenge', 'rest', 'puzzle', 'story'];
const STORY = ['flooded_plaza', 'nursery_ruin', 'throne_antechamber', 'archive_flooded', 'throne_hall', 'vision'];
const EVENT = ['herald_post', 'well_sunken', 'nursery_ruin', 'sluice_wheel', 'banquet_sunken', 'lantern_quay', 'unknown'];

function check(l: RoomLayout, where: string, errs: string[]): void {
  const meta = roomMeta(l);
  for (const e of validateRoom(l, meta)) errs.push(`${where}: ${e}`);
  for (const w of meta.warnings) if (!w.startsWith('repair')) errs.push(`${where}: ${w}`);
  const pit = l.tiles.includes(Tile.Pit);
  if (pit !== l.hazards.some((h) => h.def === 'hz_deep_water')) errs.push(`${where}: deep water rule ${pit}`);
  for (const t of l.tiles) if (t === Tile.Lava || t === Tile.Ice || t === Tile.Sand || t === Tile.Cracked) errs.push(`${where}: foreign tile ${t}`);
  for (const p of l.props) if (!DB.props.find(p.def)) errs.push(`${where}: unknown prop ${p.def}`);
  if (l.hazards.filter((h) => h.def === 'hz_flood').length > 1) errs.push(`${where}: two floods`);
  // nobody has to use a raft: every exit can be reached over solid ground (validateRoom sees the layout without rafts)
  if (l.lights.length > 40) errs.push(`${where}: ${l.lights.length} lights`);
}

describe('validity', () => {
  for (const theme of VR.themes) {
    it(`${theme}: every room type is valid for many seeds`, () => {
      const errs: string[] = [];
      for (const roomType of TYPES) {
        const n = roomType === 'combat' || roomType === 'elite' ? 90 : 25;
        for (let s = 1; s <= n; s++) {
          const staging = roomType === 'story' ? STORY[s % STORY.length] : roomType === 'event' ? EVENT[s % EVENT.length] : undefined;
          const variant = roomType === 'story' && s % 2 === 0 ? 'npc' : undefined;
          const l = make({ roomType, seed: s * 7919 + roomType.length, theme, staging, variant, secretExit: s % 5 === 0 });
          check(l, `${roomType}/${staging ?? ''}/${s}`, errs);
          const m = roomMeta(l);
          expect(l.theme).toBe(theme);
          if (m.exits.length !== 1 + ((s * 7919 + roomType.length) % 3)) errs.push(`${roomType}/${s}: ${m.exits.length} exits`);
          if ((roomType === 'combat' || roomType === 'elite') && m.enemySpawns.length < 9) errs.push(`${roomType}/${s}: ${m.enemySpawns.length} entry points`);
        }
      }
      expect(errs.slice(0, 12)).toEqual([]);
    }, 120000);
  }

  it('the arenas are valid and carry every tag the fights and the cutscenes need', () => {
    const errs: string[] = [];
    const cam = ['boss', 'center', 'exit', 'npc', 'p1', 'p2'];
    const need: Record<string, string[]> = {
      arena_gezeitenwaechter: [...cam, 'wheel1', 'wheel2', 'basin1', 'basin2', 'basin3', 'lane1', 'lane2', 'lane3', 'lane4', 'chamber_n', 'chamber_s'],
      arena_ertrunkene_hofdame: [...cam, 'guard1', 'guard2', 'door'],
      arena_letzter_koenig: [...cam, 'seal', 'chair', 'door', 'plate1', 'plate2', 'wheelN', 'wheelS', ...[1, 2, 3, 4, 5, 6].map((i) => `plat${i}`), ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => `court${i}`), ...[1, 2, 3, 4].map((i) => `conduit${i}`)],
    };
    for (const [arena, tags] of Object.entries(need)) {
      for (let s = 1; s <= 12; s++) {
        const l = make({ roomType: arena === 'arena_letzter_koenig' ? 'boss' : 'miniboss', seed: s, arena });
        check(l, `${arena}/${s}`, errs);
        for (const t of tags) if (!l.tags[t]) errs.push(`${arena}: no tag ${t}`);
        const seen = reach(l, walkMask(l), l.spawns[0]);
        for (const t of ['boss', 'wheel1', 'wheel2', 'plate1', 'plate2', 'wheelN', 'wheelS', 'guard1', 'guard2']) if (l.tags[t] && !seen[cellOf(l, l.tags[t])]) errs.push(`${arena}/${s}: ${t} cut off`);
        expect(roomMeta(l).exits.length).toBe(1);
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
  for (const theme of VR.themes) {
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
  const share = (exp: string | undefined, layer: number, layers: number): Record<string, number> => {
    const n: Record<string, number> = {};
    for (let s = 1; s <= 200; s++) {
      const t = make({ roomType: 'start', seed: s * 31, expeditionId: exp, layer, layers }).theme;
      n[t] = (n[t] ?? 0) + 1 / 200;
    }
    return n;
  };
  it('E-F1: the expeditions visit their themes', () => {
    const e1 = share('vr_exp1', 4, 8);
    expect(Object.keys(e1).sort()).toEqual(['vr_ertrunkene_gassen', 'vr_kronschleusen']);
    expect(e1.vr_kronschleusen).toBeGreaterThan(0.48);
    const e2 = share('vr_exp2', 4, 10);
    expect(Object.keys(e2).sort()).toEqual(['vr_ertrunkene_gassen', 'vr_hofgaerten', 'vr_kanalwerk']);
    expect(share('vr_exp3', 8, 11)).toEqual({ vr_thronhalle: expect.closeTo(1, 5) });
    expect(Object.keys(share('vr_exp3', 4, 11)).sort()).toEqual(['vr_hofgaerten', 'vr_kanalwerk', 'vr_thronhalle']);
    expect(Object.keys(share('free', 4, 8)).length).toBe(5);
  });

  it('E-F2 … E-F6: quotas, quiet first rooms, wheels only beside running water, one more for elites', () => {
    const per = (theme: string, roomType: RoomType, layer?: number): { lanes: number; flood: number; basins: number; rafts: number; levers: number; all: number } => {
      const o = { lanes: 0, flood: 0, basins: 0, rafts: 0, levers: 0, all: 0 };
      for (let s = 1; s <= 50; s++) {
        const l = make({ roomType, seed: s * 911, theme, layer, layers: 10, expeditionId: 'vr_exp2' });
        const c = (d: string): number => l.hazards.filter((h) => h.def === d).length;
        const lever = roomMeta(l).interactables.filter((i) => i.def === 'lever').length;
        if (c('hz_current') > 0 && lever > 1) expect.fail('more than one wheel');
        if (c('hz_current') === 0) expect(lever).toBe(0);
        o.lanes += c('hz_current') / 50;
        o.flood += c('hz_flood') / 50;
        o.basins += c('hz_electrified_water') / 50;
        o.rafts += c('hz_moving_platform') / 50;
        o.levers += lever / 50;
        o.all += (l.hazards.length - c('hz_deep_water')) / 50;
      }
      return o;
    };
    for (const t of VR.themes) expect(per(t, 'combat', 1).all, t).toBe(0);
    const locks = per('vr_kronschleusen', 'combat', 5);
    expect(locks.lanes).toBeGreaterThan(0.8);
    expect(locks.levers).toBeGreaterThan(0.5);
    const lanes = per('vr_ertrunkene_gassen', 'combat', 5);
    expect(lanes.flood).toBeGreaterThan(0.35);
    expect(lanes.flood).toBeLessThan(0.65);
    const works = per('vr_kanalwerk', 'combat', 5);
    expect(works.basins).toBeGreaterThan(2);
    const hall = per('vr_thronhalle', 'combat', 5);
    expect(hall.flood).toBeGreaterThan(0.45);
    for (const t of ['vr_ertrunkene_gassen', 'vr_thronhalle', 'vr_hofgaerten']) expect(per(t, 'elite', 5).all, t).toBeGreaterThan(per(t, 'combat', 5).all + 0.5);
  }, 60000);

  it('basins of a room never charge at the same moment', () => {
    for (let s = 1; s <= 60; s++) {
      const l = make({ roomType: 'elite', seed: s * 37, theme: 'vr_kanalwerk' });
      const ph = l.hazards.filter((h) => h.def === 'hz_electrified_water').map((h) => (h.phase ?? 0) % 6);
      for (let i = 0; i < ph.length; i++) for (let k = 0; k < i; k++) expect(Math.abs(ph[i] - ph[k])).toBeGreaterThan(1);
    }
  });
});
