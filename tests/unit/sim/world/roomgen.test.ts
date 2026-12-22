/**
 * Room generators: validity for any seed (reachability for a 0.45 m circle, exits free of props, enemy spawn
 * distance, size bounds) over 300 seeds × themes × room types, staging contents per room type, arenas.
 */
import { describe, expect, it } from 'vitest';
import '../../../../src/data/content/core';
import '../../../../src/data/content/world';
import { DB, finalizeRegistry } from '../../../../src/data/registry';
import type { RoomType } from '../../../../src/shared/ids';
import { Tile } from '../../../../src/sim/api';
import '../../../../src/sim/world';
import { FW_THEMES } from '../../../../src/sim/world/gen_fluesterwald';
import { generateRoom, getArena, getRoomGen, roomMeta, type RoomRequest } from '../../../../src/sim/world/roomgen';
import { ENEMY_SPAWN_MIN_DIST, PLAYER_R, propRadius, validateRoom } from '../../../../src/sim/world/validate';
import { ROOM_MAX_H, ROOM_MAX_W, ROOM_MIN_H, ROOM_MIN_W } from '../../../../src/sim/world/toolkit';
import { circleBlocked } from '../../../../src/sim/movement';

finalizeRegistry();

const FW = DB.regions.get('fluesterwald');
const SEEDS = 300;
const ROOM_TYPES: RoomType[] = ['start', 'combat', 'elite', 'treasure', 'merchant', 'event', 'shrine', 'secret', 'challenge', 'rest', 'puzzle', 'story'];
const FW_PROP_IDS = new Set([
  'fw_tree_giant', 'fw_tree', 'fw_tree_dead', 'fw_stump', 'fw_rock', 'fw_rock_mossy', 'fw_ruin_pillar', 'fw_ruin_pillar_broken', 'fw_ruin_wall', 'fw_ruin_arch',
  'fw_statue', 'fw_glowshroom', 'fw_glowflower', 'fw_fern', 'fw_bush', 'fw_roots', 'fw_log', 'fw_lantern', 'fw_bramble', 'fw_sporepod', 'urn', 'crate', 'campfire', 'banner', 'bones', 'tent',
]);
const FW_HAZARD_IDS = new Set(['hz_poison_plant', 'hz_grasping_roots', 'hz_dark_zone', 'hz_spore_cloud']);

function req(roomType: RoomType, seed: number, over: Partial<RoomRequest> = {}): RoomRequest {
  return { scene: 'fluesterwald', region: FW, roomType, seed, roomId: seed % 12, exits: 1 + (seed % 3), ...over };
}

function check(r: RoomRequest): string[] {
  const l = generateRoom(r);
  const meta = roomMeta(l);
  const errs = validateRoom(l, meta).concat(meta.warnings.filter((w) => w.startsWith('unreachable')));
  const where = `${r.roomType}/${l.theme}/seed ${r.seed}`;
  if (l.w < ROOM_MIN_W || l.h < ROOM_MIN_H || l.w > ROOM_MAX_W || l.h > ROOM_MAX_H) errs.push('size');
  if (meta.exits.length !== r.exits) errs.push(`exits ${meta.exits.length} != ${r.exits}`);
  if (!!meta.secretExit !== !!r.secretExit) errs.push('secret exit mismatch');
  for (const s of l.spawns) if (circleBlocked(l, s.x, s.y, PLAYER_R, false)) errs.push('spawn inside a wall');
  for (const p of l.props) {
    if (r.region === FW && !FW_PROP_IDS.has(p.def)) errs.push(`unknown prop ${p.def}`);
    if (!DB.props.has(p.def)) errs.push(`unregistered prop ${p.def}`);
    // blocking props never stand on a player spawn
    for (const s of l.spawns) if (propRadius(p.def) > 0 && Math.hypot(p.x - s.x, p.y - s.y) < propRadius(p.def) * p.scale + PLAYER_R) errs.push(`prop ${p.def} on spawn`);
  }
  for (const h of l.hazards) {
    if (r.region === FW && !FW_HAZARD_IDS.has(h.def)) errs.push(`unknown hazard ${h.def}`);
    if (h.x < 1 || h.y < 1 || h.x > l.w - 1 || h.y > l.h - 1) errs.push('hazard outside');
  }
  for (const it of meta.interactables) if (!DB.interactables.has(it.def)) errs.push(`unregistered interactable ${it.def}`);
  for (const e of meta.enemySpawns) for (const s of l.spawns) if (Math.hypot(e.x - s.x, e.y - s.y) < ENEMY_SPAWN_MIN_DIST) errs.push('enemy spawn too close');
  if (['combat', 'elite', 'challenge'].includes(r.roomType) && meta.enemySpawns.length < 4) errs.push(`only ${meta.enemySpawns.length} enemy spawn points`);
  for (const k of Object.keys(l.tags)) if (!Number.isFinite(l.tags[k].x) || !Number.isFinite(l.tags[k].y)) errs.push(`tag ${k} not finite`);
  return errs.map((e) => `${where}: ${e}`);
}

describe('Flüsterwald generator', () => {
  it('is registered together with the generic generator and the arenas', () => {
    expect(getRoomGen('gen_fluesterwald')).toBeTypeOf('function');
    expect(getRoomGen('gen_generic')).toBeTypeOf('function');
    for (const id of ['arena_generic', 'arena_waldhueter', 'arena_fluesterwald']) expect(getArena(id), id).toBeTypeOf('function');
    expect(FW_THEMES.map((t) => t.id)).toEqual(FW.themes);
  });

  for (const theme of FW_THEMES) {
    it(`theme ${theme.id}: every room type is valid for ${SEEDS} seeds`, () => {
      const errs: string[] = [];
      for (let s = 1; s <= SEEDS; s++) {
        for (const rt of ROOM_TYPES) {
          const seed = (s * 2654435761 + rt.length * 97) >>> 0;
          errs.push(...check(req(rt, seed, { theme: theme.id, secretExit: s % 7 === 0 && rt !== 'puzzle' })));
          if (errs.length > 20) break;
        }
      }
      expect(errs).toEqual([]);
    }, 240000);
  }

  it('is deterministic per seed and varies between seeds', () => {
    const a = generateRoom(req('combat', 4242, { theme: 'lichtung' }));
    const b = generateRoom(req('combat', 4242, { theme: 'lichtung' }));
    const c = generateRoom(req('combat', 4243, { theme: 'lichtung' }));
    expect(Array.from(a.tiles)).toEqual(Array.from(b.tiles));
    expect(a.props).toEqual(b.props);
    expect(a.hazards).toEqual(b.hazards);
    expect(Array.from(c.tiles)).not.toEqual(Array.from(a.tiles));
  });

  it('themes carry their signature features', () => {
    let water = 0;
    let dark = 0;
    let secrets = 0;
    let roots = 0;
    for (let s = 1; s <= 40; s++) {
      const sumpf = generateRoom(req('combat', s, { theme: 'sumpf' }));
      for (let i = 0; i < sumpf.tiles.length; i++) if (sumpf.tiles[i] === Tile.Water) water++;
      const hain = generateRoom(req('combat', s, { theme: 'dunkelhain' }));
      expect(hain.darkness).toBe(1);
      dark += hain.hazards.filter((h) => h.def === 'hz_dark_zone').length;
      secrets += roomMeta(hain).secretWalls.length;
      roots += generateRoom(req('combat', s, { theme: 'wurzelpfad' })).hazards.filter((h) => h.def === 'hz_grasping_roots').length;
      expect(generateRoom(req('combat', s, { theme: 'lichtung' })).darkness).toBe(0);
    }
    expect(water).toBeGreaterThan(400);
    expect(dark).toBeGreaterThan(60);
    expect(secrets).toBeGreaterThan(10); // hidden paths
    expect(roots).toBeGreaterThan(60);
  });
});

describe('room type staging', () => {
  const tagsOf = (rt: RoomType, seed: number, over: Partial<RoomRequest> = {}) => {
    const l = generateRoom(req(rt, seed, over));
    return { l, meta: roomMeta(l), tags: roomMeta(l).interactables.map((i) => `${i.tag}:${i.def}`) };
  };

  it('places the interactables every room type needs', () => {
    for (let s = 1; s <= 30; s++) {
      expect(tagsOf('merchant', s).tags).toContain('merchant:merchant');
      expect(tagsOf('shrine', s).tags).toContain('shrine:shrine');
      expect(tagsOf('event', s).tags).toContain('altar:altar');
      expect(tagsOf('challenge', s).tags).toContain('altar:altar');
      expect(tagsOf('challenge', s).meta.anchors.chest).toBeDefined();
      expect(tagsOf('secret', s).tags).toEqual(expect.arrayContaining(['chest:chest_rich', 'lore0:lore_tablet']));
      const rest = tagsOf('rest', s);
      expect(rest.tags.some((t) => t === 'rest:fountain' || t === 'rest:campfire_rest')).toBe(true);
      const tr = tagsOf('treasure', s);
      expect(tr.tags.some((t) => t.startsWith('chest:chest'))).toBe(true);
      expect(['plain', 'rich', 'cursed']).toContain(tr.meta.variant);
      expect(tagsOf('story', s, { variant: 'npc', staging: 'camp' }).tags).toEqual(expect.arrayContaining(['story:npc_spot', 'lore0:lore_tablet', 'lore1:lore_tablet']));
      expect(tagsOf('story', s, { staging: 'vision' }).tags).toContain('story:memory_echo');
      expect(tagsOf('start', s).meta.anchors.portal).toBeDefined();
    }
    expect(tagsOf('treasure', 5, { variant: 'cursed' }).tags).toContain('chest:chest_cursed');
  });

  it('builds all three puzzle variants with a closed gate in front of the exits', () => {
    for (const variant of ['plates', 'barrier', 'crystals']) {
      for (let s = 1; s <= 40; s++) {
        const { l, meta, tags } = tagsOf('puzzle', s * 13, { variant });
        expect(meta.variant).toBe(variant);
        expect(meta.gates.some((g) => g.tag === 'gate')).toBe(true);
        for (const g of meta.gates) for (const c of g.cells) expect(l.tiles[c]).toBe(Tile.Wall);
        expect(tags).toContain('chest:chest');
        if (variant === 'plates') {
          expect(tags).toEqual(expect.arrayContaining(['plate1:plate', 'plate2:plate']));
          const p1 = meta.anchors.plate1;
          const p2 = meta.anchors.plate2;
          expect(Math.hypot(p1.x - p2.x, p1.y - p2.y)).toBeGreaterThan(8);
        } else if (variant === 'barrier') {
          expect(tags).toEqual(expect.arrayContaining(['plate1:plate', 'lever:lever', 'barrier:gate']));
          expect(meta.gates.length).toBe(2);
        } else {
          expect(tags).toEqual(expect.arrayContaining(['crystal1:soul_crystal', 'crystal2:soul_crystal']));
        }
        expect(validateRoom(l, meta)).toEqual([]);
      }
    }
  });

  it('prepares hidden exits behind secret walls', () => {
    for (let s = 1; s <= 60; s++) {
      const { l, meta } = tagsOf('combat', s * 31, { secretExit: true });
      expect(meta.secretExit).not.toBeNull();
      expect(meta.secretWalls.some((w) => w.kind === 'exit')).toBe(true);
      expect(l.tags.exit_secret).toBeDefined();
      expect(meta.interactables.some((i) => i.def === 'secret_wall')).toBe(true);
    }
  });
});

describe('arenas', () => {
  it('arena_waldhueter is large and tags runes, roots, boss and seal', () => {
    for (let s = 1; s <= 60; s++) {
      const l = generateRoom(req('boss', s, { arena: 'arena_waldhueter', exits: 1 }));
      const meta = roomMeta(l);
      expect([l.w, l.h]).toEqual([52, 40]);
      for (const t of ['rune1', 'rune2', 'rune3', 'rune4', 'boss', 'seal', 'center', 'exit0', 'root1', 'root8']) expect(l.tags[t], t).toBeDefined();
      expect(meta.interactables.filter((i) => i.def === 'rune_stone').length).toBe(4);
      const runes = [1, 2, 3, 4].map((i) => l.tags[`rune${i}`]);
      for (let i = 0; i < 4; i++) for (let k = i + 1; k < 4; k++) expect(Math.hypot(runes[i].x - runes[k].x, runes[i].y - runes[k].y)).toBeGreaterThan(12);
      expect(l.hazards.every((h) => h.def === 'hz_grasping_roots')).toBe(true);
      expect(l.hazards.length).toBeGreaterThanOrEqual(2);
      expect(validateRoom(l, meta)).toEqual([]);
      expect(Math.hypot(l.tags.boss.x - l.spawns[0].x, l.tags.boss.y - l.spawns[0].y)).toBeGreaterThan(12);
    }
  });

  it('warden arenas of the forest and one arena per region: open heart, all tags, valid', () => {
    const cases: [string, 'miniboss' | 'boss', string][] = [['fluesterwald', 'miniboss', 'arena_dornenkoenigin'], ['fluesterwald', 'miniboss', 'arena_hohler_ritter']];
    for (const r of DB.regions.all()) for (const rt of ['miniboss', 'boss'] as const) cases.push([r.id, rt, `arena_${r.id}`]);
    for (const [regionId, roomType, arena] of cases) {
      const region = DB.regions.all().find((r) => r.id === regionId)!;
      expect(getArena(arena), arena).toBeTypeOf('function');
      for (let s = 1; s <= 25; s++) {
        const l = generateRoom({ scene: region.id, region, roomType, seed: s * 911, roomId: 9, exits: 1, arena });
        expect(validateRoom(l, roomMeta(l)), `${arena}/${s}`).toEqual([]);
        for (const t of ['center', 'boss', 'seal', 'exit0']) expect(l.tags[t], `${arena} ${t}`).toBeDefined();
        // nothing solid within 4 m of the centre: telegraphs stay readable
        const c = l.tags.center;
        for (const p of l.props) if (propRadius(p.def) > 0) expect(Math.hypot(p.x - c.x, p.y - c.y), `${arena}/${s} ${p.def}`).toBeGreaterThan(4);
      }
    }
    // his charge needs something to crash into
    const hall = generateRoom({ scene: 'fluesterwald', region: FW, roomType: 'miniboss', seed: 3, roomId: 9, exits: 1, arena: 'arena_hohler_ritter' });
    expect(hall.props.filter((p) => p.def === 'fw_ruin_pillar').length).toBeGreaterThanOrEqual(6);
  });

  it('unknown arena ids fall back: region arena for wardens, generic circle otherwise', () => {
    for (let s = 1; s <= 60; s++) {
      const warden = generateRoom(req('miniboss', s, { exits: 1 }));
      expect(warden.theme).toBe('lichtung');
      expect(validateRoom(warden, roomMeta(warden))).toEqual([]);
      const generic = generateRoom({ scene: 'aschelande', region: null, roomType: 'boss', seed: s, roomId: 9, exits: 1, arena: 'arena_does_not_exist' });
      expect([generic.w, generic.h]).toEqual([46, 36]);
      expect(generic.tags.boss).toBeDefined();
      expect(validateRoom(generic, roomMeta(generic))).toEqual([]);
      const mb = generateRoom({ scene: 'aschelande', region: null, roomType: 'miniboss', seed: s, roomId: 9, exits: 1 });
      expect([mb.w, mb.h]).toEqual([40, 30]);
      expect(validateRoom(mb, roomMeta(mb))).toEqual([]);
    }
  });
});

describe('generic generator', () => {
  it('produces valid rooms for every registered region and without any region', () => {
    const errs: string[] = [];
    const regions = [...DB.regions.all().filter((r) => r.id !== 'fluesterwald'), null];
    for (const region of regions) {
      for (let s = 1; s <= 50; s++) {
        for (const rt of ROOM_TYPES) {
          const seed = (s * 40503 + rt.length * 131) >>> 0;
          const r: RoomRequest = { scene: region ? region.id : 'training', region, roomType: rt, seed, roomId: s % 10, exits: 1 + (s % 3), secretExit: s % 9 === 0 && rt !== 'puzzle' };
          errs.push(...check(r));
        }
        if (errs.length > 20) break;
      }
    }
    expect(errs).toEqual([]);
  }, 240000);

  it('uses the props and placeable hazards of the region', () => {
    const al = DB.regions.get('aschelande');
    const seen = new Set<string>();
    for (let s = 1; s <= 30; s++) for (const p of generateRoom({ scene: 'aschelande', region: al, roomType: 'combat', seed: s, roomId: 1, exits: 2 }).props) seen.add(p.def);
    const regional = [...seen].filter((id) => DB.props.get(id).region === 'aschelande');
    expect(regional.length).toBeGreaterThan(3);
    for (const id of seen) expect(['aschelande', undefined]).toContain(DB.props.get(id).region);
  });
});
