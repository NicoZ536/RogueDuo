/**
 * Arena generators (boss and seal-warden rooms), registered by id with `registerArena`:
 *   'arena_generic'         fallback for unknown arena ids (smaller for wardens)
 *   'arena_<regionId>'      region arena used by every warden / boss without an arena of its own
 *   'arena_dornenkoenigin'  rose court: bramble hedges that can be hacked down
 *   'arena_hohler_ritter'   processional way with pillars (his charge has to crash into something)
 *   'arena_waldhueter'      the Herzbaum: large, root hazard anchors 'root1'..'root8', four rune stones tagged
 *                           'rune1'..'rune4', the seal behind the boss
 * Tags every arena provides: 'center', 'boss' (spawn point of the boss), 'seal', 'exit0', spawns in the south.
 *
 * An arena is an open heart (the inner two thirds stay clear for telegraphs) inside an irregular rim with bays,
 * the entrance in the south and the seal in the north.
 */
import { Tile, type RoomLayout } from '../api';
import { carvePlan, emptyPlan } from './compose';
import { backdrop, circle, comfortablePath, edgeField, fringe, groundPatches, paintTrail, placeCluster, placeGlow, type Cluster } from './dressing';
import { FW_CLUSTERS, FW_THEMES } from './gen_fluesterwald';
import { addHazard, addLight, addProp, type Point } from './grid';
import { REGION_LOOKS } from './region_looks';
import type { ThemeLook } from './regiongen';
import { GENERIC_ARENA, RoomBuilder, registerArena, type RoomRequest } from './roomgen';
import { placePillars } from './toolkit';

interface ArenaOpts {
  darkness?: number;
  /** Prepared spawn points for adds. */
  adds?: number;
  square?: boolean;
  rough?: number;
  /** Tile around the arena floor instead of rock (abyss, lava, water). */
  ground?: number;
  /** Radii of the open heart as fractions of the room (default 0.41 × 0.37). */
  heart?: readonly [number, number];
}

/** Shared arena frame: irregular floor with bays, spawns south, one exit north, boss anchor, add spawn points. */
function arenaFrame(req: RoomRequest, w: number, h: number, theme: string, o: ArenaOpts = {}): RoomBuilder {
  const b = new RoomBuilder({ ...req, exits: 1 }, w, h, { theme, darkness: o.darkness ?? 0 });
  const { l, rng } = b;
  const plan = emptyPlan('arena', o.ground ?? Tile.Wall);
  const cx = l.w / 2;
  const cy = l.h / 2;
  const rx = l.w * (o.heart?.[0] ?? 0.41);
  const ry = l.h * (o.heart?.[1] ?? 0.37);
  plan.areas.push({ role: 'heart', x: cx, y: cy, rx, ry, square: o.square });
  // bays around the rim: they break up the outline and give the adds somewhere to come from
  const bays = 5;
  for (let i = 0; i < bays; i++) {
    const a = Math.PI + (Math.PI * (i + 0.5)) / bays + rng.range(-0.12, 0.12); // north half
    if (Math.abs(a - Math.PI * 1.5) < 0.25) continue; // the seal's place
    plan.areas.push({ role: 'nook', x: cx + Math.cos(a) * rx * 0.98, y: cy + Math.sin(a) * ry * 0.95, rx: rng.range(3, 4.2), ry: rng.range(2.6, 3.6), square: o.square });
  }
  for (const s of [-1, 1]) plan.areas.push({ role: 'nook', x: cx + s * rx * 0.86, y: cy + ry * rng.range(0.5, 0.7), rx: 3.6, ry: 3, square: o.square });
  plan.spawn = { x: cx, y: l.h - 4.5 };
  plan.areas.push({ role: 'entry', x: cx, y: l.h - 5, rx: 5, ry: 3, square: o.square });
  plan.links.push({ a: plan.spawn, b: { x: cx, y: cy }, width: 6 });
  plan.exits.push({ x: Math.floor(cx) + 0.5, y: 2.5 });
  plan.links.push({ a: { x: cx, y: 3.5 }, b: { x: cx, y: cy }, width: 5 });
  b.plan = plan;
  carvePlan(l, plan, { seed: req.seed | 0, rough: o.rough ?? 1.5 });
  b.spawnsAndExits();
  l.tags.center = { x: Math.floor(cx) + 0.5, y: Math.floor(cy) + 0.5 };
  const boss = b.anchor('boss', cx, Math.max(8, cy - l.h * 0.14), 3);
  b.meta.anchors.seal = { x: boss.x, y: Math.max(4.5, boss.y - l.h * 0.2) };
  b.enemySpawns(o.adds ?? 8);
  return b;
}

/** Vegetation, backdrop, path and light of an arena in the style of a room look. */
function dressArena(b: RoomBuilder, look: ThemeLook, o?: { patches?: number; trail?: boolean; fringe?: number }): void {
  const { l } = b;
  b.refreshMask();
  const edge = edgeField(l);
  groundPatches(b, o?.patches ?? 0.18);
  if (o?.trail !== false) paintTrail(b, comfortablePath(b, edge, { x: l.spawns[0].x + 0.9, y: l.spawns[0].y - 0.5 }, l.tags.center), Tile.FloorAlt, 1.5);
  fringe(b, edge, { ...look.fringe, density: (look.fringe.density ?? 1) * (o?.fringe ?? 1), max: 110 });
  backdrop(b, look.backdrop);
  placeGlow(b, edge, look.glow, look.glowColor, 6);
}

/** n lights (optionally with a prop) on an ellipse around the centre. */
function ringLights(b: RoomBuilder, n: number, k: number, color: number, intensity: number, radius: number, prop?: string): void {
  const { l } = b;
  const c = l.tags.center;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.PI / n;
    const x = c.x + Math.cos(a) * l.w * k;
    const y = c.y + Math.sin(a) * l.h * k;
    if (prop) b.prop(prop, x, y);
    addLight(l, x, y, color, intensity, radius, 2.4, 0.15);
  }
}

/** Clusters on an ellipse around the centre; `from` in radians, only where they fit. */
function ringClusters(b: RoomBuilder, list: readonly Cluster[], n: number, k: readonly [number, number], from: number): void {
  const c = b.l.tags.center;
  for (let i = 0; i < n; i++) {
    const a = from + (i / n) * Math.PI * 2;
    placeCluster(b, list[i % list.length], c.x + Math.cos(a) * b.l.w * k[0], c.y + Math.sin(a) * b.l.h * k[1]);
  }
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
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) placePillars(l, c.x + sx * rx, c.y + sy * ry, 0, 0, 1000, 1000, b.keepOut, 1);
  b.refreshMask();
  groundPatches(b, 0.25);
  ringLights(b, 8, 0.36, 0xffb070, 0.9, 8);
  addLight(l, c.x, c.y, 0xfff0d0, 0.8, 12, 5);
  return finishArena(b);
});

// ─────────────────────────────────────────────────────────────────────────────
// Flüsterwald
// ─────────────────────────────────────────────────────────────────────────────
const fwLook = (id: string): ThemeLook => FW_THEMES.find((t) => t.id === id) as ThemeLook;
const SOUL = 0x6fe3e1;

registerArena('arena_fluesterwald', (req) => {
  const b = arenaFrame(req, 42, 32, 'lichtung', { adds: 8 });
  ringClusters(b, [FW_CLUSTERS.ROCKS, FW_CLUSTERS.WALL_CORNER, FW_CLUSTERS.LOGPILE], 5, [0.3, 0.28], 0.5);
  dressArena(b, fwLook('lichtung'));
  addLight(b.l, b.l.tags.center.x, b.l.tags.center.y, 0xd8f08a, 0.7, 14, 5);
  return finishArena(b);
});

/** The seal's niche: an arch, two statues, light in the roots. */
function sealNiche(b: RoomBuilder, seal: Point, color: number): void {
  const l = b.l;
  addProp(l, 'fw_statue', seal.x - 5.2, seal.y + 0.6, { rot: Math.PI / 2, scale: 1.2 });
  addProp(l, 'fw_statue', seal.x + 5.2, seal.y + 0.6, { rot: Math.PI / 2, scale: 1.2 });
  addLight(l, seal.x, seal.y, color, 1.3, 9, 2.6, 0.1);
}

const HEDGE: Cluster = {
  r: 2.2,
  parts: [
    { def: 'fw_bramble', x: -1.7, y: 0, scale: 1.2 },
    { def: 'fw_bramble', x: -0.6, y: 0.2, scale: 1.3 },
    { def: 'fw_bramble', x: 0.6, y: 0, scale: 1.2 },
    { def: 'fw_bramble', x: 1.7, y: 0.2, scale: 1.1 },
    { def: 'fw_glowflower', x: -1.1, y: 0.9 },
    { def: 'fw_glowflower', x: 1.1, y: 0.9 },
    { def: 'fw_roots', x: 0, y: -0.8 },
  ],
};
registerArena('arena_dornenkoenigin', (req) => {
  const b = arenaFrame(req, 42, 34, 'dornenhof', { adds: 9, rough: 1.9 });
  const { l } = b;
  const seal = b.meta.anchors.seal;
  // her throne of thorns behind her, hedges as cover on the flanks — breakable, her poison grows back over it
  placeCluster(b, { r: 3, parts: [{ def: 'fw_tree_dead', x: -2.4, y: 0.2, scale: 1.3 }, { def: 'fw_tree_dead', x: 2.4, y: 0.2, scale: 1.3 }, ...circle('fw_glowflower', 7, 2.2, { from: Math.PI, arc: Math.PI })] }, seal.x, seal.y + 1, { fixed: true, loose: true });
  sealNiche(b, seal, 0xe07ac0);
  ringClusters(b, [HEDGE], 6, [0.29, 0.27], Math.PI / 6);
  dressArena(b, { ...fwLook('lichtung'), fringe: { soft: ['fw_glowflower', 'fw_roots', 'fw_fern', 'fw_bush'], solid: ['fw_bramble', 'fw_stump'], density: 1.2 }, glow: 'fw_glowflower', glowColor: 0xe07ac0 }, { patches: 0.34 });
  addLight(l, l.tags.center.x, l.tags.center.y, 0xe8b0c8, 0.7, 14, 5);
  return finishArena(b);
});

registerArena('arena_hohler_ritter', (req) => {
  const b = arenaFrame(req, 44, 32, 'hainweg', { adds: 8, square: true, rough: 0.9, heart: [0.4, 0.33] });
  const { l } = b;
  const c = l.tags.center;
  // two rows of pillars along the processional way: 8 m apart, his lance needs a wall to break on
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = c.x + (i - 1.5) * 7.4;
      const y = c.y + s * l.h * 0.17;
      b.prop('fw_ruin_pillar', x, y, { rot: 0, scale: 1.15 });
      addProp(l, 'fw_roots', x + 0.7, y + 0.6, { rot: i });
    }
  }
  sealNiche(b, b.meta.anchors.seal, SOUL);
  addProp(l, 'fw_ruin_arch', c.x, l.h - 8, { rot: Math.PI / 2, scale: 1.4 });
  // the paved way runs west–east through the middle
  for (let y = Math.floor(c.y - 3); y <= Math.floor(c.y + 2); y++) for (let x = 2; x < l.w - 2; x++) if (l.tiles[y * l.w + x] === Tile.Floor && (x * 7 + y * 13 + (req.seed & 7)) % 11 !== 0) l.tiles[y * l.w + x] = Tile.FloorAlt;
  dressArena(b, fwLook('tempelruine'), { patches: 0.12 });
  ringLights(b, 6, 0.33, 0xffc27a, 0.8, 7, 'fw_lantern');
  addLight(l, c.x, c.y, 0xc8d8f0, 0.7, 14, 5);
  return finishArena(b);
});

registerArena('arena_waldhueter', (req) => {
  const b = arenaFrame(req, 52, 40, 'herzbaum', { adds: 10, rough: 2 });
  const l = b.l;
  const rng = b.rng;
  const c = l.tags.center;
  const boss = b.meta.anchors.boss;
  // the Herzbaum: a trunk like a castle behind the boss, the seal in its roots
  const seal = b.meta.anchors.seal;
  addProp(l, 'fw_tree_giant', seal.x, Math.max(2.5, seal.y - 2.5), { scale: 2.4, rot: 0, variant: 7 });
  for (const s of [-1, 1]) {
    addProp(l, 'fw_roots', seal.x + s * 3, seal.y - 1, { scale: 2.6, rot: s });
    addProp(l, 'fw_roots', seal.x + s * 5.6, seal.y - 0.4, { scale: 2, rot: s * 2 });
  }
  addLight(l, seal.x, seal.y, SOUL, 1.4, 10, 3);
  // four rune stones on the diagonals (co-op mechanic of the boss), each with a reserved pad
  const runes: [number, number][] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  runes.forEach(([sx, sy], i) => {
    const p = b.station('rune_stone', `rune${i + 1}`, c.x + sx * l.w * 0.3, c.y + sy * l.h * 0.24, 2);
    for (let k = 0; k < 6; k++) addProp(l, k % 2 === 0 ? 'fw_glowflower' : 'fw_fern', p.x + Math.cos(k * 1.05) * 1.7, p.y + Math.sin(k * 1.05) * 1.5, { rot: k, variant: k * 40 });
    addLight(l, p.x, p.y, 0x8fd94a, 0.9, 5, 1.6, 0.1);
  });
  // root hazard anchor points: a ring of eight around the arena centre; every second one carries grasping roots
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const p = b.anchor(`root${i + 1}`, c.x + Math.cos(a) * l.w * 0.2, c.y + Math.sin(a) * l.h * 0.2, 0);
    addProp(l, 'fw_roots', p.x, p.y, { rot: a, scale: 1.4, variant: i * 31 });
    const farFromSpawn = (p.x - l.spawns[0].x) ** 2 + (p.y - l.spawns[0].y) ** 2 > 81;
    if (i % 2 === 0 && farFromSpawn) addHazard(l, 'hz_grasping_roots', 'circle', p.x, p.y, 1.8, { phase: i });
  }
  // cover near the rim only: the heart of the arena stays open
  ringClusters(b, [FW_CLUSTERS.ROCKS, FW_CLUSTERS.LOGPILE, FW_CLUSTERS.PILLARS], 6, [0.36, 0.33], rng.range(0, 0.5));
  dressArena(b, { ...fwLook('wurzelpfad'), backdrop: { tall: ['fw_tree_giant', 'fw_tree_giant', 'fw_tree'], low: ['fw_bush', 'fw_roots', 'fw_rock_mossy'], chance: 0.6, scale: [1.1, 1.7] } }, { patches: 0.3, trail: true });
  ringLights(b, 6, 0.34, 0xd8f08a, 0.7, 7);
  addLight(l, boss.x, boss.y, 0xb8f0a0, 0.9, 14, 6);
  const out = finishArena(b);
  for (let i = 1; i <= 8; i++) out.tags[`root${i}`] = { ...b.meta.anchors[`root${i}`] };
  return out;
});

// ─────────────────────────────────────────────────────────────────────────────
// The other regions: one arena per region in the region's own materials
// ─────────────────────────────────────────────────────────────────────────────
interface RegionArena {
  look: string;
  bossLook: string;
  opts?: ArenaOpts;
}
const REGION_ARENAS: Record<string, RegionArena> = {
  aschelande: { look: 'al_aschefeld', bossLook: 'al_scheiterfeste', opts: { ground: Tile.Lava } },
  versunkenes_reich: { look: 'vr_hofgaerten', bossLook: 'vr_thronhalle', opts: { ground: Tile.Water } },
  frostkrone: { look: 'fk_gletscherspalte', bossLook: 'fk_stille_halle' },
  vergessene_wueste: { look: 'vw_duenenmeer', bossLook: 'vw_duenenmeer', opts: { rough: 2.2 } },
  abgrund: { look: 'ab_rand', bossLook: 'ab_kanzel', opts: { ground: Tile.Pit } },
  finsternis: { look: 'fi_knochenfeld', bossLook: 'fi_sonnenhof', opts: { square: true, rough: 1.2 } },
};
for (const id of Object.keys(REGION_ARENAS)) {
  const def = REGION_ARENAS[id];
  registerArena(`arena_${id}`, (req) => {
    const boss = req.roomType === 'boss';
    const looks = REGION_LOOKS[id];
    const want = boss ? def.bossLook : def.look;
    const look = looks.find((t) => t.id === want) ?? looks[0];
    const b = arenaFrame(req, boss ? 48 : 42, boss ? 38 : 32, look.id, { ...def.opts, adds: boss ? 10 : 8 });
    ringClusters(b, look.cover, boss ? 6 : 5, [0.3, 0.28], b.rng.range(0.3, 0.8));
    const seal = b.meta.anchors.seal;
    if (look.landmarks[0].light) addLight(b.l, seal.x, seal.y, look.landmarks[0].light.color, 1.2, 10, 2.6, 0.1);
    dressArena(b, look, { patches: 0.25 });
    ringLights(b, 6, 0.34, look.lampColor, 0.9, 8, look.lamp);
    addLight(b.l, b.l.tags.center.x, b.l.tags.center.y, look.lampColor, 0.6, 14, 5);
    return finishArena(b);
  });
}
