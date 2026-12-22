/**
 * Room generator of the Abgrund: validity over many seeds for every theme, room type, staging and arena, the composition
 * rules (outline, landmark, flank, cover, breakables, finds), theme shares and the hazard quotas of the region document.
 */
import { describe, expect, it } from 'vitest';
import type { RoomType } from '../../../../../src/shared/ids';
import { Tile, type RoomLayout } from '../../../../../src/sim/api';
import { tileBlocksMove } from '../../../../../src/sim/movement';
import { edgeField } from '../../../../../src/sim/world/dressing';
import { roomMeta, type RoomRequest } from '../../../../../src/sim/world/roomgen';
import { cellOf, isBreakable, propRadius, reach, validateRoom, walkMask } from '../../../../../src/sim/world/validate';
import { AB_THEMES, DB, room } from './kit';

const make = (o: Partial<RoomRequest> & { roomType: RoomType; seed: number }): RoomLayout => room({ roomId: o.seed & 63, exits: 1 + (o.seed % 3), ...o });
const walk = (l: RoomLayout, i: number): boolean => !tileBlocksMove(l.tiles[i], false);
const TYPES: RoomType[] = ['start', 'combat', 'elite', 'treasure', 'merchant', 'event', 'shrine', 'secret', 'challenge', 'rest', 'puzzle', 'story'];
const STORY = ['echo_bridge', 'floating_ruin', 'chain_pit', 'mirror_hall', 'pulpit_void', 'pulpit_void_after'];
const EVENT = ['echo_bridge', 'floating_altar', 'twin_doors', 'whisper_niche', 'lantern_edge', 'unknown'];
const PUZZLE = [undefined, 'plates', 'crystals'];
const FIRM: number[] = [Tile.Floor, Tile.FloorAlt];
const count = (l: RoomLayout, t: number): number => l.tiles.reduce((n, v) => n + (v === t ? 1 : 0), 0);
const props = (l: RoomLayout, id: string): number => l.props.filter((p) => p.def === id).length;
const hz = (l: RoomLayout, id: string): number => l.hazards.filter((h) => h.def === id).length;

function check(l: RoomLayout, where: string, errs: string[]): void {
  const meta = roomMeta(l);
  for (const e of validateRoom(l, meta)) errs.push(`${where}: ${e}`);
  for (const w of meta.warnings) if (!w.startsWith('repair')) errs.push(`${where}: ${w}`);
  for (const t of l.tiles) if (t === Tile.Lava || t === Tile.Water || t === Tile.Sand) errs.push(`${where}: foreign tile ${t}`);
  // polished lanes are a thing of the mirror hall (and of the light puzzle with its crystals)
  if (l.theme !== 'ab_spiegelhalle' && meta.variant !== 'crystals' && count(l, Tile.Ice) > 0) errs.push(`${where}: a mirror lane under the open sky`);
  for (const p of l.props) if (!DB.props.find(p.def)) errs.push(`${where}: unknown prop ${p.def}`);
  for (const h of l.hazards) if (!DB.hazards.find(h.def)) errs.push(`${where}: unknown hazard ${h.def}`);
  if (l.lights.length > 40) errs.push(`${where}: ${l.lights.length} lights`);
  if (l.w > 52 || l.h > 40) errs.push(`${where}: ${l.w}×${l.h}`);
  // spawns, doors and entry points stand on firm ground
  for (const p of [...l.spawns, ...meta.exits]) if (!FIRM.includes(l.tiles[cellOf(l, p)])) errs.push(`${where}: door or spawn on tile ${l.tiles[cellOf(l, p)]}`);
  for (const p of meta.enemySpawns) if (l.tiles[cellOf(l, p)] === Tile.Cracked) errs.push(`${where}: enemy on brittle ground`);
  for (const p of meta.enemySpawns) for (const s of l.spawns) if (Math.hypot(p.x - s.x, p.y - s.y) < 6) errs.push(`${where}: enemy ${Math.hypot(p.x - s.x, p.y - s.y).toFixed(1)} m from a player`);
  // what breaks is never the only way
  const firm = walkMask(l, meta.gates.flatMap((g) => g.cells).concat(meta.secretWalls.flatMap((s) => s.cells)), true);
  for (let i = 0; i < firm.length; i++) if (l.tiles[i] === Tile.Cracked) firm[i] = 0;
  const seen = reach(l, firm, l.spawns[0]);
  meta.exits.forEach((e, i) => {
    if (!seen[cellOf(l, e)]) errs.push(`${where}: exit ${i} only over brittle ground`);
  });
  for (const it of meta.interactables) if (/^(chest|altar|story|nook_|shrine|merchant|rest|plate|crystal|lore)/.test(it.tag)) {
    let ok = false;
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (seen[(Math.floor(it.y) + y) * l.w + Math.floor(it.x) + x]) ok = true;
    if (!ok) errs.push(`${where}: ${it.tag} cut off once the floor has broken`);
  }
  // teleport fields come in pairs and keep away from the rim
  const fields = l.hazards.filter((h) => h.def === 'hz_teleport_field');
  if (fields.length % 2) errs.push(`${where}: ${fields.length} teleport fields`);
  for (const h of fields) for (const s of [...l.spawns, ...meta.exits]) if (Math.hypot(h.x - s.x, h.y - s.y) < 2.4) errs.push(`${where}: teleport field on a door or spawn`);
}

describe('validity', () => {
  for (const theme of AB_THEMES) {
    it(`${theme}: every room type is valid for many seeds`, () => {
      const errs: string[] = [];
      for (const roomType of TYPES) {
        const n = roomType === 'combat' || roomType === 'elite' ? 60 : 18;
        for (let s = 1; s <= n; s++) {
          const staging = roomType === 'story' ? STORY[s % STORY.length] : roomType === 'event' ? EVENT[s % EVENT.length] : undefined;
          const variant = roomType === 'story' && s % 2 === 0 ? 'npc' : roomType === 'puzzle' ? PUZZLE[s % PUZZLE.length] : undefined;
          const l = make({ roomType, seed: s * 7919 + roomType.length, theme, staging, variant, layer: s % 10, expeditionId: `ab_exp${1 + (s % 3)}`, secretExit: s % 5 === 0 && staging !== 'pulpit_void_after' });
          const at = `${roomType}/${staging ?? ''}/${s}`;
          check(l, at, errs);
          const m = roomMeta(l);
          if (roomType === 'combat' || roomType === 'elite') {
            expect(l.theme).toBe(theme);
            if (m.enemySpawns.length < 7) errs.push(`${at}: ${m.enemySpawns.length} entry points`);
          }
          if (m.exits.length !== 1 + ((s * 7919 + roomType.length) % 3)) errs.push(`${at}: ${m.exits.length} exits`);
          if (s % 5 === 0 && staging !== 'pulpit_void_after' && !m.secretExit) errs.push(`${at}: no hidden exit`);
        }
      }
      expect(errs.slice(0, 12)).toEqual([]);
    }, 120000);
  }

  it('the arenas are valid and carry every tag the fights need', () => {
    const errs: string[] = [];
    const common = ['boss', 'center', 'exit', 'p1', 'p2'];
    const need: Record<string, string[]> = {
      arena_risswandler: [...common, 'half_a', 'half_b', ...[0, 1, 2].flatMap((i) => [`tp_${i}a`, `tp_${i}b`])],
      arena_spiegelzwilling: [...common, 'twin_a', 'twin_b', 'echo'],
      arena_stimme_der_leere: [...common, 'pipes', 'crystal_l', 'crystal_r', ...[1, 2, 3, 4, 5, 6].map((i) => `chain${i}`), ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [`seg_i${i}`, `seg_o${i}`])],
    };
    for (const [arena, tags] of Object.entries(need)) {
      for (let s = 1; s <= 12; s++) {
        const l = make({ roomType: arena === 'arena_stimme_der_leere' ? 'boss' : 'miniboss', seed: s, arena, exits: 1 });
        check(l, `${arena}/${s}`, errs);
        for (const t of tags) if (!l.tags[t]) errs.push(`${arena}: no tag ${t}`);
        expect(roomMeta(l).exits.length).toBe(1);
        expect(hz(l, 'hz_void_edge')).toBe(1);
      }
    }
    expect(errs.slice(0, 12)).toEqual([]);
    const riss = make({ roomType: 'miniboss', seed: 5, arena: 'arena_risswandler' });
    expect(hz(riss, 'hz_teleport_field')).toBe(6);
    const halle = make({ roomType: 'miniboss', seed: 5, arena: 'arena_spiegelzwilling' });
    // six by four plates of glass, none of them under the door or the spawns; the outline is no rectangle
    expect([props(halle, 'ab_mirror_slab'), hz(halle, 'hz_shifting_arena'), count(halle, Tile.Pit)]).toEqual([4, 24, 0]);
    expect(props(halle, 'ab_mirror_broken')).toBe(6);
    expect(box(halle).steps).toBeGreaterThanOrEqual(12);
    expect(box(halle).fill).toBeLessThan(0.8);
    // the pulpit offers no cover, and the ways to both crystals are equally long
    const kanzel = make({ roomType: 'boss', seed: 5, arena: 'arena_stimme_der_leere' });
    expect(kanzel.props.filter((p) => propRadius(p.def) > 0 && walk(kanzel, cellOf(kanzel, p)) && !p.def.startsWith('ab_song'))).toEqual([]);
    const t = kanzel.tags;
    expect(Math.hypot(t.crystal_l.x - t.center.x, t.crystal_l.y - t.center.y)).toBeCloseTo(Math.hypot(t.crystal_r.x - t.center.x, t.crystal_r.y - t.center.y), 1);
    // afterwards a part of the pulpit is gone
    const after = make({ roomType: 'story', staging: 'pulpit_void_after', seed: 5 });
    expect(count(after, Tile.Pit)).toBeGreaterThan(count(kanzel, Tile.Pit) + 80);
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
  for (const theme of AB_THEMES) {
    it(`${theme}: outline, landmark, flank, cover, breakables, finds`, () => {
      const errs: string[] = [];
      const n = [0, 0];
      const cells = [0, 0];
      let flank = 0;
      let finds = 0;
      const N = 48;
      const hall = theme === 'ab_spiegelhalle';
      for (let s = 1; s <= N; s++) {
        const l = make({ roomType: s % 3 === 0 ? 'elite' : 'combat', seed: s * 104729, theme });
        const b = box(l);
        const at = `${theme}/${s} (${l.w}×${l.h})`;
        if (b.fill > 0.88) errs.push(`${at}: fills ${b.fill.toFixed(2)}`);
        if (b.steps < 7) errs.push(`${at}: outline ${b.steps}`);
        const lm = l.tags.landmark;
        if (!lm) errs.push(`${at}: no landmark`);
        else if (!l.props.some((p) => propRadius(p.def) > 0 && Math.hypot(p.x - lm.x, p.y - lm.y) < 4)) errs.push(`${at}: landmark without anything standing there`);
        if (l.props.length > 360) errs.push(`${at}: ${l.props.length} props`);
        const smash = l.props.filter((p) => isBreakable(p.def)).length;
        if (smash < 3) errs.push(`${at}: ${smash} breakables`);
        const solid = l.props.filter((p) => propRadius(p.def) > 0 && walk(l, cellOf(l, p))).length;
        if (solid < 7) errs.push(`${at}: only ${solid} solid pieces`);
        if (emptiest(l) > 190) errs.push(`${at}: ${emptiest(l)} m² of nothing`);
        if (new Set(Array.from(l.tiles)).size < 3) errs.push(`${at}: one kind of ground`);
        // open to the void or closed all around, never both
        if (hall !== (count(l, Tile.Pit) === 0)) errs.push(`${at}: ${count(l, Tile.Pit)} cells of void`);
        if (around(l)) flank++;
        if (roomMeta(l).interactables.some((i) => i.tag.startsWith('nook_'))) finds++;
        const edge = edgeField(l);
        for (let i = 0; i < edge.length; i++) if (edge[i] > 0) cells[edge[i] <= 2 ? 0 : 1]++;
        for (const p of l.props) {
          const e = edge[cellOf(l, p)];
          if (e > 0) n[e <= 2 ? 0 : 1]++;
        }
      }
      expect(errs.slice(0, 12)).toEqual([]);
      // the middle stays free; islands are nearly all edge, and in the mirror hall the glass stands in the middle
      const lean = hall ? 0.5 : theme === 'ab_schwebende_ruinen' ? 0.9 : 1.1;
      expect(n[0] / cells[0] / (n[1] / cells[1])).toBeGreaterThan(lean);
      expect(flank / N).toBeGreaterThan(0.7);
      expect(finds / N).toBeGreaterThan(0.4);
    }, 120000);
  }
});

describe('themes and hazards', () => {
  const share = (exp: string | undefined, layer: number): Record<string, number> => {
    const n: Record<string, number> = {};
    for (let s = 1; s <= 150; s++) {
      const t = make({ roomType: 'combat', seed: s * 31, expeditionId: exp, layer }).theme;
      n[t] = (n[t] ?? 0) + 1 / 150;
    }
    return n;
  };
  it('the expeditions visit their themes in the documented shares', () => {
    const near = (got: Record<string, number>, want: Record<string, number>): void => {
      expect(Object.keys(got).sort()).toEqual(Object.keys(want).sort());
      for (const k of Object.keys(want)) expect(Math.abs(got[k] - want[k]), k).toBeLessThan(0.09);
    };
    near(share('ab_exp1', 5), { ab_rand: 0.6, ab_schwebende_ruinen: 0.4 });
    near(share('ab_exp2', 2), { ab_kettengrube: 0.65, ab_schwebende_ruinen: 0.35 });
    near(share('ab_exp2', 6), { ab_kettengrube: 0.45, ab_schwebende_ruinen: 0.25, ab_spiegelhalle: 0.3 });
    near(share('ab_exp3', 5), { ab_kanzel: 0.5, ab_spiegelhalle: 0.25, ab_kettengrube: 0.25 });
    expect(Object.keys(share('free', 5)).length).toBe(5);
  }, 120000);

  it('hazards belong to their themes', () => {
    const seen: Record<string, Set<string>> = {};
    for (const theme of AB_THEMES) {
      seen[theme] = new Set();
      for (let s = 1; s <= 36; s++) {
        const l = make({ roomType: s % 4 === 0 ? 'elite' : 'combat', seed: s * 911, theme, layer: 5, expeditionId: `ab_exp${1 + (s % 3)}` });
        const at = `${theme}/${s}`;
        for (const h of l.hazards) seen[theme].add(h.def);
        expect(hz(l, 'hz_void_edge'), at).toBe(1);
        expect(hz(l, 'hz_gravity_shift'), at).toBeLessThanOrEqual(1);
        expect(hz(l, 'hz_teleport_field'), at).toBeLessThanOrEqual(6);
        expect(hz(l, 'hz_distortion'), at).toBeLessThanOrEqual(2);
        expect(hz(l, 'hz_echo_zone'), at).toBeLessThanOrEqual(2);
        expect(props(l, 'ab_echo_bell'), `${at} bells`).toBe(hz(l, 'hz_echo_zone'));
        if (props(l, 'ab_gravity_pylon')) expect(hz(l, 'hz_gravity_shift'), `${at} pylon without shift`).toBe(1);
        // a fading panel never carries anything that stands
        for (const h of l.hazards) if (h.def === 'hz_shifting_arena') expect(l.props.filter((p) => propRadius(p.def) > 0 && Math.abs(p.x - h.x) < h.r && Math.abs(p.y - h.y) < (h.h ?? h.r)), at).toEqual([]);
      }
    }
    expect(seen.ab_schwebende_ruinen).toContain('hz_teleport_field');
    expect(seen.ab_kettengrube).toContain('hz_gravity_shift');
    expect(seen.ab_spiegelhalle).toContain('hz_shifting_arena');
    expect(seen.ab_spiegelhalle).toContain('hz_echo_zone');
    expect(seen.ab_spiegelhalle).not.toContain('hz_gravity_shift');
    expect(seen.ab_kanzel).toContain('hz_gravity_shift');
    // quiet rooms: the rim and nothing else
    for (const roomType of ['start', 'merchant', 'rest', 'event', 'shrine'] as const) for (let s = 1; s <= 12; s++) for (const h of make({ roomType, seed: s }).hazards) expect(h.def).toBe('hz_void_edge');
  }, 120000);

  it('soul puzzle: the way north does not exist until it is opened', () => {
    for (let s = 1; s <= 16; s++) {
      const l = make({ roomType: 'puzzle', seed: s, variant: s % 2 ? 'plates' : 'crystals' });
      const m = roomMeta(l);
      expect(m.gates.length).toBe(1);
      const from = l.spawns[0];
      const shut = reach(l, walkMask(l), from);
      const open = walkMask(l, m.gates[0].cells);
      expect(shut[cellOf(l, m.exits[0])], `seed ${s}: open from the start`).toBe(0);
      expect(reach(l, open, from)[cellOf(l, m.exits[0])], `seed ${s}: closed for ever`).toBe(1);
      for (const c of m.gates[0].cells) expect(l.tiles[c]).toBe(Tile.Pit);
    }
  });
});
