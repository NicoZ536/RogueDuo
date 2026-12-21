/**
 * Journal view models: quests per tab (open / archive), the current main objective, achievements, "new"
 * tracking and tab counters. Pure functions over the profile and the registry.
 */
import { DB } from '@/data/registry';
import type { NpcDef, QuestDef, RegionDef } from '@/data/types';
import { FEATURE, achievementViews, hasFeature, questJournal } from '@/meta';
import type { AchievementView, QuestView } from '@/meta';
import type { Profile } from '@/save/schema';

export type JournalTab = 'main' | 'side' | 'coop' | 'bounty' | 'achievements';

export const JOURNAL_TABS: { id: JournalTab; label: string; icon: string }[] = [
  { id: 'main', label: 'Hauptquest', icon: 'quest' },
  { id: 'side', label: 'Nebenquests', icon: 'scroll' },
  { id: 'coop', label: 'Koop-Aufträge', icon: 'duo' },
  { id: 'bounty', label: 'Kopfgelder', icon: 'skull' },
  { id: 'achievements', label: 'Erfolge', icon: 'trophy' },
];

export const KIND_LABEL: Record<QuestDef['kind'], string> = { main: 'Hauptquest', side: 'Nebenquest', coop: 'Koop-Auftrag', bounty: 'Kopfgeld' };

/** Prefix of the "seen" markers kept in Settings.gameplay.hints (seen hint ids). */
export const SEEN_PREFIX = 'journal:';
export function seenKey(questId: string): string {
  return SEEN_PREFIX + questId;
}

export type QuestStatus = 'claim' | 'active' | 'done';

export interface QuestEntry {
  view: QuestView;
  /** claim = reward waiting, active = in progress, done = finished and collected. */
  status: QuestStatus;
  /** Active and never opened in the journal. */
  isNew: boolean;
  /** Objectives done / total. */
  doneObjectives: number;
  /** 0..1 over all objectives. */
  progress: number;
  giver: NpcDef | undefined;
  region: RegionDef | undefined;
}

function toEntry(profile: Profile, view: QuestView): QuestEntry {
  const status: QuestStatus = view.claimable ? 'claim' : view.state === 'done' ? 'done' : 'active';
  let sum = 0;
  let done = 0;
  for (const o of view.objectives) {
    sum += o.target > 0 ? Math.min(1, o.progress / o.target) : 1;
    if (o.done) done++;
  }
  return {
    view,
    status,
    isNew: status === 'active' && !profile.settings.gameplay.hints.includes(seenKey(view.def.id)),
    doneObjectives: done,
    progress: view.objectives.length ? sum / view.objectives.length : 1,
    giver: DB.npcs.find(view.def.giver),
    region: DB.regions.find(view.def.region),
  };
}

function regionOrder(def: QuestDef): number {
  // quests of regions whose definition is not registered keep their id order at the end
  return def.region ? (DB.regions.find(def.region)?.order ?? 99) : 0;
}

function chainSort(a: QuestEntry, b: QuestEntry): number {
  return regionOrder(a.view.def) - regionOrder(b.view.def) || (a.view.def.order ?? 0) - (b.view.def.order ?? 0) || (a.view.def.id < b.view.def.id ? -1 : 1);
}

const STATUS_RANK: Record<QuestStatus, number> = { claim: 0, active: 1, done: 2 };

export interface JournalList {
  /** Claimable first, then active (new ones first); the main tab keeps story order instead. */
  open: QuestEntry[];
  /** Finished and collected. */
  archive: QuestEntry[];
}

export function journalList(profile: Profile, kind: QuestDef['kind']): JournalList {
  const entries = questJournal(profile)
    .filter((v) => v.def.kind === kind)
    .map((v) => toEntry(profile, v));
  entries.sort(chainSort);
  const open = entries.filter((e) => e.status !== 'done');
  const archive = entries.filter((e) => e.status === 'done');
  if (kind !== 'main') open.sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || Number(b.isNew) - Number(a.isNew) || chainSort(a, b));
  return { open, archive };
}

export interface CurrentObjective {
  entry: QuestEntry;
  /** Text of the next open objective, or the turn-in hint when all are done. */
  text: string;
  progress: number;
  target: number;
}

/** The next thing the main story asks for: first open main quest in story order and its first open objective. */
export function currentMainObjective(profile: Profile): CurrentObjective | null {
  const { open } = journalList(profile, 'main');
  const entry = open.find((e) => e.status === 'claim') ?? open[0];
  if (!entry) return null;
  if (entry.status === 'claim') return { entry, text: 'Alle Ziele erfüllt – holt eure Belohnung ab.', progress: 1, target: 1 };
  const next = entry.view.objectives.find((o) => !o.done) ?? entry.view.objectives[0];
  if (!next) return { entry, text: entry.view.def.desc, progress: 0, target: 1 };
  return { entry, text: next.text, progress: next.progress, target: next.target };
}

// ── achievements ─────────────────────────────────────────────────────────────

export type AchievementStatus = 'claim' | 'progress' | 'done';

export interface AchievementEntry {
  view: AchievementView;
  status: AchievementStatus;
}

export interface AchievementList {
  /** Visible achievements: claimable, then in progress (closest first), then done. */
  entries: AchievementEntry[];
  /** Hidden achievements not yet reached. */
  hidden: number;
  done: number;
  total: number;
}

export function achievementList(profile: Profile): AchievementList {
  const views = achievementViews(profile);
  const entries: AchievementEntry[] = [];
  let hidden = 0;
  let done = 0;
  for (const view of views) {
    if (view.done) done++;
    if (!view.visible) {
      hidden++;
      continue;
    }
    const claim = view.done && !view.claimed && !!view.def.reward;
    entries.push({ view, status: claim ? 'claim' : view.done ? 'done' : 'progress' });
  }
  const rank: Record<AchievementStatus, number> = { claim: 0, progress: 1, done: 2 };
  const frac = (e: AchievementEntry): number => (e.view.target > 0 ? e.view.progress / e.view.target : 0);
  entries.sort((a, b) => rank[a.status] - rank[b.status] || frac(b) - frac(a) || a.view.def.name.localeCompare(b.view.def.name, 'de'));
  return { entries, hidden, done, total: views.length };
}

// ── counters & empty states ──────────────────────────────────────────────────

export interface TabCount {
  /** Rewards waiting. */
  claim: number;
  /** Unseen active quests. */
  fresh: number;
}

export function tabCounts(profile: Profile): Record<JournalTab, TabCount> {
  const out: Record<JournalTab, TabCount> = { main: { claim: 0, fresh: 0 }, side: { claim: 0, fresh: 0 }, coop: { claim: 0, fresh: 0 }, bounty: { claim: 0, fresh: 0 }, achievements: { claim: 0, fresh: 0 } };
  for (const view of questJournal(profile)) {
    const e = toEntry(profile, view);
    const c = out[view.def.kind];
    if (e.status === 'claim') c.claim++;
    else if (e.isNew) c.fresh++;
  }
  for (const e of achievementList(profile).entries) if (e.status === 'claim') out.achievements.claim++;
  return out;
}

/** Tab the journal opens with: the first one with a reward waiting, else the main quest. */
export function defaultTab(profile: Profile): JournalTab {
  const counts = tabCounts(profile);
  return JOURNAL_TABS.find((t) => counts[t.id].claim > 0)?.id ?? 'main';
}

export interface EmptyText {
  icon: string;
  title: string;
  text: string;
}

/** Friendly explanation for a tab without any entry. */
export function emptyText(profile: Profile, tab: JournalTab): EmptyText {
  switch (tab) {
    case 'main':
      return { icon: 'quest:gold', title: 'Die Geschichte wartet', text: 'Noch ist keine Hauptquest aktiv. Sprecht mit Torwächter Ilm am Expeditionsportal – dort beginnt euer Weg.' };
    case 'side':
      return { icon: 'scroll:gold', title: 'Keine Nebenquests', text: 'Die Bewohner der Letzten Zuflucht haben gerade keine Bitten. Kehrt nach euren Expeditionen zurück und sprecht mit ihnen.' };
    case 'coop':
      return { icon: 'duo:soul', title: 'Keine Koop-Aufträge', text: 'Koop-Aufträge prüfen euer Zusammenspiel. Sie erscheinen, sobald ihr gemeinsam tiefer in die Gebiete vordringt.' };
    case 'bounty': {
      if (!hasFeature(profile.campaign, FEATURE.TROPHY_BOUNTIES)) {
        const trophy = DB.hubBuildings.find('trophy');
        const level = trophy?.levels.find((l) => l.unlocks.includes(FEATURE.TROPHY_BOUNTIES));
        const npc = DB.npcs.find(trophy?.npc);
        const where = trophy && level ? `${trophy.name} (Stufe ${level.level} – ${level.name})` : 'Trophäenhalle';
        return { icon: 'skull:gold', title: 'Noch kein Kopfgeldbrett', text: `Kopfgelder vergibt ${npc?.name ?? 'der Chronist'}, sobald die ${where} ausgebaut ist. Sie lassen sich beliebig oft wiederholen.` };
      }
      return { icon: 'skull:gold', title: 'Keine Kopfgelder', text: 'Am Kopfgeldbrett hängt gerade kein Auftrag. Neue Kopfgelder kommen mit jedem Gebiet, das ihr betretet.' };
    }
    case 'achievements':
      return { icon: 'trophy:gold', title: 'Noch keine Erfolge', text: 'Diese Spielversion enthält noch keine Erfolge.' };
  }
}
