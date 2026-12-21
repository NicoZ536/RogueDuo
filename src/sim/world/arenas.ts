/**
 * Arena generators (boss and seal-warden rooms), registered by id with `registerArena`:
 *   'arena_generic'       circular fallback for unknown arena ids (smaller for wardens)
 *   'arena_fluesterwald'  forest arena used by the Flüsterwald seal wardens (`arena_<regionId>` convention)
 *   'arena_waldhueter'    the Herzbaum arena of 'boss_waldhueter': large, root hazard anchors 'root1'..'root8',
 *                         four rune stones tagged 'rune1'..'rune4', the seal behind the boss
 * Tags every arena provides: 'center', 'boss' (spawn point of the boss), 'seal', 'exit0', spawns in the south.
 */
import { Tile, type RoomLayout } from '../api';
import { addHazard, addLight, addProp, fillEllipse } from './grid';
import { GENERIC_ARENA, RoomBuilder, registerArena, type RoomRequest } from './roomgen';
import { decorateRim, placeLights, placePillars, scatterByDensity } from './toolkit';

/** Shared arena frame: elliptic floor, spawns south, one exit north, boss anchor, add spawn points. */
function arenaFrame(req: RoomRequest, w: number, h: number, theme: string, opts?: { darkness?: number; adds?: number }): RoomBuilder {
  const b = new RoomBuilder({ ...req, exits: Math.max(1, Math.min(1, req.exits || 1)) }, w, h, { theme, darkness: opts?.darkness ?? 0 });
  const l = b.l;
  fillEllipse(l, l.w / 2, l.h / 2, l.w / 2 - 2.5, l.h / 2 - 2.5, Tile.Floor);
  b.spawnsAndExits();
  const c = l.tags.center;
  const boss = b.anchor('boss', c.x, Math.max(8, c.y - l.h * 0.14), 3);
  b.meta.anchors.seal = { x: boss.x, y: Math.max(4.5, boss.y - l.h * 0.2) };
  b.enemySpawns(opts?.adds ?? 8);
  return b;
}

function finishArena(b: RoomBuilder): RoomLayout {
  const l = b.finish();
  l.tags.boss = { ...b.meta.anchors.boss };
  l.tags.seal = { ...b.meta.anchors.seal };
  return l;
}

registerArena(GENERIC_ARENA, (req) => {
  const boss = req.roomType === 'boss';
  const b = arenaFrame(req, boss ? 46 : 40, boss ? 36 : 30, req.theme ?? 'arena');
  const l = b.l;
  // four cover pillars on the diagonals
  const c = l.tags.center;
  const rx = l.w * 0.24;
  const ry = l.h * 0.22;
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    placePillars(l, c.x + sx * rx, c.y + sy * ry, 0, 0, 1000, 1000, b.keepOut, 1);
  }
  b.refreshMask();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addLight(l, c.x + Math.cos(a) * (l.w / 2 - 5), c.y + Math.sin(a) * (l.h / 2 - 5), 0xffb070, 0.9, 8, 2.6, 0.15);
  }
  addLight(l, c.x, c.y, 0xfff0d0, 0.8, 12, 5);
  return finishArena(b);
});

registerArena('arena_fluesterwald', (req) => {
  const b = arenaFrame(req, 42, 32, 'lichtung', { adds: 8 });
  const l = b.l;
  const rng = b.rng;
  decorateRim(l, rng, ['fw_tree_giant', 'fw_tree', 'fw_tree_dead'], 0.5, [1, 1.5]);
  scatterByDensity(l, rng, { defs: ['fw_rock_mossy', 'fw_stump', 'fw_ruin_pillar_broken'], density: 0.45, spacing: 7, radius: 0.8 }, b.keepOut, b.area, b.mask);
  scatterByDensity(l, rng, { defs: ['fw_fern', 'fw_roots', 'fw_glowflower', 'bones'], density: 3.5, spacing: 1.6 }, b.keepOut, b.area, b.mask);
  placeLights(l, rng, 5, 0x7af0c0, 0.8, 6, b.keepOut, { prop: 'fw_glowshroom', mask: b.mask, flicker: 0.2, z: 0.6 });
  addLight(l, l.tags.center.x, l.tags.center.y, 0xd8f08a, 0.7, 14, 5);
  return finishArena(b);
});

registerArena('arena_waldhueter', (req) => {
  const b = arenaFrame(req, 52, 40, 'herzbaum', { adds: 10 });
  const l = b.l;
  const rng = b.rng;
  const c = l.tags.center;
  const boss = b.meta.anchors.boss;
  // the Herzbaum: a trunk like a castle behind the boss, the seal in its roots
  const seal = b.meta.anchors.seal;
  addProp(l, 'fw_tree_giant', seal.x, Math.max(2.5, seal.y - 2.5), { scale: 2.4, rot: 0, variant: 7 });
  addLight(l, seal.x, seal.y, 0x6fe3e1, 1.4, 10, 3);
  // four rune stones on the diagonals (co-op mechanic of the boss), each with a reserved pad
  const runes: [number, number][] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  runes.forEach(([sx, sy], i) => {
    const p = b.station('rune_stone', `rune${i + 1}`, c.x + sx * l.w * 0.3, c.y + sy * l.h * 0.24, 2);
    addLight(l, p.x, p.y, 0x8fd94a, 0.9, 5, 1.6, 0.1);
  });
  // root hazard anchor points: a ring of eight around the arena centre; every second one carries grasping roots
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const p = b.anchor(`root${i + 1}`, c.x + Math.cos(a) * l.w * 0.2, c.y + Math.sin(a) * l.h * 0.2, 0);
    addProp(l, 'fw_roots', p.x, p.y, { rot: a, variant: i * 31 });
    const farFromSpawn = (p.x - l.spawns[0].x) ** 2 + (p.y - l.spawns[0].y) ** 2 > 81;
    if (i % 2 === 0 && farFromSpawn) addHazard(l, 'hz_grasping_roots', 'circle', p.x, p.y, 1.8, { phase: i });
  }
  decorateRim(l, rng, ['fw_tree_giant', 'fw_tree_giant', 'fw_tree'], 0.6, [1.1, 1.7]);
  scatterByDensity(l, rng, { defs: ['fw_ruin_pillar_broken', 'fw_rock_mossy'], density: 0.3, spacing: 9, radius: 0.8 }, b.keepOut, b.area, b.mask);
  scatterByDensity(l, rng, { defs: ['fw_roots', 'fw_fern', 'fw_glowflower', 'fw_glowshroom'], density: 4, spacing: 1.6 }, b.keepOut, b.area, b.mask);
  placeLights(l, rng, 6, 0xd8f08a, 0.8, 7, b.keepOut, { mask: b.mask, flicker: 0.3, z: 1.6 });
  addLight(l, boss.x, boss.y, 0xb8f0a0, 0.9, 14, 6);
  const out = finishArena(b);
  for (let i = 1; i <= 8; i++) out.tags[`root${i}`] = { ...b.meta.anchors[`root${i}`] };
  return out;
});
