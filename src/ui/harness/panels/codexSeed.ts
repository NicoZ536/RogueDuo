/**
 * HARNESS / TEST ONLY — fills a real ProfileStore with a rich campaign through the meta functions, so the codex
 * panels (library, trophy hall, training hall) can be reviewed with real content.
 *
 * Everything goes through '@/meta' except four campaign fields that no meta function writes yet
 * (`seenCutscenes`, `stats.fastestBoss`, `ngPlusLevel`, the per-character lifetime numbers); those are set
 * directly and marked below.
 */
import type { ProfileStore } from '@/app/api';
import { DB, isBossDef } from '@/data/registry';
import type { Rarity } from '@/shared/ids';
import { RARITIES, REGION_IDS } from '@/shared/ids';
import { Rng, hashString } from '@/shared/rng';
import { addItem, addXp, applyHubLevel, applyProgress, applyReward, generateArtifact, generateItem, refreshQuests, setActiveClass, uniqueCandidates } from '@/meta';
import type { Profile } from '@/save/schema';
import { equipCosmetic } from '../../panels/codex/trophy/model';

export type CodexSeed = 'fresh' | 'mid' | 'rich' | 'ngplus';

interface SeedPlan {
  /** Regions (by order) whose story is complete / which are merely unlocked. */
  completed: number;
  unlocked: number;
  hub: Record<string, number>;
  loreShare: number;
  seals: number;
}

const PLANS: Record<Exclude<CodexSeed, 'fresh'>, SeedPlan> = {
  mid: { completed: 1, unlocked: 2, hub: { smith: 2, alchemist: 1, artifact: 1, library: 2, training: 2, portal: 2, trophy: 1 }, loreShare: 0.45, seals: 1 },
  rich: { completed: 4, unlocked: 5, hub: { smith: 4, alchemist: 3, artifact: 3, library: 3, training: 3, portal: 3, trophy: 4 }, loreShare: 0.7, seals: 4 },
  ngplus: { completed: 7, unlocked: 7, hub: { smith: 5, alchemist: 5, artifact: 5, library: 5, training: 5, portal: 5, trophy: 5 }, loreShare: 0.95, seals: 7 },
};

function seedInto(p: Profile, kind: Exclude<CodexSeed, 'fresh'>): void {
  const plan = PLANS[kind];
  const rng = new Rng(hashString('codex-seed:' + kind));
  const regions = DB.regions.all().slice().sort((a, b) => a.order - b.order);
  const unlocked = regions.filter((r) => r.order <= plan.unlocked);
  const completed = regions.filter((r) => r.order <= plan.completed);

  // characters: every registered class, levelled through addXp
  const classes = DB.classes.all().map((c) => c.id);
  for (const id of classes) setActiveClass(p, id, new Rng(hashString('starter:' + id)));
  classes.forEach((id, i) => addXp(p, kind === 'mid' ? 9000 - i * 3000 : 160000 - i * 60000, { classId: id }));
  const main = classes[0];
  if (main) setActiveClass(p, main);

  // wealth and materials (rewards)
  const materials: Record<string, number> = {};
  for (const m of DB.materials.all()) materials[m.id] = (kind === 'mid' ? 6 : 24) + rng.int(0, 40);
  applyReward(p, { gold: kind === 'mid' ? 2400 : 38000, soulShards: kind === 'mid' ? 30 : 420, materials }, rng);

  // story flags, expeditions, hub levels
  const flag = (f: string): void => void applyProgress(p, { p: 'flag', flag: f });
  for (const r of unlocked) if (r.unlockFlag) flag(r.unlockFlag);
  flag('exp_fw_exp1_done');
  flag('exp_fw_exp3_done');
  for (let i = 1; i <= plan.seals; i++) flag(`seal_${i}_restored`);
  for (const r of completed) {
    for (const e of r.expeditions) {
      flag(e.completeFlag);
      applyProgress(p, { p: 'expedition', region: r.id, expedition: e.id, difficulty: 0, modifiers: 0, downs: rng.int(0, 2), minutes: 18 + rng.int(0, 9), success: true, ngPlus: false });
    }
  }
  for (let i = 0; i < 5; i++) applyProgress(p, { p: 'expedition', region: unlocked[0]?.id ?? 'fluesterwald', expedition: 'free', difficulty: 0, modifiers: 1, downs: 2, minutes: 12, success: i % 3 === 0, ngPlus: false });
  for (const id of Object.keys(plan.hub)) applyHubLevel(p, id as keyof Profile['campaign']['hubLevels'], plan.hub[id] ?? 0);
  if (kind === 'ngplus') {
    flag('ngplus_unlocked');
    p.campaign.ngPlusLevel = 1; // direct: no ProgressEvent sets the NG+ cycle yet (see PROGRESSION_GUIDE §6)
  }
  refreshQuests(p);

  // bestiary, bosses, lore
  for (const e of DB.enemies.all()) {
    const region = unlocked.find((r) => r.id === e.region);
    if (!region) continue;
    const boss = isBossDef(e);
    const done = completed.includes(region);
    if (boss && !done) {
      if (rng.chance(0.5)) applyProgress(p, { p: 'codex', enemy: e.id });
      continue;
    }
    if (!done && rng.chance(0.35)) continue; // not met yet
    applyProgress(p, { p: 'codex', enemy: e.id });
    const kills = boss ? 1 + rng.int(0, 3) : rng.chance(0.12) ? 0 : 3 + rng.int(0, 60);
    for (let i = 0; i < kills; i++) applyProgress(p, { p: 'kill', enemy: e.id, category: e.category, region: e.region, elite: i % 9 === 0, boss });
    if (boss) {
      const difficulty = kind === 'ngplus' ? (rng.chance(0.6) ? 4 : 2) : rng.int(0, 2);
      applyProgress(p, { p: 'boss', boss: e.id, difficulty, ngPlus: difficulty >= 4 });
      p.campaign.stats.fastestBoss[e.id] = 95 + rng.int(0, 240); // direct: nothing records boss times yet
    }
  }
  for (const l of DB.lore.all()) {
    if (l.ngPlus && kind !== 'ngplus') continue;
    // regions without a registered RegionDef (package not wired yet) count by their fixed chapter order
    if (l.region && !unlocked.some((r) => r.id === l.region) && !(DB.regions.find(l.region) === undefined && REGION_IDS.indexOf(l.region) < plan.unlocked)) continue;
    if (l.unlockFlag) continue; // revealed by flags, not by finding
    if (rng.chance(plan.loreShare)) applyProgress(p, { p: 'lore', id: l.id });
  }
  for (let i = 0; i < (kind === 'mid' ? 14 : 180); i++) applyProgress(p, { p: 'synergy', id: 'seed' });
  for (let i = 0; i < (kind === 'mid' ? 2 : 55); i++) applyProgress(p, { p: 'revive' }); // 50+ completes ach_zurueckgeholt (claimable)

  // direct: nothing in meta records seen cutscenes yet (the app has to push ids into seenCutscenes)
  const doneFlags = new Set(p.campaign.flags);
  for (const r of completed) {
    for (const e of r.expeditions) {
      if (!doneFlags.has(e.completeFlag)) continue;
      for (const id of [e.introCutscene, e.outroCutscene]) if (id && DB.cutscenes.has(id) && !p.campaign.seenCutscenes.includes(id)) p.campaign.seenCutscenes.push(id);
    }
  }
  for (const e of DB.enemies.all()) {
    if (!isBossDef(e) || p.campaign.bossKills[e.id] === undefined) continue;
    for (const id of [e.introCutscene, e.deathCutscene]) if (id && DB.cutscenes.has(id) && !p.campaign.seenCutscenes.includes(id)) p.campaign.seenCutscenes.push(id);
  }

  // inventory: 60+ items of every rarity incl. uniques, set pieces and artifacts
  if (main) {
    const ilvl = p.characters[main]?.level ?? 1;
    const counts: Record<Rarity, number> = { common: 10, uncommon: 14, rare: 16, epic: 10, legendary: 0, mythic: 0 };
    for (const rarity of RARITIES) for (let i = 0; i < counts[rarity]; i++) addItem(p, generateItem(rng, { classId: main, ilvl, rarity }));
    for (const rarity of ['legendary', 'mythic'] as const) {
      const pool = uniqueCandidates(rarity, { classId: main, difficulty: Infinity, ngPlus: true });
      for (const u of pool.slice(0, rarity === 'legendary' ? 8 : 3)) addItem(p, generateItem(rng, { classId: main, ilvl, rarity, unique: u.id }));
    }
    for (const set of DB.sets.all().slice(0, 2)) {
      for (const u of DB.uniques.all().filter((x) => x.set === set.id).slice(0, 2)) addItem(p, generateItem(rng, { classId: main, ilvl, rarity: u.rarity, unique: u.id }));
    }
    for (const a of DB.artifacts.all().slice(0, 6)) addItem(p, generateArtifact(rng, { rarity: a.rarity, ilvl, id: a.id }));
  }

  // cosmetics: some owned (reward), one worn
  const cosmetics = DB.cosmetics.all();
  const own = cosmetics.filter((_, i) => (kind === 'ngplus' ? true : i % 2 === 0)).map((c) => c.id);
  applyReward(p, { cosmetics: own }, rng);
  const aura = cosmetics.find((c) => c.kind === 'aura' && own.includes(c.id));
  if (aura) equipCosmetic(p, aura.id);

  // direct: lifetime numbers the sim will report later (no meta function writes them)
  p.playSeconds = kind === 'mid' ? 5 * 3600 + 720 : 41 * 3600 + 1260;
  classes.forEach((id, i) => {
    const ch = p.characters[id];
    if (!ch) return;
    ch.stats.deaths = 3 + i * 2;
    ch.stats.damage = Math.round((kind === 'mid' ? 2.4e5 : 4.8e7) / (i + 1));
    ch.stats.playSeconds = Math.round(p.playSeconds / (i + 1.5));
  });
  refreshQuests(p);
}

/** Seed the store in place. 'fresh' = one starter character and nothing else. */
export function seedCodexProfile(store: ProfileStore, kind: CodexSeed): void {
  store.update('all', (p) => {
    p.name = 'Lyra';
    p.settings.gameplay.playerName = 'Lyra';
    if (kind === 'fresh') {
      const first = DB.classes.all()[0];
      if (first) setActiveClass(p, first.id);
      refreshQuests(p);
      return;
    }
    seedInto(p, kind);
  });
}
