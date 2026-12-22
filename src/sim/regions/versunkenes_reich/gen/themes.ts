/**
 * The five themes of the region as data: which compositions they build, what stands in them, their light, weather
 * and hazard quotas (E-F2 … E-F6).
 */
import type { StageStyle } from '../../../world/staging';
import { circle, FRONT, type BackdropSpec, type Cluster } from '../../../world/dressing';
import { campo, insel, kanal } from './gassen';
import { rosette, serpentine, terrassen } from './hofgaerten';
import { kamm, schaltgang, verteiler } from './kanalwerk';
import { kammern, treppe, wehr } from './kronschleusen';
import type { Site } from './site';
import { basilika, enfilade, rotunde } from './thronhalle';

export type SizeRange = readonly [number, number, number, number];
export interface Fight {
  id: string;
  draw: (s: Site) => void;
  size: SizeRange;
  w: number;
}
export interface Quota {
  /** Chance per shallow canal to flow. */
  lane: number;
  /** At most this many flowing canals. */
  lanes: number;
  /** Chance that the room floods. */
  flood: number;
  /** Chance per basin to be electrified (kanalwerk: always). */
  basin: number;
  basins: number;
  /** Chance per raft spot. */
  raft: number;
}
export interface VrTheme {
  id: string;
  darkness: number;
  weather: readonly string[];
  fights: readonly Fight[];
  style: StageStyle;
  quota: Quota;
  landmarks: readonly Cluster[];
  scenes: readonly Cluster[];
  cover: readonly Cluster[];
  backdrop: BackdropSpec;
  soft: readonly string[];
  /** Undergrowth density 0..1. */
  growth: number;
  breakables: readonly string[];
  lamp: number;
  glow: number;
  /** Capacitors near basins and fighting lanes. */
  capacitors: readonly [number, number];
  /** Courtiers standing along the house walls. */
  court: readonly [number, number];
  /** Banners on north walls. */
  banners: number;
}

const GLASS = 0xf2d27a;
const TEAL = 0x57c9c4;
const PEARL = 0x9fd6e6;
const STYLE: StageStyle = { light: GLASS, accent: PEARL, pillar: 'vr_column_verdigris', statue: 'vr_bronze_statue', lantern: 'vr_sunglass_lamp', clutter: ['vr_amphora'], decor: ['vr_shell_heap', 'vr_kelp'] };

// ── landmarks ────────────────────────────────────────────────────────────────────────────────────────────────
const LEVEL_BELL: Cluster = {
  r: 3,
  parts: [{ def: 'vr_bell', x: 0, y: 0, scale: 1.7, rot: FRONT }, { def: 'vr_pipe_conduit', x: -2.4, y: 0.6, scale: 0.9 }, { def: 'vr_pipe_conduit', x: 2.4, y: 0.6, scale: 0.9 }, { def: 'vr_shell_heap', x: -1.2, y: 1.7 }, { def: 'vr_kelp', x: 1.4, y: 1.6 }],
  light: { color: GLASS, intensity: 1.2, radius: 9, z: 2.6 },
};
const GREAT_WHEEL: Cluster = {
  r: 3,
  parts: [{ def: 'vr_sluice_wheel', x: 0, y: 0, scale: 1.7, rot: FRONT }, { def: 'vr_column_broken', x: -2.8, y: 0.2 }, { def: 'vr_column_verdigris', x: 2.8, y: -0.2 }, { def: 'vr_shell_heap', x: 0.8, y: 2 }, { def: 'vr_kelp', x: -1.6, y: 1.8 }],
  light: { color: TEAL, intensity: 1.1, radius: 9, z: 2.2 },
};
const KING_STATUE: Cluster = {
  r: 3,
  parts: [{ def: 'vr_bronze_statue', x: 0, y: 0, scale: 1.8, rot: FRONT }, { def: 'vr_banner_elar', x: -2.2, y: -0.6, rot: FRONT }, { def: 'vr_banner_elar', x: 2.2, y: -0.6, rot: FRONT }, { def: 'vr_amphora', x: -1.7, y: 1.5 }, { def: 'vr_shell_heap', x: 1.5, y: 1.6 }],
  light: { color: GLASS, intensity: 1, radius: 8, z: 3 },
};
const MARKET_FOUNTAIN: Cluster = {
  r: 3.6,
  parts: [{ def: 'vr_fountain_dry', x: 0, y: 0, scale: 1.25 }, { def: 'vr_bench_court', x: -3.6, y: 0.4, rot: 0 }, { def: 'vr_bench_court', x: 3.6, y: 0.4, rot: Math.PI }, { def: 'vr_hollow_courtier', x: 0.6, y: 2.9, rot: -FRONT }, { def: 'vr_kelp', x: -1.8, y: 2 }],
  light: { color: PEARL, intensity: 1.1, radius: 9, z: 2 },
};
const STRANDED_BARGE: Cluster = {
  r: 3.4,
  parts: [{ def: 'vr_boat_wreck', x: 0, y: 0, scale: 1.6, rot: 0.35 }, { def: 'vr_treasure_coffer', x: 2.9, y: 1.2, scale: 0.9 }, { def: 'vr_amphora', x: -2.8, y: 1.1 }, { def: 'vr_amphora', x: -3.3, y: 0.3 }, { def: 'vr_kelp', x: 0.6, y: 2.2 }],
  light: { color: GLASS, intensity: 0.9, radius: 8, z: 1.6 },
};
const CORAL_KING: Cluster = {
  r: 3.2,
  parts: [{ def: 'vr_statue_coral', x: 0, y: 0, scale: 1.7, rot: FRONT }, ...circle('vr_coral_cluster', 4, 2.7, { from: 0.5, scale: 0.9, p: 0.85 }), { def: 'vr_shell_heap', x: 0, y: 1.9 }],
  light: { color: 0xff9d8a, intensity: 1, radius: 8, z: 2.4 },
};
const GARDEN_FOUNTAIN: Cluster = {
  r: 3.6,
  parts: [{ def: 'vr_fountain_dry', x: 0, y: 0, scale: 1.3 }, { def: 'vr_statue_coral', x: -3.6, y: -0.4, rot: FRONT }, { def: 'vr_statue_coral', x: 3.6, y: -0.4, rot: FRONT }, { def: 'vr_kelp', x: 1.8, y: 2 }, { def: 'vr_shell_heap', x: -1.7, y: 2.1 }],
  light: { color: PEARL, intensity: 1.2, radius: 10, z: 2 },
};
const GENERATOR: Cluster = {
  r: 3,
  parts: [{ def: 'vr_sluice_wheel', x: 0, y: -0.3, scale: 1.5, rot: FRONT }, { def: 'vr_pipe_conduit', x: -2.3, y: -0.4, scale: 1.2 }, { def: 'vr_pipe_conduit', x: 2.3, y: -0.4, scale: 1.2 }, { def: 'vr_sunglass_lamp', x: -1.8, y: 1.6 }, { def: 'vr_sunglass_lamp', x: 1.8, y: 1.6 }],
  light: { color: GLASS, intensity: 1.5, radius: 10, z: 2.4, flicker: 0.15 },
};
const CHANDELIER: Cluster = {
  r: 3.6,
  parts: [{ def: 'vr_chandelier_fallen', x: 0, y: 0, scale: 1.7 }, ...circle('vr_hollow_courtier', 5, 3.5, { from: 0.4, face: true, p: 0.85 }), { def: 'vr_shell_heap', x: 1.6, y: 1.9 }],
  light: { color: GLASS, intensity: 1.3, radius: 10, z: 1.4, flicker: 0.1 },
};
const COURT_OF_BRONZE: Cluster = {
  r: 3.4,
  parts: [{ def: 'vr_bronze_statue', x: 0, y: -0.4, scale: 1.7, rot: FRONT }, { def: 'vr_hollow_courtier', x: -1.9, y: 1.6, rot: -FRONT }, { def: 'vr_hollow_courtier', x: 0, y: 2.1, rot: -FRONT }, { def: 'vr_hollow_courtier', x: 1.9, y: 1.6, rot: -FRONT }, { def: 'vr_banner_elar', x: -2.3, y: -0.8, rot: FRONT }, { def: 'vr_banner_elar', x: 2.3, y: -0.8, rot: FRONT }],
  light: { color: GLASS, intensity: 1.1, radius: 9, z: 3 },
};

// ── little scenes ────────────────────────────────────────────────────────────────────────────────────────────
/** Somebody waited here for a boat. */
const WAITING_BENCH: Cluster = { r: 2, w: 2, parts: [{ def: 'vr_bench_court', x: 0, y: -1.2, rot: FRONT }, { def: 'vr_hollow_courtier', x: 0.2, y: -0.2, rot: FRONT, p: 0.8 }, { def: 'vr_amphora', x: 1.5, y: -0.9 }, { def: 'vr_shell_heap', x: -1.3, y: 0.4 }] };
/** A cellar the water has emptied. */
const WINE_CELLAR: Cluster = { r: 2, w: 2, parts: [{ def: 'vr_amphora', x: -1.4, y: -1 }, { def: 'vr_amphora', x: -0.6, y: -1.4 }, { def: 'vr_amphora', x: 0.3, y: -1.3 }, { def: 'vr_amphora', x: 1.3, y: -0.8, p: 0.7 }, { def: 'vr_shell_heap', x: 1.4, y: 0.6 }, { def: 'vr_kelp', x: -1.6, y: 0.8 }] };
/** The last one at the wheel. */
const LOCK_KEEPER: Cluster = { r: 2, w: 1.5, parts: [{ def: 'vr_pipe_conduit', x: -1.3, y: -1.1 }, { def: 'vr_hollow_courtier', x: 0, y: -0.7, rot: Math.PI }, { def: 'vr_sunglass_lamp', x: 1.4, y: -1 }, { def: 'vr_shell_heap', x: 0.6, y: 0.9 }] };
/** A small altar of shells around a coral-grown likeness. */
const SHELL_ALTAR: Cluster = { r: 2.2, w: 1.5, parts: [{ def: 'vr_statue_coral', x: 0, y: -1.2, scale: 0.85, rot: FRONT }, ...circle('vr_shell_heap', 5, 1.6, { from: 0.2, arc: Math.PI * 0.9, scale: 0.8 })] };
/** A conversation that never ended. */
const COURT_TALK: Cluster = { r: 2, w: 1.5, parts: [{ def: 'vr_hollow_courtier', x: -0.8, y: -0.8, rot: 0.3 }, { def: 'vr_hollow_courtier', x: 0.8, y: -0.7, rot: Math.PI - 0.3 }, { def: 'vr_bench_court', x: 0, y: -1.9, rot: FRONT }, { def: 'vr_banner_elar', x: -1.7, y: -1.7, rot: FRONT }] };
const TOOL_CORNER: Cluster = { r: 2, w: 2, parts: [{ def: 'vr_pipe_conduit', x: -1.3, y: -1.2 }, { def: 'vr_pipe_conduit', x: 0, y: -1.5, scale: 0.9 }, { def: 'vr_amphora', x: 1.3, y: -1.1 }, { def: 'vr_kelp', x: 1.2, y: 0.6 }] };

// ── cover ────────────────────────────────────────────────────────────────────────────────────────────────────
const FALLEN_COLUMN: Cluster = { r: 1.6, w: 2, parts: [{ def: 'vr_column_broken', x: 0, y: 0, scale: 1.1 }, { def: 'vr_column_broken', x: 1.5, y: 0.5, scale: 0.8, p: 0.6 }, { def: 'vr_shell_heap', x: -0.9, y: 0.8 }] };
const STATUE_PAIR: Cluster = { r: 1.6, w: 1.2, parts: [{ def: 'vr_bronze_statue', x: 0, y: 0, rot: FRONT }, { def: 'vr_amphora', x: 1.3, y: 0.4, p: 0.6 }] };
const PIPE_KNEE: Cluster = { r: 1.7, w: 1.5, parts: [{ def: 'vr_pipe_conduit', x: -0.8, y: 0 }, { def: 'vr_pipe_conduit', x: 0.4, y: -0.2 }, { def: 'vr_pipe_conduit', x: 0.7, y: 0.9, scale: 0.9, p: 0.7 }] };
const WRECK: Cluster = { r: 2, w: 1.5, spin: true, parts: [{ def: 'vr_boat_wreck', x: 0, y: 0 }, { def: 'vr_amphora', x: 1.9, y: 0.7, p: 0.6 }, { def: 'vr_kelp', x: -1.4, y: 1.2 }] };
const CORAL_BANK: Cluster = { r: 1.8, w: 2, spin: true, parts: [{ def: 'vr_coral_cluster', x: -0.9, y: 0 }, { def: 'vr_coral_cluster', x: 0.5, y: 0.2, scale: 1.15 }, { def: 'vr_coral_cluster', x: 1.7, y: -0.2, scale: 0.8, p: 0.6 }] };
const CORAL_GROWN: Cluster = { r: 1.8, w: 1.3, parts: [{ def: 'vr_statue_coral', x: 0, y: 0, rot: FRONT }, { def: 'vr_coral_cluster', x: 1.5, y: 0.6, scale: 0.8 }, { def: 'vr_shell_heap', x: -1.1, y: 0.8 }] };
const BENCH_BLOCK: Cluster = { r: 1.7, w: 1.3, parts: [{ def: 'vr_bench_court', x: 0, y: 0, rot: FRONT }, { def: 'vr_amphora', x: 1.4, y: 0.3, p: 0.7 }, { def: 'vr_hollow_courtier', x: -0.6, y: 1.1, rot: -FRONT, p: 0.4 }] };
const COFFER_HEAP: Cluster = { r: 1.6, w: 0.5, parts: [{ def: 'vr_treasure_coffer', x: 0, y: 0 }, { def: 'vr_amphora', x: 1.1, y: 0.5 }, { def: 'vr_amphora', x: -1, y: 0.4, p: 0.6 }] };

const CITY: BackdropSpec = { tall: ['vr_column_verdigris', 'vr_bronze_statue'], low: ['vr_shell_heap', 'vr_kelp', 'vr_column_broken'], chance: 0.2, scale: [0.85, 1.15] };
const GARDEN: BackdropSpec = { tall: ['vr_statue_coral', 'vr_coral_cluster', 'vr_coral_cluster'], low: ['vr_kelp', 'vr_shell_heap', 'vr_kelp'], chance: 0.36, scale: [0.9, 1.4] };
const MACHINE: BackdropSpec = { tall: ['vr_pipe_conduit', 'vr_column_verdigris'], low: ['vr_pipe_conduit', 'vr_kelp'], chance: 0.24, scale: [0.9, 1.3] };

export const VR_THEMES: readonly VrTheme[] = [
  {
    id: 'vr_kronschleusen',
    darkness: 0,
    weather: ['drizzle', 'mist_lake'],
    fights: [
      { id: 'treppe', draw: treppe, size: [46, 52, 28, 31], w: 3 },
      { id: 'wehr', draw: wehr, size: [46, 52, 30, 33], w: 2.4 },
      { id: 'kammern', draw: kammern, size: [46, 52, 26, 29], w: 2.2 },
    ],
    style: STYLE,
    quota: { lane: 0.6, lanes: 3, flood: 0, basin: 0, basins: 0, raft: 0.6 },
    landmarks: [LEVEL_BELL, GREAT_WHEEL],
    scenes: [LOCK_KEEPER, WAITING_BENCH, TOOL_CORNER, WINE_CELLAR],
    cover: [PIPE_KNEE, FALLEN_COLUMN, WRECK, STATUE_PAIR],
    backdrop: CITY,
    soft: ['vr_kelp', 'vr_kelp', 'vr_shell_heap'],
    growth: 0.7,
    breakables: ['vr_amphora', 'vr_amphora', 'vr_amphora', 'vr_treasure_coffer'],
    lamp: GLASS,
    glow: TEAL,
    capacitors: [0, 1],
    court: [0, 0],
    banners: 3,
  },
  {
    id: 'vr_ertrunkene_gassen',
    darkness: 0,
    weather: ['still_rain', 'drizzle'],
    fights: [
      { id: 'campo', draw: campo, size: [42, 47, 32, 36], w: 2.4 },
      { id: 'kanal', draw: kanal, size: [44, 50, 31, 35], w: 2.6 },
      { id: 'insel', draw: insel, size: [42, 48, 31, 35], w: 2.4 },
    ],
    style: STYLE,
    quota: { lane: 0.3, lanes: 1, flood: 0.5, basin: 0, basins: 0, raft: 0.4 },
    landmarks: [MARKET_FOUNTAIN, STRANDED_BARGE, KING_STATUE],
    scenes: [WINE_CELLAR, WAITING_BENCH, COURT_TALK, SHELL_ALTAR],
    cover: [WRECK, BENCH_BLOCK, FALLEN_COLUMN, COFFER_HEAP],
    backdrop: CITY,
    soft: ['vr_kelp', 'vr_shell_heap', 'vr_kelp'],
    growth: 0.65,
    breakables: ['vr_amphora', 'vr_amphora', 'vr_amphora', 'vr_treasure_coffer'],
    lamp: GLASS,
    glow: TEAL,
    capacitors: [0, 1],
    court: [2, 5],
    banners: 5,
  },
  {
    id: 'vr_hofgaerten',
    darkness: 0,
    weather: ['caustics', 'mist_lake'],
    fights: [
      { id: 'rosette', draw: rosette, size: [44, 49, 33, 37], w: 2.4 },
      { id: 'serpentine', draw: serpentine, size: [44, 50, 32, 36], w: 2.6 },
      { id: 'terrassen', draw: terrassen, size: [42, 48, 34, 38], w: 2.4 },
    ],
    style: { ...STYLE, pillar: 'vr_statue_coral' },
    quota: { lane: 0.3, lanes: 1, flood: 0.4, basin: 0.25, basins: 1, raft: 0 },
    landmarks: [GARDEN_FOUNTAIN, CORAL_KING],
    scenes: [SHELL_ALTAR, WAITING_BENCH, COURT_TALK],
    cover: [CORAL_BANK, CORAL_GROWN, STATUE_PAIR, FALLEN_COLUMN],
    backdrop: GARDEN,
    soft: ['vr_kelp', 'vr_shell_heap', 'vr_kelp'],
    growth: 1,
    breakables: ['vr_amphora', 'vr_coral_cluster', 'vr_amphora'],
    lamp: PEARL,
    glow: 0xff9d8a,
    capacitors: [0, 1],
    court: [0, 2],
    banners: 0,
  },
  {
    id: 'vr_kanalwerk',
    darkness: 0.3,
    weather: ['caustics'],
    fights: [
      { id: 'kamm', draw: kamm, size: [38, 44, 28, 31], w: 2.4 },
      { id: 'verteiler', draw: verteiler, size: [40, 46, 29, 33], w: 2.4 },
      { id: 'schaltgang', draw: schaltgang, size: [42, 48, 28, 32], w: 2.4 },
    ],
    style: { ...STYLE, pillar: 'vr_pipe_conduit' },
    quota: { lane: 0, lanes: 0, flood: 0, basin: 1, basins: 4, raft: 0.6 },
    landmarks: [GENERATOR],
    scenes: [LOCK_KEEPER, TOOL_CORNER, TOOL_CORNER, WINE_CELLAR],
    cover: [PIPE_KNEE, PIPE_KNEE, FALLEN_COLUMN],
    backdrop: MACHINE,
    soft: ['vr_kelp', 'vr_shell_heap'],
    growth: 0.6,
    breakables: ['vr_amphora', 'vr_amphora', 'vr_treasure_coffer'],
    lamp: GLASS,
    glow: TEAL,
    capacitors: [2, 4],
    court: [0, 0],
    banners: 0,
  },
  {
    id: 'vr_thronhalle',
    darkness: 0.15,
    weather: ['still_rain', 'caustics'],
    fights: [
      { id: 'basilika', draw: basilika, size: [42, 48, 32, 36], w: 2.4 },
      { id: 'enfilade', draw: enfilade, size: [46, 52, 30, 33], w: 2.2 },
      { id: 'rotunde', draw: rotunde, size: [44, 49, 33, 37], w: 2.2 },
    ],
    style: STYLE,
    quota: { lane: 0, lanes: 0, flood: 0.6, basin: 0.3, basins: 1, raft: 0 },
    landmarks: [CHANDELIER, COURT_OF_BRONZE],
    scenes: [COURT_TALK, SHELL_ALTAR, WAITING_BENCH],
    cover: [BENCH_BLOCK, FALLEN_COLUMN, STATUE_PAIR, COFFER_HEAP],
    backdrop: { ...CITY, chance: 0.26 },
    soft: ['vr_kelp', 'vr_shell_heap'],
    growth: 0.5,
    breakables: ['vr_amphora', 'vr_amphora', 'vr_treasure_coffer'],
    lamp: GLASS,
    glow: PEARL,
    capacitors: [0, 1],
    court: [10, 18],
    banners: 6,
  },
];

export const themeOf = (id: string): VrTheme => VR_THEMES.find((t) => t.id === id) ?? VR_THEMES[0];

/** E-F1: which themes an expedition visits. The last three layers of the third one always lead through the palace. */
const MIX: Record<string, readonly (readonly [string, number])[]> = {
  vr_exp1: [['vr_kronschleusen', 60], ['vr_ertrunkene_gassen', 40]],
  vr_exp2: [['vr_ertrunkene_gassen', 25], ['vr_hofgaerten', 45], ['vr_kanalwerk', 30]],
  vr_exp3: [['vr_kanalwerk', 30], ['vr_hofgaerten', 15], ['vr_thronhalle', 55]],
};
export function themeMix(expedition: string | undefined, layer: number | undefined, layers: number | undefined): readonly (readonly [string, number])[] {
  if (expedition === 'vr_exp3' && layer !== undefined && layers !== undefined && layer >= layers - 3) return [['vr_thronhalle', 1]];
  return (expedition ? MIX[expedition] : undefined) ?? VR_THEMES.map((t) => [t.id, 1] as const);
}
