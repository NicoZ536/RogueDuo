/** gen_aschelande and the three arenas: every theme × room type is valid, connected and no empty rectangle. */
import { describe, expect, it } from 'vitest';
import { DB } from '../../../../../src/data/registry';
import type { RoomType } from '../../../../../src/shared/ids';
import { Tile, type RoomLayout } from '../../../../../src/sim/api';
import { circleBlocked } from '../../../../../src/sim/movement';
import { AL_THEMES } from '../../../../../src/sim/regions/aschelande/generator';
import { cellsNamed } from '../../../../../src/sim/regions/aschelande/util';
import { generateRoom, roomMeta, type RoomRequest } from '../../../../../src/sim/world/roomgen';
import { ROOM_MAX_H, ROOM_MAX_W, ROOM_MIN_H, ROOM_MIN_W } from '../../../../../src/sim/world/toolkit';
import { ENEMY_SPAWN_MIN_DIST, PLAYER_R, propRadius, validateRoom } from '../../../../../src/sim/world/validate';
import { arenaOf, room } from './kit';

const SEEDS = 60;
const FIGHTS: RoomType[] = ['combat', 'elite', 'challenge'];
const TYPES: RoomType[] = ['start', ...FIGHTS, 'treasure', 'merchant', 'event', 'shrine', 'secret', 'rest', 'puzzle', 'story'];

/** Rooms built / rooms in which the shared repair pass had to take a prop out of the way (valid all the same). */
let rooms = 0;
let repaired = 0;
function check(r: Partial<RoomRequest>): string[] {
  const l = room(r);
  const meta = roomMeta(l);
  const errs = [...validateRoom(l, meta), ...meta.warnings.filter((w) => w.startsWith('unreachable'))];
  rooms++;
  if (meta.warnings.length > 0) repaired++;
  if (l.w < ROOM_MIN_W || l.h < ROOM_MIN_H || l.w > ROOM_MAX_W || l.h > ROOM_MAX_H) errs.push('size');
  if (meta.exits.length !== r.exits) errs.push('exits');
  if (!!meta.secretExit !== !!r.secretExit) errs.push('secret exit');
  for (const s of l.spawns) {
    if (circleBlocked(l, s.x, s.y, PLAYER_R, false)) errs.push('spawn blocked');
    if (l.tiles[Math.floor(s.y) * l.w + Math.floor(s.x)] === Tile.Lava) errs.push('spawn in lava');
  }
  for (const p of l.props) if (!DB.props.has(p.def)) errs.push(`prop ${p.def}`);
  for (const h of l.hazards) if (!DB.hazards.has(h.def)) errs.push(`hazard ${h.def}`);
  for (const i of meta.interactables) if (!DB.interactables.has(i.def)) errs.push(`interactable ${i.def}`);
  for (const e of meta.enemySpawns) for (const s of l.spawns) if (Math.hypot(e.x - s.x, e.y - s.y) < ENEMY_SPAWN_MIN_DIST) errs.push('enemy spawn too close');
  if (FIGHTS.includes(r.roomType as RoomType) && meta.enemySpawns.length < 4) errs.push('enemy spawns');
  return errs.map((e) => `${r.roomType}/${l.theme}/${r.seed}: ${e}`);
}
/** Share of its bounding box the ground fills, and how often the outline changes direction per side. */
function shape(l: RoomLayout): { fill: number; steps: number } {
  const floor = (x: number, y: number): boolean => l.tiles[y * l.w + x] !== Tile.Wall && l.tiles[y * l.w + x] !== Tile.Void;
  let x0 = l.w, x1 = 0, y0 = l.h, y1 = 0, n = 0;
  for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) if (floor(x, y)) {
    n++;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  let steps = 0;
  let prev = -1;
  for (let x = x0; x <= x1; x++) {
    let top = y0;
    while (top <= y1 && !floor(x, top)) top++;
    if (prev >= 0 && top !== prev) steps++;
    prev = top;
  }
  return { fill: n / ((x1 - x0 + 1) * (y1 - y0 + 1)), steps };
}

describe('gen_aschelande', () => {
  it('knows every theme of the region', () => {
    expect(AL_THEMES.map((t) => t.id).sort()).toEqual([...DB.regions.get('aschelande').themes].sort());
  });
  for (const theme of AL_THEMES) {
    it(`${theme.id}: every room type is valid for ${SEEDS} seeds, repairs are rare`, () => {
      rooms = repaired = 0;
      const errs: string[] = [];
      for (let s = 1; s <= SEEDS && errs.length < 12; s++) for (const roomType of TYPES) errs.push(...check({ roomType, theme: theme.id, seed: (s * 2654435761 + roomType.length * 97) >>> 0, roomId: s % 12, exits: 1 + (s % 3), secretExit: s % 7 === 0 && roomType !== 'puzzle' }));
      expect(errs).toEqual([]);
      expect(rooms).toBeGreaterThanOrEqual(SEEDS * TYPES.length);
      expect(repaired / rooms).toBeLessThan(0.02);
    }, 60000);
  }
  it('every treasure, puzzle and story variant and every staging of the story beats is valid', () => {
    const jobs: Partial<RoomRequest>[] = [
      ...['plain', 'rich', 'cursed'].map((variant) => ({ roomType: 'treasure' as const, variant })),
      ...['plates', 'barrier', 'crystals'].map((variant) => ({ roomType: 'puzzle' as const, variant })),
      ...['battlefield_ash', 'camp_merchant', 'camp_hidden', 'forge_hall', 'parade_ground', 'pyre_court', 'queue_pyre', 'tally_stone', 'forge_altar', 'mail_sack', 'tally_stone_lantern'].map((staging) => ({ roomType: 'story' as const, staging })),
    ];
    const errs: string[] = [];
    for (const j of jobs) for (let seed = 1; seed <= 25; seed++) errs.push(...check({ ...j, seed, exits: 1 + (seed % 3) }));
    expect(errs).toEqual([]);
  }, 60000);
  it('lava islands never cut a side nook off (300 seeds)', () => {
    const errs: string[] = [];
    for (let i = 1; i <= 300; i++) errs.push(...check({ roomType: 'challenge', theme: 'al_lavastrom', seed: i * 7919, exits: 2 }));
    expect(errs).toEqual([]);
  }, 60000);
  it('no fight room is an empty rectangle: broken outline, landmark, things to smash, cover', () => {
    for (const theme of AL_THEMES) {
      let fill = 0;
      let steps = 0;
      const outlines = new Set<string>();
      for (let seed = 1; seed <= 40; seed++) {
        const l = room({ theme: theme.id, seed });
        const s = shape(l);
        fill += s.fill / 40;
        steps += s.steps / 40;
        outlines.add(`${l.w}x${l.h}:${s.fill.toFixed(3)}`);
        expect(l.tags.landmark, `${theme.id}/${seed}`).toBeDefined();
        expect(l.props.filter((p) => DB.props.find(p.def)?.destructible).length, `${theme.id}/${seed}: breakables`).toBeGreaterThanOrEqual(5);
        expect(l.props.filter((p) => propRadius(p.def) > 0).length, `${theme.id}/${seed}: cover`).toBeGreaterThanOrEqual(8);
        expect(l.props.length).toBeLessThanOrEqual(360);
      }
      expect(fill, theme.id).toBeLessThan(0.86);
      expect(steps, theme.id).toBeGreaterThan(5);
      expect(outlines.size, theme.id).toBeGreaterThan(36);
    }
  }, 60000);
  it('is deterministic', () => {
    for (const theme of AL_THEMES) {
      const a = room({ theme: theme.id, seed: 77 });
      const b = room({ theme: theme.id, seed: 77 });
      expect(Array.from(a.tiles)).toEqual(Array.from(b.tiles));
      expect(a.props).toEqual(b.props);
      expect(a.hazards).toEqual(b.hazards);
    }
  });
  it('the grammar of the region: lava with ways across, solid ones among them', () => {
    let rivers = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const l = room({ theme: 'al_lavastrom', seed });
      if (l.tiles.filter((t) => t === Tile.Lava).length > 40) rivers++;
      expect(l.hazards.some((h) => h.def === 'hz_lava')).toBe(true);
    }
    expect(rivers).toBeGreaterThan(24);
  });
});

describe('arenas', () => {
  const NEED: Record<string, { tags: string[]; cells: string[] }> = {
    al_mb_schlackenbestie: { tags: ['geyser1', 'geyser2', 'geyser3', 'geyser4', 'pool1', 'pool2'], cells: ['pool1', 'pool2'] },
    al_mb_aschepriester: { tags: ['heap1', 'heap2', 'heap3', 'heap4', 'mold_n', 'mold_s', 'overflow_n', 'overflow_s'], cells: ['overflow_n', 'overflow_s'] },
    boss_malgrath: { tags: ['rune1', 'rune2', 'rune3', 'rune4', 'lever1', 'lever2', 'gate1', 'gate2', 'gate3', 'gate4', 'wall_e', 'wall_n', 'wall_w', 'wall_s', 'pyre'], cells: ['channel', 'side', 'rim'] },
  };
  for (const [boss, need] of Object.entries(NEED)) {
    it(`${boss}: valid, with everything its mechanics look for`, () => {
      for (let seed = 1; seed <= 12; seed++) {
        const l = arenaOf(boss, seed);
        const meta = roomMeta(l);
        expect(validateRoom(l, meta).concat(meta.warnings)).toEqual([]);
        for (const t of ['center', 'boss', 'seal', ...need.tags]) expect(l.tags[t], t).toBeDefined();
        for (const c of need.cells) expect(cellsNamed(l, c).length, c).toBeGreaterThan(6);
        expect(Math.hypot(l.tags.boss.x - l.spawns[0].x, l.tags.boss.y - l.spawns[0].y)).toBeGreaterThan(8);
        expect(shape(l).fill).toBeLessThan(0.9);
      }
    });
  }
  it('generateRoom finds them through the region', () => {
    for (const id of ['arena_schlackenbestie', 'arena_aschepriester', 'arena_malgrath']) expect(generateRoom({ scene: 'aschelande', region: DB.regions.get('aschelande'), roomType: 'boss', arena: id, roomId: 1, exits: 1, seed: 1 }).tags.boss).toBeDefined();
  });
});
