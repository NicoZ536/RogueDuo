/**
 * Trophy hall view models (pure): trophy wall, achievements, cosmetics, bounty board, campaign statistics and
 * the NG+ status. No DOM in here — covered by tests/unit/ui/panels/codex/trophy.test.ts.
 */
import { DB, isBossDef } from '@/data/registry';
import type { BossDef, CosmeticDef, QuestDef, RewardDef } from '@/data/types';
import { FEATURE, achievementViews, fail, ok, questJournal, regionUnlocked, type AchievementView, type QuestView, type Result } from '@/meta';
import type { CampaignState, Profile } from '@/save/schema';
import { CLASS_IDS, RARITY_NAMES, type ClassId } from '@/shared/ids';
import { featureOpen, featureRequirement } from '../shared/building';
import { COSMETIC_KIND_NAMES, COSMETIC_KIND_ORDER, WORLD_KEY, difficultyInfo, isRegionId, regionIcon, regionName, regionOrder, type DifficultyInfo, type GroupKey } from '../shared/names';
import { classIcon } from '../../../screens/shared';
import { ngPlusKnown } from '../library/model';

// ── Trophy wall ──────────────────────────────────────────────────────────────

export interface TrophyVm {
  def: BossDef;
  tier: 'miniboss' | 'boss';
  /** Defeated at least once. */
  owned: boolean;
  /** Met (bestiary entry) but not defeated: the name may be shown. */
  known: boolean;
  kills: number;
  /** Highest difficulty beaten. */
  difficulty: DifficultyInfo | null;
  /** Fastest kill in seconds (CampaignState.stats.fastestBoss) or null. */
  fastest: number | null;
}

export interface TrophyGroupVm {
  key: GroupKey;
  name: string;
  icon: string;
  owned: number;
  total: number;
  items: TrophyVm[];
}

export interface TrophyWallVm {
  groups: TrophyGroupVm[];
  owned: number;
  total: number;
  /** Owned banners: they hang here instead of being worn. */
  banners: CosmeticDef[];
  /** Achievement trophies (AchievementDef.trophy) that were earned. */
  honors: AchievementView[];
  /** Bosses beaten on an NG+ difficulty; null while the hall does not show them (trophy.ngplus). */
  ngPlusBeaten: number | null;
}

export function trophyWall(profile: Profile): TrophyWallVm {
  const c = profile.campaign;
  const groups = new Map<GroupKey, TrophyGroupVm>();
  let owned = 0;
  let total = 0;
  let ngBeaten = 0;
  for (const def of DB.enemies.all()) {
    if (!isBossDef(def)) continue;
    const key: GroupKey = isRegionId(def.region) ? def.region : WORLD_KEY;
    let g = groups.get(key);
    if (!g) {
      g = { key, name: regionName(isRegionId(def.region) ? def.region : null), icon: regionIcon(isRegionId(def.region) ? def.region : null), owned: 0, total: 0, items: [] };
      groups.set(key, g);
    }
    const order = c.bossKills[def.id];
    const has = order !== undefined || c.trophies.includes(def.trophy);
    const difficulty = order !== undefined ? difficultyInfo(order) : null;
    const fastest = c.stats.fastestBoss[def.id];
    g.items.push({ def, tier: def.category === 'boss' ? 'boss' : 'miniboss', owned: has, known: c.bestiary[def.id] !== undefined, kills: c.bestiary[def.id] ?? 0, difficulty, fastest: fastest !== undefined && fastest > 0 ? fastest : null });
    g.total++;
    total++;
    if (has) {
      g.owned++;
      owned++;
    }
    if (difficulty?.ngPlus) ngBeaten++;
  }
  const out = Array.from(groups.values()).sort((a, b) => regionOrder(a.key) - regionOrder(b.key));
  for (const g of out) g.items.sort((a, b) => (a.tier === b.tier ? a.def.name.localeCompare(b.def.name, 'de') : a.tier === 'miniboss' ? -1 : 1));
  const honors = achievementViews(profile).filter((a) => a.def.trophy && a.done);
  const banners = DB.cosmetics.all().filter((d) => d.kind === 'banner' && profile.cosmetics.owned.includes(d.id));
  return { groups: out, owned, total, banners, honors, ngPlusBeaten: featureOpen(c, FEATURE.TROPHY_NGPLUS) ? ngBeaten : null };
}

// ── Achievements ─────────────────────────────────────────────────────────────

export interface AchievementsVm {
  /** Visible achievements: claimable first, then done, then open by progress. */
  rows: AchievementView[];
  /** Hidden achievements that are not done yet. */
  hidden: number;
  done: number;
  total: number;
  claimable: number;
}

export function achievementClaimable(a: AchievementView): boolean {
  return a.done && !a.claimed && !!a.def.reward;
}

export function achievementList(profile: Profile): AchievementsVm {
  const all = achievementViews(profile);
  const rows = all.filter((a) => a.visible);
  const rank = (a: AchievementView): number => (achievementClaimable(a) ? 0 : a.done ? 1 : 2);
  const frac = (a: AchievementView): number => (a.target > 0 ? a.progress / a.target : 0);
  rows.sort((a, b) => rank(a) - rank(b) || frac(b) - frac(a) || a.def.name.localeCompare(b.def.name, 'de'));
  return { rows, hidden: all.length - rows.length, done: all.filter((a) => a.done).length, total: all.length, claimable: rows.filter(achievementClaimable).length };
}

// ── Rewards text ─────────────────────────────────────────────────────────────

/** German one-line summary of a reward: "250 Gold · 800 EP · 2 × Gluterz · 1 × Selten". */
export function rewardSummary(reward: RewardDef | undefined): string {
  if (!reward) return '';
  const parts: string[] = [];
  const n = (v: number): string => v.toLocaleString('de-DE');
  if (reward.gold) parts.push(`${n(reward.gold)} Gold`);
  if (reward.xp) parts.push(`${n(reward.xp)} EP`);
  if (reward.soulShards) parts.push(`${n(reward.soulShards)} Seelenscherben`);
  if (reward.materials) for (const id of Object.keys(reward.materials)) parts.push(`${reward.materials[id]} × ${DB.materials.find(id)?.name ?? 'Material'}`);
  if (reward.consumables) for (const id of Object.keys(reward.consumables)) parts.push(`${reward.consumables[id]} × ${DB.consumables.find(id)?.name ?? 'Verbrauchsgut'}`);
  if (reward.items) {
    for (const it of reward.items) {
      const unique = it.unique ? DB.uniques.find(it.unique) : undefined;
      const artifact = it.artifact ? DB.artifacts.find(it.artifact) : undefined;
      parts.push(unique?.name ?? artifact?.name ?? `Gegenstand (${RARITY_NAMES[it.rarity]})`);
    }
  }
  if (reward.talentPoints) parts.push(`${reward.talentPoints} Talentpunkt${reward.talentPoints === 1 ? '' : 'e'}`);
  if (reward.characterPoints) parts.push(`${reward.characterPoints} Charakterpunkt${reward.characterPoints === 1 ? '' : 'e'}`);
  if (reward.coopPoints) parts.push(`${reward.coopPoints} Paktpunkt${reward.coopPoints === 1 ? '' : 'e'}`);
  if (reward.cosmetics) for (const id of reward.cosmetics) parts.push(`Zierwerk „${DB.cosmetics.find(id)?.name ?? id}“`);
  if (reward.lore && reward.lore.length > 0) parts.push(reward.lore.length === 1 ? '1 Schriftstück' : `${reward.lore.length} Schriftstücke`);
  return parts.join(' · ');
}

// ── Cosmetics ────────────────────────────────────────────────────────────────

export type CosmeticSlot = 'aura' | 'trail' | 'tint' | 'title' | 'weaponGlow';

/** Equip slot of a cosmetic kind; banners decorate the hall and have no slot. */
export function cosmeticSlot(kind: CosmeticDef['kind']): CosmeticSlot | null {
  if (kind === 'weapon_glow') return 'weaponGlow';
  if (kind === 'banner') return null;
  return kind;
}

export interface CosmeticVm {
  def: CosmeticDef;
  slot: CosmeticSlot | null;
  owned: boolean;
  equipped: boolean;
  /** German reason why an owned cosmetic cannot be equipped (null = can be equipped). */
  equipBlocked: string | null;
  /** '#rrggbb' when the value is a colour (swatch), otherwise null. */
  color: string | null;
}

export interface CosmeticGroupVm {
  kind: CosmeticDef['kind'];
  label: string;
  icon: string;
  owned: number;
  items: CosmeticVm[];
}

function equipBlockedReason(c: CampaignState, def: CosmeticDef): string | null {
  if (cosmeticSlot(def.kind) === null) return 'Banner werden nicht getragen. Dieses hängt in eurer Halle: im Reiter „Trophäen“.';
  if (def.kind === 'title' && !featureOpen(c, FEATURE.TROPHY_TITLES)) return `Titel verleiht Fenn erst hier: ${featureRequirement(FEATURE.TROPHY_TITLES)}.`;
  return null;
}

export function cosmeticVm(profile: Profile, def: CosmeticDef): CosmeticVm {
  const slot = cosmeticSlot(def.kind);
  const owned = profile.cosmetics.owned.includes(def.id);
  return {
    def,
    slot,
    owned,
    equipped: slot !== null && profile.cosmetics.equipped[slot] === def.id,
    equipBlocked: equipBlockedReason(profile.campaign, def),
    color: /^#[0-9a-f]{6}$/i.test(def.value) ? def.value : null,
  };
}

export function cosmeticGroups(profile: Profile): CosmeticGroupVm[] {
  const out: CosmeticGroupVm[] = [];
  for (const kind of COSMETIC_KIND_ORDER) {
    const items = DB.cosmetics
      .all()
      .filter((d) => d.kind === kind)
      .map((d) => cosmeticVm(profile, d))
      .sort((a, b) => Number(b.owned) - Number(a.owned) || a.def.name.localeCompare(b.def.name, 'de'));
    if (items.length === 0) continue;
    out.push({ kind, label: COSMETIC_KIND_NAMES[kind].many, icon: COSMETIC_KIND_NAMES[kind].icon, owned: items.filter((i) => i.owned).length, items });
  }
  return out;
}

/**
 * Equip an owned cosmetic (stores the CosmeticDef id in Profile.cosmetics.equipped). There is no meta function
 * for this yet, so the rule lives next to the gallery; it mutates the profile like the meta functions do.
 */
export function equipCosmetic(profile: Profile, id: string): Result<{ slot: CosmeticSlot }> {
  const def = DB.cosmetics.find(id);
  if (!def) return fail('Dieses Zierwerk gibt es nicht.');
  if (!profile.cosmetics.owned.includes(id)) return fail('Dieses Zierwerk habt ihr noch nicht freigeschaltet.');
  const blocked = equipBlockedReason(profile.campaign, def);
  if (blocked) return fail(blocked);
  const slot = cosmeticSlot(def.kind) as CosmeticSlot;
  profile.cosmetics.equipped[slot] = id;
  return ok({ slot });
}

export function unequipCosmetic(profile: Profile, slot: CosmeticSlot): Result {
  if (profile.cosmetics.equipped[slot] === undefined) return fail('In diesem Platz ist nichts angelegt.');
  delete profile.cosmetics.equipped[slot];
  return ok();
}

// ── Bounty board ─────────────────────────────────────────────────────────────

export interface BountyVm {
  def: QuestDef;
  /** 'locked' = not posted yet (requirements of the quest are not met). */
  state: 'active' | 'ready' | 'locked';
  times: number;
  claimable: boolean;
  objectives: QuestView['objectives'];
  reward: string;
  region: string;
  lockedReason: string | null;
}

export interface BountyBoardVm {
  /** The board exists (trophy.bounties). */
  open: boolean;
  requirement: string;
  rows: BountyVm[];
  completed: number;
}

function bountyLockedReason(c: CampaignState, def: QuestDef): string {
  if (def.ngPlus && c.ngPlusLevel < 1) return 'Wird erst in der Ewigen Finsternis ausgeschrieben.';
  if (def.region && !regionUnlocked(c, def.region)) return `Wird ausgeschrieben, sobald ihr das Gebiet „${regionName(def.region)}“ erreicht habt.`;
  if (def.requiresQuest) return `Wird ausgeschrieben, sobald „${DB.quests.find(def.requiresQuest)?.name ?? 'ein früherer Auftrag'}“ erledigt ist.`;
  return 'Noch nicht ausgeschrieben – eure Reise muss dafür weiter voranschreiten.';
}

/** Repeatable bounties: posted ones from the journal (claimable first) plus the ones that are not posted yet. */
export function bountyBoard(profile: Profile): BountyBoardVm {
  const c = profile.campaign;
  const open = featureOpen(c, FEATURE.TROPHY_BOUNTIES);
  const rows: BountyVm[] = [];
  if (!open) return { open, requirement: featureRequirement(FEATURE.TROPHY_BOUNTIES), rows, completed: 0 };
  const posted = new Set<string>();
  let completed = 0;
  for (const q of questJournal(profile)) {
    if (q.def.kind !== 'bounty') continue;
    posted.add(q.def.id);
    completed += q.times;
    rows.push({ def: q.def, state: q.claimable ? 'ready' : 'active', times: q.times, claimable: q.claimable, objectives: q.objectives, reward: rewardSummary(q.def.rewards), region: regionName(q.def.region), lockedReason: null });
  }
  for (const def of DB.quests.all()) {
    if (def.kind !== 'bounty' || posted.has(def.id)) continue;
    rows.push({ def, state: 'locked', times: 0, claimable: false, objectives: [], reward: rewardSummary(def.rewards), region: regionName(def.region), lockedReason: bountyLockedReason(c, def) });
  }
  const rank = { ready: 0, active: 1, locked: 2 } as const;
  rows.sort((a, b) => rank[a.state] - rank[b.state] || regionOrder(a.def.region) - regionOrder(b.def.region) || a.def.name.localeCompare(b.def.name, 'de'));
  return { open, requirement: '', rows, completed };
}

// ── Statistics & NG+ ─────────────────────────────────────────────────────────

export interface CharacterStatsVm {
  classId: ClassId;
  name: string;
  color: string;
  icon: string;
  active: boolean;
  level: number;
  kills: number;
  bossKills: number;
  expeditions: number;
  deaths: number;
  damage: number;
  playSeconds: number;
}

export interface CampaignStatsVm {
  expeditions: number;
  successes: number;
  /** 0..1, null without any expedition. */
  successRate: number | null;
  synergies: number;
  revives: number;
  kills: number;
  bossesDefeated: number;
  bossesTotal: number;
  trophies: number;
  playSeconds: number;
  soulRank: number;
  pactLevel: number;
  fastest: { id: string; name: string; seconds: number }[];
  characters: CharacterStatsVm[];
  ngPlus: {
    /** The Ewige Finsternis is unlocked or already running. */
    known: boolean;
    level: number;
    /** Names of the unlocked difficulties, in order. */
    difficulties: string[];
    /** Bosses beaten on an NG+ difficulty / all bosses; null while trophy.ngplus is locked. */
    beaten: number | null;
    total: number;
    requirement: string;
  };
}

export function campaignStats(profile: Profile): CampaignStatsVm {
  const c = profile.campaign;
  const wall = trophyWall(profile);
  let kills = 0;
  for (const id of Object.keys(c.bestiary)) kills += c.bestiary[id] ?? 0;
  const fastest: CampaignStatsVm['fastest'] = [];
  for (const id of Object.keys(c.stats.fastestBoss)) {
    const seconds = c.stats.fastestBoss[id] ?? 0;
    const def = DB.enemies.find(id);
    if (def && seconds > 0) fastest.push({ id, name: def.name, seconds });
  }
  fastest.sort((a, b) => a.seconds - b.seconds);
  const characters: CharacterStatsVm[] = [];
  for (const classId of CLASS_IDS) {
    const ch = profile.characters[classId];
    if (!ch) continue;
    const def = DB.classes.find(classId);
    characters.push({
      classId,
      name: def?.name ?? classId,
      color: def?.color ?? '',
      icon: def ? classIcon(def) : 'user',
      active: profile.activeClass === classId,
      level: ch.level,
      kills: ch.stats.kills,
      bossKills: ch.stats.bossKills,
      expeditions: ch.stats.expeditions,
      deaths: ch.stats.deaths,
      damage: ch.stats.damage,
      playSeconds: ch.stats.playSeconds,
    });
  }
  const difficulties = c.difficulties
    .map((id) => DB.difficulties.find(id))
    .filter((d): d is NonNullable<typeof d> => !!d)
    .sort((a, b) => a.order - b.order)
    .map((d) => d.name);
  return {
    expeditions: c.stats.expeditions,
    successes: c.stats.successes,
    successRate: c.stats.expeditions > 0 ? Math.min(1, c.stats.successes / c.stats.expeditions) : null,
    synergies: c.stats.synergies,
    revives: c.stats.revives,
    kills,
    bossesDefeated: wall.owned,
    bossesTotal: wall.total,
    trophies: wall.owned + wall.honors.length,
    playSeconds: profile.playSeconds,
    soulRank: profile.soulRank,
    pactLevel: c.pact.level,
    fastest,
    characters,
    ngPlus: { known: ngPlusKnown(c), level: c.ngPlusLevel, difficulties, beaten: wall.ngPlusBeaten, total: wall.total, requirement: featureRequirement(FEATURE.TROPHY_NGPLUS) },
  };
}
