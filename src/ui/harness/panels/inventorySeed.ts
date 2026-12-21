/**
 * HARNESS / TEST ONLY — fills a real Profile through meta functions with a rich state for the inventory and
 * character panels: several characters, 60+ items of all rarities (uniques, set pieces, artifacts incl. an
 * unidentified one), materials, gold, consumables, quests in different states, lore, hub levels, cosmetics.
 * Deterministic (fixed seed). Content that is not registered (yet) is skipped.
 */
import type { GameClient } from '@/app/api';
import { DB } from '@/data/registry';
import type { ItemInstance } from '@/data/types';
import {
  addItem,
  addXp,
  allocate,
  applyHubLevel,
  applyProgress,
  applyReward,
  claimQuest,
  enchantItem,
  enchantsFor,
  equip,
  generateArtifact,
  generateItem,
  identifyArtifact,
  itemKind,
  queueElixir,
  refreshQuests,
  sellItem,
  setActiveClass,
  setLocked,
  setPotion,
  treeView,
  upgradeArtifact,
  upgradeItem,
} from '@/meta';
import type { Profile } from '@/save/schema';
import { CLASS_IDS, HUB_BUILDING_IDS, RARITIES, type ClassId, type ItemKind, type Rarity } from '@/shared/ids';
import { Rng } from '@/shared/rng';
import type { PlayerHud, RunPhase, RunState } from '@/sim/api';
import { equipCosmetic } from '../../panels/inventory/cosmetics';

export interface SeedOptions {
  classId?: ClassId;
  /** Overfill the stash so that items wait in the mailbox. */
  mailbox?: boolean | 'partial';
}

const KINDS: ItemKind[] = ['weapon', 'helm', 'armor', 'gloves', 'boots', 'amulet', 'ring'];

export function availableClassIds(): ClassId[] {
  return CLASS_IDS.filter((c) => DB.classes.has(c));
}

/** Seed `p` in place. Returns the class that ends up active. */
export function seedInventoryProfile(p: Profile, opts: SeedOptions = {}): ClassId | null {
  const rng = new Rng(20261215);
  const classes = availableClassIds();
  if (classes.length === 0) return null;
  const main = opts.classId && classes.includes(opts.classId) ? opts.classId : (classes.includes('arkanistin') ? 'arkanistin' : (classes[0] as ClassId));
  p.name = 'Lyra';
  p.settings.gameplay.playerName = 'Lyra';

  // several characters at different levels
  for (const c of classes) setActiveClass(p, c);
  setActiveClass(p, main);
  for (const b of HUB_BUILDING_IDS) applyHubLevel(p, b, b === 'smith' ? 4 : 3);
  classes.forEach((c, i) => addXp(p, c === main ? 31000 : 2400 + i * 1900, { classId: c, coop: true }));
  const level = p.characters[main]?.level ?? 1;

  // wealth: gold, shards, every generic material, consumables, some cosmetics
  const materials: Record<string, number> = {};
  DB.materials.all().forEach((m, i) => {
    if (i % 5 !== 4) materials[m.id] = m.region ? 3 + ((i * 7) % 19) : 12 + ((i * 37) % 180);
  });
  const consumables: Record<string, number> = {};
  DB.consumables.all().forEach((c, i) => {
    if (i % 3 !== 2) consumables[c.id] = 1 + ((i * 5) % 6);
  });
  const cosmetics = DB.cosmetics.all().filter((_, i) => i % 2 === 0).map((c) => c.id);
  applyReward(p, { gold: 18450, soulShards: 372, materials, consumables, cosmetics, characterPoints: 2 }, rng, { classId: main, coop: true });
  // wear one owned cosmetic of every kind except the banner (so one group shows the "nothing worn" state)
  const wornKinds = new Set<string>();
  for (const id of cosmetics) {
    const kind = DB.cosmetics.find(id)?.kind;
    if (!kind || kind === 'banner' || wornKinds.has(kind)) continue;
    if (equipCosmetic(p, id).ok) wornKinds.add(kind);
  }

  // talents: spend a few class points so that tooltips differ from the base values
  for (const tree of DB.talentTrees.all().filter((t) => t.pool === 'class' && t.classId === main)) {
    for (let n = 0; n < 6; n++) {
      const next = treeView(p, tree.id).find((v) => v.state === 'available');
      if (!next || !allocate(p, tree.id, next.node.id).ok) break;
    }
  }

  // items: every kind in every non-unique rarity, for the main class and (unusable) for another class
  const other = classes.find((c) => c !== main) ?? main;
  const push = (item: ItemInstance, seen = false): ItemInstance => {
    if (seen) item.isNew = false;
    addItem(p, item);
    return item;
  };
  const plain: Rarity[] = ['common', 'uncommon', 'rare', 'epic'];
  const made: ItemInstance[] = [];
  for (const kind of KINDS) {
    plain.forEach((rarity, ri) => {
      made.push(push(generateItem(rng, { classId: main, ilvl: Math.max(1, level - 6 + ri * 2 + (kind.length % 3)), rarity, kind }), ri < 2));
    });
  }
  for (const rarity of plain) push(generateItem(rng, { classId: other, ilvl: level, rarity, kind: 'weapon' }), true);
  // older finds of lower item level (fodder for mass salvage and the "Stufe" sort)
  for (const kind of KINDS) for (const rarity of ['common', 'uncommon', 'rare'] as Rarity[]) push(generateItem(rng, { classId: main, ilvl: Math.max(1, level - 10), rarity, kind }), true);
  push(generateItem(rng, { classId: main, ilvl: level, rarity: 'rare', kind: 'ring' }));
  push(generateItem(rng, { classId: main, ilvl: level + 1, rarity: 'epic', kind: 'ring' }));

  // uniques: class legendaries, a full set (two pieces worn later), one mythic
  const uniques = DB.uniques.all();
  const usable = (classIds: ClassId[] | undefined, c: ClassId): boolean => !classIds || classIds.includes(c);
  const legendaries = uniques.filter((u) => !u.set && u.rarity === 'legendary' && usable(u.classes, main)).slice(0, 5);
  for (const u of legendaries) made.push(push(generateItem(rng, { classId: main, ilvl: level, rarity: 'legendary', unique: u.id })));
  const mythic = uniques.find((u) => u.rarity === 'mythic' && usable(u.classes, main));
  if (mythic) push(generateItem(rng, { classId: main, ilvl: level + 2, rarity: 'mythic', unique: mythic.id }));
  const foreign = uniques.find((u) => !u.set && u.classes && !u.classes.includes(main));
  if (foreign) push(generateItem(rng, { classId: other, ilvl: level, rarity: 'legendary', unique: foreign.id }), true);
  const set = DB.sets.all().find((s) => usable(s.classes, main) && s.pieces.length >= 4);
  const setItems: ItemInstance[] = [];
  if (set) for (const piece of set.pieces.slice(0, 3)) setItems.push(push(generateItem(rng, { classId: main, ilvl: level, rarity: 'legendary', unique: piece }), true));

  // artifacts: a resonance pair, a few more, one unidentified
  const arts = DB.artifacts.all();
  const pairA = arts.find((a) => a.resonance && DB.artifacts.has(a.resonance.with) && !a.needsIdentify);
  const artifactItems: ItemInstance[] = [];
  if (pairA?.resonance) {
    artifactItems.push(push(generateArtifact(rng, { rarity: pairA.rarity, ilvl: level, id: pairA.id }), true));
    artifactItems.push(push(generateArtifact(rng, { rarity: 'rare', ilvl: level, id: pairA.resonance.with }), true));
  }
  for (const a of arts.filter((x) => x !== pairA && x.id !== pairA?.resonance?.with && !x.needsIdentify).slice(0, 4)) push(generateArtifact(rng, { rarity: a.rarity, ilvl: level, id: a.id }));
  const hidden = arts.find((a) => a.needsIdentify);
  if (hidden) push(generateArtifact(rng, { rarity: hidden.rarity, ilvl: level, id: hidden.id }));

  // wear a sensible set of gear: best plain item per slot, two set pieces, both resonance artifacts
  const wear = (item: ItemInstance | undefined): void => {
    if (item && p.inventory.includes(item)) equip(p, main, item.uid);
  };
  const best = (kind: ItemKind, rarity: Rarity): ItemInstance | undefined => made.find((it) => itemKind(it) === kind && it.rarity === rarity);
  wear(made.find((it) => itemKind(it) === 'weapon' && it.rarity === 'legendary') ?? best('weapon', 'epic'));
  wear(best('amulet', 'rare'));
  wear(best('ring', 'epic'));
  wear(best('ring', 'uncommon'));
  wear(best('boots', 'uncommon'));
  for (const it of setItems.slice(0, 2)) wear(it);
  for (const it of artifactItems) {
    if (it.identified === false) identifyArtifact(p, it.uid);
    wear(it);
  }
  const ch = p.characters[main];
  // smith work on worn and stored items; a few locks
  const weapon = ch?.equipment.weapon;
  if (weapon) {
    for (let i = 0; i < 3; i++) upgradeItem(p, weapon.uid);
    const ench = enchantsFor(p, weapon).find((e) => e.available);
    if (ench) enchantItem(p, weapon.uid, ench.def.id);
    setLocked(p, weapon.uid, true);
  }
  if (artifactItems[0]) upgradeArtifact(p, artifactItems[0].uid);
  const stored = p.inventory;
  if (stored[3]) upgradeItem(p, stored[3].uid);
  if (stored[8]) {
    upgradeItem(p, stored[8].uid);
    upgradeItem(p, stored[8].uid);
  }
  for (const it of stored.filter((x) => x.rarity === 'legendary').slice(0, 2)) setLocked(p, it.uid, true);

  // supplies
  const potion = DB.consumables.all().find((c) => c.kind === 'potion' && (p.consumables[c.id] ?? 0) > 0);
  if (potion) setPotion(p, main, potion.id);
  const elixir = DB.consumables.all().find((c) => c.kind === 'elixir' && (p.consumables[c.id] ?? 0) > 0);
  if (elixir) queueElixir(p, elixir.id);

  // campaign: lore, kills, expeditions, quests in different states
  DB.lore.all().slice(0, 9).forEach((l) => applyProgress(p, { p: 'lore', id: l.id }, { classId: main }));
  for (let i = 0; i < 240; i++) applyProgress(p, { p: 'kill', enemy: 'harness_dummy', category: 'beast', region: 'fluesterwald', elite: i % 12 === 0, boss: i % 80 === 79 }, { classId: main });
  for (let i = 0; i < 7; i++) applyProgress(p, { p: 'expedition', region: 'fluesterwald', expedition: 'free', difficulty: 0, modifiers: 0, downs: i % 3, minutes: 18 + i, success: i !== 3, ngPlus: false }, { classId: main });
  for (let i = 0; i < 11; i++) applyProgress(p, { p: 'synergy', id: 'harness' });
  for (let i = 0; i < 4; i++) applyProgress(p, { p: 'revive' });
  refreshQuests(p);
  const ready = Object.keys(p.campaign.quests).find((id) => p.campaign.quests[id]?.state === 'ready');
  if (ready) claimQuest(p, ready, rng, { classId: main, coop: true });
  if (ch) {
    ch.stats.damage += 1843200;
    ch.stats.deaths += 5;
    ch.stats.playSeconds += 5 * 3600 + 1260;
  }
  p.playSeconds += 9 * 3600 + 480;

  // most of the stash has been looked at already; the latest finds are still marked as new
  p.inventory.forEach((it, i) => {
    if (i % 4 !== 1) it.isNew = false;
  });

  // mailbox: overfill the stash with fresh loot
  if (opts.mailbox) {
    let guard = 0;
    while ((p.mailbox?.length ?? 0) < 6 && guard++ < 200) {
      const rarity = RARITIES[guard % 4] as Rarity;
      addItem(p, generateItem(rng, { classId: main, ilvl: level, rarity, kind: KINDS[guard % KINDS.length] }));
    }
    // 'partial': a few free places, so only a part of the mailbox fits
    if (opts.mailbox === 'partial') for (const it of p.inventory.filter((x) => x.rarity === 'common' && !x.locked).slice(0, 4)) sellItem(p, it.uid);
  }
  return main;
}

// ── mock session ─────────────────────────────────────────────────────────────

export type MockScene = 'hub' | 'training' | 'combat' | 'cleared';

export interface MockGame extends GameClient {
  /** Loadouts pushed through updateLoadout (for assertions). */
  readonly loadouts: unknown[];
  /** Change the run phase and notify 'run' listeners. */
  setPhase(phase: RunPhase): void;
}

/** A small GameClient stand-in: hub / training, or an expedition room in combat or cleared, with run boons. */
export function createMockGame(scene: MockScene): MockGame {
  const listeners = new Map<string, Set<(p: unknown) => void>>();
  const inExpedition = scene === 'combat' || scene === 'cleared';
  const boons: Record<string, number> = {};
  if (inExpedition) DB.boons.all().slice(0, 4).forEach((b, i) => (boons[b.id] = Math.min(b.maxStacks ?? 1, 1 + (i % 2))));
  const run = {
    rev: 1,
    scene: scene === 'hub' ? 'hub' : scene === 'training' ? 'training' : 'fluesterwald',
    phase: scene === 'combat' ? 'combat' : scene === 'cleared' ? 'cleared' : 'idle',
    paused: false,
    pauseReason: '',
    expedition: inExpedition
      ? {
          setup: { regionId: 'fluesterwald', expeditionId: 'free', difficulty: 'wanderer', modifiers: [], seed: 7, ngPlus: false },
          name: 'Freie Expedition – Flüsterwald',
          map: { nodes: [], current: 0 },
          roomIndex: 3,
          roomType: 'combat',
          time: 512,
          shards: 84,
          keys: 1,
          rewardMul: 1.2,
          modifiers: [],
        }
      : null,
    objective: '',
    wave: 1,
    waves: 3,
    enemiesLeft: scene === 'combat' ? 6 : 0,
    soulEnergy: 40,
    soulEnergyMax: 100,
    boss: null,
    votes: [-1, -1],
    ready: [false, false],
    dialog: null,
    cutscene: null,
    event: null,
    shop: null,
    boonChoice: [null, null],
    challenge: null,
    summary: null,
    players: [null, null],
    training: null,
  } as unknown as RunState;
  const hud = {
    player: 0,
    boons,
    stats: { dps: 1284, damageDone: 96400, damageTaken: 8120, healingDone: 2310, kills: 57, downs: 1, revives: 2 },
    rev: 1,
  } as unknown as PlayerHud;
  const loadouts: unknown[] = [];
  const game = {
    role: 'solo',
    localPlayer: 0,
    run,
    hud,
    partnerHud: null,
    layout: null,
    session: null,
    loadouts,
    on(event: string, fn: (p: unknown) => void) {
      let set = listeners.get(event);
      if (!set) listeners.set(event, (set = new Set()));
      set.add(fn);
      return () => void set.delete(fn);
    },
    updateLoadout: (l: unknown) => void loadouts.push(l),
    reportProgress: () => undefined,
    reportHubUpgrade: () => undefined,
    setPaused: () => undefined,
    setInput: () => undefined,
    command: () => undefined,
    requestExpedition: () => undefined,
    leave: () => undefined,
    setPhase(phase: RunPhase) {
      (run as { phase: RunPhase }).phase = phase;
      (run as { rev: number }).rev++;
      for (const fn of listeners.get('run') ?? []) fn(run);
    },
  };
  return game as unknown as MockGame;
}
