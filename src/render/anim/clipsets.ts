/**
 * Clip set registry. A clip set maps AnimId → ClipSrc for one family of rigs. Resolution never fails:
 *   own clip → own alias → base set (recursively) → generic alias table → 'idle' → empty clip.
 * Compiled clips are cached per (set, archetype) because base bone indices are identical for every recipe of an
 * archetype.
 */
import { ANIM_IDS } from '../../data/types';
import type { AnimId } from '../../data/types';
import type { Archetype, GripStyle } from '../models/types';
import type { Rig } from '../models/rig';
import { compileClip } from './clip';
import type { ClipSet, ClipSrc, CompiledClip } from './clip';

interface SetEntry {
  clips: ClipSet;
  base: string | null;
  alias: Partial<Record<AnimId, AnimId>>;
}

/** Fallbacks used when neither the set nor its bases define / alias an animation. */
export const GENERIC_ALIASES: Record<AnimId, AnimId | null> = {
  idle: null,
  walk: 'idle',
  run: 'walk',
  attack1: 'idle',
  attack2: 'attack1',
  attack3: 'attack1',
  attack_heavy: 'attack1',
  shoot: 'attack1',
  cast1: 'attack1',
  cast2: 'cast1',
  cast_ground: 'cast1',
  channel: 'cast1',
  dash: 'run',
  hit: 'idle',
  stunned: 'hit',
  death: 'hit',
  downed: 'death',
  revive: 'spawn',
  interact: 'idle',
  victory: 'roar',
  defeat: 'death',
  spawn: 'idle',
  block: 'idle',
  roar: 'attack1',
  special1: 'attack_heavy',
  special2: 'cast1',
  special3: 'attack_heavy',
  special4: 'cast2',
  leap: 'attack_heavy',
  spin: 'attack1',
  summon: 'cast2',
  burrow: 'spawn',
};

const EMPTY_CLIP: ClipSrc = { dur: 1, loop: true, tracks: {} };
const sets = new Map<string, SetEntry>();
const compiled = new Map<string, (CompiledClip | undefined)[]>();
const gripClips = new Map<GripStyle, ClipSrc>();
const compiledGrips = new Map<string, CompiledClip | null>();

/** Register (or extend) a clip set. `base` names the set to inherit from; `alias` maps animations to others. */
export function registerClipSet(name: string, clips: ClipSet, opts?: { base?: string | null; alias?: Partial<Record<AnimId, AnimId>> }): void {
  const prev = sets.get(name);
  // copy property descriptors, not values: hero sets bake their clips lazily through getters
  const merged: ClipSet = Object.defineProperties({}, { ...(prev ? Object.getOwnPropertyDescriptors(prev.clips) : {}), ...Object.getOwnPropertyDescriptors(clips) });
  sets.set(name, {
    clips: merged,
    base: opts?.base !== undefined ? opts.base : (prev?.base ?? null),
    alias: { ...(prev?.alias ?? {}), ...(opts?.alias ?? {}) },
  });
  compiled.clear();
}

export function hasClipSet(name: string): boolean {
  return sets.has(name);
}
export function clipSetNames(): string[] {
  return Array.from(sets.keys());
}

function lookup(setName: string, anim: AnimId, depth: number): ClipSrc | null {
  if (depth > 12) return null;
  const set = sets.get(setName);
  if (!set) return null;
  const own = set.clips[anim];
  if (own) return own;
  const al = set.alias[anim];
  if (al && al !== anim) {
    const viaAlias = resolveIn(setName, al, depth + 1);
    if (viaAlias) return viaAlias;
  }
  if (set.base) return lookup(set.base, anim, depth + 1);
  return null;
}

function resolveIn(setName: string, anim: AnimId, depth: number): ClipSrc | null {
  let a: AnimId | null = anim;
  let guard = 0;
  while (a && guard++ < 8) {
    const c = lookup(setName, a, depth);
    if (c) return c;
    a = GENERIC_ALIASES[a];
  }
  return null;
}

/** Resolve the authoring clip for an animation in a set (never null). */
export function getClipSrc(setName: string, anim: AnimId): ClipSrc {
  return resolveIn(setName, anim, 0) ?? resolveIn('humanoid', anim, 0) ?? EMPTY_CLIP;
}

/** True when the set (or its bases) defines this animation itself rather than through the generic fallbacks. */
export function hasOwnClip(setName: string, anim: AnimId): boolean {
  return lookup(setName, anim, 0) !== null;
}

/** Compiled clip for a rig. Cached per set + archetype; `animIndex` is the index into ANIM_IDS. */
export function getCompiledClip(setName: string, animIndex: number, rig: Rig): CompiledClip {
  const key = setName + '|' + rig.archetype;
  let list = compiled.get(key);
  if (!list) {
    list = new Array<CompiledClip | undefined>(ANIM_IDS.length);
    compiled.set(key, list);
  }
  const idx = animIndex >= 0 && animIndex < ANIM_IDS.length ? animIndex : 0;
  let c = list[idx];
  if (!c) {
    const name = sets.has(setName) ? setName : rig.archetype;
    c = compileClip(getClipSrc(name, ANIM_IDS[idx] as AnimId), rig.index, rig.baseCount);
    list[idx] = c;
  }
  return c;
}

/** Clip set used by a recipe: explicit hint → archetype. */
export function clipSetFor(archetype: Archetype, hint?: string): string {
  if (hint && sets.has(hint)) return hint;
  return archetype;
}

/** Register the arm pose overlay for a grip style (a single-key clip on arm / hand bones). */
export function registerGripPose(grip: GripStyle, clip: ClipSrc): void {
  gripClips.set(grip, clip);
  compiledGrips.clear();
}
export function getGripClip(grip: GripStyle, rig: Rig): CompiledClip | null {
  const key = grip + '|' + rig.archetype;
  let c = compiledGrips.get(key);
  if (c === undefined) {
    const src = gripClips.get(grip);
    c = src ? compileClip(src, rig.index, rig.baseCount) : null;
    if (c && c.tracks.length === 0) c = null;
    compiledGrips.set(key, c);
  }
  return c;
}
