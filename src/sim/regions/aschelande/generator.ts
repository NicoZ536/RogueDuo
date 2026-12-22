/**
 * Room generator 'gen_aschelande': five looks on the shared pipeline (world/regiongen.ts) with the region's own
 * compositions (./plans.ts), solid dressing per composition (./features.ts), calm rooms (./calm.ts) and hazards.
 * The theme follows the stage of the story: ash field and lava stream → forges and chain smithy → pyre fort.
 */
import { DB } from '../../../data/registry';
import { Tile } from '../../api';
import { registerSpawnRule } from '../../expedition/encounter';
import { circle } from '../../world/dressing';
import type { Point } from '../../world/grid';
import { makeRegionGen, type ThemeLook } from '../../world/regiongen';
import { registerRoomGen, type RoomBuilder, type RoomRequest } from '../../world/roomgen';
import type { StageStyle } from '../../world/staging';
import { pickPoints } from '../../world/toolkit';
import { cellOf, keyPoints, propRadius, reach, safeGround, walkMask } from '../../world/validate';
import * as kit from './kit';
import { addHazard, addLight, addProp } from './kit';
import { planRoom } from './plans';
import { EMBER, dist2 } from './util';
import { solids } from './features';

const FIELD_STYLE: StageStyle = { light: 0xffb070, accent: EMBER, pillar: 'al_basalt_column_broken', statue: 'al_tally_stone', lantern: 'al_ember_brazier', clutter: ['urn', 'crate'], decor: ['al_sword_hilt', 'al_ash_dune', 'bones'] };
const FORGE_STYLE: StageStyle = { ...FIELD_STYLE, pillar: 'al_ember_brazier', statue: 'al_anvil', decor: ['al_sword_hilt', 'bones', 'al_ash_dune'] };

/** Weather of the open-air themes: ash 50 %, ember rain 20 %, heat haze 15 %, smoke wall 15 %. */
const OUTSIDE = [...Array<string>(10).fill('ash_fall'), ...Array<string>(4).fill('ember_rain'), ...Array<string>(3).fill('heat_haze'), ...Array<string>(3).fill('smoke_wall')];
const INSIDE = ['heat_haze', 'ash_fall'];

// ── hazards ──────────────────────────────────────────────────────────────────

/** Ember nests on open ground, six metres and more from the entrance; in the forges near a cooling trough. */
function nests(b: RoomBuilder, lo: number, hi: number): void {
  const { l, rng } = b;
  const keep = b.fair.map((c) => ({ x: c.x, y: c.y, r: c.r + 2.4 }));
  keep.push({ x: l.spawns[0].x, y: l.spawns[0].y, r: 8 });
  for (const h of l.hazards) keep.push({ x: h.x, y: h.y, r: 5.5 });
  for (const p of l.props) if (p.def === 'al_powder_keg') keep.push({ x: p.x, y: p.y, r: 3.5 });
  const troughs = l.props.filter((p) => p.def === 'al_cooling_trough');
  const pts = pickPoints(l, rng, rng.int(lo, hi) * 3, { keepOut: keep, spacing: 8, clearance: 1, mask: b.mask, reserve: false, tries: 24 });
  let n = 0;
  const want = Math.max(lo, Math.ceil(pts.length / 3));
  for (const p of pts) {
    if (n >= want) break;
    if (troughs.length > 0 && !troughs.some((t) => dist2(t.x, t.y, p.x, p.y) < 36) && rng.chance(0.75)) continue;
    addHazard(l, 'hz_fire_field', 'circle', p.x, p.y, 1.2, { phase: rng.range(0, 3) });
    addLight(l, p.x, p.y, 0xff6a3c, 0.8, 5, 0.4, 0.3);
    n++;
  }
}
/** Geysers with evenly spread phases, never on crossings; a crust marks the hole. */
function geysers(b: RoomBuilder, lo: number, hi: number): void {
  const { l, rng } = b;
  const want = rng.int(lo, hi) + (b.req.roomType === 'elite' ? 1 : 0);
  if (want <= 0) return;
  const keep = b.fair.map((c) => ({ x: c.x, y: c.y, r: c.r + 3.4 }));
  keep.push({ x: l.spawns[0].x, y: l.spawns[0].y, r: 8.5 });
  for (const h of l.hazards) keep.push({ x: h.x, y: h.y, r: Math.max(h.r, h.h ?? 0) + 3.2 });
  const pts = pickPoints(l, rng, want, { keepOut: keep, spacing: 7, clearance: 1.4, mask: b.mask, reserve: false, tries: 50 });
  const period = DB.hazards.find('hz_geyser')?.params.period ?? 3.5;
  pts.forEach((p, i) => {
    addHazard(l, 'hz_geyser', 'circle', p.x, p.y, 2.2, { phase: (i / pts.length) * period });
    addProp(l, 'al_lava_crust', p.x, p.y, { scale: 1.1, variant: i });
    addLight(l, p.x, p.y, 0xff6a3c, 0.6, 4, 0.3, 0.3);
  });
}

/** Pieces a room is built around: the repair pass may only touch them when nothing smaller can give way. */
const PILLARS: Record<string, number> = { al_chain_mold: 60, al_pyre: 60, al_forge_furnace: 40, al_siege_wreck: 30, al_hollow_rank: 6, al_basalt_column: 3 };
/**
 * Clear the way to every door, find and wall from the entrance, giving up the smallest props first (the shared repair
 * pass only counts cells and would just as soon tear down a casting mould).
 */
function freeWays(b: RoomBuilder): void {
  const l = b.l;
  const n = l.tiles.length;
  const goals = keyPoints(l, b.meta).filter((k) => k.early && !k.name.startsWith('enemy') && !k.name.startsWith('spawn'));
  const start = cellOf(l, l.spawns[0]);
  for (const g of goals) {
    const free = walkMask(l);
    if (reach(l, free, l.spawns[0])[cellOf(l, g)]) continue;
    // price of a cell: the dearest prop that covers it
    const cost = new Float64Array(n);
    for (const p of l.props) {
      const r = propRadius(p.def) * p.scale;
      if (r <= 0) continue;
      const price = PILLARS[p.def] ?? 1;
      for (let y = Math.floor(p.y - r - 1); y <= p.y + r + 1; y++) {
        for (let x = Math.floor(p.x - r - 1); x <= p.x + r + 1; x++) {
          if (x < 0 || y < 0 || x >= l.w || y >= l.h || free[y * l.w + x] || dist2(x + 0.5, y + 0.5, p.x, p.y) > (r + 0.71) * (r + 0.71)) continue;
          cost[y * l.w + x] = Math.max(cost[y * l.w + x], price);
        }
      }
    }
    const dist = new Float64Array(n).fill(Infinity);
    const prev = new Int32Array(n).fill(-1);
    dist[start] = 0;
    // Bellman-Ford over a work list: rooms are small and this runs for the few blocked rooms only
    const queue = [start];
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q];
      for (const o of [-1, 1, -l.w, l.w]) {
        const m = c + o;
        if (m < 0 || m >= n || !safeGround(l.tiles[m])) continue;
        const d = dist[c] + cost[m] + 0.001;
        if (d >= dist[m] - 1e-9) continue;
        dist[m] = d;
        prev[m] = c;
        queue.push(m);
      }
    }
    for (let c = cellOf(l, g); c >= 0; c = prev[c]) {
      if (cost[c] <= 0) continue;
      const x = (c % l.w) + 0.5;
      const y = Math.floor(c / l.w) + 0.5;
      for (let i = l.props.length - 1; i >= 0; i--) {
        const r = propRadius(l.props[i].def) * l.props[i].scale;
        if (r > 0 && dist2(l.props[i].x, l.props[i].y, x, y) < (r + 0.71) * (r + 0.71)) l.props.splice(i, 1);
      }
    }
  }
}
/**
 * Entry points of the enemies must stand free of props (the shared picker only keeps two metres from the centre of
 * large ones, and the repair pass would then clear the prop away — landmarks included). Blocked points are replaced.
 */
function clearEntries(b: RoomBuilder): void {
  const list = b.meta.enemySpawns;
  if (list.length === 0) return;
  const l = b.l;
  const want = list.length;
  const free = reach(l, walkMask(l), l.spawns[0]);
  for (let i = list.length - 1; i >= 0; i--) if (!free[cellOf(l, list[i])]) list.splice(i, 1);
  for (let t = 0; t < 400 && list.length < want; t++) {
    const x = b.rng.range(3, l.w - 3);
    const y = b.rng.range(4, l.h - 6);
    const c = Math.floor(y) * l.w + Math.floor(x);
    if (!free[c] || dist2(x, y, l.spawns[0].x, l.spawns[0].y) < 81 || list.some((p) => dist2(p.x, p.y, x, y) < (t < 200 ? 9 : 3))) continue;
    list.push({ x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 });
  }
}

interface HazardPlan {
  nests: readonly [number, number];
  geysers: readonly [number, number];
}
function hazards(b: RoomBuilder, calm: boolean, h: HazardPlan): void {
  const l = b.l;
  // scraps of bridge the pipeline laid over casting pits are iron grates here
  if (l.theme !== 'al_lavastrom') for (let i = 0; i < l.tiles.length; i++) if (l.tiles[i] === Tile.Bridge) l.tiles[i] = Tile.FloorAlt;
  b.refreshMask();
  kit.settleBridges(b);
  if (!calm) {
    if (l.theme === 'al_lavastrom') kit.crust(b, 0.3);
    geysers(b, h.geysers[0], h.geysers[1]);
    nests(b, h.nests[0], h.nests[1]);
    if (l.weather === 'ember_rain') addHazard(l, 'hz_ember_rain', 'circle', l.tags.center.x, l.tags.center.y, 0, { phase: b.rng.range(0, 2) });
  }
  freeWays(b);
  clearEntries(b);
  kit.floes(b, 0.12);
  kit.lavaGlow(b, 5);
  kit.lavaRule(l);
}

// ── looks ────────────────────────────────────────────────────────────────────

const BASE = {
  style: FIELD_STYLE,
  weather: OUTSIDE,
  shapes: [['ring', 1]],
  sea: Tile.Lava,
  secretChance: 0.18,
  backdrop: { tall: ['al_basalt_column', 'al_obsidian_spire', 'al_basalt_column', 'al_charred_tree'], low: ['al_basalt_column_broken', 'al_ash_dune', 'al_sword_hilt'], chance: 0.42 },
  fringe: { soft: ['al_ash_dune', 'al_ash_dune', 'al_sword_hilt', 'al_sword_hilt', 'bones'], solid: ['al_basalt_column_broken', 'al_tally_stone'], density: 0.95, max: 85 },
  lamp: 'al_ember_brazier',
  lampColor: EMBER,
  glow: undefined,
  glowColor: EMBER,
  breakables: ['urn', 'crate', 'crate'],
  explosive: { def: 'al_powder_keg', max: 2 },
  hazards: [],
  solids,
} satisfies Partial<ThemeLook>;

const plan = (theme: string) => (b: RoomBuilder, calm: boolean) => planRoom(b, theme, calm);

const aschefeld: ThemeLook = {
  ...BASE,
  id: 'al_aschefeld',
  plan: plan('al_aschefeld'),
  rough: 2.2,
  patches: 0.3,
  cover: [kit.SNAG, kit.OBSIDIAN, { ...kit.SWORDS, w: 1 }],
  landmarks: [],
  vignettes: [kit.ASH_CAMP, kit.TALLY, kit.LAST_STAND, kit.COLD_RANK],
  extra: (b, calm) => hazards(b, calm, { nests: [2, 4], geysers: [0, 1] }),
};
const lavastrom: ThemeLook = {
  ...BASE,
  id: 'al_lavastrom',
  plan: plan('al_lavastrom'),
  rough: 1.8,
  patches: 0.2,
  backdrop: { tall: ['al_basalt_column', 'al_basalt_column', 'al_obsidian_spire'], low: ['al_basalt_column_broken', 'al_ash_dune'], chance: 0.5 },
  fringe: { soft: ['al_ash_dune', 'bones', 'al_sword_hilt', 'al_ash_dune'], solid: ['al_basalt_column_broken'], density: 0.75, max: 70 },
  cover: [kit.BASALT, kit.OBSIDIAN, { ...kit.SNAG, w: 1 }],
  landmarks: [],
  vignettes: [kit.ASH_CAMP, kit.LAST_STAND, kit.TALLY],
  explosive: { def: 'al_powder_keg', max: 1 },
  extra: (b, calm) => hazards(b, calm, { nests: [0, 0], geysers: [2, 4] }),
};
const glutwerke: ThemeLook = {
  ...BASE,
  id: 'al_glutwerke',
  plan: plan('al_glutwerke'),
  style: FORGE_STYLE,
  weather: INSIDE,
  square: true,
  rough: 0.7,
  secretChance: 0.3,
  patches: 0.14,
  backdrop: { tall: ['al_basalt_column', 'al_basalt_column', 'al_chain_link'], low: ['al_basalt_column_broken', 'al_ash_dune'], chance: 0.2 },
  fringe: { soft: ['al_ash_dune', 'bones', 'al_sword_hilt'], solid: ['al_chain_link'], density: 0.7, max: 60 },
  cover: [kit.ANVILS, kit.CHAINS],
  landmarks: [],
  vignettes: [kit.SMITHY, kit.STORE, kit.TALLY],
  explosive: { def: 'al_powder_keg', max: 4 },
  extra: (b, calm) => hazards(b, calm, { nests: [1, 3], geysers: [0, 2] }),
};
const kettenschmiede: ThemeLook = {
  ...BASE,
  id: 'al_kettenschmiede',
  plan: plan('al_kettenschmiede'),
  style: FORGE_STYLE,
  weather: INSIDE,
  square: true,
  rough: 1,
  secretChance: 0.25,
  patches: 0.22,
  backdrop: { tall: ['al_basalt_column', 'al_chain_link'], low: ['al_chain_link', 'al_ash_dune'], chance: 0.2 },
  fringe: { soft: ['al_ash_dune', 'bones', 'al_sword_hilt'], solid: ['al_chain_link'], density: 0.75, max: 60 },
  cover: [kit.CHAINS, { ...kit.ANVILS, w: 1 }],
  landmarks: [],
  vignettes: [kit.SMITHY, kit.STORE, kit.COLD_RANK],
  explosive: { def: 'al_powder_keg', max: 2 },
  extra: (b, calm) => hazards(b, calm, { nests: [1, 2], geysers: [0, 2] }),
};
const scheiterfeste: ThemeLook = {
  ...BASE,
  id: 'al_scheiterfeste',
  plan: plan('al_scheiterfeste'),
  calm: ['cloister', 'grove'],
  rough: 0.9,
  patches: 0.18,
  backdrop: { tall: ['al_basalt_column', 'al_war_banner'], low: ['al_basalt_column_broken', 'al_ash_dune'], chance: 0.3 },
  fringe: { soft: ['al_ash_dune', 'al_sword_hilt', 'bones'], solid: ['al_tally_stone', 'al_basalt_column_broken'], density: 0.8, max: 65 },
  cover: [kit.BARRICADE, kit.SWORDS, { ...kit.BASALT, w: 1 }],
  landmarks: [],
  vignettes: [kit.COLD_RANK, kit.STORE, kit.ASH_CAMP, kit.TALLY],
  doorProp: 'al_war_banner',
  explosive: { def: 'al_powder_keg', max: 3 },
  extra: (b, calm) => hazards(b, calm, { nests: [2, 3], geysers: [0, 1] }),
};
export const AL_THEMES: readonly ThemeLook[] = [aschefeld, lavastrom, glutwerke, kettenschmiede, scheiterfeste];

// ── theme choice ─────────────────────────────────────────────────────────────

const STAGED: Record<string, ThemeLook> = {
  battlefield_ash: aschefeld,
  camp_merchant: aschefeld,
  camp_hidden: lavastrom,
  forge_hall: kettenschmiede,
  parade_ground: scheiterfeste,
  pyre_court: scheiterfeste,
  queue_pyre: scheiterfeste,
  tally_stone: aschefeld,
  tally_stone_lantern: aschefeld,
  forge_altar: glutwerke,
  mail_sack: aschefeld,
};
/** Themes of a stage, early and late in the expedition: [theme, weight at the start, weight at the end]. */
const STAGES: Record<string, readonly (readonly [ThemeLook, number, number])[]> = {
  al_exp1: [
    [aschefeld, 6, 3],
    [lavastrom, 1, 4],
  ],
  al_exp2: [
    [lavastrom, 3, 0.6],
    [glutwerke, 5, 3],
    [kettenschmiede, 0.3, 5],
  ],
  al_exp3: [
    [aschefeld, 4, 1],
    [glutwerke, 2, 1.5],
    [scheiterfeste, 2, 7],
  ],
};
const FREE = AL_THEMES.map((t) => [t, 1, 1] as const);

function pickTheme(req: RoomRequest): ThemeLook {
  const staged = STAGED[req.staging ?? ''];
  if (staged) return staged;
  const list = STAGES[req.expeditionId ?? ''] ?? FREE;
  if (req.roomType === 'challenge' && req.expeditionId !== 'al_exp3') return lavastrom;
  const t = req.layers && req.layers > 1 ? (req.layer ?? 0) / (req.layers - 1) : 0.5;
  // seeded roll that does not touch the room's own random stream
  let h = Math.imul(req.seed ^ 0x5bd1e995, 0x9e3779b1) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  let total = 0;
  for (const [, a, z] of list) total += a + (z - a) * t;
  let r = ((h >>> 8) / 0x1000000) * total;
  for (const [look, a, z] of list) {
    r -= a + (z - a) * t;
    if (r < 0) return look;
  }
  return list[0][0];
}
registerRoomGen('gen_aschelande', makeRegionGen(AL_THEMES, pickTheme));

// ── who comes from where ─────────────────────────────────────────────────────

const NICHES = ['niche1', 'niche2', 'niche3', 'niche4'] as const;
registerSpawnRule('al_funkenschleuderer', {
  // slingers man the embrasures of the fort
  place(w, at) {
    const tags = w.layout.tags;
    let n = 0;
    let pick: Point | null = null;
    for (const k of NICHES) {
      const p = tags[k];
      if (!p) continue;
      let ok = true;
      for (let i = 0; i < 2; i++) {
        const pl = w.players[i];
        if (pl && dist2(pl.actor.x, pl.actor.y, p.x, p.y) < 49) ok = false;
      }
      for (const a of w.actors) if (ok && a.alive && a.enemyDef && dist2(a.x, a.y, p.x, p.y) < 1.5) ok = false;
      if (ok && w.rng.spawn.next() < 1 / ++n) pick = p;
    }
    return pick && w.rng.spawn.next() < 0.75 ? pick : at;
  },
});
registerSpawnRule('al_glutrufer', {
  // without heaps he has nothing to wake
  allowed(w) {
    let n = 0;
    for (const p of w.props) if (p.active && p.def.id === 'al_slag_heap') n++;
    return n >= 2;
  },
  minOthers: 2,
});
registerSpawnRule('al_schlackenschild', { minOthers: 1 });
