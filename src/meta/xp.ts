/**
 * Experience curves and level-ups.
 *  - class level 1–60 (per character) → class talent points: level − 1 (+ bonus)
 *  - soul rank 1–100 (account wide)   → character points: rank − 1 (+ bonus)
 *  - pact level 1–50 (shared campaign) → co-op points: level − 1 (+ bonus)
 * `xp` fields always hold the progress inside the current level (0 at the cap).
 */
import type { ClassId } from '../shared/ids';
import type { CampaignState, CharacterSave, Profile } from '../save/schema';

export const MAX_CLASS_LEVEL = 60;
export const MAX_SOUL_RANK = 100;
export const MAX_PACT_LEVEL = 50;
/** Share of an xp grant that also feeds the pact when playing solo (co-op: 100 %). */
export const SOLO_PACT_SHARE = 0.25;

/** XP needed to go from `level` to `level + 1`. */
export function classXpToNext(level: number): number {
  return Math.round(80 + 45 * level + 12 * level * level);
}
export function soulXpToNext(rank: number): number {
  return Math.round(400 + 220 * rank + 30 * rank * rank);
}
export function pactXpToNext(level: number): number {
  return Math.round(300 + 200 * level + 40 * level * level);
}

export interface LevelGain {
  from: number;
  to: number;
  /** Levels gained (= talent points gained in the matching pool). */
  gained: number;
}

interface Leveled {
  level: number;
  xp: number;
}
function gain(state: Leveled, amount: number, max: number, toNext: (l: number) => number): LevelGain {
  const from = state.level;
  if (amount > 0 && state.level < max) {
    state.xp += Math.floor(amount);
    while (state.level < max && state.xp >= toNext(state.level)) {
      state.xp -= toNext(state.level);
      state.level++;
    }
  }
  if (state.level >= max) {
    state.level = max;
    state.xp = 0;
  }
  return { from, to: state.level, gained: state.level - from };
}

export function addClassXp(character: CharacterSave, amount: number): LevelGain {
  return gain(character, amount, MAX_CLASS_LEVEL, classXpToNext);
}

export function addSoulXp(profile: Profile, amount: number): LevelGain {
  const s = { level: profile.soulRank, xp: profile.soulXp };
  const g = gain(s, amount, MAX_SOUL_RANK, soulXpToNext);
  profile.soulRank = s.level;
  profile.soulXp = s.xp;
  return g;
}

export function addPactXp(campaign: CampaignState, amount: number): LevelGain {
  return gain(campaign.pact, amount, MAX_PACT_LEVEL, pactXpToNext);
}

export interface XpResult {
  amount: number;
  /** Null when the profile has no character for the class. */
  class: LevelGain | null;
  soul: LevelGain;
  pact: LevelGain;
}

/**
 * Distribute an xp grant: the full amount goes to the class character (default: active class) and to the soul
 * rank; the pact receives 100 % in co-op and SOLO_PACT_SHARE when playing alone (nothing with `skipPact`: the
 * shared pact was already credited on the partner's device).
 */
export function addXp(profile: Profile, amount: number, opts: { classId?: ClassId | null; coop?: boolean; skipPact?: boolean } = {}): XpResult {
  const classId = opts.classId ?? profile.activeClass;
  const character = classId ? profile.characters[classId] : undefined;
  return {
    amount,
    class: character ? addClassXp(character, amount) : null,
    soul: addSoulXp(profile, amount),
    pact: addPactXp(profile.campaign, opts.skipPact ? 0 : opts.coop ? amount : amount * SOLO_PACT_SHARE),
  };
}

/** 0..1 progress inside the current level for xp bars. */
export function levelProgress(level: number, xp: number, max: number, toNext: (l: number) => number): number {
  if (level >= max) return 1;
  const need = toNext(level);
  return need > 0 ? Math.min(1, xp / need) : 0;
}
