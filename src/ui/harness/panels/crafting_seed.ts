/**
 * HARNESS / TESTS ONLY — fills a real profile through the meta layer so the crafting panels have something to show:
 * several characters, 60+ items of every rarity (uniques, set pieces, artifacts incl. unidentified ones and
 * resonance pairs), materials, gold, consumables, quests in different states, lore and hub levels.
 *
 * Everything is deterministic (fixed seed) and goes through functions of '@/meta' — no hand-written item JSON.
 */
import { DB } from '@/data/registry';
import type { ItemInstance } from '@/data/types';
import type { Profile } from '@/save/schema';
import type { ClassId, HubBuildingId, ItemKind, Rarity } from '@/shared/ids';
import { RARITIES } from '@/shared/ids';
import { Rng } from '@/shared/rng';
import {
  addItem,
  addXp,
  applyProgress,
  applyReward,
  applyWeaponMod,
  claimQuest,
  craft,
  enchantItem,
  ensureCharacter,
  equip,
  generateArtifact,
  generateItem,
  itemBase,
  queueElixir,
  refreshQuests,
  resonancesOf,
  setActiveClass,
  setLocked,
  setPotion,
  upgradeItem,
} from '@/meta';

export type SeedState = 'rich' | 'early' | 'max' | 'poor' | 'empty' | 'many';

export const SEED_STATES: readonly SeedState[] = ['rich', 'early', 'max', 'poor', 'empty', 'many'];

const KINDS: Exclude<ItemKind, 'artifact'>[] = ['weapon', 'helm', 'armor', 'gloves', 'boots', 'amulet', 'ring'];

/** Story flags that gate the first building levels (conventions of content/hub/buildings.ts). */
function storyFlags(seals: number): string[] {
  const flags = ['exp_fw_exp1_done', 'exp_fw_exp2_done', 'exp_fw_exp3_done'];
  for (let n = 1; n <= seals; n++) flags.push(`seal_${n}_restored`);
  return flags;
}

function setHub(p: Profile, levels: Partial<Record<HubBuildingId, number>>): void {
  for (const id of Object.keys(levels) as HubBuildingId[]) applyProgress(p, { p: 'hub', building: id, level: levels[id] as number });
}

function grantEverything(p: Profile, rng: Rng, gold: number, shards: number, perMaterial: number): void {
  const materials: Record<string, number> = {};
  for (const m of DB.materials.all()) materials[m.id] = Math.max(1, Math.round(perMaterial / (1 + RARITIES.indexOf(m.rarity))));
  applyReward(p, { gold, soulShards: shards, materials }, rng);
}

function give(p: Profile, item: ItemInstance): ItemInstance {
  addItem(p, item);
  item.isNew = false;
  return item;
}

/** A resonance pair (declaring artifact + partner) the registry knows; index picks different pairs. */
function resonancePairs(): [string, string][] {
  const out: [string, string][] = [];
  for (const a of DB.artifacts.all()) if (a.resonance && DB.artifacts.has(a.resonance.with)) out.push([a.id, a.resonance.with]);
  return out;
}

function seedItems(p: Profile, rng: Rng, classes: ClassId[], count: number): void {
  const main = classes[0] as ClassId;
  const level = p.characters[main]?.level ?? 1;
  // a full set of gear for the main character in rising rarities, then equip it
  const worn: Rarity[] = ['epic', 'rare', 'epic', 'rare', 'uncommon', 'rare', 'epic'];
  KINDS.forEach((kind, i) => {
    const it = give(p, generateItem(rng, { classId: main, ilvl: level, rarity: worn[i] as Rarity, kind }));
    equip(p, main, it.uid);
  });
  // stash: every rarity for every class, all kinds
  const rarities: Rarity[] = ['common', 'common', 'uncommon', 'uncommon', 'rare', 'rare', 'epic'];
  let n = 0;
  while (n < count) {
    const classId = classes[n % classes.length] as ClassId;
    const kind = KINDS[(n * 3) % KINDS.length] as ItemKind;
    give(p, generateItem(rng, { classId, ilvl: Math.max(1, level - (n % 9)), rarity: rarities[n % rarities.length] as Rarity, kind }));
    n++;
  }
  // uniques: legendary and mythic rolls for the main class + two pieces of a set
  for (let i = 0; i < 4; i++) give(p, generateItem(rng, { classId: main, ilvl: level, rarity: 'legendary', difficulty: Infinity, ngPlus: true }));
  give(p, generateItem(rng, { classId: main, ilvl: level, rarity: 'mythic', difficulty: Infinity, ngPlus: true }));
  const set = DB.sets.all().find((s) => !s.classes || s.classes.includes(main)) ?? DB.sets.all()[0];
  if (set) for (const piece of set.pieces.slice(0, 2)) give(p, generateItem(rng, { classId: main, ilvl: level, rarity: 'legendary', unique: piece }));
}

function seedArtifacts(p: Profile, rng: Rng, main: ClassId): void {
  const level = p.characters[main]?.level ?? 1;
  const pairs = resonancePairs();
  const used = new Set<string>();
  const make = (id: string, identified?: boolean): ItemInstance => {
    const it = give(p, generateArtifact(rng, { rarity: DB.artifacts.get(id).rarity, ilvl: level, id }));
    if (identified !== undefined) it.identified = identified;
    used.add(id);
    return it;
  };
  // pair 1: both worn (active resonance)
  const p1 = pairs[0];
  if (p1) {
    const a = make(p1[0], true);
    const b = make(p1[1], true);
    equip(p, main, a.uid, 'artifact1');
    equip(p, main, b.uid, 'artifact2');
  }
  // pair 2: both owned, in the stash (ready)
  const p2 = pairs.find((x) => !used.has(x[0]) && !used.has(x[1]));
  if (p2) {
    make(p2[0], true);
    make(p2[1], true);
  }
  // pair 3: one half only (hint)
  const p3 = pairs.find((x) => !used.has(x[0]) && !used.has(x[1]));
  if (p3) make(p3[0], true);
  // some more identified ones of mixed rarity and three unidentified finds
  const rest = DB.artifacts.all().filter((a) => !used.has(a.id) && resonancesOf(a.id).every((r) => !used.has(r.partner.id)));
  for (const a of rest.slice(0, 4)) make(a.id, true);
  for (const a of rest.slice(4, 7)) make(a.id, false);
}

function seedCrafted(p: Profile, rng: Rng, main: ClassId): void {
  const weapon = p.characters[main]?.equipment.weapon;
  if (weapon) {
    for (let i = 0; i < 3; i++) upgradeItem(p, weapon.uid);
    const ench = DB.enchants.all().find((e) => e.kinds.includes('weapon') && (e.requiresSmithLevel ?? 1) <= (p.campaign.hubLevels.smith ?? 0));
    if (ench) enchantItem(p, weapon.uid, ench.id);
    const family = itemBase(weapon)?.weaponFamily;
    const mod = DB.weaponMods.all().find((m) => (!m.families || (family && m.families.includes(family))) && (m.requiresSmithLevel ?? 1) <= (p.campaign.hubLevels.smith ?? 0));
    if (mod) applyWeaponMod(p, weapon.uid, mod.id);
  }
  const armor = p.characters[main]?.equipment.armor;
  if (armor) upgradeItem(p, armor.uid);
  // brew what the laboratory offers, equip a potion and queue an elixir
  for (const r of DB.recipes.all().filter((x) => x.building === 'alchemist')) craft(p, r.id, rng);
  const potion = DB.consumables.all().find((c) => c.kind === 'potion' && (p.consumables[c.id] ?? 0) > 0);
  if (potion) setPotion(p, main, potion.id);
  const elixir = DB.consumables.all().find((c) => c.kind === 'elixir' && (p.consumables[c.id] ?? 0) > 0);
  if (elixir) queueElixir(p, elixir.id);
  // lock two stash items
  for (const it of p.inventory.filter((x) => x.rarity === 'epic').slice(0, 2)) setLocked(p, it.uid, true);
}

function seedStory(p: Profile, rng: Rng): void {
  refreshQuests(p);
  for (const lore of DB.lore.all().slice(0, 6)) applyProgress(p, { p: 'lore', id: lore.id });
  const region = DB.regions.all()[0];
  for (const e of (region?.enemies ?? []).slice(0, 4)) for (let i = 0; i < 12; i++) applyProgress(p, { p: 'kill', enemy: e.id, category: 'normal', region: region?.id ?? '', elite: false, boss: false });
  applyProgress(p, { p: 'revive' });
  refreshQuests(p);
  // claim the first quest that is ready so the journal shows active / ready / done side by side
  const ready = Object.keys(p.campaign.quests).filter((id) => p.campaign.quests[id]?.state === 'ready');
  if (ready[0]) claimQuest(p, ready[0], rng);
}

/** Classes available in the registry, preferring the ones named (the manifest may not list all six yet). */
function pickClasses(count: number): ClassId[] {
  const all = DB.classes.all().map((c) => c.id);
  const preferred: ClassId[] = ['vernichter', 'arkanistin', 'schatten', 'paladin', 'druidin', 'nekromant'];
  return preferred.filter((c) => all.includes(c)).slice(0, count);
}

/** Fill `p` (a fresh profile from the real store) for the given scenario. */
export function seedCraftingProfile(p: Profile, state: SeedState = 'rich'): void {
  const rng = new Rng(0xec11b5e);
  const classes = pickClasses(state === 'early' ? 1 : 3);
  const main = classes[0];
  if (!main) return;
  for (const c of classes.slice(1)) ensureCharacter(p, c);
  setActiveClass(p, main);
  p.name = 'Lyra';
  p.settings.gameplay.playerName = 'Lyra';

  if (state === 'early') {
    // right after the first expedition: smith level 1, nothing else built, a handful of finds
    addXp(p, 900, { classId: main });
    applyReward(p, { gold: 220, materials: { mat_eisenschrott: 14, mat_heilkraut: 9, mat_fw_fluesterholz: 6 } }, rng);
    for (let i = 0; i < 5; i++) give(p, generateItem(rng, { classId: main, ilvl: 3, rarity: i < 3 ? 'common' : 'uncommon', kind: KINDS[i % KINDS.length] }));
    const a = DB.artifacts.all().find((x) => x.rarity === 'uncommon') ?? DB.artifacts.all()[0];
    if (a) give(p, generateArtifact(rng, { rarity: a.rarity, ilvl: 3, id: a.id })).identified = false;
    refreshQuests(p);
    return;
  }

  const seals = state === 'max' ? 7 : 2;
  for (const flag of storyFlags(seals)) applyProgress(p, { p: 'flag', flag });
  if (state === 'max') applyProgress(p, { p: 'flag', flag: 'ngplus_unlocked' });
  addXp(p, state === 'max' ? 260000 : 42000, { classId: main });
  for (const c of classes.slice(1)) addXp(p, 6000, { classId: c });
  const lvl = state === 'max' ? 5 : 3;
  setHub(p, { smith: lvl, alchemist: lvl, artifact: lvl, library: 2, training: 2, portal: 2, trophy: 1 });
  grantEverything(p, rng, 60000, 900, 160);

  // stress scenario for the picker's paging: more stash space than a normal profile has
  if (state === 'many') p.inventoryCapacity = 260;
  if (state !== 'empty') {
    seedItems(p, rng, classes, state === 'many' ? 190 : 52);
    seedArtifacts(p, rng, main);
    seedCrafted(p, rng, main);
  }
  seedStory(p, rng);

  if (state === 'poor') {
    // same world, empty pockets: every cost row shows what is missing
    p.gold = 35;
    p.soulShards = 2;
    for (const id of Object.keys(p.materials)) p.materials[id] = id === 'mat_eisenschrott' ? 3 : 0;
    for (const id of Object.keys(p.materials)) if (!p.materials[id]) delete p.materials[id];
  }
}
