/** HARNESS ONLY — in-memory ProfileStore with a plausible mid-game profile. */
import type { ProfileStore, ProfileStoreEvents } from '@/app/api';
import type { PlayerLoadout } from '@/sim/api';
import type { CharacterSave, Profile, SaveEnvelope, Settings } from '@/save/schema';
import { Emitter } from '@/shared/emitter';
import { SAVE_VERSION, type ClassId } from '@/shared/ids';

export function defaultSettings(): Settings {
  return {
    controls: { layout: {}, joystickMode: 'floating', joystickSize: 1, joystickDeadzone: 0.12, sensitivity: 1, buttonScale: 1, buttonOpacity: 0.85, haptics: true, manualAim: true, autoAttack: true, leftHanded: false, showPotionButton: true },
    graphics: { preset: 'auto', autoPreset: null, benchmarkScore: null, fpsCap: 60, dynamicResolution: true, showFps: false, showPerfOverlay: false, screenShake: 0.8, damageNumbers: true, reducedEffects: false, cameraZoom: 1 },
    audio: { master: 0.8, music: 0.6, sfx: 0.8, voice: 0.9, ambient: 0.5, muteInBackground: true, placeholderTones: false },
    gameplay: { language: 'de', playerName: 'Lyra', tutorialDone: true, textSpeed: 1, autoAdvanceDialog: false, hints: ['dash', 'revive'], lastClass: 'arkanistin', network: { turnUrl: '', turnUser: '', turnCredential: '', signaling: 'auto' } },
  };
}

function character(classId: ClassId, level: number): CharacterSave {
  return { classId, level, xp: 340, talents: {}, bonusTalentPoints: 1, equipment: {}, skills: ['', '', ''], ultimate: null, soulAct: '', potion: '', stats: { kills: 1842, bossKills: 3, expeditions: 14, deaths: 6, damage: 912000, playSeconds: 15400 }, builds: [] };
}

export function mockProfile(fresh = false): Profile {
  const now = Date.now();
  return {
    version: SAVE_VERSION,
    id: 'harness-profile',
    createdAt: now - 12 * 86400000,
    updatedAt: now - 95000,
    name: 'Lyra',
    soulRank: fresh ? 1 : 7,
    soulXp: 120,
    characterTalents: {},
    bonusCharacterPoints: 0,
    characters: fresh ? {} : { arkanistin: character('arkanistin', 12), vernichter: character('vernichter', 5) },
    activeClass: fresh ? null : 'arkanistin',
    inventory: [],
    inventoryCapacity: 60,
    gold: 4820,
    soulShards: 37,
    materials: {},
    consumables: {},
    activeElixirs: [],
    campaign: {
      id: 'harness-campaign', flags: [], hubLevels: { smith: 2, alchemist: 1, artifact: 1, library: 1, training: 1, portal: 1, trophy: 1 }, quests: {}, lore: [], bestiary: {}, seenEvents: [], seenCutscenes: [], expeditions: [], bossKills: {}, difficulties: ['wanderer'], ngPlusLevel: 0,
      pact: { level: 3, xp: 40, talents: {}, bonusPoints: 0 }, decisions: {}, trophies: [], stats: { expeditions: 14, successes: 9, synergies: 120, revives: 11, fastestBoss: {} },
    },
    cosmetics: { owned: [], equipped: {} },
    achievements: {},
    settings: defaultSettings(),
    appliedGrants: {},
    playSeconds: fresh ? 0 : 5 * 3600 + 1260,
  };
}

function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export class MockProfileStore implements ProfileStore {
  profile: Profile;
  private readonly events = new Emitter<ProfileStoreEvents>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  /** Counters for tests. */
  writes = 0;

  constructor(profile: Profile = mockProfile()) {
    this.profile = profile;
  }

  on<K extends keyof ProfileStoreEvents>(event: K, fn: (payload: ProfileStoreEvents[K]) => void): () => void {
    return this.events.on(event, fn);
  }

  update(what: ProfileStoreEvents['change']['what'], fn: (p: Profile) => void): void {
    fn(this.profile);
    this.writes++;
    this.profile.updatedAt = Date.now();
    this.events.emit('change', { profile: this.profile, what });
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.events.emit('saved', { at: Date.now() }), 400);
  }

  updateSettings(fn: (s: Settings) => void): void {
    this.update('settings', (p) => fn(p.settings));
  }

  async flush(): Promise<void> {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    this.events.emit('saved', { at: Date.now() });
  }

  exportBackup(): string {
    const envelope: SaveEnvelope = { format: 'rogue-duo-eclipse-save', version: SAVE_VERSION, savedAt: Date.now(), checksum: fnv1a(JSON.stringify(this.profile)), profile: this.profile };
    return JSON.stringify(envelope);
  }

  async importBackup(json: string): Promise<{ ok: boolean; error?: string }> {
    let env: SaveEnvelope;
    try {
      env = JSON.parse(json) as SaveEnvelope;
    } catch {
      return { ok: false, error: 'Die Datei enthält kein gültiges JSON.' };
    }
    if (!env || env.format !== 'rogue-duo-eclipse-save' || !env.profile) return { ok: false, error: 'Das ist keine Sicherung von ROGUE DUO – ECLIPSE.' };
    if (env.version > SAVE_VERSION) return { ok: false, error: 'Die Sicherung stammt aus einer neueren Spielversion.' };
    if (env.checksum !== fnv1a(JSON.stringify(env.profile))) return { ok: false, error: 'Die Prüfsumme stimmt nicht – die Datei ist beschädigt.' };
    this.profile = env.profile;
    this.events.emit('change', { profile: this.profile, what: 'all' });
    return { ok: true };
  }

  async reset(): Promise<void> {
    this.profile = mockProfile(true);
    this.events.emit('change', { profile: this.profile, what: 'all' });
  }

  buildLoadout(classId: ClassId): PlayerLoadout {
    const c = this.profile.characters[classId];
    return {
      name: this.profile.settings.gameplay.playerName, classId, level: c?.level ?? 1, soulRank: this.profile.soulRank, talents: c?.talents ?? {}, skills: c?.skills ?? ['', '', ''], ultimate: c?.ultimate ?? null, items: [], soulAct: c?.soulAct ?? '', potion: c?.potion ?? '', elixirs: [], cosmetics: {},
    };
  }
}
