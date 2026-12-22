/**
 * Music / ambience decision of the AudioDirector as a pure function of a small state record.
 *
 * Priority (first match wins for the base track):
 *   1. results / failed            music_victory / music_defeat, no overlay, no ambience
 *   2. scripted request            SimEvent 'music' / cutscene music step (until the room, boss phase or scene changes)
 *   3. boss fight                  BossPhaseDef.music -> music_boss_<slug>_p<n> -> music_boss_phase_<n> -> music_boss
 *   4. story room                  music_story -> exploration track
 *   5. scene default               menus: music_<scene>; hub: music_hub; training: music_training -> music_hub;
 *                                  region: RegionDef.music.explore -> music_<regionId>
 * Overlay (regions only, never during boss fights / results):
 *   combat phase (plus a short hold) -> RegionDef.music.combat -> music_combat_<regionId> -> music_combat
 *   in elite / miniboss rooms        -> RegionDef.music.elite -> music_elite
 * Ambience: scripted ambient id -> RunState.expedition.ambience (after a seal) -> RegionDef.ambience -> ambient_<regionId>; hub: ambient_hub.
 *
 * Each list is a fallback chain (most specific first); the director plays the first id that has a file.
 */
import { DB, isBossDef } from '../data/registry';
import type { RunPhase } from '../sim/api';
import { AMBIENT, bossMusicChain, MUSIC, regionAudioIds, sceneMusicId, type RegionAudioIds } from './conventions';

export interface MusicState {
  /** Menu scene ('main_menu', 'credits' …) or SceneId of the run; null = nothing (silence). */
  scene: string | null;
  /** True while the scene comes from a RunState (hub, training, expedition). */
  inRun: boolean;
  phase: RunPhase;
  /** RoomType of the current room ('' outside expeditions). */
  roomType: string;
  /** EnemyDef id of the active boss, or null. */
  bossId: string | null;
  /** 0-based phase index. */
  bossPhase: number;
  scripted: string | null;
  scriptedAmbient: string | null;
  /** Ambience of the region changed by the story (RunState.expedition.ambience). */
  regionAmbient: string | null;
  /** Combat phase active or just over (overlay hold). */
  combatHot: boolean;
}

export interface MusicPlan {
  base: readonly string[] | null;
  overlay: readonly string[] | null;
  ambient: readonly string[] | null;
  baseFade: number;
  /** Tag of the rule that produced the base track (debugging / tests). */
  rule: 'none' | 'menu' | 'result' | 'scripted' | 'boss' | 'story' | 'scene';
}

export function createMusicState(): MusicState {
  return { scene: null, inRun: false, phase: 'idle', roomType: '', bossId: null, bossPhase: 0, scripted: null, scriptedAmbient: null, regionAmbient: null, combatHot: false };
}

const regionCache = new Map<string, { ids: RegionAudioIds; hasDef: boolean }>();

function regionIds(regionId: string): RegionAudioIds {
  const def = DB.regions.find(regionId);
  const hit = regionCache.get(regionId);
  // content may be registered after the first lookup (tests, lazy modules): rebuild when the def appears
  if (hit && hit.hasDef === (def !== undefined)) return hit.ids;
  const ids = regionAudioIds(regionId, def);
  regionCache.set(regionId, { ids, hasDef: def !== undefined });
  return ids;
}

function withHead(head: string, rest: readonly string[] | null): string[] {
  const out = [head];
  if (rest) for (const id of rest) if (out.indexOf(id) < 0) out.push(id);
  return out;
}

export function planMusic(s: MusicState): MusicPlan {
  const plan: MusicPlan = { base: null, overlay: null, ambient: null, baseFade: 1.5, rule: 'none' };
  const scene = s.scene;
  if (scene === null) return plan;

  if (!s.inRun) {
    plan.base = withHead(sceneMusicId(scene), [MUSIC.mainMenu]);
    plan.ambient = s.scriptedAmbient ? [s.scriptedAmbient] : null;
    plan.rule = 'menu';
    return plan;
  }

  let explore: readonly string[] | null = null;
  let ambient: readonly string[] | null = null;
  let region: RegionAudioIds | null = null;
  if (scene === 'hub') {
    explore = [MUSIC.hub];
    ambient = [AMBIENT.hub];
  } else if (scene === 'training') {
    explore = [MUSIC.training, MUSIC.hub];
    ambient = [AMBIENT.training, AMBIENT.hub];
  } else if (scene !== 'benchmark') {
    region = regionIds(scene);
    explore = region.explore;
    ambient = s.regionAmbient ? withHead(s.regionAmbient, region.ambient) : region.ambient;
  }

  if (s.phase === 'results' || s.phase === 'failed') {
    plan.base = [s.phase === 'results' ? MUSIC.victory : MUSIC.defeat];
    plan.baseFade = 1.2;
    plan.rule = 'result';
    return plan;
  }

  if (s.bossId !== null) {
    const def = DB.enemies.find(s.bossId);
    plan.base = bossMusicChain(s.bossId, s.bossPhase, def && isBossDef(def) ? def : undefined);
    plan.baseFade = 1.0;
    plan.rule = 'boss';
  } else if (region && s.roomType === 'story') {
    plan.base = withHead(MUSIC.story, explore);
    plan.baseFade = 2.0;
    plan.rule = 'story';
  } else {
    plan.base = explore;
    plan.baseFade = 2.0;
    plan.rule = 'scene';
    if (region && s.combatHot) plan.overlay = s.roomType === 'elite' || s.roomType === 'miniboss' ? region.elite : region.combat;
  }

  if (s.scripted) {
    plan.base = withHead(s.scripted, plan.base);
    plan.baseFade = 1.5;
    plan.rule = 'scripted';
  }
  plan.ambient = s.scriptedAmbient ? withHead(s.scriptedAmbient, ambient) : ambient;
  return plan;
}
