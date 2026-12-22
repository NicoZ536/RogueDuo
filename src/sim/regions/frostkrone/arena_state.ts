/**
 * Mechanic `fk_arena_state` (used by all three bosses): each boss phase names an arena state (BossPhaseDef.arenaState,
 * docs/regions/frostkrone.md f). It decides about weather, the rise of cold, gusts, icicles and which freeze fields
 * beat. The hazards read the switches from the room record.
 */
import { brainOf } from '../../ai/brain';
import type { World } from '../../core/world';
import { registerBossMechanic } from '../../enemies/boss';
import { FREEZE_ALL, FREEZE_OFF, FREEZE_OUTER, bindBraziers, fkRoom, lightBrazier } from './room';
import { setWeather } from './util';

interface ArenaState {
  weather: string;
  cold: number;
  freeze: number;
  icicles: boolean;
  gusts: boolean;
  gustMul: number;
  /** Braziers burn when the state begins. */
  lit: boolean;
}
const STATES: Readonly<Record<string, ArenaState>> = {
  grat_ruhe: { weather: 'snow_still', cold: 1, freeze: FREEZE_OFF, icicles: false, gusts: true, gustMul: 1.5, lit: true },
  grat_sturm: { weather: 'blizzard', cold: 1, freeze: FREEZE_OFF, icicles: false, gusts: true, gustMul: 1, lit: false },
  galerie_wache: { weather: '', cold: 1, freeze: FREEZE_OFF, icicles: false, gusts: false, gustMul: 1, lit: true },
  galerie_eis: { weather: '', cold: 1, freeze: FREEZE_ALL, icicles: false, gusts: false, gustMul: 1, lit: false },
  halle_still: { weather: 'snow_still', cold: 0.5, freeze: FREEZE_OFF, icicles: false, gusts: false, gustMul: 1, lit: true },
  halle_wiegenlied: { weather: 'snow_still', cold: 1, freeze: FREEZE_OFF, icicles: false, gusts: false, gustMul: 1, lit: false },
  halle_sturm: { weather: 'blizzard', cold: 1.25, freeze: FREEZE_OUTER, icicles: true, gusts: false, gustMul: 1, lit: false },
  halle_nachklang: { weather: '', cold: 0, freeze: FREEZE_OFF, icicles: false, gusts: false, gustMul: 1, lit: false },
};
export function applyArena(w: World, id: string): boolean {
  const st = STATES[id];
  if (!st) return false;
  const r = bindBraziers(w);
  r.coldState = st.cold;
  r.freeze = st.freeze;
  r.icicles = st.icicles;
  r.gusts = st.gusts;
  r.gustMul = st.gustMul;
  if (st.weather || id === 'halle_nachklang') setWeather(w, st.weather || 'none');
  if (st.lit) for (let i = 0; i < r.brazierCount; i++) if (r.relightAt[i] !== Infinity) lightBrazier(w, i, -1);
  return true;
}
/** Everything the arena does to the players stops (the boss fell). */
export function calmArena(w: World): void {
  const r = fkRoom(w);
  r.coldState = 0;
  r.coldSong = 1;
  r.freeze = FREEZE_OFF;
  r.icicles = r.gusts = false;
}

registerBossMechanic('fk_arena_state', {
  onEnter(c) {
    if (c.phase.arenaState) applyArena(c.w, c.phase.arenaState);
    // nothing of the fight reaches into the quiet moment before it
    if (c.phaseIndex === 0) fkRoom(c.w).coldRage = 1;
  },
  tick(c) {
    // once she is enraged the cold rises faster for the rest of the fight
    const b = brainOf(c.boss.ai);
    if (!b || !b.enraged) return;
    const r = fkRoom(c.w);
    if (r.coldRage === 1) r.coldRage = c.def.attacks.find((a) => a.pattern === 'enrage')?.params.coldMul ?? 1.0001;
  },
  onLeave(c) {
    if (!c.boss.alive) calmArena(c.w);
  },
});
