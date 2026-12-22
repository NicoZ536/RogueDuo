/**
 * What the lasting signs of a room look like, as data. Keys are visual ids (HazardDef.visual), effect ids ('vfx') and
 * environment changes ('env') of the content; the engine beside this file knows none of them. A region kit may replace
 * or add rows at start-up: registerHazardLook, registerFlow, registerWeather, registerBondState.
 */
import type { HazardDef } from '../../../data/types';
import { TONES } from '../matter';
import { parseZoneId } from '../../visualIds';

// ── hazards ──────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * How a hazard is drawn:
 *   zone    ground sign and matter of a zone visual (fx/zones.ts)      cloud   the same, drifting on its circle
 *   murk    pool of darkness                                            bubble  time bubble, slow (phase 0) or fast (1)
 *   gate    one of a pair of rifts with a common glyph                  drain   pull that feeds on the heroes' souls
 *   echo    rings that keep coming back                                 trap    hidden plate, only a shimmer
 *   floor   piece of ground that falls away                             tide    low ground that is about to be flooded
 *   none    drawn elsewhere (tiles, telegraphs, props)
 */
export type HazardKind = 'zone' | 'cloud' | 'murk' | 'bubble' | 'gate' | 'drain' | 'echo' | 'trap' | 'floor' | 'tide' | 'none';

export interface HazardLook {
  kind: HazardKind;
  /** Zone visual that lends the drawing. */
  zone: string;
  /** Red rim while it is active: standing in it hurts. */
  harms: boolean;
  /** Colour of the rim instead of red (0 = red): dangerous only under a condition. */
  rim: number;
  /** Strength of the drawing between two outbreaks, 0..1. Permanent hazards ignore it. */
  idle: number;
  /** The simulation announces every outbreak with a telegraph of the same shape: no second warning. */
  told: boolean;
  /** Directed force (id of a FlowLook) that this hazard lets loose over the whole room. */
  flow: string;
}

const NONE: HazardLook = { kind: 'none', zone: '', harms: false, rim: 0, idle: 0, told: false, flow: '' };
const looks = new Map<string, HazardLook>();
export function registerHazardLook(visual: string, look: Partial<HazardLook>): void {
  looks.set(visual, { ...NONE, kind: look.zone ? 'zone' : 'none', ...look });
}

for (const [id, l] of Object.entries<Partial<HazardLook>>({
  // Flüsterwald
  hz_poison_plant: { zone: 'circle_poison', harms: true, idle: 0.42, told: true },
  hz_grasping_roots: { zone: 'trap_nature', harms: true, idle: 0.4, told: true },
  hz_dark_zone: { kind: 'murk' },
  hz_spore_cloud: { kind: 'cloud', zone: 'cloud_poison', harms: true },
  // Frostkrone: ice is a tile, the cold a meter, gusts a telegraph
  fk_ice_floor: {},
  fk_frost_aura: {},
  fk_collapsing_ice: {},
  fk_blizzard_gust: {},
  fk_freeze_zone: { zone: 'circle_frost', harms: true, idle: 0.42, told: true },
  // Vergessene Wüste
  storm_sand: { flow: 'wind' },
  storm_sand_small: {}, // the whirl is a zone entity
  wall_arcane_rail: {},
  field_physical_glass: { zone: 'field_physical_glass', harms: true, rim: 0xffa040 },
  trap_physical_arrows: { kind: 'trap', idle: 0.25 },
  trap_physical_blade: { kind: 'trap', idle: 0.25 },
  trap_physical_floor: { kind: 'trap', idle: 0.25 },
  // Abgrund
  hz_distortion: { kind: 'bubble' },
  hz_echo_zone: { kind: 'echo' },
  hz_teleport_field: { kind: 'gate' },
  hz_shifting_arena: { kind: 'floor', harms: true },
  hz_gravity_shift: {},
  hz_void_edge: {},
  // Finsternis
  fi_soul_drain: { kind: 'drain', harms: true, idle: 0.6 },
  fi_eclipse_pulse: {},
  fi_hollow_queue: {},
  fi_seal_fracture: {},
  // Aschelande and Versunkenes Reich draw their own (EnvironmentInstance.owns); rooms on another kit get these
  hz_geyser: { zone: 'circle_fire', harms: true, idle: 0.4, told: true },
  hz_collapsing_bridge: {},
  hz_ember_rain: {},
  vr_flood: { kind: 'tide' },
  vr_raft: {},
  vr_deep_water: {},
})) registerHazardLook(id, l);

const HURTS = ['dmgPctMaxHp', 'pctMaxHp', 'dmg', 'flat'];

/** Look of a hazard: its own row, else read from the zone grammar and the numbers of the definition. */
export function hazardLook(def: HazardDef): HazardLook {
  const own = looks.get(def.visual) ?? looks.get(def.id);
  if (own) return own;
  const p = parseZoneId(def.visual);
  const harms = HURTS.some((k) => (def.params[k] ?? 0) > 0);
  const made: HazardLook = { ...NONE, kind: 'zone', zone: p.matched ? def.visual : def.dtype ? 'circle_' + def.dtype : 'circle_physical', harms, idle: 0.4, told: def.script === 'eruption' || def.script === 'snare' || def.script === 'gravity_well' };
  if (!p.matched && !harms && !def.status) made.kind = 'none';
  looks.set(def.visual, made);
  return made;
}
/** Does it come and go (quiet, warning, outbreak), or does it lie there all the time? */
export function hazardCycles(def: HazardDef): boolean {
  const p = def.params;
  return p.period !== undefined || p.warn !== undefined || p.delay !== undefined || def.script === 'periodic';
}

/** Glyph colours of the rift pairs: none of them is the red of danger or the cyan of the partner. */
export const GATE_COLORS = [0xa060ff, 0xffb52e, 0x4f8cff, 0xf0f0ff, 0x7ed83a, 0xff62c0] as const;
export const BUBBLE_SLOW = 0x8a4cff;
export const BUBBLE_FAST = 0xffb52e;
export const DANGER = 0xff2f14;

/** Env changes that put every hidden trap of the room to sleep (true) or wake them again (false). */
export const TRAPS_ASLEEP: Readonly<Record<string, boolean>> = { vw_traps_off: true, vw_traps_on: false };

// ── directed forces ──────────────────────────────────────────────────────────────────────────────────────────

export interface FlowLook {
  id: string;
  color: number;
  /** Colour of the strokes while it runs. */
  stroke: number;
  /** Speed of the strokes in m/s. */
  speed: number;
  /** Loose matter that is carried along: cells of the effect plate. */
  matter: 'sand' | 'stone';
  /** Sight that is lost while it runs, 0..1. */
  gloom: number;
}
export interface FlowCue {
  flow: string;
  phase: 'warn' | 'run' | 'stop';
}
const flows = new Map<string, FlowLook>();
const cues = new Map<string, FlowCue>();
/** `cues`: vfx ids and env changes → what they do. vfx cues carry the direction (dir) and the seconds (dur). */
export function registerFlow(look: FlowLook, when: Readonly<Record<string, FlowCue['phase']>>): void {
  flows.set(look.id, look);
  for (const k of Object.keys(when)) cues.set(k, { flow: look.id, phase: when[k] as FlowCue['phase'] });
}
export const flowLook = (id: string): FlowLook | undefined => flows.get(id);
export const flowCue = (id: string): FlowCue | undefined => cues.get(id);

registerFlow({ id: 'wind', color: 0xffb54a, stroke: 0xf2dcae, speed: 9, matter: 'sand', gloom: 0.3 }, { wind_warn_sand: 'warn', vw_storm_on: 'run', vw_storm_off: 'stop' });
registerFlow({ id: 'gravity', color: 0xc77bff, stroke: 0xd9b8ff, speed: 4.2, matter: 'stone', gloom: 0 }, { ab_gravity_arrow: 'warn', ab_gravity_warn: 'warn', ab_gravity_pull: 'run', ab_gravity_on: 'run', ab_gravity_off: 'stop' });

// ── weather ──────────────────────────────────────────────────────────────────────────────────────────────────

export interface WeatherLook {
  /** Flakes per picture on the high preset. */
  count: number;
  /** 0 flake, 1 stroke along the flight, 2 glint that blinks, 3 ring of a drop. */
  shape: 0 | 1 | 2 | 3;
  /** Drift in m/s: along the wind, down, sideways sway in metres. */
  wind: number;
  fall: number;
  sway: number;
  /** Half length and half width of a flake in metres. */
  len: number;
  wide: number;
  color: number;
  alpha: number;
  /** Share of dark, inked flakes. */
  dark: number;
  /** Mixture with a second layer: big soft streaks (blizzard, sand). */
  sheets: number;
}
const weathers = new Map<string, WeatherLook | null>();
/** null = clear air. */
export function registerWeather(id: string, look: WeatherLook | null): void {
  weathers.set(id, look);
}
export const weatherLook = (id: string): WeatherLook | null | undefined => weathers.get(id);

const flake: WeatherLook = { count: 150, shape: 0, wind: 0.35, fall: 0.75, sway: 0.5, len: 0.055, wide: 0.055, color: 0xf2f7ff, alpha: 0.92, dark: 0, sheets: 0 };
for (const [id, w] of Object.entries<WeatherLook | null>({
  snow_still: flake,
  snow: flake,
  blizzard: { ...flake, count: 300, shape: 1, wind: 13, fall: 2.4, sway: 0.3, len: 0.42, wide: 0.02, alpha: 0.85, sheets: 0.12 },
  clear_cold: { ...flake, count: 46, shape: 2, wind: 0.2, fall: 0.12, len: 0.075, wide: 0.075, color: 0xcfeaff },
  diamond_dust: { ...flake, count: 130, shape: 2, wind: 0.15, fall: 0.2, len: 0.085, wide: 0.085, color: 0xe8f6ff },
  sandstorm: { ...flake, count: 300, shape: 1, wind: 12, fall: 0.2, sway: 0.4, len: 0.62, wide: 0.018, color: 0xe8cf9a, dark: 0.25, sheets: 0.14 },
  dust_devils: { ...flake, count: 60, shape: 1, wind: 2.6, fall: 0, len: 0.2, wide: 0.014, color: 0xe0c48e, alpha: 0.6 },
  heat_shimmer: { ...flake, count: 26, shape: 1, wind: 0.5, fall: -0.35, len: 0.3, wide: 0.012, color: 0xffe2b0, alpha: 0.28 },
  still_noon: null,
  drizzle: { ...flake, count: 170, shape: 1, wind: 1.2, fall: 9, sway: 0, len: 0.2, wide: 0.01, color: 0xb8c8d8, alpha: 0.6 },
  still_rain: { ...flake, count: 130, shape: 1, wind: 0, fall: 0.5, sway: 0, len: 0.16, wide: 0.014, color: 0xbfe2ea, alpha: 0.7 },
  spore_drift: { ...flake, count: 80, wind: 0.3, fall: -0.18, sway: 0.7, len: 0.045, wide: 0.045, color: 0xcfe88a, alpha: 0.85 },
  void_drift: { ...flake, count: 80, shape: 0, wind: 0.5, fall: -0.4, sway: 0.4, len: 0.05, wide: 0.05, color: 0xb58cff, dark: 0.55 },
  gravity_storm: { ...flake, count: 230, shape: 1, wind: 6.5, fall: -1.4, sway: 0.5, len: 0.4, wide: 0.018, color: 0xc49aff, dark: 0.4, sheets: 0.08 },
  echo_rain: { ...flake, count: 60, shape: 3, wind: 0, fall: 0, sway: 0, len: 0.34, wide: 0.34, color: 0xbfb0ff, alpha: 0.7 },
  black_sun: { ...flake, count: 70, wind: 0.4, fall: -0.3, sway: 0.4, len: 0.045, wide: 0.045, color: 0xd9435a, dark: 0.7 },
  ash_of_souls: { ...flake, count: 130, wind: 0.5, fall: 0.45, sway: 0.6, len: 0.06, wide: 0.04, color: 0xcfc4c0, dark: 0.35 },
  ash_fall: { ...flake, count: 130, wind: 0.7, fall: 0.6, sway: 0.6, len: 0.06, wide: 0.04, color: 0xa89c98, dark: 0.35 },
  ash: { ...flake, count: 130, wind: 0.7, fall: 0.6, sway: 0.6, len: 0.06, wide: 0.04, color: 0xa89c98, dark: 0.35 },
  ember_rain: { ...flake, count: 90, shape: 2, wind: 0.6, fall: 1.4, len: 0.05, wide: 0.05, color: 0xff8a3c },
  silence: null,
  stillness: null,
  none: null,
  '': null,
})) registerWeather(id, w);

/** Weather a change asks for ('weather_<id>', or the bare id in cutscenes); undefined = this change is not about weather. */
export function weatherChange(change: string): string | undefined {
  if (change.startsWith('weather_')) return change.slice(8);
  return change !== '' && change !== 'none' && change !== 'ash' && weathers.has(change) ? change : undefined;
}

// ── the bond between the two heroes ──────────────────────────────────────────────────────────────────────────

export interface BondLook {
  color: number;
  half: number;
  /** straight = strained, slack = hangs loosely, knot = tangled in the middle, swell = fills with beads. */
  form: 'slack' | 'taut' | 'knot' | 'swell';
  /** Blinks: the rule begins in a moment. */
  warn: boolean;
}
const CRIMSON = 0xe23a4c;
const bonds = new Map<string, BondLook | null>();
export function registerBondState(change: string, look: BondLook | null): void {
  bonds.set(change, look);
}
export const bondState = (change: string): BondLook | null | undefined => bonds.get(change);
for (const [k, b] of Object.entries<BondLook | null>({
  bond_normal: null,
  bond_crimson: { color: CRIMSON, half: 0.16, form: 'slack', warn: false },
  bond_far_warn: { color: 0xffa040, half: 0.2, form: 'taut', warn: true },
  bond_far: { color: 0xff5a2c, half: 0.13, form: 'taut', warn: false },
  bond_near_warn: { color: 0xffa040, half: 0.2, form: 'knot', warn: true },
  bond_near: { color: 0xff3a3a, half: 0.22, form: 'knot', warn: false },
  bond_knot: { color: 0xd06bff, half: 0.2, form: 'knot', warn: true },
  soul_overfill: { color: 0xff7a3c, half: 0.22, form: 'swell', warn: true },
})) registerBondState(k, b);

// ── sight ────────────────────────────────────────────────────────────────────────────────────────────────────

/** A ring of darkness that closes over the room (seconds), or strikes. */
export const ECLIPSE: Readonly<Record<string, { close: number } | { strike: true }>> = { eclipse_warn: { close: 3 }, eclipse_strike: { strike: true } };
/** 'darkness_<percent>': the sight in this room changes. */
export function darknessChange(change: string): number {
  if (!change.startsWith('darkness_')) return -1;
  const v = Number(change.slice(9));
  return v >= 0 && v <= 100 ? v / 100 : -1;
}

// ── standing pictures ────────────────────────────────────────────────────────────────────────────────────────

/** Effect ids that place somebody who stays, and what sends them home. */
export const STANDERS: Readonly<Record<string, 'courtier' | 'echo' | 'seal'>> = { court_row: 'courtier', soul_echo: 'echo', shield_holy_seal: 'seal' };
/** Env changes that say whether a boss sits under his seal, for whoever did not see it close. */
export const SEALED: Readonly<Record<string, boolean>> = { boss_sealed: true, boss_unsealed: false };
export const STANDERS_LEAVE: Readonly<Record<string, 'courtier'>> = { lk_ewige_audienz_ende: 'courtier' };

/** Radius sent with a change like 'pool_<hazard>_<radius * 10>'; null when the change is something else. */
export function poolChange(change: string): { id: number; r: number } | null {
  const m = /^pool_(\d+)_(\d+)$/.exec(change);
  return m ? { id: Number(m[1]), r: Number(m[2]) / 10 } : null;
}
export const SOUL = TONES.soul.main;
