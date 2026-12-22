/**
 * Library view models (pure): lore collection, bestiary, region codex, cutscene archive and statistics, derived
 * from the registry and the campaign. No DOM in here — covered by tests/unit/ui/panels/codex/library.test.ts.
 */
import { DB, isBossDef } from '@/data/registry';
import type { BossDef, CutsceneDef, EnemyAttackDef, EnemyDef, HazardDef, LoreDef, MaterialDef, RegionDef, StoryExpeditionDef } from '@/data/types';
import { FEATURE, FLAG_NGPLUS, hasFlag, regionCompleted, regionUnlocked } from '@/meta';
import type { CampaignState, Profile } from '@/save/schema';
import type { DamageType, RegionId } from '@/shared/ids';
import { featureOpen, featureRequirement } from '../shared/building';
import {
  DAMAGE_TYPE_NAMES,
  ENEMY_CATEGORY_NAMES,
  LORE_CATEGORY_NAMES,
  LORE_CATEGORY_ORDER,
  WORLD_KEY,
  attackPatternName,
  difficultyInfo,
  isRegionId,
  regionIcon,
  regionName,
  regionOrder,
  speakerName,
  type GroupKey,
} from '../shared/names';

const byName = (a: { name: string }, b: { name: string }): number => a.name.localeCompare(b.name, 'de');

/** The players know that the Ewige Finsternis exists (its entries may be listed). */
export function ngPlusKnown(c: CampaignState): boolean {
  return c.ngPlusLevel > 0 || hasFlag(c, FLAG_NGPLUS);
}

// ── Lore ─────────────────────────────────────────────────────────────────────

/** 'open' = readable, 'missing' = not found yet, 'sealed' = found but the library level does not show it yet. */
export type LoreState = 'open' | 'missing' | 'sealed';

export interface LoreEntryVm {
  def: LoreDef;
  state: LoreState;
  /** Explanation shown instead of the text for missing / sealed entries. */
  hint: string;
}

export interface LoreSectionVm {
  category: LoreDef['category'];
  label: string;
  icon: string;
  entries: LoreEntryVm[];
}

export interface LoreGroupVm {
  key: GroupKey;
  name: string;
  icon: string;
  found: number;
  total: number;
  sections: LoreSectionVm[];
}

/** Entries with an `unlockFlag` are revealed by their event; those of NG+ still have to be found, the flag only opens the search. */
export function loreFound(c: CampaignState, def: LoreDef): boolean {
  if (def.ngPlus) return c.lore.includes(def.id);
  return c.lore.includes(def.id) || (!!def.unlockFlag && hasFlag(c, def.unlockFlag));
}

function loreHint(def: LoreDef): string {
  if (def.ngPlus) return 'Noch nicht gefunden. Diese Schrift zeigt sich nur in der Ewigen Finsternis.';
  if (def.category === 'bossakte') return `Noch nicht angelegt. Selma schreibt diese Akte, sobald ihr dem Gegner${def.region ? ` im Gebiet „${regionName(def.region)}“` : ''} begegnet seid.`;
  if (def.unlockFlag) return 'Noch nicht enthüllt. Dieser Eintrag hängt an einem Ereignis oder einer Entscheidung eurer Reise.';
  if (def.region) return `Noch nicht gefunden. Sucht im Gebiet „${regionName(def.region)}“ nach Schrifttafeln, Erinnerungsechos und Story-Räumen.`;
  return 'Noch nicht gefunden. Die Chronik der Welt füllt sich mit dem Fortschritt eurer Reise.';
}

export function loreEntry(c: CampaignState, def: LoreDef): LoreEntryVm {
  if (!loreFound(c, def)) return { def, state: 'missing', hint: loreHint(def) };
  if (def.ngPlus && !featureOpen(c, FEATURE.LIB_NGPLUS)) return { def, state: 'sealed', hint: `Gefunden, aber unter Verschluss: Schriften der Ewigen Finsternis verwahrt Selma erst hier – ${featureRequirement(FEATURE.LIB_NGPLUS)}.` };
  if (def.category === 'bossakte' && !featureOpen(c, FEATURE.LIB_BOSSFILES)) return { def, state: 'sealed', hint: `Gefunden, aber noch nicht einsehbar: Bossakten liegen hier aus – ${featureRequirement(FEATURE.LIB_BOSSFILES)}.` };
  return { def, state: 'open', hint: '' };
}

/** Lore grouped by region (world last) and category. NG+ entries stay hidden until NG+ is known or they are found. */
export function loreGroups(profile: Profile): LoreGroupVm[] {
  const c = profile.campaign;
  const showNg = ngPlusKnown(c);
  const groups = new Map<GroupKey, LoreGroupVm>();
  for (const def of DB.lore.all()) {
    if (def.ngPlus && !showNg && !loreFound(c, def)) continue;
    const key: GroupKey = isRegionId(def.region) ? def.region : WORLD_KEY;
    let g = groups.get(key);
    if (!g) {
      g = { key, name: regionName(def.region), icon: regionIcon(def.region), found: 0, total: 0, sections: [] };
      groups.set(key, g);
    }
    let section = g.sections.find((s) => s.category === def.category);
    if (!section) {
      const names = LORE_CATEGORY_NAMES[def.category];
      section = { category: def.category, label: names.many, icon: names.icon, entries: [] };
      g.sections.push(section);
    }
    const entry = loreEntry(c, def);
    section.entries.push(entry);
    g.total++;
    if (entry.state !== 'missing') g.found++;
  }
  const out = Array.from(groups.values()).sort((a, b) => regionOrder(a.key) - regionOrder(b.key));
  for (const g of out) {
    g.sections.sort((a, b) => LORE_CATEGORY_ORDER.indexOf(a.category) - LORE_CATEGORY_ORDER.indexOf(b.category));
    for (const s of g.sections) s.entries.sort((a, b) => (a.def.order ?? 999) - (b.def.order ?? 999) || (a.def.id < b.def.id ? -1 : 1));
  }
  return out;
}

/** Flat reading order of the readable entries (for previous / next in the reader). */
export function readableLore(groups: readonly LoreGroupVm[]): LoreDef[] {
  const out: LoreDef[] = [];
  for (const g of groups) for (const s of g.sections) for (const e of s.entries) if (e.state === 'open') out.push(e.def);
  return out;
}

// ── Bestiary ─────────────────────────────────────────────────────────────────

export type EnemyTier = 'normal' | 'miniboss' | 'boss';

export interface EnemyRowVm {
  def: EnemyDef | BossDef;
  seen: boolean;
  kills: number;
  tier: EnemyTier;
}

export interface BestiaryGroupVm {
  key: GroupKey;
  name: string;
  icon: string;
  seen: number;
  total: number;
  rows: EnemyRowVm[];
}

export function enemyTier(def: EnemyDef | BossDef): EnemyTier {
  if (def.category === 'boss') return 'boss';
  if (def.category === 'miniboss' || isBossDef(def)) return 'miniboss';
  return 'normal';
}

const TIER_ORDER: Record<EnemyTier, number> = { normal: 0, miniboss: 1, boss: 2 };

/**
 * Every regional enemy grouped by region; region-less enemies (training dummy, fallback creatures) appear only
 * once they have been seen.
 */
export function bestiaryGroups(profile: Profile): BestiaryGroupVm[] {
  const c = profile.campaign;
  const groups = new Map<GroupKey, BestiaryGroupVm>();
  for (const def of DB.enemies.all()) {
    const seen = c.bestiary[def.id] !== undefined;
    const inRegion = isRegionId(def.region);
    if (!inRegion && !seen) continue;
    const key: GroupKey = inRegion ? (def.region as RegionId) : WORLD_KEY;
    let g = groups.get(key);
    if (!g) {
      g = { key, name: inRegion ? regionName(def.region) : 'Überall', icon: regionIcon(inRegion ? def.region : null), seen: 0, total: 0, rows: [] };
      groups.set(key, g);
    }
    g.rows.push({ def, seen, kills: c.bestiary[def.id] ?? 0, tier: enemyTier(def) });
    g.total++;
    if (seen) g.seen++;
  }
  const out = Array.from(groups.values()).sort((a, b) => regionOrder(a.key) - regionOrder(b.key));
  for (const g of out) g.rows.sort((a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier] || (a.def.minStage ?? 1) - (b.def.minStage ?? 1) || byName(a.def, b.def));
  return out;
}

export interface ResistChip {
  text: string;
  tone: 'weak' | 'resist' | 'immune' | 'neutral';
  dtype?: DamageType;
}

export interface AttackVm {
  id: string;
  name: string;
  pattern: string;
  dtype: DamageType;
  dtypeName: string;
  /** Status the attack can apply (German name) or null. */
  status: string | null;
  /** "ab Albtraum" / "Ewige Finsternis" restriction or null. */
  restriction: string | null;
}

export interface EnemyDetailVm {
  def: EnemyDef | BossDef;
  seen: boolean;
  kills: number;
  tier: EnemyTier;
  category: string;
  region: string;
  /** Weakness text; null while the library level does not show weaknesses. */
  weakness: string | null;
  /** Requirement text when weaknesses are locked. */
  weaknessLocked: string | null;
  chips: ResistChip[];
  attacks: AttackVm[];
  boss: {
    title: string;
    lore: string;
    defeated: boolean;
    /** Phases and attack patterns; null while boss files are locked. */
    phases: { name: string; from: string; attacks: string[] }[] | null;
    phasesLocked: string | null;
  } | null;
}

function pct(v: number): string {
  return `${Math.round(Math.abs(v) * 100)} %`;
}

export function resistChips(def: EnemyDef): ResistChip[] {
  const out: ResistChip[] = [];
  const resist = def.resist ?? {};
  const types = Object.keys(resist) as DamageType[];
  for (const t of types) {
    const v = resist[t] ?? 0;
    if (v < 0) out.push({ text: `Schwach: ${DAMAGE_TYPE_NAMES[t]} +${pct(v)}`, tone: 'weak', dtype: t });
  }
  for (const t of types) {
    const v = resist[t] ?? 0;
    if (v >= 1) out.push({ text: `Immun: ${DAMAGE_TYPE_NAMES[t]}`, tone: 'immune', dtype: t });
    else if (v > 0) out.push({ text: `Resistent: ${DAMAGE_TYPE_NAMES[t]} ${pct(v)}`, tone: 'resist', dtype: t });
  }
  for (const s of def.statusImmune ?? []) out.push({ text: `Immun: ${DB.statuses.find(s)?.name ?? s}`, tone: 'immune' });
  if (def.ccResist && def.ccResist > 0) out.push({ text: `Kontrollresistenz ${pct(def.ccResist)}`, tone: 'neutral' });
  if (def.armor > 0) out.push({ text: `Rüstung ${Math.round(def.armor)}`, tone: 'neutral' });
  if (def.flying) out.push({ text: 'Fliegend', tone: 'neutral' });
  return out;
}

function attackVm(a: EnemyAttackDef, showNg: boolean): AttackVm | null {
  if (a.ngPlus && !showNg) return null;
  const pattern = attackPatternName(a.pattern);
  let restriction: string | null = null;
  if (a.ngPlus) restriction = 'Ewige Finsternis';
  else if (a.minDifficulty !== undefined && a.minDifficulty > 0) restriction = `ab ${difficultyInfo(a.minDifficulty).name}`;
  return {
    id: a.id,
    name: a.name ?? pattern,
    pattern,
    dtype: a.dtype,
    dtypeName: DAMAGE_TYPE_NAMES[a.dtype],
    status: a.status ? (DB.statuses.find(a.status.id)?.name ?? null) : null,
    restriction,
  };
}

export function enemyDetail(profile: Profile, id: string): EnemyDetailVm | null {
  const def = DB.enemies.find(id);
  if (!def) return null;
  const c = profile.campaign;
  const seen = c.bestiary[def.id] !== undefined;
  const showNg = ngPlusKnown(c);
  const weakOpen = featureOpen(c, FEATURE.LIB_WEAKNESSES);
  const filesOpen = featureOpen(c, FEATURE.LIB_BOSSFILES);
  const attacks: AttackVm[] = [];
  for (const a of def.attacks) {
    const vm = attackVm(a, showNg);
    if (vm) attacks.push(vm);
  }
  const nameOf = (attackId: string): string => attacks.find((a) => a.id === attackId)?.name ?? '';
  return {
    def,
    seen,
    kills: c.bestiary[def.id] ?? 0,
    tier: enemyTier(def),
    category: ENEMY_CATEGORY_NAMES[def.category],
    region: isRegionId(def.region) ? regionName(def.region) : 'Überall',
    weakness: weakOpen ? def.weakness : null,
    weaknessLocked: weakOpen ? null : featureRequirement(FEATURE.LIB_WEAKNESSES),
    chips: weakOpen ? resistChips(def) : [],
    attacks,
    boss: isBossDef(def)
      ? {
          title: def.title,
          lore: def.lore,
          defeated: c.bossKills[def.id] !== undefined,
          phases: filesOpen
            ? def.phases.map((p, i) => ({
                name: p.name,
                from: i === 0 || p.hpBelow >= 1 ? 'Kampfbeginn' : `ab ${Math.round(p.hpBelow * 100)} % Leben`,
                attacks: p.attacks.map(nameOf).filter((n) => n.length > 0),
              }))
            : null,
          phasesLocked: filesOpen ? null : featureRequirement(FEATURE.LIB_BOSSFILES),
        }
      : null,
  };
}

// ── Regions ──────────────────────────────────────────────────────────────────

export interface RegionVm {
  def: RegionDef;
  unlocked: boolean;
  completed: boolean;
  expeditions: { def: StoryExpeditionDef; done: boolean }[];
  hazards: HazardDef[];
  materials: { id: string; def: MaterialDef | null; have: number }[];
  lore: { found: number; total: number };
  bestiary: { seen: number; total: number };
  boss: { name: string; defeated: boolean } | null;
}

export function regionCodex(profile: Profile): RegionVm[] {
  const c = profile.campaign;
  const lore = loreGroups(profile);
  const beasts = bestiaryGroups(profile);
  return DB.regions
    .all()
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((def) => {
      const lg = lore.find((g) => g.key === def.id);
      const bg = beasts.find((g) => g.key === def.id);
      const boss = DB.enemies.find(def.boss);
      const hazards: HazardDef[] = [];
      for (const id of def.hazards) {
        const hz = DB.hazards.find(id);
        if (hz) hazards.push(hz);
      }
      return {
        def,
        unlocked: regionUnlocked(c, def.id),
        completed: regionCompleted(c, def.id),
        expeditions: def.expeditions.map((e) => ({ def: e, done: c.expeditions.includes(e.id) })),
        hazards,
        materials: def.materials.map((id) => ({ id, def: DB.materials.find(id) ?? null, have: profile.materials[id] ?? 0 })),
        lore: { found: lg?.found ?? 0, total: lg?.total ?? 0 },
        bestiary: { seen: bg?.seen ?? 0, total: bg?.total ?? 0 },
        boss: boss ? { name: boss.name, defeated: c.bossKills[boss.id] !== undefined } : null,
      };
    });
}

// ── Cutscenes ────────────────────────────────────────────────────────────────

let cutsceneIndex: { size: number; map: Map<string, RegionId> } | null = null;

/** cutscene id → region, derived from expeditions, bosses and story beats (rebuilt when content was added). */
export function cutsceneRegions(): Map<string, RegionId> {
  const size = DB.regions.size + DB.enemies.size + DB.storyBeats.size + DB.cutscenes.size;
  if (cutsceneIndex && cutsceneIndex.size === size) return cutsceneIndex.map;
  const map = new Map<string, RegionId>();
  const put = (id: string | undefined, region: string): void => {
    if (id && isRegionId(region) && !map.has(id)) map.set(id, region);
  };
  for (const r of DB.regions.all()) {
    for (const e of r.expeditions) {
      put(e.introCutscene, r.id);
      put(e.outroCutscene, r.id);
    }
  }
  for (const e of DB.enemies.all()) {
    if (!isBossDef(e)) continue;
    put(e.introCutscene, e.region);
    put(e.deathCutscene, e.region);
    for (const p of e.phases) put(p.onEnter?.cutscene, e.region);
  }
  for (const b of DB.storyBeats.all()) put(b.cutscene, b.region);
  cutsceneIndex = { size, map };
  return map;
}

export interface CutsceneGroupVm {
  key: GroupKey;
  name: string;
  icon: string;
  items: CutsceneDef[];
}

export interface CutsceneArchiveVm {
  groups: CutsceneGroupVm[];
  seen: number;
  total: number;
}

/** Seen cutscenes that are recorded in the codex, grouped by region in the order they were first seen. */
export function cutsceneArchive(profile: Profile): CutsceneArchiveVm {
  const regions = cutsceneRegions();
  const groups = new Map<GroupKey, CutsceneGroupVm>();
  let seen = 0;
  for (const id of profile.campaign.seenCutscenes) {
    const def = DB.cutscenes.find(id);
    if (!def || !def.codex) continue;
    const region = regions.get(id);
    const key: GroupKey = region ?? WORLD_KEY;
    let g = groups.get(key);
    if (!g) {
      g = { key, name: region ? regionName(region) : 'Die Zuflucht und die Welt', icon: regionIcon(region), items: [] };
      groups.set(key, g);
    }
    if (g.items.includes(def)) continue;
    g.items.push(def);
    seen++;
  }
  let total = 0;
  for (const def of DB.cutscenes.all()) if (def.codex) total++;
  return { groups: Array.from(groups.values()).sort((a, b) => regionOrder(a.key) - regionOrder(b.key)), seen, total };
}

export type TranscriptLine = { kind: 'title'; text: string; sub?: string } | { kind: 'line'; speaker: string; text: string } | { kind: 'choice'; text: string };

/** Readable transcript of a cutscene: title cards, spoken lines and the lines of embedded dialogs. */
export function cutsceneTranscript(def: CutsceneDef, playerName: string): TranscriptLine[] {
  const out: TranscriptLine[] = [];
  for (const step of def.steps) {
    if (step.t === 'title') out.push({ kind: 'title', text: step.text, sub: step.sub });
    else if (step.t === 'line') out.push({ kind: 'line', speaker: speakerName(step.speaker, playerName), text: step.text });
    else if (step.t === 'dialog') {
      const dlg = DB.dialogs.find(step.id);
      if (!dlg) continue;
      for (const line of dlg.lines) out.push({ kind: 'line', speaker: speakerName(line.speaker, playerName), text: line.text });
    }
  }
  return out;
}

// ── Statistics ───────────────────────────────────────────────────────────────

export interface LibraryStatsVm {
  lore: { found: number; total: number; byCategory: { category: LoreDef['category']; label: string; icon: string; found: number; total: number }[] };
  bestiary: { seen: number; total: number; kills: number };
  bosses: { defeated: number; total: number };
  cutscenes: { seen: number; total: number };
  regions: { unlocked: number; total: number; rows: { key: GroupKey; name: string; icon: string; found: number; total: number }[] };
  /** 0..1 over lore, bestiary and cutscenes. */
  overall: number;
}

export function libraryStats(profile: Profile): LibraryStatsVm {
  const c = profile.campaign;
  const lore = loreGroups(profile);
  const beasts = bestiaryGroups(profile);
  const scenes = cutsceneArchive(profile);
  const byCategory = LORE_CATEGORY_ORDER.map((category) => ({ category, label: LORE_CATEGORY_NAMES[category].many, icon: LORE_CATEGORY_NAMES[category].icon, found: 0, total: 0 }));
  let found = 0;
  let total = 0;
  for (const g of lore) {
    for (const s of g.sections) {
      const row = byCategory.find((r) => r.category === s.category);
      for (const e of s.entries) {
        total++;
        if (row) row.total++;
        if (e.state !== 'missing') {
          found++;
          if (row) row.found++;
        }
      }
    }
  }
  let seen = 0;
  let beastTotal = 0;
  let kills = 0;
  let bossTotal = 0;
  let bossDefeated = 0;
  for (const g of beasts) {
    seen += g.seen;
    beastTotal += g.total;
    for (const r of g.rows) {
      kills += r.kills;
      if (r.tier !== 'normal') {
        bossTotal++;
        if (c.bossKills[r.def.id] !== undefined) bossDefeated++;
      }
    }
  }
  const regions = DB.regions.all();
  const keys = new Set<GroupKey>();
  for (const g of lore) keys.add(g.key);
  for (const g of beasts) keys.add(g.key);
  const rows = Array.from(keys)
    .sort((a, b) => regionOrder(a) - regionOrder(b))
    .map((key) => {
      const lg = lore.find((g) => g.key === key);
      const bg = beasts.find((g) => g.key === key);
      return { key, name: key === WORLD_KEY ? 'Die Welt' : regionName(key), icon: regionIcon(key === WORLD_KEY ? null : key), found: (lg?.found ?? 0) + (bg?.seen ?? 0), total: (lg?.total ?? 0) + (bg?.total ?? 0) };
    });
  const all = total + beastTotal + scenes.total;
  return {
    lore: { found, total, byCategory: byCategory.filter((r) => r.total > 0) },
    bestiary: { seen, total: beastTotal, kills },
    bosses: { defeated: bossDefeated, total: bossTotal },
    cutscenes: { seen: scenes.seen, total: scenes.total },
    regions: { unlocked: regions.filter((r) => regionUnlocked(c, r.id)).length, total: regions.length, rows },
    overall: all > 0 ? (found + seen + scenes.seen) / all : 0,
  };
}
