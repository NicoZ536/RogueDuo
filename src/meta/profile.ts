/**
 * Profile and character creation, defaults, loadout building and structural repair of loaded profiles.
 * Pure: ids and timestamps are passed in (the save layer supplies random ids and the wall clock).
 */
import { SAVE_VERSION } from '../shared/ids';
import type { ClassId } from '../shared/ids';
import { Rng, hashString } from '../shared/rng';
import { DB } from '../data/registry';
import type { ItemBaseDef } from '../data/types';
import { ECONOMY } from '../data/content/items/economy';
import type { CharacterSave, Profile, Settings } from '../save/schema';
import type { PlayerLoadout } from '../sim/api';
import { createCampaign } from './campaign';
import { syncCollection } from './collection';
import { equippedItems } from './inventory';
import { classWeaponFamilies, generateItem } from './loot';

export function defaultSettings(playerName: string): Settings {
  return {
    controls: {
      layout: {},
      joystickMode: 'floating',
      joystickSize: 1,
      joystickDeadzone: 0.12,
      sensitivity: 1,
      buttonScale: 1,
      buttonOpacity: 0.8,
      haptics: true,
      manualAim: true,
      autoAttack: false,
      leftHanded: false,
      showPotionButton: true,
    },
    graphics: {
      preset: 'auto',
      autoPreset: null,
      benchmarkScore: null,
      fpsCap: 0,
      dynamicResolution: true,
      showFps: false,
      showPerfOverlay: false,
      screenShake: 1,
      damageNumbers: true,
      reducedEffects: false,
      cameraZoom: 1,
    },
    audio: { master: 0.8, music: 0.6, sfx: 0.8, voice: 0.9, ambient: 0.6, muteInBackground: true, placeholderTones: false },
    gameplay: {
      language: 'de',
      playerName,
      tutorialDone: false,
      textSpeed: 1,
      autoAdvanceDialog: false,
      hints: [],
      lastClass: null,
      network: { turnUrl: '', turnUser: '', turnCredential: '', signaling: 'auto' },
    },
  };
}

export interface ProfileInit {
  /** Random profile id (default: derived from the name — only unique enough for tests). */
  id?: string;
  /** Random campaign id (default: derived from the profile id). */
  campaignId?: string;
  /** Creation timestamp in ms (default 0). */
  now?: number;
}

export function createProfile(name: string, init: ProfileInit = {}): Profile {
  const cleanName = name.trim() || 'Wanderer';
  const id = init.id ?? 'p' + hashString('profile:' + cleanName).toString(16).padStart(8, '0');
  const now = init.now ?? 0;
  return {
    version: SAVE_VERSION,
    id,
    createdAt: now,
    updatedAt: now,
    name: cleanName,
    soulRank: 1,
    soulXp: 0,
    characterTalents: {},
    bonusCharacterPoints: 0,
    characters: {},
    activeClass: null,
    inventory: [],
    inventoryCapacity: ECONOMY.inventoryCapacity,
    gold: ECONOMY.starterGold,
    soulShards: 0,
    materials: {},
    consumables: { ...ECONOMY.starterConsumables },
    activeElixirs: [],
    campaign: createCampaign(init.campaignId ?? 'c' + hashString('campaign:' + id).toString(16).padStart(8, '0')),
    cosmetics: { owned: [], equipped: {} },
    achievements: {},
    settings: defaultSettings(cleanName),
    appliedGrants: {},
    playSeconds: 0,
    mailbox: [],
    respecs: {},
    questClaims: {},
    collection: [],
    decisionClaims: [],
    classPointsGranted: 0,
  };
}

/** First soul act that needs no co-op talent (empty string when no soul act content is registered). */
export function defaultSoulAct(): string {
  for (const s of DB.soulActs.all()) if (!s.unlockNode) return s.id;
  return '';
}

function lowestTierBase(family: string): ItemBaseDef | undefined {
  let best: ItemBaseDef | undefined;
  for (const b of DB.itemBases.all()) {
    if (b.weaponFamily !== family) continue;
    if (!best || (b.minIlvl ?? 1) < (best.minIlvl ?? 1)) best = b;
  }
  return best;
}

/**
 * New level-1 character with starter gear: a common weapon of the class's first weapon family plus basic
 * armour and boots, default skills from the ClassDef, the default potion and the first free soul act.
 * Missing content (e.g. in tests without item bases) simply results in empty slots.
 */
export function createCharacter(classId: ClassId, rng: Rng = new Rng(hashString('starter:' + classId))): CharacterSave {
  const def = DB.classes.find(classId);
  const character: CharacterSave = {
    classId,
    level: 1,
    xp: 0,
    talents: {},
    bonusTalentPoints: 0,
    equipment: {},
    skills: def ? [def.starterSkills[0], def.starterSkills[1], def.starterSkills[2]] : ['', '', ''],
    ultimate: null,
    soulAct: defaultSoulAct(),
    potion: ECONOMY.defaultPotion,
    stats: { kills: 0, bossKills: 0, expeditions: 0, deaths: 0, damage: 0, playSeconds: 0 },
    builds: [],
  };
  const family = classWeaponFamilies(classId)[0];
  const weaponBase = family ? lowestTierBase(family) : undefined;
  if (weaponBase) {
    const weapon = generateItem(rng, { classId, ilvl: 1, rarity: 'common', base: weaponBase.id });
    weapon.isNew = false;
    character.equipment.weapon = weapon;
  }
  for (const baseId of ECONOMY.starterArmor[classId] ?? []) {
    const base = DB.itemBases.find(baseId);
    if (!base || base.kind === 'weapon' || base.kind === 'ring' || base.kind === 'artifact') continue;
    const item = generateItem(rng, { classId, ilvl: 1, rarity: 'common', base: base.id });
    item.isNew = false;
    character.equipment[base.kind] = item;
  }
  return character;
}

/** Character of the class, created on first use (inherits account-wide bonus class points). */
export function ensureCharacter(profile: Profile, classId: ClassId, rng?: Rng): CharacterSave {
  let character = profile.characters[classId];
  if (!character) {
    character = createCharacter(classId, rng);
    character.bonusTalentPoints = profile.classPointsGranted ?? 0;
    profile.characters[classId] = character;
  }
  return character;
}

export function setActiveClass(profile: Profile, classId: ClassId, rng?: Rng): CharacterSave {
  const character = ensureCharacter(profile, classId, rng);
  profile.activeClass = classId;
  profile.settings.gameplay.lastClass = classId;
  return character;
}

/** Everything the simulation needs to compile this class's build. Does not modify the profile. */
export function buildLoadout(profile: Profile, classId: ClassId): PlayerLoadout {
  const character = profile.characters[classId] ?? createCharacter(classId);
  const potionOk = character.potion === ECONOMY.defaultPotion || (profile.consumables[character.potion] ?? 0) > 0;
  return {
    name: profile.settings.gameplay.playerName || profile.name,
    classId,
    level: character.level,
    soulRank: profile.soulRank,
    talents: { ...character.talents, ...profile.characterTalents },
    skills: [character.skills[0], character.skills[1], character.skills[2]],
    ultimate: character.ultimate,
    items: equippedItems(character),
    soulAct: character.soulAct,
    potion: potionOk ? character.potion : ECONOMY.defaultPotion,
    elixirs: profile.activeElixirs.slice(),
    cosmetics: { ...profile.cosmetics.equipped },
    gold: profile.gold,
  };
}

// ── Structural repair ────────────────────────────────────────────────────────

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function clone<T>(v: T): T {
  return v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T);
}

/** Recursively add keys that exist in `defaults` but are missing (or of the wrong basic type) in `target`. */
function fillDefaults(target: Record<string, unknown>, defaults: Record<string, unknown>): void {
  for (const key of Object.keys(defaults)) {
    const d = defaults[key];
    const t = target[key];
    if (t === undefined) {
      target[key] = clone(d);
      continue;
    }
    // nullable fields (activeClass, ultimate, autoPreset …): any present value is kept
    if (d === null || t === null) continue;
    if (Array.isArray(d)) {
      if (!Array.isArray(t)) target[key] = clone(d);
    } else if (isPlainObject(d)) {
      if (isPlainObject(t)) fillDefaults(t, d);
      else target[key] = clone(d);
    } else if (typeof t !== typeof d) {
      target[key] = clone(d);
    }
  }
}

function finite(v: unknown, fallback: number, min = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, v) : fallback;
}

/** Null when `raw` looks like a profile; otherwise a German description of what is wrong. */
export function profileShapeError(raw: unknown): string | null {
  if (!isPlainObject(raw)) return 'Die Daten enthalten kein Profil.';
  if (typeof raw.id !== 'string' || raw.id.length === 0) return 'Dem Profil fehlt die Kennung.';
  if (typeof raw.version !== 'number') return 'Dem Profil fehlt die Versionsnummer.';
  if (!Array.isArray(raw.inventory)) return 'Das Inventar des Profils ist beschädigt.';
  if (!isPlainObject(raw.characters)) return 'Die Charaktere des Profils sind beschädigt.';
  if (!isPlainObject(raw.campaign)) return 'Der Kampagnenfortschritt des Profils ist beschädigt.';
  return null;
}

/**
 * Bring a loaded (and already migrated) profile into a complete, consistent shape: missing fields get their
 * defaults, numbers are clamped to sane values. Existing data is never removed. Mutates and returns `p`.
 */
export function sanitizeProfile(p: Profile): Profile {
  // decisions taken before the claims were counted were paid at the vote
  if (!Array.isArray(p.decisionClaims)) p.decisionClaims = Object.keys(isPlainObject(p.campaign?.decisions) ? p.campaign.decisions : {});
  const defaults = createProfile(typeof p.name === 'string' && p.name ? p.name : 'Wanderer', { id: p.id, campaignId: p.campaign?.id, now: p.createdAt });
  fillDefaults(p as unknown as Record<string, unknown>, defaults as unknown as Record<string, unknown>);
  p.version = SAVE_VERSION;
  p.gold = Math.floor(finite(p.gold, 0));
  p.soulShards = Math.floor(finite(p.soulShards, 0));
  p.soulRank = Math.floor(finite(p.soulRank, 1, 1));
  p.soulXp = Math.floor(finite(p.soulXp, 0));
  p.inventoryCapacity = Math.floor(finite(p.inventoryCapacity, ECONOMY.inventoryCapacity, 1));
  p.playSeconds = finite(p.playSeconds, 0);
  p.campaign.pact.level = Math.floor(finite(p.campaign.pact.level, 1, 1));
  p.campaign.ngPlusLevel = Math.floor(finite(p.campaign.ngPlusLevel, 0));
  p.inventory = p.inventory.filter((it) => isPlainObject(it) && typeof (it as { uid?: unknown }).uid === 'string');
  for (const classId of Object.keys(p.characters) as ClassId[]) {
    const ch = p.characters[classId];
    if (!isPlainObject(ch)) {
      delete p.characters[classId];
      continue;
    }
    const fresh = createCharacter(classId);
    fresh.equipment = {};
    fillDefaults(ch as unknown as Record<string, unknown>, fresh as unknown as Record<string, unknown>);
    ch.classId = classId;
    ch.level = Math.floor(finite(ch.level, 1, 1));
    ch.xp = Math.floor(finite(ch.xp, 0));
  }
  if (p.activeClass && !p.characters[p.activeClass]) p.activeClass = null;
  syncCollection(p);
  return p;
}
