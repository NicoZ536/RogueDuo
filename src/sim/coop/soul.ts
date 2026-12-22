/**
 * Seelenband: shared soul energy (0..100) and soul acts with the 2 s resonance window (GAME_DESIGN §3).
 *
 * Energy sources: kills, synergies (see coop/synergy), proximity to the partner while fighting, talents
 * (`{ op: 'soulEnergy' }`), soul orbs. Every gain goes through `World.gainSoulEnergy`: × (1 + the HIGHER `soulGain`
 * stat of the present players) — the stat does not add up in co-op. Costs / refunds use `World.addSoulEnergy`.
 * The maximum is `World.soulEnergyMax` (100 + 25 per `soul_energy_max_+25`, team_max).
 * Soul act: each player has one equipped (PlayerLoadout.soulAct; locked acts fall back to the starter act, see
 * players/player.applyBuild). If the partner triggered a soul act within the resonance window (2 s + 1 s per
 * `resonance_window_+1`), the activation is a *resonance*: it costs half and the script runs its amplified branch.
 * `resonance_solo_full_energy`: with exactly one player in the run, a soul act at full energy runs as resonance and
 * spends all energy.
 */
import type { SoulActDef } from '../../data/types';
import type { Actor } from '../core/entities';
import type { World } from '../core/world';
import type { PlayerState } from '../players/player';
import { TE, fireTriggers } from '../combat/triggers';

export const RESONANCE_WINDOW = 2;
export const SOUL_PROXIMITY_RANGE = 8;
export const SOUL_PROXIMITY_GAIN = 0.5; // per second while both fight close together
export const SOUL_KILL = 2;
export const SOUL_KILL_ELITE = 8;
export const SOUL_KILL_MINIBOSS = 15;
export const SOUL_KILL_BOSS = 30;

export interface SoulActCtx {
  w: World;
  player: PlayerState;
  actor: Actor;
  partner: PlayerState | null;
  def: SoulActDef;
  resonance: boolean;
  /** Tunable from SoulActDef.params with a default. */
  p(name: string, dflt?: number): number;
}
export type SoulActScript = (c: SoulActCtx) => void;

const scripts = new Map<string, SoulActScript>();
export function registerSoulActScript(id: string, impl: SoulActScript): void {
  scripts.set(id, impl);
}
export function getSoulActScript(id: string): SoulActScript | undefined {
  return scripts.get(id);
}

export function soulEnergyOnKill(w: World, a: Actor): void {
  const base = a.boss ? SOUL_KILL_BOSS : a.miniboss ? SOUL_KILL_MINIBOSS : a.elite ? SOUL_KILL_ELITE : SOUL_KILL;
  w.gainSoulEnergy(base * (w.playerCount() < 2 ? 1.5 : 1));
}

/** Proximity gain + mirror of the energy into RunState (integer steps to limit rev churn). */
export function stepSoul(w: World, dt: number): void {
  const p0 = w.players[0];
  const p1 = w.players[1];
  if (p0 && p1 && p0.up && p1.up && w.enemiesAlive > 0) {
    const dx = p0.actor.x - p1.actor.x;
    const dy = p0.actor.y - p1.actor.y;
    if (dx * dx + dy * dy <= SOUL_PROXIMITY_RANGE * SOUL_PROXIMITY_RANGE && (w.time - p0.combatT < 4 || w.time - p1.combatT < 4)) {
      w.gainSoulEnergy(SOUL_PROXIMITY_GAIN * dt);
    }
  }
  const shown = Math.floor(w.soulEnergy);
  if (shown !== w.run.soulEnergy) {
    w.run.soulEnergy = shown;
    w.run.rev++;
  }
}

/** Is the player's soul act unlocked (SoulActDef.unlockNode in the co-op talents)? */
export function soulActUnlocked(w: World, def: SoulActDef): boolean {
  return !def.unlockNode || (w.campaign.coopTalents?.[def.unlockNode] ?? 0) > 0;
}

/** Current resonance window in seconds (2 s + `resonance_window_+1` counts, team_max). */
export function resonanceWindow(w: World): number {
  return RESONANCE_WINDOW + w.team.resonanceBonus;
}

/** `resonance_solo_full_energy`: exactly one player in the run and the soul energy is at its maximum. */
function soloResonance(w: World, p: PlayerState): boolean {
  return w.playerCount() === 1 && w.soulEnergy >= w.soulEnergyMax - 1e-6 && p.build.hasFlag('resonance_solo_full_energy');
}

export function soulActCost(w: World, p: PlayerState, def: SoulActDef): number {
  if (soloResonance(w, p)) return Math.max(def.cost, w.soulEnergy);
  return isResonance(w, p) ? def.cost * 0.5 : def.cost;
}

function isResonance(w: World, p: PlayerState): boolean {
  const partner = w.partnerOf(p.index);
  return !!partner && partner.actor.alive && w.time - partner.lastSoulActT <= resonanceWindow(w);
}

export function soulActUsable(w: World, p: PlayerState): boolean {
  const def = p.soulAct;
  if (!def || !p.up || !w.rules.combat) return false;
  if (p.soulActCd > 0 || p.soulActLock > w.time || !soulActUnlocked(w, def) || !scripts.has(def.script)) return false;
  return w.soulEnergy >= soulActCost(w, p, def);
}

const ctx: SoulActCtx = {
  w: null as unknown as World,
  player: null as unknown as PlayerState,
  actor: null as unknown as Actor,
  partner: null,
  def: null as unknown as SoulActDef,
  resonance: false,
  p(name: string, dflt = 0): number {
    const v = this.def.params[name];
    return v === undefined ? dflt : v;
  },
};

/** Trigger the player's soul act. Returns false if it could not be used. */
export function useSoulAct(w: World, p: PlayerState): boolean {
  if (!soulActUsable(w, p)) return false;
  const def = p.soulAct as SoulActDef;
  const script = scripts.get(def.script) as SoulActScript;
  const solo = soloResonance(w, p);
  const resonance = solo || isResonance(w, p);
  const partner = w.partnerOf(p.index);
  w.addSoulEnergy(-soulActCost(w, p, def));
  p.soulActCd = def.cooldown;
  if (resonance && partner) partner.lastSoulActT = -100; // a resonance consumes the partner's window
  p.lastSoulActT = resonance ? -100 : w.time;
  if (resonance) {
    p.lastResonanceT = w.time;
    if (partner) partner.lastResonanceT = w.time;
  }
  const a = p.actor;
  w.emit({ t: 'soulAct', id: def.id, player: p.index, resonance, x: a.x, y: a.y });
  w.emit({ t: 'progress', ev: { p: 'soulAct', id: def.id, resonance } });
  if (def.vfx) w.vfx(def.vfx, a.x, a.y, a.facing, resonance ? 1.5 : 1, a.id);
  if (def.audio) w.emit({ t: 'sfx', id: def.audio, x: a.x, y: a.y });
  ctx.w = w;
  ctx.player = p;
  ctx.actor = a;
  ctx.partner = partner;
  ctx.def = def;
  ctx.resonance = resonance;
  p.soulActKills = 0;
  script(ctx);
  // onSoulAct: after the costs were paid and the act ran; on a resonance once for each of the two players
  fireTriggers(w, p, TE.onSoulAct, null);
  if (resonance && partner && partner.up) fireTriggers(w, partner, TE.onSoulAct, null);
  return true;
}
