/**
 * Minimal fixture content for the audio director / catalogue tests. Registered into DB once per test file
 * (vitest isolates modules per file). Only the fields the audio module reads are filled; the casts keep the
 * fixtures short without touching the real content.
 */
import { DB } from '@/data/registry';
import type {
  AbilityDef,
  BossDef,
  CutsceneDef,
  DialogDef,
  EnemyDef,
  LoreDef,
  NpcDef,
  RegionDef,
  SoulActDef,
  StatusDef,
  SynergyDef,
} from '@/data/types';

let registered = false;

export const FX = {
  region: 'fx_region',
  boss: 'boss_fx_lord',
  enemy: 'fx_ghoul',
  ability: 'fx_slash',
  abilityAudio: 'fx_bolt',
  status: 'fx_burn',
  synergy: 'fx_syn',
} as const;

export function registerFixtures(): void {
  if (registered) return;
  registered = true;
  DB.regions.add({
    id: FX.region,
    name: 'Testgebiet',
    subtitle: 'Fixture',
    desc: 'Nebel und kalter Stein.',
    music: { explore: 'music_fx_region', combat: 'music_combat_fx_region', elite: 'music_elite_fx_region' },
    ambience: 'ambient_fx_region',
  } as unknown as RegionDef);
  DB.abilities.add({ id: FX.ability, name: 'Hieb', desc: 'Ein Schlag.', slot: 'basic', owner: 'fx_class', dtype: 'physical' } as unknown as AbilityDef);
  DB.abilities.add({
    id: FX.abilityAudio,
    name: 'Blitz',
    desc: 'Ein Blitz.',
    slot: 'skill',
    owner: 'fx_class',
    dtype: 'lightning',
    audio: { cast: 'sfx_fx_bolt_cast', impact: 'sfx_fx_bolt_impact' },
  } as unknown as AbilityDef);
  DB.abilities.add({ id: 'fx_roll', name: 'Rolle', desc: 'Ausweichen.', slot: 'dash', owner: 'fx_class' } as unknown as AbilityDef);
  DB.enemies.add({
    id: FX.enemy,
    name: 'Ghul',
    desc: 'Hungrig.',
    category: 'melee',
    region: FX.region,
    attacks: [{ id: 'claw', name: 'Klaue', pattern: 'melee', dtype: 'physical', windup: 0.4, audio: 'sfx_fx_ghoul_claw' }],
  } as unknown as EnemyDef);
  DB.enemies.add({
    id: FX.boss,
    name: 'Fürst',
    title: 'Herr der Tests',
    desc: 'Ein Boss.',
    category: 'boss',
    region: FX.region,
    attacks: [],
    voiceProfile: 'fx_lord_voice',
    phases: [
      { name: 'Erwachen', hpBelow: 1, attacks: [] },
      { name: 'Zorn', hpBelow: 0.6, attacks: [], arenaState: 'flooded' },
      { name: 'Ende', hpBelow: 0.3, attacks: [], music: 'music_fx_lord_finale' },
    ],
  } as unknown as BossDef);
  DB.statuses.add({ id: FX.status, name: 'Brand', desc: 'Brennt.', kind: 'dot' } as unknown as StatusDef);
  DB.synergies.add({ id: FX.synergy, name: 'Funkenregen', desc: 'Feuer und Blitz.' } as unknown as SynergyDef);
  DB.soulActs.add({ id: 'fx_act', name: 'Seelenband', desc: 'Gemeinsam.' } as unknown as SoulActDef);
  DB.npcs.add({ id: 'fx_npc', name: 'Hüterin', voiceProfile: 'fx_keeper' } as unknown as NpcDef);
  DB.dialogs.add({
    id: 'fx_dialog',
    lines: [
      { speaker: 'fx_npc', text: 'Willkommen, Wanderer.', voice: 'voice_fx_npc_01', emotion: 'solemn' },
      { speaker: 'p1', text: 'Danke.' },
      { speaker: FX.boss, text: 'Ihr werdet fallen!', voice: 'voice_fx_lord_01', emotion: 'angry' },
    ],
  } as unknown as DialogDef);
  DB.cutscenes.add({
    id: 'fx_cut',
    name: 'Ankunft',
    steps: [
      { t: 'music', id: 'music_fx_cut' },
      { t: 'line', speaker: 'narrator', text: 'Es begann im Nebel.', voice: 'voice_fx_narr_01' },
      // the same voice id in a second place must not create a duplicate
      { t: 'line', speaker: 'fx_npc', text: 'Willkommen, Wanderer.', voice: 'voice_fx_npc_01' },
      { t: 'env', change: 'darkness' },
    ],
  } as unknown as CutsceneDef);
  DB.lore.add({ id: 'fx_lore', title: 'Alte Schrift', category: 'chronik', text: 'Einst …', voice: 'voice_fx_lore_01' } as unknown as LoreDef);
}
