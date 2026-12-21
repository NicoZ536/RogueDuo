import { beforeAll, describe, expect, it } from 'vitest';
import { catalogCoverage, collectAudioCatalog, collectAudioEvents } from '@/audio/catalog';
import { categoryOf, UI_SOUND_IDS } from '@/audio/conventions';
import { parseManifest } from '@/audio/manifest';
import { DAMAGE_TYPES, RARITIES, REGION_IDS } from '@/shared/ids';
import { registerFixtures } from './helpers/fixtures';

const ID_RE = /^(music|ambient|sfx|ui|voice)_[a-z0-9_]+$/;

beforeAll(() => registerFixtures());

describe('audio catalogue (fixture content)', () => {
  it('ids follow the naming conventions, are unique and carry a German brief', () => {
    const events = collectAudioEvents();
    const ids = events.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of events) {
      expect(e.id, e.id).toMatch(ID_RE);
      expect(e.brief.length, e.id).toBeGreaterThan(10);
      expect(e.files).toEqual([]);
      // the category of an entry always matches its prefix, so the bus can classify unknown ids the same way
      expect(e.category, e.id).toBe(categoryOf(e.id));
      if (e.category === 'music' || e.category === 'ambient') expect(e.loop, e.id).toBe(true);
    }
    // deterministic
    expect(collectAudioEvents()).toEqual(events);
    // and it is a valid manifest skeleton
    const parsed = parseManifest(JSON.parse(JSON.stringify(events)));
    expect(parsed.events.length).toBe(events.length);
  });

  it('covers the director vocabulary', () => {
    const ids = new Set(collectAudioEvents().map((e) => e.id));
    for (const id of ['music_main_menu', 'music_hub', 'music_victory', 'music_defeat', 'music_story', 'music_elite', 'music_boss', 'music_boss_phase_1', 'music_boss_phase_3', 'ambient_hub']) {
      expect(ids.has(id), id).toBe(true);
    }
    for (const r of REGION_IDS) {
      expect(ids.has(`music_${r}`), r).toBe(true);
      expect(ids.has(`ambient_${r}`), r).toBe(true);
    }
    for (const d of DAMAGE_TYPES) {
      expect(ids.has(`sfx_hit_${d}`)).toBe(true);
      expect(ids.has(`sfx_hit_${d}_crit`)).toBe(true);
      expect(ids.has(`sfx_cast_${d}`)).toBe(true);
    }
    for (const r of RARITIES) expect(ids.has(`sfx_loot_${r}`)).toBe(true);
    for (const id of UI_SOUND_IDS) expect(ids.has(id)).toBe(true);
    for (const id of ['sfx_enemy_death', 'sfx_enemy_death_elite', 'sfx_enemy_death_boss', 'sfx_pickup_gold', 'sfx_synergy', 'sfx_level_up', 'sfx_door_open', 'sfx_chest_open', 'sfx_shrine_activate', 'sfx_revive', 'sfx_player_downed']) {
      expect(ids.has(id), id).toBe(true);
    }
  });

  it('derives content events from the registries with fallbacks and sources', () => {
    const cat = collectAudioCatalog();
    const by = new Map(cat.map((e) => [e.id, e]));
    // region data wins over the convention
    expect(by.get('music_fx_region')?.tier).toBe('core');
    expect(by.get('music_combat_fx_region')?.fallback).toBe('music_combat');
    expect(by.get('music_elite_fx_region')?.fallback).toBe('music_elite');
    expect(by.get('ambient_fx_region')?.brief).toContain('Testgebiet');
    // abilities
    expect(by.get('sfx_cast_fx_slash')?.fallback).toBe('sfx_cast_physical');
    expect(by.get('sfx_cast_fx_roll')?.fallback).toBe('sfx_dash');
    expect(by.get('sfx_fx_bolt_cast')?.fallback).toBe('sfx_cast_lightning');
    expect(by.get('sfx_fx_bolt_impact')?.fallback).toBe('sfx_hit_lightning');
    expect(by.has('sfx_cast_fx_bolt')).toBe(false); // own audio id replaces the convention
    // enemies + bosses
    expect(by.get('sfx_fx_ghoul_death')?.fallback).toBe('sfx_enemy_death');
    expect(by.get('sfx_fx_ghoul_aggro')?.fallback).toBe('sfx_enemy_aggro');
    expect(by.get('sfx_fx_ghoul_claw')?.fallback).toBe('sfx_enemy_attack');
    expect(by.get('sfx_boss_fx_lord_death')?.fallback).toBe('sfx_enemy_death_boss');
    expect(by.get('music_boss_fx_lord_p1')?.fallback).toBe('music_boss_phase_1');
    expect(by.get('music_boss_fx_lord_p2')?.fallback).toBe('music_boss_phase_2');
    expect(by.get('music_fx_lord_finale')?.fallback).toBe('music_boss_phase_3');
    expect(by.has('music_boss_fx_lord_p3')).toBe(false);
    expect(by.get('sfx_env_flooded')?.fallback).toBe('sfx_env_change');
    // statuses, synergies, soul acts
    expect(by.get('sfx_status_fx_burn')?.fallback).toBe('sfx_status_dot');
    expect(by.get('sfx_synergy_fx_syn')?.fallback).toBe('sfx_synergy');
    expect(by.get('sfx_soul_fx_act')?.fallback).toBe('sfx_soul_act');
    // cutscene music / env
    expect(by.get('music_fx_cut')?.sources).toEqual(['cutscene:fx_cut']);
    expect(by.get('sfx_env_darkness')).toBeDefined();
  });

  it('voice lines carry text, speaker voice profile and all their sources', () => {
    const by = new Map(collectAudioCatalog().map((e) => [e.id, e]));
    const npc = by.get('voice_fx_npc_01');
    expect(npc?.category).toBe('voice');
    expect(npc?.text).toBe('Willkommen, Wanderer.');
    expect(npc?.voiceProfile).toBe('fx_keeper');
    expect(npc?.loop).toBeUndefined();
    expect(npc?.brief).toContain('Hüterin');
    // reused line: the second occurrence (dialog, with its emotion) is appended to the brief
    expect(npc?.brief).toContain('Auch verwendet: Dialog „fx_dialog“');
    expect(npc?.brief).toContain('Emotion');
    expect(npc?.sources.sort()).toEqual(['cutscene:fx_cut', 'dialog:fx_dialog']);
    expect(by.get('voice_fx_lord_01')?.voiceProfile).toBe('fx_lord_voice');
    expect(by.get('voice_fx_narr_01')?.voiceProfile).toBe('narrator');
    expect(by.get('voice_fx_lore_01')?.text).toBe('Einst …');
  });

  it('coverage report splits missing core and specific events', () => {
    const cov = catalogCoverage((id) => id === 'music_hub', ['music_hub', 'sfx_unknown_script_id']);
    expect(cov.playable).toBe(1);
    expect(cov.missingCore.length + cov.missingSpecific.length).toBe(cov.total - 1);
    expect(cov.missingCore.some((e) => e.id === 'sfx_hit')).toBe(true);
    expect(cov.missingSpecific.some((e) => e.id === 'sfx_cast_fx_slash')).toBe(true);
    expect(cov.uncatalogued).toEqual(['sfx_unknown_script_id']);
  });
});
