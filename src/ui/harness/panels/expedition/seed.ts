/**
 * HARNESS / TESTS ONLY — fills a real profile through the meta layer (no hand-written save data):
 * characters, xp, 60+ items of every rarity (uniques, set pieces, artifacts), materials, consumables, gold,
 * campaign progress (two regions touched, hub levels, lore, bestiary), quests in every state and pact talents.
 */
import { DB } from '@/data/registry';
import {
  addItem,
  addXp,
  allocate,
  applyHubLevel,
  applyProgress,
  applyReward,
  claimQuest,
  ensureCharacter,
  generateArtifact,
  generateItem,
  poolPoints,
  queueElixir,
  questJournal,
  refreshQuests,
  setActiveClass,
  treeView,
  treesOfPool,
} from '@/meta';
import type { Profile } from '@/save/schema';
import { CLASS_IDS, RARITIES, type ClassId } from '@/shared/ids';
import { Rng } from '@/shared/rng';

export type SeedVariant = 'rich' | 'fresh';

export interface SeedReport {
  classes: ClassId[];
  items: number;
  quests: Record<string, number>;
  regionsUnlocked: number;
}

function regionsInOrder(): ReturnType<typeof DB.regions.all> {
  return DB.regions.all().slice().sort((a, b) => a.order - b.order);
}

/** Play through one story expedition as far as the campaign bookkeeping is concerned. */
function completeExpedition(p: Profile, regionId: string, expId: string): void {
  const region = DB.regions.find(regionId);
  const exp = region?.expeditions.find((e) => e.id === expId);
  if (!region || !exp) return;
  applyProgress(p, { p: 'kill', enemy: exp.finaleEnemy, category: exp.finale === 'boss' ? 'boss' : 'miniboss', region: regionId, elite: false, boss: exp.finale === 'boss' });
  if (exp.finale === 'boss') applyProgress(p, { p: 'boss', boss: exp.finaleEnemy, difficulty: 0, ngPlus: false });
  applyProgress(p, { p: 'expedition', region: regionId, expedition: expId, difficulty: 0, modifiers: 0, downs: 1, minutes: 24, success: true, ngPlus: false });
  applyProgress(p, { p: 'flag', flag: exp.completeFlag });
}

export function seedProfile(p: Profile, variant: SeedVariant = 'rich', seed = 20261215): SeedReport {
  const rng = new Rng(seed);
  p.name = 'Lyra';
  p.settings.gameplay.playerName = 'Lyra';
  p.settings.gameplay.tutorialDone = true;

  const classes = CLASS_IDS.filter((id) => DB.classes.has(id));
  const main: ClassId | undefined = classes.includes('arkanistin') ? 'arkanistin' : classes[0];
  if (main) setActiveClass(p, main, rng);
  refreshQuests(p);
  const report: SeedReport = { classes, items: 0, quests: {}, regionsUnlocked: 0 };
  if (variant === 'fresh' || !main) return finish(p, report);

  // ── characters and experience ──────────────────────────────────────────────
  addXp(p, 22000, { classId: main, coop: true });
  for (const id of classes) {
    if (id === main) continue;
    ensureCharacter(p, id, rng);
    addXp(p, 6000, { classId: id, coop: false });
  }

  // ── hub ────────────────────────────────────────────────────────────────────
  applyHubLevel(p, 'smith', 3);
  applyHubLevel(p, 'alchemist', 2);
  applyHubLevel(p, 'artifact', 1);
  applyHubLevel(p, 'library', 2);
  applyHubLevel(p, 'portal', 2);
  applyHubLevel(p, 'trophy', 3);

  // ── story: first region finished, second one begun ─────────────────────────
  const regions = regionsInOrder();
  const first = regions[0];
  const second = regions[1];
  for (const npc of ['npc_ilm', 'npc_brannok', 'npc_selma', 'npc_reva', 'npc_fenn']) if (DB.npcs.has(npc)) applyProgress(p, { p: 'talk', npc });
  if (first) {
    for (const exp of first.expeditions) completeExpedition(p, first.id, exp.id);
    applyProgress(p, { p: 'flag', flag: `seal_${first.order}_restored` });
  }
  if (second) {
    if (second.unlockFlag) applyProgress(p, { p: 'flag', flag: second.unlockFlag });
    const exp = second.expeditions[0];
    if (exp) completeExpedition(p, second.id, exp.id);
  }

  // ── everyday progress: kills, rooms, lore, co-op ───────────────────────────
  const enemies = DB.enemies.all().filter((e) => e.category !== 'boss' && e.category !== 'miniboss');
  for (let i = 0; i < 260 && enemies.length > 0; i++) {
    const e = rng.pick(enemies);
    applyProgress(p, { p: 'kill', enemy: e.id, category: e.category, region: e.region ?? first?.id ?? '', elite: i % 17 === 0, boss: false });
  }
  for (const roomType of ['combat', 'elite', 'treasure', 'shrine', 'merchant', 'event', 'rest', 'challenge'] as const) {
    for (let i = 0; i < 6; i++) applyProgress(p, { p: 'room', roomType, region: first?.id ?? '' });
  }
  for (const lore of DB.lore.all().slice(0, 14)) applyProgress(p, { p: 'lore', id: lore.id });
  for (const syn of DB.synergies.all().slice(0, 9)) for (let i = 0; i < 7; i++) applyProgress(p, { p: 'synergy', id: syn.id });
  for (let i = 0; i < 11; i++) applyProgress(p, { p: 'revive' });
  for (let i = 0; i < 14; i++) applyProgress(p, { p: 'soulAct', id: DB.soulActs.all()[0]?.id ?? '', resonance: i % 3 === 0 });
  for (let i = 0; i < 9; i++) applyProgress(p, { p: 'craft', recipe: DB.recipes.all()[i % Math.max(1, DB.recipes.size)]?.id ?? '' });
  for (const rarity of ['rare', 'rare', 'epic', 'epic', 'legendary'] as const) applyProgress(p, { p: 'loot', rarity });
  for (let i = 0; i < 5; i++) applyProgress(p, { p: 'expedition', region: first?.id ?? '', expedition: 'free', difficulty: 0, modifiers: 1, downs: 0, minutes: 19, success: i !== 3, ngPlus: false });
  refreshQuests(p);

  // ── resources ──────────────────────────────────────────────────────────────
  const materials: Record<string, number> = {};
  for (const m of DB.materials.all()) materials[m.id] = 4 + rng.int(0, 38);
  const consumables: Record<string, number> = {};
  for (const c of DB.consumables.all()) consumables[c.id] = 1 + rng.int(0, 3);
  applyReward(p, { gold: 6400, soulShards: 140, materials, consumables }, rng, { classId: main });

  // ── items: every rarity, uniques, set pieces, artifacts ────────────────────
  const level = p.characters[main]?.level ?? 10;
  const add = (item: ReturnType<typeof generateItem>): void => {
    addItem(p, item);
    report.items++;
  };
  for (let i = 0; i < 44; i++) {
    const rarity = RARITIES[Math.min(3, i % 5 === 4 ? 3 : i % 4)] ?? 'common';
    add(generateItem(rng, { classId: rng.pick(classes), ilvl: Math.max(1, level - rng.int(0, 5)), rarity }));
  }
  const uniques = DB.uniques.all();
  for (const u of uniques.filter((x) => !x.set).slice(0, 8)) add(generateItem(rng, { classId: u.classes?.[0] ?? main, ilvl: level, rarity: u.rarity, unique: u.id }));
  for (const set of DB.sets.all().slice(0, 2)) for (const piece of set.pieces.slice(0, 3)) add(generateItem(rng, { classId: set.classes?.[0] ?? main, ilvl: level, rarity: 'legendary', unique: piece }));
  for (const u of uniques.filter((x) => x.rarity === 'mythic').slice(0, 2)) add(generateItem(rng, { classId: u.classes?.[0] ?? main, ilvl: level, rarity: 'mythic', unique: u.id }));
  for (const a of DB.artifacts.all().slice(0, 6)) add(generateArtifact(rng, { rarity: a.rarity, ilvl: level, id: a.id }));

  // ── supplies and pact ──────────────────────────────────────────────────────
  const elixir = DB.consumables.all().find((c) => c.kind === 'elixir');
  if (elixir) queueElixir(p, elixir.id);
  for (const tree of treesOfPool('coop')) {
    for (let guard = 0; guard < 6 && poolPoints(p, 'coop').free > 0; guard++) {
      const open = treeView(p, tree.id).find((n) => n.state === 'available');
      if (!open || !allocate(p, tree.id, open.node.id).ok) break;
    }
  }

  // ── quests in every state: claim a few, leave some ready and some in progress ─────────────────────────────
  const ready = questJournal(p).filter((q) => q.claimable);
  const mainReady = ready.filter((q) => q.def.kind === 'main');
  for (const q of mainReady.slice(0, Math.max(0, mainReady.length - 1))) claimQuest(p, q.def.id, rng, { classId: main, coop: true });
  const sideReady = questJournal(p).filter((q) => q.claimable && q.def.kind !== 'main');
  for (const q of sideReady.slice(0, Math.floor(sideReady.length / 2))) claimQuest(p, q.def.id, rng, { classId: main, coop: true });
  refreshQuests(p);
  return finish(p, report);
}

function finish(p: Profile, report: SeedReport): SeedReport {
  for (const q of questJournal(p)) {
    const key = `${q.def.kind}:${q.claimable ? 'claim' : q.state}`;
    report.quests[key] = (report.quests[key] ?? 0) + 1;
  }
  report.regionsUnlocked = regionsInOrder().filter((r) => !r.unlockFlag || p.campaign.flags.includes(r.unlockFlag)).length;
  return report;
}
